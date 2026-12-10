/*
 * DANG IT. service worker.
 * PRIVACY RULE: this worker caches ONLY static, non-personal build assets
 * (JS/CSS/fonts/icons). It never caches HTML documents, API responses or
 * anything containing user data. All personal data lives in IndexedDB,
 * which is per-profile and is cleared when a profile is deleted.
 */
const CACHE = "dangit-static-v1";
const STATIC = /^\/(_next\/static\/|icons\/|manifest\.webmanifest$)/;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return; // never cache API
  if (STATIC.test(url.pathname)) {
    event.respondWith(
      caches.open(CACHE).then(async (cache) => {
        const hit = await cache.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok) cache.put(req, res.clone());
        return res;
      }),
    );
    return;
  }
  if (req.mode === "navigate") {
    // Network first; offline fallback is an app-shell-free notice (no user data).
    event.respondWith(
      fetch(req).catch(
        () => new Response("<!doctype html><meta name=viewport content='width=device-width'><title>DANG IT.</title><body style='background:#141615;color:#F3F3ED;font-family:system-ui;padding:2rem'><h1>You're offline</h1><p>Reconnect to open DANG IT. Data you've already saved stays on this device.</p></body>", { headers: { "Content-Type": "text/html" } }),
      ),
    );
  }
});
