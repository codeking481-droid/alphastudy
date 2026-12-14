import { analyzeAllReasoning, getReasoningMasteryMultiplier } from "./reasoning.js";

// Mistake-pattern inference. Patterns are constrained to the persisted enum
// (sign_error | formula_confusion | misreading | concept_confusion), but each
// label now needs real evidence — the old heuristics fired formula_confusion
// on any question containing "solve" and misreading on any "not", so almost
// every mistake was mislabelled (audit §5). concept_confusion is the honest
// residual when no stronger signal exists, not a hardcoded default.
export function inferPattern(mistake) {
  if (!mistake) return "concept_confusion";
  if (mistake.pattern && mistake.pattern !== "concept_confusion") return mistake.pattern;
  const q = mistake.question || {};
  const text = String(q.question_text || q.questionText || "");
  const lower = text.toLowerCase();
  const opts = q.options || [];
  const student = mistake.student;
  const correct = mistake.correct;
  const studentText = typeof student === "number" ? String(opts[student] ?? "") : String(student ?? "");
  const correctText = typeof correct === "number" ? String(opts[correct] ?? "") : String(correct ?? "");

  // sign_error: numeric options identical except for sign. Strong evidence.
  const stripSign = (s) => s.replace(/[\s,]/g, "").replace(/^[-+]/, "").replace(/[-+]/g, "");
  const sNum = stripSign(studentText);
  const cNum = stripSign(correctText);
  if (sNum && cNum && sNum === cNum && /\d/.test(sNum) &&
      (studentText.includes("-") !== correctText.includes("-"))) {
    return "sign_error";
  }

  // misreading: only when the negation is the trap — emphasised NOT/EXCEPT,
  // or the classic "which of the following is not/except" phrasing. A plain
  // "not" buried in a stem is not evidence the student misread it.
  if (/\b(NOT|EXCEPT|NEVER|LEAST)\b/.test(text) ||
      /which of the following is (not|except)|all of the following except|is not (true|correct)/i.test(text)) {
    return "misreading";
  }

  // formula_confusion: the question actually demands recalling/applying a
  // formula AND the chosen option looks like a formula variant (operators /
  // variables / powers), i.e. the student picked a wrong-formula distractor
  // rather than a wrong number.
  const formulaDemand = /\b(formula|derive|expression for|equation of|law of|theorem)\b/i.test(text) ||
    (/\b(solve|calculate|find|evaluate)\b/i.test(text) && /[=^√π]|x\^|sin|cos|tan|log/i.test(text));
  const formulaLikeOption = /[=^√π]|sin|cos|tan|log/i.test(studentText) ||
    (/\b[xy]\b/i.test(studentText) && /[+\-*/^=]/.test(studentText));
  if (formulaDemand && formulaLikeOption) return "formula_confusion";

  return "concept_confusion";
}

// Deterministic, evidence-based report. Alpha narrates from this — never invents it.
export function buildEvidenceReport(config, result, prevRecord) {
  const patterns = {};
  (result.mistakes || []).forEach((m) => {
    const p = m.pattern || inferPattern(m);
    patterns[p] = (patterns[p] || 0) + 1;
  });
  const topPatterns = Object.entries(patterns)
    .sort((a, b) => b[1] - a[1])
    .map(([pattern, count]) => ({ pattern, count }));

  const times = result.perQuestionTimes || [];
  const avgTime = times.length ? times.reduce((a, b) => a + b, 0) / times.length : 0;
  const perQuestionBudget = config.duration_minutes
    ? (config.duration_minutes * 60) / (config.question_count || 1)
    : 0;
  const timeProblem = perQuestionBudget > 0 && avgTime > perQuestionBudget * 1.5;

  const improvement = prevRecord && prevRecord.last_score != null
    ? result.score - prevRecord.last_score
    : null;

  const readyForHarder =
    result.score >= 80 &&
    topPatterns.length === 0 &&
    (result.unanswered || 0) === 0 &&
    !timeProblem;

  const confidence = result.confidence != null ? result.confidence : null;
  let knowledgeState = null;
  if (confidence != null) {
    const confident = confidence >= 4;
    const didWell = result.score >= 70;
    knowledgeState = confident && didWell
      ? "strong"
      : confident && !didWell
      ? "dangerous_misconception"
      : !confident && didWell
      ? "fragile"
      : "needs_teaching";
  }

  // ── Reasoning analysis ──────────────────────────────────────────────
  let reasoningAnalysis = null;
  const reasoningData = result.reasoningData || {};
  if (Object.keys(reasoningData).length > 0) {
    // Build question results for reasoning analysis
    const questionResults = [];
    for (const [idx, data] of Object.entries(reasoningData)) {
      const i = parseInt(idx);
      const q = (config.questions || [])[i] || {};
      const selectedAnswer = result.mistakes?.find(m => m.question?.question_text === q.question_text)
        ? result.mistakes.find(m => m.question?.question_text === q.question_text).student
        : (result.selectedAnswers || [])[i];
      const correctAnswer = q.correct_index;
      const isCorrect = selectedAnswer === correctAnswer;

      questionResults.push({
        questionIndex: i,
        question: q,
        reasoning: data.transcript || "",
        selectedAnswer: selectedAnswer,
        correctAnswer: correctAnswer,
        isCorrect: isCorrect,
        reasoningRequired: data.required || false,
      });
    }
    reasoningAnalysis = analyzeAllReasoning(questionResults);
  }

  const report = {
    score: result.score,
    correct: result.correct,
    total: result.total,
    unanswered: result.unanswered || 0,
    concepts: [config.concept],
    patterns: topPatterns,
    calibrationLine: result.calibrationLine || null,
    avgTimeSec: Math.round(avgTime),
    timeProblem,
    improvement,
    readyForHarder,
    confidence,
    knowledgeState,
    assessmentMode: result.assessmentMode || config.assessmentMode || 'practice',
  };

  // Attach reasoning analysis if available
  if (reasoningAnalysis) {
    report.reasoningAnalysis = reasoningAnalysis;
    report.understandingLevel = reasoningAnalysis.understandingLevel;
    report.reasoningScore = reasoningAnalysis.reasoningScore;
    report.misconceptionsDetected = reasoningAnalysis.misconceptionCount;
    report.guessCount = reasoningAnalysis.guessCount;
    report.reasoningSummary = reasoningAnalysis.summary;
  }

  return report;
}