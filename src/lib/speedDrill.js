// ============================================================================
// SPEED DRILLS + PACE TARGETS (Phase 4)
// ============================================================================
// UTME geometry (curriculum.js UTME_GEOMETRY): 180 questions in 120 minutes
// = 7200s, a 40s/question average. But the average is a trap if trained
// uniformly: Use of English is mostly recognition (grammar, vocabulary,
// oral forms — you know it or you don't) plus comprehension, while
// Mathematics/Physics/Chemistry questions need working. So the pace budget
// is deliberately uneven and still sums to exactly the real sitting:
//
//   Use of English  60 questions x 30s = 1800s
//   Mathematics     40 questions x 45s = 1800s
//   Physics         40 questions x 45s = 1800s
//   Chemistry       40 questions x 45s = 1800s
//   Total          180 questions       = 7200s = 120 minutes
//
// English trained at 30s/question banks 10 minutes that the calculation
// subjects spend at 45s/question. A student who needs 40s on every English
// question and 45s on every calculation question does NOT finish the real
// paper — the drill targets exist to make that visible before exam day.
// Subjects outside the focus four default to the flat 40s average.
// Comprehension-passage questions legitimately run over 30s; the target is
// the subject average, which grammar/vocabulary items must pull back down.
// ============================================================================

import { resolveSubjectName, getConceptsForSubject } from './curriculum.js';
import { inferPattern } from './report.js';

export const PACE_TARGETS_SECONDS = {
  'Use of English': 30,
  Mathematics: 45,
  Physics: 45,
  Chemistry: 45,
};
export const DEFAULT_PACE_SECONDS = 40; // 7200s / 180 questions

/** Seconds-per-question training target for a subject (alias-aware). */
export function paceTargetForSubject(subject) {
  return PACE_TARGETS_SECONDS[resolveSubjectName(subject)] ?? DEFAULT_PACE_SECONDS;
}

/**
 * A timed drill plan: N questions at the subject's pace target.
 * @param {any} args
 */
export function drillPlan({ subject, count = 20 } = {}) {
  const questions = Math.max(1, Math.round(count) || 20);
  const paceTarget = paceTargetForSubject(subject);
  return {
    subject: resolveSubjectName(subject) || subject || null,
    count: questions,
    paceTargetSeconds: paceTarget,
    durationSeconds: questions * paceTarget,
  };
}

/**
 * Live pace feedback. `answeredCount` is questions answered so far (the
 * student may skip around; pace cares about answers banked, not position).
 * deltaSeconds > 0 means time banked ahead of schedule.
 * @param {any} args
 */
export function paceStatus({ elapsedSeconds = 0, answeredCount = 0, totalQuestions = 0, paceTargetSeconds = DEFAULT_PACE_SECONDS } = {}) {
  const pace = paceTargetSeconds > 0 ? paceTargetSeconds : DEFAULT_PACE_SECONDS;
  const elapsed = Math.max(0, elapsedSeconds);
  const answered = Math.max(0, answeredCount);
  const expectedAnswered = elapsed / pace;
  const deltaQuestions = answered - expectedAnswered;
  const deltaSeconds = deltaQuestions * pace;
  // Within half a question of schedule counts as on pace — tighter than
  // that is noise, looser hides a real drift until it is too late.
  const status = deltaQuestions > 0.5 ? 'ahead' : deltaQuestions < -0.5 ? 'behind' : 'on_pace';
  const remaining = Math.max(0, totalQuestions - answered);
  const projectedFinishSeconds = elapsed + remaining * pace;
  const budgetSeconds = totalQuestions * pace;
  return {
    status,
    expectedAnswered: Math.round(expectedAnswered * 10) / 10,
    deltaQuestions: Math.round(deltaQuestions * 10) / 10,
    deltaSeconds: Math.round(deltaSeconds),
    remainingQuestions: remaining,
    projectedFinishSeconds: Math.round(projectedFinishSeconds),
    budgetSeconds,
    projectedOverrunSeconds: Math.max(0, Math.round(projectedFinishSeconds - budgetSeconds)),
    // Pace the student must hold from here to finish inside the budget.
    requiredPaceSeconds: remaining > 0
      ? Math.round(((budgetSeconds - elapsed) / remaining) * 10) / 10
      : null,
  };
}

function median(values) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

// Generic fast-method techniques, matched by concept/subject keywords.
// These are labelled as techniques in the UI — never presented as a worked
// solution to the specific question. A question's own `shortcut` field
// (when the bank provides one) always wins.
const SHORTCUT_TECHNIQUES = [
  { match: /quadratic|polynomial|equation|algebra/i, tip: 'Plug the options back in — testing 4 candidate roots is often faster than factorising under time pressure.' },
  { match: /trigonometry|angle|circle geometry/i, tip: 'Sketch and mark known angles first; look for the special angles (30/45/60) before reaching for formulas.' },
  { match: /probability|statistics|frequency|central tendency|dispersion/i, tip: 'Estimate the magnitude first and eliminate options that are the wrong size or sign before computing exactly.' },
  { match: /indices|logarithm|surd|number bases|fractions/i, tip: 'Convert everything to the same base/form first — most options die by inspection once the forms match.' },
  { match: /motion|mechanics|velocity|acceleration/i, tip: 'Write the givens with units, pick the equation containing only one unknown, and sanity-check the unit of your answer.' },
  { match: /electric|circuit|magnet/i, tip: 'Redraw the circuit simplified (series/parallel) before any formula — most time is lost on the diagram, not the maths.' },
  { match: /wave|optics|light/i, tip: 'Check units and powers of ten first; wave options usually differ by a factor of 10 or a swapped wavelength/frequency.' },
  { match: /organic|hydrocarbon|functional/i, tip: 'Count carbons and look at the functional group — eliminate options with the wrong skeleton before naming anything.' },
  { match: /mole|stoichiometr|gas law|concentration|titration/i, tip: 'Balance the equation, convert to moles, use the ratio — in that order, every time. Skipping step one is the classic trap.' },
  { match: /grammar|concord|tense|preposition|phrasal/i, tip: 'Read the sentence with each option inserted and listen for the broken one; eliminate by agreement (subject/verb, pronoun) first.' },
  { match: /comprehension|passage|summary/i, tip: 'Read the questions before the passage, then hunt for the exact lines — do not re-read the whole passage per question.' },
  { match: /vocabulary|synonym|antonym|lexis/i, tip: 'Substitute each option into the sentence; the trap option is usually a near-synonym that breaks the context.' },
  { match: /oral|stress|rhyme|consonant|vowel/i, tip: 'Say the options aloud (silently mouth them) — oral English is heard, not seen; spelling is the trap.' },
];
const SUBJECT_TECHNIQUES = {
  Mathematics: 'Eliminate by sign, size and last digit before full working — three options usually die in seconds.',
  Physics: 'Check the unit and order of magnitude of every option before calculating; physics traps are usually unit traps.',
  Chemistry: 'Balance first, moles second, ratio third — and eliminate options that break conservation of atoms.',
  'Use of English': 'Substitute and listen: insert each option, eliminate the ones that break agreement or context, then choose.',
};

/**
 * Shortcut hook for one question: the bank's own shortcut if present,
 * otherwise a generic technique for its concept/subject, labelled as such.
 */
export function shortcutFor(question, subject) {
  if (question?.shortcut) return { text: String(question.shortcut), source: 'question' };
  if (question?.fast_method) return { text: String(question.fast_method), source: 'question' };
  const haystack = `${question?.concept || ''} ${question?.topic || ''}`;
  const technique = SHORTCUT_TECHNIQUES.find((t) => t.match.test(haystack));
  if (technique) return { text: technique.tip, source: 'technique' };
  const fallback = SUBJECT_TECHNIQUES[resolveSubjectName(subject || question?.subject)];
  return fallback ? { text: fallback, source: 'technique' } : null;
}

/**
 * Score a finished drill: accuracy AND pace, per question and overall.
 * answers/perQuestionTimes are index-aligned with questions.
 */
export function scoreDrill(questions, answers, perQuestionTimes = [], paceTargetSeconds = DEFAULT_PACE_SECONDS) {
  const pace = paceTargetSeconds > 0 ? paceTargetSeconds : DEFAULT_PACE_SECONDS;
  const perQuestion = (questions || []).map((q, i) => {
    const student = answers?.[i] ?? null;
    const answered = student !== null && student !== undefined;
    const correct = answered && student === q.correct_index;
    const seconds = Math.max(0, Number(perQuestionTimes?.[i]) || 0);
    return {
      index: i,
      question: q,
      student,
      answered,
      correct,
      seconds: Math.round(seconds * 10) / 10,
      withinTarget: seconds > 0 && seconds <= pace,
      // Rushed error: answered in under 40% of the budget and wrong —
      // speed bought with accuracy, the exact failure drills must expose.
      rushedError: answered && !correct && seconds > 0 && seconds < pace * 0.4,
      slowCorrect: correct && seconds > pace,
      shortcut: shortcutFor(q),
      explanation: q.explanation || '',
    };
  });
  const total = perQuestion.length;
  const correct = perQuestion.filter((p) => p.correct).length;
  const answeredCount = perQuestion.filter((p) => p.answered).length;
  const times = perQuestion.map((p) => p.seconds).filter((s) => s > 0);
  const totalSeconds = times.reduce((a, b) => a + b, 0);
  const avgSeconds = times.length ? totalSeconds / times.length : 0;
  const withinTargetCount = perQuestion.filter((p) => p.withinTarget).length;
  const accuracy = total ? correct / total : 0;

  let verdict;
  if (!total) verdict = 'no_questions';
  else if (accuracy >= 0.9 && avgSeconds <= pace) verdict = 'exam_ready_pace';
  else if (accuracy >= 0.9) verdict = 'accurate_too_slow';
  else if (avgSeconds <= pace && accuracy < 0.7) verdict = 'fast_but_inaccurate';
  else if (avgSeconds > pace * 1.5) verdict = 'well_behind_pace';
  else verdict = 'building';

  return {
    total,
    correct,
    answered: answeredCount,
    unanswered: total - answeredCount,
    score: total ? Math.round(accuracy * 100) : 0,
    accuracy: Math.round(accuracy * 1000) / 1000,
    paceTargetSeconds: pace,
    avgSecondsPerQuestion: Math.round(avgSeconds * 10) / 10,
    medianSecondsPerQuestion: Math.round(median(times) * 10) / 10,
    totalSeconds: Math.round(totalSeconds),
    budgetSeconds: total * pace,
    withinTargetCount,
    withinTargetPercent: total ? Math.round((withinTargetCount / total) * 100) : 0,
    rushedErrors: perQuestion.filter((p) => p.rushedError).length,
    slowCorrect: perQuestion.filter((p) => p.slowCorrect).length,
    fastestSeconds: times.length ? Math.min(...times) : 0,
    slowestSeconds: times.length ? Math.max(...times) : 0,
    verdict,
    perQuestion,
    mistakes: perQuestion
      .filter((p) => !p.correct)
      .map((p) => ({
        question: p.question,
        student: p.student,
        correct: p.question.correct_index,
        unanswered: !p.answered,
        pattern: inferPattern({ question: p.question, student: p.student, correct: p.question.correct_index }),
      })),
  };
}

// ============================================================================
// TIMED EVIDENCE GROUPING (shared by speed drills and the full mock)
// ============================================================================
// recordAttempt() records ONE concept per call. A drill/mock spans many
// concepts, so questions are grouped by (subject, concept) and each group
// is recorded separately — never as one fake mega-concept. Questions whose
// concept tag is missing or not a curriculum concept for the subject fall
// into a subject-level bucket (concept = subject name, the same convention
// ALOC sync uses): that is subject-level evidence, explicitly NOT concept
// mastery, and the breakdown says so (`untagged: true`). Untouched
// curriculum concepts still count as 0 in readiness either way.

export function conceptBucketFor(question, subject, exam = 'JAMB', fallbackConcept = null) {
  const canonicalSubject = resolveSubjectName(subject || question?.subject) || subject || 'General';
  const tagged = question?.concept || question?.topic || null;
  if (tagged) {
    const known = getConceptsForSubject(exam, canonicalSubject).some((c) => c.name === tagged);
    if (known) return { subject: canonicalSubject, concept: tagged, untagged: false };
    // A caller-supplied concept (e.g. a concept drill) is a real curriculum
    // concept even when the pipeline returned untagged questions for it.
    if (fallbackConcept && tagged === fallbackConcept) {
      return { subject: canonicalSubject, concept: tagged, untagged: false };
    }
  }
  if (fallbackConcept) {
    const known = getConceptsForSubject(exam, canonicalSubject).some((c) => c.name === fallbackConcept);
    if (known) return { subject: canonicalSubject, concept: fallbackConcept, untagged: false };
  }
  return { subject: canonicalSubject, concept: canonicalSubject, untagged: true };
}

/**
 * Group scored questions into recordAttempt-ready evidence groups.
 * items: [{ question, subject, student, seconds }] index-aligned outcomes.
 * @param {any} items
 * @param {any} args
 */
export function groupTimedEvidence(items, { exam = 'JAMB', fallbackConcept = null } = {}) {
  const groups = new Map();
  for (const item of items || []) {
    const bucket = conceptBucketFor(item.question, item.subject, exam, fallbackConcept);
    const key = `${bucket.subject}::${bucket.concept}`;
    if (!groups.has(key)) {
      groups.set(key, { ...bucket, exam, items: [], total: 0, correct: 0, unanswered: 0, mistakes: [], questions: [] });
    }
    const group = groups.get(key);
    const answered = item.student !== null && item.student !== undefined;
    const isCorrect = answered && item.student === item.question.correct_index;
    group.items.push(item);
    group.total += 1;
    if (isCorrect) group.correct += 1;
    if (!answered) group.unanswered += 1;
    group.questions.push({
      ...item.question,
      isCorrect,
      student: item.student ?? null,
    });
    if (!isCorrect) {
      group.mistakes.push({
        question: item.question,
        student: item.student ?? null,
        correct: item.question.correct_index,
        unanswered: !answered,
        pattern: inferPattern({ question: item.question, student: item.student, correct: item.question.correct_index }),
      });
    }
  }
  return [...groups.values()].map((g) => ({
    ...g,
    score: g.total ? Math.round((g.correct / g.total) * 100) : 0,
  }));
}

/**
 * Feed grouped timed evidence through the existing mastery/spaced path
 * (learning.js recordAttempt), one concept at a time, sequentially —
 * recordAttempt is read-modify-write on the cache, so parallel calls
 * would race and lose evidence. `recordAttemptFn` is injected so this
 * stays testable and the component owns the db/storage wiring.
 * Evidence is labelled timed (result.timed + duration) so mastery.js can
 * enforce its timed bar; portalType distinguishes drill vs mock.
 * @param {any} groups
 * @param {any} args
 */
export async function recordTimedEvidence(groups, { recordAttemptFn, db = null, storage, portalType, now } = {}) {
  const outcomes = [];
  for (const group of groups || []) {
    if (!group.total) continue;
    const pace = paceTargetForSubject(group.subject);
    const cfg = {
      exam: group.exam || 'JAMB',
      subject: group.subject,
      concept: group.concept,
      // Allocated time for this group's questions at subject pace — this
      // is what marks the evidence as timed in recordAttempt.
      duration_minutes: (group.total * pace) / 60,
      duration_seconds: group.total * pace,
      question_count: group.total,
      assessmentMode: portalType,
    };
    const result = {
      total: group.total,
      correct: group.correct,
      unanswered: group.unanswered,
      score: group.score,
      mistakes: group.mistakes,
      questions: group.questions,
      question_ids: group.questions.map((q) => q.id).filter(Boolean),
      timed: true,
      evidence_label: 'timed',
      portal_type: portalType,
    };
    const outcome = await recordAttemptFn(cfg, result, { db, storage, portalType, now });
    outcomes.push({ group, outcome });
  }
  const last = outcomes[outcomes.length - 1]?.outcome || null;
  return {
    outcomes,
    records: last?.records || [],
    dueReviews: last?.dueReviews || [],
    groupsRecorded: outcomes.length,
    questionsRecorded: outcomes.reduce((sum, o) => sum + o.group.total, 0),
  };
}
