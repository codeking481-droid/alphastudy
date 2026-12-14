# Alpha Study

A JAMB (UTME) learning app for Nigerian students: diagnose where a student
actually is, teach the gaps, practise under real exam pacing, repair
mistakes, and only call a concept "mastered" when the evidence — repeated,
timed, near-perfect performance — says so.

The aim is to take a student from knowing nothing toward the top of the
UTME scale (the app tracks targets up to **398/400**). That is an aim to
train toward, **not a guarantee**: 398 means roughly 1–2 wrong answers
across all 180 questions, and no software can promise that. What the
system does promise is honest measurement — mastery, readiness and scores
are computed deterministically from evidence, never invented by the AI.

> **Scope, honestly:** Alpha Study is **JAMB-first**. WAEC and NECO are
> **not supported yet** (metadata only — no curriculum, diagnostic or
> grade prediction), and the app says so instead of advertising dead
> features. The API flags this too (`supported: false` on
> `GET /api/curriculum/exams`).

## What the system does

- **Chat orchestrator ("Alpha")** — one continuous conversation that
  decides the next step from the student's evidence (diagnose → teach →
  check → practice → repair → retest → master → exam sim) and launches
  portals: lesson, practice, quiz, diagnostic, mistake clinic, review,
  exam, challenge, mastery check.
- **Diagnostic entry** — a new subject starts with a per-concept
  diagnostic sampled across every topic, so the path starts from
  evidence, not guessing.
- **Deterministic learning core** (`src/lib/`) — curriculum model
  (exam → subject → topic → concept with prerequisites), mastery/status
  derivation, spaced review scheduling, readiness and target-score
  maths, mistake-pattern inference, reasoning checkpoints. The AI
  teaches and explains; it never decides mastery.
- **Honest mastery bar** — "mastered" requires ≥95% over ≥20 questions
  across ≥2 sessions, a strong last session, no unresolved weak
  patterns, and ≥95% under timed conditions when timed evidence exists.
  One good quiz is never mastery, and failure demotes.
- **Real UTME geometry** — Use of English 60 questions, each other
  subject 40, 180 total, 120 minutes, each subject /100, total /400
  (~40 seconds/question). Timed modes pace to that.
- **Question pipeline** (`src/lib/questions.js`) — ALOC past questions
  first, then the local question bank, then a bundled bank of **294
  original practice questions** (clearly labelled, never passed off as
  past questions; every answer solve-checked — see
  `docs/question-bank.md`), then AI-generated questions that must pass
  schema validation **and** an independent second-pass solve before
  being served. Each tier is honestly labelled by provenance;
  invalid/ungradeable rows are rejected, never guessed.
- **Reasoning checkpoints** — in practice/diagnostic modes the student
  is sometimes asked to explain their reasoning (typed or voice), and
  the quality of that reasoning is categorised as evidence. **Exam and
  mastery-check modes are never interrupted.**
- **Persistence** — learning records (including session counts, timed
  and difficulty-weighted counters, pattern-clean counts), mistakes,
  notes, missions, portal sessions, conversation messages and reasoning
  transcripts are stored server-side per user. The browser cache is an
  offline fallback that reconciles upward, not the source of truth.

- **Curriculum + foundations** — the four focus subjects (Mathematics,
  Physics, Chemistry, Use of English) are expanded to **302
  syllabus-aligned sub-skill nodes** (labelled syllabus-aligned, not an
  official JAMB document; sources cited in `src/lib/curriculum/`),
  including a pre-JAMB foundation tier so a true 0% beginner has a
  starting rung, cross-subject prerequisites, and a
  prerequisite-gated weakest-first next-concept path. Four further
  subjects retain coarse legacy skeletons.
- **Teaching** — lessons follow analogy → worked example (real numbers)
  → trap → shortcut, with KaTeX maths rendering, a practice-mode hint
  ladder and Socratic checks (hint-assisted answers earn half mastery
  credit — they are learning, not independent evidence), and English
  passage/cloze/novel/registers formats.
- **Speed drills + full CBT mock** — pace-targeted drills (English
  30s/question, calculation subjects 45s, summing to the 120-minute
  budget) and a full 180-question / 120-minute mock with question
  grid, flag-for-review, calculator, subject switching, /100 per
  subject and /400 total, concept breakdown and mistake autopsy
  feeding spaced review. If the bank cannot fill a paper, the mock
  says so and runs a clearly labelled partial — it never fakes 180.
- **One readiness definition** — coverage/mastery over the whole
  syllabus (untouched = 0) blended with the repeated full-mock trend;
  formula documented in `src/lib/readiness.js`.

## Architecture

```
Browser (React + Vite SPA, src/)
  │  chat UI, portals (QuestionRunner, LessonPortal), learning core (src/lib)
  │  JWT in localStorage; API base from VITE_API_URL (empty = same origin)
  ▼
Fastify API (server/src/, TypeScript)
  ├─ /api/auth/*          register, login, me, forgot/reset password
  ├─ /api/llm/invoke      Groq proxy (auth + per-user rate limit)
  ├─ /api/aloc/*          ALOC past-question fetch (auth) + sync (admin)
  ├─ /api/curriculum/*    exam metadata (auth)
  ├─ /api/entities/*      generic CRUD per entity (see Permissions)
  └─ static frontend      serves the built SPA when dist/ is present
  ▼
Postgres (DATABASE_URL) or embedded PGlite (no DATABASE_URL)
  Drizzle ORM schema in server/src/db/schema/, migrations in
  server/src/db/migrations/, additive auto-migration on boot.
```

Key modules:

| Area | Where |
|---|---|
| Learning core (mastery, spaced, diagnostic, readiness, reasoning, report) | `src/lib/*.js` |
| Chat orchestration + lesson/analysis prompts | `src/lib/alphaEngine.js` |
| Question sourcing pipeline | `src/lib/questions.js` |
| One persistence path for learning evidence | `src/lib/learning.js` |
| API client | `src/api/alphaClient.ts` |
| Server routes / services / repositories | `server/src/routes|services|repositories/` |
| DB schema, migrations, auto-migration | `server/src/db/` |
| Tests (Vitest; import client lib modules directly too) | `server/tests/` |

### Permissions

- Private entities (learning records, mistakes, notes, missions, portal
  sessions, messages, reasoning transcripts) are **owner-scoped**: another
  user's record returns 404, so existence never leaks.
- Shared entities (**Question**, **Concept**) are **readable by any
  authenticated student, writable only by an admin** JWT. ALOC sync
  (`POST /api/aloc/sync`) is likewise admin-only. Server-side system
  paths (sync inserts, seed tooling) write directly to the DB.
- `role`, `passwordHash` and reset-token fields are never
  client-writable through the entity API. To make an admin, update the
  user's `role` to `admin` in the database; it takes effect at their
  next login (the role rides in the JWT).

## Setup

Prerequisites: Node.js 20+ (22 used in production) and npm.

### Zero-secret local run (fastest)

The full stack runs locally with **no secrets and no external database**:
the server falls back to embedded Postgres (PGlite, data under
`server/.pgdata`) and auto-migrates on boot. AI teaching and ALOC
questions need keys (below); auth, portals structure, diagnostics flow
and persistence work without them.

```bash
# 1. Install
npm ci
cd server && npm ci && cd ..

# 2. Build the frontend, then run the server (serves API + SPA on one port)
npm run build
cd server && npm run build && npm start
# → http://localhost:3001  (GET /api/health, GET /)
```

### Development (hot reload)

```bash
# Terminal 1 — API on :3001 (tsx watch)
cd server && npm run dev

# Terminal 2 — Vite dev server on :5173, proxies /api to :3001
npm run dev
```

For the frontend to use the API in dev, set `VITE_API_URL` (see below)
or rely on the Vite proxy in `vite.config.js`.

### Environment variables

Names only — never commit real values. Server vars go in `server/.env`
(or the host's env settings); frontend vars are build-time only and
anything `VITE_`-prefixed is visible in the browser bundle.

**Server** (`server/src/config/env.ts`, plus two read directly):

| Name | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | Production | Postgres connection string. Absent = embedded PGlite (local/dev only). |
| `JWT_SECRET` | Production | Signs auth tokens. Has a dev default — **must** be set in production. |
| `GROQ_API_KEY` | For AI | Groq key for chat/lessons/AI questions. Without it `/api/llm/invoke` fails and teaching is unavailable. |
| `GROQ_MODEL` | No | Model id (default `openai/gpt-oss-120b`, with fallbacks on rate-limit/errors). |
| `ALOC_API_KEY` | For past questions | ALOC key. Without it `/api/aloc/*` returns 503 and the pipeline falls through to local bank / AI. |
| `API_PORT` / `PORT` | No | Listen port (default 3001; `PORT` honoured for hosts like Render). |
| `APP_ENV` | No | `development` \| `production` \| `test`. |
| `CORS_ORIGIN` | No | Comma-separated allowed origins. |
| `LOG_LEVEL` | No | pino log level. |
| `LLM_RATE_LIMIT_MAX` | No | LLM requests per window per user (default 30). |
| `LLM_RATE_LIMIT_WINDOW_MS` | No | LLM rate-limit window (default 60000). |
| `PGLITE_DATA_DIR` | No | Embedded-DB data directory override. |

**Frontend** (build time):

| Name | Required | Purpose |
|---|---|---|
| `VITE_API_URL` | No | API origin. Empty = same origin (the production single-service setup). Set it when the SPA and API are on different origins — note some flows key off it being set. |

See `.env.example` for a template.

## Tests, lint, typecheck

```bash
# Frontend
npm run build        # Vite production build
npm run lint         # ESLint (components/pages)
npm run typecheck    # tsc over JSDoc-typed JS/JSX (checkJs)
npm test             # node:test teaching/format suite
npm run verify:seed  # seed-bank schema + solve-checks

# Server
cd server
npm test             # Vitest suite (server + client learning-core modules)
npm run typecheck    # tsc --noEmit (strict)
npm run build        # tsc → dist/
npm run lint         # ESLint (TypeScript) over src/ and tests/
```

## Database, migrations, seeding and sync

- **Migrations:** Drizzle migrations live in
  `server/src/db/migrations/`. Generate with
  `cd server && npm run migrate:generate` after schema changes; apply to
  a real Postgres with `npm run migrate` (needs `DATABASE_URL`).
  Independently, the server **auto-migrates on boot**: creates tables on
  a fresh DB and applies additive, idempotent column migrations to
  existing DBs (same SQL on Postgres and PGlite), so a plain deploy
  does not strand an old database.
- **Seed bank:** 294 original practice questions are bundled in
  `src/lib/seedBank/` and served offline with zero keys. Verify them
  with `npm run verify:seed` (schema, provenance, duplicates and
  solve-checks). Optionally load them into the DB with
  `cd server && npm run seed:questions` (dry-run by default). See
  `docs/question-bank.md`.
- **ALOC sync:** an admin can import past questions with
  `POST /api/aloc/sync` (single sweep) or `POST /api/aloc/sync/bulk`
  (pagination-aware subject×year×search sweeps), or from the CLI:
  `cd server && npm run sync:aloc` (refuses to run without
  `ALOC_API_KEY`; first live run should be a one-subject/year dry-run).
  Rows are validated, answer-checked and deduplicated; invalid rows
  are skipped and counted. Requires an admin JWT for the API routes.

## Deployment

`render.yaml` describes the current production shape: one Render web
service building server + frontend, copying the SPA into
`server/public/`, serving both from `node dist/index.js`, with a
managed Postgres (`DATABASE_URL`), generated `JWT_SECRET`, and
`GROQ_API_KEY` / `ALOC_API_KEY` supplied as secrets. Health check:
`GET /api/health`.

## Honest limits

- **398 is an aim, not a promise** (see top). Readiness numbers are
  evidence summaries, not score guarantees.
- **Live AI needs `GROQ_API_KEY`; live past questions need
  `ALOC_API_KEY`.** Without them the app runs, but teaching/AI questions
  and ALOC sourcing are unavailable; the bundled original seed bank
  still covers practice and full mocks offline, but thousands of
  verified past questions require the ALOC key + bulk sync. The ALOC
  payload/pagination shape is fixture-tested only until that first
  live check.
- **WAEC/NECO are not supported yet** (JAMB-first; see Scope).
- **Curriculum is syllabus-aligned, not official**, and exam weights
  are internal priority estimates, not measured past-question
  frequency. The prescribed-novel nodes are title-agnostic until the
  current year's text is verified with JAMB.
- **Embedded PGlite is for local/dev.** Production needs a real
  `DATABASE_URL`, and `JWT_SECRET` must be set there.
- Password-reset email is a stub (token is generated and logged
  server-side; no mail is sent yet).
- Admin role changes take effect at next login (JWT-carried role).

