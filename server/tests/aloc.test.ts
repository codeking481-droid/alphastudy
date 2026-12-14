import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  normalizeAlocQuestion,
  normalizeAlocQuestions,
  questionDedupKey,
  classifyAlocQuestion,
  alocSubjectSlug,
  appSubjectName,
} from '../src/services/aloc.js';

// ============================================================================
// ALOC normalizer fixtures — every plausible payload shape.
// The live ALOC payload is unverified (no API key), so the normalizer must
// handle all of these and REJECT anything ambiguous instead of guessing.
// ============================================================================

const OPTS = ['3', '4', '5', '6'];
const base = { question: 'What is 2 + 2?', options: OPTS, subject: 'Mathematics' };

describe('normalizeAlocQuestion — answer shapes', () => {
  it('letter answer "B" -> index 1 (never defaults to A)', () => {
    expect(normalizeAlocQuestion({ ...base, answer: 'B' })?.correctIndex).toBe(1);
  });

  it('lowercase letter "b" -> index 1', () => {
    expect(normalizeAlocQuestion({ ...base, answer: 'b' })?.correctIndex).toBe(1);
  });

  it('letter with punctuation "(C)" / "D." / "Option A"', () => {
    expect(normalizeAlocQuestion({ ...base, answer: '(C)' })?.correctIndex).toBe(2);
    expect(normalizeAlocQuestion({ ...base, answer: 'D.' })?.correctIndex).toBe(3);
    expect(normalizeAlocQuestion({ ...base, answer: 'Option A' })?.correctIndex).toBe(0);
  });

  it('q.correct_option letter', () => {
    expect(normalizeAlocQuestion({ ...base, correct_option: 'C' })?.correctIndex).toBe(2);
  });

  it('q.correct_index number (0-based)', () => {
    expect(normalizeAlocQuestion({ ...base, correct_index: 2 })?.correctIndex).toBe(2);
    expect(normalizeAlocQuestion({ ...base, correct_index: 0 })?.correctIndex).toBe(0);
  });

  it('q.correctIndex camelCase', () => {
    expect(normalizeAlocQuestion({ ...base, correctIndex: 3 })?.correctIndex).toBe(3);
  });

  it('numeric string answer "2" -> index 2', () => {
    expect(normalizeAlocQuestion({ ...base, answer: '2' })?.correctIndex).toBe(2);
    expect(normalizeAlocQuestion({ ...base, correct_index: '1' })?.correctIndex).toBe(1);
  });

  it('answer as exact option text', () => {
    const q = { question: 'Capital of Nigeria?', options: ['Lagos', 'Abuja', 'Kano', 'Enugu'], answer: 'Abuja' };
    expect(normalizeAlocQuestion(q)?.correctIndex).toBe(1);
  });

  it('correct_answer field', () => {
    expect(normalizeAlocQuestion({ ...base, correct_answer: 'D' })?.correctIndex).toBe(3);
  });
});

describe('normalizeAlocQuestion — option shapes', () => {
  it('options as object {a,b,c,d}', () => {
    const q = { question: 'Q?', options: { a: '1', b: '2', c: '3', d: '4' }, answer: 'b' };
    const n = normalizeAlocQuestion(q);
    expect(n?.options).toEqual(['1', '2', '3', '4']);
    expect(n?.correctIndex).toBe(1);
  });

  it('options as object {A,B,C,D}', () => {
    const q = { question: 'Q?', options: { A: '1', B: '2', C: '3', D: '4' }, answer: 'C' };
    expect(normalizeAlocQuestion(q)?.options).toEqual(['1', '2', '3', '4']);
  });

  it('option_a..option_d fields', () => {
    const q = { question: 'Q?', option_a: '1', option_b: '2', option_c: '3', option_d: '4', answer: 'D' };
    const n = normalizeAlocQuestion(q);
    expect(n?.options).toEqual(['1', '2', '3', '4']);
    expect(n?.correctIndex).toBe(3);
  });

  it('choices array alias + numeric options coerced to strings', () => {
    const q = { question: 'Q?', choices: [10, 20, 30, 40], answer: 'A' };
    expect(normalizeAlocQuestion(q)?.options).toEqual(['10', '20', '30', '40']);
  });

  it('question_text / text aliases', () => {
    expect(normalizeAlocQuestion({ question_text: 'Q1?', options: OPTS, answer: 'A' })?.questionText).toBe('Q1?');
    expect(normalizeAlocQuestion({ text: 'Q2?', options: OPTS, answer: 'A' })?.questionText).toBe('Q2?');
  });
});

describe('normalizeAlocQuestion — rejection cases (never guess)', () => {
  it('missing answer -> null (the old code defaulted to option A)', () => {
    expect(normalizeAlocQuestion({ ...base })).toBeNull();
  });

  it('unparseable answer -> null', () => {
    expect(normalizeAlocQuestion({ ...base, answer: 'E' })).toBeNull();
    expect(normalizeAlocQuestion({ ...base, answer: 'maybe B' })).toBeNull();
    expect(normalizeAlocQuestion({ ...base, answer: '' })).toBeNull();
  });

  it('out-of-range index -> null (4 is not guessed as 1-based)', () => {
    expect(normalizeAlocQuestion({ ...base, correct_index: 4 })).toBeNull();
    expect(normalizeAlocQuestion({ ...base, answer: '4' })).toBeNull();
    expect(normalizeAlocQuestion({ ...base, correct_index: -1 })).toBeNull();
    expect(normalizeAlocQuestion({ ...base, correct_index: 1.5 })).toBeNull();
  });

  it('empty question text -> null', () => {
    expect(normalizeAlocQuestion({ question: '   ', options: OPTS, answer: 'A' })).toBeNull();
    expect(normalizeAlocQuestion({ options: OPTS, answer: 'A' })).toBeNull();
  });

  it('not exactly 4 options -> null', () => {
    expect(normalizeAlocQuestion({ question: 'Q?', options: ['1', '2', '3'], answer: 'A' })).toBeNull();
    expect(normalizeAlocQuestion({ question: 'Q?', options: ['1', '2', '3', '4', '5'], answer: 'A' })).toBeNull();
    expect(normalizeAlocQuestion({ question: 'Q?', answer: 'A' })).toBeNull();
  });

  it('empty or duplicate options -> null', () => {
    expect(normalizeAlocQuestion({ question: 'Q?', options: ['1', '', '3', '4'], answer: 'A' })).toBeNull();
    expect(normalizeAlocQuestion({ question: 'Q?', options: ['1', '1', '3', '4'], answer: 'A' })).toBeNull();
    expect(normalizeAlocQuestion({ question: 'Q?', options: { a: '1', b: '2', c: '3' }, answer: 'A' })).toBeNull();
  });

  it('non-object payloads -> null', () => {
    expect(normalizeAlocQuestion(null)).toBeNull();
    expect(normalizeAlocQuestion('nope')).toBeNull();
    expect(normalizeAlocQuestion(42)).toBeNull();
  });
});

describe('normalizeAlocQuestion — tagging', () => {
  it('concept = search term when provided, not subject', () => {
    const n = normalizeAlocQuestion(
      { ...base, answer: 'B' },
      { subject: 'Mathematics', search: 'Quadratic Equations' },
    );
    expect(n?.concept).toBe('Quadratic equations'); // canonicalized
    expect(n?.subject).toBe('Mathematics');
  });

  it('unmapped topic lands in subject pool, topic label preserved', () => {
    const n = normalizeAlocQuestion({ ...base, topic: 'Algebra', answer: 'B' });
    expect(n?.concept).toBe('Mathematics'); // subject pool, never mis-mapped
    expect(n?.conceptMapped).toBe(false);
    expect(n?.topic).toBe('Algebra');
    expect(normalizeAlocQuestion({ ...base, answer: 'B' })?.concept).toBe('Mathematics');
  });

  it('provenance/source label/difficulty defaults', () => {
    const n = normalizeAlocQuestion({ ...base, answer: 'B' }, { examType: 'JAMB', year: '2023' });
    expect(n?.provenance).toBe('third_party_sourced');
    expect(n?.sourceLabel).toContain('ALOC');
    expect(n?.difficulty).toBe('intermediate');
    expect(normalizeAlocQuestion({ ...base, answer: 'B', difficulty: 'exam' })?.difficulty).toBe('exam');
    expect(normalizeAlocQuestion({ ...base, answer: 'B', difficulty: 'bogus' })?.difficulty).toBe('intermediate');
  });
});

describe('normalizeAlocQuestions — batch validation + dedup', () => {
  it('drops invalid, dedups within batch and against existing keys', () => {
    const existing = new Set([questionDedupKey('Existing question?', 'Mathematics')]);
    const result = normalizeAlocQuestions(
      [
        { question: 'What is 2 + 2?', options: OPTS, answer: 'B', subject: 'Mathematics' },
        { question: 'what is 2+2 ?', options: OPTS, answer: 'B', subject: 'Mathematics' }, // dup (normalized)
        { question: 'Existing question?', options: OPTS, answer: 'A', subject: 'Mathematics' }, // dup vs DB
        { question: 'No answer here?', options: OPTS, subject: 'Mathematics' }, // invalid
        { question: 'Another one?', options: OPTS, answer: 'C', subject: 'Mathematics' },
      ],
      { subject: 'Mathematics' },
      existing,
    );
    expect(result.questions).toHaveLength(2);
    expect(result.skippedDuplicates).toBe(2);
    expect(result.skippedInvalid).toBe(1);
  });

  it('same text in different subjects is not a duplicate', () => {
    const result = normalizeAlocQuestions([
      { question: 'Define energy?', options: OPTS, answer: 'A', subject: 'Physics' },
      { question: 'Define energy?', options: OPTS, answer: 'A', subject: 'Chemistry' },
    ]);
    expect(result.questions).toHaveLength(2);
  });
});

// ============================================================================
// Route-level: search forwarding, limit cap, sync dedup/tagging.
// fetch + DB are mocked — no network, no real ALOC key.
// ============================================================================

const inserted: any[] = [];
let existingRows: any[] = [];

vi.mock('../src/config/env.js', () => ({
  getEnv: () => ({ JWT_SECRET: 'test-secret', APP_ENV: 'test' }),
}));
vi.mock('../src/db/index.js', () => ({
  getDb: () => ({
    select: () => {
      const chain: any = {
        from: () => chain,
        where: () => chain,
        then: (resolve: any) => resolve(existingRows),
      };
      return chain;
    },
    insert: () => ({
      values: async (v: any) => { inserted.push(v); },
    }),
  }),
}));
vi.mock('../src/db/schema/index.js', () => ({
  users: { id: 'id', email: 'email' },
  questions: {
    questionText: 'questionText', subject: 'subject', externalId: 'externalId',
    provenance: 'provenance', exam: 'exam', concept: 'concept',
  },
}));
vi.mock('drizzle-orm', () => ({
  eq: (col: any, val: any) => ({ col, val }),
  and: (...conds: any[]) => ({ and: conds }),
  sql: (strings: any) => ({ sql: strings }),
}));

import Fastify from 'fastify';
import jwt from 'jsonwebtoken';
import { alocRoutes, clampAlocLimit, ALOC_MAX_LIMIT } from '../src/routes/aloc.js';

const token = jwt.sign({ userId: 'user-1', email: 'a@test.com', role: 'user' }, 'test-secret');
const auth = { authorization: `Bearer ${token}` };
// Sync writes the shared bank: admin-only. Questions/health stay student-readable.
const adminToken = jwt.sign({ userId: 'admin-1', email: 'admin@test.com', role: 'admin' }, 'test-secret');
const adminAuth = { authorization: `Bearer ${adminToken}` };

describe('clampAlocLimit', () => {
  it('Station v1: caps at 15 (1 credit/request)', () => {
    expect(clampAlocLimit('10', 15)).toBe(10);
    expect(clampAlocLimit('40', 15)).toBe(15);
    expect(clampAlocLimit('500', 15)).toBe(ALOC_MAX_LIMIT);
    expect(ALOC_MAX_LIMIT).toBe(15);
  });
  it('falls back on garbage, still capped', () => {
    expect(clampAlocLimit('abc', 15)).toBe(15);
    expect(clampAlocLimit(undefined, 50)).toBe(15);
    expect(clampAlocLimit('0', 10)).toBe(10);
  });
});

describe('ALOC routes (mocked fetch/DB)', () => {
  let app: any;
  let fetchMock: any;

  beforeEach(async () => {
    inserted.length = 0;
    existingRows = [];
    process.env.ALOC_API_KEY = 'test-key-not-real';
    fetchMock = vi.fn(async () => ({
      ok: true,
      status: 200,
      headers: { get: () => null },
      json: async () => ({ data: [] }),
      text: async () => '',
    }));
    vi.stubGlobal('fetch', fetchMock);
    app = Fastify();
    await app.register(alocRoutes);
    await app.ready();
  });

  afterEach(async () => {
    await app.close();
    vi.unstubAllGlobals();
    delete process.env.ALOC_API_KEY;
  });

  it('GET /questions maps subject to slug, clamps limit to 15, no search param', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/aloc/questions?subject=Mathematics&search=Quadratic%20Equations&limit=60',
      headers: auth,
    });
    expect(res.statusCode).toBe(200);
    const calledUrl = new URL(fetchMock.mock.calls[0][0]);
    expect(calledUrl.searchParams.get('search')).toBeNull();
    expect(calledUrl.searchParams.get('limit')).toBe('15');
    expect(calledUrl.searchParams.get('subject')).toBe('mathematics');
    expect(calledUrl.searchParams.get('examType')).toBe('jamb');
  });

  it('GET /questions caps limit at 15', async () => {
    await app.inject({
      method: 'GET',
      url: '/api/aloc/questions?subject=Physics&search=Waves&limit=500',
      headers: auth,
    });
    const calledUrl = new URL(fetchMock.mock.calls[0][0]);
    expect(calledUrl.searchParams.get('limit')).toBe('15');
  });

  it('POST /sync tags concept=search, dedups, skips invalid, forwards limit', async () => {
    existingRows = [{ questionText: 'Already stored?', subject: 'Mathematics' }];
    fetchMock.mockImplementation(async () => ({
      ok: true,
      status: 200,
      headers: { get: () => null },
      json: async () => ({
        data: [
          { question: 'Solve x^2 = 9', options: ['1', '2', '3', '4'], answer: 'C', subject: 'Mathematics' },
          { question: 'Already stored?', options: OPTS, answer: 'A', subject: 'Mathematics' },
          { question: 'Broken row?', options: OPTS, subject: 'Mathematics' }, // no answer -> invalid
          { question: 'solve x^2=9', options: ['1', '2', '3', '4'], answer: 'C', subject: 'Mathematics' }, // dup in batch
        ],
      }),
      text: async () => '',
    }));

    // A normal student cannot trigger a shared-bank import.
    const forbidden = await app.inject({
      method: 'POST',
      url: '/api/aloc/sync',
      headers: auth,
      payload: { subject: 'Mathematics', search: 'Quadratic Equations', limit: 60 },
    });
    expect(forbidden.statusCode).toBe(403);
    expect(inserted).toHaveLength(0);

    const res = await app.inject({
      method: 'POST',
      url: '/api/aloc/sync',
      headers: adminAuth,
      payload: { subject: 'Mathematics', search: 'Quadratic Equations', limit: 60 },
    });
    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body);
    expect(body.data).toMatchObject({
      imported: 1,
      total: 4,
      skippedInvalid: 1,
      skippedDuplicates: 2,
      skippedImage: 0,
      skippedPassage: 0,
    });
    expect(inserted).toHaveLength(1);
    expect(inserted[0].concept).toBe('Quadratic equations'); // canonical curriculum name
    expect(inserted[0].correctIndex).toBe(2);
    const calledUrl = new URL(fetchMock.mock.calls[0][0]);
    expect(calledUrl.searchParams.get('search')).toBeNull();
    expect(calledUrl.searchParams.get('limit')).toBe('15');
    expect(calledUrl.searchParams.get('subject')).toBe('mathematics');
  });
});

// ============================================================================
// Station v1 verified payload shape (2026-12-14)
// ============================================================================

const v1Row = (extra: any = {}) => ({
  id: 'q-123',
  text: 'Which gas is evolved when dilute HCl reacts with zinc?',
  options: { A: 'Oxygen', B: 'Hydrogen', C: 'Chlorine', D: 'Carbon dioxide' },
  correctAnswer: 'B',
  examType: 'jamb',
  subject: 'chemistry',
  year: 2023,
  questionNumber: 7,
  imageUrl: null,
  metadata: {
    topic: 'Acids, bases & salts',
    subtopic: 'Reactions of acids',
    difficultyScore: 2,
    tags: ['acids'],
  },
  ...extra,
});

describe('Station v1 normalizer', () => {
  it('maps slug subject/exam to app naming, metadata to concept/topic/difficulty', () => {
    const n = normalizeAlocQuestion(v1Row());
    expect(n).toMatchObject({
      subject: 'Chemistry',
      exam: 'JAMB',
      concept: 'Acids, bases & salts',
      conceptMapped: true,
      topic: 'Reactions of acids',
      difficulty: 'intermediate',
      correctIndex: 1,
      provenance: 'third_party_sourced',
      sourceLabel: 'JAMB 2023 past question (ALOC)',
      externalId: 'aloc:q-123',
    });
  });

  it('english slug -> Use of English; subject slug mapping round-trips', () => {
    expect(appSubjectName('english')).toBe('Use of English');
    expect(alocSubjectSlug('Use of English')).toBe('english');
    expect(alocSubjectSlug('Mathematics')).toBe('mathematics');
    const n = normalizeAlocQuestion(v1Row({
      subject: 'english',
      text: 'Choose the option nearest in meaning to CANDID.',
      options: { A: 'Frank', B: 'Rude', C: 'Shy', D: 'Proud' },
      correctAnswer: 'A',
      metadata: { topic: 'Synonyms', difficultyScore: 1 },
    }));
    expect(n?.subject).toBe('Use of English');
    expect(n?.concept).toBe('Synonyms');
    expect(n?.difficulty).toBe('beginner');
  });

  it('difficultyScore 1-5 maps onto the enum in order', () => {
    const diffs = [1, 2, 3, 4, 5].map(
      (score) => normalizeAlocQuestion(v1Row({
        metadata: { topic: 'Acids, bases & salts', difficultyScore: score },
      }))?.difficulty,
    );
    expect(diffs).toEqual(['beginner', 'intermediate', 'advanced', 'exam', 'challenge']);
  });

  it('unmappable metadata -> subject pool, topic preserved, never mis-mapped', () => {
    const n = normalizeAlocQuestion(v1Row({
      text: 'A sample question with no keyword hooks at all?',
      metadata: { topic: 'General chemistry', subtopic: 'Miscellaneous', difficultyScore: 3 },
    }));
    expect(n?.concept).toBe('Chemistry');
    expect(n?.conceptMapped).toBe(false);
    expect(n?.topic).toBe('Miscellaneous');
  });

  it('skips image-dependent questions (imageUrl or figure reference)', () => {
    expect(classifyAlocQuestion(v1Row({ imageUrl: 'https://x/y.png' })).skip).toBe('image');
    expect(classifyAlocQuestion(v1Row({
      text: 'From the diagram above, the value of x is?',
    })).skip).toBe('image');
  });

  it('skips passage/novel-dependent and orphaned underlined-word questions', () => {
    expect(classifyAlocQuestion(v1Row({
      subject: 'english',
      text: 'According to the passage, the writer believes that…',
      metadata: { topic: 'Reading comprehension' },
    })).skip).toBe('passage');
    expect(classifyAlocQuestion(v1Row({
      subject: 'english',
      text: 'In the novel, the main character finally…',
      metadata: { topic: 'Prescribed novel' },
    })).skip).toBe('passage');
    expect(classifyAlocQuestion(v1Row({
      subject: 'english',
      text: 'Choose the option nearest in meaning to the underlined word.',
      metadata: { topic: 'Synonyms' },
    })).skip).toBe('passage');
    // Capitalised target word present -> servable.
    const ok = classifyAlocQuestion(v1Row({
      subject: 'english',
      text: 'Choose the option nearest in meaning to the underlined word: he was CANDID about it.',
      metadata: { topic: 'Synonyms' },
    }));
    expect(ok.question).toBeTruthy();
  });

  it('skips synthetic content, keeps historical', () => {
    expect(classifyAlocQuestion(v1Row({ contentSource: 'synthetic' })).skip).toBe('synthetic');
    expect(classifyAlocQuestion(v1Row({
      metadata: { topic: 'Acids, bases & salts', contentSource: 'ai_generated' },
    })).skip).toBe('synthetic');
    expect(normalizeAlocQuestion(v1Row({ contentSource: 'historical' }))).toBeTruthy();
  });

  it('dedups by ALOC id within batch and against stored ids', () => {
    const batch = normalizeAlocQuestions(
      [v1Row(), v1Row({ text: 'A different question entirely?' }), v1Row({ id: 'q-999', text: 'Third unique question?' })],
      {},
      new Set(),
      new Set(['aloc:q-999']),
    );
    expect(batch.questions).toHaveLength(1);
    expect(batch.skippedDuplicates).toBe(2);
  });

  it('batch counts image/passage/synthetic skips separately', () => {
    const batch = normalizeAlocQuestions([
      v1Row({ id: 'a', imageUrl: 'https://x/y.png' }),
      v1Row({ id: 'b', subject: 'english', text: 'According to the passage, why…', metadata: { topic: 'Comprehension' } }),
      v1Row({ id: 'c', contentSource: 'synthetic' }),
      v1Row({ id: 'd' }),
    ]);
    expect(batch).toMatchObject({
      skippedImage: 1, skippedPassage: 1, skippedSynthetic: 1,
    });
    expect(batch.questions).toHaveLength(1);
  });
});
