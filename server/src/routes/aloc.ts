import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { eq } from 'drizzle-orm';
import { authMiddleware, adminMiddleware } from './auth.js';
import {
  normalizeAlocQuestions,
  questionDedupKey,
  type NormalizedQuestion,
} from '../services/aloc.js';
import { planSweeps, runBulkSync } from '../services/alocSync.js';

// Re-exported so the normalizer is reachable/unit-testable from the route
// module as well as from services/aloc.ts.
export { normalizeAlocQuestion, normalizeAlocQuestions } from '../services/aloc.js';

const ALOC_BASE = 'https://dev.aloc.com.ng/api/v1';

/**
 * Max questions per ALOC request. UTME needs 40 per subject and 60 for Use
 * of English, so the old cap of 50 made a full English paper impossible;
 * 100 leaves headroom for invalid/duplicate rows being dropped on sync.
 */
export const ALOC_MAX_LIMIT = 100;

export function clampAlocLimit(raw: unknown, fallback: number): number {
  const n = typeof raw === 'string' ? parseInt(raw, 10) : Number(raw);
  if (!Number.isFinite(n) || n < 1) return fallback;
  return Math.min(Math.floor(n), ALOC_MAX_LIMIT);
}

interface AlocStatus {
  configured: boolean;
  reachable: boolean;
  authorized: boolean;
  lastSuccess: string | null;
  lastFailure: string | null;
  importedCount: number;
}

const alocStatus: AlocStatus = {
  configured: false, reachable: false, authorized: false,
  lastSuccess: null, lastFailure: null, importedCount: 0,
};

// 5-min in-memory cache to avoid hammering ALOC on every portal launch
const alocCache = new Map<string, { data: any; expires: number }>();
const CACHE_TTL = 5 * 60 * 1000;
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
  return res.json();
}

interface AlocQueryParams {
  subject?: string;
  examType?: string;
  year?: string | number;
  /** Concept/topic search term — forwarded to ALOC and used to tag syncs. */
  search?: string;
  limit?: string | number;
  /** 1-based page for bulk sweeps; forwarded when > 1. */
  page?: string | number;
}

function buildAlocParams(
  input: AlocQueryParams,
  defaultLimit: number,
): Record<string, string> {
  const params: Record<string, string> = {};
  if (input.subject) params.subject = input.subject;
  if (input.examType) params.examType = input.examType;
  if (input.year) params.year = String(input.year);
  // Concept targeting: previously `search` was read by nobody, so
  // "Quadratic Equations" practice returned any Mathematics questions.
  if (input.search) params.search = input.search;
  const page = Number(input.page);
  if (Number.isInteger(page) && page > 1) params.page = String(page);
  params.limit = String(clampAlocLimit(input.limit, defaultLimit));
  return params;
}

async function loadExistingKeys(subject?: string): Promise<Set<string>> {
  const { getDb } = await import('../db/index.js');
  const { questions: questionsTable } = await import('../db/schema/index.js');
  const db = getDb();
  let query = db
    .select({ questionText: questionsTable.questionText, subject: questionsTable.subject })
    .from(questionsTable);
  if (subject) query = query.where(eq(questionsTable.subject, subject));
  const rows = await query;
  return new Set(
    rows.map((row: any) => questionDedupKey(row.questionText || '', row.subject || '')),
  );
}

async function insertQuestion(q: NormalizedQuestion): Promise<boolean> {
  try {
    const { getDb } = await import('../db/index.js');
    const { questions: questionsTable } = await import('../db/schema/index.js');
    await getDb().insert(questionsTable).values(q as any);
    return true;
  } catch {
    return false; // e.g. constraint violation — skip row, keep importing
  }
}

export async function alocRoutes(app: FastifyInstance) {
  app.get('/api/aloc/health', { preHandler: [authMiddleware] }, async () => {
    return { success: true, data: alocStatus };
  });

  app.get('/api/aloc/questions', { preHandler: [authMiddleware] }, async (request: FastifyRequest, reply: FastifyReply) => {
    const apiKey = process.env.ALOC_API_KEY;
    if (!apiKey) return reply.status(503).send({ success: false, error: 'ALOC_API_KEY not configured' });

    const query = request.query as AlocQueryParams;

    try {
      const params = buildAlocParams(query, 20);
      const key = cacheKey(params);
      const cached = alocCache.get(key);
      if (cached && cached.expires > Date.now()) {
        return reply.send({ success: true, data: cached.data });
      }
      const data = await alocRequest('/questions', apiKey, params);
      alocCache.set(key, { data, expires: Date.now() + CACHE_TTL });
      alocStatus.configured = true; alocStatus.reachable = true; alocStatus.authorized = true;
      alocStatus.lastSuccess = new Date().toISOString();
      return reply.send({ success: true, data });
    } catch (error: any) {
      alocStatus.configured = true; alocStatus.lastFailure = new Date().toISOString();
      if (error.message.includes('401') || error.message.includes('403')) alocStatus.authorized = false;
      else if (error.message.includes('Rate limited')) return reply.status(429).send({ success: false, error: error.message });
      else alocStatus.reachable = false;
      return reply.status(502).send({ success: false, error: 'ALOC request failed' });
    }
  });

  // Sync writes into the shared question bank and spends ALOC quota, so
  // it is an admin/system operation — students read questions, they do
  // not import them. (The insert itself stays server-side direct-to-DB.)
  app.post('/api/aloc/sync', { preHandler: [authMiddleware, adminMiddleware] }, async (request: FastifyRequest, reply: FastifyReply) => {
    const apiKey = process.env.ALOC_API_KEY;
    if (!apiKey) return reply.status(503).send({ success: false, error: 'ALOC_API_KEY not configured' });

    const body = (request.body as AlocQueryParams) || {};
    const { subject, examType, year, search } = body;

    try {
      // Respect the requested limit (exams need 40-60) up to the sane cap.
      const params = buildAlocParams(body, 50);
      const data = await alocRequest('/questions', apiKey, params) as any;
      const alocQuestions = data.data || data.questions || data || [];
      if (!Array.isArray(alocQuestions)) {
        return reply.send({
          success: true,
          data: { imported: 0, total: 0, skippedInvalid: 0, skippedDuplicates: 0 },
        });
      }

      const { getDb } = await import('../db/index.js');
      const { questions: questionsTable } = await import('../db/schema/index.js');
      const db = getDb();

      // Dedup against rows already stored (by normalized text + subject).
      // Scoped to the requested subject when known to keep the scan small.
      let existingQuery = db
        .select({
          questionText: questionsTable.questionText,
          subject: questionsTable.subject,
        })
        .from(questionsTable);
      if (subject) {
        existingQuery = existingQuery.where(eq(questionsTable.subject, subject));
      }
      const existingRows = await existingQuery;
      const existingKeys = new Set<string>(
        existingRows.map((row: any) =>
          questionDedupKey(row.questionText || '', row.subject || ''),
        ),
      );

      // Validate + normalize: unparseable rows (including any whose answer
      // key cannot be determined) are skipped, never inserted with a
      // guessed answer. Synced concept = search term when provided.
      const { questions, skippedInvalid, skippedDuplicates } =
        normalizeAlocQuestions(
          alocQuestions,
          { subject, examType, year, search },
          existingKeys,
        );

      let imported = 0;
      for (const q of questions) {
        try {
          await db.insert(questionsTable).values(q);
          imported++;
        } catch {
          // Individual insert failure (e.g. constraint) — skip that row,
          // keep importing the rest.
        }
      }
      alocStatus.importedCount += imported;
      return reply.send({
        success: true,
        data: {
          imported,
          total: alocQuestions.length,
          skippedInvalid,
          skippedDuplicates,
        },
      });
    } catch (error: any) {
      console.error('ALOC sync failed:', error?.message);
      return reply.status(502).send({ success: false, error: 'ALOC request failed' });
    }
  });
  // Bulk bank build: pagination-aware subject/year/search sweeps.
  // Body: { subjects?: string[], years?: (string|number)[], searches?: string[],
  //         examType?, pageSize?, maxPagesPerSweep?, dryRun? }
  // Caps live in services/alocSync.ts (60 sweeps, 100/page, 20 pages/sweep).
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
      const existingKeys = await loadExistingKeys(
        sweeps.length === 1 ? sweeps[0].subject : undefined,
      );
      const result = await runBulkSync({
        sweeps,
        existingKeys,
        pageSize: clampAlocLimit(body.pageSize, 50),
        maxPagesPerSweep: body.maxPagesPerSweep,
        dryRun: body.dryRun === true,
        fetchPage: async (params) => {
          const data = await alocRequest('/questions', apiKey, buildAlocParams(params, 50));
          alocStatus.configured = true; alocStatus.reachable = true; alocStatus.authorized = true;
          alocStatus.lastSuccess = new Date().toISOString();
          return data;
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
