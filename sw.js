// Pocket Arcade service worker: precaches the arcade and every game in the registry so they all play offline.
// Bump VERSION on every deploy; the new worker installs, takes over, and clears the old cache.
const VERSION = '2026-12-31.1';
const CACHE = `arcade-${VERSION}`;
// Air Strings' hand finder is 17 MB, so it is fetched on first play only and kept across updates. Bump when /vendor/hands/ changes.
const HANDS = 'hands-1';
const CORE = [
  '/', '/index.html', '/styles.css', '/app.js', '/shared/arcade.js', '/manifest.webmanifest',
  '/games/registry.json', '/404.html',
  '/icons/favicon.svg', '/icons/icon-192.png', '/icons/icon-512.png', '/icons/apple-touch-icon.png',
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(CORE.map(u => new Request(u, { cache: 'reload' })));
    try {
      const reg = await (await fetch('/games/registry.json', { cache: 'reload' })).json();
      const files = [...new Set(reg.games.flatMap(g => g.files || []))];
      await cache.addAll(files.map(u => new Request(u, { cache: 'reload' })));
    } catch { /* games still load online and get cached on first play */ }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if ((key.startsWith('arcade-') && key !== CACHE) || (key.startsWith('hands-') && key !== HANDS)) await caches.delete(key);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(url.pathname.startsWith('/vendor/hands/') ? HANDS : CACHE);
    let hit = await cache.match(req, { ignoreSearch: true });
    if (!hit && req.mode === 'navigate') {
      const path = url.pathname.endsWith('/') ? url.pathname : url.pathname + '/';
      hit = await cache.match(path, { ignoreSearch: true }) || await cache.match(path + 'index.html');
    }
    if (hit) return hit;
    try {
      const res = await fetch(req);
      if (res.ok && res.type === 'basic') cache.put(req, res.clone());
      return res;
    } catch {
      if (req.mode === 'navigate') return (await cache.match('/404.html')) || Response.error();
      return Response.error();
    }
  })());
});
