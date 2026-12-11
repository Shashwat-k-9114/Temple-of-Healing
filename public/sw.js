/* Temple of Healing service worker — offline fallback + cache of visited practice pages.
   Never caches authenticated API responses, journal pages or anything under /api. */
const VERSION = "toh-v1";
const OFFLINE_URL = "/offline";
const CACHEABLE = [/^\/practice\//, /^\/sanctuary/, /^\/offline$/, /^\/_next\/static\//, /^\/icon/];
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll([OFFLINE_URL])).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/api")) return;
  const cacheable = CACHEABLE.some((r) => r.test(url.pathname));
  if (e.request.mode === "navigate") {
    e.respondWith(
      fetch(e.request)
        .then((res) => {
          if (cacheable && res.ok) caches.open(VERSION).then((c) => c.put(e.request, res.clone()));
          return res;
        })
        .catch(() => caches.match(e.request).then((r) => r || caches.match(OFFLINE_URL)))
    );
    return;
  }
  if (cacheable) {
    e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request).then((res) => { if (res.ok) caches.open(VERSION).then((c) => c.put(e.request, res.clone())); return res; })));
  }
});
