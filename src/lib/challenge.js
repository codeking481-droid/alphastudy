// 60-second challenge sprints + friend challenge links — pure helpers.
//
// Privacy: a challenge link carries ONLY subject, question count, an
// optional first-name-style challenger label and the score to beat.
// Never an email, user id or token; anything that looks like an email is
// dropped on both encode and decode. Personal bests live in localStorage
// on the student's own phone.

import { SUPPORTED_SUBJECTS, getConceptsForSubject, resolveSubjectName } from './curriculum.js';
import { effectiveMastery, normalizeEvidence } from './mastery.js';

export const SPRINT_SECONDS = 60;
export const SPRINT_QUESTIONS = 10;
export const BESTS_STORAGE_KEY = 'alpha_challenge_bests_v1';

function defaultStorage() {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

function clampInt(value, min, max, fallback) {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

/** Sanitise a challenger display label: short, no markup, never an email. */
export function sanitizeChallengerName(name) {
  if (typeof name !== 'string') return null;
  const cleaned = name.replace(/[<>"'`]/g, '').replace(/\s+/g, ' ').trim().slice(0, 24);
  if (!cleaned || cleaned.includes('@')) return null;
  return cleaned;
}

export function normalizeChallengeSubject(subject) {
  const resolved = resolveSubjectName(subject);
  return SUPPORTED_SUBJECTS.includes(resolved) ? resolved : null;
}

/** Sprint configuration for a subject (60 seconds, fixed question count). */
export function sprintConfig(subject = 'Mathematics', { count = SPRINT_QUESTIONS, seconds = SPRINT_SECONDS, exam = 'JAMB' } = {}) {
  const resolved = normalizeChallengeSubject(subject) || 'Mathematics';
  return {
    subject: resolved,
    exam: exam === 'WAEC' ? 'WAEC' : 'JAMB',
    seconds: clampInt(seconds, 15, 600, SPRINT_SECONDS),
    count: clampInt(count, 1, 50, SPRINT_QUESTIONS),
  };
}

/**
 * A launchable step for Home's onLaunchStep. Backward compatible with the
 * existing stepAction (kind 'practice' + a real concept) while carrying
 * the sprint metadata Home/coordinator can special-case:
 *   step.challenge = { seconds, count, scoreToBeat, challenger }
 * Concept choice: weakest attempted concept in the subject, else the
 * first JAMB-tier concept — a sprint never starts on a locked foundation.
 */
export function sprintStep({ subject = 'Mathematics', records = [], challenge = null, now = new Date(), exam = 'JAMB' } = {}) {
  const cfg = sprintConfig(challenge?.subject || subject, {
    count: challenge?.count ?? SPRINT_QUESTIONS,
    seconds: challenge?.seconds ?? SPRINT_SECONDS,
    exam: challenge?.exam || exam,
  });
  const attempted = (Array.isArray(records) ? records : [])
    .filter((r) => r && (r.exam || 'JAMB') === cfg.exam && resolveSubjectName(r.subject) === cfg.subject && normalizeEvidence(r).questions > 0)
    .sort((a, b) => effectiveMastery(a, now) - effectiveMastery(b, now));
  const fallback = getConceptsForSubject(cfg.exam, cfg.subject, { tier: 'jamb' })[0]
    || getConceptsForSubject(cfg.exam, cfg.subject)[0];
  const concept = attempted[0]?.concept || fallback?.name || cfg.subject;
  return {
    kind: 'practice',
    concept,
    subject: cfg.subject,
    exam: cfg.exam,
    reason: challenge ? 'friend_challenge' : 'challenge_sprint',
    question_count: cfg.count,
    duration_seconds: cfg.seconds,
    challenge: {
      seconds: cfg.seconds,
      count: cfg.count,
      scoreToBeat: challenge ? clampInt(challenge.scoreToBeat, 0, cfg.count, 0) : null,
      challenger: challenge ? sanitizeChallengerName(challenge.challenger) : null,
    },
  };
}

// ── Personal bests (beat-your-best) ─────────────────────────────────────

export function loadBests(storage = defaultStorage()) {
  if (!storage) return {};
  try {
    const parsed = JSON.parse(storage.getItem(BESTS_STORAGE_KEY) || '{}');
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out = {};
    for (const subject of SUPPORTED_SUBJECTS) {
      const b = parsed[subject];
      if (b && Number.isFinite(Number(b.score))) {
        out[subject] = {
          score: clampInt(b.score, 0, 50, 0),
          count: clampInt(b.count, 1, 50, SPRINT_QUESTIONS),
          seconds: clampInt(b.seconds, 15, 600, SPRINT_SECONDS),
          at: typeof b.at === 'string' ? b.at : null,
        };
      }
    }
    return out;
  } catch {
    return {};
  }
}

export function bestFor(subject, storage = defaultStorage()) {
  const resolved = normalizeChallengeSubject(subject);
  if (!resolved) return null;
  return loadBests(storage)[resolved] || null;
}

/**
 * Record a sprint result. Only a strictly better score (same count) or a
 * first result replaces the best — a worse run never erases the target.
 * Returns { best, previous, isNewBest }.
 */
export function recordBest(subject, score, { count = SPRINT_QUESTIONS, seconds = SPRINT_SECONDS, storage = defaultStorage(), now = new Date() } = {}) {
  const resolved = normalizeChallengeSubject(subject);
  const cfg = sprintConfig(resolved || 'Mathematics', { count, seconds });
  const cleanScore = clampInt(score, 0, cfg.count, 0);
  const bests = loadBests(storage);
  const previous = resolved ? bests[resolved] || null : null;
  const isNewBest = !!resolved && (!previous || cleanScore > previous.score);
  const best = isNewBest
    ? { score: cleanScore, count: cfg.count, seconds: cfg.seconds, at: new Date(now).toISOString() }
    : previous;
  if (isNewBest && storage) {
    try {
      storage.setItem(BESTS_STORAGE_KEY, JSON.stringify({ ...bests, [resolved]: best }));
    } catch { /* storage full/blocked — best still returned for display */ }
  }
  return { best, previous, isNewBest };
}

// ── Friend challenge links ──────────────────────────────────────────────

/**
 * Build a shareable challenge URL from a base (origin or full page URL).
 * @param {string} baseUrl
 * @param {{ subject?: string, count?: number, scoreToBeat?: number, challenger?: string|null }} opts
 * Params: challenge=1&subject=…&count=…&beat=…&from=…
 */
export function encodeChallengeLink(baseUrl, { subject, count = SPRINT_QUESTIONS, scoreToBeat = 0, challenger = null } = {}) {
  const cfg = sprintConfig(subject, { count });
  const params = new URLSearchParams({
    challenge: '1',
    subject: cfg.subject,
    count: String(cfg.count),
    beat: String(clampInt(scoreToBeat, 0, cfg.count, 0)),
  });
  const name = sanitizeChallengerName(challenger);
  if (name) params.set('from', name);
  const base = String(baseUrl || '').split(/[?#]/)[0] || '/';
  return `${base}?${params.toString()}`;
}

/**
 * Parse challenge params from a query string, full URL or URLSearchParams.
 * Returns null when this is not a (valid) challenge link.
 */
export function decodeChallengeParams(input) {
  let params;
  try {
    if (input instanceof URLSearchParams) params = input;
    else {
      const raw = String(input || '');
      const query = raw.includes('?') ? raw.slice(raw.indexOf('?') + 1).split('#')[0] : raw.replace(/^\?/, '');
      params = new URLSearchParams(query);
    }
  } catch {
    return null;
  }
  if (params.get('challenge') !== '1') return null;
  const subject = normalizeChallengeSubject(params.get('subject'));
  if (!subject) return null;
  const count = clampInt(params.get('count'), 1, 50, SPRINT_QUESTIONS);
  return {
    subject,
    count,
    seconds: SPRINT_SECONDS,
    scoreToBeat: clampInt(params.get('beat'), 0, count, 0),
    challenger: sanitizeChallengerName(params.get('from')),
  };
}

/** Parse-on-load helper: pass window.location (or a {search} lookalike). */
export function parseChallengeFromLocation(locationLike) {
  if (!locationLike) return null;
  return decodeChallengeParams(locationLike.search ?? locationLike.href ?? '');
}

/** Honest result copy vs a challenge target. */
export function challengeOutcome(score, challenge) {
  if (!challenge) return null;
  const s = clampInt(score, 0, challenge.count, 0);
  if (s > challenge.scoreToBeat) return { result: 'beaten', line: `You beat the challenge — ${s}/${challenge.count} vs ${challenge.scoreToBeat} to beat. 🏆` };
  if (s === challenge.scoreToBeat) return { result: 'tied', line: `Dead tie — ${s}/${challenge.count}. One more run to settle it.` };
  return { result: 'short', line: `${s}/${challenge.count} — ${challenge.scoreToBeat - s + 1} more correct would have beaten it. Go again.` };
}
