import { describe, it, expect, vi } from 'vitest';
import {
  normalizeAlocQuestion,
  tagAlocConcept,
  questionDedupKey,
} from '../src/services/aloc.js';
import { planSweeps, runBulkSync, extractAlocPage } from '../src/services/alocSync.js';

// ============================================================================
// ALOC bulk bank tooling — fixture/mock tested only (no live key exists).
// ============================================================================

const row = (n: number, extra: any = {}) => ({
  question: `Fixture question number ${n}: what is ${n} + ${n}?`,
  options: [`${2 * n}`, `${2 * n + 1}`, `${n}`, '0'],
  answer: 'A',
  subject: 'Mathematics',
  examType: 'JAMB',
  year: 2020,
  ...extra,
});

describe('answer verification across fields', () => {
  it('rejects when answer fields disagree', () => {
    expect(normalizeAlocQuestion({ ...row(1), answer: 'B', correct_index: 0 })).toBeNull();
  });
  it('accepts when answer fields agree in different shapes', () => {
    const q = normalizeAlocQuestion({ ...row(1), answer: 'A', correct_index: 0 });
    expect(q?.correctIndex).toBe(0);
  });
  it('rejects when one answer field is unparseable', () => {
    expect(normalizeAlocQuestion({ ...row(1), answer: 'A', correct_option: 'Z' })).toBeNull();
  });
  it('stores worked explanation when present, empty when absent', () => {
    expect(normalizeAlocQuestion(row(1, { explanation: 'Add the numbers.' }))?.explanation)
      .toBe('Add the numbers.');
    expect(normalizeAlocQuestion(row(1))?.explanation).toBe('');
  });
});

describe('concept tagging', () => {
  it('infers curriculum concepts from question text', () => {
    expect(tagAlocConcept('Mathematics', 'Find dy/dx if y = x^2')).toBe('Differentiation');
    expect(tagAlocConcept('Chemistry', 'During electrolysis, the cathode…')).toBe('Electrolysis');
    expect(tagAlocConcept('Physics', 'A lens of focal length 10 cm forms an image…'))
      .toBe('Lenses');
    expect(tagAlocConcept('English', 'Choose the word nearest in meaning to BRIEF'))
      .toBe('Synonyms');
  });
  it('returns null rather than guessing', () => {
    expect(tagAlocConcept('Mathematics', 'What is 2 + 2?')).toBeNull();
  });
  it('search term wins as concept; inferred tag kept as topic', () => {
    const q = normalizeAlocQuestion(
      { question: 'Find dy/dx if y = 3x^2', options: ['6x', '3x', 'x', '6'], answer: 'A', subject: 'Mathematics' },
      { search: 'Calculus practice' },
    );
    expect(q?.concept).toBe('Calculus practice');
    expect(q?.topic).toBe('Differentiation');
  });
});

describe('planSweeps', () => {
  it('builds subject × year × search cartesian product, capped', () => {
    const sweeps = planSweeps({
      subjects: ['Mathematics', 'Physics'],
      years: [2020, 2021],
      searches: ['Algebra'],
    });
    expect(sweeps).toHaveLength(4);
    expect(sweeps[0]).toMatchObject({ subject: 'Mathematics', year: 2020, search: 'Algebra', examType: 'JAMB' });
    const huge = planSweeps({
      subjects: Array(10).fill('Mathematics'),
      years: Array(10).fill(2020),
      searches: Array(10).fill('x'),
    });
    expect(huge.length).toBeLessThanOrEqual(80);
  });
});

describe('runBulkSync (mocked Station v1 cursor pages)', () => {
  it('follows nextCursor until hasMore=false, dedups, tracks credits', async () => {
    const pages: Record<string, any> = {
      start: {
        data: [row(1, { explanation: 'worked' }), row(2)],
        pagination: { nextCursor: 'c2', hasMore: true },
        meta: { creditsUsed: 1, creditsRemaining: 900 },
      },
      c2: {
        data: [row(2), row(3)], // row(2) repeats -> duplicate
        pagination: { nextCursor: 'c3', hasMore: true },
        meta: { creditsUsed: 1, creditsRemaining: 899 },
      },
      c3: {
        data: [row(4)],
        pagination: { nextCursor: null, hasMore: false },
        meta: { creditsUsed: 1, creditsRemaining: 898 },
      },
    };
    const inserted: any[] = [];
    const cursorsSeen: any[] = [];
    const result = await runBulkSync({
      sweeps: [{ subject: 'Mathematics', year: 2020, examType: 'JAMB' }],
      pageSize: 15,
      fetchPage: async ({ cursor, limit }) => {
        cursorsSeen.push(cursor);
        expect(limit).toBeLessThanOrEqual(15);
        return pages[cursor || 'start'];
      },
      insert: async (q) => { inserted.push(q); return true; },
    });
    expect(cursorsSeen).toEqual([undefined, 'c2', 'c3']);
    expect(result.totals).toMatchObject({
      pages: 3, fetched: 5, imported: 4, skippedDuplicates: 1,
      withExplanation: 1, requests: 3, creditsUsed: 3, creditsRemaining: 898,
    });
    expect(inserted[0].provenance).toBe('third_party_sourced');
  });

  it('clamps pageSize to Station v1 max 15', async () => {
    const limits: number[] = [];
    await runBulkSync({
      sweeps: [{ subject: 'Mathematics' }],
      pageSize: 100,
      fetchPage: async ({ limit }) => { limits.push(limit); return { data: [] }; },
      insert: async () => true,
    });
    expect(limits).toEqual([15]);
  });

  it('credit guard: stops at reserve and at request budget', async () => {
    let n = 0;
    const fetchPage = async () => ({
      data: [row(++n)],
      pagination: { nextCursor: `c${n}`, hasMore: true },
      meta: { creditsUsed: 1, creditsRemaining: 102 - n },
    });
    const byReserve = await runBulkSync({
      sweeps: [{ subject: 'Mathematics' }, { subject: 'Physics' }],
      creditReserve: 100,
      fetchPage,
      insert: async () => true,
    });
    // remaining hits 100 after 2 requests -> stop, second sweep untouched
    expect(byReserve.totals.requests).toBe(2);
    expect(byReserve.stopReason).toContain('credit reserve');

    n = 0;
    const byBudget = await runBulkSync({
      sweeps: [{ subject: 'Mathematics' }],
      maxRequests: 3,
      fetchPage: async () => ({
        data: [row(++n)],
        pagination: { nextCursor: `c${n}`, hasMore: true },
        meta: { creditsUsed: 1, creditsRemaining: 900 },
      }),
      insert: async () => true,
    });
    expect(byBudget.totals.requests).toBe(3);
    expect(byBudget.stopReason).toContain('request budget');
  });

  it('429 backs off then stops the whole sync', async () => {
    const sleeps: number[] = [];
    let calls = 0;
    const result = await runBulkSync({
      sweeps: [{ subject: 'Mathematics' }, { subject: 'Physics' }],
      paceMs: 2500,
      sleep: async (ms) => { sleeps.push(ms); },
      fetchPage: async () => { calls++; throw new Error('ALOC rate limited (429)'); },
      insert: async () => true,
    });
    expect(calls).toBe(3); // initial + 2 retries
    expect(sleeps.length).toBeGreaterThanOrEqual(2);
    expect(result.stopReason).toContain('rate limited');
    expect(result.sweeps).toHaveLength(1); // second sweep never started
  });

  it('targetPerSubject stops a subject across year sweeps', async () => {
    let n = 0;
    const result = await runBulkSync({
      sweeps: [
        { subject: 'Mathematics', year: 2024 },
        { subject: 'Mathematics', year: 2023 },
        { subject: 'Physics', year: 2024 },
      ],
      targetPerSubject: 2,
      alreadyImportedPerSubject: { Physics: 2 },
      fetchPage: async ({ subject }) => ({
        data: [row(++n, { subject }), row(++n, { subject })],
        pagination: { hasMore: false },
        meta: { creditsUsed: 1, creditsRemaining: 900 },
      }),
      insert: async () => true,
    });
    expect(result.totals.imported).toBe(2);
    expect(result.totals.requests).toBe(1);
  });

  it('dedups against existing DB keys and skips invalid rows', async () => {
    const existing = new Set([questionDedupKey(row(1).question, 'Mathematics')]);
    const result = await runBulkSync({
      sweeps: [{ subject: 'Mathematics' }],
      existingKeys: existing,
      fetchPage: async () => ({
        data: [row(1), row(2), { question: 'broken', options: ['a'], answer: 'A' },
               { ...row(3), answer: 'B', correct_index: 0 }],
      }),
      insert: async () => true,
    });
    expect(result.totals).toMatchObject({
      fetched: 4, imported: 1, skippedDuplicates: 1, skippedInvalid: 2,
    });
  });

  it('a failing sweep is recorded and does not abort other sweeps', async () => {
    const result = await runBulkSync({
      sweeps: [{ subject: 'Mathematics', year: 1990 }, { subject: 'Physics', year: 2020 }],
      fetchPage: async ({ subject }) => {
        if (subject === 'Mathematics') throw new Error('ALOC API error 404');
        return { data: [{ ...row(9), subject: 'Physics' }] };
      },
      insert: async () => true,
    });
    expect(result.sweeps[0].error).toContain('404');
    expect(result.sweeps[1].imported).toBe(1);
    expect(result.totals.imported).toBe(1);
  });

  it('dry run counts imports without inserting', async () => {
    const insert = vi.fn(async () => true);
    const result = await runBulkSync({
      sweeps: [{ subject: 'Mathematics' }],
      dryRun: true,
      fetchPage: async () => ({ data: [row(1), row(2)] }),
      insert,
    });
    expect(result.totals.imported).toBe(2);
    expect(insert).not.toHaveBeenCalled();
  });

  it('extractAlocPage reads cursor + credit meta', () => {
    expect(extractAlocPage([row(1)]).rows).toHaveLength(1);
    expect(extractAlocPage(null).rows).toEqual([]);
    const page = extractAlocPage({
      data: [row(1)],
      pagination: { nextCursor: 'abc', hasMore: true },
      meta: { creditsUsed: 1, creditsRemaining: 999 },
    });
    expect(page).toMatchObject({
      nextCursor: 'abc', hasMore: true, creditsUsed: 1, creditsRemaining: 999,
    });
  });
});
