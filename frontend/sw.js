const CACHE_NAME = 'bhumi-mitra-shell-v2';
const SHELL_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './assets/icon.svg',
  './css/style.css',
  './js/api.js',
  './js/app.js',
  './js/cropHealth.js',
  './js/data.js',
  './js/language.js',
  './js/market.js',
  './js/navigation.js',
  './js/soil.js',
  './js/weather.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_ASSETS)).then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Always prefer network when online so UI updates appear immediately; fall back to cache offline.
  event.respondWith(
    fetch(request)
      .then((res) => {
        if (res.ok && !url.pathname.startsWith('/api/') && !url.pathname.startsWith('/uploads/')) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
        }
        return res;
      })
      .catch(() => caches.match(request)),
  );
});
