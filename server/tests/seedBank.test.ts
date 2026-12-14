import { describe, it, expect, vi, afterEach } from 'vitest';
// @ts-expect-error plain-JS client module - frontend ESM modules, exercised directly
import { SEED_QUESTIONS, SEED_BANK_META, selectSeedQuestions } from '../../src/lib/seedBank/index.js';
// @ts-expect-error plain-JS client module
import { validateSeedBank, evaluateExpr } from '../../src/lib/seedBank/validate.js';
// @ts-expect-error plain-JS client module
import { fetchQuestions, validateQuestion } from '../../src/lib/questions.js';

// ============================================================================
// Phase 3 seed bank: original authored practice, solve-checked, wired into
// the question pipeline as an offline tier (zero API keys).
// ============================================================================

describe('seed bank content', () => {
  it('has >= 240 questions, >= 60 per subject, all original-labelled', () => {
    expect(SEED_BANK_META.total).toBeGreaterThanOrEqual(240);
    for (const subject of ['Mathematics', 'Physics', 'Chemistry', 'Use of English']) {
      expect(SEED_BANK_META.bySubject[subject]).toBeGreaterThanOrEqual(60);
    }
    for (const q of SEED_QUESTIONS) {
      expect(q.provenance).toBe('authored_practice');
      expect(q.source_label).toMatch(/original practice/i);
      expect(q.source_label).toMatch(/not a past question/i);
    }
  });

  it('passes schema + independent solve-check for every item', () => {
    const { ok, errors, stats } = validateSeedBank(SEED_QUESTIONS);
    expect(errors).toEqual([]);
    expect(ok).toBe(true);
    expect(stats.numericChecked).toBeGreaterThan(100);
    expect(stats.keyChecked).toBeGreaterThan(100);
  });

  it('covers foundation and core difficulties in every subject', () => {
    for (const subject of ['Mathematics', 'Physics', 'Chemistry', 'Use of English']) {
      const diffs = new Set(
        SEED_QUESTIONS.filter((q: any) => q.subject === subject).map((q: any) => q.difficulty),
      );
      expect(diffs.has('beginner')).toBe(true);
      expect(diffs.has('intermediate')).toBe(true);
      expect(diffs.has('advanced') || diffs.has('exam')).toBe(true);
    }
  });

  it('English includes comprehension, cloze, lexis/structure and oral items', () => {
    const eng = SEED_QUESTIONS.filter((q: any) => q.subject === 'Use of English');
    const concepts = eng.map((q: any) => `${q.topic} ${q.concept}`.toLowerCase()).join(' | ');
    expect(concepts).toContain('comprehension');
    expect(concepts).toContain('cloze');
    expect(concepts).toContain('oral');
    expect(eng.some((q: any) => q.question_text.startsWith('Passage:'))).toBe(true);
    expect(eng.some((q: any) => q.question_text.startsWith('Cloze passage:'))).toBe(true);
  });

  it('every item is tagged to a curriculum concept name', () => {
    for (const q of SEED_QUESTIONS) {
      expect(q.curriculum_concept).toBeTruthy();
      expect(q.curriculum_topic).toBeTruthy();
      expect(q.concept).toBeTruthy();
    }
  });

  it('solve-check actually catches a wrong key (negative control)', () => {
    const broken = SEED_QUESTIONS.map((q: any) => ({ ...q }));
    const numeric = broken.find((q: any) => q.verify.kind === 'numeric');
    numeric.correct_index = (numeric.correct_index + 1) % 4;
    const { ok, errors } = validateSeedBank(broken);
    expect(ok).toBe(false);
    expect(errors.some((e: string) => e.includes(numeric.id))).toBe(true);
  });

  it('evaluateExpr handles precedence, powers, sqrt and fractions', () => {
    expect(evaluateExpr('2+3*4')).toBe(14);
    expect(evaluateExpr('2^3^2')).toBe(512);
    expect(evaluateExpr('sqrt(144)+1')).toBe(13);
    expect(evaluateExpr('(920-800)/800*100')).toBe(15);
    expect(() => evaluateExpr('2+')).toThrow();
    expect(() => evaluateExpr('process.exit()')).toThrow();
  });
});

describe('seed selection', () => {
  it('filters by subject aliases and concept, strictly', () => {
    const maths = selectSeedQuestions({ subject: 'Maths', concept: 'Polynomials' });
    expect(maths.length).toBeGreaterThan(0);
    expect(maths.every((q: any) => q.subject === 'Mathematics')).toBe(true);
    const english = selectSeedQuestions({ subject: 'English' });
    expect(english.every((q: any) => q.subject === 'Use of English')).toBe(true);
    expect(selectSeedQuestions({ subject: 'Biology' }).length).toBeGreaterThanOrEqual(30);
    expect(selectSeedQuestions({ subject: 'Economics' }).length).toBeGreaterThanOrEqual(30);
    // WAEC-only gap items never leak into JAMB selection.
    expect(selectSeedQuestions({ subject: 'Use of English', exam: 'JAMB', concept: 'Letter writing (formal & informal)' })).toEqual([]);
    expect(selectSeedQuestions({ subject: 'Use of English', exam: 'WAEC', concept: 'Letter writing (formal & informal)' }).length).toBeGreaterThan(0);
    expect(selectSeedQuestions({ subject: 'Physics', concept: 'Astrophysics' })).toEqual([]);
  });

  it('can fill a full UTME paper per subject (40 / English 60)', () => {
    for (const subject of ['Mathematics', 'Physics', 'Chemistry']) {
      expect(selectSeedQuestions({ subject }).length).toBeGreaterThanOrEqual(40);
    }
    expect(selectSeedQuestions({ subject: 'Use of English' }).length).toBeGreaterThanOrEqual(60);
  });
});

describe('pipeline: seed tier works offline with zero keys', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('fetchQuestions delivers seed originals when network/keys are absent', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline'); }));
    const qs: any = await fetchQuestions({
      subject: 'Mathematics', concept: 'Polynomials', count: 8, allowAi: false,
    });
    expect(qs.length).toBe(8);
    expect(qs.meta.sources.seed_original).toBe(8);
    expect(qs.meta.shortfall).toBe(false);
    for (const q of qs) {
      expect(q.provenance).toBe('authored_practice');
      expect(q.verify).toBeUndefined(); // answer-key blocks never served
    }
  });

  it('seen-exclusion and dedup apply to the seed tier', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline'); }));
    const first: any = await fetchQuestions({ subject: 'Physics', count: 40, allowAi: false });
    const second: any = await fetchQuestions({
      subject: 'Physics', count: 40, allowAi: false, exclude: first.map((q: any) => q.id),
    });
    const firstIds = new Set(first.map((q: any) => q.id));
    expect(second.every((q: any) => !firstIds.has(q.id))).toBe(true);
    expect(second.length).toBeGreaterThan(0);
    const texts = second.map((q: any) => q.question_text);
    expect(new Set(texts).size).toBe(texts.length);
  });

  it('honest shortfall when concept has little seed coverage and AI is off', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline'); }));
    const qs: any = await fetchQuestions({
      subject: 'Chemistry', concept: 'Polymers', count: 40, allowAi: false,
    });
    expect(qs.length).toBeLessThan(40);
    expect(qs.meta.shortfall).toBe(true);
    expect(qs.meta.delivered).toBe(qs.length);
  });

  it('validateQuestion keeps symbol-distinct options and strips verify', () => {
    const q = validateQuestion({
      question_text: 'Solve 3x - 5 > 10',
      options: ['x > 5', 'x < 5', 'x > 15', 'x < 15'],
      correct_index: 0,
      explanation: 'worked',
      verify: { kind: 'key', answer: 'x > 5' },
    });
    expect(q).not.toBeNull();
    expect(q.verify).toBeUndefined();
  });
});
