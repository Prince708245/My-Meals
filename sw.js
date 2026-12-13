/* My Meals Service Worker — Network-first for app code, offline cache fallback for GitHub Pages */
/* Bump CACHE_VERSION whenever you update any app file (HTML, CSS, JS, foods, or icons). */
const CACHE_VERSION = 'my-meals-v24';

const APP_ASSETS = [
  './',
  './index.html',
  './style.css',
  './foods.js',
  './app.js',
  './manifest.webmanifest',
  './icon.svg',
  './apple-touch-icon.png',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_VERSION)
      .then((cache) =>
        Promise.all(
          APP_ASSETS.map((asset) =>
            fetch(new Request(asset, { cache: 'reload' }))
              .then((res) => {
                if (res && res.ok) {
                  return cache.put(asset, res.clone());
                }
                return null;
              })
              .catch(() => null)
          )
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_VERSION)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

function isCoreAppRequest(request, url) {
  if (request.mode === 'navigate') return true;
  const p = url.pathname || '';
  return p.endsWith('/') || /\.(html|js|css|webmanifest)$/i.test(p);
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (isCoreAppRequest(request, url)) {
    // Network-first so deployed updates appear immediately, with full offline fallback
    event.respondWith(
      fetch(request, { cache: 'no-cache' })
        .then((response) => {
          if (response && response.status === 200 && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() =>
          caches.match(request, { ignoreSearch: true }).then((cached) => {
            if (cached) return cached;
            if (request.mode === 'navigate') {
              return caches.match('./index.html');
            }
            return new Response('Offline', { status: 503, statusText: 'Offline' });
          })
        )
    );
    return;
  }

  // Cache-first for static icons/images
  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;

      return fetch(request)
        .then((response) => {
          if (response && response.status === 200 && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => new Response('Offline', { status: 503, statusText: 'Offline' }));
    })
  );
});
