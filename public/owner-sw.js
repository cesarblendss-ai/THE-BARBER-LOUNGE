/* Owner OS service worker — network-only for /owner and /api/owner (no sensitive cache). */
self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (url.pathname.startsWith("/owner") || url.pathname.startsWith("/api/owner")) {
    event.respondWith(fetch(event.request));
    return;
  }
});
