// Deterministic scoring + mistake-pattern inference (no AI here).

export function scoreAttempt(questions, answers) {
  let correct = 0;
  const mistakes = [];
  let answered = 0;
  questions.forEach((q, i) => {
    const a = answers[i];
    if (a !== undefined && a !== null) {
      answered++;
      if (a === q.correct_index) correct++;
      else mistakes.push({ question: q, student: a, correct: q.correct_index });
    }
  });
  const unanswered = questions.length - answered;
  return {
    total: questions.length,
    correct,
    unanswered,
    score: questions.length ? Math.round((correct / questions.length) * 100) : 0,
    mistakes,
  };
}

export { inferPattern } from './report.js';
// UTME scoring: each subject is /100, the four subjects total /400 —
// regardless of question count (English 60, other subjects 40).
export function utmeSubjectScore(correct, total) {
  if (!total) return 0;
  return Math.round((correct / total) * 1000) / 10; // one decimal, e.g. 99.5
}

export function utmeTotalScore(subjectScores = []) {
  const scores = subjectScores.filter((s) => typeof s === "number");
  return {
    total: Math.round(scores.reduce((sum, s) => sum + s, 0) * 10) / 10,
    maxTotal: 400,
    subjectsCounted: scores.length,
    complete: scores.length >= 4,
  };
}
