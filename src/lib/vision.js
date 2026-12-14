// VISION layer — "Road to 398": daily mission, comeback hook, rank journey,
// and the one-more-round next action. Pure + derived from real records,
// like fun.js: nothing here stores state, inflates a score, or marks a
// goal done without evidence in the records themselves.
//
// Honesty rules:
// - A goal is `done` only when the records prove it (no reviews due, the
//   weakest concept was actually practised today, top rank reached).
//   The XP goal is a plan, never auto-checked — records carry no
//   per-day XP ledger, so we say "X XP away", not "earned today".
// - The comeback line mentions a streak only when a real strong-session
//   streak exists; otherwise it is a plain welcome-back with the true
//   due-review count.
// - Readiness/target figures are passed in from readiness.js (the single
//   readiness authority); this module never invents a predicted score.

import { funSummary, RANKS } from "./fun.js";
import { computeMastery, normalizeEvidence, deriveStatus } from "./mastery.js";
import { nextConcept } from "./path.js";

export const TARGET_SCORE = 398;

function asList(records) {
  if (!records) return [];
  if (Array.isArray(records)) return records.filter(Boolean);
  if (typeof records === "object") return Object.values(records).filter(Boolean);
  return [];
}

function masteryOf(record) {
  const stored = record.mastery_score ?? record.masteryScore;
  return Number.isFinite(Number(stored)) && stored !== null && stored !== undefined
    ? Number(stored)
    : computeMastery(record);
}

/**
 * Weakest attempted, unmastered concept — the obvious next practice target.
 * Untouched concepts are nextConcept()'s job (prerequisite-gated); this is
 * about repairing what the student has already met and not yet secured.
 */
export function weakestAttempted(records, now = new Date()) {
  let weakest = null;
  for (const record of asList(records)) {
    if (!record.concept || !record.subject) continue;
    if (!normalizeEvidence(record).questions) continue;
    if (deriveStatus(record, now) === "mastered") continue;
    const mastery = masteryOf(record);
    if (!weakest || mastery < weakest.mastery ||
        (mastery === weakest.mastery &&
         String(record.last_reviewed || "") < String(weakest.record.last_reviewed || ""))) {
      weakest = {
        concept: record.concept,
        subject: record.subject,
        exam: record.exam || "JAMB",
        mastery,
        lastReviewed: record.last_reviewed ?? record.lastReviewed ?? null,
        record,
      };
    }
  }
  return weakest;
}

/**
 * The one obvious next action, weakest-first:
 *   1. a due review (spaced repetition gates new content),
 *   2. the weakest attempted concept (repair),
 *   3. the next prerequisite-unlocked concept (learn something new),
 *   4. null when everything in scope is mastered.
 * `excludeKey` ("Subject::Concept") skips the concept just finished so
 * "one more round" moves the student forward instead of looping in place —
 * unless it is also due, in which case review still wins.
 */
export function nextActionStep(records, { dueReviews = [], now = new Date(), excludeKey = null } = {}) {
  const due = (dueReviews || []).filter(Boolean);
  const duePick = due.find((r) => `${r.subject}::${r.concept}` !== excludeKey) || due[0];
  if (duePick) {
    return {
      kind: "review",
      concept: duePick.concept,
      subject: duePick.subject,
      exam: duePick.exam || "JAMB",
      mastery: masteryOf(duePick),
      overdueDays: duePick.overdueDays || 0,
      reason: duePick.weak ? "overdue_weak" : "due_review",
    };
  }
  const weakest = weakestAttempted(records, now);
  if (weakest && `${weakest.subject}::${weakest.concept}` !== excludeKey) {
    return { kind: "practice", ...weakest, record: undefined, reason: "weakest_attempted" };
  }
  try {
    const next = nextConcept(asList(records), { now });
    if (next && next.concept && next.type !== "complete") {
      return {
        kind: next.type === "review" ? "review" : "learn",
        concept: next.concept,
        subject: next.subject,
        exam: next.exam || "JAMB",
        mastery: next.mastery ?? 0,
        overdueDays: next.overdueDays || 0,
        reason: next.reason || "next_concept",
      };
    }
  } catch { /* curriculum unavailable — weakest/due above already covered */ }
  // Everything else mastered/excluded: re-practising the weakest is still
  // a real round, better than a dead end.
  if (weakest) return { kind: "practice", ...weakest, record: undefined, reason: "weakest_attempted" };
  return null;
}

/** Button label for the one-more-round loop. */
export function oneMoreLabel(step) {
  if (!step?.concept) return "One more round";
  if (step.kind === "review") return `One more round — review ${step.concept}`;
  if (step.kind === "learn") return `One more round — start ${step.concept}`;
  return `One more round — ${step.concept}`;
}

/**
 * Warm comeback banner, or null when nothing is due. The streak wording
 * is used only when a real strong-session streak (fun.js) exists.
 */
export function comebackCopy(dueCount, streak = 0) {
  const n = Math.max(0, Math.round(Number(dueCount) || 0));
  if (!n) return null;
  const reviews = `${n} quick review${n === 1 ? "" : "s"}`;
  return streak >= 2
    ? `Your streak is waiting — ${reviews} to lock it in.`
    : `Welcome back — ${reviews} due to lock in what you've learned.`;
}

function sameLocalDay(iso, now) {
  if (!iso) return false;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return false;
  const ref = new Date(now);
  return d.getFullYear() === ref.getFullYear() &&
    d.getMonth() === ref.getMonth() &&
    d.getDate() === ref.getDate();
}

/**
 * Today's mission: 3 goals derived from real data.
 * Returns { goals, step, comeback, dueCount, weakest, summary } where each
 * goal is { id, label, detail, done } and `step` is the launchable
 * next action (nextActionStep) for the card's primary button.
 */
export function dailyMission(records, dueReviews = [], now = new Date()) {
  const list = asList(records);
  const due = (dueReviews || []).filter(Boolean);
  const summary = funSummary(list, now);
  const weakest = weakestAttempted(list, now);
  const step = nextActionStep(list, { dueReviews: due, now });
  const { level } = summary;

  const goals = [
    due.length
      ? {
          id: "reviews",
          label: `Clear ${due.length} due review${due.length === 1 ? "" : "s"}`,
          detail: due[0]?.concept ? `First up: ${due[0].concept}` : "Spaced review keeps it stuck",
          done: false,
        }
      : {
          id: "reviews",
          label: "Reviews clear — none due",
          detail: summary.hasStarted ? "Nothing overdue. Nice." : "Reviews appear after your first sessions",
          done: true,
        },
    weakest
      ? {
          id: "weakest",
          label: `Practice ${weakest.concept}`,
          detail: `${weakest.subject} · weakest right now at ${weakest.mastery}% mastery`,
          // Provable from the record: practised (reviewed) today.
          done: sameLocalDay(weakest.lastReviewed, now),
        }
      : step
        ? {
            id: "weakest",
            label: `Start ${step.concept}`,
            detail: `${step.subject} · your next unlocked concept`,
            done: false,
          }
        : {
            id: "weakest",
            label: "Every started concept mastered",
            detail: "Prove it in a full mock",
            done: true,
          },
    level.isMax
      ? {
          id: "xp",
          label: `Top rank reached — ${level.title}`,
          detail: "Now prove it under exam conditions",
          done: true,
        }
      : {
          id: "xp",
          label: `Earn ${level.xpForNextLevel} XP to Lv ${level.level + 1}`,
          detail: `${level.nextTitle} is next · today's sessions count toward it`,
          done: false, // plan, not auto-checked: no per-day XP ledger exists
        },
  ];

  return {
    goals,
    step,
    comeback: comebackCopy(due.length, summary.streak.streak),
    dueCount: due.length,
    weakest,
    summary,
  };
}

/**
 * Rank journey Foundation → 398 Contender with the student's position,
 * plus the honest readiness/target line when readiness data is supplied
 * (readiness.js output: { overallScore, overallLevel }).
 */
export function roadTo398(records, readiness = null, now = new Date()) {
  const summary = funSummary(asList(records), now);
  const { level } = summary;
  const topXp = RANKS[RANKS.length - 1].xp;
  const journeyProgress = topXp ? Math.min(1, Math.max(0, summary.xp / topXp)) : 1;
  const readinessScore = readiness && Number.isFinite(Number(readiness.overallScore))
    ? Math.round(Number(readiness.overallScore))
    : null;
  return {
    target: TARGET_SCORE,
    xp: summary.xp,
    level,
    ranks: RANKS,
    journeyProgress,
    currentRank: { level: level.level, title: level.title },
    nextRank: level.isMax ? null : { level: level.level + 1, title: level.nextTitle },
    readinessScore,
    readinessLevel: readiness?.overallLevel || null,
    // Coverage-based readiness, never a promised exam score.
    readinessLine: readinessScore === null
      ? `Target ${TARGET_SCORE}/400 · readiness builds as you cover the syllabus`
      : `Readiness ${readinessScore}/100 · target ${TARGET_SCORE}/400`,
  };
}
