// FUN layer — pure, derived, honest.
//
// XP / levels / streaks are computed FROM the real learning records every
// time (never stored, never latched), so they can never drift from the
// evidence or inflate mastery. XP is a motivation meter only: it does not
// feed mastery, readiness, or any honesty rule in mastery.js/readiness.js.
//
// XP formula: 10 XP per correct question + 20 XP per completed session.
// `correct` already counts hint-assisted answers at half value in
// learning.js, so an assisted correct is worth +5 XP and an unaided one
// +10 — the chips in QuestionRunner say exactly that.

import { normalizeEvidence, deriveStatus, computeMastery } from "./mastery.js";

export const XP_PER_CORRECT = 10;
export const XP_PER_SESSION = 20;

function asRecordList(records) {
  if (!records) return [];
  if (Array.isArray(records)) return records.filter(Boolean);
  if (typeof records === "object") return Object.values(records).filter(Boolean);
  return [];
}

/** Total study XP derived from learning records. */
export function studyXp(records) {
  let xp = 0;
  for (const record of asRecordList(records)) {
    const e = normalizeEvidence(record);
    xp += e.correct * XP_PER_CORRECT + e.sessions * XP_PER_SESSION;
  }
  return Math.round(xp);
}

// Level curve: early levels come fast (first session should feel like
// progress), later ones ask for real volume on the road to 398.
export const RANKS = [
  { level: 1, title: "Foundation", xp: 0 },
  { level: 2, title: "Builder", xp: 100 },
  { level: 3, title: "Rising Star", xp: 250 },
  { level: 4, title: "Sharp Mind", xp: 450 },
  { level: 5, title: "Steady Climber", xp: 700 },
  { level: 6, title: "Topic Hunter", xp: 1000 },
  { level: 7, title: "Exam Fighter", xp: 1400 },
  { level: 8, title: "High Flyer", xp: 1900 },
  { level: 9, title: "Distinction Bound", xp: 2500 },
  { level: 10, title: "Top Scorer", xp: 3200 },
  { level: 11, title: "398 Chaser", xp: 4000 },
  { level: 12, title: "398 Contender", xp: 5000 },
];

/**
 * Level info for an XP total: current rank, progress through the level
 * (0–1), and how much XP the next level needs.
 */
export function levelForXp(xp) {
  const total = Math.max(0, Math.round(Number(xp) || 0));
  let current = RANKS[0];
  let next = null;
  for (let i = 0; i < RANKS.length; i++) {
    if (total >= RANKS[i].xp) {
      current = RANKS[i];
      next = RANKS[i + 1] || null;
    }
  }
  const xpIntoLevel = total - current.xp;
  const xpForNextLevel = next ? next.xp - total : 0;
  const span = next ? next.xp - current.xp : 0;
  return {
    level: current.level,
    title: current.title,
    xp: total,
    currentLevelXp: current.xp,
    nextLevelXp: next ? next.xp : null,
    nextTitle: next ? next.title : null,
    xpIntoLevel,
    xpForNextLevel,
    progress: next ? Math.min(1, Math.max(0, xpIntoLevel / span)) : 1,
    isMax: !next,
  };
}

/** The new level info if XP crossed a level boundary, else null. */
export function levelUpBetween(beforeXp, afterXp) {
  const before = levelForXp(beforeXp);
  const after = levelForXp(afterXp);
  return after.level > before.level ? after : null;
}

/**
 * Best streak across concepts. A streak here is consecutive strong
 * (≥80%) sessions on ONE concept — labelled "strong sessions", never
 * days, because that is what the record actually proves.
 */
export function bestStreak(records) {
  let best = { streak: 0, concept: null, subject: null };
  for (const record of asRecordList(records)) {
    const streak = Math.max(0, Number(record.streak) || 0);
    if (streak > best.streak) {
      best = { streak, concept: record.concept || null, subject: record.subject || null };
    }
  }
  return best;
}

/** Concept counts by derived status (mastered/proficient are earned, see mastery.js). */
export function statusCounts(records, now = new Date()) {
  const counts = { mastered: 0, proficient: 0, learning: 0, needsReview: 0, total: 0 };
  for (const record of asRecordList(records)) {
    const status = deriveStatus(record, now);
    counts.total += 1;
    if (status === "mastered") counts.mastered += 1;
    else if (status === "proficient") counts.proficient += 1;
    else if (status === "needs_review") counts.needsReview += 1;
    else if (status === "learning") counts.learning += 1;
  }
  return counts;
}

/**
 * Per-subject average mastery over topics actually started — the HUD mini
 * bars. Untouched topics are not averaged in as zeros here (that is
 * readiness.js's job, with its own honest coverage rules).
 */
export function subjectProgress(records) {
  const bySubject = new Map();
  for (const record of asRecordList(records)) {
    if (!record.subject || !normalizeEvidence(record).questions) continue;
    const entry = bySubject.get(record.subject) || { subject: record.subject, topics: 0, masterySum: 0 };
    entry.topics += 1;
    entry.masterySum += computeMastery(record);
    bySubject.set(record.subject, entry);
  }
  return [...bySubject.values()]
    .map((e) => ({ subject: e.subject, topics: e.topics, averageMastery: Math.round(e.masterySum / e.topics) }))
    .sort((a, b) => a.subject.localeCompare(b.subject));
}

/** Everything the Home HUD needs, from already-loaded records. */
export function funSummary(records, now = new Date()) {
  const list = asRecordList(records);
  const xp = studyXp(list);
  let correct = 0;
  let sessions = 0;
  for (const record of list) {
    const e = normalizeEvidence(record);
    correct += e.correct;
    sessions += e.sessions;
  }
  return {
    xp,
    level: levelForXp(xp),
    streak: bestStreak(list),
    counts: statusCounts(list, now),
    subjects: subjectProgress(list),
    correct: Math.round(correct),
    sessions,
    hasStarted: list.some((r) => normalizeEvidence(r).questions > 0),
  };
}

// ── Celebration gates (pure, so the honesty guards are testable) ────────

/** Confetti for a finished session only at ≥80% of a real set. */
export function shouldCelebrateSession(score, total) {
  return Number(total) > 0 && Number(score) >= 80;
}

/**
 * Confetti for a mock personal best / positive delta. The FIRST full mock
 * never celebrates — there is nothing to beat yet. `trend` is
 * mockTrendFromHistory output AFTER this mock was appended.
 */
export function shouldCelebrateMock(trend) {
  if (!trend || trend.fullMocks < 2) return false;
  if (trend.deltaFromPrevious === null || trend.deltaFromPrevious === undefined) return false;
  if (trend.deltaFromPrevious > 0) return true;
  // Tied personal best counts; a drop never does.
  return trend.deltaFromPrevious === 0 &&
    trend.lastTotal400 !== null && trend.lastTotal400 >= trend.bestTotal400;
}

// ── Warm microcopy (honest by score band — encouragement, not inflation) ─

export function scoreHeadline(score) {
  const s = Number(score);
  if (!Number.isFinite(s)) return "Session done — here's how it went.";
  if (s >= 90) return "Outstanding — that's 398 territory. Now make it repeatable.";
  if (s >= 80) return "Strong work — this is the standard. Well done.";
  if (s >= 70) return "Good progress — you're closing in. Small fixes from here.";
  if (s >= 50) return "You're getting there — the gaps are clear, and clear gaps are fixable.";
  return "Tough one — but this is exactly how we find what to fix. We go again.";
}

const CORRECT_LINES = [
  "Correct — unaided. That's real evidence.",
  "Yes! Clean answer, no help needed.",
  "Correct. You sabi this one.",
  "Nailed it — that's how marks are banked.",
  "Correct, sharp sharp. Keep this energy.",
];

/** Rotating praise for a correct answer; combo = consecutive unaided correct. */
export function correctLine(combo = 1, assisted = false) {
  if (assisted) return "Got it — with a little help this time. Unaided next time, you go shine.";
  if (combo >= 5) return `🔥 ${combo} in a row, all unaided — you're on fire!`;
  if (combo === 4) return "Four straight, no help. The examiner should be worried.";
  if (combo === 3) return "Three in a row, unaided. This topic is bending to you.";
  const i = Math.max(0, (Number(combo) || 1) - 1) % CORRECT_LINES.length;
  return CORRECT_LINES[i];
}

// ── Confetti ─────────────────────────────────────────────────────────────

const BURSTS = {
  session: { particleCount: 70, spread: 65, startVelocity: 32 },
  drill: { particleCount: 80, spread: 70, startVelocity: 34 },
  mock: { particleCount: 110, spread: 80, startVelocity: 38 },
  levelup: { particleCount: 120, spread: 90, startVelocity: 40 },
};

export function prefersReducedMotion() {
  try {
    return typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

/**
 * Small confetti burst. Reduced-motion safe, no-ops outside the browser,
 * lazily loads canvas-confetti so it never weighs down first paint.
 * Returns true only if a burst actually fired.
 */
export async function celebrate(kind = "session", opts = {}) {
  if (typeof window === "undefined" || typeof document === "undefined") return false;
  if (opts.reducedMotion ?? prefersReducedMotion()) return false;
  try {
    const mod = await import("canvas-confetti");
    const confetti = mod.default || mod;
    if (typeof confetti !== "function") return false;
    const burst = BURSTS[kind] || BURSTS.session;
    confetti({
      ...burst,
      origin: { y: 0.7 },
      scalar: 0.9,
      ticks: 160,
      disableForReducedMotion: true,
      zIndex: 60,
    });
    return true;
  } catch {
    return false;
  }
}
