const VERSION = 'haura-v4.0.0';
const CACHE = VERSION + '-shell';
const BASE = new URL('./', self.location.href);
const FILES = [
  "./",
  "index.html",
  "assets/app.css",
  "assets/logo.png",
  "manifest.webmanifest",
  "js/app.js",
  "js/finance.js",
  "js/pwa.js",
  "js/backend.js",
  "js/drive-config.js",
  "js/drive-client.js",
  "vendor/pdf.js",
  "assets/icons/icon-192.png",
  "assets/icons/apple-touch-icon.png",
  "assets/icons/icon-512.png",
  "assets/icons/maskable-192.png",
  "assets/icons/maskable-512.png"
].map(path => new URL(path, BASE).href);
const PUBLIC = new Set(FILES);

self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    for (const fileUrl of FILES) {
      try { await cache.add(fileUrl); } catch (_) {}
    }
  })());
});

self.addEventListener('message', event => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith('haura-') && key !== CACHE) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const req = event.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== BASE.origin || !url.pathname.startsWith(BASE.pathname)) return;
  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const cached = await cache.match(new URL('index.html', BASE).href);
      const networkFetch = fetch(req).then(res => {
        if (res && res.ok) cache.put(new URL('index.html', BASE).href, res.clone());
        return res;
      }).catch(() => cached);
      return cached || networkFetch;
    })());
    return;
  }
  if (!PUBLIC.has(url.href)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const stored = await cache.match(req);
    const networkFetch = fetch(req).then(res => {
      if (res && res.ok && res.type === 'basic') cache.put(req, res.clone());
      return res;
    }).catch(() => stored);
    return stored || networkFetch;
  })());
});
