// Deterministic mastery engine — AI never decides mastery.
//
// UNIT CONTRACT (fixed 2026-12-14, audit §5): `attempts` counts QUESTIONS
// attempted and `correct` counts QUESTIONS correct. The old code incremented
// attempts once per portal session while correct counted questions, so
// accuracy = correct/attempts routinely exceeded 1 and a ~50% student could
// be certified "mastered". Newer records may also carry explicit
// `questions_attempted` / `sessions` / timed counters; those win when present.
// Legacy records (correct > attempts, i.e. sessions-vs-questions mismatch) are
// interpreted defensively: the denominator is estimated from last_score and
// accuracy is capped at 1, so legacy data can never inflate mastery.
//
// MASTERY BAR (why so high): the target is 398/400 in JAMB — about 99.5/100
// per subject, i.e. 1–2 wrong answers across all 180 UTME questions. An 80%
// quiz therefore proves almost nothing. The ladder is:
//   not_started → learning → proficient → mastered
//   proficient: ≥80% accuracy over ≥10 questions, last session ≥70%.
//   mastered:   ≥95% accuracy over ≥20 questions across ≥2 sessions, last
//               session ≥90%, no unresolved weak patterns, and — when timed
//               evidence exists — ≥95% under timed conditions over ≥20 timed
//               questions. 20 questions at 95% allows at most 1 mistake,
//               mirroring the 398 error budget; ≥2 sessions stops one lucky
//               sitting (instant mastery) from certifying anything.
// Status is DERIVED from evidence every time (deriveStatus), never latched:
// a failed session demotes mastered → proficient/needs_review automatically,
// and stale mastery decays (effectiveMastery) when review is overdue.

export const MASTERY_BAR = {
  proficientAccuracy: 0.8,
  proficientMinQuestions: 10,
  masteredAccuracy: 0.95,
  masteredMinQuestions: 20,
  masteredMinSessions: 2,
  masteredMinLastScore: 90,
  proficientMinLastScore: 70,
};

const DIFFICULTY_WEIGHTS = {
  beginner: 0.8, easy: 0.8, foundation: 0.8,
  intermediate: 1, medium: 1, exam: 1.1,
  advanced: 1.25, hard: 1.25, challenge: 1.4,
};

export function difficultyWeight(difficulty) {
  return DIFFICULTY_WEIGHTS[String(difficulty || '').toLowerCase()] ?? 1;
}

/**
 * Normalise a record's evidence into question-denominated counters.
 * Accepts snake_case (local records) and camelCase (API rows).
 */
export function normalizeEvidence(record) {
  if (!record) {
    return { questions: 0, correct: 0, sessions: 0, lastScore: 0, streak: 0,
      timedQuestions: 0, timedCorrect: 0, weightedQuestions: 0, weightedCorrect: 0,
      weakPatterns: [], legacyEstimated: false };
  }
  const correct = Math.max(0, Number(record.correct) || 0);
  const attempts = Math.max(0, Number(record.attempts) || 0);
  const lastScore = Number(record.last_score ?? record.lastScore) || 0;
  let questions = Number(record.questions_attempted ?? record.questionsAttempted) || 0;
  let legacyEstimated = false;
  if (!questions) {
    if (correct <= attempts) {
      questions = attempts; // new semantics: attempts already counts questions
    } else {
      // Legacy mismatch: attempts counted sessions, correct counted questions.
      // Estimate the true denominator from the last session score; never let
      // it fall below correct (accuracy ≤ 1) and flag it as estimated.
      legacyEstimated = true;
      questions = lastScore > 0
        ? Math.max(correct, Math.round(correct / (lastScore / 100)))
        : correct;
    }
  }
  questions = Math.max(questions, correct);
  const sessions = Number(record.sessions) || 0;
  return {
    questions,
    correct: Math.min(correct, questions),
    // Sessions: explicit counter wins; otherwise streak (consecutive ≥80%
    // sessions) is a lower bound — a single session can never look like two.
    sessions: sessions || Math.min(Number(record.streak) || 0, questions ? 99 : 0),
    explicitSessions: sessions,
    lastScore,
    streak: Number(record.streak) || 0,
    timedQuestions: Number(record.timed_questions ?? record.timedQuestions) || 0,
    timedCorrect: Number(record.timed_correct ?? record.timedCorrect) || 0,
    weightedQuestions: Number(record.weighted_questions ?? record.weightedQuestions) || 0,
    weightedCorrect: Number(record.weighted_correct ?? record.weightedCorrect) || 0,
    weakPatterns: record.weak_patterns ?? record.weakPatterns ?? [],
    legacyEstimated,
  };
}

export function accuracyOf(record) {
  const e = normalizeEvidence(record);
  if (!e.questions) return 0;
  // Difficulty-weighted accuracy when the evidence carries it: getting hard
  // questions right counts more than farming easy ones.
  if (e.weightedQuestions > 0) return Math.min(1, e.weightedCorrect / e.weightedQuestions);
  return Math.min(1, e.correct / e.questions);
}

/**
 * Mastery score 0–100. Accuracy dominates; volume/streak/last-session only
 * modulate. A 50% student scores ~50, never near the mastered bar.
 */
export function computeMastery(record) {
  if (!record) return 0;
  const e = normalizeEvidence(record);
  if (!e.questions) return 0;
  const accuracy = accuracyOf(record);
  const volume = Math.min(e.questions / MASTERY_BAR.masteredMinQuestions, 1);
  const streak = Math.min(e.streak / 3, 1);
  const last = Math.min(100, Math.max(0, e.lastScore)) / 100;
  const score = accuracy * 0.6 + volume * 0.1 + streak * 0.1 + last * 0.2;
  return Math.round(Math.min(100, score * 100));
}

/**
 * Decay: mastery that is not reviewed on schedule goes stale. Grace runs
 * until next_review (or 35 days after last_reviewed when no schedule exists);
 * after that effective mastery halves roughly every 45 overdue days, floored
 * at half value — the student probably retains something, but readiness must
 * not keep quoting the peak.
 */
export function effectiveMastery(record, now = new Date()) {
  const base = computeMastery(record);
  if (!base || !record) return 0;
  const nowMs = new Date(now).getTime();
  const nextReview = record.next_review ?? record.nextReview;
  const lastReviewed = record.last_reviewed ?? record.lastReviewed;
  let dueMs = nextReview ? new Date(nextReview).getTime() : NaN;
  if (!Number.isFinite(dueMs) && lastReviewed) {
    dueMs = new Date(lastReviewed).getTime() + 35 * 86400000;
  }
  if (!Number.isFinite(dueMs) || nowMs <= dueMs) return base;
  const overdueDays = (nowMs - dueMs) / 86400000;
  const factor = Math.max(0.5, Math.pow(0.5, overdueDays / 45));
  return Math.round(base * factor);
}

export function isMastered(record, now = new Date()) {
  if (!record) return false;
  const e = normalizeEvidence(record);
  if (e.questions < MASTERY_BAR.masteredMinQuestions) return false;
  if (e.sessions < MASTERY_BAR.masteredMinSessions) return false;
  if (accuracyOf(record) < MASTERY_BAR.masteredAccuracy) return false;
  if (e.lastScore < MASTERY_BAR.masteredMinLastScore) return false;
  if ((e.weakPatterns || []).length) return false;
  // Timed bar: when timed evidence exists it must itself clear 95% over a
  // meaningful sample. (Untimed-only records fall back to overall accuracy +
  // last-session score above; the API has no timed columns yet, so timed
  // counters live in the local cache — see learning.js.)
  if (e.timedQuestions > 0) {
    if (e.timedQuestions < MASTERY_BAR.masteredMinQuestions) return false;
    if (e.timedCorrect / e.timedQuestions < MASTERY_BAR.masteredAccuracy) return false;
  }
  // Stale mastery is not mastery.
  if (effectiveMastery(record, now) < 85) return false;
  return true;
}

/**
 * Derive status from evidence. This is the single status authority: it
 * promotes AND demotes. `proficient` has no DB enum value yet, so learning.js
 * persists it as `practiced` and re-derives `proficient` on read.
 */
export function deriveStatus(record, now = new Date()) {
  if (!record) return 'not_started';
  const e = normalizeEvidence(record);
  if (!e.questions) {
    return record.status && record.status !== 'not_started' ? 'learning' : 'not_started';
  }
  if (isMastered(record, now)) return 'mastered';
  const accuracy = accuracyOf(record);
  // Demotion / repair states first: a bad recent session overrides history.
  if (e.lastScore < 50) return 'needs_review';
  if (e.questions >= MASTERY_BAR.proficientMinQuestions && accuracy < 0.6) return 'needs_review';
  if (
    accuracy >= MASTERY_BAR.proficientAccuracy &&
    e.questions >= MASTERY_BAR.proficientMinQuestions &&
    e.lastScore >= MASTERY_BAR.proficientMinLastScore
  ) return 'proficient';
  // Was strong, slipped below the proficient line on the latest session.
  if (accuracy >= MASTERY_BAR.proficientAccuracy && e.lastScore < MASTERY_BAR.proficientMinLastScore) {
    return 'needs_review';
  }
  return 'learning';
}

/** Map a derived status onto the persisted DB enum (no `proficient` yet). */
export function toPersistedStatus(status) {
  return status === 'proficient' ? 'practiced' : status;
}
