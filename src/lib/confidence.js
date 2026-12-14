// Confidence calibration — "Sure / Unsure / Guessing" tapped BEFORE the
// answer is checked, then compared with what actually happened.
//
// Why: a student aiming at 398 cannot afford confident-wrong answers —
// those are misconceptions, not knowledge gaps, and they cost exactly the
// 1–2 questions that separate 398 from 390. Calibration makes them
// visible: when you say Sure, how often are you right?
//
// Rules:
// - The tap is always OPTIONAL (default null, never blocks Check/Next).
// - Never asked in mock_exam / exam / mastery_check / diagnostic /
//   speed_drill — timed exam conditions are not slowed down for metadata.
// - Stats are honest small-sample aware: below 5 tagged answers the
//   verdict is "insufficient_data", and lines say "so far".
// - Storage is capped (newest 500 entries) so low-end phones never grow
//   an unbounded log.

export const CONFIDENCE_LOG_KEY = "alpha_confidence_log_v1";
export const CONFIDENCE_CAP = 500;

export const CONFIDENCE_LEVELS = [
  { id: "sure", label: "Sure" },
  { id: "unsure", label: "Unsure" },
  { id: "guessing", label: "Guessing" },
];
export const CONFIDENCE_IDS = CONFIDENCE_LEVELS.map((l) => l.id);

// What each level SHOULD mean, as a probability of being right. Guessing
// is 1-in-4 options; Sure means "I'd stake the exam on this" (~90%+).
export const EXPECTED_ACCURACY = { sure: 0.9, unsure: 0.6, guessing: 0.25 };

// Modes where the tap is offered. Practice/quiz-like only — anything that
// simulates the real timed exam (mock_exam, exam, mastery_check), finds
// gaps (diagnostic) or trains raw pace (speed_drill) is excluded.
export const CONFIDENCE_MODES = ["practice", "quiz", "review", "mistake_clinic", "lesson"];

/**
 * Should QuestionRunner offer the confidence tap for this config/mode?
 * Accepts a mode string or a config object ({assessmentMode, portal}).
 */
export function isConfidenceMode(modeOrConfig) {
  const mode = typeof modeOrConfig === "string"
    ? modeOrConfig
    : modeOrConfig?.assessmentMode || modeOrConfig?.portal || modeOrConfig?.type;
  const portal = typeof modeOrConfig === "object" && modeOrConfig
    ? modeOrConfig.portal || modeOrConfig.type
    : null;
  if (portal === "mock_exam" || portal === "speed_drill") return false;
  return CONFIDENCE_MODES.includes(mode);
}

export function normalizeConfidenceLevel(level) {
  const id = String(level || "").trim().toLowerCase();
  return CONFIDENCE_IDS.includes(id) ? id : null;
}

// ── storage (injectable for tests, same pattern as learning.js) ─────────────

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

function cleanEntry(raw, now) {
  const level = normalizeConfidenceLevel(raw?.level ?? raw?.confidence);
  if (!level || typeof raw?.correct !== "boolean") return null;
  return {
    level,
    correct: raw.correct,
    concept: raw.concept || null,
    subject: raw.subject || null,
    exam: raw.exam || "JAMB",
    questionText: raw.questionText ?? raw.question_text ?? null,
    assisted: Boolean(raw.assisted),
    at: raw.at || new Date(now).toISOString(),
  };
}

export function loadConfidenceLog(storage = defaultStorage()) {
  try {
    const parsed = JSON.parse(storage.getItem(CONFIDENCE_LOG_KEY) || "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed.map((e) => cleanEntry(e, e?.at || new Date())).filter(Boolean)
      .slice(-CONFIDENCE_CAP);
  } catch {
    return [];
  }
}

/**
 * Record one tagged answer. Returns the stored entry, or null when the
 * level/correct pair is invalid (untagged answers are simply not logged).
 */
export function recordConfidence(entry, { storage = defaultStorage(), now = new Date() } = {}) {
  const clean = cleanEntry(entry, now);
  if (!clean) return null;
  const log = [...loadConfidenceLog(storage), clean].slice(-CONFIDENCE_CAP);
  try { storage.setItem(CONFIDENCE_LOG_KEY, JSON.stringify(log)); }
  catch { /* best-effort: calibration must never break answering */ }
  return clean;
}

export function clearConfidenceLog(storage = defaultStorage()) {
  try { storage.removeItem(CONFIDENCE_LOG_KEY); } catch { /* ignore */ }
}

// ── stats ───────────────────────────────────────────────────────────────────

/**
 * Calibration stats over entries (defaults to the stored log when omitted
 * entries are passed as null — callers in tests pass explicit arrays).
 * Returns { total, byLevel: {sure|unsure|guessing: {total, correct,
 * accuracy, expected, gap}}, confidentWrong, confidentWrongRate,
 * guessingCorrect, brier, calibrationScore, verdict }
 * accuracy/gap are null for a level with no data — never faked as 0%.
 */
export function calibrationStats(entries = []) {
  const list = (entries || []).map((e) => cleanEntry(e, e?.at || new Date())).filter(Boolean);
  const byLevel = {};
  for (const id of CONFIDENCE_IDS) {
    const mine = list.filter((e) => e.level === id);
    const correct = mine.filter((e) => e.correct).length;
    const accuracy = mine.length ? correct / mine.length : null;
    byLevel[id] = {
      total: mine.length,
      correct,
      accuracy,
      expected: EXPECTED_ACCURACY[id],
      gap: accuracy === null ? null : Math.round((accuracy - EXPECTED_ACCURACY[id]) * 100) / 100,
    };
  }
  const confidentWrong = list.filter((e) => e.level === "sure" && !e.correct);
  const sure = byLevel.sure;
  // Brier score against each level's expected probability: 0 = perfect
  // calibration+knowledge, lower is better. calibrationScore flips it to
  // a friendly 0–100, but it is a calibration gauge, not a grade.
  const brier = list.length
    ? list.reduce((s, e) => s + Math.pow(EXPECTED_ACCURACY[e.level] - (e.correct ? 1 : 0), 2), 0) / list.length
    : null;

  let verdict = "insufficient_data";
  if (list.length >= 5) {
    if (sure.total >= 5 && sure.accuracy < 0.75) verdict = "overconfident";
    else if (byLevel.guessing.total >= 5 && byLevel.guessing.accuracy >= 0.6) verdict = "underconfident";
    else if (sure.total >= 3 && sure.accuracy >= 0.85 &&
             (byLevel.guessing.accuracy === null || byLevel.guessing.accuracy <= 0.4)) {
      verdict = "well_calibrated";
    } else verdict = "building";
  }

  return {
    total: list.length,
    byLevel,
    confidentWrong,
    confidentWrongRate: sure.total ? confidentWrong.length / sure.total : null,
    guessingCorrect: list.filter((e) => e.level === "guessing" && e.correct).length,
    brier: brier === null ? null : Math.round(brier * 1000) / 1000,
    calibrationScore: brier === null ? null : Math.round((1 - brier) * 100),
    verdict,
  };
}

function asStats(statsOrEntries) {
  if (!statsOrEntries) return calibrationStats([]);
  if (Array.isArray(statsOrEntries)) return calibrationStats(statsOrEntries);
  return statsOrEntries;
}

/**
 * One honest line for the results screen, or null when there is no tagged
 * data to report. Accepts stats or raw entries.
 */
export function calibrationLine(statsOrEntries) {
  const stats = asStats(statsOrEntries);
  if (!stats.total) return null;
  const sure = stats.byLevel.sure;
  if (sure.total) {
    const pct = Math.round(sure.accuracy * 100);
    const base = `Confidence check: when you said Sure, you were right ${sure.correct}/${sure.total} (${pct}%)`;
    if (stats.verdict === "overconfident") {
      return `${base} — slow down on Sure answers; confident-wrong is the costliest mistake at your target.`;
    }
    if (stats.confidentWrong.length) {
      return `${base}. ${stats.confidentWrong.length} confident-wrong to hunt down in your mistake notebook.`;
    }
    return `${base}. No confident-wrong answers — that's 398-level honesty.`;
  }
  const guessing = stats.byLevel.guessing;
  if (guessing.total && stats.guessingCorrect) {
    return `Confidence check: ${stats.guessingCorrect} of your ${guessing.total} guesses landed — ` +
      "lucky marks don't repeat in the exam hall, so those topics still need work.";
  }
  return `Confidence check: ${stats.total} tagged answer${stats.total === 1 ? "" : "s"} so far — ` +
    "keep tapping Sure/Unsure/Guessing and Alpha will spot your confident-wrong topics.";
}
