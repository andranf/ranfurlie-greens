/* Ranfurlie Survey, no-signal copy (24 Dec 2026). The page and its data come fresh from the web first and fall back to the copy kept here;
   the photo tiles and Leaflet come from the copy first. The save address (script.google.com) is never touched. */
const C="survey-v1",FRESH=["./","../moisture/geo2.json","../hardware/ref.json","../hardware/live.json","../pins/greens.json","../pins/today.json","tiles.json","plans.json","../hardware/network.json"];
const LIB=["https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css","https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js","manifest.webmanifest","icon-192.png"];
self.addEventListener("install",e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>Promise.all(FRESH.concat(LIB).map(u=>c.add(new Request(u,{cache:"reload"})).catch(()=>{})))))});
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith("survey-")&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
const key=r=>{const u=new URL(r.url);u.search="";u.hash="";return u.href};
self.addEventListener("fetch",e=>{
  const u=new URL(e.request.url);if(e.request.method!=="GET")return;
  const tile=u.origin===location.origin&&u.pathname.includes("/moisture/tiles/"),lib=u.hostname==="cdnjs.cloudflare.com";
  if(tile||lib){e.respondWith(caches.open(C).then(async c=>{const h=await c.match(key(e.request));if(h)return h;const r=await fetch(e.request);if(r.ok)c.put(key(e.request),r.clone());return r}));return}
  if(u.origin!==location.origin)return;
  e.respondWith(caches.open(C).then(async c=>{
    const old=await c.match(key(e.request)),net=fetch(e.request).then(r=>{if(r.ok)c.put(key(e.request),r.clone());return r});
    if(!old)return net;net.catch(()=>{});
    return Promise.race([net.catch(()=>old),new Promise(k=>setTimeout(()=>k(old),5000))]);
  }));
});
/* keep the whole course photo on the device, a few tiles at a time */
let busy=false;
self.addEventListener("message",e=>{if(e.data!=="keep"||busy)return;busy=true;e.waitUntil((async()=>{
  const tell=async(kept,of)=>(await self.clients.matchAll()).forEach(x=>x.postMessage({kept,of}));
  try{const c=await caches.open(C),l=await (await fetch("tiles.json").catch(()=>c.match(new URL("tiles.json",location).href))).json();let n=0;
    for(let i=0;i<l.length;i+=6){await Promise.all(l.slice(i,i+6).map(async t=>{const u=new URL("../moisture/tiles/"+t+".jpg",location).href;if(await c.match(u)){n++;return}try{const r=await fetch(u);if(r.ok){await c.put(u,r);n++}}catch(x){}}));if(i%60===0)await tell(n,l.length)}
    await tell(n,l.length)}catch(x){}
  busy=false})())});
