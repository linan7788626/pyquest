// ============================================================
// PyQuest Offline Service Worker (Phase 0.3 — Campus Resilience)
// - Works cleanly at both `/` and `/pyquest/` via registration.scope
// - Network-first for HTML documents (never traps stale releases)
// - Cache-first for hashed JS/CSS chunks and static game art/audio
// ============================================================
const CACHE_NAME = 'pyquest-cache-v2.0.0-rc.1';
const SHELL_FILES = [
  './',
  './index.html',
  './manifest.json',
  './nli-preview/manifest.json',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(SHELL_FILES).catch(() => {}))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k.startsWith('pyquest-cache-') && k !== CACHE_NAME)
          .map((k) => caches.delete(k)),
      ))
      .then(() => self.clients.claim()),
  );
});

function isCacheableAsset(url) {
  if (url.origin !== self.location.origin) return false;
  return /\/(?:assets|anim|nli-preview|vfx|audio)\//.test(url.pathname)
    || url.pathname.endsWith('/manifest.json')
    || url.pathname.endsWith('/og-banner.png');
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // HTML navigations: network-first with offline cache fallback
  if (req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('/index.html')) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(req).then((hit) => hit || caches.match('./index.html'))),
    );
    return;
  }

  // Hashed bundles & static art/audio: cache-first with background fill
  if (isCacheableAsset(url)) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
          }
          return res;
        });
      }),
    );
  }
});
