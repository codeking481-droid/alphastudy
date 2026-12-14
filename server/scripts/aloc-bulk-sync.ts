#!/usr/bin/env tsx
// ============================================================================
// ALOC Station v1 bulk bank sync CLI (admin entry point).
//
// Builds the local past-question bank by sweeping subject × year with
// cursor pagination (limit max 15), validation, curriculum concept
// mapping, image/passage/synthetic skips, and dedup by ALOC id + text.
// Credit guard: 1 credit/request, hard request budget, 100-credit
// reserve, 2.5s pacing (30/min limit), per-subject import target.
//
// Requires ALOC_API_KEY in the environment — refuses to run without one
// and never fabricates questions. Run it where the key lives (the VM);
// the key is never printed.
//
// Usage (from server/):
//   # Dry-run sample: ONE request, sanitized print, no writes
//   npx tsx scripts/aloc-bulk-sync.ts --sample \
//     --subjects Chemistry --years 2023 --page-size 5
//
//   # Bulk load (idempotent; safe to re-run)
//   npx tsx scripts/aloc-bulk-sync.ts \
//     --subjects Mathematics,Chemistry,Physics,"Use of English" \
//     --years 2025,2024,2023,2022,2021,2020,2019,2018 \
//     --page-size 15 --max-pages 4 --target-per-subject 320 \
//     --max-requests 110 --reserve 100 [--dry-run]
// ============================================================================

import { planSweeps, runBulkSync, extractAlocPage } from '../src/services/alocSync.js';
import {
  questionDedupKey,
  classifyAlocQuestion,
  alocSubjectSlug,
  alocExamType,
  appSubjectName,
  type NormalizedQuestion,
} from '../src/services/aloc.js';

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i !== -1 ? process.argv[i + 1] : undefined;
}
const list = (name: string) =>
  arg(name)?.split(',').map((s) => s.trim()).filter(Boolean);
const num = (name: string, fallback: number) => {
  const n = Number(arg(name));
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

const ALOC_URL = 'https://dev.aloc.com.ng/api/v1/questions';

async function fetchAloc(apiKey: string, params: {
  subject?: string; examType?: string; year?: string | number;
  limit: number; cursor?: string;
}) {
  const url = new URL(ALOC_URL);
  const slug = alocSubjectSlug(params.subject);
  if (slug) url.searchParams.set('subject', slug);
  url.searchParams.set('examType', alocExamType(params.examType));
  if (params.year) url.searchParams.set('year', String(params.year));
  if (params.cursor) url.searchParams.set('cursor', params.cursor);
  url.searchParams.set('limit', String(Math.min(15, Math.max(1, params.limit))));
  const res = await fetch(url, {
    headers: { 'X-API-Key': apiKey },
    signal: AbortSignal.timeout(20_000),
  });
  if (res.status === 429) throw new Error('ALOC rate limited (429)');
  if (!res.ok) throw new Error(`ALOC API error ${res.status}`);
  return res.json();
}

async function sample(apiKey: string) {
  const subject = list('subjects')?.[0] || 'Chemistry';
  const year = list('years')?.[0];
  const limit = Math.min(10, num('page-size', 5));
  console.log(`SAMPLE one request: subject=${subject} year=${year || '-'} limit=${limit}`);
  const payload: any = await fetchAloc(apiKey, {
    subject, year, examType: arg('exam') || 'JAMB', limit,
  });
  const page = extractAlocPage(payload);
  console.log(`meta: creditsUsed=${page.creditsUsed ?? '?'} creditsRemaining=${page.creditsRemaining ?? '?'} hasMore=${page.hasMore} nextCursor=${page.nextCursor ? 'present' : 'none'} rows=${page.rows.length}`);
  for (const raw of page.rows as any[]) {
    const { question, skip } = classifyAlocQuestion(raw, { subject, year });
    console.log(JSON.stringify({
      id: raw.id ?? null,
      subject: raw.subject ?? null,
      examType: raw.examType ?? null,
      year: raw.year ?? null,
      questionNumber: raw.questionNumber ?? null,
      text: String(raw.text ?? raw.question ?? '').slice(0, 300),
      options: raw.options ?? null,
      correctAnswer: raw.correctAnswer ?? raw.answer ?? null,
      imageUrl: raw.imageUrl ? 'present' : null,
      metadata: raw.metadata ?? null,
      contentSource: raw.contentSource ?? raw.metadata?.contentSource ?? null,
      verdict: question
        ? {
            import: true,
            appSubject: question.subject,
            exam: question.exam,
            concept: question.concept,
            conceptMapped: question.conceptMapped,
            topic: question.topic,
            difficulty: question.difficulty,
            correctIndex: question.correctIndex,
            sourceLabel: question.sourceLabel,
            externalId: question.externalId,
          }
        : { import: false, skip },
    }));
  }
}

async function main() {
  const apiKey = process.env.ALOC_API_KEY;
  if (!apiKey) {
    console.error('ALOC_API_KEY is not set. Refusing to run: no key, no sync, no fabricated questions.');
    process.exit(2);
  }
  if (process.argv.includes('--sample')) {
    await sample(apiKey);
    return;
  }

  const dryRun = process.argv.includes('--dry-run');
  const subjects = list('subjects') || ['Mathematics', 'Chemistry', 'Physics', 'Use of English'];
  const sweeps = planSweeps({
    subjects,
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
    .select({
      questionText: questionsTable.questionText,
      subject: questionsTable.subject,
      exam: questionsTable.exam,
      externalId: questionsTable.externalId,
      provenance: questionsTable.provenance,
    })
    .from(questionsTable);
  const existingKeys = new Set<string>();
  const existingExternalIds = new Set<string>();
  const alreadyImportedPerSubject: Record<string, number> = {};
  for (const r of existing as any[]) {
    existingKeys.add(questionDedupKey(r.questionText || '', r.subject || '', r.exam || 'JAMB'));
    if (r.externalId) existingExternalIds.add(r.externalId);
    if (r.provenance === 'third_party_sourced' && r.subject) {
      alreadyImportedPerSubject[r.subject] =
        (alreadyImportedPerSubject[r.subject] || 0) + 1;
    }
  }
  console.log(
    `Existing bank rows: ${existing.length}; already-imported ALOC per subject: ` +
      JSON.stringify(alreadyImportedPerSubject),
  );

  const result = await runBulkSync({
    sweeps,
    existingKeys,
    existingExternalIds,
    alreadyImportedPerSubject,
    dryRun,
    pageSize: Math.min(15, num('page-size', 15)),
    maxPagesPerSweep: num('max-pages', 4),
    maxRequests: num('max-requests', 110),
    creditReserve: num('reserve', 100),
    targetPerSubject: num('target-per-subject', 320),
    paceMs: num('pace-ms', 2500),
    fetchPage: (params) => fetchAloc(apiKey, params),
    insert: async (q: NormalizedQuestion) => {
      try {
        const { conceptMapped: _conceptMapped, ...row } = q;
        await db.insert(questionsTable).values(row as any);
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
        `image=${s.skippedImage} passage=${s.skippedPassage} synthetic=${s.skippedSynthetic} ` +
        `conceptMapped=${s.conceptMapped} pool=${s.subjectPool}` +
        `${s.error ? ` ERROR=${s.error}` : ''}`,
    );
  }
  if (result.stopReason) console.log(`STOP: ${result.stopReason}`);
  console.log('Totals:', result.totals);
  const perSubject: Record<string, any> = {};
  for (const s of result.sweeps) {
    const app = appSubjectName(s.subject) || s.subject || '*';
    perSubject[app] = perSubject[app] || {
      fetched: 0, imported: 0, invalid: 0, dup: 0, image: 0, passage: 0,
      synthetic: 0, conceptMapped: 0, pool: 0,
    };
    const p = perSubject[app];
    p.fetched += s.fetched; p.imported += s.imported;
    p.invalid += s.skippedInvalid; p.dup += s.skippedDuplicates;
    p.image += s.skippedImage; p.passage += s.skippedPassage;
    p.synthetic += s.skippedSynthetic;
    p.conceptMapped += s.conceptMapped; p.pool += s.subjectPool;
  }
  console.log(`SUMMARY_JSON ${JSON.stringify({
    dryRun,
    perSubject,
    alreadyImportedPerSubject,
    totals: result.totals,
    stopReason: result.stopReason ?? null,
    sweeps: result.sweeps,
  })}`);
}

main().catch((e) => {
  console.error(e?.message || e);
  process.exit(1);
});
