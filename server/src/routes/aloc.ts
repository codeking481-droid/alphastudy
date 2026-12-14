import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { and, eq, sql } from 'drizzle-orm';
import { authMiddleware, adminMiddleware } from './auth.js';
import {
  normalizeAlocQuestions,
  questionDedupKey,
  alocSubjectSlug,
  appSubjectName,
  alocExamType,
  appExamName,
  type NormalizedQuestion,
} from '../services/aloc.js';
import { planSweeps, runBulkSync, extractAlocPage } from '../services/alocSync.js';

// Re-exported so the normalizer is reachable/unit-testable from the route
// module as well as from services/aloc.ts.
export { normalizeAlocQuestion, normalizeAlocQuestions } from '../services/aloc.js';

const ALOC_BASE = 'https://dev.aloc.com.ng/api/v1';

/**
 * Station v1 hard max per request: limit default 10, MAX 15, and every
 * request costs 1 credit. Anything larger is clamped, never forwarded.
 */
export const ALOC_MAX_LIMIT = 15;

export function clampAlocLimit(raw: unknown, fallback: number): number {
  const n = typeof raw === 'string' ? parseInt(raw, 10) : Number(raw);
  if (!Number.isFinite(n) || n < 1) return Math.min(fallback, ALOC_MAX_LIMIT);
  return Math.min(Math.floor(n), ALOC_MAX_LIMIT);
}

interface AlocStatus {
  configured: boolean;
  reachable: boolean;
  authorized: boolean;
  lastSuccess: string | null;
  lastFailure: string | null;
  importedCount: number;
  creditsRemaining: number | null;
}

const alocStatus: AlocStatus = {
  configured: false, reachable: false, authorized: false,
  lastSuccess: null, lastFailure: null, importedCount: 0,
  creditsRemaining: null,
};

// Upstream responses are cached 1h. The proxy serves from the local bank
// first (see GET /questions), so upstream is only a pre-sync fallback and
// cannot burn credits per student request: cache + hourly cap below.
const alocCache = new Map<string, { data: any; expires: number }>();
const CACHE_TTL = 60 * 60 * 1000;
const UPSTREAM_HOURLY_CAP = 30;
let upstreamWindowStart = 0;
let upstreamWindowCount = 0;
function cacheKey(params: Record<string, string>) { return JSON.stringify(params); }

export const ALOC_FETCH_TIMEOUT_MS = 20_000;

async function alocRequest(endpoint: string, apiKey: string, params?: Record<string, string>) {
  const url = new URL(`${ALOC_BASE}${endpoint}`);
  if (params) for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  let res: Response;
  try {
    res = await fetch(url.toString(), {
      headers: { 'X-API-Key': apiKey },
      signal: AbortSignal.timeout(ALOC_FETCH_TIMEOUT_MS),
    });
  } catch (error: any) {
    if (error?.name === 'TimeoutError' || error?.name === 'AbortError') {
      throw new Error('ALOC request timed out');
    }
    throw new Error('ALOC request failed');
  }
  if (res.status === 429) {
    const retryAfter = res.headers.get('Retry-After');
    throw new Error(`Rate limited. Retry after ${retryAfter || '60'}s`);
  }
  // Never echo the upstream body: it can carry provider internals and is
  // forwarded verbatim to clients by the route error handlers.
  if (!res.ok) throw new Error(`ALOC API error ${res.status}`);
  const data = await res.json();
  const { creditsRemaining } = extractAlocPage(data);
  if (creditsRemaining !== undefined) alocStatus.creditsRemaining = creditsRemaining;
  alocStatus.configured = true; alocStatus.reachable = true; alocStatus.authorized = true;
  alocStatus.lastSuccess = new Date().toISOString();
  return data;
}

interface AlocQueryParams {
  subject?: string;
  examType?: string;
  year?: string | number;
  /** Concept/topic search term (app-side concept filter; not forwarded —
   *  Station v1 has no verified search param, and guessing params risks
   *  400s. Concept targeting happens via the local bank's concept tags.) */
  search?: string;
  concept?: string;
  limit?: string | number;
  /** Opaque Station v1 cursor, forwarded verbatim. */
  cursor?: string;
}

/** Build Station v1 query params: slug subject, lowercase exam, cursor. */
export function buildAlocParams(
  input: AlocQueryParams,
  defaultLimit: number,
): Record<string, string> {
  const params: Record<string, string> = {};
  const slug = alocSubjectSlug(input.subject);
  if (slug) params.subject = slug;
  params.examType = alocExamType(input.examType);
  if (input.year) params.year = String(input.year);
  if (input.cursor) params.cursor = String(input.cursor);
  params.limit = String(clampAlocLimit(input.limit, defaultLimit));
  return params;
}

async function loadExisting(): Promise<{ keys: Set<string>; externalIds: Set<string> }> {
  const { getDb } = await import('../db/index.js');
  const { questions: questionsTable } = await import('../db/schema/index.js');
  const rows = await getDb()
    .select({
      questionText: questionsTable.questionText,
      subject: questionsTable.subject,
      exam: questionsTable.exam,
      externalId: questionsTable.externalId,
    })
    .from(questionsTable);
  const keys = new Set<string>();
  const externalIds = new Set<string>();
  for (const row of rows as any[]) {
    keys.add(questionDedupKey(row.questionText || '', row.subject || '', row.exam || 'JAMB'));
    if (row.externalId) externalIds.add(row.externalId);
  }
  return { keys, externalIds };
}

function toRow(q: NormalizedQuestion) {
  const { conceptMapped: _conceptMapped, ...row } = q;
  return row;
}

async function insertQuestion(q: NormalizedQuestion): Promise<boolean> {
  try {
    const { getDb } = await import('../db/index.js');
    const { questions: questionsTable } = await import('../db/schema/index.js');
    await getDb().insert(questionsTable).values(toRow(q) as any);
    return true;
  } catch {
    return false; // e.g. unique external_id — skip row, keep importing
  }
}

/**
 * Serve imported ALOC rows from the local bank in Station-v1-ish shape
 * (frontend normalizer reads text/options/correctAnswer). Zero credits.
 * Concept-filtered when a search/concept is given (strict: no off-concept
 * filler); otherwise a shuffled subject pool for mock/subject practice.
 */
async function serveFromBank(query: AlocQueryParams, limit: number): Promise<any[] | null> {
  try {
    const { getDb } = await import('../db/index.js');
    const { questions: t } = await import('../db/schema/index.js');
    const subject = appSubjectName(query.subject);
    const exam = appExamName(query.examType);
    const concept = query.search || query.concept;
    const conditions: any[] = [
      eq(t.provenance, 'third_party_sourced'),
      eq(t.exam, exam),
    ];
    if (subject) conditions.push(eq(t.subject, subject));
    if (concept) conditions.push(eq(t.concept, concept));
    const rows = await getDb()
      .select()
      .from(t)
      .where(and(...conditions))
      .orderBy(sql`random()`)
      .limit(limit);
    return (rows as any[]).map((r) => ({
      id: r.externalId || r.id,
      text: r.questionText,
      options: r.options,
      correctAnswer: 'ABCD'[r.correctIndex],
      correct_index: r.correctIndex,
      examType: exam,
      subject: r.subject,
      concept: r.concept,
      topic: r.topic,
      difficulty: r.difficulty,
      provenance: 'aloc_sourced',
      source_label: r.sourceLabel,
      explanation: r.explanation || '',
    }));
  } catch {
    return null; // bank unavailable (e.g. mocked DB) -> upstream fallback
  }
}

export async function alocRoutes(app: FastifyInstance) {
  app.get('/api/aloc/health', { preHandler: [authMiddleware] }, async () => {
    return {
      success: true,
      data: { ...alocStatus, configured: Boolean(process.env.ALOC_API_KEY) },
    };
  });

  app.get('/api/aloc/questions', { preHandler: [authMiddleware] }, async (request: FastifyRequest, reply: FastifyReply) => {
    const query = request.query as AlocQueryParams;
    const requested = Math.min(
      Math.max(1, parseInt(String(query.limit ?? '15'), 10) || 15),
      100,
    );

    // 1) Local bank first: imported past questions, zero credits. When the
    //    bank has any rows for this subject/concept we never go upstream —
    //    later tiers (DB/seed/AI) top up short sets.
    const bank = await serveFromBank(query, requested);
    if (bank && bank.length > 0) {
      return reply.send({
        success: true,
        data: { data: bank, source: 'local_bank' },
      });
    }
    // Concept practice with an empty concept slice: do not burn a credit
    // on an untargeted upstream page; let other tiers serve the concept.
    if ((query.search || query.concept) && bank !== null) {
      // Only short-circuit when the subject bank exists at all.
      const subjectBank = await serveFromBank(
        { subject: query.subject, examType: query.examType },
        1,
      );
      if (subjectBank && subjectBank.length > 0) {
        return reply.send({ success: true, data: { data: [], source: 'local_bank' } });
      }
    }

    // 2) Pre-sync fallback: one cached, capped upstream page.
    const apiKey = process.env.ALOC_API_KEY;
    if (!apiKey) return reply.status(503).send({ success: false, error: 'ALOC_API_KEY not configured' });

    try {
      const params = buildAlocParams(query, 15);
      const key = cacheKey(params);
      const cached = alocCache.get(key);
      if (cached && cached.expires > Date.now()) {
        return reply.send({ success: true, data: cached.data });
      }
      const now = Date.now();
      if (now - upstreamWindowStart > 60 * 60 * 1000) {
        upstreamWindowStart = now;
        upstreamWindowCount = 0;
      }
      if (upstreamWindowCount >= UPSTREAM_HOURLY_CAP) {
        return reply.status(429).send({
          success: false,
          error: 'ALOC upstream budget for this hour reached; local bank will serve once synced',
        });
      }
      upstreamWindowCount++;
      const data = await alocRequest('/questions', apiKey, params);
      alocCache.set(key, { data, expires: Date.now() + CACHE_TTL });
      return reply.send({ success: true, data });
    } catch (error: any) {
      alocStatus.configured = true; alocStatus.lastFailure = new Date().toISOString();
      if (error.message.includes('401') || error.message.includes('403')) alocStatus.authorized = false;
      else if (error.message.includes('Rate limited')) return reply.status(429).send({ success: false, error: error.message });
      else alocStatus.reachable = false;
      return reply.status(502).send({ success: false, error: 'ALOC request failed' });
    }
  });

  // Sync writes into the shared question bank and spends ALOC credits, so
  // it is an admin/system operation — students read questions, they do
  // not import them. (The insert itself stays server-side direct-to-DB.)
  app.post('/api/aloc/sync', { preHandler: [authMiddleware, adminMiddleware] }, async (request: FastifyRequest, reply: FastifyReply) => {
    const apiKey = process.env.ALOC_API_KEY;
    if (!apiKey) return reply.status(503).send({ success: false, error: 'ALOC_API_KEY not configured' });

    const body = (request.body as AlocQueryParams) || {};
    const { subject, examType, year, search } = body;

    try {
      const params = buildAlocParams(body, 15);
      const data = await alocRequest('/questions', apiKey, params) as any;
      const page = extractAlocPage(data);
      const alocQuestions = page.rows;

      const { keys, externalIds } = await loadExisting();
      const batch = normalizeAlocQuestions(
        alocQuestions,
        { subject, examType, year, search },
        keys,
        externalIds,
      );

      let imported = 0;
      for (const q of batch.questions) {
        if (await insertQuestion(q)) imported++;
      }
      alocStatus.importedCount += imported;
      return reply.send({
        success: true,
        data: {
          imported,
          total: alocQuestions.length,
          skippedInvalid: batch.skippedInvalid,
          skippedDuplicates: batch.skippedDuplicates,
          skippedImage: batch.skippedImage,
          skippedPassage: batch.skippedPassage,
          skippedSynthetic: batch.skippedSynthetic,
          nextCursor: page.nextCursor ?? null,
          hasMore: page.hasMore,
          creditsUsed: page.creditsUsed ?? 1,
          creditsRemaining: page.creditsRemaining ?? null,
        },
      });
    } catch (error: any) {
      console.error('ALOC sync failed:', error?.message);
      return reply.status(502).send({ success: false, error: 'ALOC request failed' });
    }
  });

  // Bulk bank build: cursor-paginated subject/year sweeps with credit
  // guard. Body: { subjects?, years?, searches?, examType?, pageSize?,
  // maxPagesPerSweep?, maxRequests?, creditReserve?, targetPerSubject?,
  // dryRun? }. Defaults are credit-safe (<=120 requests, 100 reserve).
  app.post('/api/aloc/sync/bulk', { preHandler: [authMiddleware, adminMiddleware] }, async (request: FastifyRequest, reply: FastifyReply) => {
    const apiKey = process.env.ALOC_API_KEY;
    if (!apiKey) return reply.status(503).send({ success: false, error: 'ALOC_API_KEY not configured' });

    const body = (request.body as any) || {};
    const sweeps = planSweeps({
      subjects: Array.isArray(body.subjects) ? body.subjects.slice(0, 8) : undefined,
      years: Array.isArray(body.years) ? body.years.slice(0, 15) : undefined,
      searches: Array.isArray(body.searches) ? body.searches.slice(0, 20) : undefined,
      examType: body.examType,
    });

    try {
      const { keys, externalIds } = await loadExisting();
      const result = await runBulkSync({
        sweeps,
        existingKeys: keys,
        existingExternalIds: externalIds,
        pageSize: clampAlocLimit(body.pageSize, 15),
        maxPagesPerSweep: body.maxPagesPerSweep,
        maxRequests: Math.min(Math.max(1, Number(body.maxRequests) || 120), 200),
        creditReserve: Math.max(0, Number(body.creditReserve ?? 100) || 0),
        targetPerSubject: Number(body.targetPerSubject) || undefined,
        paceMs: 2500,
        dryRun: body.dryRun === true,
        fetchPage: async (params) => {
          return alocRequest('/questions', apiKey, buildAlocParams(params, 15));
        },
        insert: insertQuestion,
      });
      alocStatus.importedCount += body.dryRun === true ? 0 : result.totals.imported;
      return reply.send({ success: true, data: result });
    } catch (error: any) {
      console.error('ALOC bulk sync failed:', error?.message);
      alocStatus.configured = true; alocStatus.lastFailure = new Date().toISOString();
      return reply.status(502).send({ success: false, error: 'ALOC request failed' });
    }
  });
}
