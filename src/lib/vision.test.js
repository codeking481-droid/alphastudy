import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  weakestAttempted, nextActionStep, oneMoreLabel, comebackCopy,
  dailyMission, roadTo398, TARGET_SCORE,
} from './vision.js';

const NOW = new Date('2026-12-14T10:00:00');
const rec = (over = {}) => ({
  exam: 'JAMB', subject: 'Mathematics', concept: 'Algebra',
  attempts: 20, correct: 10, questions_attempted: 20, sessions: 2,
  last_score: 50, streak: 0, status: 'learning', weak_patterns: [],
  mastery_score: 45, last_reviewed: '2026-12-10T10:00:00',
  next_review: '2026-12-20T10:00:00', ...over,
});

test('weakestAttempted: lowest-mastery attempted, skips untouched + mastered', () => {
  assert.equal(weakestAttempted([]), null);
  assert.equal(weakestAttempted([rec({ attempts: 0, correct: 0, questions_attempted: 0 })]), null);
  const weakest = weakestAttempted([
    rec({ concept: 'Algebra', mastery_score: 60 }),
    rec({ concept: 'Optics', subject: 'Physics', mastery_score: 25 }),
    rec({ concept: 'Trig', mastery_score: 80 }),
  ], NOW);
  assert.equal(weakest.concept, 'Optics');
  assert.equal(weakest.mastery, 25);
});

test('nextActionStep: due review gates, then weakest, then next concept', () => {
  const due = [{ ...rec({ concept: 'Cells', subject: 'Biology' }), overdueDays: 3, weak: true }];
  const step = nextActionStep([rec()], { dueReviews: due, now: NOW });
  assert.equal(step.kind, 'review');
  assert.equal(step.concept, 'Cells');
  assert.match(oneMoreLabel(step), /One more round — review Cells/);

  const practice = nextActionStep([rec()], { now: NOW });
  assert.equal(practice.kind, 'practice');
  assert.equal(practice.concept, 'Algebra');
  assert.equal(oneMoreLabel(practice), 'One more round — Algebra');

  // Fresh student: prerequisite-unlocked next concept, labelled as a start.
  const fresh = nextActionStep([], { now: NOW });
  assert.ok(fresh?.concept, 'fresh student still gets an obvious next action');
  assert.equal(fresh.kind, 'learn');
  assert.match(oneMoreLabel(fresh), /One more round — start /);

  // Excluding the just-finished concept moves forward, never dead-ends.
  const excluded = nextActionStep([rec()], { now: NOW, excludeKey: 'Mathematics::Algebra' });
  assert.ok(excluded?.concept);
  assert.notEqual(`${excluded.subject}::${excluded.concept}`, 'Mathematics::Algebra');
});

test('comebackCopy: only when reviews are due; streak only when real', () => {
  assert.equal(comebackCopy(0, 5), null);
  assert.equal(comebackCopy(1, 0), "Welcome back — 1 quick review due to lock in what you've learned.");
  assert.equal(comebackCopy(3, 4), 'Your streak is waiting — 3 quick reviews to lock it in.');
  assert.doesNotMatch(comebackCopy(2, 1), /streak/i);
});

test('dailyMission: 3 real goals, done only when records prove it', () => {
  const due = [{ ...rec({ concept: 'Cells', subject: 'Biology' }), overdueDays: 2, weak: true }];
  const mission = dailyMission([rec()], due, NOW);
  assert.equal(mission.goals.length, 3);
  assert.equal(mission.goals[0].label, 'Clear 1 due review');
  assert.equal(mission.goals[0].done, false);
  assert.equal(mission.goals[1].label, 'Practice Algebra');
  assert.equal(mission.goals[1].done, false, 'not practised today yet');
  assert.match(mission.goals[2].label, /Earn \d+ XP to Lv \d+/);
  assert.equal(mission.goals[2].done, false, 'XP goal is a plan, never auto-checked');
  assert.ok(mission.comeback);
  assert.equal(mission.step.kind, 'review');

  // Weakest practised today → that goal is provably done; no due → clear.
  const doneToday = dailyMission(
    [rec({ last_reviewed: '2026-12-14T08:30:00' })], [], NOW);
  assert.equal(doneToday.goals[0].done, true);
  assert.match(doneToday.goals[0].label, /none due/);
  assert.equal(doneToday.goals[1].done, true);
  assert.equal(doneToday.comeback, null);

  // Fresh student: honest starter mission, no fake completion of practice.
  const fresh = dailyMission([], [], NOW);
  assert.equal(fresh.goals[1].done, false);
  assert.match(fresh.goals[1].label, /^Start /);
  assert.equal(fresh.goals[2].label, 'Earn 100 XP to Lv 2');
});

test('roadTo398: rank journey position + honest readiness line', () => {
  const start = roadTo398([], null, NOW);
  assert.equal(start.target, TARGET_SCORE);
  assert.equal(start.currentRank.title, 'Foundation');
  assert.equal(start.nextRank.title, 'Builder');
  assert.equal(start.journeyProgress, 0);
  assert.equal(start.ranks[0].title, 'Foundation');
  assert.equal(start.ranks[start.ranks.length - 1].title, '398 Contender');
  assert.match(start.readinessLine, /Target 398\/400/);
  assert.equal(start.readinessScore, null, 'no readiness invented without data');

  const withReadiness = roadTo398([rec()], { overallScore: 42.4, overallLevel: 'DEVELOPING' }, NOW);
  assert.equal(withReadiness.readinessScore, 42);
  assert.match(withReadiness.readinessLine, /Readiness 42\/100 · target 398\/400/);
  assert.ok(withReadiness.journeyProgress > 0 && withReadiness.journeyProgress < 1);
});
