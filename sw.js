// Service Worker: versioned App Shell + offline support while preserving OTA video cache
// Uses Network-First for HTML/JS/CSS/JSON (prevents stale ESM export mismatches across deployments)
// and Stale-While-Revalidate for immutable media/image/font assets.
const SW_CACHE_NAME = 'eb-pwa-shell-v437';
const PRESERVED_CACHES = new Set([SW_CACHE_NAME, 'myduo-video-cache-v1']);
const APP_SHELL_URLS = [
  './',
  './index.html',
  './site.webmanifest',
  './assets/css/main.css?v=437.0',
  './favicon.svg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SW_CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL_URLS).catch(() => {}))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((k) => !PRESERVED_CACHES.has(k))
          .map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (!req || req.method !== 'GET') return;

  let url;
  try {
    url = new URL(req.url);
  } catch (_) {
    return;
  }

  // Only handle same-origin GET requests; never intercept Firebase/Google/GAS API calls
  if (url.origin !== self.location.origin) return;

  // Code, HTML & Data (HTML, JS, MJS, CSS, JSON): Network-First with cache fallback
  // Guarantees consistent ES module exports when online and full offline fallback when disconnected.
  const isCodeOrDoc =
    req.mode === 'navigate' ||
    url.pathname === '/' ||
    url.pathname.endsWith('/') ||
    /\.(html|js|mjs|css|json|webmanifest)(\?.*)?$/i.test(url.pathname);

  if (isCodeOrDoc) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok && res.type === 'basic') {
            const copy = res.clone();
            caches.open(SW_CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(req).then((hit) => hit || (req.mode === 'navigate' ? caches.match('./index.html') : undefined)))
    );
    return;
  }

  // Immutable media/icons/fonts (SVG, PNG, WebP, ICO, WOFF2, MP3): Stale-While-Revalidate
  const isMediaAsset = /\.(svg|png|webp|ico|woff2?|mp3)(\?.*)?$/i.test(url.pathname);
  if (!isMediaAsset) return;

  event.respondWith(
    caches.open(SW_CACHE_NAME).then((cache) =>
      cache.match(req).then((cached) => {
        const networkFetch = fetch(req)
          .then((res) => {
            if (res && res.ok && res.type === 'basic') {
              cache.put(req, res.clone()).catch(() => {});
            }
            return res;
          })
          .catch(() => cached);
        return cached || networkFetch;
      })
    )
  );
});
