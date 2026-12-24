// The site is a plain website now, not an installable app. Browsers that visited
// before still have the old service worker, so this one clears its cache and
// removes itself. Keep this file until those visitors have all been back.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k)))).then(() => self.registration.unregister()),
  );
});
