#!/usr/bin/env node
// Solve-check the bundled seed bank. Usage: node scripts/verify-seed-bank.mjs
// Exit code 1 (with every problem listed) if any item fails schema,
// provenance, duplicate, answer-key or numeric re-derivation checks.
import { SEED_QUESTIONS } from '../src/lib/seedBank/index.js';
import { validateSeedBank } from '../src/lib/seedBank/validate.js';

const { ok, errors, stats } = validateSeedBank(SEED_QUESTIONS);
console.log(`Seed bank: ${stats.total} original practice questions`);
console.log('  by subject:   ', stats.bySubject);
console.log('  by difficulty:', stats.byDifficulty);
console.log(
  `  solve-checked: ${stats.numericChecked} numeric (answer re-derived from verify.expr), ` +
    `${stats.keyChecked} conceptual (keyed option vs reviewed answer key)`
);
if (stats.byCorrectIndex) console.log('  key positions A/B/C/D:', stats.byCorrectIndex.join('/'));
if (!ok) {
  console.error(`\nFAILED with ${errors.length} problem(s):`);
  for (const e of errors) console.error('  -', e);
  process.exit(1);
}
console.log('OK: every seed item passed schema, provenance and solve-checks.');
