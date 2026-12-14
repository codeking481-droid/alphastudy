// alphaEngine pure-logic tests: chat role mapping + portal allowlist.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toLlmRole, buildMessages, isAllowedPortalAction, buildOfflineLesson, normalizeLesson } from './alphaEngine.js';

test('toLlmRole: stored "alpha" maps to LLM "assistant", never "user"', () => {
  assert.equal(toLlmRole('alpha'), 'assistant');
  assert.equal(toLlmRole('assistant'), 'assistant');
  assert.equal(toLlmRole('user'), 'user');
  assert.equal(toLlmRole('system'), 'system');
  assert.equal(toLlmRole(undefined), 'user');
});

test('buildMessages: history keeps Alpha replies as assistant turns', () => {
  const msgs = buildMessages('next?', [
    { role: 'user', content: 'teach quadratics' },
    { role: 'alpha', content: 'Think of a Danfo route…' },
  ], '');
  assert.deepEqual(msgs.map((m) => m.role), ['system', 'user', 'assistant', 'user']);
  assert.equal(msgs[2].content, 'Think of a Danfo route…');
});

test('isAllowedPortalAction: known portals pass, invented ones are dropped', () => {
  for (const a of ['lesson', 'quiz', 'exam', 'diagnostic', 'mock_exam', 'speed_drill', 'mistake_clinic']) {
    assert.equal(isAllowedPortalAction(a), true, a);
  }
  for (const a of ['delete_account', 'admin', 'null', '', null, undefined, 42]) {
    assert.equal(isAllowedPortalAction(a), false, String(a));
  }
  assert.equal(isAllowedPortalAction({ type: 'portal', portal: 'lesson' }), true);
  assert.equal(isAllowedPortalAction({ type: 'portal', portal: 'evil' }), false);
  assert.equal(isAllowedPortalAction({ type: 'link', portal: 'lesson' }), false);
});

test('buildOfflineLesson: always teaches, honestly labelled offline', () => {
  const lesson = buildOfflineLesson({ concept: 'Sentence construction basics', subject: 'Use of English', exam: 'WAEC' });
  assert.equal(lesson.fallback, true);
  assert.equal(lesson.offline, true);
  assert.match(lesson.title, /offline lesson/i);
  assert.deepEqual(lesson.sections.map((x) => x.kind),
    ['analogy', 'explanation', 'example', 'trap', 'shortcut', 'memory']);
  for (const sec of lesson.sections) assert.ok(sec.body.trim().length > 40, sec.kind);
  assert.match(lesson.sections[0].body, /offline lesson/i);
  // Concept snippet carries real content, not just template filler.
  assert.match(lesson.sections[1].body, /subject/i);
  assert.match(lesson.sections[1].body, /verb/i);
  // Unknown concept/subject still gets a full structured lesson.
  const generic = buildOfflineLesson({ concept: 'Thermodynamics', subject: 'Physics' });
  assert.equal(generic.sections.length, 6);
  assert.ok(generic.sections.every((x) => x.body.trim()));
});

test('normalizeLesson: unparsable/thin AI output becomes offline lesson', () => {
  const cfg = { concept: 'Sentence construction basics', subject: 'Use of English', exam: 'WAEC' };
  for (const junk of [null, undefined, 42, {}, { sections: [] }, { sections: [{ kind: 'explanation', heading: 'x', body: 'thin' }] }, 'short']) {
    const lesson = normalizeLesson(junk, cfg);
    assert.equal(lesson.fallback, true, JSON.stringify(junk));
    assert.ok(lesson.sections.length >= 5);
    assert.doesNotMatch(JSON.stringify(lesson), /could not structure this lesson properly/);
  }
  const good = normalizeLesson({
    title: 'Real lesson',
    sections: [
      { kind: 'analogy', heading: 'A', body: 'analogy body' },
      { kind: 'example', heading: 'E', body: 'worked example body' },
    ],
    check_question: { question: 'Q?', options: ['a', 'b', 'c', 'd'], correct_index: 1, explanation: 'because' },
  }, cfg);
  assert.equal(good.fallback, undefined);
  assert.equal(good.title, 'Real lesson');
  assert.equal(good.check_question.correct_index, 1);
});
