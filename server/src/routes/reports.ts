import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { authMiddleware } from './auth.js';
import { getDb } from '../db/index.js';
import { notes } from '../db/schema/index.js';

// ============================================================================
// Report a wrong/broken question — POST /api/reports/question (authenticated)
//
// STORAGE CHOICE (documented, deliberate): there is no generic/reports table
// and this change must not touch the schema or automigrate. Reports are
// stored in the existing `notes` table, owned by the reporting student,
// tagged ['question-report', <reason>] with a clear title, so they persist
// in Postgres today with zero migration risk. Trade-off: the report is
// visible in the student's own Notes list (title makes its purpose clear),
// and triage means querying notes by tag until a dedicated table lands.
// The client also keeps a local copy (src/lib/reportError.js), so a failed
// POST never loses a report.
// ============================================================================

export const REPORT_REASONS = [
  'wrong_answer',
  'unclear_question',
  'bad_explanation',
  'duplicate_options',
  'other',
] as const;

export type ReportReason = (typeof REPORT_REASONS)[number];

export interface QuestionReport {
  questionId: string | null;
  questionText: string;
  reason: ReportReason;
  detail: string | null;
  subject: string | null;
  concept: string | null;
}

function cleanString(value: unknown, max: number): string | null | undefined {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string' && typeof value !== 'number') return undefined;
  const text = String(value).replace(/\s+/g, ' ').trim().slice(0, max);
  return text || null;
}

/**
 * Validate a report body. Returns { report } or { error } — pure, tested.
 * questionText is required (a report with nothing to inspect is useless);
 * everything else is optional and length-capped.
 */
export function validateReportPayload(body: unknown): { report: QuestionReport } | { error: string } {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'A report body is required' };
  }
  const b = body as Record<string, unknown>;
  const questionText = cleanString(b.questionText, 2000);
  if (questionText === undefined) return { error: 'questionText must be a string' };
  if (!questionText) return { error: 'questionText is required' };
  const reason = b.reason === undefined ? 'other' : b.reason;
  if (typeof reason !== 'string' || !(REPORT_REASONS as readonly string[]).includes(reason)) {
    return { error: `reason must be one of: ${REPORT_REASONS.join(', ')}` };
  }
  const questionId = cleanString(b.questionId, 120);
  const detail = cleanString(b.detail, 500);
  const subject = cleanString(b.subject, 80);
  const concept = cleanString(b.concept, 200);
  if (questionId === undefined || detail === undefined || subject === undefined || concept === undefined) {
    return { error: 'Report fields must be strings' };
  }
  return {
    report: {
      questionId,
      questionText,
      reason: reason as ReportReason,
      detail,
      subject,
      concept,
    },
  };
}

/** Note row for a validated report (pure — the storage contract). */
export function reportNoteValues(userId: string, report: QuestionReport) {
  const lines = [
    `Reason: ${report.reason}`,
    report.questionId ? `Question ID: ${report.questionId}` : null,
    report.subject ? `Subject: ${report.subject}` : null,
    report.concept ? `Concept: ${report.concept}` : null,
    '',
    'Question:',
    report.questionText,
    report.detail ? `\nStudent note: ${report.detail}` : null,
  ].filter((l) => l !== null);
  return {
    userId,
    title: `⚠ Question report — ${report.reason.replace(/_/g, ' ')}`,
    content: lines.join('\n'),
    concept: report.concept,
    subject: report.subject,
    tags: ['question-report', report.reason],
  };
}

export async function reportRoutes(app: FastifyInstance) {
  app.post('/api/reports/question', { preHandler: [authMiddleware] }, async (request: FastifyRequest, reply: FastifyReply) => {
    const authUser = (request as any).user;
    const validated = validateReportPayload(request.body);
    if ('error' in validated) {
      return reply.status(400).send({ success: false, error: validated.error });
    }
    try {
      const db = getDb();
      const inserted = await db
        .insert(notes)
        .values(reportNoteValues(authUser.userId, validated.report))
        .returning({ id: notes.id });
      return reply.status(201).send({
        success: true,
        data: { id: inserted[0]?.id ?? null, stored: 'notes', reason: validated.report.reason },
      });
    } catch (err) {
      request.log.error(err);
      return reply.status(500).send({ success: false, error: 'Could not save the report right now' });
    }
  });
}
