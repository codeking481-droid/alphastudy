#!/usr/bin/env tsx
// ============================================================================
// ALOC bulk bank sync CLI (admin entry point).
//
// Builds the local past-question bank by sweeping subject × year × search
// combinations with pagination, validation, concept tagging and dedup.
// Requires a real ALOC_API_KEY in the environment — it refuses to run
// without one and never fabricates questions.
//
// Usage (from server/):
//   ALOC_API_KEY=... npx tsx scripts/aloc-bulk-sync.ts \
//     --subjects Mathematics,Physics,Chemistry,"Use of English" \
//     --years 2015,2016,2017,2018,2019,2020,2021,2022,2023,2024 \
//     --searches "Quadratic Equations","Gas laws" \
//     --page-size 50 --max-pages 10 [--dry-run]
//
// Start with --dry-run to see fetched/valid/duplicate counts before writing.
// See docs/question-bank.md.
// ============================================================================

import { planSweeps, runBulkSync } from '../src/services/alocSync.js';
import { questionDedupKey, type NormalizedQuestion } from '../src/services/aloc.js';

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i !== -1 ? process.argv[i + 1] : undefined;
}
const list = (name: string) =>
  arg(name)?.split(',').map((s) => s.trim()).filter(Boolean);

async function main() {
  const apiKey = process.env.ALOC_API_KEY;
  if (!apiKey) {
    console.error('ALOC_API_KEY is not set. Refusing to run: no key, no sync, no fabricated questions.');
    process.exit(2);
  }
  const dryRun = process.argv.includes('--dry-run');
  const sweeps = planSweeps({
    subjects: list('subjects'),
    years: list('years'),
    searches: list('searches'),
    examType: arg('exam') || 'JAMB',
  });
  console.log(`Planned ${sweeps.length} sweep(s)${dryRun ? ' (dry run — nothing will be written)' : ''}`);

  const { getDb, getPglite, isEmbeddedDb } = await import('../src/db/index.js');
  if (isEmbeddedDb()) {
    const { autoMigrate } = await import('../src/db/automigrate.js');
    await autoMigrate(await getPglite());
  }
  const { questions: questionsTable } = await import('../src/db/schema/index.js');
  const db = getDb();
  const existing = await db
    .select({ questionText: questionsTable.questionText, subject: questionsTable.subject })
    .from(questionsTable);
  const existingKeys = new Set(
    existing.map((r: any) => questionDedupKey(r.questionText || '', r.subject || '')),
  );
  console.log(`Existing bank rows (dedup keys): ${existingKeys.size}`);

  const result = await runBulkSync({
    sweeps,
    existingKeys,
    dryRun,
    pageSize: Number(arg('page-size')) || 50,
    maxPagesPerSweep: Number(arg('max-pages')) || 10,
    fetchPage: async (params) => {
      const url = new URL('https://dev.aloc.com.ng/api/v1/questions');
      if (params.subject) url.searchParams.set('subject', params.subject);
      if (params.examType) url.searchParams.set('examType', params.examType);
      if (params.year) url.searchParams.set('year', String(params.year));
      if (params.search) url.searchParams.set('search', params.search);
      url.searchParams.set('limit', String(params.limit));
      if (params.page > 1) url.searchParams.set('page', String(params.page));
      const res = await fetch(url, { headers: { 'X-API-Key': apiKey }, signal: AbortSignal.timeout(20_000) });
      if (res.status === 429) throw new Error('ALOC rate limited (429); stop and retry later');
      if (!res.ok) throw new Error(`ALOC API error ${res.status}`);
      return res.json();
    },
    insert: async (q: NormalizedQuestion) => {
      try {
        await db.insert(questionsTable).values(q as any);
        return true;
      } catch {
        return false;
      }
    },
  });

  for (const s of result.sweeps) {
    console.log(
      `${s.subject || '*'} ${s.year || ''} ${s.search || ''}: pages=${s.pages} fetched=${s.fetched} ` +
        `imported=${s.imported} invalid=${s.skippedInvalid} dup=${s.skippedDuplicates} ` +
        `withExplanation=${s.withExplanation}${s.error ? ` ERROR=${s.error}` : ''}`,
    );
  }
  console.log('Totals:', result.totals);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
