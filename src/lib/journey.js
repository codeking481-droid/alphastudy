// Guided syllabus journey — pure derivation over the curriculum graph.
//
// One subject, one exam track, topics in authored (syllabus) order.
// Node states: locked (a prerequisite is below the unlock bar),
// available (unlocked, untouched), in_progress (attempted, below
// proficient), proficient, mastered. Evidence is exam-scoped via
// path.js indexRecords(records, exam): JAMB proof never counts for WAEC.
//
// Honesty: progress shows three numbers (started / proficient-or-better
// / mastered) over ALL nodes in the subject+track. Theory/practical
// nodes cap at "proficient" — MCQ evidence alone never masters an essay
// or a lab skill; they complete via lesson + practice/flashcard prep.
// nextStage chains lesson -> practice -> mastery_check (or review).

import {
  getTopicsForSubject, resolveSubjectName, subjectLabelForExam,
} from './curriculum.js';
import { blockersOf, indexRecords, isUnlocked, recordForNode } from './path.js';
import { deriveStatus, effectiveMastery, normalizeEvidence } from './mastery.js';

export const JOURNEY_STATES = ['locked', 'available', 'in_progress', 'proficient', 'mastered'];

function nextStageFor(node, record, status, questions) {
  if (status === 'mastered') return 'review';
  if (status === 'needs_review') return 'lesson';
  if (!record || questions === 0) return 'lesson';
  if (status === 'proficient') {
    // Theory/practical prep caps here: review/flashcards, not a fake
    // MCQ mastery check for an essay/lab skill.
    return node.format && node.format !== 'objective' ? 'review' : 'mastery_check';
  }
  return 'practice';
}

/**
 * Build the journey for one subject+track.
 * @param {any[]} records learning records (any track; filtered here)
 * @param {{exam?: string, subject?: string, now?: Date|string}} opts
 */
export function buildJourney(records = [], { exam = 'JAMB', subject = 'Mathematics', now = new Date() } = {}) {
  const track = exam === 'WAEC' ? 'WAEC' : 'JAMB';
  const resolved = resolveSubjectName(subject);
  const nowDate = now instanceof Date ? now : new Date(now);
  const index = indexRecords(Array.isArray(records) ? records : [], track);
  const topicsRaw = getTopicsForSubject(track, resolved);

  let total = 0; let started = 0; let proficient = 0; let mastered = 0;
  let masterySum = 0;
  let resume = null;

  const topics = topicsRaw.map((topic) => {
    const nodes = topic.concepts.map((raw) => {
      const node = { ...raw, exam: track, subject: resolved, topic: topic.name };
      const record = recordForNode(node, index, track);
      const evidence = record ? normalizeEvidence(record) : null;
      const questions = evidence ? evidence.questions : 0;
      const rawStatus = record ? deriveStatus(record, nowDate) : 'not_started';
      const mastery = record ? effectiveMastery(record, nowDate) : 0;
      const unlocked = isUnlocked(node, index, nowDate, track);
      const isTheoryPractical = node.format && node.format !== 'objective';
      let state;
      if (rawStatus === 'mastered' && !isTheoryPractical) state = 'mastered';
      else if (rawStatus === 'mastered' || rawStatus === 'proficient') state = 'proficient';
      else if (!unlocked && questions === 0) state = 'locked';
      else if (questions > 0 || (record && rawStatus !== 'not_started')) state = 'in_progress';
      else state = 'available';
      const stage = state === 'locked' ? null : nextStageFor(node, record, rawStatus, questions);
      total += 1; masterySum += mastery;
      if (state !== 'locked' && state !== 'available') started += 1;
      if (state === 'proficient' || state === 'mastered') proficient += 1;
      if (state === 'mastered') mastered += 1;
      const out = {
        id: node.id, name: node.name, concept: node.name, subject: resolved,
        topic: topic.name, tier: node.tier, format: node.format || 'objective',
        exams: node.exams || [track], order: node.order, exam: track,
        state, status: rawStatus, mastery, questions,
        blockers: state === 'locked' ? blockersOf(node, index, nowDate, track) : [],
        nextStage: stage,
      };
      // Resume = first available/in-progress node in journey order.
      if (!resume && (state === 'available' || state === 'in_progress')) {
        resume = {
          conceptId: out.id, concept: out.name, subject: resolved,
          topic: topic.name, exam: track, format: out.format,
          nextStage: stage || 'lesson',
        };
      }
      return out;
    });
    const tTotal = nodes.length;
    const tProficient = nodes.filter((n) => n.state === 'proficient' || n.state === 'mastered').length;
    const tStarted = nodes.filter((n) => !['locked', 'available'].includes(n.state)).length;
    return {
      name: topic.name, tier: topic.tier, format: topic.format || 'objective',
      exams: topic.exams || [track], nodes,
      total: tTotal,
      progressPct: tTotal ? Math.round((tProficient / tTotal) * 100) : 0,
      startedPct: tTotal ? Math.round((tStarted / tTotal) * 100) : 0,
    };
  });

  const pct = (n) => (total ? Math.round((n / total) * 100) : 0);
  return {
    exam: track,
    subject: resolved,
    subjectLabel: subjectLabelForExam(track, resolved),
    topics,
    totals: {
      total, started, proficient, mastered,
      pctStarted: pct(started),
      pctProficient: pct(proficient),
      pctMastered: pct(mastered),
      // Headline progress = proficient-or-better (mastery bar is brutal
      // by design; a journey that only moves at mastered feels stuck).
      progressPct: pct(proficient),
      avgMastery: total ? Math.round(masterySum / total) : 0,
    },
    resume,
  };
}

/**
 * Deterministic journey chaining after a portal completes.
 * lesson -> practice (same concept); practice >=70 -> mastery_check
 * (objective) or next resume (theory/practical); practice <70 ->
 * relearn lesson; mastery_check/review -> next resume lesson.
 * Returns a step {kind, concept, subject, exam, journey} or null.
 * `records` should include the just-finished evidence when available;
 * when it does not, score-based chaining still applies.
 */
/** @param {{cfg?: any, result?: any, records?: any[]}} args */
export function journeyNextStep({ cfg, result, records = [] } = {}) {
  const journey = cfg?.journey;
  if (!journey || result?.aborted) return null;
  const exam = journey.exam || cfg.exam || 'JAMB';
  const subject = journey.subject || cfg.subject;
  const concept = cfg.concept;
  const stage = journey.stage;
  const mk = (kind, c = concept, subj = subject, conceptId = journey.conceptId) => ({
    kind, concept: c, subject: subj, exam,
    journey: { exam, subject: subj, conceptId, stage: kind === 'learn' ? 'lesson' : kind },
    reason: 'journey_chain',
  });
  const resumeStep = () => {
    const j = buildJourney(records, { exam, subject });
    // Skip the concept just finished if it is still the resume pick and
    // the student just proved it (>=70): take the next available node.
    const flat = j.topics.flatMap((t) => t.nodes);
    const candidates = flat.filter((n) => ['available', 'in_progress'].includes(n.state)
      && !(n.name === concept && (result?.score ?? 0) >= 70));
    const pick = candidates[0] || (j.resume && j.resume.concept !== concept ? j.resume : null);
    if (!pick) return null;
    const kind = pick.nextStage === 'lesson' ? 'learn'
      : pick.nextStage === 'mastery_check' ? 'mastery_check'
        : pick.nextStage === 'review' ? 'review' : 'practice';
    return mk(kind, pick.concept || pick.name, subject, pick.conceptId || pick.id);
  };
  if (stage === 'lesson') {
    return journey.format && journey.format !== 'objective'
      ? mk('practice') // theory/practical prep practice (objective checks + prep)
      : mk('practice');
  }
  if (stage === 'practice') {
    if ((result?.score ?? 0) >= 70) {
      return journey.format && journey.format !== 'objective'
        ? resumeStep()
        : mk('mastery_check');
    }
    return mk('learn');
  }
  // mastery_check / review finished -> move along the journey.
  return resumeStep();
}
