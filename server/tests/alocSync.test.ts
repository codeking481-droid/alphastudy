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
    expect(tagAlocConcept('Chemistry', 'During electrolysis, the cathode…')).toBe('Electrochemistry');
    expect(tagAlocConcept('Physics', 'A lens of focal length 10 cm forms an image…'))
      .toBe('Light and optical instruments');
    expect(tagAlocConcept('English', 'Choose the word nearest in meaning to BRIEF'))
      .toBe('Synonyms & antonyms');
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
    expect(huge.length).toBeLessThanOrEqual(60);
  });
});

describe('runBulkSync (mocked ALOC pages)', () => {
  it('paginates until a short page, dedups across pages, counts explanations', async () => {
    const pages: Record<number, any> = {
      1: { data: [row(1, { explanation: 'worked' }), row(2)] },
      2: { data: [row(2), row(3)] }, // row(2) repeats -> duplicate
      3: { data: [row(4)] }, // short page -> stop
    };
    const inserted: any[] = [];
    const result = await runBulkSync({
      sweeps: [{ subject: 'Mathematics', year: 2020, examType: 'JAMB' }],
      pageSize: 2,
      fetchPage: async ({ page }) => pages[page] || { data: [] },
      insert: async (q) => { inserted.push(q); return true; },
    });
    expect(result.totals).toMatchObject({
      pages: 3, fetched: 5, imported: 4, skippedDuplicates: 1, withExplanation: 1,
    });
    expect(inserted.map((q) => q.questionText)).toHaveLength(4);
    expect(inserted[0].provenance).toBe('third_party_sourced');
  });

  it('respects totalPages hint and page cap', async () => {
    const fetchPage = vi.fn(async () => ({
      data: [row(1), row(2)],
      pagination: { totalPages: 2 },
    }));
    const result = await runBulkSync({
      sweeps: [{ subject: 'Mathematics' }],
      pageSize: 2,
      maxPagesPerSweep: 20,
      fetchPage,
      insert: async () => true,
    });
    expect(fetchPage).toHaveBeenCalledTimes(2);
    expect(result.totals.pages).toBe(2);
  });

  it('dedups against existing DB keys and skips invalid rows', async () => {
    const existing = new Set([questionDedupKey(row(1).question, 'Mathematics')]);
    const result = await runBulkSync({
      sweeps: [{ subject: 'Mathematics' }],
      pageSize: 50,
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
      pageSize: 50,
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

  it('extractAlocPage handles payload shapes', () => {
    expect(extractAlocPage([row(1)]).rows).toHaveLength(1);
    expect(extractAlocPage({ questions: [row(1)] }).rows).toHaveLength(1);
    expect(extractAlocPage(null).rows).toEqual([]);
    expect(extractAlocPage({ data: [], last_page: 7 }).totalPages).toBe(7);
  });
});
