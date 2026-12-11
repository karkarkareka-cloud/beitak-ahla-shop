// Service worker for «بيتك أحلى» shop: installability + offline fallback.
// Network-first, so a new deploy always wins; the cache only serves when the network fails.
const VER = 'beitak-shop-v1';
const CACHE = VER;

self.addEventListener('install', e => { self.skipWaiting(); });

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    try {
      const keys = await caches.keys();
      await Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)));
    } catch (x) {}
    try { await self.clients.claim(); } catch (x) {}
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch (x) { return; }
  if (url.origin !== self.location.origin) return;

  e.respondWith((async () => {
    try {
      const res = await fetch(req);
      if (res && res.ok) {
        try {
          const c = await caches.open(CACHE);
          c.put(req, res.clone());
        } catch (x) {}
      }
      return res;
    } catch (x) {
      try {
        const c = await caches.open(CACHE);
        const hit = await c.match(req);
        if (hit) return hit;
        if (req.mode === 'navigate') {
          const page = await c.match('./index.html') || await c.match('./');
          if (page) return page;
        }
      } catch (y) {}
      return new Response('مش قادرين نحمّل الصفحة — اتأكد من النت وجرّب تاني.', {
        status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' }
      });
    }
  })());
});
