// ============================================================================
// ALOC Station v1 bulk bank sync: cursor-paginated subject/year sweeps.
//
// Station v1 facts (dev.aloc.com.ng/api/docs, verified 2026-12-14):
//   - Cursor pagination: pagination.nextCursor / pagination.hasMore,
//     pass ?cursor= for the next page. limit default 10, MAX 15.
//   - 1 credit per request (L1); response meta.creditsUsed /
//     meta.creditsRemaining. Free tier 1000 credits/mo, 30 requests/min.
//
// Credit guard: the sync tracks meta credits, hard-stops before the
// reserve (default 100 credits left untouched) or the request budget is
// spent, paces requests (default caller-set, CLI uses 2.5s), and backs
// off on 429 before giving up. Targets stop sweeps early — we import a
// balanced bank, we do not hoard credits.
//
// Everything external is injected (fetchPage, insert, existingKeys,
// existingExternalIds, sleep), so sweep logic is fixture/mock tested only.
// ============================================================================

import {
  normalizeAlocQuestions,
  questionDedupKey,
  appSubjectName,
  type NormalizedQuestion,
} from './aloc.js';

export interface AlocSweep {
  /** App subject name ('Use of English'); slug mapping happens at fetch. */
  subject?: string;
  examType?: string;
  year?: string | number;
  /** Concept/topic search term; also becomes the concept tag for its rows. */
  search?: string;
}

export interface AlocPageParams extends AlocSweep {
  limit: number;
  /** Opaque cursor from the previous page; undefined for the first page. */
  cursor?: string;
}

/** Returns the raw ALOC payload (any shape) for one page. */
export type AlocFetchPage = (params: AlocPageParams) => Promise<unknown>;
export type AlocInsert = (q: NormalizedQuestion) => Promise<boolean>;

export interface SweepStats extends AlocSweep {
  pages: number;
  fetched: number;
  imported: number;
  skippedInvalid: number;
  skippedDuplicates: number;
  skippedImage: number;
  skippedPassage: number;
  skippedSynthetic: number;
  conceptMapped: number;
  subjectPool: number;
  withExplanation: number;
  error?: string;
}

export interface BulkSyncResult {
  sweeps: SweepStats[];
  totals: Omit<SweepStats, keyof AlocSweep | 'error'> & {
    requests: number;
    creditsUsed: number;
    creditsRemaining: number | null;
  };
  /** Why the sync stopped early, when it did (credit guard / budget / 429). */
  stopReason?: string;
}

export const BULK_SYNC_CAPS = {
  maxSweeps: 80,
  /** Station v1 hard max per request. */
  maxPageSize: 15,
  maxPagesPerSweep: 40,
} as const;

/** Cartesian subject × year × search sweep plan, capped for safety. */
export function planSweeps(input: {
  subjects?: string[];
  years?: Array<string | number>;
  searches?: string[];
  examType?: string;
}): AlocSweep[] {
  const subjects = input.subjects?.length ? input.subjects : [undefined];
  const years = input.years?.length ? input.years : [undefined];
  const searches = input.searches?.length ? input.searches : [undefined];
  const sweeps: AlocSweep[] = [];
  for (const subject of subjects) {
    for (const year of years) {
      for (const search of searches) {
        sweeps.push({
          ...(subject ? { subject } : {}),
          ...(year !== undefined ? { year } : {}),
          ...(search ? { search } : {}),
          examType: input.examType || 'JAMB',
        });
        if (sweeps.length >= BULK_SYNC_CAPS.maxSweeps) return sweeps;
      }
    }
  }
  return sweeps;
}

export interface AlocPage {
  rows: unknown[];
  nextCursor?: string;
  hasMore: boolean;
  creditsUsed?: number;
  creditsRemaining?: number;
}

/** Extract rows + cursor + credit meta from a Station v1 payload. */
export function extractAlocPage(payload: unknown): AlocPage {
  if (Array.isArray(payload)) return { rows: payload, hasMore: false };
  const p = payload as any;
  const rows = p?.data || p?.questions || p?.results || [];
  const pagination = p?.pagination || {};
  const meta = p?.meta || {};
  const nextCursor =
    pagination.nextCursor ?? pagination.next_cursor ?? p?.nextCursor ?? undefined;
  const hasMore =
    pagination.hasMore ?? pagination.has_more ??
    (nextCursor ? true : false);
  const creditsUsed = Number(meta.creditsUsed ?? meta.credits_used);
  const creditsRemaining = Number(meta.creditsRemaining ?? meta.credits_remaining);
  return {
    rows: Array.isArray(rows) ? rows : [],
    ...(typeof nextCursor === 'string' && nextCursor ? { nextCursor } : {}),
    hasMore: Boolean(hasMore),
    ...(Number.isFinite(creditsUsed) ? { creditsUsed } : {}),
    ...(Number.isFinite(creditsRemaining) ? { creditsRemaining } : {}),
  };
}

const defaultSleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export async function runBulkSync(opts: {
  sweeps: AlocSweep[];
  fetchPage: AlocFetchPage;
  insert: AlocInsert;
  /** Dedup keys already stored (questionDedupKey). Mutated as rows import. */
  existingKeys?: Set<string>;
  /** ALOC external ids already stored. Mutated as rows import. */
  existingExternalIds?: Set<string>;
  pageSize?: number;
  maxPagesPerSweep?: number;
  dryRun?: boolean;
  /** Hard cap on upstream requests (= credits at 1/request). */
  maxRequests?: number;
  /** Stop when meta.creditsRemaining would drop to/below this reserve. */
  creditReserve?: number;
  /** Stop importing a subject once this many rows imported for it. */
  targetPerSubject?: number;
  /** Milliseconds to wait between requests (30/min limit => >=2000). */
  paceMs?: number;
  sleep?: (ms: number) => Promise<void>;
  /** Imported counts already in the bank per app subject (target offset). */
  alreadyImportedPerSubject?: Record<string, number>;
}): Promise<BulkSyncResult> {
  const pageSize = Math.min(
    Math.max(1, Math.floor(opts.pageSize || 15)),
    BULK_SYNC_CAPS.maxPageSize,
  );
  const maxPages = Math.min(
    Math.max(1, Math.floor(opts.maxPagesPerSweep || 10)),
    BULK_SYNC_CAPS.maxPagesPerSweep,
  );
  const maxRequests = opts.maxRequests ?? Number.POSITIVE_INFINITY;
  const creditReserve = opts.creditReserve ?? 100;
  const paceMs = opts.paceMs ?? 0;
  const sleep = opts.sleep || defaultSleep;
  const seenKeys = opts.existingKeys || new Set<string>();
  const seenIds = opts.existingExternalIds || new Set<string>();
  const importedPerSubject: Record<string, number> = {
    ...(opts.alreadyImportedPerSubject || {}),
  };
  const sweepStats: SweepStats[] = [];

  let requests = 0;
  let creditsUsedTotal = 0;
  let creditsRemaining: number | null = null;
  let stopReason: string | undefined;
  let firstRequest = true;

  const subjectTargetReached = (sweep: AlocSweep): boolean => {
    if (!opts.targetPerSubject || !sweep.subject) return false;
    const app = appSubjectName(sweep.subject) || sweep.subject;
    return (importedPerSubject[app] || 0) >= opts.targetPerSubject;
  };

  for (const sweep of opts.sweeps.slice(0, BULK_SYNC_CAPS.maxSweeps)) {
    if (stopReason) break;
    const stats: SweepStats = {
      ...sweep,
      pages: 0,
      fetched: 0,
      imported: 0,
      skippedInvalid: 0,
      skippedDuplicates: 0,
      skippedImage: 0,
      skippedPassage: 0,
      skippedSynthetic: 0,
      conceptMapped: 0,
      subjectPool: 0,
      withExplanation: 0,
    };
    sweepStats.push(stats);
    if (subjectTargetReached(sweep)) continue;

    try {
      let cursor: string | undefined;
      for (let page = 1; page <= maxPages; page++) {
        if (requests >= maxRequests) {
          stopReason = `request budget reached (${maxRequests})`;
          break;
        }
        if (creditsRemaining !== null && creditsRemaining <= creditReserve) {
          stopReason = `credit reserve reached (${creditsRemaining} remaining, reserve ${creditReserve})`;
          break;
        }
        if (subjectTargetReached(sweep)) break;

        // Pace + 429 backoff (max 2 retries, then stop the whole sync:
        // hammering a rate-limited key helps nobody).
        let payload: unknown;
        let attempt = 0;
        for (;;) {
          if (!firstRequest && paceMs > 0) await sleep(paceMs);
          firstRequest = false;
          try {
            requests++;
            payload = await opts.fetchPage({ ...sweep, limit: pageSize, cursor });
            break;
          } catch (error: any) {
            const rateLimited = /429|rate limit/i.test(error?.message || '');
            if (rateLimited && attempt < 2) {
              attempt++;
              await sleep(Math.max(paceMs, 5000) * attempt);
              continue;
            }
            if (rateLimited) {
              stopReason = 'rate limited repeatedly (429); stopped to protect the key';
            }
            throw error;
          }
        }

        const extracted = extractAlocPage(payload);
        stats.pages++;
        stats.fetched += extracted.rows.length;
        if (extracted.creditsUsed !== undefined) creditsUsedTotal += extracted.creditsUsed;
        else creditsUsedTotal += 1; // L1: 1 credit per request
        if (extracted.creditsRemaining !== undefined) {
          creditsRemaining = extracted.creditsRemaining;
        }
        if (!extracted.rows.length) break;

        const batch = normalizeAlocQuestions(
          extracted.rows,
          sweep,
          seenKeys,
          seenIds,
        );
        stats.skippedInvalid += batch.skippedInvalid;
        stats.skippedDuplicates += batch.skippedDuplicates;
        stats.skippedImage += batch.skippedImage;
        stats.skippedPassage += batch.skippedPassage;
        stats.skippedSynthetic += batch.skippedSynthetic;

        for (const q of batch.questions) {
          seenKeys.add(questionDedupKey(q.questionText, q.subject, q.exam));
          if (q.externalId) seenIds.add(q.externalId);
          if (q.explanation) stats.withExplanation++;
          let ok = false;
          if (opts.dryRun) ok = true;
          else ok = await opts.insert(q);
          if (ok) {
            stats.imported++;
            if (q.conceptMapped) stats.conceptMapped++;
            else stats.subjectPool++;
            importedPerSubject[q.subject] = (importedPerSubject[q.subject] || 0) + 1;
          } else {
            stats.skippedDuplicates++; // e.g. unique external_id conflict
          }
        }

        if (!extracted.hasMore || !extracted.nextCursor) break;
        if (extracted.nextCursor === cursor) break; // cursor not advancing
        cursor = extracted.nextCursor;
        if (creditsRemaining !== null && creditsRemaining <= creditReserve) {
          stopReason = `credit reserve reached (${creditsRemaining} remaining, reserve ${creditReserve})`;
          break;
        }
      }
    } catch (error: any) {
      // One failing sweep (e.g. a year ALOC has no data for) must not abort
      // the rest of the bank build; record and continue. Rate-limit stop
      // is the exception: stopReason halts later sweeps.
      stats.error = error?.message || String(error);
    }
  }

  const totals = {
    pages: 0, fetched: 0, imported: 0,
    skippedInvalid: 0, skippedDuplicates: 0, skippedImage: 0,
    skippedPassage: 0, skippedSynthetic: 0,
    conceptMapped: 0, subjectPool: 0, withExplanation: 0,
    requests, creditsUsed: creditsUsedTotal, creditsRemaining,
  };
  for (const s of sweepStats) {
    totals.pages += s.pages;
    totals.fetched += s.fetched;
    totals.imported += s.imported;
    totals.skippedInvalid += s.skippedInvalid;
    totals.skippedDuplicates += s.skippedDuplicates;
    totals.skippedImage += s.skippedImage;
    totals.skippedPassage += s.skippedPassage;
    totals.skippedSynthetic += s.skippedSynthetic;
    totals.conceptMapped += s.conceptMapped;
    totals.subjectPool += s.subjectPool;
    totals.withExplanation += s.withExplanation;
  }
  return { sweeps: sweepStats, totals, ...(stopReason ? { stopReason } : {}) };
}
