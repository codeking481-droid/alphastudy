// apiConfig tests — same-origin production must count as "has API",
// vite-only dev (SPA HTML fallback) must not, "off" disables outright.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseApiConfig, isHealthResponse, hasApi, resetApiProbeCache } from './apiConfig.js';

test('parseApiConfig: unset means same-origin, not disabled', () => {
  assert.deepEqual(parseApiConfig(undefined), { base: '', disabled: false, explicit: false });
  assert.deepEqual(parseApiConfig(''), { base: '', disabled: false, explicit: false });
  assert.deepEqual(parseApiConfig('  '), { base: '', disabled: false, explicit: false });
});

test('parseApiConfig: explicit URL is kept, trailing slash stripped', () => {
  assert.deepEqual(parseApiConfig('https://api.example.com/'), {
    base: 'https://api.example.com', disabled: false, explicit: true,
  });
});

test('parseApiConfig: "off" (and friends) disable the API', () => {
  for (const v of ['off', 'OFF', 'none', 'false', 'disabled']) {
    assert.equal(parseApiConfig(v).disabled, true, v);
    assert.equal(parseApiConfig(v).base, '', v);
  }
});

test('isHealthResponse: real health JSON passes, SPA fallback fails', () => {
  assert.equal(isHealthResponse({ ok: true, contentType: 'application/json', body: { status: 'ok' } }), true);
  assert.equal(isHealthResponse({ ok: true, contentType: 'application/json', body: { status: 'degraded' } }), true);
  // Vite dev without a backend serves index.html with 200 — NOT an API.
  assert.equal(isHealthResponse({ ok: true, contentType: 'text/html', body: null }), false);
  assert.equal(isHealthResponse({ ok: true, contentType: 'application/json', body: { hello: 1 } }), false);
  assert.equal(isHealthResponse({ ok: false, contentType: 'application/json', body: { status: 'ok' } }), false);
  assert.equal(isHealthResponse({ ok: true, contentType: '', body: null }), false);
});

function fakeFetch({ ok = true, contentType = 'application/json', body = { status: 'ok' } } = {}) {
  const calls = [];
  const fn = async (url) => {
    calls.push(url);
    return {
      ok,
      headers: { get: (h) => (h.toLowerCase() === 'content-type' ? contentType : null) },
      json: async () => {
        if (body === null) throw new Error('not json');
        return body;
      },
    };
  };
  fn.calls = calls;
  return fn;
}

test('hasApi: same-origin health JSON -> true, probes /api/health', async () => {
  const fetchFn = fakeFetch();
  assert.equal(await hasApi({ fetchFn, raw: '' }), true);
  assert.deepEqual(fetchFn.calls, ['/api/health']);
});

test('hasApi: explicit base probes that origin', async () => {
  const fetchFn = fakeFetch();
  assert.equal(await hasApi({ fetchFn, raw: 'https://api.example.com' }), true);
  assert.deepEqual(fetchFn.calls, ['https://api.example.com/api/health']);
});

test('hasApi: HTML fallback / network failure -> false (local degrade)', async () => {
  assert.equal(await hasApi({ fetchFn: fakeFetch({ contentType: 'text/html', body: null }), raw: '' }), false);
  const boom = async () => { throw new Error('ECONNREFUSED'); };
  assert.equal(await hasApi({ fetchFn: boom, raw: '' }), false);
});

test('hasApi: "off" never probes', async () => {
  const fetchFn = fakeFetch();
  assert.equal(await hasApi({ fetchFn, raw: 'off' }), false);
  assert.equal(fetchFn.calls.length, 0);
});

test('hasApi: env probe is cached after the first call', async () => {
  resetApiProbeCache();
  const fetchFn = fakeFetch();
  // raw omitted -> uses env config + cache. In node, import.meta.env is
  // undefined, so this is the same-origin probe against the fake fetch.
  assert.equal(await hasApi({ fetchFn }), true);
  assert.equal(await hasApi({ fetchFn }), true);
  assert.equal(fetchFn.calls.length, 1);
  resetApiProbeCache();
});
