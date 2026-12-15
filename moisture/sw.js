/* Ranfurlie moisture map: keeps the last page, data, outlines and aerial on the phone so the map still opens with no reception.
   The page, its data and outlines are always fetched fresh first and only fall back to the kept copy when the network fails,
   so a newer published page is never held back. Tiles, textures and the map library are served from the kept copy and
   refreshed in the background. Bump V to throw the whole kept copy away. */
const V = 'moisture-v1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('moisture-') && x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url), base = new URL('./', self.registration.scope);
  const same = u.origin === base.origin && u.pathname.startsWith(base.pathname);
  const lib = u.hostname === 'cdnjs.cloudflare.com' || u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com';
  if (!same && !lib) return;
  const key = same ? u.origin + u.pathname : r.url;                       // the page adds ?t=... to dodge caches: keep one copy
  const fresh = same && (u.pathname.endsWith('/') || /\.(html|json|webmanifest|js)$/.test(u.pathname));
  e.respondWith(caches.open(V).then(async c => {
    if (fresh) {
      try { const net = await fetch(r, { cache: 'no-store' }); if (net.ok) c.put(key, net.clone()); return net; }
      catch (err) { const hit = await c.match(key); if (!hit) throw err; const h = new Headers(hit.headers); h.set('X-Kept-Copy', '1'); return new Response(hit.body, { status: hit.status, statusText: hit.statusText, headers: h }); }
    }
    const hit = await c.match(key);
    const net = fetch(r).then(x => { if (x.ok || x.type === 'opaque') c.put(key, x.clone()); return x; }).catch(() => hit);
    return hit || net;
  }));
});
