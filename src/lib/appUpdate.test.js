// appUpdate tests — stale bundle reloads once, health probe retries.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  shouldReloadForVersion,
  shouldReloadOnControllerChange,
  checkForAppUpdate,
  probeHealthWithRetries,
} from './appUpdate.js';

test('shouldReloadForVersion: only on real mismatch, once per version', () => {
  assert.equal(shouldReloadForVersion('abc', 'abc', null), false);
  assert.equal(shouldReloadForVersion('abc', 'def', null), true);
  assert.equal(shouldReloadForVersion('abc', 'def', 'def'), false); // already reloaded
  assert.equal(shouldReloadForVersion('abc', 'ghi', 'def'), true); // newer deploy again
  assert.equal(shouldReloadForVersion('', 'def', null), false);
  assert.equal(shouldReloadForVersion('abc', null, null), false);
  assert.equal(shouldReloadForVersion('abc', 42, null), false);
});

test('shouldReloadOnControllerChange: never on first install, once after', () => {
  assert.equal(shouldReloadOnControllerChange(false, false), false);
  assert.equal(shouldReloadOnControllerChange(true, false), true);
  assert.equal(shouldReloadOnControllerChange(true, true), false);
});

function fakeStorage() {
  const map = new Map();
  return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v), map };
}

test('checkForAppUpdate: mismatch clears caches, guards, reloads once', async () => {
  const storage = fakeStorage();
  const deleted = [];
  let reloads = 0;
  const opts = {
    currentVersion: 'old1',
    fetchFn: async (url, init) => {
      assert.equal(url, '/version.json');
      assert.equal(init.cache, 'no-store');
      return { ok: true, json: async () => ({ version: 'new2' }) };
    },
    storage,
    cachesObj: { keys: async () => ['alpha-study-v1', 'x'], delete: async (k) => { deleted.push(k); return true; } },
    reload: () => { reloads += 1; },
  };
  assert.equal(await checkForAppUpdate(opts), true);
  assert.equal(reloads, 1);
  assert.deepEqual(deleted, ['alpha-study-v1', 'x']);
  // Second call (still somehow on old bundle): guard stops the loop.
  assert.equal(await checkForAppUpdate(opts), false);
  assert.equal(reloads, 1);
});

test('checkForAppUpdate: same version / fetch failure = no reload, no throw', async () => {
  let reloads = 0;
  const base = { currentVersion: 'same', storage: fakeStorage(), reload: () => { reloads += 1; } };
  assert.equal(await checkForAppUpdate({
    ...base, fetchFn: async () => ({ ok: true, json: async () => ({ version: 'same' }) }),
  }), false);
  assert.equal(await checkForAppUpdate({
    ...base, fetchFn: async () => { throw new Error('offline'); },
  }), false);
  assert.equal(await checkForAppUpdate({
    ...base, fetchFn: async () => ({ ok: false, json: async () => ({}) }),
  }), false);
  assert.equal(reloads, 0);
});

const okRes = () => ({
  ok: true,
  headers: { get: () => 'application/json' },
  json: async () => ({ status: 'ok' }),
});

test('probeHealthWithRetries: succeeds on 3rd attempt after failures', async () => {
  let calls = 0;
  const delays = [];
  const result = await probeHealthWithRetries({
    fetchFn: async (url, init) => {
      calls += 1;
      assert.equal(init.cache, 'no-store');
      if (calls < 3) throw new Error('flaky');
      return okRes();
    },
    sleepFn: async (ms) => { delays.push(ms); },
  });
  assert.equal(result, true);
  assert.equal(calls, 3);
  assert.deepEqual(delays, [1000, 2000]);
});

test('probeHealthWithRetries: offline only after ALL attempts fail', async () => {
  let calls = 0;
  const result = await probeHealthWithRetries({
    fetchFn: async () => { calls += 1; throw new Error('down'); },
    sleepFn: async () => {},
  });
  assert.equal(result, false);
  assert.equal(calls, 3);
});

test('probeHealthWithRetries: SPA HTML fallback is not health', async () => {
  const result = await probeHealthWithRetries({
    fetchFn: async () => ({
      ok: true,
      headers: { get: () => 'text/html' },
      json: async () => { throw new Error('not json'); },
    }),
    attempts: 2,
    sleepFn: async () => {},
  });
  assert.equal(result, false);
});
