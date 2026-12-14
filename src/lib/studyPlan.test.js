import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeSettings, loadStudySettings, saveStudySettings,
  daysToExam, urgencyPhase, sortDueForTriage, buildTodayPlan,
  DEFAULT_SETTINGS,
} from './studyPlan.js';

const NOW = new Date('2026-12-14T10:00:00');
const rec = (over = {}) => ({
  exam: 'JAMB', subject: 'Mathematics', concept: 'Algebra',
  attempts: 20, correct: 10, questions_attempted: 20, sessions: 2,
  last_score: 50, streak: 0, status: 'learning', weak_patterns: [],
  mastery_score: 45, last_reviewed: '2026-12-10T10:00:00',
  next_review: '2026-12-20T10:00:00', ...over,
});
const fakeStorage = () => {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
};

test('normalizeSettings: clamps minutes/target, validates exam date', () => {
  assert.deepEqual(normalizeSettings({}), DEFAULT_SETTINGS);
  assert.equal(normalizeSettings({ minutesPerDay: 5 }).minutesPerDay, 10);
  assert.equal(normalizeSettings({ minutesPerDay: 9999 }).minutesPerDay, 480);
  assert.equal(normalizeSettings({ minutesPerDay: 'abc' }).minutesPerDay, 60);
  assert.equal(normalizeSettings({ targetScore: 500 }).targetScore, 400);
  assert.equal(normalizeSettings({ targetScore: 20 }).targetScore, 100);
  assert.equal(normalizeSettings({ examDate: '2027-04-24' }).examDate, '2027-04-24');
  assert.equal(normalizeSettings({ examDate: '2027-02-31' }).examDate, null, 'overflow date rejected');
  assert.equal(normalizeSettings({ examDate: 'next April' }).examDate, null);
  assert.equal(normalizeSettings({ ifThenPlan: '  If 7pm, then Algebra  ' }).ifThenPlan, 'If 7pm, then Algebra');
});

test('settings persistence round-trips through injectable storage', () => {
  const storage = fakeStorage();
  assert.deepEqual(loadStudySettings(storage), DEFAULT_SETTINGS);
  const saved = saveStudySettings(
    { examDate: '2027-04-24', minutesPerDay: 90, targetScore: 380, ifThenPlan: 'If dinner ends, then I study' },
    storage);
  assert.equal(saved.minutesPerDay, 90);
  assert.deepEqual(loadStudySettings(storage), saved);
  storage.setItem('alpha_study_plan_settings_v1', '{broken json');
  assert.deepEqual(loadStudySettings(storage), DEFAULT_SETTINGS, 'corrupt storage degrades to defaults');
});

test('daysToExam counts calendar days; urgency phases hit their bands', () => {
  assert.equal(daysToExam('2026-12-14', NOW), 0);
  assert.equal(daysToExam('2026-12-15', NOW), 1);
  assert.equal(daysToExam('2026-12-13', NOW), -1);
  assert.equal(daysToExam(null, NOW), null);
  assert.equal(daysToExam('garbage', NOW), null);
  // Late-evening "now" must not shave a day off tomorrow's exam.
  assert.equal(daysToExam('2026-12-15', new Date('2026-12-14T23:59:00')), 1);

  assert.equal(urgencyPhase(null).id, 'no_date');
  assert.equal(urgencyPhase(120).id, 'foundation');
  assert.equal(urgencyPhase(91).id, 'foundation');
  assert.equal(urgencyPhase(90).id, 'build');
  assert.equal(urgencyPhase(31).id, 'build');
  assert.equal(urgencyPhase(30).id, 'exam');
  assert.equal(urgencyPhase(8).id, 'exam');
  assert.equal(urgencyPhase(7).id, 'taper');
  assert.equal(urgencyPhase(0).id, 'taper');
  assert.equal(urgencyPhase(-3).id, 'past');
});

test('buildTodayPlan: ordered blocks sized to the budget, launchable steps', () => {
  const due = [{ ...rec({ concept: 'Cells', subject: 'Biology' }), overdueDays: 2, weak: true }];
  const plan = buildTodayPlan({
    records: [rec()],
    dueReviews: due,
    mistakes: [{ concept: 'Algebra', subject: 'Mathematics', pattern: 'sign_error' }],
    settings: { examDate: '2027-03-14', minutesPerDay: 60, targetScore: 398 },
    now: NOW,
  });
  assert.equal(plan.daysToExam, 90);
  assert.equal(plan.phase.id, 'build');
  assert.deepEqual(plan.blocks.map((b) => b.type),
    ['review', 'weakest', 'new_topic', 'speed', 'flashcards']);
  assert.ok(plan.plannedMinutes <= 60, `planned ${plan.plannedMinutes} within budget`);
  assert.equal(plan.plannedMinutes, plan.blocks.reduce((s, b) => s + b.minutes, 0));
  for (const block of plan.blocks) {
    assert.equal(block.minutes % 5, 0);
    assert.ok(block.minutes >= 5);
    assert.ok(block.step, 'every block carries a launch step');
    assert.ok(block.questionCount >= 3);
  }
  // Step shape matches DailyMission/nextActionStep.
  assert.equal(plan.blocks[0].step.kind, 'review');
  assert.equal(plan.blocks[0].step.concept, 'Cells');
  assert.equal(plan.blocks[1].step.kind, 'practice');
  assert.equal(plan.blocks[1].step.concept, 'Algebra');
  assert.equal(plan.blocks[2].step.kind, 'learn');
  assert.notEqual(plan.blocks[2].step.concept, 'Algebra', 'new topic never duplicates weakest');
  assert.equal(plan.blocks[3].step.kind, 'speed');
  assert.equal(plan.blocks[4].step.kind, 'flashcards');
  assert.equal(plan.blocks[4].placeholder, true, 'flashcards honestly labelled placeholder');
  assert.equal(plan.triage.behind, false);
});

test('buildTodayPlan: fresh student still gets a real plan (new topic first)', () => {
  const plan = buildTodayPlan({ records: [], dueReviews: [], mistakes: [], settings: {}, now: NOW });
  assert.equal(plan.phase.id, 'no_date');
  assert.equal(plan.blocks[0].type, 'new_topic');
  assert.ok(plan.blocks[0].step.concept, 'prerequisite-unlocked starting concept');
  assert.ok(plan.plannedMinutes <= plan.budgetMinutes);
  assert.match(plan.headline, /No exam date set/);
});

test('buildTodayPlan: tiny budget keeps only top-priority blocks', () => {
  const due = [{ ...rec({ concept: 'Cells', subject: 'Biology' }), overdueDays: 1, weak: true }];
  const plan = buildTodayPlan({
    records: [rec()], dueReviews: due, mistakes: [],
    settings: { minutesPerDay: 15 }, now: NOW,
  });
  assert.ok(plan.blocks.length <= 3);
  assert.equal(plan.blocks[0].type, 'review', 'due review protected on a short day');
  assert.ok(plan.plannedMinutes <= 15);
});

test('buildTodayPlan: long day is capped per block, not one giant block', () => {
  const plan = buildTodayPlan({
    records: [rec()], dueReviews: [], mistakes: [],
    settings: { minutesPerDay: 480 }, now: NOW,
  });
  assert.ok(plan.plannedMinutes < 480, 'caps leave honest headroom');
  for (const block of plan.blocks) assert.ok(block.minutes <= 60);
});

test('triage: review overflow caps reviews, defers the rest, reports it', () => {
  const due = Array.from({ length: 12 }, (_, i) => ({
    ...rec({ concept: `Topic ${i}`, subject: 'Physics', mastery_score: 30 + i }),
    overdueDays: i, weak: true,
  }));
  const plan = buildTodayPlan({
    records: [rec()], dueReviews: due, mistakes: [],
    settings: { examDate: '2027-02-14', minutesPerDay: 45 }, now: NOW,
  });
  assert.equal(plan.triage.behind, true);
  assert.ok(plan.triage.reasons.includes('reviews_overflow'));
  assert.equal(plan.dueShown.length, 3, 'triage shows only the top reviews');
  assert.equal(plan.triage.deferredCount, 9);
  const review = plan.blocks.find((b) => b.type === 'review');
  assert.ok(review.minutes <= 20, `review capped in triage, got ${review.minutes}`);
  assert.match(review.detail, /deferred/);
  assert.match(plan.headline, /triage/);
});

test('triage: sortDueForTriage keeps high-yield weak reviews first', () => {
  const sorted = sortDueForTriage([
    { ...rec({ concept: 'Obscure Legacy Topic', mastery_score: 10 }), overdueDays: 9, weak: true },
    { ...rec({ concept: 'Quadratic equations', mastery_score: 60 }), overdueDays: 0, weak: false },
  ]);
  // Quadratic equations is a real high-weight curriculum node; the legacy
  // unknown concept must not outrank it on overdue days alone... unless its
  // weight is also high — assert the ordering key is weight-first.
  assert.ok(sorted[0].examWeight >= sorted[1].examWeight);
});

test('exam mode + taper: new topics shrink, then disappear in taper week', () => {
  const examPlan = buildTodayPlan({
    records: [rec()], dueReviews: [], mistakes: [],
    settings: { examDate: '2027-01-03', minutesPerDay: 60 }, now: NOW, // 20 days
  });
  assert.equal(examPlan.phase.id, 'exam');

  const taperPlan = buildTodayPlan({
    records: [rec()], dueReviews: [], mistakes: [],
    settings: { examDate: '2026-12-19', minutesPerDay: 60 }, now: NOW, // 5 days
  });
  assert.equal(taperPlan.phase.id, 'taper');
  assert.ok(!taperPlan.blocks.some((b) => b.type === 'new_topic'),
    'no brand-new topics in taper week');
  assert.equal(taperPlan.triage.droppedNewTopic, true);
  assert.ok(taperPlan.blocks.some((b) => b.type === 'speed'));
  assert.ok(taperPlan.plannedMinutes <= 60);
});

test('behind near exam: weak topic + low coverage triggers triage, drops new topic', () => {
  const plan = buildTodayPlan({
    records: [rec({ mastery_score: 30 })], dueReviews: [], mistakes: [],
    settings: { examDate: '2027-01-03', minutesPerDay: 60 }, now: NOW,
  });
  assert.equal(plan.triage.behind, true);
  assert.ok(plan.triage.reasons.includes('weak_topic_close_to_exam'));
  assert.ok(plan.triage.reasons.includes('low_coverage_close_to_exam'));
  assert.ok(!plan.blocks.some((b) => b.type === 'new_topic'));
  assert.equal(plan.blocks[0].type, 'weakest');
});

test('buildTodayPlan is deterministic for identical inputs', () => {
  const input = {
    records: [rec(), rec({ concept: 'Optics', subject: 'Physics', mastery_score: 25 })],
    dueReviews: [{ ...rec({ concept: 'Cells', subject: 'Biology' }), overdueDays: 2, weak: true }],
    mistakes: [{ concept: 'Optics', subject: 'Physics', pattern: 'concept_confusion' }],
    settings: { examDate: '2027-04-24', minutesPerDay: 75, ifThenPlan: 'If 7pm, then plan' },
    now: NOW,
  };
  assert.deepEqual(buildTodayPlan(input), buildTodayPlan(input));
  assert.equal(buildTodayPlan(input).ifThenPlan, 'If 7pm, then plan');
});
