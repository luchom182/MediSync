const CACHE_NAME = 'medisync-shell-v6';
const ASSETS_CACHE_NAME = 'medisync-assets-v6';
const VALID_CACHES = [CACHE_NAME, ASSETS_CACHE_NAME];
const MAX_ASSET_ENTRIES = 40;
const MAX_SHELL_ENTRIES = 30;
const PRECACHE_URLS = ['/', '/manifest.json', '/favicon.svg', '/icon-192.png', '/icon-512.png'];

const offlineResponse = () => new Response('', { status: 503, statusText: 'Offline' });

const trimCache = async (cacheName, maxEntries) => {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  if (keys.length > maxEntries) {
    const excess = keys.slice(0, keys.length - maxEntries);
    await Promise.all(excess.map((req) => cache.delete(req)));
  }
};

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS).catch(() => {}))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !VALID_CACHES.includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api')) return;

  // Cache-First con límite de entradas y manejo de fallo offline para /assets/*
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.open(ASSETS_CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        try {
          const response = await fetch(request);
          if (response && response.ok && response.type === 'basic') {
            event.waitUntil(
              cache.put(request, response.clone()).then(() => trimCache(ASSETS_CACHE_NAME, MAX_ASSET_ENTRIES)).catch(() => {})
            );
          }
          return response;
        } catch {
          return offlineResponse();
        }
      })
    );
    return;
  }

  // Network-First con actualización de caché SPA bajo '/' para navegación
  if (request.mode === 'navigate' || url.pathname === '/') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok && response.type === 'basic') {
            const copy = response.clone();
            event.waitUntil(
              caches.open(CACHE_NAME).then((cache) => cache.put('/', copy)).then(() => trimCache(CACHE_NAME, MAX_SHELL_ENTRIES)).catch(() => {})
            );
          }
          return response;
        })
        .catch(async () => (await caches.match('/')) || offlineResponse())
    );
    return;
  }

  // Stale-While-Revalidate para iconos, manifest y otros estáticos del mismo origen
  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(request);
      const networkPromise = fetch(request)
        .then((response) => {
          if (response && response.ok && response.type === 'basic') {
            return cache
              .put(request, response.clone())
              .then(() => trimCache(CACHE_NAME, MAX_SHELL_ENTRIES))
              .catch(() => {})
              .then(() => response);
          }
          return response;
        })
        .catch(() => cached || offlineResponse());
      event.waitUntil(networkPromise.catch(() => {}));
      return cached || networkPromise;
    })
  );
});
