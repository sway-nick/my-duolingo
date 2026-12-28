// Service Worker: versioned App Shell + offline support while preserving OTA video cache
const SW_CACHE_NAME = 'eb-pwa-shell-v434';
const PRESERVED_CACHES = new Set([SW_CACHE_NAME, 'myduo-video-cache-v1']);
const APP_SHELL_URLS = [
  './',
  './index.html',
  './site.webmanifest',
  './assets/css/main.css?v=434.0',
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

  // Navigation / HTML / JSON: Network-First with cache fallback for offline resilience
  const isDocOrData =
    req.mode === 'navigate' ||
    url.pathname.endsWith('.html') ||
    url.pathname.endsWith('.json') ||
    url.pathname === '/' ||
    url.pathname.endsWith('/');

  if (isDocOrData) {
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

  // Static assets (JS, CSS, images, fonts, icons): Stale-While-Revalidate
  const isStaticAsset = /\.(js|mjs|css|svg|png|webp|ico|woff2?|mp3)(\?.*)?$/i.test(url.pathname);
  if (!isStaticAsset) return;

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
