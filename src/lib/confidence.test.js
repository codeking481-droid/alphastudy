import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  isConfidenceMode, normalizeConfidenceLevel, recordConfidence,
  loadConfidenceLog, clearConfidenceLog, calibrationStats, calibrationLine,
  CONFIDENCE_CAP,
} from './confidence.js';

const fakeStorage = () => {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
};
const entry = (level, correct, over = {}) => ({
  level, correct, concept: 'Algebra', subject: 'Mathematics', ...over,
});

test('isConfidenceMode: practice/quiz yes, mock/exam/timed modes never', () => {
  for (const mode of ['practice', 'quiz', 'review', 'mistake_clinic', 'lesson']) {
    assert.equal(isConfidenceMode(mode), true, mode);
  }
  for (const mode of ['mock_exam', 'exam', 'mastery_check', 'diagnostic', 'speed_drill', undefined, null, '']) {
    assert.equal(isConfidenceMode(mode), false, String(mode));
  }
  assert.equal(isConfidenceMode({ assessmentMode: 'practice', portal: 'mock_exam' }), false,
    'portal type vetoes even a practice label');
  assert.equal(isConfidenceMode({ assessmentMode: 'quiz' }), true);
});

test('normalizeConfidenceLevel only accepts the three levels', () => {
  assert.equal(normalizeConfidenceLevel('Sure'), 'sure');
  assert.equal(normalizeConfidenceLevel(' guessing '), 'guessing');
  assert.equal(normalizeConfidenceLevel('unsure'), 'unsure');
  assert.equal(normalizeConfidenceLevel('very sure'), null);
  assert.equal(normalizeConfidenceLevel(null), null);
});

test('recordConfidence persists, caps, and rejects untagged/invalid', () => {
  const storage = fakeStorage();
  assert.equal(recordConfidence({ level: null, correct: true }, { storage }), null);
  assert.equal(recordConfidence({ level: 'sure' }, { storage }), null, 'correct must be boolean');
  assert.equal(loadConfidenceLog(storage).length, 0);

  const saved = recordConfidence(entry('sure', false), { storage, now: new Date('2026-12-14T10:00:00') });
  assert.equal(saved.level, 'sure');
  assert.equal(saved.correct, false);
  assert.equal(loadConfidenceLog(storage).length, 1);

  for (let i = 0; i < CONFIDENCE_CAP + 25; i++) {
    recordConfidence(entry('unsure', i % 2 === 0, { concept: `C${i}` }), { storage });
  }
  const log = loadConfidenceLog(storage);
  assert.equal(log.length, CONFIDENCE_CAP, 'log capped, newest kept');
  assert.equal(log[log.length - 1].concept, `C${CONFIDENCE_CAP + 24}`);

  clearConfidenceLog(storage);
  assert.equal(loadConfidenceLog(storage).length, 0);
  storage.setItem('alpha_confidence_log_v1', 'not json');
  assert.deepEqual(loadConfidenceLog(storage), [], 'corrupt storage degrades to empty');
});

test('calibrationStats: per-level accuracy, confident-wrong, honest nulls', () => {
  const stats = calibrationStats([
    entry('sure', true), entry('sure', true), entry('sure', false),
    entry('unsure', true), entry('unsure', false),
    entry('guessing', false),
  ]);
  assert.equal(stats.total, 6);
  assert.equal(stats.byLevel.sure.total, 3);
  assert.equal(stats.byLevel.sure.correct, 2);
  assert.ok(Math.abs(stats.byLevel.sure.accuracy - 2 / 3) < 1e-9);
  assert.equal(stats.confidentWrong.length, 1);
  assert.ok(Math.abs(stats.confidentWrongRate - 1 / 3) < 1e-9);
  assert.equal(stats.guessingCorrect, 0);
  assert.ok(stats.brier > 0 && stats.calibrationScore < 100);

  const empty = calibrationStats([]);
  assert.equal(empty.total, 0);
  assert.equal(empty.byLevel.sure.accuracy, null, 'no data is null, never fake 0%');
  assert.equal(empty.confidentWrongRate, null);
  assert.equal(empty.verdict, 'insufficient_data');
  assert.equal(calibrationLine(empty), null, 'no line without data');
});

test('verdicts: overconfident / underconfident / well calibrated / small sample', () => {
  const over = calibrationStats([
    ...Array.from({ length: 4 }, () => entry('sure', true)),
    ...Array.from({ length: 6 }, () => entry('sure', false)),
  ]);
  assert.equal(over.verdict, 'overconfident');
  assert.match(calibrationLine(over), /Sure, you were right 4\/10 \(40%\)/);
  assert.match(calibrationLine(over), /slow down/i);

  const under = calibrationStats([
    ...Array.from({ length: 5 }, () => entry('guessing', true)),
    entry('guessing', false),
  ]);
  assert.equal(under.verdict, 'underconfident');

  const good = calibrationStats([
    ...Array.from({ length: 9 }, () => entry('sure', true)),
    entry('sure', false),
    ...Array.from({ length: 3 }, () => entry('guessing', false)),
    entry('guessing', true),
  ]);
  assert.equal(good.verdict, 'well_calibrated');
  assert.match(calibrationLine(good), /9\/10 \(90%\)/);

  const small = calibrationStats([entry('sure', false), entry('sure', true)]);
  assert.equal(small.verdict, 'insufficient_data', 'two answers name no verdict');
  assert.match(calibrationLine(small), /1\/2 \(50%\)/);
});

test('calibrationLine accepts raw entries and reports guessing luck honestly', () => {
  const line = calibrationLine([entry('guessing', true), entry('guessing', false)]);
  assert.match(line, /1 of your 2 guesses landed/);
  assert.match(line, /still need work/);
});
