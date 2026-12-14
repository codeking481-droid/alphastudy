// ============================================================================
// ALOC bulk bank sync: pagination-aware subject/year/search sweeps.
//
// The single-call sync (POST /api/aloc/sync) imports at most one page. This
// module sweeps combinations of subject × year × search term, paging through
// each until a short/empty page (or the page cap), validating every row with
// the defensive normalizer (answer-field agreement, concept tagging, worked
// explanation preserved when ALOC provides one), deduping across the whole
// sweep and against keys already in the DB, and inserting what survives.
//
// Everything external is injected (fetchPage, insert, existingKeys), so the
// sweep logic is fixture/mock tested only — no live ALOC key is needed or
// used in tests, and nothing here fabricates past questions.
// ============================================================================

import {
  normalizeAlocQuestions,
  questionDedupKey,
  type NormalizedQuestion,
} from './aloc.js';

export interface AlocSweep {
  subject?: string;
  examType?: string;
  year?: string | number;
  /** Concept/topic search term; also becomes the concept tag for its rows. */
  search?: string;
}

export interface AlocPageParams extends AlocSweep {
  limit: number;
  page: number;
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
  withExplanation: number;
  error?: string;
}

export interface BulkSyncResult {
  sweeps: SweepStats[];
  totals: Omit<SweepStats, keyof AlocSweep | 'error'>;
}

export const BULK_SYNC_CAPS = {
  maxSweeps: 60,
  maxPageSize: 100,
  maxPagesPerSweep: 20,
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

/** Extract the row list + optional total-pages hint from any ALOC payload. */
export function extractAlocPage(payload: unknown): { rows: unknown[]; totalPages?: number } {
  if (Array.isArray(payload)) return { rows: payload };
  const p = payload as any;
  const rows = p?.data || p?.questions || p?.results || [];
  const totalPages =
    p?.pagination?.totalPages ?? p?.meta?.totalPages ?? p?.totalPages ?? p?.last_page;
  return {
    rows: Array.isArray(rows) ? rows : [],
    ...(Number.isInteger(totalPages) && totalPages > 0 ? { totalPages } : {}),
  };
}

export async function runBulkSync(opts: {
  sweeps: AlocSweep[];
  fetchPage: AlocFetchPage;
  insert: AlocInsert;
  /** Dedup keys already stored (questionDedupKey). Mutated as rows import. */
  existingKeys?: Set<string>;
  pageSize?: number;
  maxPagesPerSweep?: number;
  dryRun?: boolean;
}): Promise<BulkSyncResult> {
  const pageSize = Math.min(
    Math.max(1, Math.floor(opts.pageSize || 50)),
    BULK_SYNC_CAPS.maxPageSize,
  );
  const maxPages = Math.min(
    Math.max(1, Math.floor(opts.maxPagesPerSweep || 10)),
    BULK_SYNC_CAPS.maxPagesPerSweep,
  );
  const seenKeys = opts.existingKeys || new Set<string>();
  const sweepStats: SweepStats[] = [];

  for (const sweep of opts.sweeps.slice(0, BULK_SYNC_CAPS.maxSweeps)) {
    const stats: SweepStats = {
      ...sweep,
      pages: 0,
      fetched: 0,
      imported: 0,
      skippedInvalid: 0,
      skippedDuplicates: 0,
      withExplanation: 0,
    };
    try {
      for (let page = 1; page <= maxPages; page++) {
        const payload = await opts.fetchPage({ ...sweep, limit: pageSize, page });
        const { rows, totalPages } = extractAlocPage(payload);
        stats.pages++;
        stats.fetched += rows.length;
        if (!rows.length) break;

        const { questions, skippedInvalid, skippedDuplicates } = normalizeAlocQuestions(
          rows,
          sweep,
          seenKeys,
        );
        stats.skippedInvalid += skippedInvalid;
        stats.skippedDuplicates += skippedDuplicates;

        for (const q of questions) {
          // Reserve the key even in dry-run / on insert failure so later
          // pages and sweeps dedup against it within this run.
          seenKeys.add(questionDedupKey(q.questionText, q.subject));
          if (q.explanation) stats.withExplanation++;
          if (opts.dryRun) {
            stats.imported++;
          } else if (await opts.insert(q)) {
            stats.imported++;
          }
        }

        if (totalPages && page >= totalPages) break;
        if (rows.length < pageSize) break; // short page = last page
      }
    } catch (error: any) {
      // One failing sweep (e.g. a year ALOC has no data for) must not abort
      // the rest of the bank build; record and continue.
      stats.error = error?.message || String(error);
    }
    sweepStats.push(stats);
  }

  const totals = {
    pages: 0, fetched: 0, imported: 0,
    skippedInvalid: 0, skippedDuplicates: 0, withExplanation: 0,
  };
  for (const s of sweepStats) {
    totals.pages += s.pages;
    totals.fetched += s.fetched;
    totals.imported += s.imported;
    totals.skippedInvalid += s.skippedInvalid;
    totals.skippedDuplicates += s.skippedDuplicates;
    totals.withExplanation += s.withExplanation;
  }
  return { sweeps: sweepStats, totals };
}
