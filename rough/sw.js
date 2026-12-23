/* Ranfurlie rough map: keeps the last page, plan and aerial on the phone so the map still opens with no reception (same idea as moisture/sw.js).
   The page and its data are always fetched fresh first and only fall back to the kept copy when the network fails.
   The aerial tiles belong to the moisture map (../moisture/tiles) and are kept once looked at. Bump V to throw the kept copy away. */
const V = 'rough-v1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('rough-') && x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url), base = new URL('./', self.registration.scope), tiles = new URL('../moisture/tiles/', base);
  const mine = u.origin === base.origin && u.pathname.startsWith(base.pathname), tile = u.origin === base.origin && u.pathname.startsWith(tiles.pathname);
  const lib = u.hostname === 'cdnjs.cloudflare.com' || u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com';
  if (!mine && !tile && !lib) return;
  const key = lib ? r.url : u.origin + u.pathname;                        // the page adds ?t=... to dodge caches: keep one copy
  const fresh = mine && (u.pathname.endsWith('/') || /\.(html|json|webmanifest|js)$/.test(u.pathname));
  e.respondWith(caches.open(V).then(async c => {
    if (fresh) {
      try { const net = await fetch(r, { cache: 'no-store' }); if (net.ok) c.put(key, net.clone()); return net; }
      catch (err) { const hit = await c.match(key); if (!hit) throw err; const h = new Headers(hit.headers); h.set('X-Kept-Copy', '1'); return new Response(hit.body, { status: hit.status, statusText: hit.statusText, headers: h }); }
    }
    const hit = await c.match(key);
    const net = fetch(r).then(x => { if (x.ok || x.type === 'opaque') c.put(key, x.clone()); return x; }).catch(() => hit || Response.error());
    return hit || net;
  }));
});
