// Lets the clip page open with no signal. Always tries the network first; numbers never go through here.
const C = 'clip-v2', FILES = ['./', 'manifest.webmanifest', 'icon-192.png', 'course.webp'], PICS = [...Array(18).keys()].map(i => 'greens/' + (i + 1) + '.webp').concat('greens/practice.webp');
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(FILES).then(() => { PICS.forEach(p => c.add(p).catch(() => {})); }))); self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('clip-') && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const key = e.request.mode === 'navigate' ? './' : e.request;
  if (u.pathname.endsWith('.webp')) { e.respondWith(caches.match(key).then(m => m || fetch(e.request).then(r => { if (r.ok) { const k = r.clone(); caches.open(C).then(c => c.put(key, k)); } return r; }))); return; }   // pictures: the saved copy first
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const k = r.clone(); caches.open(C).then(c => c.put(key, k)); } return r; }).catch(() => caches.match(key).then(r => r || Response.error())));
});
