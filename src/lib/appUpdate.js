// App-update + server-health logic (pure/injectable — unit-tested).
//
// Stale-bundle defence in depth:
//   1. Server sends no-cache for index.html/sw.js/manifest/version.json.
//   2. The service worker fetches navigations with cache:'no-store'.
//   3. This module: the running bundle knows its build id
//      (__APP_VERSION__, injected by vite.config.js); /version.json is
//      emitted by the same build. If the server's version differs, the
//      running bundle is stale (long-lived tab, cached shell) — clear
//      Cache Storage and reload ONCE for that version (sessionStorage
//      guard, so a broken deploy can never reload-loop a student).

import { API_BASE, isHealthResponse } from './apiConfig.js';

export const RELOADED_FOR_KEY = 'alpha-study:reloaded-for-version';
export const CONTROLLER_RELOAD_KEY = 'alpha-study:controller-reloaded';

/** Should a version mismatch trigger the one-time reload? Pure.
 * @param {string} current @param {unknown} remote @param {string|null} alreadyReloadedFor */
export function shouldReloadForVersion(current, remote, alreadyReloadedFor) {
  if (!current || !remote || typeof remote !== 'string') return false;
  if (current === remote) return false;
  return alreadyReloadedFor !== remote;
}

/** Reload when a NEW service worker takes control — never on first install. Pure.
 * @param {boolean} hadController @param {boolean} alreadyReloaded */
export function shouldReloadOnControllerChange(hadController, alreadyReloaded) {
  return Boolean(hadController) && !alreadyReloaded;
}

/**
 * Fetch /version.json (no-store) and reload once if this bundle is stale.
 * All side effects injectable for tests. Never throws.
 * @param {{ currentVersion?: string, fetchFn?: typeof fetch,
 *   storage?: { getItem: (k: string) => string|null, setItem: (k: string, v: string) => void },
 *   cachesObj?: { keys: () => Promise<string[]>, delete: (k: string) => Promise<boolean> },
 *   reload?: () => void }} [opts]
 * @returns {Promise<boolean>} true if a reload was triggered
 */
export async function checkForAppUpdate({
  currentVersion,
  fetchFn = globalThis.fetch,
  storage,
  cachesObj,
  reload,
} = {}) {
  try {
    if (!currentVersion || !fetchFn) return false;
    const res = await fetchFn('/version.json', { cache: 'no-store' });
    if (!res?.ok) return false;
    const body = await res.json().catch(() => null);
    const remote = body?.version;
    const already = storage?.getItem?.(RELOADED_FOR_KEY) ?? null;
    if (!shouldReloadForVersion(currentVersion, remote, already)) return false;
    storage?.setItem?.(RELOADED_FOR_KEY, remote);
    if (cachesObj?.keys) {
      const keys = await cachesObj.keys().catch(() => []);
      await Promise.all(keys.map((k) => cachesObj.delete(k).catch(() => false)));
    }
    reload?.();
    return true;
  } catch {
    return false;
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Probe /api/health with retries + backoff. One slow/failed probe must
 * NOT brand the server unreachable (the old single 5s probe did exactly
 * that on flaky mobile data). Only all attempts failing = offline.
 * @param {{ fetchFn?: typeof fetch, url?: string, attempts?: number,
 *   timeoutMs?: number, delaysMs?: number[],
 *   sleepFn?: (ms: number) => Promise<void>,
 *   isCancelled?: () => boolean }} [opts]
 * @returns {Promise<boolean>}
 */
export async function probeHealthWithRetries({
  fetchFn = globalThis.fetch,
  url = `${API_BASE}/api/health`,
  attempts = 3,
  timeoutMs = 8000,
  delaysMs = [1000, 2000],
  sleepFn = sleep,
  isCancelled = () => false,
} = {}) {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    if (isCancelled()) return false;
    try {
      const res = await fetchFn(url, {
        method: 'GET',
        cache: 'no-store',
        signal: AbortSignal.timeout(timeoutMs),
      });
      const body = await res.json().catch(() => null);
      if (isHealthResponse({
        ok: res.ok,
        contentType: res.headers?.get?.('content-type') || '',
        body,
      })) return true;
    } catch {
      // fall through to retry
    }
    if (attempt < attempts - 1) {
      await sleepFn(delaysMs[Math.min(attempt, delaysMs.length - 1)] ?? 1000);
    }
  }
  return false;
}
