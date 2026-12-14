import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  loadA11yPrefs, saveA11yPrefs, applyA11yPrefs,
  speak, stopSpeaking, cleanForSpeech, speechSupported,
} from './a11y.js';
import { buildReport, submitReport, loadLocalReports } from './reportError.js';

function fakeStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
  };
}

test('a11y prefs persist and apply as html classes', () => {
  const storage = fakeStorage();
  assert.deepEqual(loadA11yPrefs(storage), { largeText: false, dyslexia: false });
  saveA11yPrefs({ largeText: true, dyslexia: 'yes' }, storage);
  assert.deepEqual(loadA11yPrefs(storage), { largeText: true, dyslexia: false });
  const classes = new Set();
  const doc = { documentElement: { classList: { toggle: (c, on) => (on ? classes.add(c) : classes.delete(c)) } } };
  applyA11yPrefs({ largeText: true, dyslexia: true }, doc);
  assert.ok(classes.has('a11y-large-text') && classes.has('a11y-dyslexia'));
  applyA11yPrefs({}, doc);
  assert.equal(classes.size, 0);
});

test('speak: graceful unsupported, cleans markup when supported', () => {
  assert.equal(speechSupported(null), false);
  assert.equal(speak('Hello', { synth: null, utteranceCtor: null }), false);
  assert.equal(cleanForSpeech('**Solve** $x+2=5$ now'), 'Solve x+2=5 now');
  const spoken = [];
  class FakeUtterance { constructor(text) { this.text = text; } }
  const synth = { speak: (u) => spoken.push(u), cancel: () => {} };
  assert.equal(speak('**Question** one', { synth, utteranceCtor: FakeUtterance }), true);
  assert.equal(spoken[0].text, 'Question one');
  assert.equal(stopSpeaking(synth), true);
  assert.equal(stopSpeaking(null), true);
});

test('reportError: local-first, sends only with a token, never throws', async () => {
  const storage = fakeStorage();
  const local = await submitReport(
    { questionId: 'q1', questionText: '2+2?', reason: 'wrong_answer' },
    { storage, token: null },
  );
  assert.equal(local.sent, false);
  assert.equal(local.status, 'local_only');
  assert.equal(loadLocalReports(storage).length, 1);

  let posted = null;
  const sent = await submitReport(
    { questionText: '3+3?', reason: 'nonsense-reason' },
    {
      storage,
      token: 'tok',
      fetchFn: async (url, opts) => { posted = { url, opts }; return { ok: true, status: 201 }; },
    },
  );
  assert.equal(sent.sent, true);
  assert.match(posted.url, /\/api\/reports\/question$/);
  assert.equal(JSON.parse(posted.opts.body).reason, 'other'); // invalid reason normalised

  const offline = await submitReport(
    { questionText: '4+4?' },
    { storage, token: 'tok', fetchFn: async () => { throw new Error('offline'); } },
  );
  assert.equal(offline.sent, false);
  assert.equal(offline.status, 'offline');
  assert.equal(loadLocalReports(storage).length, 3);
  assert.equal(buildReport({ questionText: 'x'.repeat(5000) }).questionText.length, 2000);
});
