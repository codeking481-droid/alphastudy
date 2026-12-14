// ============================================================================
// DIAGNOSTIC ENGINE — sampled, adaptive placement over the full curriculum
// ============================================================================
// Phase 2: the curriculum now has 300+ sub-skill nodes, so the diagnostic
// must SAMPLE, not enumerate. Strategy:
//   1. Initial sweep: one "gateway" concept per topic per subject (the node
//      whose result says the most about that topic — high exam weight, many
//      dependents), 2 questions each. Four subjects ≈ 46 questions total,
//      one subject ≈ 12–14. Every topic is touched; none is starved.
//   2. Adaptive probes: a miss (<50%) probes that concept's untested
//      prerequisites (nearest first, foundation ancestors prioritised when
//      the student is weak across the board) instead of marching on.
//      A strong gateway result is treated as evidence its prerequisites are
//      probably in place — for PLACEMENT only; it never writes mastery.
//   3. Analysis reports missing prerequisites cross-subject (a Physics miss
//      can point at a Mathematics foundation) and coverage-adjusted
//      readiness where untouched syllabus counts as 0.
// ============================================================================

import {
  getAllConcepts,
  getConceptById,
  getConceptsForSubject,
  getPrerequisites,
  resolveSubjectName,
  EXAMS,
} from './curriculum.js';

export const DIAGNOSTIC_CONFIG = {
  questionsPerConcept: 2,
  probeQuestionsPerConcept: 2,
  maxConceptsPerSubject: 8,
  maxQuestionsPerSubject: 16,
  maxProbesPerSubject: 8,
  totalMaxQuestions: 50,
  weakBelow: 50,
  strongAtOrAbove: 70,
  timePerQuestion: 90, // seconds — generous for diagnostic
};

// Transitive dependent counts, computed once: how much of the graph sits
// downstream of each node (gateway-ness).
let dependentCounts = null;
function getDependentCounts() {
  if (dependentCounts) return dependentCounts;
  const children = new Map();
  for (const node of getAllConcepts('JAMB')) {
    for (const pre of node.prerequisites) {
      if (!children.has(pre)) children.set(pre, []);
      children.get(pre).push(node.id);
    }
  }
  dependentCounts = new Map();
  for (const node of getAllConcepts('JAMB')) {
    const seen = new Set();
    const stack = [...(children.get(node.id) || [])];
    while (stack.length) {
      const id = stack.pop();
      if (seen.has(id)) continue;
      seen.add(id);
      stack.push(...(children.get(id) || []));
    }
    dependentCounts.set(node.id, seen.size);
  }
  return dependentCounts;
}

function gatewayScore(concept) {
  const dependents = getDependentCounts().get(concept.id) || 0;
  // Exam weight dominates, downstream reach breaks ties; foundation nodes
  // are placement probes, so their (zero) exam weight is not penalised.
  return (concept.tier === 'foundation' ? 2 : concept.examWeight) * 100
    + Math.min(dependents, 40);
}

/**
 * Select diagnostic concepts for one subject: one gateway per topic
 * (foundation topic included, so a 0% student is detected, not assumed),
 * skipping concepts already evidenced strong, weakest/untested first.
 */
export function selectDiagnosticConcepts(allConcepts, existingRecords, subject) {
  const recordMap = {};
  (existingRecords || [])
    .filter((r) => !subject || !r.subject || resolveSubjectName(r.subject) === resolveSubjectName(subject))
    .forEach((r) => { recordMap[r.concept] = r; });

  const byTopic = new Map();
  for (const c of allConcepts) {
    if (!byTopic.has(c.topic)) byTopic.set(c.topic, []);
    byTopic.get(c.topic).push(c);
  }

  const selected = [];
  for (const concepts of byTopic.values()) {
    const ranked = [...concepts].sort((a, b) => {
      const ra = recordMap[a.name];
      const rb = recordMap[b.name];
      const strongA = ra && (ra.status === 'mastered' || ra.status === 'proficient');
      const strongB = rb && (rb.status === 'mastered' || rb.status === 'proficient');
      if (strongA !== strongB) return strongA ? 1 : -1;
      return gatewayScore(b) - gatewayScore(a) || a.order - b.order;
    });
    const pick = ranked[0];
    const record = recordMap[pick.name];
    // Topic already evidenced strong at its gateway: no need to re-probe.
    if (record && (record.status === 'mastered' || record.status === 'proficient')) continue;
    selected.push(pick);
  }
  return selected
    .sort((a, b) => a.order - b.order)
    .slice(0, DIAGNOSTIC_CONFIG.maxConceptsPerSubject);
}

/**
 * Build a diagnostic plan: sampled gateway concepts per subject.
 * Total questions are capped; trimming removes whole concepts evenly
 * (never starves a subject to zero while others keep many).
 */
export function buildDiagnosticPlan(exam, subjects, existingRecords = []) {
  const plan = { exam, subjects: [], totalEstimatedQuestions: 0 };
  for (const subject of subjects) {
    const allConcepts = getConceptsForSubject(exam, subject);
    if (!allConcepts.length) continue;
    const concepts = selectDiagnosticConcepts(allConcepts, existingRecords, subject);
    if (!concepts.length) continue;
    plan.subjects.push({
      subject: resolveSubjectName(subject),
      concepts,
      questionCount: concepts.length * DIAGNOSTIC_CONFIG.questionsPerConcept,
    });
  }
  const total = () => plan.subjects.reduce((s, x) => s + x.questionCount, 0);
  while (total() > DIAGNOSTIC_CONFIG.totalMaxQuestions) {
    const biggest = [...plan.subjects].sort((a, b) => b.concepts.length - a.concepts.length)[0];
    if (!biggest || biggest.concepts.length <= 1) break;
    biggest.concepts.pop();
    biggest.questionCount = biggest.concepts.length * DIAGNOSTIC_CONFIG.questionsPerConcept;
  }
  plan.totalEstimatedQuestions = total();
  return plan;
}

/**
 * Questions per subject for an exam (UTME geometry: English 60, others 40).
 */
export function subjectQuestionCount(exam, subject) {
  const meta = EXAMS?.[exam];
  const per = meta?.questionsPerSubject;
  if (per && typeof per === 'object') {
    const v = per[subject] ?? per.default;
    if (Number(v) > 0) return Number(v);
  } else if (/english/i.test(subject || '') && Number(meta?.englishQuestions) > 0) {
    return Number(meta.englishQuestions);
  } else if (Number(per) > 0 && !/english/i.test(subject || '')) {
    return Number(per);
  }
  return /english/i.test(subject || '') ? 60 : 40;
}

/**
 * Flatten a diagnostic plan into a sequential portal queue:
 * [{ exam, subject, concept, conceptId, topic, tier, question_count }]
 */
export function buildDiagnosticQueue(plan) {
  const queue = [];
  for (const s of plan?.subjects || []) {
    for (const c of s.concepts || []) {
      queue.push({
        exam: plan.exam, subject: s.subject, concept: c.name, conceptId: c.id,
        topic: c.topic, tier: c.tier,
        question_count: DIAGNOSTIC_CONFIG.questionsPerConcept,
      });
    }
  }
  return queue;
}

/**
 * Adaptive follow-up probes from results so far. For each weak concept,
 * queue its untested prerequisites (nearest ancestors first; when the
 * student is weak across the board, foundation ancestors jump the queue
 * so we find the true starting rung fast). Already-tested or already-queued
 * concepts are never repeated. Returns portal-queue-shaped entries with
 * reason: 'prerequisite_probe' and probeFor set.
 */
export function planDiagnosticProbes(results, exam = 'JAMB', options = {}) {
  const maxProbes = options.maxProbes ?? DIAGNOSTIC_CONFIG.maxProbesPerSubject;
  const tested = new Set();
  for (const r of results || []) {
    tested.add(`${resolveSubjectName(r.subject)}::${r.concept}`);
    if (r.conceptId) tested.add(r.conceptId);
  }
  for (const entry of options.alreadyQueued || []) {
    tested.add(`${resolveSubjectName(entry.subject)}::${entry.concept}`);
    if (entry.conceptId) tested.add(entry.conceptId);
  }

  const weak = (results || [])
    .filter((r) => (r.result?.score ?? r.score ?? 100) < DIAGNOSTIC_CONFIG.weakBelow)
    .sort((a, b) => (a.result?.score ?? a.score ?? 0) - (b.result?.score ?? b.score ?? 0));
  const weakRatio = results?.length ? weak.length / results.length : 0;
  // Only a broad sweep of misses justifies jumping straight to foundation
  // probes; a single miss probes its immediate prerequisites first.
  const foundationFirst = weak.length >= 3 && weakRatio >= 0.5;

  const candidates = [];
  const queued = new Set();
  for (const w of weak) {
    const node = (w.conceptId && getConceptById(w.conceptId))
      || getConceptsForSubject(exam, w.subject).find((c) => c.name === w.concept);
    if (!node) continue;
    // Breadth-first over ancestors: immediate prerequisites before deeper.
    const seen = new Set([node.id]);
    let frontier = [...node.prerequisites];
    let distance = 1;
    while (frontier.length) {
      const next = [];
      for (const id of frontier) {
        if (seen.has(id)) continue;
        seen.add(id);
        const pre = getConceptById(id);
        if (!pre) continue;
        next.push(...pre.prerequisites);
        if (tested.has(pre.id) || tested.has(`${pre.subject}::${pre.name}`) || queued.has(pre.id)) continue;
        queued.add(pre.id);
        candidates.push({ node: pre, probeFor: w.concept, distance });
      }
      frontier = next;
      distance++;
    }
  }

  candidates.sort((a, b) => {
    if (foundationFirst) {
      const fa = a.node.tier === 'foundation' ? 0 : 1;
      const fb = b.node.tier === 'foundation' ? 0 : 1;
      if (fa !== fb) return fa - fb;
    }
    return a.distance - b.distance || a.node.order - b.node.order;
  });

  return candidates.slice(0, maxProbes).map(({ node, probeFor }) => ({
    exam,
    subject: node.subject,
    concept: node.name,
    conceptId: node.id,
    topic: node.topic,
    tier: node.tier,
    question_count: DIAGNOSTIC_CONFIG.probeQuestionsPerConcept,
    reason: 'prerequisite_probe',
    probeFor,
  }));
}

// ============================================================================
// DIAGNOSTIC ANALYSIS
// ============================================================================

/**
 * Analyze diagnostic results and build a student learning map.
 * Input: [{ concept, conceptId?, subject, exam?, result: { score, correct,
 * total, mistakes, perQuestionTimes } }]
 */
export function analyzeDiagnosticResults(results, exam = 'JAMB') {
  const analysis = {
    strongConcepts: [],
    weakConcepts: [],
    missingPrerequisites: [],
    speedAssessment: 'normal',
    recurringPatterns: {},
    confidenceVsCorrectness: [],
    subjectBreakdown: {},
    overallReadiness: 0,
    recommendedFocus: null,
  };

  const allResults = [];
  const subjectResults = {};
  for (const r of results || []) {
    const subject = resolveSubjectName(r.subject);
    const resultExam = r.exam || exam;
    const score = r.result.score;
    const avgTime = r.result.perQuestionTimes?.length
      ? r.result.perQuestionTimes.reduce((a, b) => a + b, 0) / r.result.perQuestionTimes.length
      : null;
    allResults.push({
      concept: r.concept, conceptId: r.conceptId || null, subject,
      exam: resultExam, score, avgTime, mistakes: r.result.mistakes || [],
    });
    if (!subjectResults[subject]) subjectResults[subject] = [];
    subjectResults[subject].push({ concept: r.concept, score, avgTime });
  }

  for (const r of allResults) {
    if (r.score >= DIAGNOSTIC_CONFIG.strongAtOrAbove) {
      analysis.strongConcepts.push({ concept: r.concept, subject: r.subject, score: r.score });
    } else if (r.score < DIAGNOSTIC_CONFIG.weakBelow) {
      analysis.weakConcepts.push({ concept: r.concept, subject: r.subject, score: r.score });
    }
  }

  // Missing prerequisites, cross-subject aware: a prerequisite counts as
  // missing when tested weak OR never tested (untested is unknown, not
  // known). Lookup is by the prerequisite's OWN subject.
  const testedScores = {};
  for (const r of allResults) testedScores[`${r.subject}::${r.concept}`] = r.score;
  for (const w of analysis.weakConcepts) {
    const wExam = allResults.find((r) => r.concept === w.concept && r.subject === w.subject)?.exam || exam;
    const prereqs = getPrerequisites(wExam, w.subject, w.concept);
    const missing = prereqs
      .map((p) => {
        const ps = testedScores[`${p.subject}::${p.name}`];
        if (ps != null && ps >= DIAGNOSTIC_CONFIG.strongAtOrAbove) return null;
        return {
          id: p.id, name: p.name, subject: p.subject, topic: p.topic, tier: p.tier,
          state: ps == null ? 'untested' : 'weak', score: ps ?? null,
        };
      })
      .filter(Boolean);
    if (missing.length > 0) {
      analysis.missingPrerequisites.push({
        concept: w.concept,
        subject: w.subject,
        exam: wExam,
        missing: missing.map((m) => m.name),
        missingDetail: missing,
      });
    }
  }

  // Adaptive probes the UI can run next (miss → probe prerequisites).
  analysis.probes = planDiagnosticProbes(
    allResults.map((r) => ({ ...r, result: { score: r.score } })),
    exam,
  );

  const allTimes = allResults.filter((r) => r.avgTime != null).map((r) => r.avgTime);
  if (allTimes.length > 0) {
    const overallAvgTime = allTimes.reduce((a, b) => a + b, 0) / allTimes.length;
    if (overallAvgTime > 120) analysis.speedAssessment = 'slow';
    else if (overallAvgTime > 90) analysis.speedAssessment = 'normal';
    else analysis.speedAssessment = 'fast';
  }

  for (const r of allResults) {
    for (const m of r.mistakes) {
      const pattern = m.pattern || 'unknown';
      analysis.recurringPatterns[pattern] = (analysis.recurringPatterns[pattern] || 0) + 1;
    }
  }

  for (const [subject, sResults] of Object.entries(subjectResults)) {
    const avgScore = Math.round(sResults.reduce((sum, r) => sum + r.score, 0) / sResults.length);
    const timed = sResults.filter((r) => r.avgTime != null);
    analysis.subjectBreakdown[subject] = {
      avgScore,
      conceptsCovered: sResults.length,
      avgTimePerQuestion: timed.length
        ? Math.round(timed.reduce((sum, r) => sum + r.avgTime, 0) / timed.length)
        : null,
      strongConcepts: sResults.filter((r) => r.score >= DIAGNOSTIC_CONFIG.strongAtOrAbove).map((r) => r.concept),
      weakConcepts: sResults.filter((r) => r.score < DIAGNOSTIC_CONFIG.weakBelow).map((r) => r.concept),
    };
  }

  // Readiness over TESTED concepts (compatibility) plus the honest
  // coverage-adjusted figure over the whole JAMB-tier syllabus of the
  // tested subjects: untouched concepts count as 0.
  if (allResults.length > 0) {
    analysis.overallReadiness = Math.round(
      allResults.reduce((sum, r) => sum + r.score, 0) / allResults.length,
    );
    let totalConcepts = 0;
    const seenSubjects = new Set();
    for (const r of allResults) {
      const key = `${r.exam}::${r.subject}`;
      if (seenSubjects.has(key)) continue;
      seenSubjects.add(key);
      totalConcepts += getConceptsForSubject(r.exam, r.subject, { tier: 'jamb' }).length
        || getConceptsForSubject(r.exam, r.subject).length;
    }
    analysis.coverageReadiness = totalConcepts > 0
      ? Math.round(allResults.reduce((sum, r) => sum + r.score, 0) / totalConcepts)
      : analysis.overallReadiness;
    analysis.conceptsTested = allResults.length;
    analysis.conceptsTotal = totalConcepts;
  }

  // Prerequisite repair first (deepest missing foundation wins), else the
  // weakest subject's weakest concept.
  if (analysis.missingPrerequisites.length > 0) {
    const first = analysis.missingPrerequisites[0];
    const target = first.missingDetail.find((m) => m.tier === 'foundation') || first.missingDetail[0];
    analysis.recommendedFocus = {
      subject: target.subject,
      exam: first.exam,
      concept: target.name,
      conceptId: target.id,
      repairFor: first.concept,
      reason: `Missing prerequisite for ${first.concept} — repair the foundation first`,
      concepts: first.missing,
    };
    analysis.nextStep = {
      type: 'prerequisite_repair', exam: first.exam, subject: target.subject,
      concept: target.name, conceptId: target.id, repairFor: first.concept,
    };
  } else {
    const sortedSubjects = Object.entries(analysis.subjectBreakdown)
      .sort((a, b) => a[1].avgScore - b[1].avgScore);
    if (sortedSubjects.length > 0) {
      const weakest = sortedSubjects[0];
      analysis.recommendedFocus = {
        subject: weakest[0],
        reason: `Lowest average score (${weakest[1].avgScore}%)`,
        concepts: weakest[1].weakConcepts,
      };
      if (weakest[1].weakConcepts.length) {
        analysis.nextStep = { type: 'concept_repair', subject: weakest[0], concept: weakest[1].weakConcepts[0] };
      }
    }
  }

  return analysis;
}

/** Build a diagnostic memory summary for the LLM. */
export function buildDiagnosticSummary(analysis) {
  let s = 'DIAGNOSTIC RESULTS:\n';
  s += `- Overall readiness: ${analysis.overallReadiness}% on tested concepts`
    + (analysis.coverageReadiness != null
      ? `, ${analysis.coverageReadiness}% counting untouched syllabus as 0 (${analysis.conceptsTested}/${analysis.conceptsTotal} concepts tested)`
      : '') + '\n';
  s += `- Speed: ${analysis.speedAssessment}\n`;
  s += `- Strong concepts: ${analysis.strongConcepts.map((c) => `${c.concept} (${c.score}%)`).join(', ') || 'none yet'}\n`;
  s += `- Weak concepts: ${analysis.weakConcepts.map((c) => `${c.concept} (${c.score}%)`).join(', ') || 'none'}\n`;
  if (analysis.missingPrerequisites.length > 0) {
    s += `- Missing prerequisites: ${analysis.missingPrerequisites.map((m) =>
      `${m.concept} (missing: ${m.missing.join(', ')})`).join('; ')}\n`;
  }
  const patterns = Object.entries(analysis.recurringPatterns)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3);
  if (patterns.length > 0) {
    s += `- Recurring mistake patterns: ${patterns.map(([p, c]) => `${p}(${c})`).join(', ')}\n`;
  }
  s += '- Subject breakdown:\n';
  for (const [subject, data] of Object.entries(analysis.subjectBreakdown)) {
    s += `  ${subject}: ${data.avgScore}% avg, ${data.conceptsCovered} concepts tested`;
    if (data.weakConcepts.length) s += `, weaknesses: ${data.weakConcepts.join(', ')}`;
    s += '\n';
  }
  if (analysis.recommendedFocus) {
    s += `- Highest priority: ${analysis.recommendedFocus.subject} — ${analysis.recommendedFocus.reason}\n`;
  }
  return s;
}
