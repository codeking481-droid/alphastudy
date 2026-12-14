// ONE persistence path for learning evidence (audit §5 / Phase 1).
//
// Home.jsx used to hand-roll its own localStorage + API writes (instant
// mastery, hardcoded mistake pattern, no mastery_score/next_review/
// seen_questions, concept-only keys). All of that now goes through
// recordAttempt() here.
//
// Rules:
// - Records are keyed exam::subject::concept everywhere (API queries,
//   localStorage cache keys) — no cross-subject collisions.
// - The API is the source of truth where available; localStorage is a
//   cache/fallback, reconciled on load. Session/timed evidence (sessions,
//   timed + weighted counters, pattern-clean counts) is persisted in DB
//   columns now (migration 0001), so it survives new devices/browsers.
//   Reconciliation still merges cache evidence upward (counters take the
//   max of API/cache) so richer pre-migration or offline cache evidence
//   is pushed to the API on the next recorded session instead of lost.
// - attempts = questions attempted, correct = questions correct.
// - Status/mastery/next_review/weak_patterns/seen_questions are computed
//   deterministically (mastery.js / spaced.js / report.js), never by the AI
//   and never latched: failure demotes, patterns clear after repeated clean
//   sessions, review is always scheduled.

import { computeMastery, deriveStatus, normalizeEvidence, toPersistedStatus, difficultyWeight } from "./mastery.js";
import { scheduleNextReview, getDueReviewsFromRecords } from "./spaced.js";
import { inferPattern } from "./report.js";

export const RECORDS_CACHE_KEY = "alpha_learning_records_v1";
export const MISTAKES_CACHE_KEY = "alpha_learning_mistakes_v1";
const LEGACY_MEMORY_KEY = "alpha_memory";
// A weak pattern clears after this many consecutive clean (≥80%, pattern
// absent) sessions on the concept — repeated correct performance, not one.
export const PATTERN_CLEAR_CLEAN_SESSIONS = 2;

export function recordKey(exam, subject, concept) {
  return `${exam || "JAMB"}::${subject || ""}::${concept || ""}`;
}
function keyOf(r) { return recordKey(r.exam, r.subject, r.concept); }

// ── storage (injectable for tests; localStorage in the browser) ──────────
const memoryStorage = new Map();
function defaultStorage() {
  try {
    if (typeof localStorage !== "undefined") return localStorage;
  } catch { /* fall through */ }
  return {
    getItem: (k) => (memoryStorage.has(k) ? memoryStorage.get(k) : null),
    setItem: (k, v) => memoryStorage.set(k, String(v)),
    removeItem: (k) => memoryStorage.delete(k),
  };
}
function readCache(storage) {
  try {
    const records = JSON.parse(storage.getItem(RECORDS_CACHE_KEY) || "{}");
    const mistakes = JSON.parse(storage.getItem(MISTAKES_CACHE_KEY) || "[]");
    return { records: records && typeof records === "object" ? records : {}, mistakes: Array.isArray(mistakes) ? mistakes : [] };
  } catch { return { records: {}, mistakes: [] }; }
}
function writeCache(storage, recordsByKey, mistakes) {
  try {
    storage.setItem(RECORDS_CACHE_KEY, JSON.stringify(recordsByKey));
    if (mistakes) storage.setItem(MISTAKES_CACHE_KEY, JSON.stringify(mistakes.slice(-200)));
  } catch { /* cache is best-effort */ }
}

/** Normalise an API row (camelCase) or cache record into local snake_case. */
export function normalizeRecord(raw) {
  if (!raw) return null;
  const r = {
    id: raw.id || null,
    exam: raw.exam || "JAMB",
    subject: raw.subject || null,
    concept: raw.concept,
    status: raw.status || "not_started",
    attempts: raw.attempts || 0,
    correct: raw.correct || 0,
    questions_attempted: raw.questions_attempted ?? raw.questionsAttempted ?? null,
    sessions: raw.sessions || 0,
    last_score: raw.last_score ?? raw.lastScore ?? 0,
    mastery_score: raw.mastery_score ?? raw.masteryScore ?? 0,
    streak: raw.streak || 0,
    last_reviewed: raw.last_reviewed ?? raw.lastReviewed ?? null,
    next_review: raw.next_review ?? raw.nextReview ?? null,
    weak_patterns: raw.weak_patterns ?? raw.weakPatterns ?? [],
    seen_questions: raw.seen_questions ?? raw.seenQuestions ?? [],
    timed_questions: raw.timed_questions ?? raw.timedQuestions ?? 0,
    timed_correct: raw.timed_correct ?? raw.timedCorrect ?? 0,
    weighted_questions: raw.weighted_questions ?? raw.weightedQuestions ?? 0,
    weighted_correct: raw.weighted_correct ?? raw.weightedCorrect ?? 0,
    pattern_clean_counts: raw.pattern_clean_counts ?? raw.patternCleanCounts ?? {},
    preferred_style: raw.preferred_style ?? raw.preferredStyle ?? null,
    updated_at: raw.updated_at ?? raw.updatedAt ?? null,
  };
  // Status is derived from evidence, not trusted from storage — this is what
  // demotes stale/inflated legacy "mastered" records on load.
  if (normalizeEvidence(r).questions > 0) r.status = deriveStatus(r);
  r.mastery_score = computeMastery(r);
  return r;
}

// Evidence counters persisted in the DB (migration 0001) but still merged
// max(API, cache) on reconcile: an offline session or a pre-migration
// browser cache can legitimately be ahead of the API row, and the merged
// value is written back on the next recordAttempt.
const EVIDENCE_COUNTER_FIELDS = ["sessions", "timed_questions", "timed_correct",
  "weighted_questions", "weighted_correct"];

/**
 * Reconcile API records (source of truth) with the local cache.
 * API wins on shared fields; cache supplies extra evidence fields and any
 * records the API does not have yet (offline writes).
 */
export function reconcileRecords(apiRecords, cacheRecordsByKey) {
  const byKey = {};
  for (const [key, raw] of Object.entries(cacheRecordsByKey || {})) {
    const r = normalizeRecord(raw);
    if (r?.concept) byKey[keyOf(r)] = r;
  }
  for (const raw of apiRecords || []) {
    const api = normalizeRecord(raw);
    if (!api?.concept) continue;
    const key = keyOf(api);
    const cached = byKey[key];
    if (cached) {
      for (const f of EVIDENCE_COUNTER_FIELDS) {
        api[f] = Math.max(api[f] || 0, cached[f] || 0);
      }
      if (api.questions_attempted == null && cached.questions_attempted != null) {
        api.questions_attempted = cached.questions_attempted;
      }
      // Pattern-clean counts: per-pattern max, so neither copy loses
      // progress toward clearing a weak pattern.
      const mergedCounts = { ...(cached.pattern_clean_counts || {}) };
      for (const [pattern, count] of Object.entries(api.pattern_clean_counts || {})) {
        mergedCounts[pattern] = Math.max(mergedCounts[pattern] || 0, count || 0);
      }
      api.pattern_clean_counts = mergedCounts;
      // Seen questions union: neither copy should lose exclusion history.
      api.seen_questions = Array.from(new Set([...(cached.seen_questions || []), ...(api.seen_questions || [])]));
      api.status = deriveStatus(api);
      api.mastery_score = computeMastery(api);
    }
    byKey[key] = api;
  }
  return byKey;
}

function migrateLegacy(storage, cache) {
  if (Object.keys(cache.records).length) return cache;
  try {
    const legacy = JSON.parse(storage.getItem(LEGACY_MEMORY_KEY) || "null");
    if (!legacy?.records?.length) return cache;
    const records = {};
    for (const r of legacy.records) {
      if (!r.concept) continue;
      const rec = normalizeRecord({ exam: r.exam || "JAMB", subject: r.subject || null, ...r });
      records[keyOf(rec)] = rec;
    }
    return { records, mistakes: legacy.mistakes || [] };
  } catch { return cache; }
}

/**
 * Load + reconcile learning state. `db` is the alphaClient db (or null when
 * no API is configured — then the cache is the fallback store).
 */
export async function loadLearningState({ db = null, storage = defaultStorage() } = {}) {
  let cache = migrateLegacy(storage, readCache(storage));
  let apiRecords = null;
  let apiMistakes = null;
  if (db) {
    try {
      [apiRecords, apiMistakes] = await Promise.all([
        db.entities.LearningRecord.list("-updated_date", 200),
        db.entities.Mistake.list("-created_date", 100).catch(() => null),
      ]);
    } catch { apiRecords = null; }
  }
  const byKey = reconcileRecords(apiRecords || [], cache.records);
  const mistakes = apiMistakes?.length ? apiMistakes.map(normalizeMistake) : cache.mistakes;
  writeCache(storage, byKey, mistakes);
  const records = Object.values(byKey);
  return {
    records,
    recordsByKey: byKey,
    mistakes,
    dueReviews: getDueReviewsFromRecords(records),
    source: apiRecords ? "api" : "cache",
  };
}

function normalizeMistake(m) {
  return {
    concept: m.concept, subject: m.subject || null, exam: m.exam || null,
    question_text: m.question_text ?? m.questionText ?? "",
    student_answer: m.student_answer ?? m.studentAnswer ?? "",
    correct_answer: m.correct_answer ?? m.correctAnswer ?? "",
    pattern: m.pattern || "concept_confusion",
    portal_type: m.portal_type ?? m.portalType ?? null,
    date: m.date ?? m.created_at ?? m.createdAt ?? null,
  };
}

export async function fetchMemory(opts = {}) {
  const state = await loadLearningState(opts);
  return { records: state.records, mistakes: state.mistakes, concepts: [] };
}

export function getDueReviews(recordsOrOpts, now = new Date()) {
  if (Array.isArray(recordsOrOpts)) return getDueReviewsFromRecords(recordsOrOpts, now);
  return loadLearningState(recordsOrOpts || {}).then((s) => s.dueReviews);
}

/** True when the student has no evidence at all for this subject yet. */
export function needsDiagnostic(records, exam, subject) {
  return !(records || []).some((r) =>
    r.subject === subject && (!exam || !r.exam || r.exam === exam) &&
    normalizeEvidence(r).questions > 0);
}

/**
 * Deterministic next step. Overdue weak concepts GATE new content: the next
 * action is review of the most overdue/weakest concept first. Returns null
 * when nothing is due (free choice / AI suggestion may proceed).
 */
export function deterministicNextStep(records, { now = new Date(), excludeKey = null } = {}) {
  const due = getDueReviewsFromRecords(records, now)
    .filter((r) => keyOf(r) !== excludeKey);
  const overdueWeak = due.filter((r) => r.weak && r.overdueDays > 0);
  const target = overdueWeak[0] || due.find((r) => r.weak) || due[0];
  if (!target) return null;
  return {
    type: "review",
    reason: target.weak ? "overdue_weak" : "due_review",
    exam: target.exam || "JAMB",
    subject: target.subject,
    concept: target.concept,
    overdueDays: target.overdueDays,
    mastery_score: target.mastery_score,
    status: target.status,
    record: target,
  };
}

async function findApiRecord(db, exam, subject, concept) {
  if (!db) return null;
  try {
    // Keyed by subject+concept in the query (never concept alone), exam
    // matched client-side so WAEC/JAMB records for one concept stay apart.
    const rows = await db.entities.LearningRecord.filter({ concept, subject }, "-updated_date", 10);
    return (rows || []).find((r) => !r.exam || !exam || r.exam === exam) || null;
  } catch { return null; }
}

function toApiPayload(record) {
  // API/DB columns are camelCase; `proficient` has no enum value yet and is
  // persisted as `practiced`, then re-derived on read.
  return {
    concept: record.concept,
    exam: record.exam,
    subject: record.subject,
    status: toPersistedStatus(record.status),
    attempts: record.attempts,
    correct: record.correct,
    lastScore: record.last_score,
    masteryScore: record.mastery_score,
    streak: record.streak,
    lastReviewed: record.last_reviewed,
    nextReview: record.next_review,
    weakPatterns: record.weak_patterns,
    seenQuestions: record.seen_questions,
    // Session/timed evidence — DB columns since migration 0001.
    sessions: record.sessions || 0,
    timedQuestions: record.timed_questions || 0,
    timedCorrect: record.timed_correct || 0,
    weightedQuestions: record.weighted_questions || 0,
    weightedCorrect: record.weighted_correct || 0,
    patternCleanCounts: record.pattern_clean_counts || {},
  };
}

/**
 * Record one portal session. The single write path for learning evidence.
 * Returns { record, prevRecord, mistakes, persisted: 'api'|'cache', dueReviews }.
 */
export async function recordAttempt(cfg, result, opts = {}) {
  const { db = null, storage = defaultStorage(), portalType = cfg.portal || null, now = new Date() } = opts;
  const exam = cfg.exam || "JAMB";
  const subject = cfg.subject || null;
  const concept = cfg.concept;
  const key = recordKey(exam, subject, concept);

  let cache = migrateLegacy(storage, readCache(storage));
  const apiPrev = await findApiRecord(db, exam, subject, concept);
  const byKey = reconcileRecords(apiPrev ? [apiPrev] : [], cache.records);
  const prev = byKey[key] || normalizeRecord({ exam, subject, concept, status: "not_started" });
  const prevRecord = normalizeEvidence(prev).questions > 0 ? { ...prev } : null;
  const prevEvidence = normalizeEvidence(prev);

  const total = Math.max(0, result.total ?? ((result.correct || 0) + (result.mistakes?.length || 0) + (result.unanswered || 0)));
  const rawCorrect = Math.min(total, Math.max(0, result.correct || 0));
  // Hint/retry/reveal-assisted correct answers are learning, not independent
  // mastery evidence: they earn half credit toward mastery/timed evidence.
  const assistedCorrect = Math.min(rawCorrect, Math.max(0, result.assisted_correct || 0));
  const correct = rawCorrect - assistedCorrect / 2;
  const score = result.score ?? (total ? Math.round((correct / total) * 100) : 0);
  const questions = prevEvidence.questions + total;
  const streak = score >= 80 ? (prev.streak || 0) + 1 : 0;

  // Mistake patterns: real inference per mistake (report.js), never hardcoded.
  const mistakes = (result.mistakes || []).map((m) => ({
    concept, subject, exam,
    question_text: m.question?.question_text || m.question?.questionText || "",
    student_answer: String(m.student ?? ""),
    correct_answer: String(m.correct ?? ""),
    pattern: inferPattern(m),
    portal_type: portalType,
    date: new Date(now).toISOString(),
  }));
  const newPatterns = new Set(mistakes.map((m) => m.pattern));

  // weak_patterns: add new patterns; clear a pattern only after repeated
  // clean sessions (≥80% with that pattern absent).
  const cleanCounts = { ...(prev.pattern_clean_counts || {}) };
  const weakPatterns = new Set(prev.weak_patterns || []);
  for (const p of newPatterns) { weakPatterns.add(p); cleanCounts[p] = 0; }
  if (score >= 80) {
    for (const p of [...weakPatterns]) {
      if (newPatterns.has(p)) continue;
      cleanCounts[p] = (cleanCounts[p] || 0) + 1;
      if (cleanCounts[p] >= PATTERN_CLEAR_CLEAN_SESSIONS) {
        weakPatterns.delete(p);
        delete cleanCounts[p];
      }
    }
  }

  // Seen questions: ids where available, else question texts (mistakes +
  // any question list the result carries) so repeats can be excluded.
  const seen = new Set(prev.seen_questions || []);
  for (const id of result.question_ids || []) if (id) seen.add(String(id));
  for (const m of mistakes) if (m.question_text) seen.add(m.question_text);
  for (const q of result.questions || []) {
    const t = q.id || q.question_text || q.questionText;
    if (t) seen.add(String(t));
  }

  const timed = Boolean(cfg.duration_minutes || result.timed);
  // Difficulty weighting only when per-question difficulty+outcome is present.
  let weightedQuestions = prev.weighted_questions || 0;
  let weightedCorrect = prev.weighted_correct || 0;
  if (Array.isArray(result.questions) && result.questions.length) {
    for (const q of result.questions) {
      const w = difficultyWeight(q.difficulty);
      weightedQuestions += w;
      const isCorrect = q.isCorrect ?? q.is_correct ??
        (q.student != null && q.correct_index != null ? q.student === q.correct_index : null);
      if (isCorrect) weightedCorrect += w;
    }
  }

  const record = {
    ...prev,
    exam, subject, concept,
    attempts: questions, // questions attempted — the denominator
    questions_attempted: questions,
    correct: prevEvidence.correct + correct,
    sessions: Math.max(prev.sessions || 0, prev.streak || 0) + 1, // streak is a lower bound on past sessions
    last_score: score,
    streak,
    last_reviewed: new Date(now).toISOString(),
    next_review: scheduleNextReview(score, prev.next_review, { consecutiveSuccesses: streak, now }),
    weak_patterns: [...weakPatterns],
    pattern_clean_counts: cleanCounts,
    seen_questions: [...seen].slice(-500),
    timed_questions: (prev.timed_questions || 0) + (timed ? total : 0),
    timed_correct: (prev.timed_correct || 0) + (timed ? correct : 0),
    weighted_questions: weightedQuestions,
    weighted_correct: weightedCorrect,
  };
  record.mastery_score = computeMastery(record);
  record.status = deriveStatus(record, now);

  // Persist: cache always (offline fallback), API when available (source of truth).
  byKey[key] = record;
  const allMistakes = [...(cache.mistakes || []), ...mistakes];
  writeCache(storage, byKey, allMistakes);

  let persisted = "cache";
  if (db) {
    try {
      const payload = toApiPayload(record);
      if (apiPrev?.id) await db.entities.LearningRecord.update(apiPrev.id, payload);
      else {
        const created = await db.entities.LearningRecord.create(payload);
        if (created?.id) { record.id = created.id; byKey[key] = record; writeCache(storage, byKey, allMistakes); }
      }
      persisted = "api";
      for (const m of mistakes) {
        try {
          await db.entities.Mistake.create({
            concept: m.concept, questionText: m.question_text,
            studentAnswer: m.student_answer, correctAnswer: m.correct_answer,
            pattern: m.pattern, portalType: m.portal_type,
          });
        } catch { /* mistake row is secondary; cache holds it */ }
      }
    } catch { persisted = "cache"; }
  }

  return {
    record, prevRecord, mistakes, persisted,
    dueReviews: getDueReviewsFromRecords(Object.values(byKey), now),
    records: Object.values(byKey),
  };
}

export async function markLearningStarted(cfg, opts = {}) {
  const { db = null, storage = defaultStorage() } = opts;
  if (!cfg.concept) return null;
  const exam = cfg.exam || "JAMB";
  const key = recordKey(exam, cfg.subject, cfg.concept);
  const cache = readCache(storage);
  const existing = cache.records[key] ? normalizeRecord(cache.records[key]) : null;
  if (existing && normalizeEvidence(existing).questions > 0) return existing;
  const record = normalizeRecord({ exam, subject: cfg.subject || null, concept: cfg.concept, status: "learning", ...(existing || {}) });
  record.status = "learning";
  cache.records[key] = record;
  writeCache(storage, cache.records, cache.mistakes);
  if (db && !existing?.id) {
    try {
      const apiPrev = await findApiRecord(db, exam, cfg.subject, cfg.concept);
      if (!apiPrev) {
        const created = await db.entities.LearningRecord.create(toApiPayload(record));
        if (created?.id) { record.id = created.id; cache.records[key] = record; writeCache(storage, cache.records, cache.mistakes); }
      }
    } catch { /* cache fallback holds it */ }
  }
  return record;
}

export async function recordMistakes(cfg, mistakes, portalType, opts = {}) {
  // Kept for compatibility; recordAttempt already writes mistakes on the one
  // persistence path, so this only appends standalone mistake rows.
  const { db = null, storage = defaultStorage() } = opts;
  const patterned = (mistakes || []).map((m) => ({
    concept: cfg.concept, subject: cfg.subject || null, exam: cfg.exam || "JAMB",
    question_text: m.question?.question_text || "",
    student_answer: String(m.student ?? ""), correct_answer: String(m.correct ?? ""),
    pattern: inferPattern(m), portal_type: portalType, date: new Date().toISOString(),
  }));
  const cache = readCache(storage);
  writeCache(storage, cache.records, [...cache.mistakes, ...patterned]);
  if (db) {
    for (const m of patterned) {
      try {
        await db.entities.Mistake.create({
          concept: m.concept, questionText: m.question_text, studentAnswer: m.student_answer,
          correctAnswer: m.correct_answer, pattern: m.pattern, portalType: m.portal_type,
        });
      } catch { /* cache holds it */ }
    }
  }
  return patterned;
}

export async function saveNote(note, { db = null } = {}) {
  if (!db) return null;
  return db.entities.Note.create(note);
}

export function buildMemorySummary({ records, mistakes }, dueReviews) {
  const label = (r) => (r.subject ? `${r.subject} :: ${r.concept}` : r.concept);
  const byStatus = (statuses) => records.filter((r) => statuses.includes(r.status));
  const mastered = byStatus(["mastered"]).map(label);
  const proficient = byStatus(["proficient", "practiced"]).map(label);
  const inProgress = byStatus(["learning"]).map((r) =>
    `${label(r)} [mastery ${r.mastery_score || 0}%, ${normalizeEvidence(r).questions} questions, last ${r.last_score || 0}%]`);
  const weak = byStatus(["needs_review"]).map((r) =>
    `${label(r)} [mastery ${r.mastery_score || 0}%, last ${r.last_score || 0}%${(r.weak_patterns || []).length ? `, patterns: ${r.weak_patterns.join("/")}` : ""}]`);
  const patterns = {};
  (mistakes || []).forEach((m) => { if (m.pattern) patterns[m.pattern] = (patterns[m.pattern] || 0) + 1; });
  const topPatterns = Object.entries(patterns).sort((a, b) => b[1] - a[1]).slice(0, 3)
    .map(([p, c]) => `${p}(${c})`).join(", ");
  const style = records.find((r) => r.preferred_style)?.preferred_style;
  let s = `STUDENT EVIDENCE (deterministic — mastery/status are computed, do not override):\n`;
  s += `- Mastered: ${mastered.join(", ") || "none"}\n`;
  s += `- Proficient: ${proficient.join(", ") || "none"}\n`;
  s += `- In progress: ${inProgress.join("; ") || "none"}\n`;
  s += `- Weak / needs review: ${weak.join("; ") || "none"}\n`;
  s += `- Recurring mistake patterns: ${topPatterns || "none"}\n`;
  s += `- Preferred explanation style: ${style || "unknown"}`;
  if (dueReviews?.length) {
    s += `\n- Due for spaced review now (review these before new content): ${dueReviews.map((r) => `${label(r)}${r.overdueDays ? ` (${r.overdueDays}d overdue)` : ""}`).join(", ")}`;
  }
  return s;
}
