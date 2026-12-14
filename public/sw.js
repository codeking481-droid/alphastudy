/* Alpha Study service worker — offline shell for low-data Nigerian students.
   Strategy: navigations network-first with cache:'no-store' (the shell is
   ALWAYS fresh online, cached copy only as offline fallback); hashed
   /assets/* cache-first (immutable by filename); other static files
   network-first with cache fallback; API + version.json + sw.js itself
   never cached. Bump VERSION to purge old caches on activate. */
const VERSION = "alpha-study-v2";
const SHELL = ["/", "/index.html", "/manifest.webmanifest", "/favicon.svg", "/icon-192.png", "/icon-512.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(VERSION)
      // cache:'reload' bypasses the HTTP cache so a new worker never
      // precaches a stale shell left over from a previous deploy.
      .then((cache) => cache.addAll(SHELL.map((u) => new Request(u, { cache: "reload" }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return; // never cache API
  if (url.pathname === "/version.json" || url.pathname === "/sw.js") return; // always live

  if (request.mode === "navigate") {
    event.respondWith(
      // no-store: never let the HTTP cache hand back an old index.html
      // pointing at a previous deploy's bundle.
      fetch(request, { cache: "no-store" })
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(VERSION).then((cache) => cache.put("/index.html", copy));
          }
          return res;
        })
        .catch(() => caches.match("/index.html"))
    );
    return;
  }

  if (url.pathname.startsWith("/assets/")) {
    // Hashed by Vite + served immutable: cache-first is safe.
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(VERSION).then((cache) => cache.put(request, copy));
          }
          return res;
        });
      })
    );
    return;
  }

  // Icons, manifest, guide pages, images: fresh when online, cache offline.
  event.respondWith(
    fetch(request)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(VERSION).then((cache) => cache.put(request, copy));
        }
        return res;
      })
      .catch(() => caches.match(request))
  );
});
