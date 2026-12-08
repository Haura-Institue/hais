// HAURA INSTITUTE v6.4.0 — Service Worker (Offline-First + Instant Cache Refresh + External API Bypass)
const VERSION = 'haura-v6.4.0';

const CORE_ASSETS = [
  './',
  './index.html',
  './assets/app.css',
  './assets/logo.png',
  './js/app.js',
  './js/backend.js',
  './js/drive-client.js',
  './js/drive-config.js',
  './js/finance.js',
  './js/pwa.js'
];

const OPTIONAL_ASSETS = [
  './manifest.webmanifest',
  './manifest.json'
];

// Host eksternal (Apps Script, YouTube Music, Piped/Invidious) langsung lewat jaringan tanpa di-cache SW
const BYPASS_HOSTS = [
  'script.google.com',
  'googleusercontent.com',
  'youtube.com',
  'youtube-nocookie.com',
  'ytimg.com',
  'piped',
  'invidious',
  'inv.nadeko.net',
  'artemislena.eu'
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    await Promise.allSettled(
      [...CORE_ASSETS, ...OPTIONAL_ASSETS].map(url =>
        cache.add(new Request(url, { cache: 'reload' })).catch(() => null)
      )
    );
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(
      keys.filter(key => key !== VERSION).map(key => caches.delete(key))
    );
    await self.clients.claim();
  })());
});

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  // Lewati API server & streaming agar data selalu real-time
  if (BYPASS_HOSTS.some(host => url.hostname.includes(host))) {
    return;
  }

  // Navigasi halaman (index.html): Network-First dengan fallback offline
  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const networkRes = await fetch(req);
        if (networkRes && networkRes.ok) {
          const cache = await caches.open(VERSION);
          cache.put('./index.html', networkRes.clone()).catch(() => {});
        }
        return networkRes;
      } catch {
        const cached = await caches.match('./index.html') || await caches.match('./');
        return cached || new Response('Anda sedang offline. Silakan periksa koneksi internet.', {
          status: 503,
          headers: { 'Content-Type': 'text/plain; charset=utf-8' }
        });
      }
    })());
    return;
  }

  // Aset lokal (JS, CSS, Gambar, Font): Stale-While-Revalidate (cepat & tetap update otomatis)
  if (url.origin === self.location.origin) {
    event.respondWith((async () => {
      const cache = await caches.open(VERSION);
      const cached = await cache.match(req);

      const fetchPromise = fetch(req).then(networkRes => {
        if (networkRes && networkRes.ok) {
          cache.put(req, networkRes.clone()).catch(() => {});
        }
        return networkRes;
      }).catch(() => null);

      return cached || (await fetchPromise) || new Response('', { status: 504 });
    })());
  }
});
