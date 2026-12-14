import { describe, it, expect, vi } from 'vitest';
import {
  validateAiQuestionBatch,
  buildSolverPrompt,
  parseSolverVerdicts,
  filterBySolverAgreement,
  verifyAiQuestions,
  AI_SOLVER_TEMPERATURE,
} from '../src/services/questionValidation.js';
// @ts-expect-error plain-JS client module - frontend helpers mirror the same gates
import { validateAiQuestions, applySolverVerdicts } from '../../src/lib/questions.js';

// ============================================================================
// AI question supplement hardening — mock solver only, no Groq key.
// ============================================================================

const good = (n: number, correct = 1) => ({
  question_text: `Generated question ${n}: which value equals ${n} squared?`,
  options: [`${n}`, `${n * n}`, `${n + n}`, '0'],
  correct_index: correct,
  explanation: `Squaring means multiplying by itself: ${n} x ${n} = ${n * n}, so that option is correct.`,
});

describe('gate 1: schema validation', () => {
  it('accepts valid batch, labels provenance honestly', () => {
    const { questions, rejected } = validateAiQuestionBatch({ questions: [good(3), good(4)] });
    expect(questions).toHaveLength(2);
    expect(rejected).toBe(0);
    expect(questions[0].provenance).toBe('ai_generated');
    expect(questions[0].source_label).toMatch(/not an official/i);
  });

  it('rejects short explanations, dup options, bad keys, leaked answers, duplicates', () => {
    const batch = [
      good(3),
      { ...good(4), explanation: 'short' },
      { ...good(5), options: ['1', '1', '2', '3'] },
      { ...good(6), correct_index: 7 },
      { ...good(7), question_text: 'The correct answer is B. Pick one?' },
      good(3), // duplicate text
      { question_text: 'incomplete' },
    ];
    const { questions, rejected } = validateAiQuestionBatch(batch);
    expect(questions).toHaveLength(1);
    expect(rejected).toBe(6);
  });
});

describe('gate 2: second-pass solve agreement', () => {
  it('solver prompt withholds generator keys', () => {
    const { questions } = validateAiQuestionBatch([good(3)]);
    const prompt = buildSolverPrompt(questions);
    expect(prompt).toContain('Generated question 3');
    expect(prompt).not.toContain('correct_index": 1');
    expect(prompt).toMatch(/ambiguous/);
  });

  it('keeps only agreeing questions; -1 and missing verdicts reject', () => {
    const { questions } = validateAiQuestionBatch([good(3), good(4), good(5), good(6)]);
    const { questions: kept, rejected } = filterBySolverAgreement(questions, [
      { index: 0, correct_index: 1 }, // agrees
      { index: 1, correct_index: 0 }, // disagrees with generator key 1
      { index: 2, correct_index: -1 }, // solver says ambiguous
      // index 3 missing
    ]);
    expect(kept).toHaveLength(1);
    expect(rejected).toBe(3);
  });

  it('unparseable solver output rejects everything', () => {
    expect(parseSolverVerdicts('nonsense')).toBeNull();
    expect(parseSolverVerdicts({ answers: [{ index: 0, correct_index: 9 }] })).toBeNull();
    const { questions } = validateAiQuestionBatch([good(3)]);
    expect(filterBySolverAgreement(questions, null).questions).toEqual([]);
  });

  it('verifyAiQuestions: solver called at temperature 0, disagreement dropped', async () => {
    const solver = vi.fn(async (_prompt: string, _temp: number) => ({
      answers: [
        { index: 0, correct_index: 1 },
        { index: 1, correct_index: 2 }, // generator said 1 -> drop
      ],
    }));
    const result = await verifyAiQuestions([good(3), good(4)], solver);
    expect(solver).toHaveBeenCalledWith(expect.any(String), AI_SOLVER_TEMPERATURE);
    expect(AI_SOLVER_TEMPERATURE).toBe(0);
    expect(result.questions).toHaveLength(1);
    expect(result.rejectedBySolver).toBe(1);
  });

  it('verifyAiQuestions: solver failure rejects the whole batch', async () => {
    const solver = vi.fn(async () => { throw new Error('groq down'); });
    const result = await verifyAiQuestions([good(3)], solver);
    expect(result.questions).toEqual([]);
    expect(result.rejectedBySolver).toBe(1);
  });
});

describe('frontend mirror helpers', () => {
  it('validateAiQuestions requires worked explanations', () => {
    const out = validateAiQuestions([good(3), { ...good(4), explanation: 'because' }], {});
    expect(out).toHaveLength(1);
    expect(out[0].provenance).toBe('ai_generated');
  });

  it('applySolverVerdicts keeps agreement only', () => {
    const qs = validateAiQuestions([good(3), good(4)], {});
    const kept = applySolverVerdicts(qs, [
      { index: 0, correct_index: 1 },
      { index: 1, correct_index: 0 },
    ]);
    expect(kept).toHaveLength(1);
    expect(applySolverVerdicts(qs, null)).toEqual([]);
    expect(applySolverVerdicts(qs, [])).toEqual([]);
  });
});
