// ============================================================================
// READINESS ENGINE — Evidence-based readiness assessment
// ============================================================================
// Readiness states:
//   NOT_READY    — needs foundational work
//   DEVELOPING   — making progress, concepts building
//   ALMOST_READY — strong but needs consistency
//   READY        — solid performance, can handle the exam
//   TARGET_READY — consistently meeting the student's chosen target
//
// "Target Ready" only appears when the student has REPEATEDLY demonstrated
// performance near the selected goal across realistic simulations.
// One lucky test does NOT create readiness.
//
// ONE READINESS DEFINITION (Phase 4) — calculateExamReadiness() below is
// the single exam-readiness authority. calculateReadiness() is its
// per-concept component, and examAutopsy delegates to it instead of
// running a second, weaker rule (audit §5). The formula:
//
//   coverageMastery = mean over the exam subjects of subject readiness,
//     where subject readiness averages per-concept readiness over the
//     WHOLE syllabus — untouched concepts (and, when the caller passes
//     options.subjects, untouched subjects) count as 0, never excluded.
//   mockTrendScore  = weighted average of the last 3 FULL mock totals
//     (weights 0.5/0.3/0.2, most recent first) as a percent of 400,
//     minus a consistency penalty min(8, stdDev/5). Partial mocks never
//     count: they are not /400 evidence.
//   confidence      = min(1, fullMocks / 3) — repeated mocks earn trust;
//     with no full mocks the mock term falls back to coverageMastery, so
//     readiness is exactly coverageMastery and no mock credit is invented.
//   readinessScore  = 0.45 * coverageMastery
//                   + 0.55 * (confidence * mockTrendScore
//                             + (1 - confidence) * coverageMastery)
//
// Level caps on top of the score: coverage caps (mostly-untouched syllabus
// cannot be ready) and mock-evidence caps — fewer than 2 full mocks caps
// at ALMOST_READY, READY needs a weighted mock average >= 300/400,
// TARGET_READY needs >= 3 full mocks averaging >= 360/400. Subject rows in
// the result are components; overallLevel/overallScore are the verdict.
// ============================================================================

export const READINESS_FORMULA =
  'readiness = 0.45*coverageMastery (untouched = 0) + 0.55*(confidence*mockTrend + (1-confidence)*coverageMastery); ' +
  'mockTrend = weighted last-3 full mocks (0.5/0.3/0.2) as % of 400 minus consistency penalty; ' +
  'confidence = min(1, fullMocks/3); partial mocks never count';

/**
 * Trend over FULL mocks only (entries shaped like mockExam history:
 * { complete, total400, ... }). Partials are counted but never averaged.
 */
export function mockTrendFromHistory(history) {
  const full = (history || []).filter((h) => h && h.complete && typeof h.total400 === 'number');
  const partialMocks = (history || []).filter((h) => h && !h.complete).length;
  if (!full.length) {
    return {
      fullMocks: 0, partialMocks, lastTotal400: null, bestTotal400: null,
      averageLast3: null, weightedAverage400: null, deltaFromPrevious: null,
      consistencyStdDev: null, mockTrendScore: null, confidence: 0,
    };
  }
  const totals = full.map((h) => h.total400);
  const last3 = totals.slice(-3);
  const weights = [0.5, 0.3, 0.2].slice(0, last3.length);
  const reversed = [...last3].reverse();
  const weightSum = weights.reduce((a, b) => a + b, 0);
  const weightedAverage400 =
    Math.round((reversed.reduce((sum, t, i) => sum + t * weights[i], 0) / weightSum) * 10) / 10;
  const mean = last3.reduce((a, b) => a + b, 0) / last3.length;
  const stdDev = Math.sqrt(last3.reduce((sum, t) => sum + Math.pow(t - mean, 2), 0) / last3.length);
  const consistencyPenalty = Math.min(8, stdDev / 5);
  return {
    fullMocks: full.length,
    partialMocks,
    lastTotal400: totals[totals.length - 1],
    bestTotal400: Math.max(...totals),
    averageLast3: Math.round(mean * 10) / 10,
    weightedAverage400,
    deltaFromPrevious: totals.length >= 2
      ? Math.round((totals[totals.length - 1] - totals[totals.length - 2]) * 10) / 10
      : null,
    consistencyStdDev: Math.round(stdDev * 10) / 10,
    mockTrendScore: Math.round(Math.max(0, (weightedAverage400 / 400) * 100 - consistencyPenalty) * 10) / 10,
    confidence: Math.min(1, full.length / 3),
  };
}

import { computeMastery, effectiveMastery, deriveStatus, normalizeEvidence } from './mastery.js';
import { getConceptsForSubject, resolveConceptName } from './curriculum.js';

// ============================================================================
// READINESS LEVELS
// ============================================================================

export const READINESS_LEVELS = {
  NOT_READY: {
    label: 'Not Ready',
    description: 'Needs foundational work before attempting exam-level material',
    color: 'rose',
    emoji: '🔴',
    minScore: 0,
    minMastery: 0,
    minSimulations: 0,
    minConsistency: 0,
  },
  DEVELOPING: {
    label: 'Developing',
    description: 'Building understanding but still has significant gaps',
    color: 'amber',
    emoji: '🟡',
    minScore: 40,
    minMastery: 30,
    minSimulations: 2,
    minConsistency: 0,
  },
  ALMOST_READY: {
    label: 'Almost Ready',
    description: 'Good performance but needs more consistency',
    color: 'blue',
    emoji: '🔵',
    minScore: 65,
    minMastery: 60,
    minSimulations: 3,
    minConsistency: 0.5,
  },
  READY: {
    label: 'Ready',
    description: 'Solid performance, can handle the exam',
    color: 'emerald',
    emoji: '🟢',
    minScore: 75,
    minMastery: 75,
    minSimulations: 5,
    minConsistency: 0.7,
  },
  TARGET_READY: {
    label: 'Target Ready',
    description: 'Consistently meeting the chosen target across realistic simulations',
    color: 'violet',
    emoji: '⭐',
    minScore: 85,
    minMastery: 85,
    minSimulations: 8,
    minConsistency: 0.85,
  },
};

// ============================================================================
// READINESS CALCULATION
// ============================================================================

/**
 * Calculate readiness for a concept based on all available evidence
 * @param {Object} record - Learning record for this concept
 * @param {Array} recentResults - Array of recent simulation results [{ score, confidence, totalTime }]
 * @param {Object} target - Student's exam target (optional)
 * @returns {Object} readiness assessment
 */
export function calculateReadiness(record, recentResults = [], target = null) {
  if (!record) {
    return {
      level: 'NOT_READY',
      score: 0,
      factors: { mastery: 0, consistency: 0, volume: 0, speed: 0, targetProximity: 0 },
      explanation: 'No evidence yet — needs assessment.',
    };
  }

  // Factor 1: Effective mastery (0-100) — decayed when review is overdue, so
  // stale mastery cannot keep inflating readiness.
  const mastery = effectiveMastery(record);

  // Factor 2: Consistency — how stable are recent scores
  const scores = recentResults.map(r => r.score).filter(s => s != null);
  if (record.last_score != null) scores.push(record.last_score);
  const consistency = calculateConsistency(scores);

  // Factor 3: Volume — questions attempted (attempts now counts questions).
  const evidence = normalizeEvidence(record);
  const attempts = evidence.questions;
  const volume = Math.min(1, attempts / 10);

  // Factor 4: Speed — based on time performance (if available)
  const speed = calculateSpeedScore(recentResults);

  // Factor 5: Target proximity — how close to the target
  const targetProximity = calculateTargetProximity(record, target);

  // Weighted readiness score
  const readinessScore = (
    mastery * 0.35 +
    consistency * 0.25 +
    volume * 0.15 +
    speed * 0.10 +
    targetProximity * 0.15
  );

  // Determine readiness level
  const sessions = evidence.explicitSessions || evidence.streak || (attempts ? 1 : 0);
  const level = determineLevel(readinessScore, mastery, consistency, sessions, scores, target);

  // Build explanation
  const explanation = buildExplanation(level, mastery, consistency, attempts, scores, target);

  return {
    level,
    score: Math.round(readinessScore),
    factors: {
      mastery: Math.round(mastery),
      consistency: Math.round(consistency * 100),
      volume: Math.round(volume * 100),
      speed: Math.round(speed * 100),
      targetProximity: Math.round(targetProximity * 100),
    },
    explanation,
    dataPoints: {
      attempts,
      recentScores: scores,
      lastScore: record.last_score,
      streak: record.streak || 0,
    },
  };
}

/**
 * Calculate readiness across all subjects for an exam — THE readiness
 * definition (formula in the file header). Backward compatible:
 * calculateExamReadiness(exam, records, subjectRecords, target) still
 * works; pass options { mockHistory, subjects } to include the repeated
 * full-mock trend and to count untouched subjects as 0. Callers judging
 * UTME readiness should pass the student's four subjects.
 */
export function calculateExamReadiness(exam, records, subjectRecords, target = null, options = {}) {
  // Untouched concepts count as 0 (audit §5): subject readiness is averaged
  // over the WHOLE syllabus for that subject, not just attempted concepts.
  // Coverage = (mastered + proficient) / total concepts.
  const subjects = { ...(subjectRecords || {}) };
  for (const r of records || []) {
    if (r.subject && !subjects[r.subject]) subjects[r.subject] = (records || []).filter(x => x.subject === r.subject);
  }
  // Untouched subjects count as 0 too — but only the caller knows which
  // subjects the student is actually sitting, so they must say so.
  for (const subject of options.subjects || []) {
    if (!subjects[subject]) subjects[subject] = [];
  }
  const subjectReadiness = {};

  for (const [subject, subjRecords] of Object.entries(subjects)) {
    const allConcepts = getConceptsForSubject(exam, subject);
    const jambConcepts = allConcepts.filter(c => c.tier === 'jamb');
    const foundationConcepts = allConcepts.filter(c => c.tier === 'foundation');
    // Legacy subjects have no foundation tier: headline over all nodes.
    const headline = jambConcepts.length ? jambConcepts : allConcepts;
    const totalConcepts = headline.length || subjRecords.length;
    const byConcept = {};
    for (const r of subjRecords) byConcept[resolveConceptName(r.concept)] = r;

    const tally = (nodes) => {
      let scoreSum = 0, weightedSum = 0, weightTotal = 0;
      let mastered = 0, proficient = 0, touched = 0;
      const conceptReadiness = [];
      for (const node of nodes) {
        const weight = node.examWeight ?? 2;
        weightTotal += weight;
        const r = byConcept[node.name];
        if (!r) continue; // untouched: 0 in both averages
        touched++;
        const cr = calculateReadiness(r, [{ score: r.last_score ?? r.lastScore }].filter(x => x.score != null), target);
        conceptReadiness.push({ concept: node.name, conceptId: node.id, tier: node.tier, ...cr });
        scoreSum += cr.score;
        weightedSum += cr.score * weight;
        const status = deriveStatus(r);
        if (status === 'mastered') mastered++;
        else if (status === 'proficient') proficient++;
      }
      const total = nodes.length;
      return {
        total, touched, untouched: total - touched, mastered, proficient,
        avgScore: total ? Math.round((scoreSum / total) * 10) / 10 : 0,
        weightedScore: weightTotal ? Math.round((weightedSum / weightTotal) * 10) / 10 : 0,
        coverage: total ? (mastered + proficient) / total : 0,
        conceptReadiness,
      };
    };

    const head = tally(headline);
    const foundation = tally(foundationConcepts);
    let level = determineLevel(
      head.avgScore, head.avgScore,
      head.conceptReadiness.length && head.conceptReadiness.every(cr => cr.factors.consistency > 50) ? 1 : 0,
      subjRecords.reduce((sum, r) => sum + (r.sessions || r.streak || 0), 0),
      subjRecords.map(r => r.last_score ?? r.lastScore).filter(x => x != null),
      target,
    );
    level = capLevelByCoverage(level, head.coverage);

    subjectReadiness[subject] = {
      level,
      avgScore: head.avgScore,
      weightedScore: head.weightedScore,
      coverage: Math.round(head.coverage * 100),
      conceptCount: head.touched,
      totalConcepts,
      masteredCount: head.mastered,
      proficientCount: head.proficient,
      untouchedCount: head.untouched,
      foundation: {
        total: foundation.total,
        touched: foundation.touched,
        untouched: foundation.untouched,
        mastered: foundation.mastered,
        avgScore: foundation.avgScore,
        coverage: Math.round(foundation.coverage * 100),
      },
      concepts: head.conceptReadiness,
    };
  }

  const allScores = Object.values(subjectReadiness).map(sr => sr.avgScore);
  const coverageMastery = allScores.length ? Math.round((allScores.reduce((a, b) => a + b, 0) / allScores.length) * 10) / 10 : 0;
  const coverages = Object.values(subjectReadiness).map(sr => sr.coverage / 100);
  const overallCoverage = coverages.length ? coverages.reduce((a, b) => a + b, 0) / coverages.length : 0;

  // Repeated full-mock trend (see header formula). No full mocks →
  // confidence 0 → readiness is exactly coverageMastery; nothing invented.
  const mockEvidence = mockTrendFromHistory(options.mockHistory || []);
  const mockTerm = mockEvidence.confidence > 0
    ? mockEvidence.confidence * mockEvidence.mockTrendScore +
      (1 - mockEvidence.confidence) * coverageMastery
    : coverageMastery;
  const overallScore = Math.round((0.45 * coverageMastery + 0.55 * mockTerm) * 10) / 10;

  let overallLevel = determineLevel(
    overallScore, coverageMastery,
    Object.values(subjectReadiness).length && Object.values(subjectReadiness).every(sr => sr.level === 'TARGET_READY' || sr.level === 'READY') ? 1 : 0,
    (records || []).reduce((sum, r) => sum + (r.sessions || r.streak || 0), 0),
    (records || []).map(r => r.last_score ?? r.lastScore).filter(x => x != null),
    target,
  );
  overallLevel = capLevelByCoverage(overallLevel, overallCoverage);
  overallLevel = capLevelByMockEvidence(overallLevel, mockEvidence);

  return {
    exam,
    overallLevel,
    overallScore,
    overallCoverage: Math.round(overallCoverage * 100),
    subjectReadiness,
    components: {
      coverageMastery,
      mockTrendScore: mockEvidence.mockTrendScore,
      mockConfidence: Math.round(mockEvidence.confidence * 100) / 100,
    },
    mockEvidence,
    formula: READINESS_FORMULA,
    explanation: buildExamExplanation(overallLevel, coverageMastery, mockEvidence),
  };
}

function capLevelByMockEvidence(level, mockEvidence) {
  // Readiness claims need repeated full-mock proof, not one lucky sitting
  // and not mastery alone: <2 full mocks caps at ALMOST_READY; READY needs
  // a weighted mock average >= 300/400; TARGET_READY needs >= 3 full mocks
  // averaging >= 360/400.
  let cap = 'TARGET_READY';
  if (mockEvidence.fullMocks < 2) cap = 'ALMOST_READY';
  else if (mockEvidence.weightedAverage400 < 300) cap = 'ALMOST_READY';
  else if (mockEvidence.fullMocks < 3 || mockEvidence.weightedAverage400 < 360) cap = 'READY';
  return LEVEL_ORDER.indexOf(level) > LEVEL_ORDER.indexOf(cap) ? cap : level;
}

function buildExamExplanation(level, coverageMastery, mockEvidence) {
  const parts = [`Coverage/mastery ${coverageMastery}/100 (untouched counts as 0).`];
  if (!mockEvidence.fullMocks) {
    parts.push(mockEvidence.partialMocks
      ? `No full mock yet (${mockEvidence.partialMocks} partial mock${mockEvidence.partialMocks > 1 ? 's' : ''} do not count as /400 evidence) — readiness is coverage only and capped at Almost Ready.`
      : 'No full mock yet — readiness is coverage only and capped at Almost Ready until repeated full mocks prove it.');
  } else {
    parts.push(
      `${mockEvidence.fullMocks} full mock${mockEvidence.fullMocks > 1 ? 's' : ''}, weighted average ${mockEvidence.weightedAverage400}/400` +
      (mockEvidence.deltaFromPrevious != null
        ? ` (${mockEvidence.deltaFromPrevious >= 0 ? '+' : ''}${mockEvidence.deltaFromPrevious} vs previous).`
        : '.')
    );
    if (mockEvidence.fullMocks < 3) parts.push('Three full mocks are needed before the mock trend carries full weight.');
  }
  parts.push(`Level: ${READINESS_LEVELS[level].label}.`);
  return parts.join(' ');
}

const LEVEL_ORDER = ['NOT_READY', 'DEVELOPING', 'ALMOST_READY', 'READY', 'TARGET_READY'];
function capLevelByCoverage(level, coverage) {
  // You cannot be exam-ready on a syllabus you mostly have not touched.
  const cap = coverage < 0.5 ? 'DEVELOPING' : coverage < 0.8 ? 'ALMOST_READY' : coverage < 0.95 ? 'READY' : 'TARGET_READY';
  return LEVEL_ORDER.indexOf(level) > LEVEL_ORDER.indexOf(cap) ? cap : level;
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

function calculateConsistency(scores) {
  if (scores.length < 2) return 0;

  const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
  const variance = scores.reduce((sum, s) => sum + Math.pow(s - avg, 2), 0) / scores.length;
  const stdDev = Math.sqrt(variance);

  // Lower stdDev = higher consistency (max 15 stdDev = 0 consistency)
  return Math.max(0, 1 - stdDev / 15);
}

function calculateSpeedScore(recentResults) {
  // Pace is judged per question against the UTME budget (~40s/question
  // overall), not a generic 600s session baseline. No timing data → neutral,
  // never free credit.
  const paces = (recentResults || [])
    .map(r => r.secondsPerQuestion ?? (r.totalTime > 0 && r.total > 0 ? r.totalTime / r.total : null))
    .filter(x => x != null && x > 0);
  if (!paces.length) return 0.5;
  const avg = paces.reduce((a, b) => a + b, 0) / paces.length;
  if (avg <= 40) return 1.0;
  if (avg <= 60) return 0.8;
  if (avg <= 90) return 0.55;
  if (avg <= 120) return 0.35;
  return 0.2;
}

function calculateTargetProximity(record, target) {
  if (!target || !target.band) return 0.5;

  const targetPercent = target.band.perSubjectTarget || 75;
  const currentScore = record.last_score || 0;

  if (currentScore >= targetPercent) return 1.0;
  if (currentScore >= targetPercent * 0.8) return 0.8;
  if (currentScore >= targetPercent * 0.6) return 0.5;
  if (currentScore >= targetPercent * 0.4) return 0.3;
  return 0.1;
}

function determineLevel(score, mastery, consistency, attempts, recentScores, target) {
  // Check from highest to lowest
  const minScores = Object.entries(READINESS_LEVELS).reverse();

  for (const [level, config] of minScores) {
    if (level === 'NOT_READY') continue; // always check this last

    const meetsScore = score >= config.minScore;
    const meetsMastery = mastery >= config.minMastery;
    const meetsSimulations = attempts >= config.minSimulations;
    const meetsConsistency = consistency >= config.minConsistency;

    if (meetsScore && meetsMastery && meetsSimulations && meetsConsistency) {
      // For TARGET_READY, also require recent scores to be consistently high
      if (level === 'TARGET_READY' && recentScores.length >= 3) {
        const recentAvg = recentScores.slice(0, 5).reduce((a, b) => a + b, 0) / Math.min(5, recentScores.length);
        if (recentAvg < 80) continue; // need at least 80% average in recent tests
      }

      // For READY, require at least 3 recent tests with 70%+ average
      if (level === 'READY' && recentScores.length >= 3) {
        const recentAvg = recentScores.slice(0, 3).reduce((a, b) => a + b, 0) / 3;
        if (recentAvg < 70) continue;
      }

      return level;
    }
  }

  return 'NOT_READY';
}

function buildExplanation(level, mastery, consistency, attempts, recentScores, target) {
  const parts = [];

  switch (level) {
    case 'TARGET_READY':
      parts.push('You are consistently performing at or above your target level.');
      if (target) parts.push(`Your ${target.band?.label || 'target'} goal is within reach.`);
      parts.push('Consider harder-than-exam challenges for a safety margin.');
      break;
    case 'READY':
      parts.push('You have solid mastery and are performing well in practice.');
      parts.push('Keep doing simulations to maintain and improve consistency.');
      break;
    case 'ALMOST_READY':
      parts.push('Good progress — you understand the material but need more consistency.');
      if (consistency < 50) parts.push('Your scores vary a lot. More practice will help stabilize.');
      if (attempts < 5) parts.push('More practice attempts will help build confidence.');
      break;
    case 'DEVELOPING':
      parts.push('You\'re making progress but still have gaps to fill.');
      if (mastery < 50) parts.push('Focus on building mastery of individual concepts.');
      break;
    case 'NOT_READY':
      parts.push('This concept needs foundational work before exam-level practice.');
      if (attempts === 0) parts.push('Start with a lesson to understand the basics.');
      else if (recentScores.length && recentScores[recentScores.length - 1] < 40) parts.push('Consider relearning this concept from scratch.');
      break;
  }

  return parts.join(' ');
}
