import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { gte } from 'drizzle-orm';
import { authMiddleware } from './auth.js';
import { getDb } from '../db/index.js';
import { learningRecords, users } from '../db/schema/index.js';
import { eq } from 'drizzle-orm';

// ============================================================================
// Weekly league — GET /api/league/weekly (authenticated)
//
// HONESTY NOTE: there is no timestamped XP-event table, and learning_records
// counters are cumulative per concept. So this is NOT "XP earned this week".
// It ranks ACTIVITY POINTS from topics touched this week:
//   points = 10 × correct answers on those topics + 20 × sessions on them
// (the same weights as the client XP meter in src/lib/fun.js), counting a
// topic's lifetime counters once it was active in the window. The response
// labels them "activity points" and says so in `note`; the UI must not
// relabel them as weekly XP. Improvement framing compares the caller's
// points from topics active this week vs topics active last week — an
// approximation, framed as momentum, never as a precise delta.
//
// PRIVACY: display names are first name + last initial ("Ada O."), or
// "Student" when no usable first name exists. Emails and user ids never
// leave the server; the caller's row is flagged with isMe instead.
// ============================================================================

export const LEAGUE_TOP_N = 10;
const LAGOS_OFFSET_MS = 60 * 60 * 1000; // Africa/Lagos is UTC+1, no DST.

export interface LeagueRecordRow {
  userId: string;
  correct: number | null;
  sessions: number | null;
  updatedAt: Date | string | null;
  firstName?: string | null;
  lastName?: string | null;
}

/** Activity points for one topic record (fun.js XP weights). */
export function activityPoints(record: { correct?: number | null; sessions?: number | null }): number {
  const correct = Math.max(0, Number(record?.correct) || 0);
  const sessions = Math.max(0, Number(record?.sessions) || 0);
  return Math.round(correct * 10 + sessions * 20);
}

/**
 * Privacy-safe display name: "Ada O." — first name + last initial only.
 * Missing/email-shaped/empty names fall back to "Student".
 */
export function maskDisplayName(firstName?: string | null, lastName?: string | null): string {
  const clean = (v?: string | null) =>
    typeof v === 'string' ? v.replace(/[<>"'`]/g, '').trim() : '';
  const first = clean(firstName).split(/\s+/)[0] || '';
  if (!first || first.includes('@')) return 'Student';
  const prettyFirst = first.charAt(0).toUpperCase() + first.slice(1, 24);
  const last = clean(lastName).replace(/[^A-Za-zÀ-ÿ'-]/g, '');
  return last ? `${prettyFirst} ${last.charAt(0).toUpperCase()}.` : prettyFirst;
}

/**
 * Current league week: Monday 00:00 Africa/Lagos → next Monday.
 * Returns UTC instants plus the previous week's start (improvement window).
 */
export function weekWindow(now: Date = new Date()): { start: Date; end: Date; prevStart: Date } {
  const lagos = new Date(now.getTime() + LAGOS_OFFSET_MS);
  const day = lagos.getUTCDay(); // 0 Sun … 6 Sat, in Lagos wall time
  const sinceMonday = (day + 6) % 7;
  const mondayLagosMidnightUtc = Date.UTC(
    lagos.getUTCFullYear(), lagos.getUTCMonth(), lagos.getUTCDate() - sinceMonday,
  );
  const start = new Date(mondayLagosMidnightUtc - LAGOS_OFFSET_MS);
  const end = new Date(start.getTime() + 7 * 86400000);
  const prevStart = new Date(start.getTime() - 7 * 86400000);
  return { start, end, prevStart };
}

export interface LeagueEntry {
  rank: number;
  displayName: string;
  points: number;
  topicsActive: number;
  isMe: boolean;
}

export interface LeagueResult {
  entries: LeagueEntry[];
  cohortSize: number;
  me: {
    rank: number | null;
    points: number;
    topicsActive: number;
    previousWeekPoints: number;
    delta: number;
    improvementLine: string;
  };
}

function improvementLine(points: number, previousWeekPoints: number): string {
  if (points === 0) {
    return 'No activity yet this week — one session puts you on the board. Your only rival is last-week you.';
  }
  if (previousWeekPoints === 0) {
    return 'You are on the board this week — that is already ahead of last week. Keep the momentum.';
  }
  const delta = points - previousWeekPoints;
  if (delta > 0) return `Up ${delta} activity points on last week — you are beating last-week you. 🔥`;
  if (delta === 0) return 'Level with last week — one more session tips you ahead of last-week you.';
  return 'A quieter week than last week so far — plenty of week left to catch last-week you.';
}

/**
 * Pure ranking over learning-record rows updated since prevStart.
 * Ties share a rank (competition ranking); order within a tie is by
 * topics active, then display name, so output is deterministic.
 */
export function rankLeague(
  rows: LeagueRecordRow[],
  callerId: string,
  { now = new Date(), topN = LEAGUE_TOP_N }: { now?: Date; topN?: number } = {},
): LeagueResult {
  const { start, prevStart } = weekWindow(now);
  interface Agg {
    userId: string; displayName: string;
    points: number; topicsActive: number; previousWeekPoints: number;
  }
  const byUser = new Map<string, Agg>();
  for (const row of rows || []) {
    if (!row?.userId) continue;
    const updated = row.updatedAt ? new Date(row.updatedAt).getTime() : NaN;
    if (!Number.isFinite(updated) || updated < prevStart.getTime()) continue;
    const agg = byUser.get(row.userId) || {
      userId: row.userId,
      displayName: maskDisplayName(row.firstName, row.lastName),
      points: 0, topicsActive: 0, previousWeekPoints: 0,
    };
    if (updated >= start.getTime()) {
      agg.points += activityPoints(row);
      agg.topicsActive += 1;
    } else {
      agg.previousWeekPoints += activityPoints(row);
    }
    byUser.set(row.userId, agg);
  }

  const active = [...byUser.values()]
    .filter((a) => a.topicsActive > 0)
    .sort((a, b) =>
      b.points - a.points
      || b.topicsActive - a.topicsActive
      || a.displayName.localeCompare(b.displayName));

  let lastPoints = -1;
  let lastRank = 0;
  const ranked = active.map((agg, i) => {
    const rank = agg.points === lastPoints ? lastRank : i + 1;
    lastPoints = agg.points;
    lastRank = rank;
    return { ...agg, rank };
  });

  const mine = ranked.find((r) => r.userId === callerId);
  const myAgg = byUser.get(callerId);
  const myPoints = mine?.points ?? 0;
  const myPrev = myAgg?.previousWeekPoints ?? 0;

  return {
    cohortSize: ranked.length,
    entries: ranked.slice(0, topN).map((r) => ({
      rank: r.rank,
      displayName: r.displayName,
      points: r.points,
      topicsActive: r.topicsActive,
      isMe: r.userId === callerId,
    })),
    me: {
      rank: mine?.rank ?? null,
      points: myPoints,
      topicsActive: mine?.topicsActive ?? 0,
      previousWeekPoints: myPrev,
      delta: myPoints - myPrev,
      improvementLine: improvementLine(myPoints, myPrev),
    },
  };
}

export async function leagueRoutes(app: FastifyInstance) {
  app.get('/api/league/weekly', { preHandler: [authMiddleware] }, async (request: FastifyRequest, reply: FastifyReply) => {
    const authUser = (request as any).user;
    const now = new Date();
    const { start, end, prevStart } = weekWindow(now);
    try {
      const db = getDb();
      const rows = await db
        .select({
          userId: learningRecords.userId,
          correct: learningRecords.correct,
          sessions: learningRecords.sessions,
          updatedAt: learningRecords.updatedAt,
          firstName: users.firstName,
          lastName: users.lastName,
        })
        .from(learningRecords)
        .innerJoin(users, eq(learningRecords.userId, users.id))
        .where(gte(learningRecords.updatedAt, prevStart));
      const result = rankLeague(rows, authUser.userId, { now });
      return reply.send({
        success: true,
        data: {
          weekStart: start.toISOString(),
          weekEnd: end.toISOString(),
          pointsLabel: 'activity points',
          note: 'Activity points come from topics you worked on this week (10 per correct answer, 20 per session on those topics). They reward showing up — your mastery scores stay the honest measure.',
          cohortSize: result.cohortSize,
          entries: result.entries,
          me: result.me,
          generatedAt: now.toISOString(),
        },
      });
    } catch (err) {
      request.log.error(err);
      return reply.status(500).send({ success: false, error: 'League unavailable right now' });
    }
  });
}
