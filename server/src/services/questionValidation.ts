// ============================================================================
// AI-generated question hardening (server-side mirror of src/lib/questions.js).
//
// AI questions are a supplement, never a source of truth. Before any AI
// question is served or stored it must pass BOTH gates:
//   1. Schema validation (zod): exactly 4 distinct non-empty options, key in
//      0..3, and a real worked explanation (>= 40 chars) — not a placeholder.
//   2. Second-pass solve / self-consistency: an independent solver call at
//      temperature 0, which never sees the generator's keys, must agree with
//      each key. Disagreement, ambiguity (-1), missing verdicts, or a failed
//      solver call all reject the question.
//
// The solver is injected, so this is fully mock-testable with no Groq key.
// ============================================================================

import { z } from 'zod';

export const AI_QUESTION_TEMPERATURE = 0.2; // generation: correctness > creativity
export const AI_SOLVER_TEMPERATURE = 0; // solve-check: deterministic

export const aiQuestionSchema = z.object({
  question_text: z.string().trim().min(10),
  options: z
    .array(z.string().trim().min(1))
    .length(4)
    .refine(
      (opts) =>
        new Set(opts.map((o) => o.toLowerCase().replace(/\s+/g, ' '))).size === 4,
      { message: 'options must be distinct' },
    ),
  correct_index: z.number().int().min(0).max(3),
  explanation: z.string().trim().min(40),
});

export interface AiQuestion {
  question_text: string;
  options: string[];
  correct_index: number;
  explanation: string;
  concept?: string;
  subject?: string;
  difficulty: string;
  provenance: 'ai_generated';
  source_label: string;
}

export interface AiValidationResult {
  questions: AiQuestion[];
  rejected: number;
}

/** Gate 1: schema-validate a raw AI batch, dropping anything invalid/dup. */
export function validateAiQuestionBatch(
  rawList: unknown,
  context: { concept?: string; subject?: string; difficulty?: string } = {},
): AiValidationResult {
  const list = Array.isArray(rawList)
    ? rawList
    : Array.isArray((rawList as any)?.questions)
      ? (rawList as any).questions
      : [];
  const questions: AiQuestion[] = [];
  const seen = new Set<string>();
  let rejected = 0;
  for (const raw of list) {
    const parsed = aiQuestionSchema.safeParse(raw);
    if (!parsed.success) {
      rejected++;
      continue;
    }
    const q = parsed.data;
    if (/correct answer is|answer:\s*[a-d]\b/i.test(q.question_text)) {
      rejected++; // stem leaks its own key
      continue;
    }
    const key = q.question_text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    if (seen.has(key)) {
      rejected++;
      continue;
    }
    seen.add(key);
    questions.push({
      ...q,
      concept: context.concept,
      subject: context.subject,
      difficulty: context.difficulty || 'intermediate',
      provenance: 'ai_generated',
      source_label: 'AI-generated practice — not an official exam question',
    });
  }
  return { questions, rejected };
}

export interface SolverVerdict {
  index: number;
  correct_index: number;
}

/** Prompt for the independent solver. Generator keys are withheld. */
export function buildSolverPrompt(questions: AiQuestion[]): string {
  const listing = questions
    .map(
      (q, i) =>
        `${i}. ${q.question_text}\n${q.options.map((o, j) => `   ${j}: ${o}`).join('\n')}`,
    )
    .join('\n\n');
  return `Solve each multiple-choice question independently and carefully. Work out the answer yourself; do not guess. If a question is ambiguous or has no correct option, use correct_index -1 for it.

${listing}

Return JSON: { "answers": [ { "index": 0, "correct_index": 0 }, ... ] } with one entry per question, in order.`;
}

export const solverResponseSchema = z.object({
  answers: z.array(
    z.object({
      index: z.number().int().min(0),
      correct_index: z.number().int().min(-1).max(3),
    }),
  ),
});

/** Parse a solver response (object, {answers}, or bare array). Null = reject all. */
export function parseSolverVerdicts(raw: unknown): SolverVerdict[] | null {
  const candidate = Array.isArray(raw) ? { answers: raw } : raw;
  const parsed = solverResponseSchema.safeParse(candidate);
  return parsed.success ? parsed.data.answers : null;
}

/** Gate 2: keep only questions whose key the independent solver agrees with. */
export function filterBySolverAgreement(
  questions: AiQuestion[],
  verdicts: SolverVerdict[] | null,
): { questions: AiQuestion[]; rejected: number } {
  if (!verdicts) return { questions: [], rejected: questions.length };
  const byIndex = new Map(verdicts.map((v) => [v.index, v.correct_index]));
  const kept = questions.filter((q, i) => byIndex.get(i) === q.correct_index);
  return { questions: kept, rejected: questions.length - kept.length };
}

export type SolverFn = (prompt: string, temperature: number) => Promise<unknown>;

/**
 * Full hardening pipeline with an injected solver (mock in tests, Groq via
 * /api/llm/invoke in production). A solver failure rejects the whole batch:
 * unverified AI questions are never served or stored.
 */
export async function verifyAiQuestions(
  rawList: unknown,
  solver: SolverFn,
  context: { concept?: string; subject?: string; difficulty?: string } = {},
): Promise<{ questions: AiQuestion[]; rejectedInvalid: number; rejectedBySolver: number }> {
  const { questions: candidates, rejected } = validateAiQuestionBatch(rawList, context);
  if (!candidates.length) {
    return { questions: [], rejectedInvalid: rejected, rejectedBySolver: 0 };
  }
  let verdicts: SolverVerdict[] | null = null;
  try {
    verdicts = parseSolverVerdicts(
      await solver(buildSolverPrompt(candidates), AI_SOLVER_TEMPERATURE),
    );
  } catch {
    verdicts = null;
  }
  const { questions, rejected: rejectedBySolver } = filterBySolverAgreement(candidates, verdicts);
  return { questions, rejectedInvalid: rejected, rejectedBySolver };
}
