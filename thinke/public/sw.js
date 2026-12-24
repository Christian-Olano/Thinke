const CACHE_NAME = 'thinke-v1';
const ASSETS = [
  '/',
  '/thinke-logo.webp',
  '/thinke-allQueue.webp',
  '/thinke-pending.webp',
  '/thinke-overdue.webp',
  '/thinke-finished.webp',
  '/thinke-archive.webp'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  if (event.request.url.includes('/api/')) return;
  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request))
  );
});