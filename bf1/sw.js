/* BF1, no-signal copy. The page comes fresh from the web and falls back to the copy here. Saving (script.google.com) is never touched. */
const C="bf1-v1",KEEP=["./","leaflet.js","leaflet.css","wx/ranfurlie.json","../moisture/geo2.json","manifest.webmanifest","icon-192.png"];
self.addEventListener("install",e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>Promise.all(KEEP.map(u=>c.add(new Request(u,{cache:"reload"})).catch(()=>{})))))});
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith("bf1-")&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",e=>{const u=new URL(e.request.url);if(e.request.method!=="GET"||u.origin!==location.origin)return;const key=u.origin+u.pathname,tile=u.pathname.includes("/moisture/tiles/");
  e.respondWith(caches.open(C).then(async c=>{const old=await c.match(key);if(old&&tile)return old;const net=fetch(e.request).then(r=>{if(r.ok)c.put(key,r.clone());return r});if(!old)return net;net.catch(()=>{});return Promise.race([net.catch(()=>old),new Promise(k=>setTimeout(()=>k(old),4000))])}))});
