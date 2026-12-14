// Flashcards — pure logic: card model, FSRS-lite scheduler, deck building,
// persistence. No React, no network; fully testable with node --test.
//
// Honesty rules (same spirit as mastery.js / fun.js):
// - Flashcard grades are SELF-graded recall practice. They schedule future
//   reviews; they never feed mastery, readiness or XP, and the UI must say so.
// - The scheduler below is "FSRS-lite": it borrows FSRS's three ideas
//   (stability S, difficulty D, retrievability R with a power forgetting
//   curve) but with hand-set, documented constants — NOT FSRS's 21 fitted
//   weights and no per-student optimisation. It is a sensible spacing
//   heuristic, not a fitted memory model, and is labelled that way.
//
// Card model:
//   { id, front, back, subject, concept,
//     source: 'mistake' | 'formula' | 'vocab' | 'concept',
//     name?, priority?,                       // deck-ordering hint
//     srs: { stability, difficulty, ease, reps, lapses,
//            state: 'new' | 'learning' | 'review',
//            lastReview: ISO|null, due: ISO|null, intervalDays } }

import { formulaFlashcards } from "./formulas.js";

export const FLASHCARDS_STORAGE_KEY = "alpha_flashcards_v1";
export const DESIRED_RETENTION = 0.9;
export const MAX_INTERVAL_DAYS = 180;
export const DEFAULT_DAILY_CAP = 30;
export const GRADES = ["again", "hard", "good", "easy"];

const DAY_MS = 86400000;
// FSRS power forgetting curve: R(t,S) = (1 + FACTOR * t/S)^DECAY, chosen so
// R(S, S) = 0.9 — i.e. stability is "days until recall probability ~90%".
const FACTOR = 19 / 81;
const DECAY = -0.5;
// Initial stability (days) for a brand-new card, by first grade. These are
// FSRS's published default initial stabilities, rounded — a starting point,
// not fitted to this student.
const INITIAL_STABILITY = { again: 0.4, hard: 1.2, good: 3.1, easy: 15.5 };
const INITIAL_DIFFICULTY = { again: 7.5, hard: 6.5, good: 5.5, easy: 4.0 };
const GRADE_DELTA_D = { again: 0.8, hard: 0.35, good: -0.1, easy: -0.6 };
const GRADE_GROWTH = { hard: 0.55, good: 1.0, easy: 1.7 };
// 'Again' on a new/learning card returns inside the same session.
const LEARNING_STEP_MINUTES = 10;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const toMs = (t) => (t == null ? null : new Date(t).getTime());

export function normalizeGrade(grade) {
  if (typeof grade === "number") return GRADES[clamp(Math.round(grade), 1, 4) - 1];
  const g = String(grade || "").toLowerCase();
  return GRADES.includes(g) ? g : "good";
}

/** Fresh SRS state for a card that has never been graded. Due immediately. */
export function newSrsState(now = new Date()) {
  return {
    stability: 0,
    difficulty: 5,
    ease: 2.5, // SM-2-flavoured mirror of difficulty, kept for display/debug
    reps: 0,
    lapses: 0,
    state: "new",
    lastReview: null,
    due: new Date(now).toISOString(),
    intervalDays: 0,
  };
}

/** @param {any} opts */
export function createCard(opts = {}) {
  const { id, front, back, subject = null, concept = null, source = "concept", name = null, exam = null, now = new Date() } = opts;
  return {
    id: String(id),
    front: String(front ?? ""),
    back: String(back ?? ""),
    subject,
    concept,
    exam,
    source,
    ...(name ? { name } : {}),
    srs: newSrsState(now),
  };
}

/**
 * Retrievability: estimated probability of recalling the card at `now`,
 * R = (1 + FACTOR * elapsedDays / stability)^DECAY. New cards return 0
 * (nothing encoded yet — honest, not a prediction of failure).
 */
export function retrievability(card, now = new Date()) {
  const srs = card?.srs;
  if (!srs || !srs.stability || !srs.lastReview) return 0;
  const elapsedDays = Math.max(0, (toMs(now) - toMs(srs.lastReview)) / DAY_MS);
  return Math.pow(1 + (FACTOR * elapsedDays) / srs.stability, DECAY);
}

/** Interval (days) at which retrievability falls to `retention`. */
export function intervalForRetention(stability, retention = DESIRED_RETENTION) {
  if (!stability || stability <= 0) return 0;
  const r = clamp(retention, 0.7, 0.97);
  return (stability / FACTOR) * (Math.pow(r, 1 / DECAY) - 1);
}

function nextDifficulty(difficulty, grade) {
  // Move by grade, with mean reversion toward 5 so difficulty cannot pin
  // itself at an extreme forever (FSRS does the same toward its anchor).
  const moved = difficulty + GRADE_DELTA_D[grade];
  return clamp(moved + 0.08 * (5 - moved), 1, 10);
}

function nextStability(srs, grade, now) {
  if (srs.state === "new" || !srs.stability) return INITIAL_STABILITY[grade];
  const s = srs.stability;
  if (grade === "again") {
    // Lapse: keep a fraction of prior stability (relearning is faster than
    // first learning), never more than the card had, floor for sanity.
    return clamp(Math.min(s * 0.35, s), 0.3, MAX_INTERVAL_DAYS);
  }
  const r = retrievability({ srs }, now);
  // Simplified FSRS-style growth: easier cards (low D), lower current
  // stability, and reviews done when recall was effortful (low R) all grow
  // stability faster. Constants are hand-set (see header), growth is
  // bounded so one 'Easy' cannot banish a card for a year.
  const growth =
    GRADE_GROWTH[grade] *
    ((11 - srs.difficulty) / 10) *
    Math.pow(s, -0.18) *
    (Math.exp(1.4 * (1 - r)) - 1 + 0.35);
  return clamp(s * (1 + clamp(growth, 0.05, 3)), 0.3, MAX_INTERVAL_DAYS);
}

/**
 * Grade a card and return a NEW card with updated SRS state (input untouched).
 * opts: { now, examDate, desiredRetention, maxIntervalDays }
 * Exam-date aware: when examDate is given the next due date is never
 * scheduled past it (a review after the exam earns nothing) — it is pulled
 * back to the exam date itself. If the exam has already passed, the card
 * is due now.
 */
export function gradeCard(card, grade, opts = {}) {
  const g = normalizeGrade(grade);
  const now = opts.now ? new Date(opts.now) : new Date();
  const srs = card?.srs && typeof card.srs === "object" ? card.srs : newSrsState(now);
  const isNew = srs.state === "new" || !srs.reps;

  const difficulty = isNew
    ? INITIAL_DIFFICULTY[g]
    : nextDifficulty(srs.difficulty ?? 5, g);
  const stability = nextStability(srs, g, now);

  let intervalDays;
  let state;
  if (g === "again") {
    // Same-session relearn step, whatever the card's age.
    intervalDays = LEARNING_STEP_MINUTES / (60 * 24);
    state = "learning";
  } else {
    intervalDays = clamp(
      intervalForRetention(stability, opts.desiredRetention ?? DESIRED_RETENTION),
      1,
      opts.maxIntervalDays ?? MAX_INTERVAL_DAYS
    );
    state = "review";
  }

  let dueMs = now.getTime() + intervalDays * DAY_MS;
  const examMs = toMs(opts.examDate);
  if (examMs != null && !Number.isNaN(examMs)) {
    dueMs = examMs <= now.getTime() ? now.getTime() : Math.min(dueMs, examMs);
    intervalDays = Math.max(0, (dueMs - now.getTime()) / DAY_MS);
  }

  return {
    ...card,
    srs: {
      stability: Math.round(stability * 1000) / 1000,
      difficulty: Math.round(difficulty * 100) / 100,
      // Ease mirrors difficulty on the familiar SM-2 1.3–2.8 scale.
      ease: Math.round(clamp(2.8 - (difficulty - 1) * (1.5 / 9), 1.3, 2.8) * 100) / 100,
      reps: (srs.reps || 0) + 1,
      lapses: (srs.lapses || 0) + (g === "again" && !isNew ? 1 : 0),
      state,
      lastReview: now.toISOString(),
      due: new Date(dueMs).toISOString(),
      intervalDays: Math.round(intervalDays * 1000) / 1000,
    },
  };
}

/** Interval each grade would produce, for button labels. {again: days, …} */
export function previewIntervals(card, opts = {}) {
  const out = {};
  for (const g of GRADES) out[g] = gradeCard(card, g, opts).srs.intervalDays;
  return out;
}

/** Human label for an interval in days: '10m', '1d', '3d', '2.1mo'. */
export function formatInterval(days) {
  if (days == null || Number.isNaN(days)) return "";
  if (days < 1) return `${Math.max(1, Math.round(days * 24 * 60))}m`;
  if (days < 30) return `${Math.round(days)}d`;
  return `${(days / 30).toFixed(1).replace(/\.0$/, "")}mo`;
}

export function isDue(card, now = new Date()) {
  const due = card?.srs?.due;
  if (!due) return true; // never scheduled = available now
  return toMs(due) <= toMs(now);
}

/**
 * Due queue from an existing card list: most overdue / weakest first.
 * Weakness = low retrievability + lapses + high difficulty. New cards
 * (never graded) come after overdue reviews, ordered by priority hint.
 */
export function dueQueue(cards, { now = new Date(), cap = DEFAULT_DAILY_CAP, subject = null, exam = null } = {}) {
  const nowMs = toMs(now);
  const scored = (cards || [])
    .filter((c) => c && (!subject || c.subject === subject) && (!exam || !c.exam || c.exam === exam) && isDue(c, now))
    .map((c) => {
      const isNew = !c.srs?.reps;
      const overdueDays = c.srs?.due ? Math.max(0, (nowMs - toMs(c.srs.due)) / DAY_MS) : 0;
      const weakness = isNew
        ? 0
        : (1 - retrievability(c, now)) * 10 + (c.srs.lapses || 0) * 2 + ((c.srs.difficulty ?? 5) - 5) * 0.5;
      return { card: c, isNew, overdueDays, weakness };
    })
    .sort((a, b) =>
      (Number(a.isNew) - Number(b.isNew)) ||
      (b.overdueDays - a.overdueDays) ||
      (b.weakness - a.weakness) ||
      ((b.card.priority || 0) - (a.card.priority || 0)) ||
      String(a.card.id).localeCompare(String(b.card.id))
    )
    .map((x) => x.card);
  // Interleave NEW cards round-robin by subject so a capped daily deck
  // surfaces every subject (incl. English vocab) instead of one subject's
  // formula sheet crowding out the rest. Due reviews keep strict order.
  const reviews = scored.filter((c) => c.srs?.reps);
  const fresh = scored.filter((c) => !c.srs?.reps);
  // Round-robin by subject WITHIN each priority band: weak-subject boosts
  // still lead, equal-priority cards mix subjects instead of crowding out.
  const bands = new Map();
  for (const c of fresh) {
    const band = c.priority || 0;
    if (!bands.has(band)) bands.set(band, []);
    bands.get(band).push(c);
  }
  const interleaved = [];
  for (const band of [...bands.keys()].sort((a, b) => b - a)) {
    const bySubject = new Map();
    for (const c of bands.get(band)) {
      const k = c.subject || 'General';
      if (!bySubject.has(k)) bySubject.set(k, []);
      bySubject.get(k).push(c);
    }
    let added = true;
    while (added) {
      added = false;
      for (const queue of bySubject.values()) {
        if (queue.length) { interleaved.push(queue.shift()); added = true; }
      }
    }
  }
  const ordered = [...reviews, ...interleaved];
  return cap == null ? ordered : ordered.slice(0, Math.max(0, cap));
}

// ── Deck building ─────────────────────────────────────────────────────────

function hashId(text) {
  // Small deterministic hash (djb2) — stable card ids across sessions so
  // saved SRS state reattaches to the same generated card.
  let h = 5381;
  const s = String(text);
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

const normText = (t) => String(t ?? "").trim().toLowerCase().replace(/\s+/g, " ");

/** One mistake record (learning.js shape, camelCase tolerated) → card. */
export function mistakeToCard(mistake, now = new Date()) {
  const question = mistake?.question_text ?? mistake?.questionText ?? mistake?.question ?? "";
  const correct = mistake?.correct_answer ?? mistake?.correctAnswer ?? mistake?.correct ?? "";
  if (!String(question).trim() || !String(correct).trim()) return null;
  const subject = mistake.subject || null;
  const concept = mistake.concept || null;
  const student = mistake.student_answer ?? mistake.studentAnswer ?? mistake.student ?? "";
  const backLines = [`Correct answer: ${correct}`];
  if (String(student).trim() && normText(student) !== normText(correct)) {
    backLines.push(`You chose: ${student} — see why the correct one wins before you grade yourself.`);
  }
  if (concept) backLines.push(`Concept: ${concept}`);
  return {
    ...createCard({
      id: `mistake:${hashId(`${subject}|${concept}|${normText(question)}`)}`,
      front: String(question).trim(),
      back: backLines.join("\n\n"),
      subject,
      concept,
      exam: mistake.exam || null,
      source: "mistake",
      now,
    }),
    // Repeated mistakes on the same question raise priority in buildDeck.
    priority: 10,
  };
}

/** Weakness per subject from learning records (0 = strong, higher = weaker). */
function subjectWeakness(records) {
  const bySubject = new Map();
  for (const r of records || []) {
    if (!r?.subject) continue;
    const mastery = r.mastery_score ?? r.masteryScore ?? null;
    const weak = r.status === "needs_review" || (mastery != null && mastery < 80);
    const entry = bySubject.get(r.subject) || { weakConcepts: new Set(), weakest: 100 };
    if (weak && r.concept) entry.weakConcepts.add(normText(r.concept));
    if (mastery != null) entry.weakest = Math.min(entry.weakest, mastery);
    bySubject.set(r.subject, entry);
  }
  return bySubject;
}

/**
 * Build today's flashcard queue.
 *
 * Sources, in priority order: due reviews (saved state, most overdue /
 * weakest first) → cards from the student's own mistakes (repeated
 * mistakes first) → formula cards → English vocab/idiom cards, with
 * formula/vocab for weak subjects/concepts boosted ahead of the rest.
 * Deduped by card id; saved SRS state is merged back onto generated
 * cards so progress survives regeneration; capped at `dailyCap`.
 *
 * opts: { mistakes, records, subject, savedCards, now, dailyCap,
 *         includeFormulas = true, examDate }
 * Returns the queue (array of cards). Use deckStats() for counts.
 */
export function buildDeck({
  mistakes = [],
  records = [],
  subject = null,
  exam = null,
  savedCards = [],
  now = new Date(),
  dailyCap = DEFAULT_DAILY_CAP,
  includeFormulas = true,
} = {}) {
  const savedById = new Map();
  for (const c of savedCards || []) if (c?.id) savedById.set(c.id, c);

  const generated = new Map();
  const add = (card, priorityBoost = 0) => {
    if (!card) return;
    if (subject && card.subject !== subject) return;
    const existing = generated.get(card.id);
    if (existing) {
      existing.priority = (existing.priority || 0) + priorityBoost + 5; // repeats matter
      return;
    }
    generated.set(card.id, { ...card, priority: (card.priority || 0) + priorityBoost });
  };

  // 1) Mistake cards — the student's own errors are the highest-value cards.
  for (const m of mistakes || []) add(mistakeToCard(m, now));

  // 2) Formula + vocab cards from the curated sheets.
  if (includeFormulas) {
    const weakness = subjectWeakness(records);
    for (const base of formulaFlashcards(subject)) {
      const card = createCard({ ...base, now });
      let boost = 4; // vocab equal footing: interleaving below mixes subjects
      const w = weakness.get(base.subject);
      if (w) {
        if (w.weakConcepts.has(normText(base.concept))) boost += 6;
        else if (w.weakest < 50) boost += 3;
        else if (w.weakest < 80) boost += 1;
      }
      add(card, boost);
    }
  }

  // 3) Merge saved SRS state; saved cards no longer generated (e.g. an old
  //    mistake that aged out of the mistakes list) stay in the deck.
  const all = new Map();
  for (const card of generated.values()) {
    const saved = savedById.get(card.id);
    all.set(card.id, saved?.srs ? { ...card, srs: saved.srs } : card);
  }
  for (const saved of savedById.values()) {
    if (all.has(saved.id)) continue;
    if (subject && saved.subject !== subject) continue;
    if (saved.front && saved.back) all.set(saved.id, saved);
  }

  return dueQueue([...all.values()], { now, cap: dailyCap, subject, exam });
}

/** Counts for headers/empty states, without building a session. */
export function deckStats(cards, { now = new Date() } = {}) {
  const list = cards || [];
  const due = list.filter((c) => isDue(c, now));
  return {
    total: list.length,
    due: due.length,
    newCards: due.filter((c) => !c.srs?.reps).length,
    reviews: due.filter((c) => c.srs?.reps > 0).length,
    mistakes: due.filter((c) => c.source === "mistake").length,
    nextDue: list
      .map((c) => c.srs?.due)
      .filter((d) => d && toMs(d) > toMs(now))
      .sort()[0] || null,
  };
}

/** Honest session tally from a list of grades (self-graded recall only). */
export function summarizeSession(grades = []) {
  const counts = { again: 0, hard: 0, good: 0, easy: 0 };
  for (const g of grades) counts[normalizeGrade(g)] += 1;
  const total = grades.length;
  const recalled = counts.good + counts.easy;
  return {
    counts,
    total,
    recalled,
    recalledPercent: total ? Math.round((recalled / total) * 100) : 0,
  };
}

// ── Persistence (localStorage, injectable for tests) ─────────────────────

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

/**
 * Load saved card state. Shape on disk:
 *   { version: 1, updatedAt, cards: { [id]: card } }
 * Corrupt/missing data returns an empty state — never throws.
 * Returns { cards: {id: card}, list: card[] }.
 */
export function loadFlashcardState(storage = defaultStorage()) {
  try {
    const raw = storage.getItem(FLASHCARDS_STORAGE_KEY);
    if (!raw) return { cards: {}, list: [] };
    const parsed = JSON.parse(raw);
    const cards = parsed && typeof parsed === "object" && parsed.cards && typeof parsed.cards === "object"
      ? parsed.cards
      : {};
    const clean = {};
    for (const [id, card] of Object.entries(cards)) {
      if (card && typeof card === "object" && card.front && card.back && card.srs) {
        clean[id] = { ...card, id: card.id || id };
      }
    }
    return { cards: clean, list: Object.values(clean) };
  } catch {
    return { cards: {}, list: [] };
  }
}

/** Persist cards (array or id→card map), merging over what is already saved. */
export function saveFlashcardState(cards, storage = defaultStorage()) {
  try {
    const existing = loadFlashcardState(storage).cards;
    const incoming = Array.isArray(cards) ? cards : Object.values(cards || {});
    for (const card of incoming) if (card?.id) existing[card.id] = card;
    storage.setItem(
      FLASHCARDS_STORAGE_KEY,
      JSON.stringify({ version: 1, updatedAt: new Date().toISOString(), cards: existing })
    );
    return { cards: existing, list: Object.values(existing) };
  } catch {
    return { cards: {}, list: [] };
  }
}
