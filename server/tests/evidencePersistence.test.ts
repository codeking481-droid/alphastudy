import { describe, it, expect } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { autoMigrate } from '../src/db/automigrate.js';

// Session/timed mastery evidence used to live only in the browser
// localStorage cache. It is DB-persisted now (migration 0001 + additive
// auto-migration): these tests prove the columns exist on fresh and
// pre-existing databases (PGlite; the same SQL runs on Postgres), the
// backfill is honest, and the client writes/merges the evidence.

function fakeStorage() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => (m.has(k) ? m.get(k)! : null),
    setItem: (k: string, v: string) => { m.set(k, String(v)); },
    removeItem: (k: string) => { m.delete(k); },
  };
}

const EVIDENCE_COLUMNS = [
  'sessions', 'timed_questions', 'timed_correct',
  'weighted_questions', 'weighted_correct', 'pattern_clean_counts',
];

async function evidenceColumns(db: PGlite): Promise<string[]> {
  const res = await db.query(
    `SELECT column_name FROM information_schema.columns
      WHERE table_name = 'learning_records'`,
  );
  return (res.rows as any[]).map((r) => r.column_name);
}

describe('evidence columns — fresh database', () => {
  it('autoMigrate creates learning_records with evidence columns', async () => {
    const db = new PGlite();
    await db.waitReady;
    await autoMigrate(db);
    const cols = await evidenceColumns(db);
    for (const col of EVIDENCE_COLUMNS) expect(cols).toContain(col);
    // Idempotent: a second boot applies additive migrations cleanly.
    await autoMigrate(db);
    await db.close();
  }, 30000);
});

describe('evidence columns — pre-existing database (migration + backfill)', () => {
  it('adds columns to an old-shape table and backfills sessions honestly', async () => {
    const db = new PGlite();
    await db.waitReady;
    // Old shape: users + learning_records without evidence columns.
    await db.exec(`
      CREATE TABLE "users" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "email" varchar(255) NOT NULL
      );
      CREATE TABLE "learning_records" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL,
        "concept" varchar(500) NOT NULL,
        "attempts" integer DEFAULT 0 NOT NULL,
        "correct" integer DEFAULT 0 NOT NULL,
        "streak" integer DEFAULT 0 NOT NULL
      );
      INSERT INTO "learning_records" ("user_id", "concept", "attempts", "correct", "streak") VALUES
        (gen_random_uuid(), 'Streaked', 40, 39, 4),
        (gen_random_uuid(), 'AttemptedNoStreak', 8, 4, 0),
        (gen_random_uuid(), 'Untouched', 0, 0, 0);
    `);

    await autoMigrate(db);

    const cols = await evidenceColumns(db);
    for (const col of EVIDENCE_COLUMNS) expect(cols).toContain(col);

    const rows = (await db.query(
      `SELECT concept, sessions, timed_questions, timed_correct,
              weighted_questions, pattern_clean_counts
         FROM learning_records ORDER BY concept`,
    )).rows as any[];
    const byConcept = Object.fromEntries(rows.map((r) => [r.concept, r]));
    // Sessions: honest lower bound (streak, else 1 when attempted, else 0).
    expect(byConcept.Streaked.sessions).toBe(4);
    expect(byConcept.AttemptedNoStreak.sessions).toBe(1);
    expect(byConcept.Untouched.sessions).toBe(0);
    // Timed/weighted history was never recorded server-side: 0, not invented.
    expect(byConcept.Streaked.timed_questions).toBe(0);
    expect(byConcept.Streaked.timed_correct).toBe(0);
    expect(byConcept.Streaked.weighted_questions).toBe(0);
    expect(byConcept.Streaked.pattern_clean_counts).toEqual({});

    // Re-running must not clobber evidence written after migration.
    await db.query(
      `UPDATE learning_records SET sessions = 9, timed_questions = 40, timed_correct = 39
        WHERE concept = 'Streaked'`,
    );
    await autoMigrate(db);
    const after = (await db.query(
      `SELECT sessions, timed_questions FROM learning_records WHERE concept = 'Streaked'`,
    )).rows as any[];
    expect(after[0].sessions).toBe(9);
    expect(after[0].timed_questions).toBe(40);
    await db.close();
  }, 30000);
});

describe('client evidence write/merge path (learning.js)', () => {
  it('recordAttempt sends sessions/timed/weighted/pattern counts to the API', async () => {
    // @ts-expect-error plain-JS client module, no type declarations
    const L = await import('../../src/lib/learning.js');
    const storage = fakeStorage();
    const calls: any[] = [];
    const db = {
      entities: {
        LearningRecord: {
          filter: async () => [],
          create: async (d: any) => { calls.push(d); return { id: 'rec1', ...d }; },
          update: async (_id: string, d: any) => { calls.push(d); return d; },
          list: async () => [],
        },
        Mistake: { create: async (d: any) => d, list: async () => [] },
      },
    };
    const cfg = { exam: 'JAMB', subject: 'Physics', concept: 'Wave motion', duration_minutes: 10 };
    await L.recordAttempt(cfg,
      { total: 10, correct: 9, score: 90, mistakes: [] },
      { storage, db, portalType: 'quiz' });
    const payload = calls[calls.length - 1];
    expect(payload.sessions).toBe(1);
    expect(payload.timedQuestions).toBe(10);
    expect(payload.timedCorrect).toBe(9);
    expect(payload.weightedQuestions).toBe(0);
    expect(payload.patternCleanCounts).toEqual({});
  });

  it('reconcile merges evidence max(API, cache) and reads camelCase rows', async () => {
    // @ts-expect-error plain-JS client module, no type declarations
    const L = await import('../../src/lib/learning.js');
    const apiRow = {
      id: 'rec1', exam: 'JAMB', subject: 'Physics', concept: 'Wave motion',
      attempts: 20, correct: 18, lastScore: 90, streak: 2,
      sessions: 2, timedQuestions: 20, timedCorrect: 18,
      weightedQuestions: 12.5, weightedCorrect: 11,
      patternCleanCounts: { sign_error: 1 },
      weakPatterns: [], seenQuestions: [],
    };
    // Pre-migration/offline cache ahead of the API on some counters.
    const cache = {
      'JAMB::Physics::Wave motion': {
        exam: 'JAMB', subject: 'Physics', concept: 'Wave motion',
        attempts: 30, correct: 27, last_score: 90, streak: 3,
        sessions: 3, timed_questions: 30, timed_correct: 27,
        weighted_questions: 10, weighted_correct: 9,
        pattern_clean_counts: { sign_error: 2, misreading: 1 },
        weak_patterns: [], seen_questions: [],
      },
    };
    const byKey = L.reconcileRecords([apiRow], cache);
    const record = byKey['JAMB::Physics::Wave motion'];
    expect(record.sessions).toBe(3);
    expect(record.timed_questions).toBe(30);
    expect(record.timed_correct).toBe(27);
    // API ahead here: API value wins (max, not cache-always).
    expect(record.weighted_questions).toBe(12.5);
    expect(record.pattern_clean_counts).toEqual({ sign_error: 2, misreading: 1 });
  });
});
