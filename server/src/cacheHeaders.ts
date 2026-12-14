// Cache policy for the built SPA.
//
// Why: index.html / sw.js / manifest were served with NO Cache-Control, so
// browsers heuristically cached the shell and service worker across
// redesigns — students kept seeing an old bundle long after a deploy.
// Rules:
//   - Shell + worker + manifest + version + guide HTML: no-cache
//     (stored, but revalidated with the server before every use, so a new
//     deploy is picked up on the next navigation).
//   - Vite hashed bundles under /assets/: immutable for a year (the hash
//     in the filename changes whenever the content does).
//   - Other static files (icons, images, fonts): one day.
//   - robots/sitemap/txt: one hour.
// Pure function of the file path — unit-tested in tests/cacheHeaders.test.ts.

const NO_CACHE = 'no-cache';
const IMMUTABLE = 'public, max-age=31536000, immutable';
const DAY = 'public, max-age=86400';
const HOUR = 'public, max-age=3600';

export function cacheControlFor(filePath: string): string {
  const normalized = filePath.replace(/\\/g, '/');
  const base = normalized.split('/').pop() ?? '';

  // Hashed build output first: /assets/index-AbC123.js etc.
  if (normalized.includes('/assets/')) return IMMUTABLE;

  if (
    base === 'index.html' ||
    base === 'sw.js' ||
    base === 'manifest.webmanifest' ||
    base === 'version.json' ||
    base.endsWith('.html')
  ) {
    return NO_CACHE;
  }

  if (/\.(?:png|jpe?g|svg|webp|gif|ico|woff2?|ttf)$/i.test(base)) return DAY;
  if (/\.(?:txt|xml)$/i.test(base)) return HOUR;

  // Anything else (unhashed js/css/json…): revalidate, never guess.
  return NO_CACHE;
}
