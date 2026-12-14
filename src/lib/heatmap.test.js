import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildHeatmap, heatmapStatusForRecord, heatmapSubjectSummaries } from './heatmap.js';
import { getConceptsForSubject } from './curriculum.js';

const rec = (over = {}) => ({
  exam: 'JAMB', subject: 'Mathematics', concept: 'Number bases',
  attempts: 20, correct: 20, questions_attempted: 20, sessions: 3,
  last_score: 100, streak: 3, status: 'mastered', weak_patterns: [],
  last_reviewed: new Date().toISOString(),
  ...over,
});

test('heatmapStatusForRecord: five honest bands', () => {
  assert.equal(heatmapStatusForRecord(null), 'not_started');
  assert.equal(heatmapStatusForRecord(rec({ questions_attempted: 0, attempts: 0, correct: 0, status: 'not_started' })), 'not_started');
  assert.equal(heatmapStatusForRecord(rec()), 'mastered');
  assert.equal(heatmapStatusForRecord(rec({ correct: 17, last_score: 85 })), 'proficient');
  assert.equal(heatmapStatusForRecord(rec({ correct: 14, questions_attempted: 20, attempts: 20, last_score: 70, sessions: 2 })), 'familiar');
  assert.equal(heatmapStatusForRecord(rec({ correct: 2, questions_attempted: 4, attempts: 4, last_score: 50, sessions: 1 })), 'attempted');
  // A collapsed recent session is attempted/needs-review, never familiar.
  assert.equal(heatmapStatusForRecord(rec({ correct: 18, last_score: 30 })), 'attempted');
});

test('buildHeatmap: every concept is a cell, % mastered uses full denominator', () => {
  const total = getConceptsForSubject('JAMB', 'Mathematics').length;
  const map = buildHeatmap([rec()], { subject: 'Mathematics' });
  assert.equal(map.total, total);
  assert.equal(map.counts.mastered, 1);
  assert.equal(map.counts.not_started, total - 1);
  assert.equal(map.pctMastered, Math.round((1 / total) * 100));
  assert.equal(map.started, 1);
  const cell = map.topics.flatMap((t) => t.cells).find((c) => c.name === 'Number bases');
  assert.equal(cell.status, 'mastered');
  assert.equal(cell.questions, 20);
  assert.equal(cell.accuracy, 100);
});

test('buildHeatmap: empty/unknown input never throws or inflates', () => {
  const map = buildHeatmap(null, { subject: 'Physics' });
  assert.ok(map.total > 0);
  assert.equal(map.pctMastered, 0);
  assert.equal(buildHeatmap([], { subject: 'Nope' }).total, 0);
});

test('heatmapSubjectSummaries: one row per focus subject', () => {
  const rows = heatmapSubjectSummaries([rec()]);
  assert.equal(rows.length, 4);
  const maths = rows.find((r) => r.subject === 'Mathematics');
  assert.equal(maths.mastered, 1);
  assert.ok(rows.every((r) => r.total > 0));
});
