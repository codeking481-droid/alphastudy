// Finishable-game logic — pure, framework-free helpers for the game shell.
//
// Honesty rules baked in here (do not soften them in the UI):
// - A topic gate passes only at GATE_PASS_PCT (70%) or above; below that
//   the student relearns. No rounding a 69.5% up into a pass.
// - Overall progress counts only nodes proven proficient-or-better in
//   buildJourney() (src/lib/journey.js). Started/locked nodes earn 0.
// - WAEC grades use the standard WAEC banding below. They describe a
//   score the student actually got; they never predict an exam grade.
// - "Level 100" on a certificate is Alpha Study's completion tier
//   (overall >= 75% with no subject below 50%), NOT a claim of a 100%
//   score. Certificate copy must never present it as a perfect score.
// - Week estimates are planning ranges, not promises.

// ---------------------------------------------------------------- gates

/** Minimum percentage to pass a topic gate / unlock the next topic. */
export const GATE_PASS_PCT = 70;

const clampPct = (pct) => {
  const n = Number(pct);
  if (!Number.isFinite(n)) return 0;
  return Math.min(100, Math.max(0, n));
};

const roundPct = (pct) => Math.round(clampPct(pct));

/**
 * Score one gate attempt.
 * `pct` is rounded for display, but `passed` is judged on the raw
 * fraction, so 139/200 (69.5%, displays as 70%) does NOT pass.
 * An empty attempt (total 0) never passes.
 */
export function gateResult({ correct = 0, total = 0 } = {}) {
  const t = Math.max(0, Math.floor(Number(total) || 0));
  const c = Math.min(t, Math.max(0, Math.floor(Number(correct) || 0)));
  const rawPct = t > 0 ? (c / t) * 100 : 0;
  const passed = t > 0 && rawPct >= GATE_PASS_PCT;
  return {
    correct: c,
    total: t,
    pct: Math.round(rawPct),
    passed,
    relearnRequired: !passed,
    passPct: GATE_PASS_PCT,
  };
}

// ---------------------------------------------------------------- grades

// Standard WAEC (WASSCE) grade banding, best first. Mirrors GRADE_SCALE
// in src/lib/curriculum.js; duplicated here so the game shell stays a
// pure leaf module with no curriculum import.
const WAEC_GRADE_BANDS = [
  { min: 75, grade: 'A1', remark: 'Excellent' },
  { min: 70, grade: 'B2', remark: 'Very Good' },
  { min: 65, grade: 'B3', remark: 'Good' },
  { min: 60, grade: 'C4', remark: 'Credit' },
  { min: 55, grade: 'C5', remark: 'Credit' },
  { min: 50, grade: 'C6', remark: 'Credit' },
  { min: 45, grade: 'D7', remark: 'Pass' },
  { min: 40, grade: 'E8', remark: 'Pass' },
  { min: 0, grade: 'F9', remark: 'Fail' },
];

/**
 * WAEC grade for a percentage score actually achieved.
 * 75+ A1, 70+ B2, 65+ B3, 60+ C4, 55+ C5, 50+ C6, 45+ D7, 40+ E8,
 * below 40 F9. Judged on the raw value (74.9 is B2, not A1) and
 * clamped to 0–100; non-numeric input is treated as 0 (F9).
 * Returns { grade, remark }.
 */
export function gradeForScore(pct) {
  const value = clampPct(pct);
  const band = WAEC_GRADE_BANDS.find((b) => value >= b.min);
  return { grade: band.grade, remark: band.remark };
}

// ------------------------------------------------------------- progress

/**
 * Honest overall progress across subjects.
 *
 * Accepts an array of buildJourney() outputs (src/lib/journey.js), a
 * { subject: journey } map, or a single journey. Each journey exposes
 * totals { total, proficient, ... } where `proficient` already counts
 * proficient-OR-mastered nodes; if totals are absent we count node
 * states directly. Progress is weighted by node count (a big subject
 * moves the bar more than a small one), never an average of subject
 * percentages, and only proficient-or-better nodes count as complete.
 *
 * Returns { pct0to100, pctExact, completedTopics, totalTopics } where
 * the counts are journey nodes (the game's "topics"). pct0to100 is the
 * rounded integer (back-compat); pctExact is the unrounded value so
 * the first gate pass on a long path displays as e.g. 0.2%, not a
 * demotivating rounded 0%. Empty input is 0%, not 100%.
 */
export function overallProgress(subjectJourneys) {
  const journeys = Array.isArray(subjectJourneys)
    ? subjectJourneys
    : subjectJourneys && typeof subjectJourneys === 'object'
      ? (Array.isArray(subjectJourneys.topics)
        ? [subjectJourneys]
        : Object.values(subjectJourneys))
      : [];

  let completedTopics = 0;
  let totalTopics = 0;
  for (const journey of journeys) {
    if (!journey || typeof journey !== 'object') continue;
    const totals = journey.totals;
    if (totals && Number.isFinite(totals.total)) {
      totalTopics += Math.max(0, totals.total);
      completedTopics += Math.max(0, Number(totals.proficient) || 0);
    } else if (Array.isArray(journey.topics)) {
      for (const topic of journey.topics) {
        for (const node of topic?.nodes || []) {
          totalTopics += 1;
          if (node?.state === 'proficient' || node?.state === 'mastered') {
            completedTopics += 1;
          }
        }
      }
    }
  }
  completedTopics = Math.min(completedTopics, totalTopics);
  const pctExact = totalTopics > 0 ? (completedTopics / totalTopics) * 100 : 0;
  return {
    pct0to100: Math.round(pctExact),
    pctExact,
    completedTopics,
    totalTopics,
  };
}

/**
 * Display form of a progress percentage: one decimal while the value
 * is small-but-nonzero (<10% and >0, e.g. "0.4"), whole number
 * otherwise ("0", "37", "100"). Never rounds a real first win to 0.
 */
export function formatProgressPct(pct) {
  const value = clampPct(pct);
  return value > 0 && value < 9.95 ? value.toFixed(1) : String(Math.round(value));
}

// ---------------------------------------------------------- path length

// Planning assumption, recalibrated 2026-12-14 (QA: 45–90 min/node gave
// an unrealistic 72–143 weeks for WAEC): journey nodes are SUBTOPICS
// ("Sentence construction basics"), not whole topics. A brand-new
// concept's full loop (lesson + practice + gate, some relearn) is
// 15–30 minutes, but many nodes are basics/review duplicates a student
// clears gate-only in ~5 minutes, so the blended average across a
// whole path is ~10–15 minutes per node. With the real node counts
// (WAEC 8 subjects = 570 nodes, JAMB 4 subjects = 302) that gives
// WAEC ~16–24 weeks and JAMB ~9–13 weeks at 6 h/week — a planning
// range, still not a promise: hard nodes exceed it, basics undercut it.
export const TOPIC_HOURS_MIN = 10 / 60;
export const TOPIC_HOURS_MAX = 0.25;
const DEFAULT_HOURS_PER_WEEK = 6;

/**
 * Estimated weeks to finish `totalTopics` topics at `hoursPerWeek`.
 * Returns { minWeeks, maxWeeks } (whole weeks, rounded up), plus
 * min/max/weeks/label aliases for display code. Zero topics is
 * 0 weeks; a missing/invalid hours value falls back to 6 h/week
 * rather than dividing by zero or promising instant results.
 * This is a planning estimate, not a completion guarantee.
 */
export function pathWeeks(totalTopics, hoursPerWeek) {
  const topics = Math.max(0, Math.floor(Number(totalTopics) || 0));
  if (topics === 0) {
    return { minWeeks: 0, maxWeeks: 0, min: 0, max: 0, weeks: 0, label: '0 weeks' };
  }
  const hours = Number(hoursPerWeek);
  const perWeek = Number.isFinite(hours) && hours > 0 ? hours : DEFAULT_HOURS_PER_WEEK;
  const minWeeks = Math.max(1, Math.ceil((topics * TOPIC_HOURS_MIN) / perWeek));
  const maxWeeks = Math.max(minWeeks, Math.ceil((topics * TOPIC_HOURS_MAX) / perWeek));
  return {
    minWeeks,
    maxWeeks,
    min: minWeeks,
    max: maxWeeks,
    weeks: minWeeks,
    label: minWeeks === maxWeeks ? `${minWeeks} weeks` : `${minWeeks}–${maxWeeks} weeks`,
  };
}


// ------------------------------------------------------- current node

/** Key under which a passed gate is stored in profile.gatesPassed. */
export const gateKey = (exam, subject, concept) => `${exam || 'WAEC'}::${subject}::${concept}`;

/**
 * Unified subtopic state — ONE rule for SubtopicList's "Now" badge and
 * Continue home's next node, so they can never disagree. Sequential
 * within a topic: "now" only when every earlier node is completed
 * (proficient/mastered or gate passed). Journey state alone disagrees
 * after a gate pass: the next node is still journey-"locked" on its
 * prerequisite while a later node is journey-"available", which made
 * Continue skip past the actual "Now" subtopic (QA 2026-12-14).
 */
export function nodeState(node, journey, gatesPassed = {}, prevComplete = true) {
  if (['proficient', 'mastered'].includes(node.state)
    || gatesPassed[gateKey(journey.exam, journey.subject, node.name)]) return 'completed';
  if (node.state === 'in_progress') return 'in_progress';
  return prevComplete ? 'now' : 'locked';
}

/** Rows for one topic with unified states, in authored order. */
export function topicNodeRows(journey, topic, gatesPassed = {}) {
  let prevComplete = true;
  return (topic?.nodes || []).map((node) => {
    const state = nodeState(node, journey, gatesPassed, prevComplete);
    if (state !== 'completed') prevComplete = false;
    const pct = state === 'completed' ? 100 : Math.max(0, Math.min(99, Math.round(node.mastery || 0)));
    return { node, state, pct };
  });
}

/**
 * The student's actual next subtopic: first in_progress/now node in
 * path order (subjects as listed, then topics, then nodes), using the
 * same nodeState rule SubtopicList renders. Null when all complete.
 */
export function findCurrentNode(journeys, gatesPassed = {}) {
  for (const journey of journeys || []) {
    for (const topic of journey?.topics || []) {
      const row = topicNodeRows(journey, topic, gatesPassed)
        .find((r) => r.state === 'in_progress' || r.state === 'now');
      if (row) return { journey, topic, node: row.node, state: row.state };
    }
  }
  return null;
}

// ------------------------------------------------------- gate picking

/** Gate questions longer than this are passage-length (see below). */
export const GATE_MAX_QUESTION_CHARS = 280;

/**
 * Short questions first, long (passage-length) ones last, preserving
 * order within each group. Gates prefer short questions: a long
 * comprehension passage pushes options below the fold and tests
 * reading stamina, not the subtopic. Long questions still fill a
 * genuine shortfall — this reorders, never drops.
 */
export function orderShortFirst(questions, maxChars = GATE_MAX_QUESTION_CHARS) {
  const chars = (q) => String(q?.question_text || q?.question || '').length;
  const list = Array.isArray(questions) ? questions : [];
  return [
    ...list.filter((q) => chars(q) <= maxChars),
    ...list.filter((q) => chars(q) > maxChars),
  ];
}

// ----------------------------------------------------------- diagnostic

/**
 * Diagnostic level band for a percentage:
 * <30 Beginner, 30–49 Developing, 50–69 Intermediate,
 * 70–84 Advanced, 85+ Elite. Judged on the raw value; `pct` in the
 * result is the clamped, rounded value for display.
 * Returns { label, pct }.
 */
export function diagnosticLevel(pct) {
  const value = clampPct(pct);
  const label = value >= 85 ? 'Elite'
    : value >= 70 ? 'Advanced'
      : value >= 50 ? 'Intermediate'
        : value >= 30 ? 'Developing'
          : 'Beginner';
  return { label, pct: Math.round(value) };
}

const gapLabelFor = (pct) => (pct < 30 ? 'Critical gap'
  : pct < 50 ? 'Big gap'
    : pct < 70 ? 'Needs work'
      : pct < 85 ? 'Nearly there'
        : 'Strong');

/**
 * Subjects to focus on, weakest first.
 * Accepts { subject: pct }, { subject: { pct } },
 * { subject: { correct, total } }, or an array of { subject, pct }.
 * Entries with no usable score are skipped.
 * Returns [{ subject, pct, gapLabel }] sorted by pct ascending
 * (ties broken alphabetically so the order is stable).
 */
export function focusAreas(diagnosticBySubject) {
  const entries = Array.isArray(diagnosticBySubject)
    ? diagnosticBySubject.map((r) => [r?.subject, r])
    : diagnosticBySubject && typeof diagnosticBySubject === 'object'
      ? Object.entries(diagnosticBySubject)
      : [];
  const pctOf = (v) => {
    if (v && typeof v === 'object') {
      if (Number.isFinite(Number(v.pct)) && v.pct !== null && v.pct !== undefined) return v.pct;
      const total = Number(v.total);
      if (Number.isFinite(total) && total > 0) return ((Number(v.correct) || 0) / total) * 100;
      return null;
    }
    return v === null || v === '' || v === undefined ? null : v;
  };
  return entries
    .map(([subject, v]) => [subject, pctOf(v)])
    .filter(([subject, pct]) => typeof subject === 'string' && subject.trim()
      && pct !== null && Number.isFinite(Number(pct)))
    .map(([subject, pct]) => {
      const value = roundPct(pct);
      return { subject, pct: value, gapLabel: gapLabelFor(value) };
    })
    .sort((a, b) => a.pct - b.pct || a.subject.localeCompare(b.subject));
}

// ----------------------------------------------------------- certificate

/** Level 100 tier thresholds (see certificateData). */
export const LEVEL100_OVERALL_MIN = 75;
export const LEVEL100_SUBJECT_MIN = 50;

const toDateISO = (date) => {
  if (typeof date === 'string' && /^\d{4}-\d{2}-\d{2}/.test(date)) {
    return date.slice(0, 10);
  }
  const d = date instanceof Date ? date
    : date === undefined || date === null ? new Date()
      : new Date(date);
  const valid = Number.isNaN(d.getTime()) ? new Date() : d;
  const pad = (n) => String(n).padStart(2, '0');
  // Local calendar date (not UTC) so the certificate shows the day the
  // student actually finished, in their timezone.
  return `${valid.getFullYear()}-${pad(valid.getMonth() + 1)}-${pad(valid.getDate())}`;
};

/**
 * Data for the completion certificate.
 *
 * Input: { name, exam: 'WAEC'|'JAMB', date, results: [{ subject, pct }] }
 * (also accepts subjects: [{ subject, pct }] as an alias for results).
 *
 * rows: [{ subject, pct, grade, remark }] — pct clamped/rounded, grade
 * from that rounded pct so the printed number and grade always agree.
 * overallPct: mean of the row percentages, rounded.
 * level100: true only when there is at least one result, overallPct
 * >= 75 AND every subject >= 50 (no weak subject hidden by a strong
 * average). It is a completion tier, not a 100% score claim.
 * subjects/grades/date/level are display aliases of rows/dateISO/
 * overallPct.
 */
/** @param {{name?:string,exam?:string,date?:any,results?:any[],subjects?:any[]}} [input] */
export function certificateData({ name, exam, date, results, subjects } = {}) {
  const source = Array.isArray(results) ? results
    : Array.isArray(subjects) ? subjects : [];
  const rows = source
    .filter((r) => r && typeof r.subject === 'string' && r.subject.trim())
    .map((r) => {
      const pct = roundPct(r.pct);
      const { grade, remark } = gradeForScore(pct);
      return { subject: r.subject, pct, grade, remark };
    });
  const overallPct = rows.length
    ? Math.round(rows.reduce((sum, r) => sum + r.pct, 0) / rows.length)
    : 0;
  const level100 = rows.length > 0
    && overallPct >= LEVEL100_OVERALL_MIN
    && rows.every((r) => r.pct >= LEVEL100_SUBJECT_MIN);
  const examLabel = exam === 'WAEC' || exam === 'JAMB' ? exam : null;
  const dateISO = toDateISO(date);
  return {
    title: examLabel ? `Alpha Study ${examLabel} Certificate` : 'Alpha Study Certificate',
    name: typeof name === 'string' && name.trim() ? name.trim() : 'Student',
    exam: examLabel,
    dateISO,
    date: dateISO,
    rows,
    subjects: rows.map((r) => r.subject),
    grades: rows.map((r) => r.grade),
    overallPct,
    level: overallPct,
    level100,
  };
}

// ------------------------------------------------------------- constants

/**
 * Self-described starting levels for onboarding. `id`/`value` is what
 * gets stored in profile.level. The diagnostic still measures the
 * real level afterwards — this only sets expectations and pacing copy.
 */
export const ONBOARDING_LEVELS = [
  {
    id: 'zero', value: 'zero', label: "Just starting — I'm at 0",
    desc: "School skipped foundations, or it's been a while. We start from zero, no shame.",
    description: "School skipped foundations, or it's been a while. We start from zero, no shame.",
  },
  {
    id: 'some', value: 'some', label: 'I know some basics',
    desc: 'I remember a little, but there are big gaps.',
    description: 'I remember a little, but there are big gaps.',
  },
  {
    id: 'mid', value: 'mid', label: "I'm in the middle",
    desc: 'I can pass sometimes — I want to be consistently strong.',
    description: 'I can pass sometimes — I want to be consistently strong.',
  },
  {
    id: 'strong', value: 'strong', label: "I'm already strong",
    desc: "I'm chasing top grades / a very high score.",
    description: "I'm chasing top grades / a very high score.",
  },
];

/** Weekly study-time choices for onboarding. `hours` is stored. */
export const HOURS_OPTIONS = [
  { id: 3, value: 3, hours: 3, label: '2–4 hours', description: 'Light but steady — about 25 minutes a day.' },
  { id: 6, value: 6, hours: 6, label: '5–8 hours', description: 'A solid daily habit — about 45 minutes a day.' },
  { id: 10, value: 10, hours: 10, label: '9–12 hours', description: 'Serious pace — roughly 1.5 hours a day.' },
  { id: 15, value: 15, hours: 15, label: '13+ hours', description: 'Exam sprint — about 2 hours a day.' },
];

/**
 * The 9 WAEC subject choices, as canonical curriculum names (the
 * current 6 WAEC_SUBJECTS in src/lib/curriculum.js plus Government,
 * Geography and Agricultural Science). Canonical names can be passed
 * straight to buildJourney(); show WAEC_SUBJECT_LABELS[subject] (or
 * curriculum.js subjectLabelForExam) in the UI, and store the
 * canonical name in profile.subjects.
 */
export const WAEC_SUBJECT_CHOICES = [
  'Use of English',
  'Mathematics',
  'Physics',
  'Chemistry',
  'Biology',
  'Economics',
  'Government',
  'Geography',
  'Agricultural Science',
];

/** WAEC display labels for canonical subject names. */
export const WAEC_SUBJECT_LABELS = {
  'Use of English': 'English Language',
  Mathematics: 'General Mathematics',
};

/**
 * Common JAMB subject combinations (Use of English is compulsory in
 * every combination). These are the usual patterns only — exact
 * requirements vary by institution and course, so students must check
 * the current JAMB brochure / institution requirements.
 */
export const JAMB_COMBOS = [
  {
    id: 'science',
    label: 'Science (Engineering route)',
    subjects: ['Use of English', 'Mathematics', 'Physics', 'Chemistry'],
    note: 'Engineering and physical sciences.',
  },
  {
    id: 'bio-science',
    label: 'Science (Medicine / Biology route)',
    subjects: ['Use of English', 'Biology', 'Chemistry', 'Physics'],
    note: 'Medicine, Nursing, Pharmacy and most health courses.',
  },
  {
    id: 'commercial',
    label: 'Commercial',
    subjects: ['Use of English', 'Mathematics', 'Economics', 'Commerce'],
    note: 'Accounting, Business Administration and commercial courses.',
  },
  {
    id: 'arts',
    label: 'Arts / Law',
    subjects: ['Use of English', 'Literature in English', 'Government', 'Economics'],
    note: 'Law and arts courses; some schools require a different fourth subject.',
  },
];

// -------------------------------------------------------- profile storage

export const GAME_PROFILE_KEY = 'alpha-game-profile-v1';

/**
 * Game profile shape:
 * {
 *   onboarded: boolean,
 *   level: string|null,                 // ONBOARDING_LEVELS id
 *   exam: 'WAEC'|'JAMB'|null,
 *   hoursPerWeek: number|null,
 *   subjects: string[],                 // canonical subject names
 *   diagnostic: { pct, bySubject, at }|null,
 *   pathChosen: boolean,
 *   finalResult: object|null,           // certificateData() input/output
 * }
 */
export const DEFAULT_GAME_PROFILE = Object.freeze({
  onboarded: false,
  level: null,
  exam: null,
  hoursPerWeek: null,
  subjects: [],
  diagnostic: null,
  pathChosen: false,
  finalResult: null,
});

/** Coerce unknown/partial data into a valid profile; never throws. */
export function normalizeGameProfile(raw) {
  const p = raw && typeof raw === 'object' ? raw : {};
  const hours = Number(p.hoursPerWeek);
  const diagnostic = p.diagnostic && typeof p.diagnostic === 'object'
    ? {
      pct: roundPct(p.diagnostic.pct),
      bySubject: p.diagnostic.bySubject && typeof p.diagnostic.bySubject === 'object'
        ? p.diagnostic.bySubject
        : {},
      at: typeof p.diagnostic.at === 'string' ? p.diagnostic.at : null,
    }
    : null;
  return {
    onboarded: p.onboarded === true,
    level: typeof p.level === 'string' && p.level ? p.level : null,
    exam: p.exam === 'WAEC' || p.exam === 'JAMB' ? p.exam : null,
    hoursPerWeek: Number.isFinite(hours) && hours > 0 ? hours : null,
    subjects: Array.isArray(p.subjects)
      ? [...new Set(p.subjects.filter((s) => typeof s === 'string' && s.trim()))]
      : [],
    diagnostic,
    pathChosen: p.pathChosen === true,
    finalResult: p.finalResult && typeof p.finalResult === 'object' ? p.finalResult : null,
  };
}

const storage = () => {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null; // accessing localStorage itself can throw in some contexts
  }
};

/**
 * Load the saved profile. Always returns a valid profile object
 * (fresh default with onboarded:false when nothing is saved or the
 * stored data is corrupt). Never throws.
 */
export function loadGameProfile() {
  try {
    const raw = storage()?.getItem(GAME_PROFILE_KEY);
    if (!raw) return normalizeGameProfile(null);
    return normalizeGameProfile(JSON.parse(raw));
  } catch {
    return normalizeGameProfile(null);
  }
}

/**
 * Save a profile and return the normalized result. Partial updates
 * merge over the currently saved profile, so saveGameProfile({
 * onboarded: true }) keeps the other fields. Persistence is
 * best-effort: if localStorage is unavailable or full, the merged
 * profile is still returned so the UI can keep it in memory.
 */
export function saveGameProfile(profile) {
  const normalized = normalizeGameProfile({ ...loadGameProfile(), ...(profile || {}) });
  try {
    storage()?.setItem(GAME_PROFILE_KEY, JSON.stringify(normalized));
  } catch {
    // best-effort only; see docstring
  }
  return normalized;
}

/** Remove the saved profile; returns a fresh default profile. */
export function clearGameProfile() {
  try {
    storage()?.removeItem(GAME_PROFILE_KEY);
  } catch {
    // best-effort only
  }
  return normalizeGameProfile(null);
}
