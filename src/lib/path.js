// ============================================================================
// PATH ENGINE — prerequisite-gated, weakest-first next-concept selection
// ============================================================================
// Phase 2: turns the curriculum graph (src/lib/curriculum.js) into an
// ordered learning path for a student who may be starting at 0%:
//   1. Overdue/weak spaced reviews gate new content (existing Phase 1 rule).
//   2. Otherwise the next concept is the WEAKEST unlocked, unmastered node:
//      every prerequisite must already be at/above the unlock bar, so the
//      student is never sent into material whose foundations are missing
//      (cross-subject edges included — e.g. Physics vectors wait for
//      Mathematics trigonometry).
//   3. Untouched concepts have mastery 0 and therefore sort weakest; ties
//      break foundation-tier first, then higher exam weight, then shallower
//      graph depth, then curriculum order. Fully deterministic.
//
// Mastery comes from the Phase 1 evidence model (mastery.js): records are
// keyed by subject + concept name (conceptId honoured when present).
// ============================================================================

import {
  FOCUS_SUBJECTS,
  subjectsForExam,
  getAllConcepts,
  getConceptById,
  resolveSubjectName,
} from './curriculum.js';
import { deriveStatus, effectiveMastery } from './mastery.js';
import { getDueReviewsFromRecords } from './spaced.js';

// A prerequisite counts as "in place" at proficient-level evidence or an
// effective mastery at/above this bar. Below it, dependents stay locked
// and the prerequisite itself is the weakest-first candidate.
export const UNLOCK_MASTERY_BAR = 65;

function recordKey(subject, concept, exam) {
  return `${exam || 'JAMB'}::${resolveSubjectName(subject)}::${concept}`;
}

/**
 * Index learning records EXAM-SCOPED: keys are exam::subject::name and
 * exam::conceptId, so a JAMB record can never unlock/count for WAEC (or
 * vice versa) — evidence is track-scoped, matching learning.js storage.
 * Pass `exam` to keep only that track's records.
 */
export function indexRecords(records = [], exam = null) {
  const byId = new Map();
  const byName = new Map();
  for (const r of records || []) {
    if (!r) continue;
    const rExam = r.exam || 'JAMB';
    if (exam && rExam !== exam) continue;
    const id = r.conceptId || r.concept_id;
    if (id) byId.set(`${rExam}::${id}`, r);
    if (r.subject && r.concept) byName.set(recordKey(r.subject, r.concept, rExam), r);
  }
  return { byId, byName, exam };
}

export function recordForNode(node, index, exam = null) {
  const nodeExam = exam || node.exam || index.exam || 'JAMB';
  return index.byId.get(`${nodeExam}::${node.id}`)
    || index.byName.get(recordKey(node.subject, node.name, nodeExam)) || null;
}

/** Effective mastery 0..100 for a node; untouched = 0 (never assumed). */
export function masteryOfNode(node, index, now = new Date()) {
  const record = recordForNode(node, index);
  return record ? effectiveMastery(record, now) : 0;
}

export function statusOfNode(node, index, now = new Date()) {
  const record = recordForNode(node, index);
  return record ? deriveStatus(record, now) : 'not_started';
}

/** True when a node is mastered (Phase 1 bar, incl. staleness decay). */
export function isNodeMastered(node, index, now = new Date()) {
  return statusOfNode(node, index, now) === 'mastered';
}

/** True when every prerequisite is at/above the unlock bar. */
export function isUnlocked(node, index, now = new Date(), exam = null) {
  return node.prerequisites.every((id) => {
    const pre = getConceptById(id, exam || node.exam || index.exam || 'JAMB');
    if (!pre) return false; // dangling edge locks rather than waves through
    return statusOfNode(pre, index, now) === 'mastered'
      || statusOfNode(pre, index, now) === 'proficient'
      || masteryOfNode(pre, index, now) >= UNLOCK_MASTERY_BAR;
  });
}

/** Prerequisites still below the unlock bar (the actual blockers). */
export function blockersOf(node, index, now = new Date(), exam = null) {
  return node.prerequisites
    .map((id) => getConceptById(id, exam || node.exam || index.exam || 'JAMB'))
    .filter((pre) => pre
      && statusOfNode(pre, index, now) !== 'mastered'
      && statusOfNode(pre, index, now) !== 'proficient'
      && masteryOfNode(pre, index, now) < UNLOCK_MASTERY_BAR)
    .map((pre) => ({
      id: pre.id, name: pre.name, subject: pre.subject, topic: pre.topic,
      tier: pre.tier, mastery: masteryOfNode(pre, index, now),
      status: statusOfNode(pre, index, now),
    }));
}

/** Longest prerequisite chain length ending at each node (roots = 0). */
export function nodeDepths(exam = 'JAMB') {
  const depths = new Map();
  const depthOf = (node, seen) => {
    if (depths.has(node.id)) return depths.get(node.id);
    if (seen.has(node.id)) return 0; // cycle guard; validateCurriculum reports it
    seen.add(node.id);
    const d = node.prerequisites.length
      ? 1 + Math.max(...node.prerequisites.map((id) => {
        const pre = getConceptById(id, exam);
        return pre ? depthOf(pre, seen) : 0;
      }))
      : 0;
    seen.delete(node.id);
    depths.set(node.id, d);
    return d;
  };
  for (const node of getAllConcepts(exam)) depthOf(node, new Set());
  return depths;
}

/**
 * Topological order of the curriculum graph (prerequisites always before
 * dependents, cross-subject included). Deterministic: among ready nodes,
 * foundation tier first, then curriculum order.
 */
export function topologicalOrder(exam = 'JAMB', subjects = null) {
  const wanted = subjects?.length
    ? new Set(subjects.map(resolveSubjectName))
    : null;
  const nodes = getAllConcepts(exam).filter((n) => !wanted || wanted.has(n.subject));
  const inSet = new Set(nodes.map((n) => n.id));
  const remaining = new Map(nodes.map((n) => [n.id, n]));
  const emitted = new Set();
  const out = [];
  const rank = (n) => (n.tier === 'foundation' ? 0 : 1) * 100000 + n.order;
  while (remaining.size) {
    const ready = [...remaining.values()]
      .filter((n) => n.prerequisites.every((id) => !inSet.has(id) || emitted.has(id)))
      .sort((a, b) => rank(a) - rank(b));
    if (!ready.length) break; // cycle: validateCurriculum() surfaces it
    const next = ready[0];
    out.push(next);
    emitted.add(next.id);
    remaining.delete(next.id);
  }
  return out;
}

function candidateSort(a, b, depths) {
  return (a.mastery - b.mastery)
    || ((a.tier === 'foundation' ? 0 : 1) - (b.tier === 'foundation' ? 0 : 1))
    || (b.examWeight - a.examWeight)
    || ((depths.get(a.id) ?? 0) - (depths.get(b.id) ?? 0))
    || (a.order - b.order);
}

function decorate(node, index, now, depths) {
  return {
    ...node,
    mastery: masteryOfNode(node, index, now),
    status: statusOfNode(node, index, now),
    unlocked: isUnlocked(node, index, now),
    depth: depths.get(node.id) ?? 0,
  };
}

/**
 * The student's next step.
 * Options: { exam='JAMB', subjects=FOCUS_SUBJECTS, now, excludeIds=[] }
 * Returns one of:
 *   { type:'review', reason:'overdue_weak'|'due_review', subject, concept, ... }
 *   { type:'learn', reason:'weakest_unlocked', concept node fields..., blockers:[] }
 *   { type:'complete', reason:'all_mastered' }  (within the chosen subjects)
 *   { type:'locked', reason:'prerequisites_blocking', blockers:[...] }
 *     — only if every unmastered node is locked, which cannot happen while
 *       foundation roots exist; kept as an honest fallback.
 */
export function nextConcept(records = [], options = {}) {
  const exam = options.exam || 'JAMB';
  const subjects = (options.subjects?.length ? options.subjects : (exam === 'WAEC' ? subjectsForExam('WAEC') : FOCUS_SUBJECTS))
    .map(resolveSubjectName);
  const now = options.now ? new Date(options.now) : new Date();
  const exclude = new Set(options.excludeIds || []);
  const index = indexRecords(records, exam);
  const depths = nodeDepths(exam);

  // 1. Due reviews gate new content (weak/overdue first, Phase 1 rule).
  if (options.respectDueReviews !== false) {
    const due = getDueReviewsFromRecords(records, now)
      .filter((r) => (r.exam || 'JAMB') === exam && subjects.includes(resolveSubjectName(r.subject)));
    const target = due.find((r) => r.weak && r.overdueDays > 0) || due.find((r) => r.weak) || due[0];
    if (target) {
      return {
        type: 'review',
        reason: target.weak && target.overdueDays > 0 ? 'overdue_weak' : 'due_review',
        exam: target.exam || exam,
        subject: resolveSubjectName(target.subject),
        concept: target.concept,
        conceptId: target.conceptId || target.concept_id || null,
        overdueDays: target.overdueDays,
        mastery: target.mastery_score ?? target.masteryScore ?? 0,
        status: target.status,
      };
    }
  }

  // 2. Weakest unlocked, unmastered node across the chosen subjects.
  //    Cross-subject prerequisites outside `subjects` still gate: their
  //    mastery is read from records even if that subject is not selected.
  const nodes = getAllConcepts(exam)
    .filter((n) => subjects.includes(n.subject) && !exclude.has(n.id))
    .map((n) => decorate(n, index, now, depths));
  const unmastered = nodes.filter((n) => n.status !== 'mastered');
  if (!unmastered.length) {
    return { type: 'complete', reason: 'all_mastered', exam, subjects };
  }
  const unlocked = unmastered.filter((n) => n.unlocked)
    .sort((a, b) => candidateSort(a, b, depths));
  if (unlocked.length) {
    const pick = unlocked[0];
    return {
      type: 'learn',
      reason: pick.mastery === 0 ? 'weakest_unlocked_untouched' : 'weakest_unlocked',
      exam,
      subject: pick.subject,
      concept: pick.name,
      conceptId: pick.id,
      topic: pick.topic,
      tier: pick.tier,
      mastery: pick.mastery,
      status: pick.status,
      examWeight: pick.examWeight,
      prerequisites: pick.prerequisiteNames,
      blockers: [],
      node: pick,
    };
  }
  // Every chosen-subject node is locked by prerequisites in OTHER subjects
  // (e.g. Physics-only student who still needs Mathematics foundations).
  // The next step is then the weakest unlocked blocking ancestor itself —
  // never a dead end.
  const ancestorIds = new Set();
  const stack = unmastered.flatMap((n) => n.prerequisites);
  while (stack.length) {
    const id = stack.pop();
    if (ancestorIds.has(id)) continue;
    ancestorIds.add(id);
    const pre = getConceptById(id);
    if (pre) stack.push(...pre.prerequisites);
  }
  const ancestorCandidates = [...ancestorIds]
    .map((id) => getConceptById(id, exam))
    .filter(Boolean)
    .map((n) => decorate({ ...n, exam }, index, now, depths))
    .filter((n) => n.status !== 'mastered' && n.unlocked && !exclude.has(n.id))
    .sort((a, b) => candidateSort(a, b, depths));
  if (ancestorCandidates.length) {
    const pick = ancestorCandidates[0];
    return {
      type: 'learn',
      reason: 'prerequisite_foundation',
      exam,
      subject: pick.subject,
      concept: pick.name,
      conceptId: pick.id,
      topic: pick.topic,
      tier: pick.tier,
      mastery: pick.mastery,
      status: pick.status,
      examWeight: pick.examWeight,
      prerequisites: pick.prerequisiteNames,
      blockers: [],
      forSubjects: subjects,
      node: pick,
    };
  }
  // Truly stuck (should not happen while foundation roots exist): be honest.
  const shallowest = [...unmastered].sort((a, b) => candidateSort(a, b, depths))[0];
  return {
    type: 'locked',
    reason: 'prerequisites_blocking',
    exam,
    subject: shallowest.subject,
    concept: shallowest.name,
    conceptId: shallowest.id,
    blockers: blockersOf(shallowest, index, now, exam),
  };
}

/**
 * Ordered upcoming path: unlocked unmastered nodes weakest-first, then
 * locked nodes in topological order (so the student can see what the
 * foundations unlock). Mastered nodes are omitted unless includeMastered.
 */
export function learningPath(records = [], options = {}) {
  const exam = options.exam || 'JAMB';
  const subjects = (options.subjects?.length ? options.subjects : (exam === 'WAEC' ? subjectsForExam('WAEC') : FOCUS_SUBJECTS))
    .map(resolveSubjectName);
  const now = options.now ? new Date(options.now) : new Date();
  const limit = options.limit ?? 20;
  const index = indexRecords(records, exam);
  const depths = nodeDepths(exam);
  const topoIndex = new Map(topologicalOrder(exam).map((n, i) => [n.id, i]));

  const nodes = getAllConcepts(exam)
    .filter((n) => subjects.includes(n.subject))
    .map((n) => decorate(n, index, now, depths))
    .filter((n) => options.includeMastered || n.status !== 'mastered');

  const unlocked = nodes.filter((n) => n.unlocked)
    .sort((a, b) => candidateSort(a, b, depths));
  const locked = nodes.filter((n) => !n.unlocked)
    .sort((a, b) => (topoIndex.get(a.id) ?? 0) - (topoIndex.get(b.id) ?? 0));

  return [...unlocked, ...locked].slice(0, limit).map((n) => ({
    conceptId: n.id,
    concept: n.name,
    subject: n.subject,
    topic: n.topic,
    tier: n.tier,
    mastery: n.mastery,
    status: n.status,
    unlocked: n.unlocked,
    examWeight: n.examWeight,
    prerequisites: n.prerequisiteNames,
    blockers: n.unlocked ? [] : blockersOf(n, index, now, exam),
  }));
}

/**
 * Coverage over the whole graph for the chosen subjects: untouched nodes
 * count as 0 mastery. Returns per-subject + overall figures split by tier.
 */
export function pathCoverage(records = [], options = {}) {
  const exam = options.exam || 'JAMB';
  const subjects = (options.subjects?.length ? options.subjects : (exam === 'WAEC' ? subjectsForExam('WAEC') : FOCUS_SUBJECTS))
    .map(resolveSubjectName);
  const now = options.now ? new Date(options.now) : new Date();
  const index = indexRecords(records, exam);
  const perSubject = {};
  let totalNodes = 0;
  let totalMastery = 0;
  let totalMastered = 0;
  for (const subject of subjects) {
    const nodes = getAllConcepts(exam).filter((n) => n.subject === subject);
    const tally = (list) => ({
      total: list.length,
      mastered: list.filter((n) => isNodeMastered(n, index, now)).length,
      untouched: list.filter((n) => !recordForNode(n, index)).length,
      // Untouched = 0 in the average: this is the honest 0→100 number.
      averageMastery: list.length
        ? Math.round(list.reduce((s, n) => s + masteryOfNode(n, index, now), 0) / list.length)
        : 0,
    });
    const jamb = tally(nodes.filter((n) => n.tier === 'jamb'));
    const foundation = tally(nodes.filter((n) => n.tier === 'foundation'));
    perSubject[subject] = { jamb, foundation, total: nodes.length };
    totalNodes += nodes.length;
    totalMastered += jamb.mastered + foundation.mastered;
    totalMastery += nodes.reduce((s, n) => s + masteryOfNode(n, index, now), 0);
  }
  return {
    exam,
    subjects: perSubject,
    totalNodes,
    masteredNodes: totalMastered,
    averageMastery: totalNodes ? Math.round(totalMastery / totalNodes) : 0,
  };
}
