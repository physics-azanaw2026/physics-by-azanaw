/* Physics by Azanaw offline shell.
   Stage 3: Grade 10 pre-cache and controlled cache management. */

const CACHE_NAME = 'physics-by-azanaw-v21-shell-stage3';
const PREVIOUS_STAGE2_CACHE = 'physics-by-azanaw-v21-stage2-learning-backup';

const APP_FILES = [
  './index.html',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './grade10-unit1.html',
  './grade10-unit2.html'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_FILES))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((names) => Promise.all(
      names.filter((name) =>
        name === PREVIOUS_STAGE2_CACHE ||
        (name.startsWith('physics-by-azanaw-v21-shell-') &&
         name !== CACHE_NAME)
      ).map((name) => caches.delete(name))
    )).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.open(CACHE_NAME).then((cache) =>
      cache.match(request).then((cached) => {
        if (cached) return cached;

        return fetch(request).then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            event.waitUntil(cache.put(request, copy));
          }
          return response;
        }).catch(() => {
          if (request.mode === 'navigate') {
            return cache.match('./index.html');
          }
          throw new Error('This resource is not available offline yet.');
        });
      })
    )
  );
});
