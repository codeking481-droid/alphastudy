// Shared API configuration — ONE place decides where the API lives and
// whether it is actually reachable.
//
// Why this exists: production serves the frontend and the API from the
// SAME origin (Fastify serves dist/ + /api/*), so VITE_API_URL is unset
// there. The old `HAS_API = !!VITE_API_URL` therefore disabled ALL
// server persistence in production — learning evidence, notes and chat
// history silently stayed in localStorage. Now:
//   - VITE_API_URL="https://…"  -> explicit cross-origin API base.
//   - VITE_API_URL unset/empty  -> same-origin API (base ""), verified by
//     a one-time /api/health probe.
//   - VITE_API_URL="off"        -> API explicitly disabled (local-only).
// Local `vite` dev without the backend: the probe gets the SPA index.html
// fallback (or a connection failure), so hasApi() resolves false and the
// app degrades to local storage instead of pretending to persist.

const DISABLED_VALUES = new Set(['off', 'none', 'false', 'disabled']);

/**
 * Parse a raw VITE_API_URL value into { base, disabled, explicit }.
 * Pure — unit-tested.
 * @param {unknown} raw
 */
export function parseApiConfig(raw) {
  const value = typeof raw === 'string' ? raw.trim() : '';
  if (!value) return { base: '', disabled: false, explicit: false };
  if (DISABLED_VALUES.has(value.toLowerCase())) {
    return { base: '', disabled: true, explicit: true };
  }
  return { base: value.replace(/\/+$/, ''), disabled: false, explicit: true };
}

const config = parseApiConfig(import.meta.env?.VITE_API_URL);

/** API base URL prefix: "" for same-origin (or disabled), else the origin. */
export const API_BASE = config.base;
/** True only when VITE_API_URL explicitly disables the API ("off"). */
export const API_DISABLED = config.disabled;

/** Build an API URL from a path like "/api/health". */
export function apiUrl(path) {
  return `${API_BASE}${path.startsWith('/') ? path : `/${path}`}`;
}

/**
 * Decide whether a /api/health response really came from the API server.
 * Vite dev (no backend) answers unknown paths with index.html + 200, so
 * "res.ok" alone would falsely claim an API. The real health route
 * returns JSON { status: "ok" | "degraded", database, timestamp }.
 * Pure — unit-tested.
 * @param {{ ok?: boolean, contentType?: string, body?: any }} res
 */
export function isHealthResponse({ ok, contentType = '', body } = {}) {
  if (!ok) return false;
  if (contentType && !contentType.includes('json')) return false;
  if (!body || typeof body !== 'object') return false;
  return body.status === 'ok' || body.status === 'degraded';
}

let probeCache = null; // Promise<boolean> | null — probed once per page load

/** Test hook: forget the cached probe result. */
export function resetApiProbeCache() {
  probeCache = null;
}

/**
 * Is a real API reachable? Probes /api/health once (3s timeout) and
 * caches the answer for the page load. Never throws.
 * @param {{ fetchFn?: typeof fetch, timeoutMs?: number, raw?: unknown }} [opts]
 *   raw overrides the env value (tests).
 * @returns {Promise<boolean>}
 */
export function hasApi(opts = {}) {
  const cfg = opts.raw !== undefined ? parseApiConfig(opts.raw) : config;
  if (cfg.disabled) return Promise.resolve(false);
  // Only the env-configured probe is cached; explicit test overrides run fresh.
  if (opts.raw === undefined && probeCache) return probeCache;

  const fetchFn = opts.fetchFn || globalThis.fetch;
  const timeoutMs = opts.timeoutMs ?? 3000;
  const probe = (async () => {
    try {
      const res = await fetchFn(`${cfg.base}/api/health`, {
        method: 'GET',
        signal: AbortSignal.timeout(timeoutMs),
      });
      const contentType = res.headers?.get?.('content-type') || '';
      let body = null;
      try { body = await res.json(); } catch { body = null; }
      return isHealthResponse({ ok: res.ok, contentType, body });
    } catch {
      return false;
    }
  })();

  if (opts.raw === undefined) probeCache = probe;
  return probe;
}
