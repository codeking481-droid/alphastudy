import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  sprintConfig, sprintStep, recordBest, bestFor,
  encodeChallengeLink, decodeChallengeParams, parseChallengeFromLocation,
  challengeOutcome, sanitizeChallengerName,
} from './challenge.js';

function fakeStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
  };
}

test('sprintConfig: 60s default, clamped, subject normalised', () => {
  assert.deepEqual(sprintConfig('Maths'), { subject: 'Mathematics', exam: 'JAMB', seconds: 60, count: 10 });
  assert.equal(sprintConfig('Physics', { count: 999 }).count, 50);
  assert.equal(sprintConfig('Nope').subject, 'Mathematics');
});

test('sprintStep: launchable practice step carrying challenge metadata', () => {
  const step = sprintStep({ subject: 'Chemistry', records: [] });
  assert.equal(step.kind, 'practice');
  assert.equal(step.subject, 'Chemistry');
  assert.ok(step.concept);
  assert.equal(step.challenge.seconds, 60);
  assert.equal(step.challenge.scoreToBeat, null);
  const weak = sprintStep({
    subject: 'Mathematics',
    records: [{ subject: 'Mathematics', concept: 'Number bases', questions_attempted: 10, attempts: 10, correct: 3, last_score: 30, sessions: 1 }],
    challenge: { subject: 'Mathematics', count: 10, scoreToBeat: 7, challenger: 'Ada' },
  });
  assert.equal(weak.concept, 'Number bases');
  assert.equal(weak.challenge.scoreToBeat, 7);
  assert.equal(weak.reason, 'friend_challenge');
});

test('personal bests: only a better score replaces the best', () => {
  const storage = fakeStorage();
  assert.equal(bestFor('Physics', storage), null);
  const first = recordBest('Physics', 6, { storage });
  assert.equal(first.isNewBest, true);
  const worse = recordBest('Physics', 4, { storage });
  assert.equal(worse.isNewBest, false);
  assert.equal(worse.best.score, 6);
  const better = recordBest('Physics', 8, { storage });
  assert.equal(better.isNewBest, true);
  assert.equal(bestFor('Physics', storage).score, 8);
  // Corrupt storage reads as no bests, never throws.
  storage.setItem('alpha_challenge_bests_v1', '{oops');
  assert.equal(bestFor('Physics', storage), null);
});

test('challenge link round-trip carries no personal data', () => {
  const url = encodeChallengeLink('https://alphastudy.example/', {
    subject: 'Mathematics', count: 10, scoreToBeat: 7, challenger: 'Ada',
  });
  assert.ok(!url.includes('@'));
  const parsed = decodeChallengeParams(url);
  assert.deepEqual(parsed, {
    subject: 'Mathematics', count: 10, seconds: 60, scoreToBeat: 7, challenger: 'Ada',
  });
  assert.deepEqual(parseChallengeFromLocation({ search: new URL(url).search }), parsed);
});

test('challenge decode rejects junk and strips emails/markup', () => {
  assert.equal(decodeChallengeParams('?subject=Mathematics'), null);
  assert.equal(decodeChallengeParams('?challenge=1&subject=Astrology'), null);
  assert.equal(decodeChallengeParams(''), null);
  assert.equal(sanitizeChallengerName('ada@example.com'), null);
  assert.equal(sanitizeChallengerName('<b>Ada</b>'), 'bAda/b');
  const clamped = decodeChallengeParams('?challenge=1&subject=Physics&count=999&beat=999&from=x%40y.com');
  assert.equal(clamped.count, 50);
  assert.equal(clamped.scoreToBeat, 50);
  assert.equal(clamped.challenger, null);
});

test('challengeOutcome: beaten / tied / short', () => {
  const c = { count: 10, scoreToBeat: 7 };
  assert.equal(challengeOutcome(8, c).result, 'beaten');
  assert.equal(challengeOutcome(7, c).result, 'tied');
  assert.equal(challengeOutcome(5, c).result, 'short');
});
