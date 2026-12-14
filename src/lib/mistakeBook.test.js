import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyMistake, groupMistakes, mistakeInsight,
  buildRetryQueue, retryStep, ERROR_TYPE_IDS,
} from './mistakeBook.js';

const NOW = new Date('2026-12-14T10:00:00');
const mistake = (over = {}) => ({
  concept: 'Algebra', subject: 'Mathematics', exam: 'JAMB',
  question_text: 'Solve for x: 2x + 3 = 11',
  student_answer: '3', correct_answer: '4',
  pattern: 'concept_confusion', portal_type: 'practice',
  date: '2026-12-12T10:00:00', ...over,
});

test('classifyMistake maps persisted patterns onto notebook types', () => {
  assert.equal(classifyMistake(mistake({ pattern: 'concept_confusion' })), 'concept');
  assert.equal(classifyMistake(mistake({ pattern: 'formula_confusion' })), 'method');
  assert.equal(classifyMistake(mistake({ pattern: 'sign_error' })), 'calculation');
  assert.equal(classifyMistake(mistake({ pattern: 'misreading' })), 'misread');
  assert.equal(classifyMistake(mistake({ errorType: 'time' })), 'time');
  assert.equal(classifyMistake(null), 'concept');
});

test('classifyMistake: confidence evidence beats pattern (guess/confident)', () => {
  assert.equal(classifyMistake(mistake({ confidence: 'guessing', pattern: 'sign_error' })), 'guess');
  assert.equal(classifyMistake(mistake({ guessed: true })), 'guess');
  assert.equal(classifyMistake(mistake({ confidence: 'sure', pattern: 'formula_confusion' })), 'confident');
  assert.equal(classifyMistake(mistake({ confidence: 'unsure', pattern: 'sign_error' })), 'calculation',
    'unsure carries no verdict — pattern decides');
});

test('classifyMistake: time only with timed evidence', () => {
  assert.equal(classifyMistake(mistake({
    student_answer: '', portal_type: 'mock_exam', pattern: 'concept_confusion',
  })), 'time', 'unanswered in a mock is the clock');
  assert.equal(classifyMistake(mistake({ timedOut: true })), 'time');
  assert.equal(classifyMistake(mistake({ timeSpentSec: 140, portal_type: 'quiz' })), 'time');
  assert.equal(classifyMistake(mistake({ timeSpentSec: 140, portal_type: 'practice' })), 'concept',
    'slow untimed practice is thinking, not time pressure');
  assert.equal(classifyMistake(mistake({ student_answer: '', portal_type: 'practice' })), 'concept',
    'skipped in practice is not assumed to be time or a guess');
});

test('classifyMistake heuristics: NOT trap, numeric near-miss, formula pick', () => {
  assert.equal(classifyMistake(mistake({
    question_text: 'Which of the following is NOT a prime number?',
    student_answer: '7', correct_answer: '9',
  })), 'misread');
  assert.equal(classifyMistake(mistake({ student_answer: '-4', correct_answer: '4' })), 'calculation');
  assert.equal(classifyMistake(mistake({ student_answer: '40', correct_answer: '4' })), 'calculation', 'x10 slip');
  assert.equal(classifyMistake(mistake({ student_answer: '24', correct_answer: '42' })), 'calculation', 'digit swap');
  assert.equal(classifyMistake(mistake({
    question_text: 'What is the formula for the area of a circle?',
    student_answer: '2πr', correct_answer: 'πr^2',
  })), 'method');
  // gradeQuestionSet shape: question object + option indices.
  assert.equal(classifyMistake({
    concept: 'Algebra', subject: 'Mathematics',
    question: { question_text: 'x + 1 = 5', options: ['3', '4', '-4'] },
    student: 2, correct: 1,
  }), 'calculation');
});

test('groupMistakes: counts, shares, concepts, deterministic order', () => {
  const { total, groups, topType } = groupMistakes([
    mistake({ pattern: 'sign_error' }),
    mistake({ pattern: 'sign_error', concept: 'Optics', subject: 'Physics' }),
    mistake({ pattern: 'misreading' }),
    mistake({ confidence: 'sure' }),
    null,
  ]);
  assert.equal(total, 4);
  assert.equal(topType, 'calculation');
  assert.equal(groups[0].count, 2);
  assert.equal(groups[0].share, 0.5);
  assert.equal(groups[0].concepts.length, 2);
  for (const g of groups) assert.ok(ERROR_TYPE_IDS.includes(g.type));
  assert.deepEqual(groupMistakes([]), { total: 0, groups: [], topType: null });
});

test('mistakeInsight: null when empty, honest when small, names top leak', () => {
  assert.equal(mistakeInsight([]), null);
  assert.match(mistakeInsight([mistake()]), /too few to name a pattern/);
  const insight = mistakeInsight([
    mistake({ pattern: 'sign_error' }),
    mistake({ pattern: 'sign_error' }),
    mistake({ pattern: 'sign_error' }),
    mistake({ pattern: 'misreading' }),
  ]);
  assert.match(insight, /calculation slip/i);
  assert.match(insight, /3 of 4 mistakes \(75%\)/);
  assert.match(insight, /mostly in Algebra/);
});

test('buildRetryQueue: due first, confident first, mixed concepts, deduped', () => {
  const queue = buildRetryQueue([
    mistake({ concept: 'Algebra', question_text: 'q1', date: '2026-12-14T09:00:00' }), // fresh
    mistake({ concept: 'Algebra', question_text: 'q2', confidence: 'sure', date: '2026-12-10T10:00:00' }),
    mistake({ concept: 'Optics', subject: 'Physics', question_text: 'q3', date: '2026-12-11T10:00:00' }),
    mistake({ concept: 'Algebra', question_text: 'q4', date: '2026-12-09T10:00:00' }),
    mistake({ concept: 'Algebra', question_text: 'q2', confidence: 'sure', date: '2026-12-10T10:00:00' }), // dupe
  ], { now: NOW });
  assert.equal(queue.length, 4, 'identical question deduped');
  assert.equal(queue[0].errorType, 'confident', 'confident-wrong retries first');
  assert.equal(queue[0].due, true);
  assert.equal(queue[queue.length - 1].due, false, 'fresh mistake queues last');
  // Mixed: no two same-concept picks back to back while alternatives exist.
  for (let i = 1; i < queue.length - 1; i++) {
    assert.notEqual(queue[i].concept, queue[i - 1].concept);
  }
  assert.equal(queue[0].step.kind, 'practice');
  assert.equal(queue[0].step.reason, 'mistake_retry');
  assert.equal(queue[0].step.concept, 'Algebra');

  assert.equal(buildRetryQueue([mistake(), mistake({ question_text: 'other' })], { limit: 1, now: NOW }).length, 1);
  assert.deepEqual(buildRetryQueue([], { now: NOW }), []);
});

test('retryStep: overall head, or head of one error type', () => {
  const mistakes = [
    mistake({ pattern: 'sign_error', concept: 'Algebra' }),
    mistake({ pattern: 'misreading', concept: 'Optics', subject: 'Physics' }),
  ];
  assert.equal(retryStep(mistakes, { now: NOW }).concept, 'Optics',
    'misread outranks calculation in retry priority');
  const calc = retryStep(mistakes, { type: 'calculation', now: NOW });
  assert.equal(calc.concept, 'Algebra');
  assert.equal(calc.errorType, 'calculation');
  assert.equal(retryStep([], { now: NOW }), null);
});
