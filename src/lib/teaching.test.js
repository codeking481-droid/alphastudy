// Phase 3 teaching tests — deterministic, no AI key, fixture items only
// (these are NOT seed-bank questions; they exist to prove the shapes work).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  splitMathSegments,
  hasMath,
  buildHintLadder,
  scrubAnswerLeak,
  summarizeAssistance,
  socraticPrompts,
  normalizeQuestionItem,
  flattenEnglishSet,
  gradeQuestionSet,
  parseClozeSegments,
  clozeGapNumbers,
  formatStudentEvidence,
  buildLessonPrompt,
  buildChatTeachingRules,
  buildHintPrompt,
  buildSocraticPrompt,
  buildEnglishGenerationPrompt,
  isTutorMode,
  isStrictMode,
} from './teaching.js';
import { renderMathHtml } from './mathRender.js';

const MATHS_Q = {
  question_text: 'Solve $x^2 - 5x + 6 = 0$.',
  options: ['$x=1$ or $x=6$', '$x=2$ or $x=3$', '$x=-2$ or $x=-3$', '$x=5$ or $x=6$'],
  correct_index: 1,
  concept: 'Quadratic Equations',
  explanation:
    'Factorise: $(x-2)(x-3)=0$. Set each bracket to zero. So $x=2$ or $x=3$. The correct answer is B.',
};

// ---------- maths rendering helpers ----------

test('splitMathSegments: inline, block, plain text', () => {
  const segs = splitMathSegments('Area is $\\pi r^2$ and $$E=mc^2$$ done.');
  assert.deepEqual(segs.map((s) => s.type), ['text', 'inline', 'text', 'block', 'text']);
  assert.equal(segs[1].value, '\\pi r^2');
  assert.equal(segs[3].value, 'E=mc^2');
});

test('splitMathSegments: currency and unmatched dollars stay literal', () => {
  assert.equal(hasMath('It costs $5 and $10 total.'), false);
  assert.equal(hasMath('Price is $5'), false);
  assert.deepEqual(splitMathSegments('Pay \\$5 now'), [{ type: 'text', value: 'Pay $5 now' }]);
  assert.equal(hasMath('plain words only'), false);
});

test('renderMathHtml: KaTeX output for valid TeX, null fallback for broken TeX', () => {
  const html = renderMathHtml('\\frac{1}{2}');
  assert.ok(html.includes('katex'));
  assert.equal(renderMathHtml('\\frac{1}{'), null);
  assert.equal(renderMathHtml('\\href{javascript:alert(1)}{x}')?.includes('href="javascript:') ?? false, false);
});

// ---------- hint ladder ----------

test('hint ladder: 4 progressive levels, early levels never leak the answer', () => {
  const ladder = buildHintLadder(MATHS_Q);
  assert.equal(ladder.length, 4);
  assert.deepEqual(ladder.map((h) => h.key), ['nudge', 'method', 'partial', 'solution']);
  for (const hint of ladder.slice(0, 3)) {
    assert.ok(!hint.text.includes('$x=2$ or $x=3$'), `level ${hint.level} leaked answer: ${hint.text}`);
    assert.ok(!/correct answer is/i.test(hint.text));
  }
  assert.ok(ladder[3].text.includes('Answer: B'));
  assert.ok(ladder[1].text.toLowerCase().includes('factorise'));
});

test('hint ladder: stored hints used, thin explanation still ladders', () => {
  const stored = buildHintLadder({ ...MATHS_Q, hints: ['n1', 'm2', 'p3'] });
  assert.deepEqual(stored.slice(0, 3).map((h) => h.text), ['n1', 'm2', 'p3']);
  const thin = buildHintLadder({ question_text: 'Q?', options: ['a', 'b', 'c', 'd'], correct_index: 0, explanation: '' });
  assert.equal(thin.length, 4);
  assert.ok(thin.every((h) => h.text.trim().length > 0));
});

test('scrubAnswerLeak removes answer announcements and option text', () => {
  const out = scrubAnswerLeak('Try factorising. The correct answer is B. Roots are $x=2$ or $x=3$.', MATHS_Q);
  assert.ok(!/correct answer/i.test(out));
  assert.ok(!out.includes('$x=2$ or $x=3$'));
});

// ---------- assistance honesty ----------

test('summarizeAssistance: hint-assisted correct is not independent', () => {
  const qs = [MATHS_Q, MATHS_Q, MATHS_Q, MATHS_Q];
  const summary = summarizeAssistance(qs, [1, 1, 1, 0], {
    1: { hintLevel: 2 },
    2: { hintLevel: 4, revealed: true },
    3: { retries: 1 },
  });
  assert.equal(summary.independent_correct, 1);
  assert.equal(summary.independent_total, 1);
  assert.equal(summary.hint_assisted_count, 2);
  assert.equal(summary.hint_assisted_correct, 2);
  assert.equal(summary.revealed_count, 1);
  assert.equal(summary.per_question[0].independent_correct, true);
  assert.equal(summary.per_question[1].independent_correct, false);
});

// ---------- socratic ----------

test('socraticPrompts: format-aware, never states the answer', () => {
  const prompts = socraticPrompts(MATHS_Q, 0);
  assert.ok(prompts.length >= 3);
  assert.ok(prompts[0].includes('$x=1$ or $x=6$')); // names THEIR choice
  assert.ok(!prompts.join(' ').includes('Answer: B'));
  const cloze = socraticPrompts({ format: 'cloze', gap_number: 3, options: ['a', 'b', 'c', 'd'], correct_index: 0 }, 1);
  assert.ok(cloze.join(' ').includes('gap 3'));
});

// ---------- English formats ----------

const PASSAGE_SET = {
  passage: {
    id: 'p1',
    title: 'The Market Women',
    text: 'Adaeze arrived at the market before dawn. By sunrise, her stall was already crowded with buyers.',
  },
  questions: [
    {
      question_text: 'When did Adaeze arrive at the market?',
      options: ['At noon', 'Before dawn', 'At sunset', 'After the buyers left'],
      correct_index: 1,
      explanation: 'The passage says "before dawn"; noon/sunset contradict the text.',
    },
    {
      question_text: 'By sunrise, her stall was…',
      options: ['empty', 'closed', 'crowded with buyers', 'being built'],
      correct_index: 2,
      explanation: '"already crowded with buyers" is stated directly.',
    },
  ],
};

const CLOZE_SET = {
  cloze_text: 'She {{1}} to school early and {{2}} her bag on the desk.',
  gaps: [
    { gap_number: 1, options: ['go', 'goes', 'gone', 'going'], correct_index: 1, explanation: 'Third person singular present: goes.' },
    { gap_number: 2, options: ['put', 'puts', 'putting', 'to put'], correct_index: 0, explanation: 'Parallel past/present structure with the first verb in this fixture: put.' },
  ],
};

test('flattenEnglishSet: passage set shares passage across items', () => {
  const items = flattenEnglishSet(PASSAGE_SET, { subject: 'Use of English' });
  assert.equal(items.length, 2);
  assert.ok(items.every((q) => q.format === 'passage' && q.passage.id === 'p1' && q.passage.text.includes('Adaeze')));
});

test('flattenEnglishSet: cloze gaps become items with gap numbers', () => {
  const items = flattenEnglishSet(CLOZE_SET);
  assert.equal(items.length, 2);
  assert.deepEqual(items.map((q) => q.gap_number), [1, 2]);
  assert.ok(items.every((q) => q.format === 'cloze' && q.cloze_text.includes('{{1}}')));
  assert.deepEqual(clozeGapNumbers(CLOZE_SET.cloze_text), [1, 2]);
  const segs = parseClozeSegments(CLOZE_SET.cloze_text, 2);
  assert.equal(segs.find((s) => s.type === 'gap' && s.number === 2).active, true);
  assert.equal(segs.find((s) => s.type === 'gap' && s.number === 1).active, false);
});

test('normalizeQuestionItem: registers + novel shapes, invalid dropped', () => {
  const reg = normalizeQuestionItem({
    question_text: 'In law, a "brief" is…',
    options: ['a short letter', 'a lawyer\u2019s case document', 'a quick meeting', 'a summary'],
    correct_index: 1,
    explanation: 'Register of law.',
    format: 'registers',
    register: 'law',
  });
  assert.equal(reg.format, 'registers');
  assert.equal(reg.register, 'law');

  const novel = normalizeQuestionItem({
    question_text: 'Who narrates the extract?',
    options: ['Ada', 'Bola', 'Chidi', 'Dara'],
    correct_index: 'A',
    explanation: 'First-person narration by Ada.',
    format: 'novel',
    novel_title: 'Fixture Novel',
    context: 'I, Ada, watched the gate swing open.',
  });
  assert.equal(novel.format, 'novel');
  assert.equal(novel.novel.title, 'Fixture Novel');
  assert.equal(novel.correct_index, 0);

  // Cloze item whose gap does not exist is invalid, not repaired.
  assert.equal(normalizeQuestionItem({
    question_text: 'Gap 9?', options: ['a', 'b', 'c', 'd'], correct_index: 0,
    format: 'cloze', cloze_text: 'One {{1}} gap.', gap_number: 9,
  }), null);
  // Passage item without passage text is invalid.
  assert.equal(normalizeQuestionItem({
    question_text: 'Q?', options: ['a', 'b', 'c', 'd'], correct_index: 0, format: 'passage',
  }), null);
});

test('gradeQuestionSet: passage + cloze grading with per-format breakdown', () => {
  const items = [...flattenEnglishSet(PASSAGE_SET), ...flattenEnglishSet(CLOZE_SET)];
  const result = gradeQuestionSet(items, [1, 0, 1, 0]); // passage 1/2, cloze 2/2
  assert.equal(result.total, 4);
  assert.equal(result.correct, 3);
  assert.equal(result.score, 75);
  assert.equal(result.by_format.passage.correct, 1);
  assert.equal(result.by_format.cloze.correct, 2);
  assert.equal(result.mistakes.length, 1);
});

// ---------- modes ----------

test('tutor modes are practice-only; exam/mastery strict', () => {
  assert.equal(isTutorMode('practice'), true);
  assert.equal(isTutorMode('exam'), false);
  assert.equal(isTutorMode('quiz'), false);
  assert.equal(isTutorMode('diagnostic'), false);
  assert.equal(isStrictMode('mastery_check'), true);
});

// ---------- prompt builders ----------

test('formatStudentEvidence carries level, prerequisites, mistakes, pace', () => {
  const block = formatStudentEvidence({
    level: 'beginner',
    mastery: 35,
    prerequisites: ['Factorisation', 'Indices'],
    weakPatterns: ['sign_error'],
    pastMistakes: ['Dropped the negative sign in quadratics'],
    targetPaceSeconds: 40,
  });
  for (const needle of ['beginner', '35%', 'Factorisation', 'sign_error', 'negative sign', '40 seconds']) {
    assert.ok(block.includes(needle), `missing ${needle}`);
  }
  assert.ok(formatStudentEvidence({}).includes('true beginner'));
});

test('buildLessonPrompt mandates evidence, worked numbers, shortcut, TeX', () => {
  const prompt = buildLessonPrompt({
    concept: 'Quadratic Equations',
    subject: 'Mathematics',
    exam: 'JAMB',
    level: 'intermediate',
    prerequisites: ['Factorisation'],
    pattern: 'sign_error',
  });
  for (const needle of [
    'Quadratic Equations', 'STUDENT EVIDENCE', 'Factorisation', 'sign_error',
    'WORKED example WITH REAL NUMBERS', 'shortcut', 'elimination',
    'under 40 seconds', '$...$', '$$...$$', 'analogy', 'trap',
  ]) {
    assert.ok(prompt.includes(needle), `lesson prompt missing: ${needle}`);
  }
  const english = buildLessonPrompt({ concept: 'Cloze', subject: 'Use of English', exam: 'JAMB' });
  assert.ok(english.includes('ENGLISH-SPECIFIC'));
  assert.ok(english.includes('cloze'));
});

test('chat rules + hint/socratic/english prompts carry the teaching contract', () => {
  const rules = buildChatTeachingRules();
  assert.ok(rules.includes('worked example with real numbers'));
  assert.ok(rules.includes('Socratic'));
  assert.ok(rules.includes('not independent mastery'));

  const hint = buildHintPrompt(MATHS_Q, { concept: 'Quadratic Equations' });
  assert.ok(hint.includes('never state or imply which option is correct'));
  assert.ok(hint.includes('"hints"'));

  const socratic = buildSocraticPrompt({ question: MATHS_Q, chosenIndex: 0, thinking: 'I guessed', step: 0 });
  assert.ok(socratic.includes('Do NOT reveal the correct answer'));
  assert.ok(socratic.includes('I guessed'));

  const english = buildEnglishGenerationPrompt({ concept: 'Comprehension', count: 10 });
  for (const needle of ['passage', 'cloze', '{{1}}', 'registers', 'novel', 'gap_number', 'elimination']) {
    assert.ok(english.includes(needle), `english prompt missing: ${needle}`);
  }
});
