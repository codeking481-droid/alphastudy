// Daily study plan — countdown-aware, sized to the minutes the student
// actually has, and honest about what does NOT fit.
//
// Pure + deterministic: buildTodayPlan() derives everything from records,
// due reviews, mistakes and settings passed in. The only stored state is
// the student's own settings (exam date, minutes/day, target, if-then
// plan) in localStorage — no plan is ever persisted or marked "done"
// without evidence in the records themselves.
//
// Honesty rules:
// - The target score is the student's goal, never a prediction. Nothing
//   here promises that following the plan reaches it.
// - When the day cannot hold everything (many due reviews, exam close,
//   low coverage) the plan TRIAGES instead of pretending: reviews are
//   capped to the highest-yield weak concepts, new topics are dropped in
//   exam mode/taper, and the deferred count is reported, not hidden.
// - Block minutes are estimates that sum to at most the budget; caps stop
//   one block swallowing a long day, so plannedMinutes can be < budget
//   (the rest is breaks / a second sitting, and the UI says so).
// - Flashcards are a placeholder block type until a card deck exists; the
//   block launches a mistake-retry practice step and is labelled as such.

import { weakestAttempted } from "./vision.js";
import { nextConcept } from "./path.js";
import { FOCUS_SUBJECTS, getConceptByName, resolveConceptName, resolveSubjectName, subjectsForExam } from "./curriculum.js";
import { normalizeEvidence } from "./mastery.js";

export const STUDY_PLAN_SETTINGS_KEY = "alpha_study_plan_settings_v1";

export const DEFAULT_SETTINGS = {
  examDate: null, // 'YYYY-MM-DD' (local calendar day) or null = not set
  minutesPerDay: 60,
  targetScore: 398, // JAMB /400 target (goal, never a prediction)
  targetGrade: "A1", // WAEC grade target (goal, never a prediction)
  track: "JAMB", // 'JAMB' | 'WAEC'
  subjects: [...FOCUS_SUBJECTS],
  journeySubject: null,
  journeyConceptId: null,
  ifThenPlan: "",
};

export const MIN_MINUTES_PER_DAY = 10;
export const MAX_MINUTES_PER_DAY = 480;

// ── settings ────────────────────────────────────────────────────────────────

function cleanExamDate(value) {
  if (typeof value !== "string") return null;
  const m = value.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  const [, y, mo, d] = m;
  const date = new Date(Number(y), Number(mo) - 1, Number(d));
  // Reject overflow dates like 2026-02-31 silently rolling into March.
  if (date.getFullYear() !== Number(y) || date.getMonth() !== Number(mo) - 1 ||
      date.getDate() !== Number(d)) return null;
  return `${y}-${mo}-${d}`;
}

/** Clamp/validate raw settings (form input, storage, props) into shape. */
export function normalizeSettings(raw = {}) {
  const r = /** @type {any} */ (raw && typeof raw === "object" ? raw : {});
  const minutes = Number(r.minutesPerDay ?? r.minutes_per_day);
  const target = Number(r.targetScore ?? r.target_score);
  return {
    examDate: cleanExamDate(r.examDate ?? r.exam_date ?? null),
    minutesPerDay: Number.isFinite(minutes) && minutes > 0
      ? Math.min(MAX_MINUTES_PER_DAY, Math.max(MIN_MINUTES_PER_DAY, Math.round(minutes)))
      : DEFAULT_SETTINGS.minutesPerDay,
    targetScore: Number.isFinite(target) && target > 0
      ? Math.min(400, Math.max(100, Math.round(target)))
      : DEFAULT_SETTINGS.targetScore,
    targetGrade: ["A1","B2","B3","C4","C5","C6"].includes(String(r.targetGrade || "").toUpperCase())
      ? String(r.targetGrade).toUpperCase() : DEFAULT_SETTINGS.targetGrade,
    track: String(r.track || r.exam || "JAMB").toUpperCase() === "WAEC" ? "WAEC" : "JAMB",
    subjects: (() => {
      const track = String(r.track || r.exam || "JAMB").toUpperCase() === "WAEC" ? "WAEC" : "JAMB";
      const allowed = subjectsForExam(track);
      const picked = Array.isArray(r.subjects)
        ? r.subjects.map(resolveSubjectName).filter((x) => allowed.includes(x)) : [];
      return picked.length ? [...new Set(picked)] : (track === "WAEC" ? [...allowed] : [...FOCUS_SUBJECTS]);
    })(),
    journeySubject: r.journeySubject ? resolveSubjectName(r.journeySubject) : null,
    journeyConceptId: r.journeyConceptId ? String(r.journeyConceptId).slice(0, 120) : null,
    ifThenPlan: String(r.ifThenPlan ?? r.if_then_plan ?? "").trim().slice(0, 240),
  };
}

// Injectable storage, same pattern as learning.js (localStorage in the
// browser, in-memory fallback so tests/SSR never crash).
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

export function loadStudySettings(storage = defaultStorage()) {
  try {
    return normalizeSettings(JSON.parse(storage.getItem(STUDY_PLAN_SETTINGS_KEY) || "{}"));
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

/** Persist settings; returns the normalised settings actually stored. */
export function saveStudySettings(settings, storage = defaultStorage()) {
  const clean = normalizeSettings(settings);
  try { storage.setItem(STUDY_PLAN_SETTINGS_KEY, JSON.stringify(clean)); }
  catch { /* storage is best-effort; the plan still builds from `clean` */ }
  return clean;
}

// ── countdown + urgency phase ───────────────────────────────────────────────

function localDayStart(date) {
  const d = new Date(date);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/**
 * Whole calendar days from today (local) to the exam date.
 * 0 = exam is today, negative = date has passed, null = no/invalid date.
 */
export function daysToExam(examDate, now = new Date()) {
  const clean = cleanExamDate(examDate);
  if (!clean) return null;
  const [y, mo, d] = clean.split("-").map(Number);
  const examDay = new Date(y, mo - 1, d);
  const today = localDayStart(now);
  return Math.round((examDay.getTime() - today.getTime()) / 86400000);
}

export const PHASES = {
  no_date: {
    id: "no_date", label: "Set your exam date",
    detail: "Add your exam date and the plan will pace itself to the countdown.",
  },
  foundation: {
    id: "foundation", label: "Foundation phase",
    detail: "Plenty of runway: build foundations properly, new topics carry the day.",
  },
  build: {
    id: "build", label: "Build phase",
    detail: "Steady building: repair weak topics while still adding new ones.",
  },
  exam: {
    id: "exam", label: "Exam mode",
    detail: "Exam is close: weak-topic repair and timed speed beat new topics.",
  },
  taper: {
    id: "taper", label: "Taper week",
    detail: "Final days: review what you know, stay sharp, no brand-new topics.",
  },
  past: {
    id: "past", label: "Exam date passed",
    detail: "That date has passed — update it so the countdown is real again.",
  },
};

/** Urgency phase for a days-to-exam count (null = no date set). */
export function urgencyPhase(days) {
  if (days === null || days === undefined || !Number.isFinite(Number(days))) return PHASES.no_date;
  const d = Math.round(Number(days));
  if (d < 0) return PHASES.past;
  if (d <= 7) return PHASES.taper;
  if (d <= 30) return PHASES.exam;
  if (d <= 90) return PHASES.build;
  return PHASES.foundation;
}

// ── helpers ─────────────────────────────────────────────────────────────────

function asList(records) {
  if (!records) return [];
  if (Array.isArray(records)) return records.filter(Boolean);
  if (typeof records === "object") return Object.values(records).filter(Boolean);
  return [];
}

function masteryOf(record) {
  const stored = record?.mastery_score ?? record?.masteryScore;
  return Number.isFinite(Number(stored)) && stored !== null && stored !== undefined
    ? Number(stored) : 0;
}

/**
 * Internal study-priority weight (0–3) from the curriculum graph.
 * Unknown/legacy concepts get a neutral 1 — never assumed high-yield.
 */
export function examWeightOf(subject, concept, exam = "JAMB") {
  if (!subject || !concept) return 1;
  try {
    const node = getConceptByName(exam, subject, resolveConceptName(concept));
    return node && Number.isFinite(Number(node.examWeight)) ? Number(node.examWeight) : 1;
  } catch {
    return 1;
  }
}

/**
 * Due reviews in triage order: high-yield + weak first, then most overdue,
 * then weakest, then name (deterministic). This is the order reviews are
 * KEPT in when the day cannot hold them all.
 */
export function sortDueForTriage(dueReviews = []) {
  return [...(dueReviews || [])].filter(Boolean)
    .map((r) => ({ ...r, examWeight: examWeightOf(r.subject, r.concept, r.exam || "JAMB") }))
    .sort((a, b) =>
      (b.examWeight - a.examWeight) ||
      (Number(Boolean(b.weak)) - Number(Boolean(a.weak))) ||
      ((b.overdueDays || 0) - (a.overdueDays || 0)) ||
      (masteryOf(a) - masteryOf(b)) ||
      String(a.subject || "").localeCompare(String(b.subject || "")) ||
      String(a.concept || "").localeCompare(String(b.concept || "")));
}

function stepFor(kind, source, reason) {
  if (!source?.concept) {
    return { kind, concept: null, subject: source?.subject || null, exam: source?.exam || "JAMB", reason };
  }
  return {
    kind,
    concept: source.concept,
    subject: source.subject || null,
    exam: source.exam || "JAMB",
    mastery: source.mastery ?? masteryOf(source),
    overdueDays: source.overdueDays || 0,
    reason,
  };
}

// Share of the day per block type, by phase. Shares renormalise over the
// blocks that actually exist today; caps (below) stop one block eating a
// long day.
const PHASE_SHARES = {
  foundation: { review: 0.20, weakest: 0.30, new_topic: 0.35, speed: 0.10, flashcards: 0.05 },
  build: { review: 0.25, weakest: 0.30, new_topic: 0.25, speed: 0.15, flashcards: 0.05 },
  exam: { review: 0.30, weakest: 0.35, new_topic: 0.10, speed: 0.20, flashcards: 0.05 },
  taper: { review: 0.40, weakest: 0.25, new_topic: 0, speed: 0.20, flashcards: 0.15 },
  no_date: { review: 0.25, weakest: 0.30, new_topic: 0.25, speed: 0.15, flashcards: 0.05 },
  past: { review: 0.25, weakest: 0.30, new_topic: 0.25, speed: 0.15, flashcards: 0.05 },
};

const BLOCK_CAPS = { weakest: 45, new_topic: 60, speed: 25, flashcards: 15 };
const BLOCK_MIN = 5;

/**
 * Allocate `budget` minutes over ordered candidates [{type, share, cap}].
 * Minutes land on multiples of 5, each block in [5, cap], sum <= budget.
 * Overflow trims from the END (flashcards/speed/new first — review and
 * weakest are protected); leftover fills in priority order up to caps.
 */
function allocateMinutes(candidates, budget) {
  const totalShare = candidates.reduce((s, c) => s + c.share, 0) || 1;
  const blocks = candidates.map((c) => ({
    ...c,
    minutes: Math.min(c.cap, Math.max(BLOCK_MIN,
      Math.round((budget * c.share / totalShare) / 5) * 5)),
  }));
  const sum = () => blocks.reduce((s, b) => s + b.minutes, 0);
  // Trim from the end until it fits; drop a block rather than go below min.
  for (let i = blocks.length - 1; i >= 0 && sum() > budget; i--) {
    while (blocks[i].minutes > BLOCK_MIN && sum() > budget) blocks[i].minutes -= 5;
    if (sum() > budget && blocks.length > 1) blocks.splice(i, 1);
  }
  // Fill leftover in priority order, respecting caps.
  let guard = 0;
  while (sum() + 5 <= budget && guard++ < 200) {
    const next = blocks.find((b) => b.minutes + 5 <= b.cap);
    if (!next) break;
    next.minutes += 5;
  }
  return blocks;
}

function questionEstimate(type, minutes) {
  if (type === "speed") return Math.max(5, Math.round(minutes * 1.5)); // ~40s/question
  if (type === "flashcards") return Math.max(5, minutes * 2); // cards, not questions
  return Math.max(3, Math.round(minutes * 0.8)); // learning pace, with feedback
}

function topMistakeConcept(mistakes) {
  const counts = new Map();
  for (const m of mistakes || []) {
    if (!m?.concept) continue;
    const key = `${m.subject || ""}::${m.concept}`;
    const prev = counts.get(key) || { concept: m.concept, subject: m.subject || null, exam: m.exam || null, count: 0 };
    prev.count += 1;
    counts.set(key, prev);
  }
  return [...counts.values()]
    .sort((a, b) => (b.count - a.count) || String(a.concept).localeCompare(String(b.concept)))[0] || null;
}

// ── the plan ────────────────────────────────────────────────────────────────

/**
 * Build today's plan.
 * @param {{records?: any, dueReviews?: any[], mistakes?: any[],
 *          settings?: object, now?: Date|string}} input
 * Returns { date, daysToExam, phase, settings, budgetMinutes,
 *   plannedMinutes, blocks, triage, headline, ifThenPlan, weakest,
 *   dueShown, deferredReviews }
 * Each block: { id, type, title, detail, minutes, questionCount,
 *   concept, subject, exam, step, placeholder? } where `step` is the
 * DailyMission launch shape { kind, concept, subject, exam, mastery,
 * overdueDays, reason } — kind is review|practice|learn for concept
 * blocks, speed|flashcards for those block types (concept included when
 * known, so existing stepAction still launches a practice set; the
 * coordinator may special-case speed → speed drill).
 */
export function buildTodayPlan({ records = [], dueReviews = [], mistakes = [], settings = {}, now = new Date() } = {}) {
  const clean = normalizeSettings(settings);
  const budget = clean.minutesPerDay;
  const nowDate = now instanceof Date ? now : new Date(now);
  const days = daysToExam(clean.examDate, nowDate);
  const phase = urgencyPhase(days);
  const track = clean.track;
  const list = asList(records).filter((r) => (r.exam || "JAMB") === track);
  const due = sortDueForTriage((dueReviews || []).filter((r) => (r.exam || "JAMB") === track));
  const mistakeList = (mistakes || []).filter(Boolean);

  const weakest = weakestAttempted(list.filter((r) => clean.subjects.includes(resolveSubjectName(r.subject))), nowDate);
  const attempted = list.filter((r) => normalizeEvidence(r).questions > 0);

  // ── triage: is today behind what the countdown demands? ──
  const reasons = [];
  if (due.length * 5 > budget / 2) reasons.push("reviews_overflow");
  if (due.length >= 10) reasons.push("many_due_reviews");
  if ((phase.id === "exam" || phase.id === "taper") && weakest && weakest.mastery < 50) {
    reasons.push("weak_topic_close_to_exam");
  }
  if (days !== null && days >= 0 && days <= 30 && attempted.length < 15) {
    reasons.push("low_coverage_close_to_exam");
  }
  const behind = reasons.length > 0;
  // New topics are the first thing sacrificed when behind near the exam;
  // in taper week they are always off (consolidate, don't start).
  const dropNewTopic = phase.id === "taper" ||
    (behind && (phase.id === "exam" || phase.id === "taper"));

  // ── due reviews kept today (triage caps the count, rest deferred) ──
  const maxShown = behind ? 3 : budget < 30 ? 2 : 6;
  const dueShown = due.slice(0, maxShown);
  const deferredReviews = due.slice(dueShown.length);

  // ── next new topic (prerequisite-unlocked), never duplicating the
  //    weakest/review blocks already in today's plan ──
  let newTopic = null;
  if (!dropNewTopic) {
    const taken = new Set([
      ...(weakest ? [`${weakest.subject}::${weakest.concept}`] : []),
      ...dueShown.map((r) => `${r.subject}::${r.concept}`),
    ]);
    const excludeIds = [];
    for (let attempt = 0; attempt < 3; attempt++) {
      let next = null;
      try {
        next = nextConcept(list, { exam: track, subjects: clean.subjects, now: nowDate, respectDueReviews: false, excludeIds });
      } catch { break; /* curriculum unavailable — other blocks still stand */ }
      if (!next?.concept || next.type === "complete" || next.type === "locked") break;
      if (!taken.has(`${next.subject}::${next.concept}`)) { newTopic = next; break; }
      if (!next.conceptId) break;
      excludeIds.push(next.conceptId);
    }
  }

  const mistakeTop = topMistakeConcept(mistakeList);
  const speedSource = weakest || dueShown[0] ||
    (newTopic ? { concept: newTopic.concept, subject: newTopic.subject, exam: newTopic.exam, mastery: newTopic.mastery ?? 0 } : null);
  const flashSource = mistakeTop || weakest || speedSource;

  // ── candidate blocks, in launch order ──
  const shares = PHASE_SHARES[phase.id] || PHASE_SHARES.build;
  const reviewCap = dueShown.length
    ? Math.min(45, Math.max(10, dueShown.length * 8))
    : 0;
  const candidates = [];
  if (dueShown.length) {
    candidates.push({
      type: "review", share: shares.review,
      cap: behind ? Math.min(reviewCap, Math.max(10, Math.floor(budget * 0.4 / 5) * 5)) : reviewCap,
      title: `Due review — ${dueShown[0].concept}`,
      detail: dueShown.length > 1
        ? `${dueShown.length} concepts due first: ${dueShown.map((r) => r.concept).join(", ")}` +
          (deferredReviews.length ? ` · ${deferredReviews.length} more deferred to tomorrow (triage)` : "")
        : `${dueShown[0].subject || "Review"} · spaced review keeps it stuck` +
          (dueShown[0].overdueDays ? ` · ${dueShown[0].overdueDays}d overdue` : ""),
      source: dueShown[0],
      step: stepFor("review", dueShown[0], dueShown[0].weak ? "overdue_weak" : "due_review"),
    });
  }
  if (weakest) {
    candidates.push({
      type: "weakest", share: shares.weakest, cap: BLOCK_CAPS.weakest,
      title: `Weakest topic — ${weakest.concept}`,
      detail: `${weakest.subject} · ${weakest.mastery}% mastery right now` +
        (mistakeTop && mistakeTop.concept === weakest.concept
          ? ` · ${mistakeTop.count} recent mistake${mistakeTop.count === 1 ? "" : "s"} here`
          : ""),
      source: weakest,
      step: stepFor("practice", weakest, "weakest_attempted"),
    });
  }
  if (newTopic) {
    candidates.push({
      type: "new_topic", share: shares.new_topic, cap: BLOCK_CAPS.new_topic,
      title: `New topic — ${newTopic.concept}`,
      detail: `${newTopic.subject} · next unlocked concept` +
        (newTopic.topic ? ` (${newTopic.topic})` : ""),
      source: { concept: newTopic.concept, subject: newTopic.subject, exam: newTopic.exam, mastery: newTopic.mastery ?? 0 },
      step: stepFor("learn",
        { concept: newTopic.concept, subject: newTopic.subject, exam: newTopic.exam, mastery: newTopic.mastery ?? 0 },
        newTopic.reason || "next_concept"),
    });
  }
  // Speed + flashcards need something real to work on; a brand-new student
  // with no records still gets them off the new-topic block. With nothing
  // at all (everything mastered, no mistakes) speed stands alone.
  candidates.push({
    type: "speed", share: shares.speed, cap: BLOCK_CAPS.speed,
    title: speedSource ? `Speed set — ${speedSource.concept}` : "Speed set — mixed topics",
    detail: track === "WAEC" ? "Timed objective practice at WAEC pace. Speed is trained, not wished for." : "Timed at real UTME pace (~40s per question). Speed is trained, not wished for.",
    source: speedSource,
    step: stepFor("speed", speedSource, "speed_set"),
  });
  candidates.push({
    type: "flashcards", share: shares.flashcards, cap: BLOCK_CAPS.flashcards,
    title: "Flashcards — mistake deck",
    detail: mistakeList.length
      ? `${mistakeList.length} mistake${mistakeList.length === 1 ? "" : "s"} to turn into cards. ` +
        "Flashcards are coming soon — for now this launches a retry practice set."
      : "Flashcards are coming soon — for now this launches a quick practice set.",
    source: flashSource,
    step: stepFor("flashcards", flashSource, "flashcards_placeholder"),
    placeholder: true,
  });

  // A very short day keeps only the highest-priority blocks.
  const kept = budget < 25 ? candidates.slice(0, 3) : candidates;
  const allocated = allocateMinutes(kept, budget);
  const blocks = allocated.map((b, i) => ({
    id: `${b.type}-${i}`,
    type: b.type,
    title: b.title,
    detail: b.detail,
    minutes: b.minutes,
    questionCount: questionEstimate(b.type, b.minutes),
    concept: b.source?.concept || null,
    subject: b.source?.subject || null,
    exam: b.source?.exam || track,
    step: b.step,
    ...(b.placeholder ? { placeholder: true } : {}),
  }));
  const plannedMinutes = blocks.reduce((s, b) => s + b.minutes, 0);

  const countdown = days === null ? "No exam date set"
    : days < 0 ? "Exam date has passed"
    : days === 0 ? "Exam is today"
    : days === 1 ? "1 day to exam"
    : `${days} days to exam`;
  const headline = `${countdown} · ${phase.label} · ${plannedMinutes} of ${budget} min planned` +
    (behind ? " · triage mode: highest-yield work first" : "");

  const today = localDayStart(nowDate);
  const date = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;

  return {
    date,
    daysToExam: days,
    phase,
    settings: clean,
    budgetMinutes: budget,
    plannedMinutes,
    blocks,
    triage: {
      behind,
      reasons,
      deferredCount: deferredReviews.length,
      deferredConcepts: deferredReviews.map((r) => r.concept),
      droppedNewTopic: dropNewTopic,
    },
    headline,
    ifThenPlan: clean.ifThenPlan,
    weakest,
    dueShown,
    deferredReviews,
  };
}
