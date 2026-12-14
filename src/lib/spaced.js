// Spaced-review scheduler — progressive intervals, lapse resets.
//
// Old behaviour (audit §5): a score→delay lookup where index 0 was
// unreachable, failure waited 3 days, and a first 80% jumped straight to
// 35 days. Now the interval is earned by CONSECUTIVE successful sessions
// (score ≥80%): 1 → 3 → 7 → 16 → 35 days. Any session below 80% is a lapse:
// the streak resets and review comes back tomorrow (failure <50% likewise
// next day — same/next-day repair, never 3 days later).

export const INTERVALS_DAYS = [1, 3, 7, 16, 35];
export const SUCCESS_SCORE = 80;

/** Days until next review for a session result. */
export function nextIntervalDays(score, consecutiveSuccesses = 0) {
  if (score == null || score < SUCCESS_SCORE) return 1; // lapse / failure → tomorrow
  const idx = Math.min(Math.max(consecutiveSuccesses, 1) - 1, INTERVALS_DAYS.length - 1);
  return INTERVALS_DAYS[idx];
}

/**
 * Schedule the next review. Backward-compatible signatures:
 *   scheduleNextReview(score, prevNextReview, { consecutiveSuccesses, now })
 *   scheduleNextReview({ score, consecutiveSuccesses, streak, now })
 * Always returns an ISO timestamp — next_review is never left unwritten.
 */
export function scheduleNextReview(scoreOrOpts, _prevNext, opts = {}) {
  const o = typeof scoreOrOpts === 'object' && scoreOrOpts !== null
    ? scoreOrOpts
    : { ...opts, score: scoreOrOpts };
  const consecutive = o.consecutiveSuccesses ?? o.streak ?? (o.score >= SUCCESS_SCORE ? 1 : 0);
  const days = nextIntervalDays(o.score, consecutive);
  const base = o.now ? new Date(o.now) : new Date();
  const d = new Date(base.getTime() + days * 86400000);
  return d.toISOString();
}

export function isDue(record, now = new Date()) {
  const next = record?.next_review ?? record?.nextReview;
  if (!next) return false;
  const status = record.status;
  if (status === 'not_started') return false;
  return new Date(next).getTime() <= new Date(now).getTime();
}

/**
 * Due reviews from a record list, most urgent first: overdue weak concepts
 * (needs_review / low mastery / unresolved patterns) before merely-due ones,
 * then most overdue, then weakest.
 */
export function getDueReviewsFromRecords(records, now = new Date()) {
  const nowMs = new Date(now).getTime();
  return (records || [])
    .filter((r) => isDue(r, now))
    .map((r) => {
      const next = r.next_review ?? r.nextReview;
      const overdueDays = Math.max(0, (nowMs - new Date(next).getTime()) / 86400000);
      const mastery = r.mastery_score ?? r.masteryScore ?? 0;
      const weak = r.status === 'needs_review' || mastery < 80 ||
        ((r.weak_patterns ?? r.weakPatterns ?? []).length > 0);
      return { ...r, overdueDays: Math.round(overdueDays * 10) / 10, weak };
    })
    .sort((a, b) =>
      (Number(b.weak) - Number(a.weak)) ||
      (b.overdueDays - a.overdueDays) ||
      ((a.mastery_score ?? a.masteryScore ?? 0) - (b.mastery_score ?? b.masteryScore ?? 0)));
}
