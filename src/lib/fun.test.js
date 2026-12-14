import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  studyXp, levelForXp, levelUpBetween, bestStreak, statusCounts,
  subjectProgress, funSummary, shouldCelebrateSession, shouldCelebrateMock,
  scoreHeadline, correctLine, celebrate, RANKS,
} from './fun.js';

const rec = (over = {}) => ({
  exam: 'JAMB', subject: 'Mathematics', concept: 'Algebra',
  attempts: 20, correct: 16, questions_attempted: 20, sessions: 3,
  last_score: 85, streak: 2, status: 'learning', weak_patterns: [],
  ...over,
});

test('studyXp: 10 per correct + 20 per session, derived from records', () => {
  assert.equal(studyXp([]), 0);
  assert.equal(studyXp(null), 0);
  assert.equal(studyXp([rec()]), 16 * 10 + 3 * 20);
  assert.equal(studyXp([rec(), rec({ concept: 'Geometry', correct: 5, sessions: 1 })]),
    220 + 70);
  // Object map shape (cache) works too.
  assert.equal(studyXp({ a: rec() }), 220);
});

test('studyXp: legacy inflated records cannot farm XP', () => {
  // correct > attempts (old sessions-vs-questions mismatch): correct is
  // capped at the estimated question count by normalizeEvidence.
  const legacy = rec({ attempts: 2, correct: 50, questions_attempted: null, sessions: 0, streak: 2, last_score: 50 });
  const xp = studyXp([legacy]);
  assert.ok(xp <= 100 * 10 + 2 * 20, `legacy XP ${xp} must stay bounded by estimated evidence`);
});

test('level curve: Foundation → 398 Contender, progress within level', () => {
  assert.equal(RANKS[0].title, 'Foundation');
  assert.equal(RANKS[RANKS.length - 1].title, '398 Contender');
  const start = levelForXp(0);
  assert.equal(start.level, 1);
  assert.equal(start.progress, 0);
  assert.equal(start.xpForNextLevel, 100);
  const mid = levelForXp(175); // halfway through level 2 (100→250)
  assert.equal(mid.level, 2);
  assert.equal(mid.title, 'Builder');
  assert.equal(mid.progress, 0.5);
  assert.equal(mid.xpForNextLevel, 75);
  const max = levelForXp(99999);
  assert.equal(max.title, '398 Contender');
  assert.equal(max.isMax, true);
  assert.equal(max.progress, 1);
  assert.equal(levelForXp(-50).level, 1);
});

test('levelUpBetween only fires on a real boundary cross', () => {
  assert.equal(levelUpBetween(90, 99), null);
  assert.equal(levelUpBetween(90, 100).level, 2);
  assert.equal(levelUpBetween(500, 300), null);
});

test('bestStreak: strongest concept streak, labelled by concept', () => {
  assert.deepEqual(bestStreak([]), { streak: 0, concept: null, subject: null });
  const best = bestStreak([
    rec({ concept: 'Algebra', streak: 2 }),
    rec({ concept: 'Optics', subject: 'Physics', streak: 5 }),
    rec({ concept: 'Acids', subject: 'Chemistry', streak: 3 }),
  ]);
  assert.equal(best.streak, 5);
  assert.equal(best.concept, 'Optics');
  assert.equal(best.subject, 'Physics');
});

test('statusCounts: mastered/proficient derived from evidence, not stored status', () => {
  const mastered = rec({
    attempts: 40, correct: 39, questions_attempted: 40, sessions: 3,
    last_score: 95, streak: 3, status: 'learning',
    timed_questions: 40, timed_correct: 39,
    next_review: new Date(Date.now() + 86400000).toISOString(),
  });
  const proficient = rec({ concept: 'Geometry', correct: 17, last_score: 80 });
  const weak = rec({ concept: 'Trig', correct: 6, last_score: 30 });
  const counts = statusCounts([mastered, proficient, weak]);
  assert.equal(counts.mastered, 1);
  assert.equal(counts.proficient, 1);
  assert.equal(counts.needsReview, 1);
  assert.equal(counts.total, 3);
});

test('subjectProgress averages mastery over started topics only', () => {
  const subjects = subjectProgress([
    rec(),
    rec({ concept: 'Geometry', correct: 20, last_score: 100, streak: 3 }),
    rec({ subject: 'Physics', concept: 'Optics', correct: 10, last_score: 50 }),
    rec({ subject: 'Chemistry', concept: 'Acids', attempts: 0, correct: 0, questions_attempted: 0, sessions: 0 }),
  ]);
  assert.deepEqual(subjects.map((s) => s.subject), ['Mathematics', 'Physics']);
  assert.equal(subjects[0].topics, 2);
  assert.ok(subjects[0].averageMastery > 0 && subjects[0].averageMastery <= 100);
});

test('funSummary bundles HUD data; empty records are a fresh start', () => {
  const empty = funSummary([]);
  assert.equal(empty.xp, 0);
  assert.equal(empty.level.title, 'Foundation');
  assert.equal(empty.hasStarted, false);
  const s = funSummary([rec()]);
  assert.equal(s.hasStarted, true);
  assert.equal(s.correct, 16);
  assert.equal(s.sessions, 3);
  assert.equal(s.streak.streak, 2);
});

test('celebration gates: session ≥80% of a real set only', () => {
  assert.equal(shouldCelebrateSession(80, 10), true);
  assert.equal(shouldCelebrateSession(79, 10), false);
  assert.equal(shouldCelebrateSession(100, 0), false);
});

test('celebration gates: first mock never celebrates, PB/delta does', () => {
  const trend = (over) => ({
    fullMocks: 1, deltaFromPrevious: null, lastTotal400: 300, bestTotal400: 300, ...over,
  });
  assert.equal(shouldCelebrateMock(trend()), false, 'first mock');
  assert.equal(shouldCelebrateMock(trend({ fullMocks: 2, deltaFromPrevious: 12 })), true);
  assert.equal(shouldCelebrateMock(trend({ fullMocks: 3, deltaFromPrevious: -5, lastTotal400: 295 })), false);
  assert.equal(shouldCelebrateMock(trend({ fullMocks: 3, deltaFromPrevious: 0 })), true, 'tied PB');
  assert.equal(shouldCelebrateMock(null), false);
});

test('microcopy: headlines honest by band, praise rotates with combo', () => {
  assert.match(scoreHeadline(95), /398/);
  assert.match(scoreHeadline(85), /Strong/);
  assert.match(scoreHeadline(30), /fix/);
  assert.notEqual(correctLine(1), correctLine(2));
  assert.match(correctLine(3), /Three in a row/);
  assert.match(correctLine(6), /6 in a row/);
  assert.match(correctLine(0, true), /help/);
});

test('celebrate no-ops safely without a browser / with reduced motion', async () => {
  assert.equal(await celebrate('session'), false);
  assert.equal(await celebrate('levelup', { reducedMotion: true }), false);
});
