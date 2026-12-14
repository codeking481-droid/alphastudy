import { describe, it, expect } from 'vitest';

// Phase 1 learning core: honest mastery, spaced review, diagnostic breadth,
// readiness with untouched = 0, one persistence path (recordAttempt).
// Imports follow examMastery.test.ts: frontend lib modules imported directly.

function fakeStorage() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => (m.has(k) ? m.get(k)! : null),
    setItem: (k: string, v: string) => { m.set(k, String(v)); },
    removeItem: (k: string) => { m.delete(k); },
    _map: m,
  };
}

describe('Mastery maths', () => {
  it('a ~50% student is NOT mastered (unit mismatch fixed)', async () => {
    const { computeMastery, isMastered, deriveStatus } = await import('../../src/lib/mastery.js');
    // 5 sessions of 8 questions at 50%: attempts now counts QUESTIONS (40).
    const record = { attempts: 40, questions_attempted: 40, correct: 20, sessions: 5, streak: 0, last_score: 50, weak_patterns: [] };
    expect(isMastered(record)).toBe(false);
    expect(computeMastery(record)).toBeLessThan(65);
    expect(deriveStatus(record)).toBe('needs_review');
  });

  it('legacy sessions-vs-questions records cannot inflate accuracy', async () => {
    const { accuracyOf, isMastered } = await import('../../src/lib/mastery.js');
    // Legacy shape: attempts=5 sessions, correct=20 questions, last 50%.
    const legacy = { attempts: 5, correct: 20, streak: 0, last_score: 50, weak_patterns: [] };
    expect(accuracyOf(legacy)).toBeLessThanOrEqual(0.55);
    expect(isMastered(legacy)).toBe(false);
  });

  it('instant mastery is impossible: one 80% (or 100%) quiz ≠ mastered', async () => {
    const { isMastered, deriveStatus } = await import('../../src/lib/mastery.js');
    const oneQuiz80 = { attempts: 10, questions_attempted: 10, correct: 8, sessions: 1, streak: 1, last_score: 80, weak_patterns: [] };
    expect(isMastered(oneQuiz80)).toBe(false);
    expect(deriveStatus(oneQuiz80)).toBe('proficient');
    const oneQuiz100 = { attempts: 8, questions_attempted: 8, correct: 8, sessions: 1, streak: 1, last_score: 100, weak_patterns: [] };
    expect(isMastered(oneQuiz100)).toBe(false);
    expect(deriveStatus(oneQuiz100)).not.toBe('mastered');
    // Even 20/20 in a single sitting is not mastery (needs ≥2 sessions).
    const oneBig = { attempts: 20, questions_attempted: 20, correct: 20, sessions: 1, streak: 1, last_score: 100, weak_patterns: [] };
    expect(isMastered(oneBig)).toBe(false);
  });

  it('mastered requires ≥95% over ≥20 questions across ≥2 sessions', async () => {
    const { isMastered, deriveStatus } = await import('../../src/lib/mastery.js');
    const mastered = { attempts: 40, questions_attempted: 40, correct: 39, sessions: 4, streak: 4, last_score: 100, weak_patterns: [] };
    expect(isMastered(mastered)).toBe(true);
    expect(deriveStatus(mastered)).toBe('mastered');
    // 94% accuracy is below the bar.
    expect(isMastered({ ...mastered, correct: 37, last_score: 95 })).toBe(false);
    // Unresolved weak patterns block mastery.
    expect(isMastered({ ...mastered, weak_patterns: ['sign_error'] })).toBe(false);
  });

  it('timed bar: ≥95% timed performance required when timed evidence exists', async () => {
    const { isMastered } = await import('../../src/lib/mastery.js');
    const base = { attempts: 40, questions_attempted: 40, correct: 39, sessions: 4, streak: 4, last_score: 100, weak_patterns: [] };
    expect(isMastered({ ...base, timed_questions: 40, timed_correct: 39 })).toBe(true);
    expect(isMastered({ ...base, timed_questions: 40, timed_correct: 36 })).toBe(false); // 90% timed
    expect(isMastered({ ...base, timed_questions: 10, timed_correct: 10 })).toBe(false); // timed sample too small
  });

  it('status demotes on failure', async () => {
    const { deriveStatus } = await import('../../src/lib/mastery.js');
    const wasMastered = { attempts: 40, questions_attempted: 40, correct: 39, sessions: 4, streak: 4, last_score: 100, weak_patterns: [] };
    expect(deriveStatus(wasMastered)).toBe('mastered');
    // A failed session (last 30%, streak reset, totals updated) demotes hard.
    const afterFail = { ...wasMastered, attempts: 50, questions_attempted: 50, correct: 42, sessions: 5, streak: 0, last_score: 30 };
    expect(deriveStatus(afterFail)).toBe('needs_review');
    // A mediocre session demotes mastered → proficient/needs_review, not mastered.
    const afterSlip = { ...wasMastered, attempts: 50, questions_attempted: 50, correct: 47, sessions: 5, streak: 0, last_score: 80 };
    expect(deriveStatus(afterSlip)).not.toBe('mastered');
  });

  it('stale mastery decays and demotes', async () => {
    const { effectiveMastery, deriveStatus, computeMastery } = await import('../../src/lib/mastery.js');
    const record = {
      attempts: 40, questions_attempted: 40, correct: 39, sessions: 4, streak: 4,
      last_score: 100, weak_patterns: [],
      last_reviewed: '2026-01-01T00:00:00Z', next_review: '2026-02-05T00:00:00Z',
    };
    const fresh = new Date('2026-01-10T00:00:00Z');
    const stale = new Date('2026-08-01T00:00:00Z');
    expect(effectiveMastery(record, fresh)).toBe(computeMastery(record));
    expect(effectiveMastery(record, stale)).toBeLessThan(computeMastery(record));
    expect(deriveStatus(record, stale)).not.toBe('mastered');
  });
});

describe('Spaced review', () => {
  it('failure schedules review within a day', async () => {
    const { scheduleNextReview, nextIntervalDays } = await import('../../src/lib/spaced.js');
    const now = new Date('2026-12-14T09:00:00Z');
    for (const score of [0, 30, 49, 65, 79]) {
      const next = new Date(scheduleNextReview(score, null, { now }));
      expect((next.getTime() - now.getTime()) / 86400000).toBeLessThanOrEqual(1);
      expect(nextIntervalDays(score, 3)).toBe(1);
    }
  });

  it('intervals progress 1→3→7→16→35 with consecutive successes', async () => {
    const { nextIntervalDays } = await import('../../src/lib/spaced.js');
    expect([1, 2, 3, 4, 5, 9].map((s) => nextIntervalDays(90, s))).toEqual([1, 3, 7, 16, 35, 35]);
  });

  it('lapse resets the progression', async () => {
    const { scheduleNextReview } = await import('../../src/lib/spaced.js');
    const now = new Date('2026-12-14T09:00:00Z');
    // After 4 successes the interval would be 16d; a lapse brings it to 1d,
    // and the next success restarts at 1d (streak 1), not where it left off.
    const lapse = new Date(scheduleNextReview(40, null, { now, consecutiveSuccesses: 0 }));
    expect((lapse.getTime() - now.getTime()) / 86400000).toBe(1);
    const restart = new Date(scheduleNextReview(95, null, { now, consecutiveSuccesses: 1 }));
    expect((restart.getTime() - now.getTime()) / 86400000).toBe(1);
  });

  it('due reviews surface overdue weak concepts first', async () => {
    const { getDueReviewsFromRecords } = await import('../../src/lib/spaced.js');
    const now = new Date('2026-12-14T09:00:00Z');
    const records = [
      { concept: 'Strong', subject: 'Mathematics', status: 'proficient', mastery_score: 90, next_review: '2026-12-10T09:00:00Z', weak_patterns: [] },
      { concept: 'Weak', subject: 'Mathematics', status: 'needs_review', mastery_score: 35, next_review: '2026-12-13T09:00:00Z', weak_patterns: ['sign_error'] },
      { concept: 'Future', subject: 'Mathematics', status: 'learning', mastery_score: 50, next_review: '2026-12-20T09:00:00Z', weak_patterns: [] },
    ];
    const due = getDueReviewsFromRecords(records, now);
    expect(due.map((r: any) => r.concept)).toEqual(['Weak', 'Strong']);
    expect(due[0].weak).toBe(true);
  });
});

describe('Diagnostic', () => {
  it('Maths diagnostic reaches concepts from ALL topics', async () => {
    const { buildDiagnosticPlan } = await import('../../src/lib/diagnostic.js');
    const { getConceptsForSubject } = await import('../../src/lib/curriculum.js');
    const plan = buildDiagnosticPlan('JAMB', ['Mathematics']);
    const topics = new Set(plan.subjects[0].concepts.map((c: any) => c.topic));
    const allTopics = new Set(getConceptsForSubject('JAMB', 'Mathematics').map((c: any) => c.topic));
    expect(topics).toEqual(allTopics);
  });

  it('detects missing prerequisites for weak concepts', async () => {
    const { analyzeDiagnosticResults } = await import('../../src/lib/diagnostic.js');
    // Differentiation needs Polynomials + Trigonometry; both untested.
    const analysis = analyzeDiagnosticResults([
      { concept: 'Differentiation', subject: 'Mathematics', exam: 'JAMB', result: { score: 20, correct: 1, total: 3, mistakes: [] } },
      { concept: 'Number bases', subject: 'Mathematics', exam: 'JAMB', result: { score: 100, correct: 3, total: 3, mistakes: [] } },
    ], 'JAMB');
    expect(analysis.missingPrerequisites.length).toBe(1);
    expect(analysis.missingPrerequisites[0].missing).toContain('Polynomials');
    expect(analysis.missingPrerequisites[0].missing).toContain('Trigonometry');
    // Prerequisite repair is the recommended next step, before the concept itself.
    expect(analysis.nextStep?.type).toBe('prerequisite_repair');
    expect(analysis.recommendedFocus?.concept).toBe(analysis.missingPrerequisites[0].missing[0]);
  });

  it('strong prerequisites are not reported missing', async () => {
    const { analyzeDiagnosticResults } = await import('../../src/lib/diagnostic.js');
    const analysis = analyzeDiagnosticResults([
      { concept: 'Polynomials', subject: 'Mathematics', exam: 'JAMB', result: { score: 100, correct: 3, total: 3, mistakes: [] } },
      { concept: 'Trigonometry', subject: 'Mathematics', exam: 'JAMB', result: { score: 100, correct: 3, total: 3, mistakes: [] } },
      { concept: 'Differentiation', subject: 'Mathematics', exam: 'JAMB', result: { score: 30, correct: 1, total: 3, mistakes: [] } },
    ], 'JAMB');
    expect(analysis.missingPrerequisites.length).toBe(0);
  });
});

describe('Readiness — untouched counts as 0', () => {
  it('one strong concept does not make a subject ready', async () => {
    const { calculateExamReadiness } = await import('../../src/lib/readiness.js');
    const records = [
      { concept: 'Number bases', exam: 'JAMB', subject: 'Mathematics', attempts: 40, questions_attempted: 40, correct: 39, sessions: 4, streak: 4, last_score: 100, weak_patterns: [] },
    ];
    const readiness = calculateExamReadiness('JAMB', records, { Mathematics: records });
    const maths = readiness.subjectReadiness.Mathematics;
    expect(maths.totalConcepts).toBeGreaterThan(10);
    expect(maths.untouchedCount).toBe(maths.totalConcepts - 1);
    // Averaged over the whole syllabus: nowhere near ready.
    expect(maths.avgScore).toBeLessThan(15);
    expect(maths.level).toBe('NOT_READY');
    expect(maths.coverage).toBeLessThan(10);
  });

  it('empty records → zero readiness', async () => {
    const { calculateExamReadiness } = await import('../../src/lib/readiness.js');
    const readiness = calculateExamReadiness('JAMB', [], { Mathematics: [] });
    expect(readiness.overallScore).toBe(0);
    expect(readiness.subjectReadiness.Mathematics.avgScore).toBe(0);
  });
});

describe('recordAttempt — one persistence path', () => {
  it('persists mastery/status/next_review/seen/weak_patterns, keyed subject+concept', async () => {
    const L = await import('../../src/lib/learning.js');
    const storage = fakeStorage();
    const out = await L.recordAttempt(
      { exam: 'JAMB', subject: 'Mathematics', concept: 'Polynomials', duration_minutes: 15 },
      { total: 8, correct: 7, score: 88, question_ids: ['q1', 'q2'],
        mistakes: [{ question: { question_text: 'x^2 = 4, x = ?', options: ['-2', '2', '4', '0'] }, student: 0, correct: 1 }] },
      { storage, portalType: 'quiz' });
    expect(out.record.status).not.toBe('mastered'); // no instant mastery
    expect(out.record.mastery_score).toBeGreaterThan(0);
    expect(out.record.next_review).toBeTruthy();
    expect(out.record.seen_questions).toContain('q1');
    expect(out.record.weak_patterns).toEqual(['sign_error']); // real inferred pattern
    expect(out.mistakes[0].pattern).toBe('sign_error');
    expect(out.record.attempts).toBe(8); // questions, not sessions
    const cache = JSON.parse(storage.getItem(L.RECORDS_CACHE_KEY)!);
    expect(Object.keys(cache)).toEqual(['JAMB::Mathematics::Polynomials']);
  });

  it('same concept in two subjects does not collide', async () => {
    const L = await import('../../src/lib/learning.js');
    const storage = fakeStorage();
    await L.recordAttempt({ exam: 'JAMB', subject: 'Chemistry', concept: 'Atomic structure' },
      { total: 8, correct: 8, score: 100, mistakes: [] }, { storage });
    await L.recordAttempt({ exam: 'JAMB', subject: 'Physics', concept: 'Atomic structure' },
      { total: 8, correct: 2, score: 25, mistakes: [] }, { storage });
    const state = await L.loadLearningState({ storage });
    expect(state.records.length).toBe(2);
    expect(state.records.find((r: any) => r.subject === 'Physics')?.status).toBe('needs_review');
  });

  it('failure demotes and schedules next-day review; patterns clear after clean sessions', async () => {
    const L = await import('../../src/lib/learning.js');
    const storage = fakeStorage();
    const cfg = { exam: 'JAMB', subject: 'Mathematics', concept: 'Trigonometry', duration_minutes: 15 };
    const signMistake = { question: { question_text: 'sin value?', options: ['-0.5', '0.5', '1', '0'] }, student: 0, correct: 1 };
    // Build up: two strong timed sessions with one sign error in the first.
    let out = await L.recordAttempt(cfg, { total: 20, correct: 19, score: 95, mistakes: [signMistake] }, { storage });
    expect(out.record.weak_patterns).toEqual(['sign_error']);
    out = await L.recordAttempt(cfg, { total: 20, correct: 20, score: 100, mistakes: [] }, { storage });
    // One clean session is not enough to clear the pattern / certify mastery.
    expect(out.record.weak_patterns).toEqual(['sign_error']);
    expect(out.record.status).not.toBe('mastered');
    out = await L.recordAttempt(cfg, { total: 20, correct: 20, score: 100, mistakes: [] }, { storage });
    expect(out.record.weak_patterns).toEqual([]); // cleared after repeated clean sessions
    expect(out.record.status).toBe('mastered');
    // Now fail: demotion + review tomorrow.
    const now = new Date();
    out = await L.recordAttempt(cfg, { total: 10, correct: 3, score: 30, mistakes: [] }, { storage, now });
    expect(out.record.status).toBe('needs_review');
    const days = (new Date(out.record.next_review).getTime() - now.getTime()) / 86400000;
    expect(days).toBeLessThanOrEqual(1);
  });

  it('API is source of truth and receives camelCase payload keyed by subject+concept', async () => {
    const L = await import('../../src/lib/learning.js');
    const storage = fakeStorage();
    const calls: any[] = [];
    const db = { entities: {
      LearningRecord: {
        filter: async (q: any) => { calls.push(['filter', q]); return []; },
        create: async (d: any) => { calls.push(['create', d]); return { id: 'rec1', ...d }; },
        update: async (id: string, d: any) => { calls.push(['update', id, d]); return { id, ...d }; },
        list: async () => [],
      },
      Mistake: { create: async (d: any) => { calls.push(['mistake', d]); return d; }, list: async () => [] },
    } };
    const out = await L.recordAttempt(
      { exam: 'JAMB', subject: 'Physics', concept: 'Wave motion' },
      { total: 8, correct: 4, score: 50, mistakes: [{ question: { question_text: 'Which of the following is NOT a wave?', options: ['a', 'b', 'c', 'd'] }, student: 1, correct: 0 }] },
      { storage, db, portalType: 'quiz' });
    expect(out.persisted).toBe('api');
    expect(calls[0]).toEqual(['filter', { concept: 'Wave motion', subject: 'Physics' }]);
    const create = calls.find((c) => c[0] === 'create')[1];
    expect(create.masteryScore).toBe(out.record.mastery_score);
    expect(create.nextReview).toBe(out.record.next_review);
    expect(create.weakPatterns).toEqual(['misreading']);
    expect(create.status).not.toBe('mastered');
    const mistake = calls.find((c) => c[0] === 'mistake')[1];
    expect(mistake.pattern).toBe('misreading'); // not hardcoded concept_confusion
  });

  it('deterministic next step gates on overdue weak concepts', async () => {
    const L = await import('../../src/lib/learning.js');
    const now = new Date('2026-12-14T09:00:00Z');
    const records = [
      { exam: 'JAMB', subject: 'Mathematics', concept: 'Polynomials', status: 'needs_review', mastery_score: 30, next_review: '2026-12-10T09:00:00Z', weak_patterns: [] },
      { exam: 'JAMB', subject: 'Physics', concept: 'Wave motion', status: 'proficient', mastery_score: 88, next_review: '2026-12-13T09:00:00Z', weak_patterns: [] },
    ];
    const step = L.deterministicNextStep(records, { now });
    expect(step?.type).toBe('review');
    expect(step?.concept).toBe('Polynomials');
    expect(step?.reason).toBe('overdue_weak');
    expect(L.needsDiagnostic(records, 'JAMB', 'Chemistry')).toBe(true);
    expect(L.needsDiagnostic(
      [{ subject: 'Chemistry', exam: 'JAMB', attempts: 8, correct: 4 }], 'JAMB', 'Chemistry')).toBe(false);
  });
});

describe('inferPattern evidence', () => {
  it('does not label everything concept_confusion, and needs real evidence', async () => {
    const { inferPattern } = await import('../../src/lib/report.js');
    expect(inferPattern({ question: { question_text: 'x = ?', options: ['-3', '3'] }, student: 0, correct: 1 })).toBe('sign_error');
    expect(inferPattern({ question: { question_text: 'Which of the following is NOT true?', options: ['a', 'b'] }, student: 1, correct: 0 })).toBe('misreading');
    expect(inferPattern({ question: { question_text: 'What is the formula for the area?', options: ['πr^2', '2πr', 'πd', 'r^2'] }, student: 1, correct: 0 })).toBe('formula_confusion');
    // Plain "not"/"solve" in a stem is not enough evidence any more.
    expect(inferPattern({ question: { question_text: 'Solve for the value that is not zero', options: ['2', '5'] }, student: 0, correct: 1 })).toBe('concept_confusion');
  });
});
