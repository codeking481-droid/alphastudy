# Question bank (Phase 3)

Alpha Study draws questions in this order (`src/lib/questions.js`):

1. **ALOC** — real past questions via the server proxy (`ALOC_API_KEY` required).
2. **Local DB** — questions previously synced from ALOC or seeded.
3. **Bundled seed bank** — original authored practice questions shipped with
   the app (`src/lib/seedBank/`). Works offline with zero API keys, so
   practice and mocks never depend on a key being configured.
4. **AI generation** — only to top up, and only after schema validation plus
   an independent second-pass solve check (temperature 0, keys withheld).
   Disagreement or solver failure rejects the question.

Provenance is labelled honestly on every question: ALOC rows are
`third_party_sourced`/`aloc_sourced`, seed items are `authored_practice`
("Alpha Study original practice — not a past question"), AI items are
`ai_generated`. Seed/AI questions must never be presented as past questions.

## Seed bank

294 original questions (Mathematics 67, Physics 76, Chemistry 71,
Use of English 80), each with 4 options, a worked explanation including why
the distractors fail, difficulty, and topic/concept tags. `concept`/`topic`
are precise labels; `curriculum_concept`/`curriculum_topic` map onto the
concept names in `src/lib/curriculum.js`. English includes two comprehension
passages, an 8-blank cloze, lexis/structure and oral-English-style items.

Verify the whole bank (schema, provenance, duplicates, and an independent
solve-check that re-derives numeric answers from encoded expressions):

```bash
node scripts/verify-seed-bank.mjs   # or: npm run verify:seed
```

Optionally copy the seed bank into the local DB (dry run by default):

```bash
cd server && npx tsx scripts/seed-question-bank.ts          # dry run
cd server && npx tsx scripts/seed-question-bank.ts --apply  # write
```

## Building the ALOC bank (needs a real ALOC key)

Bulk sync sweeps subject × year × search combinations with pagination,
validating every row (answer fields must parse and agree; concept tagging;
explanations stored when ALOC provides them) and deduping against the DB.
Without `ALOC_API_KEY` it refuses to run — nothing is fabricated.

```bash
cd server
ALOC_API_KEY=... npx tsx scripts/aloc-bulk-sync.ts \
  --subjects Mathematics,Physics,Chemistry,"Use of English" \
  --years 2015,2016,2017,2018,2019,2020,2021,2022,2023,2024 \
  --page-size 50 --max-pages 10 --dry-run   # inspect counts first
```

Or via the authenticated API: `POST /api/aloc/sync/bulk` with
`{ subjects, years, searches, examType, pageSize, maxPagesPerSweep, dryRun }`.
Caps: 60 sweeps, 100 questions/page, 20 pages/sweep. The response reports
per-sweep fetched/imported/invalid/duplicate/with-explanation counts.

Concept-targeted sweeps (`--searches "Quadratic Equations","Gas laws"`) tag
rows with that concept; untargeted rows get a keyword-inferred curriculum
concept tag where one is confidently recognisable.
