/* Field book, no-signal copy. The page comes fresh from the web and falls back to the copy here; pictures come from the copy first. Saving (script.google.com) is never touched. */
const C="fieldbook-v3",KEEP=["./","trees/","trees/leaflet.js","trees/leaflet.css","course.webp","manifest.webmanifest","icon-192.png",/*ART*/];
self.addEventListener("install",e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>Promise.all(KEEP.map(u=>c.add(new Request(u,{cache:"reload"})).catch(()=>{})))))});
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith("fieldbook-")&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",e=>{const u=new URL(e.request.url);if(e.request.method!=="GET"||u.origin!==location.origin)return;const key=u.origin+u.pathname;
  e.respondWith(caches.open(C).then(async c=>{const old=await c.match(key);if(old&&/\.(webp|png|jpg)$/.test(u.pathname))return old;const net=fetch(e.request).then(r=>{if(r.ok)c.put(key,r.clone());return r});if(!old)return net;net.catch(()=>{});return Promise.race([net.catch(()=>old),new Promise(k=>setTimeout(()=>k(old),4000))])}))});
