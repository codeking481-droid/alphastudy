// ============================================================================
// DIAGNOSTIC ENGINE — Adaptive assessment that builds a student learning map
// ============================================================================
// Does NOT give every student the same giant test.
// Uses answers to quickly determine strengths, weaknesses, missing prerequisites.
// ============================================================================

import { getConceptsForSubject, getPrerequisites, CURRICULUM, EXAMS } from './curriculum.js';

// ============================================================================
// DIAGNOSTIC CONFIGURATION
// ============================================================================

/**
 * Diagnostic strategy:
 * 1. Start with a broad concept from each subject (3-5 questions each)
 * 2. Based on answers, zoom into weak areas
 * 3. Test prerequisites if a concept is missed
 * 4. Track time per question for speed assessment
 * 5. Total: 30-50 questions across all subjects (not 200)
 */

const DIAGNOSTIC_CONFIG = {
  questionsPerConcept: 3,
  initialConceptsPerSubject: 3,
  // Breadth cap: enough concepts to touch EVERY topic (Maths has 5 topics).
  // The old cap (12 questions / 3 = 4 concepts, taken from the front of the
  // list) meant Geometry/Statistics/Calculus were never diagnosed (audit §3).
  maxConceptsPerSubject: 8,
  maxQuestionsPerSubject: 24,
  totalMaxQuestions: 50,
  difficultyRange: ['beginner', 'intermediate', 'advanced'],
  timePerQuestion: 90, // seconds — generous for diagnostic
};

// ============================================================================
// DIAGNOSTIC PLANNING
// ============================================================================

/**
 * Build a diagnostic plan for a student
 * Selects which concepts to test based on the exam and selected subjects
 */
export function buildDiagnosticPlan(exam, subjects, existingRecords = []) {
  const plan = {
    exam,
    subjects: [],
    totalEstimatedQuestions: 0,
  };

  for (const subject of subjects) {
    const allConcepts = getConceptsForSubject(exam, subject);
    if (!allConcepts.length) continue;

    // Determine which concepts to test
    const conceptsToTest = selectDiagnosticConcepts(allConcepts, existingRecords, subject);

    plan.subjects.push({
      subject,
      concepts: conceptsToTest,
      questionCount: conceptsToTest.length * DIAGNOSTIC_CONFIG.questionsPerConcept,
    });
    plan.totalEstimatedQuestions += conceptsToTest.length * DIAGNOSTIC_CONFIG.questionsPerConcept;
  }

  // Cap total questions
  if (plan.totalEstimatedQuestions > DIAGNOSTIC_CONFIG.totalMaxQuestions) {
    const ratio = DIAGNOSTIC_CONFIG.totalMaxQuestions / plan.totalEstimatedQuestions;
    for (const s of plan.subjects) {
      s.questionCount = Math.max(3, Math.round(s.questionCount * ratio));
    }
    plan.totalEstimatedQuestions = DIAGNOSTIC_CONFIG.totalMaxQuestions;
  }

  return plan;
}

/**
 * Select which concepts to include in the diagnostic
 * Prioritizes breadth (cover many concepts) over depth
 */
export function selectDiagnosticConcepts(allConcepts, existingRecords, subject) {
  const recordMap = {};
  (existingRecords || [])
    .filter(r => !subject || !r.subject || r.subject === subject)
    .forEach(r => { recordMap[r.concept] = r; });

  // Group concepts by topic, preserving curriculum order.
  const topics = [];
  const byTopic = {};
  for (const c of allConcepts) {
    if (!byTopic[c.topic]) { byTopic[c.topic] = []; topics.push(c.topic); }
    byTopic[c.topic].push(c);
  }
  // Within a topic: untested concepts first, then weakest tested.
  for (const topic of topics) {
    byTopic[topic].sort((a, b) => {
      const ra = recordMap[a.name]; const rb = recordMap[b.name];
      if (!ra && rb) return -1;
      if (ra && !rb) return 1;
      return (ra?.mastery_score ?? ra?.masteryScore ?? 0) - (rb?.mastery_score ?? rb?.masteryScore ?? 0);
    });
  }

  // Round-robin across topics so every topic is reached before any topic
  // gets a second concept — all topics are reachable, none starved by order.
  const selected = [];
  const cap = Math.min(DIAGNOSTIC_CONFIG.maxConceptsPerSubject, allConcepts.length);
  for (let round = 0; selected.length < cap; round++) {
    let added = false;
    for (const topic of topics) {
      if (selected.length >= cap) break;
      const candidate = byTopic[topic][round];
      if (candidate) { selected.push(candidate); added = true; }
    }
    if (!added) break;
  }
  return selected;
}

/**
 * Questions per subject for an exam, read defensively from curriculum EXAMS
 * metadata (geometry is owned by the curriculum workstream): metadata may be
 * a plain number or a per-subject map. Fallbacks: English 60, others 40.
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
 * [{ exam, subject, concept, topic, question_count }] — one short portal per
 * concept, run through the existing question pipeline (no AI key needed for
 * the flow itself).
 */
export function buildDiagnosticQueue(plan) {
  const queue = [];
  for (const s of plan?.subjects || []) {
    for (const c of s.concepts || []) {
      queue.push({
        exam: plan.exam, subject: s.subject, concept: c.name, topic: c.topic,
        question_count: DIAGNOSTIC_CONFIG.questionsPerConcept,
      });
    }
  }
  return queue;
}

// ============================================================================
// DIAGNOSTIC ANALYSIS
// ============================================================================

/**
 * Analyze diagnostic results and build a student learning map
 * Input: array of { concept, subject, result: { score, correct, total, mistakes, timePerQuestion } }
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

  for (const r of results) {
    const { concept, subject, result } = r;
    const resultExam = r.exam || exam;
    const score = result.score;
    const avgTime = result.perQuestionTimes?.length
      ? result.perQuestionTimes.reduce((a, b) => a + b, 0) / result.perQuestionTimes.length
      : null;

    allResults.push({ concept, subject, exam: resultExam, score, avgTime, mistakes: result.mistakes || [] });

    if (!subjectResults[subject]) subjectResults[subject] = [];
    subjectResults[subject].push({ concept, score, avgTime });
  }

  // Classify concepts
  for (const r of allResults) {
    if (r.score >= 70) {
      analysis.strongConcepts.push({ concept: r.concept, subject: r.subject, score: r.score });
    } else if (r.score < 50) {
      analysis.weakConcepts.push({ concept: r.concept, subject: r.subject, score: r.score });
    }
  }

  // Check prerequisites for weak concepts. Signature is
  // getPrerequisites(exam, subject, conceptName) — the old call passed
  // (subject, subject, concept), so this always returned [] (audit §3).
  // A prerequisite counts as missing when it was tested weak OR never tested:
  // untested is unknown, not known.
  const testedScores = {};
  for (const r of allResults) testedScores[`${r.subject}::${r.concept}`] = r.score;
  for (const w of analysis.weakConcepts) {
    const wExam = allResults.find(r => r.concept === w.concept && r.subject === w.subject)?.exam || exam;
    const prereqs = getPrerequisites(wExam, w.subject, w.concept);
    const missing = prereqs
      .map(p => {
        const ps = testedScores[`${w.subject}::${p.name}`];
        if (ps != null && ps >= 70) return null;
        return { name: p.name, topic: p.topic, state: ps == null ? 'untested' : 'weak', score: ps ?? null };
      })
      .filter(Boolean);
    if (missing.length > 0) {
      analysis.missingPrerequisites.push({
        concept: w.concept,
        subject: w.subject,
        exam: wExam,
        missing: missing.map(m => m.name),
        missingDetail: missing,
      });
    }
  }

  // Speed assessment
  const allTimes = allResults.filter(r => r.avgTime != null).map(r => r.avgTime);
  if (allTimes.length > 0) {
    const overallAvgTime = allTimes.reduce((a, b) => a + b, 0) / allTimes.length;
    if (overallAvgTime > 120) analysis.speedAssessment = 'slow';
    else if (overallAvgTime > 90) analysis.speedAssessment = 'normal';
    else analysis.speedAssessment = 'fast';
  }

  // Pattern analysis
  for (const r of allResults) {
    for (const m of r.mistakes) {
      const pattern = m.pattern || 'unknown';
      analysis.recurringPatterns[pattern] = (analysis.recurringPatterns[pattern] || 0) + 1;
    }
  }

  // Subject breakdown
  for (const [subject, sResults] of Object.entries(subjectResults)) {
    const avgScore = Math.round(sResults.reduce((sum, r) => sum + r.score, 0) / sResults.length);
    const conceptsCovered = sResults.length;
    const avgTime = sResults.filter(r => r.avgTime != null).length
      ? Math.round(sResults.filter(r => r.avgTime != null).reduce((sum, r) => sum + r.avgTime, 0) /
          sResults.filter(r => r.avgTime != null).length)
      : null;

    analysis.subjectBreakdown[subject] = {
      avgScore,
      conceptsCovered,
      avgTimePerQuestion: avgTime,
      strongConcepts: sResults.filter(r => r.score >= 70).map(r => r.concept),
      weakConcepts: sResults.filter(r => r.score < 50).map(r => r.concept),
    };
  }

  // Readiness over TESTED concepts (kept for compatibility) plus the honest
  // coverage-adjusted figure: untouched syllabus concepts count as 0, so a
  // student who aced 2 of 23 Maths concepts is not "100% ready".
  if (allResults.length > 0) {
    const avgAll = allResults.reduce((sum, r) => sum + r.score, 0) / allResults.length;
    analysis.overallReadiness = Math.round(avgAll);
    let totalConcepts = 0;
    const seenSubjects = new Set();
    for (const r of allResults) {
      const key = `${r.exam}::${r.subject}`;
      if (seenSubjects.has(key)) continue;
      seenSubjects.add(key);
      totalConcepts += getConceptsForSubject(r.exam, r.subject).length;
    }
    analysis.coverageReadiness = totalConcepts > 0
      ? Math.round(allResults.reduce((sum, r) => sum + r.score, 0) / totalConcepts)
      : analysis.overallReadiness;
    analysis.conceptsTested = allResults.length;
    analysis.conceptsTotal = totalConcepts;
  }

  // Recommended focus
  const sortedSubjects = Object.entries(analysis.subjectBreakdown)
    .sort((a, b) => a[1].avgScore - b[1].avgScore);

  // Prerequisite repair comes first: there is no point re-teaching a concept
  // whose foundation is missing (adaptive probe → repair the foundation).
  if (analysis.missingPrerequisites.length > 0) {
    const first = analysis.missingPrerequisites[0];
    analysis.recommendedFocus = {
      subject: first.subject,
      exam: first.exam,
      concept: first.missing[0],
      repairFor: first.concept,
      reason: `Missing prerequisite for ${first.concept} — repair the foundation first`,
      concepts: first.missing,
    };
    analysis.nextStep = {
      type: 'prerequisite_repair', exam: first.exam, subject: first.subject,
      concept: first.missing[0], repairFor: first.concept,
    };
  } else if (sortedSubjects.length > 0) {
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

  return analysis;
}

/**
 * Build a diagnostic memory summary for the LLM
 */
export function buildDiagnosticSummary(analysis) {
  let s = 'DIAGNOSTIC RESULTS:\n';
  s += `- Overall readiness: ${analysis.overallReadiness}% on tested concepts` +
    (analysis.coverageReadiness != null ? `, ${analysis.coverageReadiness}% counting untouched syllabus as 0 (${analysis.conceptsTested}/${analysis.conceptsTotal} concepts tested)` : '') + '\n';
  s += `- Speed: ${analysis.speedAssessment}\n`;
  s += `- Strong concepts: ${analysis.strongConcepts.map(c => `${c.concept} (${c.score}%)`).join(', ') || 'none yet'}\n`;
  s += `- Weak concepts: ${analysis.weakConcepts.map(c => `${c.concept} (${c.score}%)`).join(', ') || 'none'}\n`;

  if (analysis.missingPrerequisites.length > 0) {
    s += `- Missing prerequisites: ${analysis.missingPrerequisites.map(m =>
      `${m.concept} (missing: ${m.missing.join(', ')})`
    ).join('; ')}\n`;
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
