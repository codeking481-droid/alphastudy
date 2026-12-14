import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildJourney, journeyNextStep } from './journey.js';
import { getSubjectsForExam, validateCurriculum } from './curriculum.js';

const rec = (exam, subject, concept, extra = {}) => ({
  exam, subject, concept, status: 'practiced', mastery_score: 90,
  questions_attempted: 12, attempts: 12, correct: 11, sessions: 2,
  last_score: 92, last_attempted: new Date().toISOString(), ...extra,
});

test('WAEC graph: 9 subjects, valid, JAMB-only nodes absent, WAEC gaps present', () => {
  assert.deepEqual(getSubjectsForExam('WAEC'),
    ['Use of English', 'Mathematics', 'Physics', 'Chemistry', 'Biology', 'Economics', 'Government', 'Geography', 'Agricultural Science']);
  assert.equal(validateCurriculum('WAEC').ok, true);
  assert.equal(validateCurriculum('JAMB').ok, true);
  const eng = buildJourney([], { exam: 'WAEC', subject: 'Use of English' });
  const names = eng.topics.flatMap((t) => t.nodes.map((n) => n.name));
  assert.ok(names.some((n) => /Letter writing/.test(n)));
  assert.ok(!names.some((n) => /Prescribed novel/.test(n)));
  assert.equal(eng.subjectLabel, 'English Language');
  const jambEng = buildJourney([], { exam: 'JAMB', subject: 'Use of English' });
  assert.ok(!jambEng.topics.flatMap((t) => t.nodes).some((n) => /Letter writing/.test(n.name)));
});

test('journey states: locked/available, resume is first available, honest %', () => {
  const j = buildJourney([], { exam: 'WAEC', subject: 'Biology' });
  assert.ok(j.totals.total >= 70);
  assert.equal(j.totals.pctProficient, 0);
  assert.equal(j.resume.concept, 'Characteristics of living things');
  assert.equal(j.resume.nextStage, 'lesson');
  const flat = j.topics.flatMap((t) => t.nodes);
  assert.equal(flat[0].state, 'available');
  assert.ok(flat.some((n) => n.state === 'locked' && n.blockers.length > 0));
});

test('evidence is track-scoped: JAMB record does not move WAEC journey', () => {
  const records = [rec('JAMB', 'Biology', 'Characteristics of living things')];
  const waec = buildJourney(records, { exam: 'WAEC', subject: 'Biology' });
  assert.equal(waec.totals.started, 0);
  const jamb = buildJourney(records, { exam: 'JAMB', subject: 'Biology' });
  assert.ok(jamb.totals.started >= 1);
});

test('theory/practical nodes cap at proficient, never mastered', () => {
  const strong = rec('WAEC', 'Use of English', 'Letter writing (formal & informal)', {
    status: 'mastered', mastery_score: 99, questions_attempted: 30, attempts: 30,
    correct: 30, sessions: 3, last_score: 100,
  });
  const j = buildJourney([strong], { exam: 'WAEC', subject: 'Use of English' });
  const node = j.topics.flatMap((t) => t.nodes).find((n) => /Letter writing/.test(n.name));
  assert.equal(node.state, 'proficient');
  assert.equal(node.nextStage, 'review');
});

test('chaining: lesson->practice->mastery_check / relearn / resume', () => {
  const cfg = {
    exam: 'WAEC', subject: 'Biology', concept: 'Photosynthesis',
    journey: { exam: 'WAEC', subject: 'Biology', conceptId: 'bio.photosynthesis', stage: 'lesson' },
  };
  assert.equal(journeyNextStep({ cfg, result: { learned: true }, records: [] }).kind, 'practice');
  const practiceCfg = { ...cfg, journey: { ...cfg.journey, stage: 'practice' } };
  assert.equal(journeyNextStep({ cfg: practiceCfg, result: { score: 85 }, records: [] }).kind, 'mastery_check');
  assert.equal(journeyNextStep({ cfg: practiceCfg, result: { score: 40 }, records: [] }).kind, 'learn');
  const checkCfg = { ...cfg, journey: { ...cfg.journey, stage: 'mastery_check' } };
  const next = journeyNextStep({ cfg: checkCfg, result: { score: 95 }, records: [] });
  assert.ok(next && next.concept !== 'Photosynthesis');
  assert.equal(journeyNextStep({ cfg: {}, result: { score: 95 }, records: [] }), null);
});
