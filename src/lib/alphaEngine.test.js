// alphaEngine pure-logic tests: chat role mapping + portal allowlist.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toLlmRole, buildMessages, isAllowedPortalAction } from './alphaEngine.js';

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
