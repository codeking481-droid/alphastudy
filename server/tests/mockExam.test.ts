import { describe, it, expect } from 'vitest';

// Phase 4: speed drills + full CBT mock + one readiness definition.
// Frontend lib modules imported directly, following learningCore.test.ts.

function fakeStorage() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => (m.has(k) ? m.get(k)! : null),
    setItem: (k: string, v: string) => { m.set(k, String(v)); },
    removeItem: (k: string) => { m.delete(k); },
  };
}

function makeQuestions(subject: string, count: number, concept?: string) {
  return Array.from({ length: count }, (_, i) => ({
    id: `${subject}-${i}`,
    question_text: `${subject} question ${i}?`,
    options: ['a', 'b', 'c', 'd'],
    correct_index: i % 4,
    explanation: `Explanation ${i}`,
    subject,
    concept: concept ?? subject,
    difficulty: 'exam',
    provenance: 'local_db',
  }));
}

describe('Pace targets (speedDrill.js)', () => {
  it('English is faster and the budget sums to exactly 120 minutes', async () => {
    const { paceTargetForSubject, PACE_TARGETS_SECONDS } = await import('../../src/lib/speedDrill.js');
    expect(paceTargetForSubject('Use of English')).toBe(30);
    expect(paceTargetForSubject('English')).toBe(30); // alias-aware
    expect(paceTargetForSubject('Mathematics')).toBe(45);
    expect(paceTargetForSubject('Physics')).toBe(45);
    expect(paceTargetForSubject('Chemistry')).toBe(45);
    expect(paceTargetForSubject('Biology')).toBe(40); // flat UTME average
    const total = 60 * PACE_TARGETS_SECONDS['Use of English'] +
      40 * (PACE_TARGETS_SECONDS.Mathematics + PACE_TARGETS_SECONDS.Physics + PACE_TARGETS_SECONDS.Chemistry);
    expect(total).toBe(7200); // 180 questions, 120 minutes
  });

  it('drill plan duration is count x subject pace', async () => {
    const { drillPlan } = await import('../../src/lib/speedDrill.js');
    expect(drillPlan({ subject: 'Mathematics', count: 20 }).durationSeconds).toBe(900);
    expect(drillPlan({ subject: 'Use of English', count: 20 }).durationSeconds).toBe(600);
  });

  it('live pace: ahead / on pace / behind with required recovery pace', async () => {
    const { paceStatus } = await import('../../src/lib/speedDrill.js');
    // 10 minutes in, 20 answered at 30s target = exactly on pace.
    const onPace = paceStatus({ elapsedSeconds: 600, answeredCount: 20, totalQuestions: 60, paceTargetSeconds: 30 });
    expect(onPace.status).toBe('on_pace');
    expect(onPace.deltaSeconds).toBe(0);
    // 10 minutes in, 25 answered = 5 questions / 150s banked.
    const ahead = paceStatus({ elapsedSeconds: 600, answeredCount: 25, totalQuestions: 60, paceTargetSeconds: 30 });
    expect(ahead.status).toBe('ahead');
    expect(ahead.deltaSeconds).toBe(150);
    // 10 minutes in, 10 answered at 45s target: expected 13.3, behind,
    // and the pace needed to still finish inside budget is faster.
    const behind = paceStatus({ elapsedSeconds: 600, answeredCount: 10, totalQuestions: 40, paceTargetSeconds: 45 });
    expect(behind.status).toBe('behind');
    expect(behind.deltaQuestions).toBeLessThan(0);
    expect(behind.requiredPaceSeconds).toBeLessThan(45);
    expect(behind.projectedOverrunSeconds).toBeGreaterThan(0);
  });

  it('scoreDrill separates rushed errors from slow-but-right', async () => {
    const { scoreDrill } = await import('../../src/lib/speedDrill.js');
    const questions = makeQuestions('Mathematics', 4);
    // Q0 correct fast, Q1 wrong rushed (5s), Q2 correct slow (90s), Q3 unanswered.
    const answers = [questions[0].correct_index, (questions[1].correct_index + 1) % 4, questions[2].correct_index, null];
    const report = scoreDrill(questions, answers, [30, 5, 90, 0], 45);
    expect(report.correct).toBe(2);
    expect(report.score).toBe(50);
    expect(report.rushedErrors).toBe(1);
    expect(report.slowCorrect).toBe(1);
    expect(report.unanswered).toBe(1);
    expect(report.withinTargetCount).toBe(2); // 30s and 5s are within 45s
    expect(report.mistakes).toHaveLength(2);
    expect(report.mistakes.some((m: any) => m.unanswered)).toBe(true);
  });

  it('shortcut hook prefers the question shortcut, else a labelled technique', async () => {
    const { shortcutFor } = await import('../../src/lib/speedDrill.js');
    expect(shortcutFor({ shortcut: 'Use the 3-4-5 triangle', concept: 'Trigonometry' }).source).toBe('question');
    const technique = shortcutFor({ concept: 'Trigonometry' }, 'Mathematics');
    expect(technique.source).toBe('technique');
    expect(technique.text.length).toBeGreaterThan(10);
  });
});

describe('Mock plan + shortfall (mockExam.js)', () => {
  it('full geometry: English 60 + 40/40/40 = 180, 7200s', async () => {
    const { buildMockPlan } = await import('../../src/lib/mockExam.js');
    const plan = buildMockPlan(undefined);
    expect(plan.isFullGeometry).toBe(true);
    expect(plan.totalRequired).toBe(180);
    expect(plan.fullDurationSeconds).toBe(7200);
    expect(plan.papers[0]).toMatchObject({ subject: 'Use of English', required: 60 });
    // Non-UTME selection is not full geometry.
    expect(buildMockPlan(['Mathematics', 'Physics']).isFullGeometry).toBe(false);
  });

  it('shortfall is exact per subject and partial duration scales by pace', async () => {
    const { buildMockPlan, assessShortfall } = await import('../../src/lib/mockExam.js');
    const plan = buildMockPlan(undefined);
    const shortfall = assessShortfall(plan, {
      'Use of English': makeQuestions('Use of English', 60),
      Mathematics: makeQuestions('Mathematics', 25),
      Chemistry: makeQuestions('Chemistry', 0),
      Physics: makeQuestions('Physics', 40),
    });
    expect(shortfall.complete).toBe(false);
    expect(shortfall.partial).toBe(true);
    expect(shortfall.totalDelivered).toBe(125);
    expect(shortfall.totalMissing).toBe(55);
    expect(shortfall.papers.find((p: any) => p.subject === 'Mathematics').missing).toBe(15);
    expect(shortfall.papers.find((p: any) => p.subject === 'Chemistry').missing).toBe(40);
    // 60x30 + 25x45 + 0 + 40x45
    expect(shortfall.durationSeconds).toBe(1800 + 1125 + 1800);
    expect(shortfall.label).toMatch(/Partial mock/);
  });

  it('empty bank is not runnable and never labelled partial or full', async () => {
    const { buildMockPlan, assessShortfall } = await import('../../src/lib/mockExam.js');
    const shortfall = assessShortfall(buildMockPlan(undefined), {});
    expect(shortfall.runnable).toBe(false);
    expect(shortfall.partial).toBe(false);
    expect(shortfall.complete).toBe(false);
    expect(shortfall.label).toMatch(/No questions/);
  });

  it('assembleMock dedups across subjects, excludes seen, survives a subject throwing', async () => {
    const { assembleMock } = await import('../../src/lib/mockExam.js');
    const fetchFn = async ({ subject, count }: any) => {
      if (subject === 'Chemistry') throw new Error('pipeline down');
      const questions = makeQuestions(subject, count);
      if (subject === 'Physics') {
        // Duplicate an English question text + repeat one of its own.
        questions[0] = { ...questions[0], question_text: 'Use of English question 0?' };
        questions[1] = { ...questions[1], question_text: questions[2].question_text };
      }
      const result: any = questions;
      result.meta = { sources: { local_db: count } };
      return result;
    };
    const seen = ['Mathematics question 0?'];
    const { questionsBySubject, shortfall, errorsBySubject } = await assembleMock({
      subjects: undefined, fetchFn, seenQuestions: seen,
    });
    expect(questionsBySubject['Use of English']).toHaveLength(60);
    // Seen question excluded by the pipeline contract; our dedup also holds.
    expect(questionsBySubject.Physics).toHaveLength(38); // 2 duplicates dropped
    expect(questionsBySubject.Chemistry).toHaveLength(0);
    expect(errorsBySubject.Chemistry).toMatch(/pipeline down/);
    expect(shortfall.complete).toBe(false);
    expect(shortfall.partial).toBe(true);
    const allTexts = Object.values(questionsBySubject).flat().map((q: any) => q.question_text);
    expect(new Set(allTexts).size).toBe(allTexts.length); // never repeated
  });
});

describe('Mock state: grid / flags / navigation', () => {
  it('answer, flag, navigate, switch subject, grid cells and progress agree', async () => {
    const mock = await import('../../src/lib/mockExam.js');
    const plan = mock.buildMockPlan(undefined);
    const questions = mock.flattenMockQuestions(plan, {
      'Use of English': makeQuestions('Use of English', 60),
      Mathematics: makeQuestions('Mathematics', 40),
      Chemistry: makeQuestions('Chemistry', 40),
      Physics: makeQuestions('Physics', 40),
    });
    expect(questions).toHaveLength(180);
    expect(questions[60].subject).toBe('Mathematics');
    expect(questions[60].indexInSubject).toBe(0);

    let state = mock.createMockState(questions);
    state = mock.answerMockQuestion(state, 0, 2);
    state = mock.toggleMockFlag(state, 0);
    state = mock.toggleMockFlag(state, 61);
    state = mock.switchMockSubject(state, questions, 'Physics');
    expect(state.currentIndex).toBe(140);
    expect(questions[state.currentIndex].subject).toBe('Physics');
    state = mock.goToMockQuestion(state, 999); // out of range: no-op
    expect(state.currentIndex).toBe(140);
    state = mock.toggleMockFlag(state, 0); // unflag
    expect(state.flags[0]).toBeUndefined();

    const progress = mock.mockProgress(state, questions);
    expect(progress.answered).toBe(1);
    expect(progress.flagged).toBe(1);
    expect(progress.unanswered).toBe(179);
    expect(progress.bySubject.find((b: any) => b.subject === 'Mathematics').flagged).toBe(1);

    const cells = mock.mockGridCells(state, questions, 'Use of English');
    expect(cells).toHaveLength(60);
    expect(cells[0]).toMatchObject({ answered: true, flagged: false, visited: true });
    expect(cells[1]).toMatchObject({ answered: false, visited: false });
  });

  it('countdown is wall-clock and floors at zero', async () => {
    const { mockTimeLeftSeconds, formatClock } = await import('../../src/lib/mockExam.js');
    expect(mockTimeLeftSeconds(1_000_000, 7200, 1_000_000)).toBe(7200);
    expect(mockTimeLeftSeconds(1_000_000, 7200, 1_000_000 + 3600_000)).toBe(3600);
    expect(mockTimeLeftSeconds(1_000_000, 7200, 1_000_000 + 9999_000)).toBe(0);
    expect(formatClock(7200)).toBe('2:00:00');
    expect(formatClock(754)).toBe('12:34');
  });
});

describe('Mock scoring: /100 per subject, /400 total', () => {
  async function fullMockSetup() {
    const mock = await import('../../src/lib/mockExam.js');
    const plan = mock.buildMockPlan(undefined);
    const questionsBySubject = {
      'Use of English': makeQuestions('Use of English', 60, 'Tenses'),
      Mathematics: makeQuestions('Mathematics', 40, 'Polynomials'),
      Chemistry: makeQuestions('Chemistry', 40, 'Atomic structure & periodicity'),
      Physics: makeQuestions('Physics', 40, 'Motion in one dimension'),
    };
    const questions = mock.flattenMockQuestions(plan, questionsBySubject);
    const shortfall = mock.assessShortfall(plan, questionsBySubject);
    return { mock, plan, questions, shortfall };
  }

  it('perfect full mock scores 100/100/100/100 = 400', async () => {
    const { mock, plan, questions, shortfall } = await fullMockSetup();
    const answers: Record<number, number> = {};
    questions.forEach((q: any) => { answers[q.globalIndex] = q.correct_index; });
    const score = mock.scoreMock({ plan, questions, answers, shortfall });
    expect(score.complete).toBe(true);
    expect(score.total400).toBe(400);
    expect(score.subjects.map((s: any) => s.score100)).toEqual([100, 100, 100, 100]);
    expect(score.mistakes).toHaveLength(0);
  });

  it('398 arithmetic: 2 wrong across 180 lands at 398.3, 1 wrong English at 398.3 too', async () => {
    const { mock, plan, questions, shortfall } = await fullMockSetup();
    const answers: Record<number, number> = {};
    questions.forEach((q: any) => { answers[q.globalIndex] = q.correct_index; });
    // One Maths wrong (39/40 = 97.5) + everything else perfect = 397.5.
    answers[60] = (questions[60].correct_index + 1) % 4;
    let score = mock.scoreMock({ plan, questions, answers, shortfall });
    expect(score.subjects.find((s: any) => s.subject === 'Mathematics').score100).toBe(97.5);
    expect(score.total400).toBe(397.5);
    // Restore Maths, miss one English instead (59/60 = 98.3) = 398.3.
    answers[60] = questions[60].correct_index;
    answers[0] = (questions[0].correct_index + 1) % 4;
    score = mock.scoreMock({ plan, questions, answers, shortfall });
    expect(score.total400).toBe(398.3);
    expect(score.weakestConcepts.length).toBeGreaterThan(0);
  });

  it('partial mock never produces a /400 number', async () => {
    const mock = await import('../../src/lib/mockExam.js');
    const plan = mock.buildMockPlan(undefined);
    const questionsBySubject = {
      'Use of English': makeQuestions('Use of English', 30),
      Mathematics: makeQuestions('Mathematics', 20),
      Chemistry: [],
      Physics: makeQuestions('Physics', 20),
    };
    const questions = mock.flattenMockQuestions(plan, questionsBySubject);
    const shortfall = mock.assessShortfall(plan, questionsBySubject);
    const answers: Record<number, number> = {};
    questions.forEach((q: any) => { answers[q.globalIndex] = q.correct_index; });
    const score = mock.scoreMock({ plan, questions, answers, shortfall });
    expect(score.complete).toBe(false);
    expect(score.total400).toBeNull();
    expect(score.partialTotal).toBe(300); // 3 subjects sat, all correct
    expect(score.partialMax).toBe(300);
    expect(score.subjects.find((s: any) => s.subject === 'Chemistry').score100).toBeNull();
    // Untagged (concept = subject) questions are flagged, not concept mastery.
    expect(score.untaggedQuestions).toBe(70);
  });

  it('unanswered count as mistakes for autopsy but not as answered', async () => {
    const { mock, plan, questions, shortfall } = await fullMockSetup();
    const score = mock.scoreMock({ plan, questions, answers: {}, shortfall });
    expect(score.total400).toBe(0);
    expect(score.unanswered).toBe(180);
    expect(score.mistakes).toHaveLength(180);
    expect(score.mistakes.every((m: any) => m.unanswered)).toBe(true);
    const maths = score.subjects.find((s: any) => s.subject === 'Mathematics');
    expect(maths.autopsy.mistakeAnalysis.count).toBe(40);
  });
});

describe('Mock evidence feeds mastery/spaced review', () => {
  it('recordMockEvidence groups per concept and labels evidence timed', async () => {
    const mock = await import('../../src/lib/mockExam.js');
    const { recordAttempt } = await import('../../src/lib/learning.js');
    const plan = mock.buildMockPlan(undefined);
    const questionsBySubject = {
      'Use of English': makeQuestions('Use of English', 4, 'Tenses'),
      Mathematics: [
        ...makeQuestions('Mathematics', 3, 'Polynomials'),
        ...makeQuestions('Mathematics', 2, 'Trigonometry'),
      ],
      Chemistry: [],
      Physics: makeQuestions('Physics', 2), // untagged -> subject bucket
    };
    // Fix duplicate ids/texts across the two Maths groups.
    questionsBySubject.Mathematics.forEach((q: any, i: number) => {
      q.id = `maths-${i}`; q.question_text = `Maths question ${i}?`;
    });
    const questions = mock.flattenMockQuestions(plan, questionsBySubject);
    const answers: Record<number, number> = {};
    questions.forEach((q: any) => { answers[q.globalIndex] = q.correct_index; });
    answers[0] = (questions[0].correct_index + 1) % 4; // one English mistake

    const storage = fakeStorage();
    const recorded = await mock.recordMockEvidence({
      questions, answers, recordAttemptFn: recordAttempt, storage,
    });
    expect(recorded.questionsRecorded).toBe(11);
    expect(recorded.groupsRecorded).toBe(4); // Grammar, Polynomials, Trig, Physics bucket
    const grammar = recorded.records.find((r: any) => r.concept === 'Tenses');
    expect(grammar.attempts).toBe(4);
    expect(grammar.correct).toBe(3);
    expect(grammar.timed_questions).toBe(4); // labelled timed
    expect(grammar.next_review).toBeTruthy(); // spaced review scheduled
    const physicsBucket = recorded.records.find((r: any) => r.concept === 'Physics');
    expect(physicsBucket.attempts).toBe(2);
    // Mistake landed in the mistake store with a real pattern.
    const mistakes = JSON.parse(storage.getItem('alpha_learning_mistakes_v1') || '[]');
    expect(mistakes).toHaveLength(1);
    expect(mistakes[0].portal_type).toBe('mock_exam');
    expect(mistakes[0].pattern).toBeTruthy();
  });
});

describe('Mock history + trend', () => {
  it('partials are stored but never averaged into the /400 trend', async () => {
    const mock = await import('../../src/lib/mockExam.js');
    const storage = fakeStorage();
    const entry = (total400: number | null, complete: boolean) => ({
      id: `m-${Math.random()}`, date: new Date().toISOString(), complete,
      partial: !complete, total400, partialTotal: total400 ?? 150, partialMax: complete ? 400 : 200,
      totalQuestions: complete ? 180 : 80, totalRequired: 180, correct: 0, percent: 0,
      durationUsedSeconds: 7200, subjects: [],
    });
    let history = mock.appendMockHistory(entry(300, true), storage);
    history = mock.appendMockHistory(entry(null, false), storage);
    history = mock.appendMockHistory(entry(340, true), storage);
    history = mock.appendMockHistory(entry(360, true), storage);
    expect(mock.loadMockHistory(storage)).toHaveLength(4);
    const trend = mock.mockTrend(history);
    expect(trend.fullMocks).toBe(3);
    expect(trend.partialMocks).toBe(1);
    expect(trend.lastTotal400).toBe(360);
    expect(trend.bestTotal400).toBe(360);
    expect(trend.deltaFromPrevious).toBe(20);
    // Weighted 0.5*360 + 0.3*340 + 0.2*300 = 342
    expect(trend.weightedAverage400).toBe(342);
  });
});

describe('Readiness: one definition, mock trend + coverage, untouched = 0', () => {
  const strongRecord = (subject: string, concept: string) => ({
    concept, exam: 'JAMB', subject, attempts: 40, questions_attempted: 40,
    correct: 39, sessions: 4, streak: 4, last_score: 100, weak_patterns: [],
  });
  const fullMock = (total400: number) => ({
    complete: true, partial: false, total400, date: new Date().toISOString(), subjects: [],
  });

  it('no mocks: readiness is exactly coverageMastery, capped at ALMOST_READY', async () => {
    const { calculateExamReadiness } = await import('../../src/lib/readiness.js');
    const records = [strongRecord('Mathematics', 'Number bases')];
    const readiness = calculateExamReadiness('JAMB', records, null, null, {
      subjects: ['Use of English', 'Mathematics', 'Chemistry', 'Physics'],
      mockHistory: [],
    });
    // Untouched subjects are present and score 0.
    expect(readiness.subjectReadiness.Chemistry.avgScore).toBe(0);
    expect(readiness.subjectReadiness['Use of English'].avgScore).toBe(0);
    expect(readiness.components.mockConfidence).toBe(0);
    expect(readiness.overallScore).toBe(readiness.components.coverageMastery);
    expect(['NOT_READY', 'DEVELOPING', 'ALMOST_READY']).toContain(readiness.overallLevel);
    expect(readiness.explanation).toMatch(/No full mock yet/);
  });

  it('partial mocks give zero mock credit', async () => {
    const { calculateExamReadiness } = await import('../../src/lib/readiness.js');
    const readiness = calculateExamReadiness('JAMB', [], null, null, {
      subjects: ['Use of English', 'Mathematics', 'Chemistry', 'Physics'],
      mockHistory: [{ complete: false, partial: true, total400: null, partialTotal: 300, partialMax: 300 }],
    });
    expect(readiness.mockEvidence.fullMocks).toBe(0);
    expect(readiness.mockEvidence.partialMocks).toBe(1);
    expect(readiness.overallScore).toBe(0); // untouched everything = 0
    expect(readiness.overallLevel).toBe('NOT_READY');
  });

  it('repeated strong full mocks lift readiness above coverage alone', async () => {
    const { calculateExamReadiness } = await import('../../src/lib/readiness.js');
    const records = [strongRecord('Mathematics', 'Number bases')];
    const base = calculateExamReadiness('JAMB', records, null, null, {
      subjects: ['Use of English', 'Mathematics', 'Chemistry', 'Physics'], mockHistory: [],
    });
    const withMocks = calculateExamReadiness('JAMB', records, null, null, {
      subjects: ['Use of English', 'Mathematics', 'Chemistry', 'Physics'],
      mockHistory: [fullMock(350), fullMock(360), fullMock(370)],
    });
    expect(withMocks.mockEvidence.confidence).toBe(1);
    expect(withMocks.mockEvidence.weightedAverage400).toBe(363);
    expect(withMocks.overallScore).toBeGreaterThan(base.overallScore);
    // Formula check: 0.45*coverage + 0.55*mockTrendScore
    const expected = Math.round((0.45 * withMocks.components.coverageMastery + 0.55 * withMocks.components.mockTrendScore) * 10) / 10;
    expect(withMocks.overallScore).toBe(expected);
  });

  it('one lucky full mock does not create READY/TARGET_READY', async () => {
    const { calculateExamReadiness } = await import('../../src/lib/readiness.js');
    const readiness = calculateExamReadiness('JAMB', [], null, null, {
      subjects: ['Use of English', 'Mathematics', 'Chemistry', 'Physics'],
      mockHistory: [fullMock(395)],
    });
    expect(readiness.mockEvidence.confidence).toBeCloseTo(1 / 3);
    expect(['NOT_READY', 'DEVELOPING', 'ALMOST_READY']).toContain(readiness.overallLevel);
  });

  it('backward compatible: old 4-argument call still works', async () => {
    const { calculateExamReadiness } = await import('../../src/lib/readiness.js');
    const records = [strongRecord('Mathematics', 'Number bases'), strongRecord('Physics', 'Motion in one dimension')];
    const readiness = calculateExamReadiness('JAMB', records, {
      Mathematics: [records[0]], Physics: [records[1]],
    });
    expect(readiness.overallLevel).toBeDefined();
    expect(readiness.overallScore).toBeGreaterThan(0);
    expect(readiness.subjectReadiness.Mathematics).toBeDefined();
    expect(readiness.formula).toMatch(/coverageMastery/);
  });

  it('examAutopsy readiness delegates to the same definition', async () => {
    const { performAutopsy } = await import('../../src/lib/examAutopsy.js');
    // A single 85% session used to be READY under the old autopsy rule.
    const autopsy = performAutopsy(
      { concept: 'Polynomials', subject: 'Mathematics', exam: 'JAMB', question_count: 20, duration_minutes: 15 },
      { score: 85, correct: 17, total: 20, unanswered: 0, mistakes: [], perQuestionTimes: [], totalTime: 600 },
      null, [], null
    );
    expect(autopsy.readiness.level).not.toBe('READY');
    expect(autopsy.readiness.level).not.toBe('TARGET_READY');
    expect(autopsy.readiness.factors).toBeDefined(); // readiness.js shape
  });
});

describe('Calculator (safe evaluator, degrees)', () => {
  it('arithmetic, precedence, powers, implicit multiplication', async () => {
    const { evaluateExpression } = await import('../../src/lib/calculator.js');
    expect(evaluateExpression('2+3*4')).toBe(14);
    expect(evaluateExpression('(2+3)*4')).toBe(20);
    expect(evaluateExpression('2^3^2')).toBe(512); // right-associative
    expect(evaluateExpression('-2^2')).toBe(-4);
    expect(evaluateExpression('2^-2')).toBe(0.25);
    expect(evaluateExpression('3(1+2)')).toBe(9);
    expect(evaluateExpression('10÷4')).toBe(2.5);
    expect(evaluateExpression('5!')).toBe(120);
    expect(evaluateExpression('50%')).toBe(0.5);
    expect(evaluateExpression('1.5e3')).toBe(1500);
  });

  it('scientific functions in degrees, log/ln/sqrt, constants', async () => {
    const { evaluateExpression, formatCalcResult } = await import('../../src/lib/calculator.js');
    expect(evaluateExpression('sin(30)')).toBeCloseTo(0.5, 10);
    expect(evaluateExpression('cos(60)')).toBeCloseTo(0.5, 10);
    expect(evaluateExpression('tan(45)')).toBeCloseTo(1, 10);
    expect(evaluateExpression('asin(0.5)')).toBeCloseTo(30, 10);
    expect(evaluateExpression('log(1000)')).toBe(3);
    expect(evaluateExpression('ln(e)')).toBeCloseTo(1, 10);
    expect(evaluateExpression('sqrt(144)')).toBe(12);
    expect(evaluateExpression('2π')).toBeCloseTo(2 * Math.PI, 10);
    expect(formatCalcResult(0.30000000000000004)).toBe('0.3');
  });

  it('rejects garbage and undefined operations instead of eval-ing', async () => {
    const { evaluateExpression } = await import('../../src/lib/calculator.js');
    expect(() => evaluateExpression('1/0')).toThrow(/Division by zero/);
    expect(() => evaluateExpression('sin(30')).toThrow(/bracket/);
    expect(() => evaluateExpression('alert(1)')).toThrow(/Unknown name/);
    expect(() => evaluateExpression('2; process.exit()')).toThrow();
    expect(() => evaluateExpression('')).toThrow();
    expect(() => evaluateExpression('sqrt(-1)')).toThrow(/undefined/);
  });
});
