import { describe, it, expect } from 'vitest';
import { cacheControlFor } from '../src/cacheHeaders.js';

describe('cacheControlFor', () => {
  it('shell, service worker, manifest and version always revalidate', () => {
    expect(cacheControlFor('/srv/public/index.html')).toBe('no-cache');
    expect(cacheControlFor('/srv/public/sw.js')).toBe('no-cache');
    expect(cacheControlFor('/srv/public/manifest.webmanifest')).toBe('no-cache');
    expect(cacheControlFor('/srv/public/version.json')).toBe('no-cache');
  });

  it('guide HTML pages revalidate too', () => {
    expect(cacheControlFor('/srv/public/jamb-mathematics.html')).toBe('no-cache');
  });

  it('hashed Vite assets are immutable for a year', () => {
    expect(cacheControlFor('/srv/public/assets/index-AbC123.js'))
      .toBe('public, max-age=31536000, immutable');
    expect(cacheControlFor('/srv/public/assets/index-XyZ.css'))
      .toBe('public, max-age=31536000, immutable');
  });

  it('icons/images get a day, robots/sitemap an hour', () => {
    expect(cacheControlFor('/srv/public/icon-512.png')).toBe('public, max-age=86400');
    expect(cacheControlFor('/srv/public/favicon.svg')).toBe('public, max-age=86400');
    expect(cacheControlFor('/srv/public/robots.txt')).toBe('public, max-age=3600');
    expect(cacheControlFor('/srv/public/sitemap.xml')).toBe('public, max-age=3600');
  });

  it('unknown/unhashed files default to no-cache, windows paths normalize', () => {
    expect(cacheControlFor('/srv/public/some.json')).toBe('no-cache');
    expect(cacheControlFor('C:\\srv\\public\\assets\\app-1.js'))
      .toBe('public, max-age=31536000, immutable');
  });
});
