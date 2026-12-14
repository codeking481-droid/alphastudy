// Report a wrong/broken question — local-first, then best-effort POST.
//
// The report is ALWAYS saved on the student's phone first (localStorage,
// capped), then sent to POST /api/reports/question when signed in and
// online. A failed send never loses the report and never throws into the
// question flow. Server storage: see server/src/routes/reports.ts (notes
// table, tagged 'question-report' — no schema change needed).

import { apiUrl } from './apiConfig.js';
import { getToken } from './authStore.js';

export const REPORTS_STORAGE_KEY = 'alpha_question_reports_v1';
export const MAX_LOCAL_REPORTS = 50;

export const REPORT_REASONS = [
  { key: 'wrong_answer', label: 'The marked answer is wrong' },
  { key: 'unclear_question', label: 'Question is unclear / has a typo' },
  { key: 'bad_explanation', label: 'Explanation is wrong or confusing' },
  { key: 'duplicate_options', label: 'Options repeat or none fits' },
  { key: 'other', label: 'Something else' },
];

const REASON_KEYS = new Set(REPORT_REASONS.map((r) => r.key));

export function isReportReason(key) {
  return REASON_KEYS.has(key);
}

function defaultStorage() {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

function clean(value, max) {
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  const text = String(value).replace(/\s+/g, ' ').trim().slice(0, max);
  return text || null;
}

/** Normalised report payload (shared shape with the server validator). */
export function buildReport({ questionId = null, questionText = '', reason = 'other', detail = '', subject = null, concept = null, now = new Date() } = {}) {
  return {
    questionId: clean(questionId, 120),
    questionText: clean(questionText, 2000) || '',
    reason: isReportReason(reason) ? reason : 'other',
    detail: clean(detail, 500),
    subject: clean(subject, 80),
    concept: clean(concept, 200),
    reportedAt: new Date(now).toISOString(),
  };
}

export function loadLocalReports(storage = defaultStorage()) {
  if (!storage) return [];
  try {
    const parsed = JSON.parse(storage.getItem(REPORTS_STORAGE_KEY) || '[]');
    return Array.isArray(parsed) ? parsed.filter((r) => r && typeof r === 'object') : [];
  } catch {
    return [];
  }
}

/** Save locally (newest last, capped). Returns the stored report. */
export function saveLocalReport(report, storage = defaultStorage()) {
  if (storage) {
    try {
      const next = [...loadLocalReports(storage), report].slice(-MAX_LOCAL_REPORTS);
      storage.setItem(REPORTS_STORAGE_KEY, JSON.stringify(next));
    } catch { /* blocked/full storage — submission still attempted */ }
  }
  return report;
}

/**
 * Submit a report: local save first, then POST when a token exists.
 * @param {object} input
 * @param {{ storage?: any, fetchFn?: any, token?: string|null }} [opts]
 * Never throws. Returns { report, savedLocal: true, sent, status }.
 */
export async function submitReport(input, { storage = defaultStorage(), fetchFn, token } = {}) {
  const report = saveLocalReport(buildReport(input), storage);
  const authToken = token !== undefined ? token : (() => { try { return getToken(); } catch { return null; } })();
  if (!authToken) return { report, savedLocal: true, sent: false, status: 'local_only' };
  const doFetch = fetchFn || globalThis.fetch;
  if (typeof doFetch !== 'function') return { report, savedLocal: true, sent: false, status: 'local_only' };
  try {
    const res = await doFetch(apiUrl('/api/reports/question'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
      body: JSON.stringify(report),
    });
    return { report, savedLocal: true, sent: !!res?.ok, status: res?.ok ? 'sent' : `http_${res?.status ?? 'error'}` };
  } catch {
    return { report, savedLocal: true, sent: false, status: 'offline' };
  }
}
