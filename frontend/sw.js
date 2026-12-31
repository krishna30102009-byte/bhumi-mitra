const CACHE_NAME = 'bhumi-mitra-shell-v5';
const SHELL_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './assets/bhumi-mitra-icon.jpg',
  './assets/icon.svg',
  './css/style.css',
  './js/api.js',
  './js/app.js',
  './js/cropHealth.js',
  './js/data.js',
  './js/language.js',
  './js/market.js',
  './js/navigation.js',
  './js/notifications.js',
  './js/soil.js',
  './js/voice.js',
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

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('push', (event) => {
  let data = { title: '🌱 Bhumi Mitra', body: 'Open Bhumi Mitra for your latest farm update.', url: './#dashboard' };
  try {
    if (event.data) data = { ...data, ...event.data.json() };
  } catch { /* ignore */ }
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: './assets/bhumi-mitra-icon.jpg',
      badge: './assets/bhumi-mitra-icon.jpg',
      data: { url: data.url || './#dashboard' },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      if (clients.length) return clients[0].focus();
      return self.clients.openWindow('./#dashboard');
    }),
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
