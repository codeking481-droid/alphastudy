#!/usr/bin/env tsx
// ============================================================================
// Seed the local DB with the bundled ORIGINAL practice bank
// (src/lib/seedBank, provenance authored_practice — not past questions).
// The app already serves these from the bundle offline; seeding the DB is
// optional (e.g. for admin reporting or future server-side selection).
//
// Usage (from server/):  npx tsx scripts/seed-question-bank.ts [--apply]
// Default is a dry run: validates the bank and reports what would insert.
// ============================================================================

import { SEED_QUESTIONS } from '../../src/lib/seedBank/index.js';
import { validateSeedBank } from '../../src/lib/seedBank/validate.js';
import { questionDedupKey } from '../src/services/aloc.js';

async function main() {
  const apply = process.argv.includes('--apply');
  const { ok, errors, stats } = validateSeedBank(SEED_QUESTIONS as any);
  console.log('Seed bank stats:', stats);
  if (!ok) {
    console.error('Seed bank failed validation; refusing to seed:', errors);
    process.exit(1);
  }

  const { getDb, getPglite, isEmbeddedDb } = await import('../src/db/index.js');
  if (isEmbeddedDb()) {
    const { autoMigrate } = await import('../src/db/automigrate.js');
    await autoMigrate(await getPglite());
  }
  const { questions: questionsTable } = await import('../src/db/schema/index.js');
  const db = getDb();
  const existing = await db
    .select({ questionText: questionsTable.questionText, subject: questionsTable.subject, exam: questionsTable.exam })
    .from(questionsTable);
  const keys = new Set(
    existing.map((r: any) => questionDedupKey(r.questionText || '', r.subject || '', r.exam || 'JAMB')),
  );

  let inserted = 0;
  let skipped = 0;
  for (const q of SEED_QUESTIONS as any[]) {
   for (const exam of (q.exams?.length ? q.exams : ['JAMB', 'WAEC'])) {
    const key = questionDedupKey(q.question_text, q.subject, exam);
    if (keys.has(key)) {
      skipped++;
      continue;
    }
    keys.add(key);
    if (!apply) {
      inserted++;
      continue;
    }
    try {
      await db.insert(questionsTable).values({
        concept: q.curriculum_concept || q.concept,
        topic: q.concept,
        exam,
        subject: q.subject,
        questionText: q.question_text,
        options: q.options,
        correctIndex: q.correct_index,
        explanation: q.explanation,
        difficulty: q.difficulty,
        provenance: 'authored_practice',
        sourceLabel: q.source_label,
      } as any);
      inserted++;
    } catch {
      skipped++;
    }
   }
  }
  console.log(
    `${apply ? 'Inserted' : 'Would insert'} ${inserted}, skipped ${skipped} (duplicates/errors).` +
      (apply ? '' : ' Re-run with --apply to write.'),
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
