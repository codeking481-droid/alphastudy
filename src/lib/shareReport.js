// Parent/mentor share report — a read-only progress snapshot encoded in
// the URL hash. No server data, no account, no email: whoever holds the
// link sees exactly this snapshot and nothing live. The hash never leaves
// the browser in HTTP requests, and the summary is built only from the
// student's own records at share time (honest numbers, fun.js/heatmap.js).

import { funSummary } from './fun.js';
import { heatmapSubjectSummaries } from './heatmap.js';
import { effectiveMastery, normalizeEvidence } from './mastery.js';
import { sanitizeChallengerName } from './challenge.js';

export const SHARE_REPORT_VERSION = 1;

function clampNum(value, min, max, fallback = 0) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

function cleanText(value, max = 80) {
  if (typeof value !== 'string') return null;
  const cleaned = value.replace(/[<>"'`]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
  return cleaned && !cleaned.includes('@') ? cleaned : null;
}

/** Weakest attempted topic (real evidence only), or null. */
export function weakestTopic(records, now = new Date()) {
  const attempted = (Array.isArray(records) ? records : [])
    .filter((r) => r?.concept && normalizeEvidence(r).questions >= 3)
    .map((r) => ({
      concept: r.concept,
      subject: r.subject || null,
      mastery: effectiveMastery(r, now),
    }))
    .sort((a, b) => a.mastery - b.mastery);
  return attempted[0] || null;
}

/**
 * Build the shareable summary.
 * @param {{ records?: any[], name?: string, mockTrend?: object|null,
 *           nextTarget?: string, now?: Date }} input
 * mockTrend is mockTrendFromHistory output when the caller has it.
 */
export function buildShareSummary({ records = [], name = null, mockTrend = null, nextTarget = null, now = new Date() } = {}) {
  const summary = funSummary(records, now);
  const subjects = heatmapSubjectSummaries(records, { now }).map((s) => ({
    subject: s.subject,
    mastered: s.mastered,
    total: s.total,
    started: s.started,
    pctMastered: s.pctMastered,
  }));
  const weakest = weakestTopic(records, now);
  const mock = mockTrend && Number(mockTrend.fullMocks) > 0
    ? {
        fullMocks: clampNum(mockTrend.fullMocks, 0, 999),
        lastTotal400: mockTrend.lastTotal400 == null ? null : clampNum(mockTrend.lastTotal400, 0, 400),
        bestTotal400: mockTrend.bestTotal400 == null ? null : clampNum(mockTrend.bestTotal400, 0, 400),
        deltaFromPrevious: mockTrend.deltaFromPrevious == null
          ? null
          : clampNum(mockTrend.deltaFromPrevious, -400, 400),
      }
    : null;
  return {
    v: SHARE_REPORT_VERSION,
    name: sanitizeChallengerName(name),
    generatedAt: new Date(now).toISOString().slice(0, 10),
    xp: summary.xp,
    level: summary.level.level,
    rankTitle: summary.level.title,
    xpForNextLevel: summary.level.xpForNextLevel,
    nextRankTitle: summary.level.nextTitle,
    // Strong-session streak (fun.js) — labelled as such, never "days".
    streak: summary.streak.streak,
    streakConcept: cleanText(summary.streak.concept),
    mastered: summary.counts.mastered,
    proficient: summary.counts.proficient,
    correct: summary.correct,
    sessions: summary.sessions,
    subjects,
    mock,
    weakest: weakest
      ? { concept: cleanText(weakest.concept), subject: cleanText(weakest.subject, 40), mastery: weakest.mastery }
      : null,
    nextTarget: cleanText(nextTarget)
      || (weakest ? `Strengthen ${weakest.concept}` : null)
      || (summary.level.nextTitle ? `Reach ${summary.level.nextTitle}` : 'Keep the streak going'),
  };
}

// ── Hash encode/decode (base64url of UTF-8 JSON) ────────────────────────

function toBase64Url(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(encoded) {
  const padded = encoded.replace(/-/g, '+').replace(/_/g, '/')
    + '='.repeat((4 - (encoded.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function encodeShareSummary(summary) {
  return toBase64Url(JSON.stringify(summary));
}

/** Validate/clamp a decoded payload — a tampered hash shows sane numbers. */
export function sanitizeShareSummary(raw) {
  if (!raw || typeof raw !== 'object' || raw.v !== SHARE_REPORT_VERSION) return null;
  const subjects = Array.isArray(raw.subjects)
    ? raw.subjects.slice(0, 8).map((s) => ({
        subject: cleanText(s?.subject, 40) || 'Subject',
        mastered: clampNum(s?.mastered, 0, 1000),
        total: clampNum(s?.total, 0, 1000),
        started: clampNum(s?.started, 0, 1000),
        pctMastered: clampNum(s?.pctMastered, 0, 100),
      }))
    : [];
  const mock = raw.mock && typeof raw.mock === 'object' && Number(raw.mock.fullMocks) > 0
    ? {
        fullMocks: clampNum(raw.mock.fullMocks, 0, 999),
        lastTotal400: raw.mock.lastTotal400 == null ? null : clampNum(raw.mock.lastTotal400, 0, 400),
        bestTotal400: raw.mock.bestTotal400 == null ? null : clampNum(raw.mock.bestTotal400, 0, 400),
        deltaFromPrevious: raw.mock.deltaFromPrevious == null ? null : clampNum(raw.mock.deltaFromPrevious, -400, 400),
      }
    : null;
  return {
    v: SHARE_REPORT_VERSION,
    name: sanitizeChallengerName(raw.name),
    generatedAt: /^\d{4}-\d{2}-\d{2}$/.test(raw.generatedAt || '') ? raw.generatedAt : null,
    xp: clampNum(raw.xp, 0, 1000000),
    level: clampNum(raw.level, 1, 99, 1),
    rankTitle: cleanText(raw.rankTitle, 40) || 'Foundation',
    xpForNextLevel: clampNum(raw.xpForNextLevel, 0, 100000),
    nextRankTitle: cleanText(raw.nextRankTitle, 40),
    streak: clampNum(raw.streak, 0, 10000),
    streakConcept: cleanText(raw.streakConcept),
    mastered: clampNum(raw.mastered, 0, 1000),
    proficient: clampNum(raw.proficient, 0, 1000),
    correct: clampNum(raw.correct, 0, 1000000),
    sessions: clampNum(raw.sessions, 0, 100000),
    subjects,
    mock,
    weakest: raw.weakest && cleanText(raw.weakest.concept)
      ? {
          concept: cleanText(raw.weakest.concept),
          subject: cleanText(raw.weakest.subject, 40),
          mastery: clampNum(raw.weakest.mastery, 0, 100),
        }
      : null,
    nextTarget: cleanText(raw.nextTarget) || 'Keep going',
  };
}

/** Decode from a location.hash value ("#r=…", "r=…" or the raw payload). */
export function decodeShareHash(hash) {
  try {
    const raw = String(hash || '').replace(/^#/, '');
    const payload = raw.startsWith('r=') ? raw.slice(2) : raw;
    if (!payload || payload.length > 8000) return null;
    return sanitizeShareSummary(JSON.parse(fromBase64Url(decodeURIComponent(payload))));
  } catch {
    return null;
  }
}

/** Full share-page URL: `${base}/share#r=…` (base may already end /share). */
export function buildShareUrl(baseUrl, summary) {
  const base = String(baseUrl || '').split(/[?#]/)[0].replace(/\/+$/, '');
  const path = base.endsWith('/share') ? base : `${base}/share`;
  return `${path}#r=${encodeShareSummary(summary)}`;
}

/** Short human line for WhatsApp/copy text (link appended by caller). */
export function shareReportText(summary) {
  const who = summary?.name ? `${summary.name}'s` : 'My';
  const mockBit = summary?.mock?.lastTotal400 != null
    ? ` Latest full mock: ${summary.mock.lastTotal400}/400.`
    : '';
  return `${who} Alpha Study progress — Level ${summary?.level ?? 1} ${summary?.rankTitle ?? ''}, `
    + `${summary?.xp ?? 0} XP, ${summary?.mastered ?? 0} topics mastered.${mockBit} `
    + `Next target: ${summary?.nextTarget ?? 'keep going'}.`;
}

export function whatsappShareUrl(text, url) {
  return `https://wa.me/?text=${encodeURIComponent(`${text}\n${url}`)}`;
}
