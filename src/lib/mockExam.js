// ============================================================================
// FULL CBT MOCK EXAM (Phase 4) — 180 questions, 120 minutes, /400
// ============================================================================
// Real UTME geometry (curriculum.js UTME_GEOMETRY): Use of English 60 +
// three subjects x 40 = 180 questions, 120 minutes, each subject /100,
// total /400. Strict exam mode: no hints, no tutor, no reasoning
// checkpoints, auto-submit when the countdown ends.
//
// HONEST BANK HANDLING (the important part): assembly asks the existing
// questions.js pipeline for each subject paper at full size and reports
// exactly what came back. If any subject is short, the result is a
// PARTIAL mock — labelled as such everywhere, with per-subject missing
// counts — never a fake full mock, never silently repeated questions
// (cross-subject dedup by normalized text, seen questions excluded).
// Partial mocks are scored on what was sat and do NOT count as full-mock
// evidence in readiness (readiness.js) or the mock trend.
//
// Duration is allocated by per-subject pace targets (speedDrill.js):
// English 60x30s + 3x(40x45s) = 7200s for a full mock; a partial mock
// gets the same per-question budget for the questions it actually has.
// ============================================================================

import {
  UTME_GEOMETRY,
  questionsForSubject,
  resolveSubjectName,
  isEnglishSubject,
} from './curriculum.js';
import { utmeSubjectScore } from './assessment.js';
import { performAutopsy } from './examAutopsy.js';
import { mockTrendFromHistory } from './readiness.js';
import {
  paceTargetForSubject,
  conceptBucketFor,
  groupTimedEvidence,
  recordTimedEvidence,
} from './speedDrill.js';

export const DEFAULT_MOCK_SUBJECTS = ['Use of English', 'Mathematics', 'Chemistry', 'Physics'];
export const MOCK_HISTORY_KEY = 'alpha_mock_history_v1';
export const MOCK_HISTORY_LIMIT = 50;

/**
 * Normalise a subject selection into a mock plan. A full UTME mock is
 * English + 3 other subjects; anything else is still runnable but is
 * labelled custom/partial by assessShortfall, never as a full mock.
 */
export function buildMockPlan(subjects) {
  const requested = (subjects && subjects.length ? subjects : DEFAULT_MOCK_SUBJECTS)
    .map((s) => resolveSubjectName(s))
    .filter(Boolean);
  const unique = [...new Set(requested)];
  // English first, as in the real sitting.
  unique.sort((a, b) => Number(isEnglishSubject(b)) - Number(isEnglishSubject(a)));
  const papers = unique.map((subject) => ({
    subject,
    required: questionsForSubject(subject, 'JAMB'),
    paceTargetSeconds: paceTargetForSubject(subject),
  }));
  const isFullGeometry =
    papers.length === UTME_GEOMETRY.totalSubjects &&
    papers.some((p) => isEnglishSubject(p.subject)) &&
    papers.reduce((sum, p) => sum + p.required, 0) === UTME_GEOMETRY.totalQuestions;
  return {
    papers,
    subjects: papers.map((p) => p.subject),
    totalRequired: papers.reduce((sum, p) => sum + p.required, 0),
    isFullGeometry,
    fullDurationSeconds: papers.reduce((sum, p) => sum + p.required * p.paceTargetSeconds, 0),
  };
}

function normalizeText(text) {
  return String(text || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

/**
 * Compare what the pipeline delivered against the plan. This is the
 * shortfall truth the pre-flight screen shows before the student starts.
 */
export function assessShortfall(plan, deliveredBySubject = {}) {
  const papers = plan.papers.map((paper) => {
    const delivered = Math.min(
      paper.required,
      Math.max(0, deliveredBySubject[paper.subject]?.length ?? deliveredBySubject[paper.subject] ?? 0)
    );
    return { ...paper, delivered, missing: paper.required - delivered };
  });
  const totalDelivered = papers.reduce((sum, p) => sum + p.delivered, 0);
  const totalMissing = papers.reduce((sum, p) => sum + p.missing, 0);
  const complete = plan.isFullGeometry && totalMissing === 0;
  const runnable = totalDelivered > 0;
  return {
    papers,
    totalRequired: plan.totalRequired,
    totalDelivered,
    totalMissing,
    complete,
    partial: runnable && !complete,
    runnable,
    isFullGeometry: plan.isFullGeometry,
    // Time budget for the questions actually being sat, at subject pace.
    durationSeconds: papers.reduce((sum, p) => sum + p.delivered * p.paceTargetSeconds, 0),
    label: complete
      ? 'Full CBT mock — 180 questions, 120 minutes'
      : runnable
        ? `Partial mock — ${totalDelivered} of ${plan.totalRequired} questions available. Not a full UTME simulation.`
        : 'No questions available — the question bank cannot supply a mock yet.',
  };
}

/**
 * Assemble a mock through the existing question pipeline.
 * `fetchFn` is questions.js fetchQuestions (injected for tests); it is
 * called once per subject at full paper size with seen questions excluded.
 * Subjects are fetched sequentially so progress can be reported and a
 * slow AI top-up tier does not fire four generations at once. A subject
 * that throws is recorded as 0 delivered with its error — the other
 * subjects still assemble, and the shortfall report says what happened.
 * Duplicate question texts across subjects are dropped, never repeated.
 * @param {any} args
 */
export async function assembleMock({ subjects, fetchFn, seenQuestions = [], onProgress } = {}) {
  const plan = buildMockPlan(subjects);
  const questionsBySubject = {};
  const sourcesBySubject = {};
  const errorsBySubject = {};
  const seenTexts = new Set((seenQuestions || []).map((s) =>
    normalizeText(typeof s === 'object' ? s.question_text || s.question || s.text : s)
  ).filter(Boolean));

  for (const paper of plan.papers) {
    onProgress?.({ subject: paper.subject, required: paper.required, phase: 'fetching' });
    let delivered = [];
    try {
      const result = await fetchFn({
        subject: paper.subject,
        exam: 'JAMB',
        count: paper.required,
        difficulty: 'exam',
        exclude: [...seenTexts],
      });
      const list = Array.isArray(result) ? result : result?.questions || [];
      sourcesBySubject[paper.subject] = result?.meta?.sources || null;
      for (const q of list) {
        const key = normalizeText(q.question_text);
        if (!key || seenTexts.has(key)) continue; // never repeat silently
        seenTexts.add(key);
        delivered.push({ ...q, subject: resolveSubjectName(q.subject) || paper.subject });
        if (delivered.length >= paper.required) break;
      }
    } catch (e) {
      errorsBySubject[paper.subject] = e?.message || 'Question pipeline failed for this subject';
      delivered = [];
    }
    questionsBySubject[paper.subject] = delivered;
    onProgress?.({
      subject: paper.subject,
      required: paper.required,
      delivered: delivered.length,
      phase: 'done',
    });
  }

  const shortfall = assessShortfall(plan, questionsBySubject);
  return { plan, questionsBySubject, sourcesBySubject, errorsBySubject, shortfall };
}

// ============================================================================
// EXAM STATE — pure, serializable, testable (grid / flags / navigation)
// ============================================================================

/** Flatten assembled papers into one question list with subject positions. */
export function flattenMockQuestions(plan, questionsBySubject) {
  const flat = [];
  for (const paper of plan.papers) {
    const list = questionsBySubject[paper.subject] || [];
    list.forEach((q, indexInSubject) => {
      flat.push({
        ...q,
        subject: paper.subject,
        indexInSubject,
        globalIndex: flat.length,
      });
    });
  }
  return flat;
}

export function createMockState(questions) {
  return {
    totalQuestions: questions.length,
    currentIndex: 0,
    answers: {}, // globalIndex -> option index
    flags: {}, // globalIndex -> true (flagged for review)
    visited: questions.length ? { 0: true } : {},
  };
}

export function answerMockQuestion(state, index, option) {
  if (index < 0 || index >= state.totalQuestions) return state;
  return {
    ...state,
    answers: { ...state.answers, [index]: option },
    visited: { ...state.visited, [index]: true },
  };
}

export function toggleMockFlag(state, index) {
  if (index < 0 || index >= state.totalQuestions) return state;
  const flags = { ...state.flags };
  if (flags[index]) delete flags[index];
  else flags[index] = true;
  return { ...state, flags };
}

export function goToMockQuestion(state, index) {
  if (index < 0 || index >= state.totalQuestions) return state;
  return { ...state, currentIndex: index, visited: { ...state.visited, [index]: true } };
}

/** First question index of a subject, or -1 when the subject has none. */
export function subjectStartIndex(questions, subject) {
  return questions.findIndex((q) => q.subject === resolveSubjectName(subject));
}

export function switchMockSubject(state, questions, subject) {
  const start = subjectStartIndex(questions, subject);
  return start === -1 ? state : goToMockQuestion(state, start);
}

export function mockProgress(state, questions) {
  const answered = Object.keys(state.answers).length;
  const flagged = Object.keys(state.flags).length;
  const bySubject = {};
  for (const q of questions) {
    bySubject[q.subject] ||= { subject: q.subject, total: 0, answered: 0, flagged: 0, unanswered: 0 };
    const entry = bySubject[q.subject];
    entry.total += 1;
    if (state.answers[q.globalIndex] !== undefined) entry.answered += 1;
    else entry.unanswered += 1;
    if (state.flags[q.globalIndex]) entry.flagged += 1;
  }
  return {
    answered,
    flagged,
    unanswered: state.totalQuestions - answered,
    total: state.totalQuestions,
    bySubject: Object.values(bySubject),
  };
}

/** Grid cells for one subject: the navigation grid's whole truth. */
export function mockGridCells(state, questions, subject) {
  return questions
    .filter((q) => q.subject === resolveSubjectName(subject))
    .map((q) => ({
      globalIndex: q.globalIndex,
      numberInSubject: q.indexInSubject + 1,
      answered: state.answers[q.globalIndex] !== undefined,
      flagged: Boolean(state.flags[q.globalIndex]),
      visited: Boolean(state.visited[q.globalIndex]),
      current: state.currentIndex === q.globalIndex,
    }));
}

/** Seconds left from a start timestamp — wall-clock, drift-proof. */
export function mockTimeLeftSeconds(startedAtMs, durationSeconds, nowMs = Date.now()) {
  return Math.max(0, Math.ceil(durationSeconds - (nowMs - startedAtMs) / 1000));
}

export function formatClock(totalSeconds) {
  const s = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = h > 0 ? String(m).padStart(2, '0') : String(m);
  return `${h > 0 ? `${h}:` : ''}${mm}:${String(sec).padStart(2, '0')}`;
}

// ============================================================================
// SCORING — /100 per subject, /400 total, concept breakdown, autopsy
// ============================================================================

/**
 * Score a finished mock. `complete` (full 180 sat) is the only case where
 * total400 is a UTME-comparable score; partial totals are returned as
 * partialTotal out of partialMax and total400 is null — the UI must never
 * present a partial sum as a /400 score.
 * @param {any} args
 */
export function scoreMock({ plan, questions, answers = {}, perQuestionTimes = [], shortfall, durationUsedSeconds = 0 } = {}) {
  const subjects = plan.papers.map((paper) => {
    const subjectQuestions = questions.filter((q) => q.subject === paper.subject);
    let correct = 0;
    let answered = 0;
    const mistakes = [];
    const conceptMap = new Map();
    let seconds = 0;
    let timedCount = 0;

    for (const q of subjectQuestions) {
      const student = answers[q.globalIndex] ?? null;
      const isAnswered = student !== null && student !== undefined;
      const isCorrect = isAnswered && student === q.correct_index;
      if (isAnswered) answered += 1;
      if (isCorrect) correct += 1;
      else {
        mistakes.push({
          question: q,
          student,
          correct: q.correct_index,
          unanswered: !isAnswered,
          subject: paper.subject,
        });
      }
      const bucket = conceptBucketFor(q, paper.subject, 'JAMB');
      const key = bucket.concept;
      if (!conceptMap.has(key)) {
        conceptMap.set(key, {
          concept: bucket.concept,
          subject: paper.subject,
          untagged: bucket.untagged,
          total: 0,
          correct: 0,
          unanswered: 0,
        });
      }
      const entry = conceptMap.get(key);
      entry.total += 1;
      if (isCorrect) entry.correct += 1;
      if (!isAnswered) entry.unanswered += 1;

      const t = Number(perQuestionTimes[q.globalIndex]) || 0;
      if (t > 0) { seconds += t; timedCount += 1; }
    }

    const total = subjectQuestions.length;
    const result = {
      total,
      correct,
      unanswered: total - answered,
      score: total ? Math.round((correct / total) * 100) : 0,
      mistakes,
      perQuestionTimes: subjectQuestions.map((q) => Number(perQuestionTimes[q.globalIndex]) || 0),
      totalTime: seconds,
    };
    // Mistake autopsy reuses the existing engine (patterns, time analysis,
    // next action). Its readiness now delegates to readiness.js — one
    // definition (see examAutopsy.js).
    const autopsy = total
      ? performAutopsy(
          {
            concept: paper.subject,
            subject: paper.subject,
            exam: 'JAMB',
            question_count: total,
            duration_minutes: (total * paper.paceTargetSeconds) / 60,
          },
          result,
          null,
          [],
          null
        )
      : null;

    return {
      subject: paper.subject,
      required: paper.required,
      total,
      correct,
      answered,
      unanswered: total - answered,
      score100: total ? utmeSubjectScore(correct, total) : null,
      percent: result.score,
      paceTargetSeconds: paper.paceTargetSeconds,
      avgSecondsPerQuestion: timedCount ? Math.round((seconds / timedCount) * 10) / 10 : null,
      concepts: [...conceptMap.values()]
        .map((c) => ({ ...c, percent: c.total ? Math.round((c.correct / c.total) * 100) : 0 }))
        .sort((a, b) => a.percent - b.percent || b.total - a.total),
      mistakes,
      autopsy,
    };
  });

  const satSubjects = subjects.filter((s) => s.total > 0);
  const complete = Boolean(shortfall?.complete);
  const totalCorrect = subjects.reduce((sum, s) => sum + s.correct, 0);
  const totalQuestions = subjects.reduce((sum, s) => sum + s.total, 0);
  const partialTotal = Math.round(satSubjects.reduce((sum, s) => sum + (s.score100 || 0), 0) * 10) / 10;
  const allConcepts = subjects.flatMap((s) => s.concepts);
  const weakestConcepts = allConcepts
    .filter((c) => !c.untagged && c.total >= 2)
    .sort((a, b) => a.percent - b.percent || b.total - a.total)
    .slice(0, 8);
  const untaggedQuestions = allConcepts.filter((c) => c.untagged).reduce((sum, c) => sum + c.total, 0);

  return {
    complete,
    partial: !complete,
    subjects,
    totalQuestions,
    totalRequired: plan.totalRequired,
    correct: totalCorrect,
    unanswered: subjects.reduce((sum, s) => sum + s.unanswered, 0),
    percent: totalQuestions ? Math.round((totalCorrect / totalQuestions) * 100) : 0,
    // Only a complete 180-question sitting earns a /400 number.
    total400: complete ? partialTotal : null,
    partialTotal,
    partialMax: satSubjects.length * UTME_GEOMETRY.maxScorePerSubject,
    subjectsSat: satSubjects.length,
    weakestConcepts,
    untaggedQuestions,
    durationUsedSeconds: Math.round(durationUsedSeconds),
    mistakes: subjects.flatMap((s) => s.mistakes),
  };
}

/**
 * Feed a scored mock into mastery/spaced review: grouped per
 * (subject, concept), timed-labelled, through recordAttempt. Mistakes
 * land in the mistake store with real inferred patterns and every
 * concept touched gets a next_review — that is the autopsy feeding
 * spaced review, not a separate mock-only silo.
 * @param {any} args
 */
export async function recordMockEvidence({ questions, answers = {}, perQuestionTimes = [], recordAttemptFn, db = null, storage, now } = {}) {
  const items = questions.map((q) => ({
    question: q,
    subject: q.subject,
    student: answers[q.globalIndex] ?? null,
    seconds: Number(perQuestionTimes[q.globalIndex]) || 0,
  }));
  const groups = groupTimedEvidence(items, { exam: 'JAMB' });
  return recordTimedEvidence(groups, {
    recordAttemptFn,
    db,
    storage,
    portalType: 'mock_exam',
    now,
  });
}

// ============================================================================
// MOCK HISTORY + TREND (local storage; PortalSession keeps a server copy
// of the full result via Home when the API is configured)
// ============================================================================

function defaultStorage() {
  try {
    if (typeof localStorage !== 'undefined') return localStorage;
  } catch { /* fall through */ }
  const memory = new Map();
  return {
    getItem: (k) => (memory.has(k) ? memory.get(k) : null),
    setItem: (k, v) => memory.set(k, String(v)),
    removeItem: (k) => memory.delete(k),
  };
}

export function loadMockHistory(storage = defaultStorage()) {
  try {
    const parsed = JSON.parse(storage.getItem(MOCK_HISTORY_KEY) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Build the stored history entry from a scoreMock result.
 * @param {any} score
 * @param {any} args
 */
export function mockHistoryEntry(score, { date = new Date(), id } = {}) {
  return {
    id: id || `mock-${new Date(date).getTime()}`,
    date: new Date(date).toISOString(),
    complete: score.complete,
    partial: score.partial,
    total400: score.total400,
    partialTotal: score.partialTotal,
    partialMax: score.partialMax,
    totalQuestions: score.totalQuestions,
    totalRequired: score.totalRequired,
    correct: score.correct,
    percent: score.percent,
    durationUsedSeconds: score.durationUsedSeconds,
    subjects: score.subjects.map((s) => ({
      subject: s.subject,
      score100: s.score100,
      correct: s.correct,
      total: s.total,
      required: s.required,
    })),
  };
}

export function appendMockHistory(entry, storage = defaultStorage()) {
  const history = [...loadMockHistory(storage), entry].slice(-MOCK_HISTORY_LIMIT);
  try {
    storage.setItem(MOCK_HISTORY_KEY, JSON.stringify(history));
  } catch { /* history is best-effort; the result itself was already shown */ }
  return history;
}

/**
 * Trend over FULL mocks only — partials are listed in history but never
 * averaged into a /400 trend they cannot honestly join. The maths lives
 * in readiness.js (one readiness definition); this is the same function.
 */
export const mockTrend = mockTrendFromHistory;
