// Mistake notebook v2 — every mistake gets ONE error type, so the student
// fixes the right thing: a concept gap needs teaching, a misread needs a
// slower eye, a confident-wrong needs hunting down before the exam hall.
//
// Types: concept | method | calculation | misread | time | guess | confident
//
// Classification precedence (strongest evidence first, deterministic):
//   1. explicit errorType/type on the mistake
//   2. time — timed out / unanswered under timed conditions / far over pace
//   3. guess — confidence "guessing" or an explicit guessed flag
//   4. confident — confidence "sure" but wrong (the costliest kind)
//   5. persisted pattern (report.js enum) mapped onto notebook types
//   6. text/number heuristics (NOT/EXCEPT trap, numeric near-miss, …)
//   7. concept — the honest residual when no stronger signal exists,
//      exactly like report.js treats concept_confusion.
//
// Nothing here invents evidence: with <3 mistakes the insight says the
// pattern is not clear yet instead of naming a "top problem".

export const ERROR_TYPES = {
  concept: {
    id: "concept", label: "Concept gap",
    advice: "You didn't know it yet — relearn the idea, then retry.",
  },
  method: {
    id: "method", label: "Wrong method",
    advice: "You knew the topic but picked the wrong formula or approach — drill method choice.",
  },
  calculation: {
    id: "calculation", label: "Calculation slip",
    advice: "Right idea, arithmetic/sign slip — slow the working down and check signs and units.",
  },
  misread: {
    id: "misread", label: "Misread question",
    advice: "The question trapped you (NOT/EXCEPT, units, what was asked) — underline the ask first.",
  },
  time: {
    id: "time", label: "Time pressure",
    advice: "The clock beat you — train at UTME pace and learn when to skip and return.",
  },
  guess: {
    id: "guess", label: "Guess",
    advice: "A guess that missed — treat the topic as unknown until you can explain it.",
  },
  confident: {
    id: "confident", label: "Confident-wrong",
    advice: "You were sure and still wrong — the most dangerous kind. Hunt the misconception down.",
  },
};
export const ERROR_TYPE_IDS = Object.keys(ERROR_TYPES);

// Persisted pattern enum (report.js / server) + loose aliases → notebook type.
const PATTERN_TO_TYPE = {
  concept_confusion: "concept",
  concept: "concept",
  knowledge_gap: "concept",
  formula_confusion: "method",
  method: "method",
  wrong_method: "method",
  sign_error: "calculation",
  calculation: "calculation",
  arithmetic: "calculation",
  careless: "calculation",
  misreading: "misread",
  misread: "misread",
  time_pressure: "time",
  timeout: "time",
  time: "time",
  guessing: "guess",
  guess: "guess",
  confident_wrong: "confident",
  overconfident: "confident",
  confident: "confident",
};

const TIMED_PORTALS = ["mock_exam", "exam", "mastery_check", "speed_drill", "quiz", "diagnostic"];

/** Normalise the many mistake shapes (API row, cache, gradeQuestionSet). */
export function normalizeMistake(m) {
  if (!m || typeof m !== "object") return null;
  const q = m.question && typeof m.question === "object" ? m.question : {};
  const studentRaw = m.student_answer ?? m.studentAnswer ?? m.student;
  const correctRaw = m.correct_answer ?? m.correctAnswer ?? m.correct;
  const options = q.options || m.options || [];
  const asText = (v) => (typeof v === "number" && options[v] !== undefined
    ? String(options[v]) : v === null || v === undefined ? "" : String(v));
  return {
    concept: m.concept || q.concept || null,
    subject: m.subject || q.subject || null,
    exam: m.exam || q.exam || "JAMB",
    questionText: m.question_text ?? m.questionText ?? q.question_text ?? q.questionText ?? "",
    studentAnswer: asText(studentRaw),
    correctAnswer: asText(correctRaw),
    pattern: m.pattern || null,
    errorType: m.errorType || m.error_type || m.type || null,
    confidence: m.confidence || null,
    guessed: Boolean(m.guessed),
    timedOut: Boolean(m.timedOut || m.timed_out),
    unanswered: Boolean(m.unanswered) || studentRaw === null || studentRaw === undefined || studentRaw === "",
    timeSpentSec: Number(m.timeSpentSec ?? m.time_spent_sec ?? m.timeSpent ?? NaN),
    portalType: m.portal_type ?? m.portalType ?? m.portal ?? null,
    date: m.date ?? m.created_at ?? m.createdAt ?? null,
    raw: m,
  };
}

function numericValue(text) {
  const cleaned = String(text || "").replace(/[,\s]/g, "").replace(/^[₦$]/, "");
  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

/** Numeric near-miss: sign flip, ×10 slip, digit swap, or within 10%. */
function isCalculationNearMiss(studentText, correctText) {
  const s = numericValue(studentText);
  const c = numericValue(correctText);
  if (s === null || c === null || s === c) return false;
  if (s === -c) return true; // sign error
  if (c !== 0 && (Math.abs(s / c - 10) < 0.01 || Math.abs(s / c - 0.1) < 0.01)) return true;
  const digits = (n) => String(Math.abs(n)).replace(".", "").split("").sort().join("");
  if (digits(s) === digits(c) && String(Math.abs(s)) !== String(Math.abs(c))) return true;
  if (c !== 0 && Math.abs(s - c) / Math.abs(c) <= 0.1) return true;
  return false;
}

/**
 * Classify one mistake into a notebook error type (see precedence above).
 * Accepts any mistake shape; returns an ERROR_TYPE_IDS member.
 */
export function classifyMistake(mistake) {
  const m = normalizeMistake(mistake);
  if (!m) return "concept";

  const explicit = PATTERN_TO_TYPE[String(m.errorType || "").toLowerCase()];
  if (explicit) return explicit;

  const timedContext = TIMED_PORTALS.includes(m.portalType);
  if (m.timedOut || (m.unanswered && timedContext)) return "time";
  // Far over UTME pace (~40s/question): >90s on one question is the clock
  // eating the paper, whatever the final answer was.
  if (Number.isFinite(m.timeSpentSec) && m.timeSpentSec > 90 && timedContext) return "time";

  const confidence = String(m.confidence || "").toLowerCase();
  if (m.guessed || confidence === "guessing") return "guess";
  if (confidence === "sure") return "confident";

  const fromPattern = PATTERN_TO_TYPE[String(m.pattern || "").toLowerCase()];
  // concept_confusion is report.js's residual, not positive evidence — let
  // the heuristics below have a chance before settling on concept.
  if (fromPattern && fromPattern !== "concept") return fromPattern;

  const text = String(m.questionText || "");
  if (/\b(NOT|EXCEPT|NEVER|LEAST)\b/.test(text) ||
      /which of the following is (not|except)|all of the following except|is not (true|correct)/i.test(text)) {
    return "misread";
  }
  if (isCalculationNearMiss(m.studentAnswer, m.correctAnswer)) return "calculation";
  const formulaDemand = /\b(formula|derive|expression for|equation of|law of|theorem)\b/i.test(text);
  const formulaLike = /[=^√π]|sin|cos|tan|log/i.test(m.studentAnswer);
  if (formulaDemand && formulaLike) return "method";

  return "concept";
}

/** A mistake with its notebook type + label attached. */
export function classify(mistake) {
  const m = normalizeMistake(mistake);
  const errorType = classifyMistake(mistake);
  return { ...m, errorType, errorLabel: ERROR_TYPES[errorType].label };
}

/**
 * Group mistakes by error type, biggest group first (ties break by the
 * canonical type order, so output is deterministic).
 * Returns { total, groups: [{type, label, advice, count, share, mistakes,
 * concepts: [{concept, subject, count}]}], topType }
 */
export function groupMistakes(mistakes = []) {
  const classified = (mistakes || []).filter(Boolean).map(classify);
  const byType = new Map();
  for (const m of classified) {
    if (!byType.has(m.errorType)) byType.set(m.errorType, []);
    byType.get(m.errorType).push(m);
  }
  const groups = [...byType.entries()].map(([type, items]) => {
    const conceptCounts = new Map();
    for (const m of items) {
      if (!m.concept) continue;
      const key = `${m.subject || ""}::${m.concept}`;
      const prev = conceptCounts.get(key) || { concept: m.concept, subject: m.subject, count: 0 };
      prev.count += 1;
      conceptCounts.set(key, prev);
    }
    return {
      type,
      label: ERROR_TYPES[type].label,
      advice: ERROR_TYPES[type].advice,
      count: items.length,
      share: classified.length ? items.length / classified.length : 0,
      mistakes: items,
      concepts: [...conceptCounts.values()]
        .sort((a, b) => (b.count - a.count) || String(a.concept).localeCompare(String(b.concept))),
    };
  }).sort((a, b) =>
    (b.count - a.count) ||
    (ERROR_TYPE_IDS.indexOf(a.type) - ERROR_TYPE_IDS.indexOf(b.type)));
  return { total: classified.length, groups, topType: groups[0]?.type || null };
}

/**
 * One insight sentence about the top error type, or null with no mistakes.
 * With fewer than 3 mistakes it honestly says the pattern is unclear.
 */
export function mistakeInsight(mistakes = []) {
  const { total, groups } = groupMistakes(mistakes);
  if (!total) return null;
  if (total < 3) {
    return `Only ${total} mistake${total === 1 ? "" : "s"} in the notebook so far — ` +
      "too few to name a pattern yet. Keep practising and the notebook will spot it.";
  }
  const top = groups[0];
  const pct = Math.round(top.share * 100);
  const conceptBit = top.concepts[0] && top.concepts[0].count >= 2
    ? `, mostly in ${top.concepts[0].concept}`
    : "";
  return `Your biggest leak is ${top.label.toLowerCase()} — ${top.count} of ${total} mistakes (${pct}%)${conceptBit}. ${top.advice}`;
}
export const topErrorInsight = mistakeInsight;

// Retry priority: confident-wrong first (misconceptions compound), then
// concept/method (teachable), then the rest. Age breaks ties — a mistake
// is "due" for retry once it is at least a day old (sleep on it first);
// fresher ones still queue, just behind due ones of the same type.
const TYPE_PRIORITY = { confident: 0, concept: 1, method: 2, misread: 3, calculation: 4, time: 5, guess: 6 };

/**
 * Build a mixed retry queue: due mistakes first, interleaved across
 * concepts/types (round-robin by concept) so the student never retries
 * ten of the same thing in a row. Dedupes identical questions.
 * Returns [{ mistake, errorType, concept, subject, exam, due, ageDays,
 * step }] where step is the DailyMission launch shape
 * { kind:'practice', concept, subject, exam, reason:'mistake_retry', errorType }.
 */
export function buildRetryQueue(mistakes = [], { limit = 10, now = new Date() } = {}) {
  const nowMs = new Date(now).getTime();
  const seen = new Set();
  const items = [];
  for (const raw of mistakes || []) {
    if (!raw) continue;
    const m = classify(raw);
    const dedupeKey = `${m.subject || ""}::${m.concept || ""}::${m.questionText || m.studentAnswer}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    const dateMs = m.date ? new Date(m.date).getTime() : NaN;
    const ageDays = Number.isFinite(dateMs)
      ? Math.max(0, Math.floor((nowMs - dateMs) / 86400000))
      : 1; // undated mistakes are treated as due, never hidden
    items.push({
      mistake: m,
      errorType: m.errorType,
      concept: m.concept,
      subject: m.subject,
      exam: m.exam,
      due: ageDays >= 1,
      ageDays,
      step: {
        kind: "practice",
        concept: m.concept,
        subject: m.subject,
        exam: m.exam,
        reason: "mistake_retry",
        errorType: m.errorType,
      },
    });
  }
  items.sort((a, b) =>
    (Number(b.due) - Number(a.due)) ||
    (TYPE_PRIORITY[a.errorType] - TYPE_PRIORITY[b.errorType]) ||
    (b.ageDays - a.ageDays) ||
    String(a.concept || "").localeCompare(String(b.concept || "")) ||
    String(a.mistake.questionText || "").localeCompare(String(b.mistake.questionText || "")));

  // Interleave by concept: take the best remaining item whose concept
  // differs from the previous pick when one exists.
  const queue = [];
  const pool = [...items];
  while (pool.length && queue.length < Math.max(0, limit)) {
    const prevConcept = queue[queue.length - 1]?.concept;
    let idx = pool.findIndex((item) => item.concept !== prevConcept);
    if (idx === -1) idx = 0;
    queue.push(pool.splice(idx, 1)[0]);
  }
  return queue;
}

/** Launch step for retrying the head of the queue (or a given type). */
export function retryStep(mistakes = [], { type = null, now = new Date() } = {}) {
  const pool = type
    ? (mistakes || []).filter((m) => classifyMistake(m) === type)
    : mistakes;
  const queue = buildRetryQueue(pool, { limit: 1, now });
  return queue[0]?.step || null;
}
