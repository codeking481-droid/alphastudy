import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  normalizeAlocQuestion,
  normalizeAlocQuestions,
  questionDedupKey,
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
    expect(n?.concept).toBe('Quadratic Equations');
    expect(n?.subject).toBe('Mathematics');
  });

  it('concept falls back to topic, then subject', () => {
    expect(normalizeAlocQuestion({ ...base, topic: 'Algebra', answer: 'B' })?.concept).toBe('Algebra');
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
  questions: { questionText: 'questionText', subject: 'subject' },
}));
vi.mock('drizzle-orm', () => ({
  eq: (col: any, val: any) => ({ col, val }),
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
  it('allows 40-60 for exams, caps at 100', () => {
    expect(clampAlocLimit('40', 20)).toBe(40);
    expect(clampAlocLimit('60', 20)).toBe(60);
    expect(clampAlocLimit('500', 20)).toBe(ALOC_MAX_LIMIT);
    expect(ALOC_MAX_LIMIT).toBe(100);
  });
  it('falls back on garbage', () => {
    expect(clampAlocLimit('abc', 20)).toBe(20);
    expect(clampAlocLimit(undefined, 50)).toBe(50);
    expect(clampAlocLimit('0', 20)).toBe(20);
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

  it('GET /questions forwards search and respects limit=60', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/aloc/questions?subject=Mathematics&search=Quadratic%20Equations&limit=60',
      headers: auth,
    });
    expect(res.statusCode).toBe(200);
    const calledUrl = new URL(fetchMock.mock.calls[0][0]);
    expect(calledUrl.searchParams.get('search')).toBe('Quadratic Equations');
    expect(calledUrl.searchParams.get('limit')).toBe('60');
    expect(calledUrl.searchParams.get('subject')).toBe('Mathematics');
  });

  it('GET /questions caps limit at 100', async () => {
    await app.inject({
      method: 'GET',
      url: '/api/aloc/questions?subject=Physics&search=Waves&limit=500',
      headers: auth,
    });
    const calledUrl = new URL(fetchMock.mock.calls[0][0]);
    expect(calledUrl.searchParams.get('limit')).toBe('100');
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
    expect(body.data).toEqual({
      imported: 1,
      total: 4,
      skippedInvalid: 1,
      skippedDuplicates: 2,
    });
    expect(inserted).toHaveLength(1);
    expect(inserted[0].concept).toBe('Quadratic Equations');
    expect(inserted[0].correctIndex).toBe(2);
    const calledUrl = new URL(fetchMock.mock.calls[0][0]);
    expect(calledUrl.searchParams.get('search')).toBe('Quadratic Equations');
    expect(calledUrl.searchParams.get('limit')).toBe('60');
  });
});
