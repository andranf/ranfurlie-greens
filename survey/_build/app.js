/* ---------- set-up ---------- */
const API=window.SV_API||"https://script.google.com/macros/s/AKfycbzNIORtaMBN-4CbHfjl28D9uWLTtqS16TZBPMPB_amS98j3sctrHjekmnlRkUpXik37/exec";
const PAGE="https://andranf.github.io/ranfurlie-greens/survey/";
const QS=new URLSearchParams(location.search),DEMO=QS.get("demo")==="1",TEST=DEMO||QS.get("test")==="1",K=TEST?"svt.":"sv.";
const $=(s,r)=>(r||document).querySelector(s),$$=(s,r)=>Array.from((r||document).querySelectorAll(s));
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const get=(k,d)=>{try{const v=localStorage.getItem(K+k);return v==null?d:JSON.parse(v)}catch(e){return d}};
const put=(k,v)=>{try{localStorage.setItem(K+k,JSON.stringify(v));return true}catch(e){return false}};
const COL=["#ff9f0a","#0a84ff","#34c759","#ff3b30","#ffd60a","#bf5af2","#00c7be","#ff2d95","#5e5ce6","#ffffff"];
const ANDROID=/Android/i.test(navigator.userAgent)||!!(navigator.userAgentData&&navigator.userAgentData.platform==="Android");
const SPP="00001101-0000-1000-8000-00805f9b34fb";
/* Android's Chrome only asks for Bluetooth permission when a page asks for Bluetooth serial devices and nothing else; otherwise it shows an
   empty list. Windows keeps the open request, because the rover can sit on a COM port there. (24 Dec 2026, found on the South H6.) */
const ASK=ANDROID?{allowedBluetoothServiceClassIds:[SPP],filters:[{bluetoothServiceClassId:SPP}]}:{};
const I={
  layers:'<path d="M12 3 2.5 8 12 13l9.5-5z"/><path d="m2.5 12.5 9.5 5 9.5-5"/><path d="m2.5 17 9.5 5 9.5-5"/>',help:'<circle cx="12" cy="12" r="9"/><path d="M9.3 9.2a2.8 2.8 0 1 1 4 2.6c-.9.5-1.3 1-1.3 2M12 17v.3"/>',
  out:'<path d="M12 15V4M8 7.5 12 3.5l4 4"/><path d="M5 12v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/>',locate:'<circle cx="12" cy="12" r="3.2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/><circle cx="12" cy="12" r="7.5"/>',fit:'<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  pt:'<circle cx="12" cy="12" r="4"/><path d="M12 2.5v5M12 16.5v5M2.5 12h5M16.5 12h5"/>',ln:'<circle cx="5" cy="18" r="2.3"/><circle cx="19" cy="6" r="2.3"/><path d="M6.7 16.4 17.3 7.6"/>',ar:'<path d="M5 6.5 18 5l2 11-9 4z"/><circle cx="5" cy="6.5" r="1.6"/><circle cx="18" cy="5" r="1.6"/><circle cx="20" cy="16" r="1.6"/><circle cx="11" cy="20" r="1.6"/>',
  sc:'<path d="M3 17.5c3-4 5-4 8-1.500s6 2 10-2"/><path d="M3 12c3-4 5-4 8-1.500s6 2 10-2"/><path d="M3 6.500c3-4 5-4 8-1.500s6 2 10-2"/>',ms:'<path d="m3 16 13-13 5 5L8 21z"/><path d="m7 12 2 2M10 9l3 3M13 6l2 2"/>',x:'<path d="M6 6l12 12M18 6 6 18"/>',eye:'<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',off:'<path d="M4 4l16 16"/><path d="M9.5 6a9 9 0 0 1 2.5-.5c6 0 9.5 6.5 9.5 6.5a16 16 0 0 1-3 3.7M6 7.8A15 15 0 0 0 2.5 12S6 18.5 12 18.5c1.500 0 2.800-.4 4-1"/>',
  dots:'<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>',lock:'<rect x="5" y="11" width="14" height="9" rx="2.500"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',plus:'<path d="M12 5v14M5 12h14"/>',arrow:'<path d="M12 20V4M5.500 10.500 12 4l6.500 6.500"/>'};
const ic=(k,s)=>'<svg viewBox="0 0 24 24" aria-hidden="true"'+(s?' style="'+s+'"':'')+'>'+I[k]+'</svg>';

/* ---------- what's saved ----------
   Every change is one record {id,kind,ts,who,del,d}. The newest ts for an id wins, here and on the server.
   L… layers  d:{n name, c colour, k locked, at}
   F… items   d:{k pt|ln|ar, l layer, n name, t note, v:[[lat,lng,height|null,accuracy|null,src r|x|h]], at, by, p pole}
   S.base     d:{m:[{p:[lat,lng] rover, q:[lat,lng] same mark in the photo}]}   moves the PICTURE only, never a survey point
   S.grid     d:{r:'2020'|'94' the grid the rover works in, d12: the grid our 12d job is in}                                  */
const S={srv:get("srv",{}),rev:get("rev",""),out:get("out",[]),staff:get("staff",[]),me:get("me",""),vis:get("vis",{}),bg:Object.assign({photo:1,outline:1,heads:0,plan:0,hw:1,pins:0,names:1},get("bg",{})),
  act:get("act",""),pole:get("pole",null),walk:get("walk",1),draft:get("draft",null),mode:"idle",clock:0,online:true,sel:null,last:null,follow:true};
const now=()=>Date.now()+S.clock;
const uid=p=>p+(Math.floor(Date.now()/1000)-1767225600).toString(36).toUpperCase()+Array.from(crypto.getRandomValues(new Uint8Array(3)),b=>"ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[b&31]).join("");
let CUR={};
function merge(){CUR=Object.assign({},S.srv);S.out.forEach(o=>{const c=CUR[o.id];if(!c||o.ts>=c.ts)CUR[o.id]=o})}
const layers=()=>Object.values(CUR).filter(r=>r.kind==="layer"&&!r.del).sort((a,b)=>String(a.d.at||"").localeCompare(String(b.d.at||"")));
const items=l=>Object.values(CUR).filter(r=>r.kind==="item"&&!r.del&&(!l||r.d.l===l)&&CUR[r.d.l]&&!CUR[r.d.l].del).sort((a,b)=>String(a.d.at||"").localeCompare(String(b.d.at||"")));
const layer=id=>{const r=CUR[id];return r&&r.kind==="layer"&&!r.del?r:null};
const setting=k=>{const r=CUR["S."+k];return r&&!r.del?r.d:{}};
const shown=id=>S.vis[id]!==0;
const canEdit=l=>{const L=layer(l);if(L&&L.d.k){toast("“"+L.d.n+"” is locked. Unlock it in Layers first.");return false}return true};
function change(kind,id,d,del){
  const o={cid:uid("C"),id,kind,ts:Math.round(now()),who:S.me,del:del?1:0,d};
  S.out=S.out.filter(x=>x.id!==id||x._sent).concat([o]);
  if(!put("out",S.out))toast("This device is out of storage. Export your work now.",9000);
  merge();draw();dock();status();flush();return o;
}
function needMe(then){if(S.me)return then();whoSheet(then)}
let sending=false;
async function flush(){
  if(sending||!S.out.length)return;sending=true;
  try{
    while(S.out.length){
      const b=S.out.slice(0,40);b.forEach(x=>{x._sent=1});
      const r=await call({action:"surveySave",test:TEST,ua:navigator.userAgent,items:b.map(({_sent,...x})=>x)});
      if(!r.ok)throw new Error(r.error||"not saved");
      const done=new Set(r.done),bad=(r.bad||[]);
      b.forEach(x=>{if(done.has(x.cid)){const c=S.srv[x.id];if(!c||x.ts>=c.ts){const {_sent,cid,...y}=x;S.srv[x.id]=y}}});
      const drop=new Set([...done,...bad.map(x=>x.cid)]);S.out=S.out.filter(x=>!drop.has(x.cid));
      if(bad.length)toast("One change couldn't be saved: "+bad[0].error,8000);
      put("srv",S.srv);put("out",S.out);S.online=true;merge();status();
      if(!drop.size)break;
    }
  }catch(e){S.online=false;S.out.forEach(x=>{delete x._sent})}
  sending=false;merge();status();
}
async function call(body){
  if(DEMO&&!window.SV_API)return body?{ok:true,done:body.items.map(x=>x.cid),bad:[]}:{ok:true,same:true};   /* example mode never touches the real record */
  const c=new AbortController(),t=setTimeout(()=>c.abort(),30000);
  try{const r=await fetch(body?API:API+"?action=surveyData&rev="+encodeURIComponent(S.rev)+(TEST?"&test=1":"")+"&t="+Date.now(),body?{method:"POST",redirect:"follow",signal:c.signal,body:JSON.stringify(body)}:{redirect:"follow",signal:c.signal});return await r.json()}
  finally{clearTimeout(t)}
}
async function pull(){
  try{const r=await call();if(!r.ok)throw 0;S.online=true;if(r.now)S.clock=Math.abs(Date.parse(r.now)-Date.now())>20000?Date.parse(r.now)-Date.now():0;
    if(!r.same){const m={};r.items.forEach(x=>{m[x.id]=x});S.srv=m;S.rev=String(r.rev);S.staff=r.staff||S.staff;put("srv",m);put("rev",S.rev);put("staff",S.staff);merge();if(S.mode!=="shape")draw();dock();openLink()}
  }catch(e){S.online=false}
  status();
}

/* ---------- the map ---------- */
const map=L.map("map",{zoomControl:false,attributionControl:true,maxZoom:24,minZoom:14,zoomSnap:.25,wheelPxPerZoomLevel:90,tap:false});
map.setMaxBounds([[-38.2,145.156],[-38.0517,145.3445]]);
map.createPane("photo").style.zIndex=200;map.createPane("ref").style.zIndex=350;map.createPane("work").style.zIndex=420;map.createPane("mine").style.zIndex=640;map.getPane("mine").style.pointerEvents="none";
const AIR="../moisture/tiles/{z}/{x}/{y}.jpg",AO={maxZoom:24,keepBuffer:4,pane:"photo",errorTileUrl:"data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=="};
const photo=L.layerGroup([L.tileLayer(AIR,{...AO,minNativeZoom:14,maxNativeZoom:14,zIndex:1,bounds:[[-38.203655,145.151367],[-38.048091,145.349121]],attribution:"MetroMap Jan 2026 &middot; Sentinel-2, Digital Earth Australia"}),
  L.tileLayer(AIR,{...AO,minZoom:15,maxNativeZoom:17,zIndex:2,bounds:[[-38.126881,145.23077],[-38.105645,145.263289]]}),L.tileLayer(AIR,{...AO,minZoom:18,maxNativeZoom:19,zIndex:3,bounds:[[-38.124918,145.237944],[-38.116597,145.251105]]})]);
const COURSE=L.latLngBounds([-38.1238,145.2378],[-38.1171,145.2507]);
const wide=()=>innerWidth>=900;
function pad(){return wide()?{paddingTopLeft:[450,20],paddingBottomRight:[80,24]}:{paddingTopLeft:[10,90],paddingBottomRight:[10,190]}}
function fitCourse(){map.fitBounds(COURSE,pad())}
fitCourse();
const refCv=L.canvas({pane:"ref",padding:.4,tolerance:6}),workSv=L.svg({pane:"work",padding:.6});
const G={ref:L.layerGroup().addTo(map),work:L.layerGroup().addTo(map),labels:L.layerGroup().addTo(map),draft:L.layerGroup().addTo(map),mine:L.layerGroup().addTo(map),hand:L.layerGroup().addTo(map)};
/* the photo is moved to suit the rover, never the other way round */
function shiftNow(){const m=(setting("base").m)||[];if(!m.length)return {e:0,n:0,m};let e=0,n=0;m.forEach(x=>{const k=perDeg(x.p[0]);e+=(x.p[1]-x.q[1])*k.x;n+=(x.p[0]-x.q[0])*k.y});return {e:e/m.length,n:n/m.length,m}}
let SH={e:0,n:0,m:[]};
const bg=ll=>SH.e||SH.n?move(ll,SH.e,SH.n):ll;
function placePhoto(z){const mpp=156543.03392*Math.cos(38.1205*D2R)/Math.pow(2,z==null?map.getZoom():z);map.getPane("photo").style.transform=SH.e||SH.n?"translate("+(SH.e/mpp).toFixed(1)+"px,"+(-SH.n/mpp).toFixed(1)+"px)":""}
map.on("zoomanim",e=>placePhoto(e.zoom));map.on("zoomend",()=>placePhoto());

/* ---------- what's already on the course map ---------- */
const REF={outline:[],heads:[],plan:[],hw:[],pins:[],main:[]};
const PLAN={iv:["Lateral isolation valve","#30d158"],sv:["Sluice valve","#0a84ff"],mv:["MV valve","#8e8cff"],dp:["Drain pit","#ffd60a"],do:["Drain outlet","#ffb340"]};
const HWT={iv:"Isolation valve",sv:"Sluice valve",mv:"MV valve",qcv:"Quick coupler",vbox:"Valve box",head:"Sprinkler head",dec:"Decoder or splice",air:"Air valve",dp:"Drain pit",do:"Drain outlet",co:"Cleanout",other_hw:"Hardware",leak:"Leak",headfault:"Head fault",box:"Broken box",other_irr:"Irrigation problem",wet:"Wet spot",blocked:"Blocked drain",other_drn:"Drainage problem"};
const REFSETS=[["outline","Greens, tees, fairways, bunkers","#ffffff","Traced from the photo: 1 to 2 m"],["heads","Sprinkler heads","#ffffff","Cirrus Pro positions: 1 to 2 m"],["plan","Valves and pits off the old plans","#ffd60a","Not checked on the ground: could be several metres out"],["hw","Hardware map pins","#30d158","Phone GPS: a few metres"],["pins","Today's pins","#ff3b30","Off the pin sheet: up to a metre or so"]];
const j=u=>fetch(u,{cache:"no-cache"}).then(r=>r.ok?r.json():null).catch(()=>null);
/* irrigation and drainage plans (25 Dec 2026): the mainline comes live from the hardware map; the rest is plans.json, traced off marked-up plans.
   Look-only, like the rest of the course map. Each set is a switch in Layers. ?plan=<id> opens the map on one. */
const PLANSETS=[["main","Mainline and valves","#0a84ff","Off the 2000 as-built, as edited on the hardware map. Not checked on the ground"]];
const REFALL=()=>REFSETS.concat(PLANSETS),EXTRA=()=>["heads","plan","hw","pins"].concat(PLANSETS.map(x=>x[0]));
function loadPlans(net,pl){
  if(net){const N={};net.nodes.forEach(n=>{N[n.id]=[n.lat,n.lng]});
    net.pipes.forEach(p=>{if(N[p.a]&&N[p.b])REF.main.push({n:p.run||"Main",k:p.mm?p.mm.replace("mm"," mm"):"Mainline",c:"#0a84ff",w:p.run==="LI-IV take-off"?2:4,ln:1,v:[N[p.a]].concat(p.pts||[],[N[p.b]])})});
    net.nodes.forEach(n=>{if(PLAN[n.k])REF.main.push({n:n.ref||PLAN[n.k][0],k:PLAN[n.k][0],c:PLAN[n.k][1],r:n.k==="iv"?4:6,ll:N[n.id]})})}
  if(pl)pl.sets.forEach(s=>{if(REF[s.id])return;PLANSETS.push([s.id,s.n,s.c,s.s]);REF[s.id]=s.lines.map(l=>({...l,ln:1})).concat(s.pts)});
  const w=QS.get("plan");if(w&&REF[w]){S.bg[w]=1;S.follow=false;zoomPlan(w)}
}
function zoomPlan(k){const v=[].concat(...REF[k].map(r=>r.v||[r.ll]));if(v.length)map.fitBounds(L.latLngBounds(v).pad(.08),{...pad(),maxZoom:20})}
async function loadRef(){
  const [geo,ref,live,gr,td,net,pl]=await Promise.all([j("../moisture/geo2.json"),j("../hardware/ref.json"),j("../hardware/live.json"),j("../pins/greens.json"),j("../pins/today.json"),j("../hardware/network.json"),j("plans.json")]);
  if(geo){const f=geo.frame,q=p=>p.map(a=>[f.lat0+a[1]/f.ky,f.lon0+a[0]/f.kx]),A=(n,k,p)=>REF.outline.push({n,k,v:q(p)});
    (geo.course||[]).forEach(c=>A((c.h?c.h+" ":"")+c.l,c.l,c.p));Object.keys(geo.greens||{}).forEach(h=>A(h+" Green","Green",geo.greens[h]));(geo.bunkers||[]).forEach((b,i)=>A("Bunker "+(i+1),"Bunker",Array.isArray(b)?b:b.p));Object.keys(geo.extra||{}).forEach(k=>A(k,"Green",geo.extra[k].p));(geo.other||[]).forEach(c=>A(c.l,c.l,c.p))}
  if(ref){REF.heads=ref.heads.map(h=>({n:h[0],k:"Sprinkler head",ll:[h[1],h[2]]}));REF.plan=ref.plan.filter(p=>PLAN[p[1]]).map(p=>({n:p[0],k:PLAN[p[1]][0],c:PLAN[p[1]][1],ll:[p[2],p[3]]}))}
  if(live)REF.hw=(live.records||[]).filter(r=>r.status!=="removed"&&r.status!=="fixed"&&!r.test&&r.lat!=null).map(r=>({n:r.label||r.ref||HWT[r.type]||"Pin",k:HWT[r.type]||"Pin",t:r.notes||"",ll:[+r.lat,+r.lng]}));
  if(gr&&td&&td.pins){const f=gr.frame;Object.keys(td.pins).forEach(h=>{const p=td.pins[h],g=gr.greens[h];if(!g||p.x==null)return;const b=g.bearing*D2R,ux=Math.sin(b),uy=Math.cos(b),d=p.y+g.y0,X=g.cx+d*ux+p.x*uy,Y=g.cy+d*uy-p.x*ux;
    REF.pins.push({n:"Hole "+h+" pin",k:"Pin for "+td.date,t:p.on+" on, "+p.from+" from the "+(p.side==="L"?"left":p.side==="R"?"right":"side"),ll:[f.lat0+Y/f.ky,f.lon0+X/f.kx],h:+h})});REF.pins.sort((a,b)=>a.h-b.h)}
  loadPlans(net,pl);drawRef();
}
function drawRef(){
  SH=shiftNow();placePhoto();G.ref.clearLayers();if(S.bg.photo)photo.addTo(map);else map.removeLayer(photo);
  const z=map.getZoom(),o={renderer:refCv,pane:"ref"};
  if(S.bg.outline)REF.outline.forEach(r=>L.polygon(r.v.map(bg),{...o,weight:r.k==="Green"?1.8:1.1,color:"#fff",opacity:r.k==="Green"?.95:.6,fill:false,interactive:false}).addTo(G.ref));
  const dot=(r,s)=>L.circleMarker(bg(r.ll),{...o,...s}).on("click",e=>{if(S.mode!=="idle")return;L.DomEvent.stop(e);refSheet(r)}).addTo(G.ref);
  PLANSETS.forEach(p=>{if(!S.bg[p[0]])return;const a=REF[p[0]],ls=a.filter(r=>r.ln);
    ls.forEach(r=>L.polyline(r.v.map(bg),{...o,weight:r.w+2.5,color:"#000",opacity:.45,interactive:false}).addTo(G.ref));
    ls.forEach(r=>L.polyline(r.v.map(bg),{...o,weight:r.w,color:r.c,dashArray:r.da||null}).on("click",e=>{if(S.mode!=="idle")return;L.DomEvent.stop(e);refSheet(r)}).addTo(G.ref));
    if(z>=16.5)a.forEach(r=>{if(!r.ln)dot(r,{radius:z>=18.5?r.r+1:r.r-1.5,weight:1.6,color:"#fff",fillColor:r.c,fillOpacity:1})})});
  if(S.bg.heads&&z>=16.5)REF.heads.forEach(r=>dot(r,{radius:3.2,weight:1.2,color:"#0b2231",fillColor:"#fff",fillOpacity:.9}));
  if(S.bg.plan&&z>=16.5)REF.plan.forEach(r=>dot(r,{radius:5,weight:1.8,color:r.c,fillColor:r.c,fillOpacity:.18}));
  if(S.bg.hw)REF.hw.forEach(r=>dot(r,{radius:7,weight:2,color:"#fff",fillColor:"#30d158",fillOpacity:1}));
  if(S.bg.pins)REF.pins.forEach(r=>dot(r,{radius:7,weight:2,color:"#fff",fillColor:"#ff3b30",fillOpacity:1}));
  labels();
}

/* ---------- survey layers on the map ---------- */
const SHAPE={};
function draw(){
  G.work.clearLayers();for(const k in SHAPE)delete SHAPE[k];
  const o={renderer:workSv,pane:"work"},rk={ar:0,ln:1,pt:2};
  items().filter(r=>shown(r.d.l)&&!(S.mode==="shape"&&S.sel===r.id)).sort((a,b)=>rk[a.d.k]-rk[b.d.k]).forEach(r=>{
    const c=CUR[r.d.l].d.c,v=r.d.v.map(p=>[p[0],p[1]]);if(r.d.sc){if(SCAN&&SCAN.id===r.d.sc)return;L.polyline(v,{...o,weight:2,color:c,opacity:.75}).on("click",e=>{if(S.mode!=="idle")return;L.DomEvent.stop(e);scanView(r.d.sc)}).addTo(G.work);return}
    const sel=S.sel===r.id,rough=r.d.v.some(p=>p[4]!=="r");let m;
    if(r.d.k==="pt"){if(sel)L.circleMarker(v[0],{...o,radius:15,weight:3,color:"#fff",fill:false,interactive:false}).addTo(G.work);
      m=L.circleMarker(v[0],{...o,radius:7,weight:2.4,color:rough?c:"#fff",fillColor:rough?"#1d1d1f":c,fillOpacity:rough?.55:1})}
    else{const P=r.d.k==="ar"?L.polygon:L.polyline;P(v,{...o,weight:sel?9:5.500,color:sel?"#fff":"#000",opacity:sel?.95:.4,fill:false,interactive:false}).addTo(G.work);
      m=P(v,{...o,weight:3,color:c,dashArray:rough?"7 6":null,fill:r.d.k==="ar",fillColor:c,fillOpacity:.2})}
    m.on("click",e=>{if(S.mode!=="idle")return;L.DomEvent.stop(e);itemSheet(r.id)}).addTo(G.work);SHAPE[r.id]=m;
  });
  labels();
}
function labels(){
  G.labels.clearLayers();if(!S.bg.names)return;const z=map.getZoom(),b=map.getBounds().pad(.05);let n=0;
  const tip=(ll,t,d,x)=>{if(n>160||!b.contains(ll))return;n++;L.tooltip({permanent:true,direction:d,offset:d==="right"?[9,0]:[0,0],className:"lbl"+(x||""),interactive:false}).setLatLng(ll).setContent(esc(t)).addTo(G.labels)};
  if(z>=17.500)items().filter(r=>shown(r.d.l)&&r.d.n&&!r.d.sc).forEach(r=>r.d.k==="pt"?tip(r.d.v[0].slice(0,2),r.d.n,"right"):tip(r.d.k==="ar"?middle(r.d.v):r.d.v[Math.floor(r.d.v.length/2)].slice(0,2),r.d.n,"center"));
  if(z>=16&&S.bg.pins)REF.pins.forEach(r=>tip(bg(r.ll),r.n,"right"," ref"));
  if(z>=19.500){if(S.bg.heads)REF.heads.forEach(r=>tip(bg(r.ll),r.n,"right"," ref"));if(S.bg.plan)REF.plan.forEach(r=>tip(bg(r.ll),r.n,"right"," ref"));PLANSETS.forEach(p=>{if(S.bg[p[0]])REF[p[0]].forEach(r=>{if(!r.ln)tip(bg(r.ll),r.n,"right"," ref")})})}
}
let rz=null;map.on("zoomend",()=>{const b=map.getZoom()>=16.500;if(b!==rz){rz=b;drawRef()}});map.on("moveend",labels);

/* ---------- the rover ---------- */
const R={on:false,port:null,reader:null,g:null,gst:null,last:0,bytes:0,lines:0,opened:0,err:"",want:false,tries:0,busy:false};
const FIX={0:"No position yet",1:"No corrections",2:"Basic fix only",4:"Full RTK fix",5:"RTK float"};
const fresh=()=>R.on&&R.g&&Date.now()-R.last<4000;
const full=()=>fresh()&&R.g.q===4;
const accNow=()=>R.gst&&Date.now()-R.gst.t<5000&&isFinite(R.gst.h)?R.gst.h:null;
let PHONE=null,pw=null;
/* where we are: the rover if it has a position, else this device's own GPS */
function here(){if(fresh()&&R.g.q>0)return {ll:[R.g.lat,R.g.lon],src:"rover",q:R.g.q,acc:accNow()};if(PHONE&&Date.now()-PHONE.t<20000)return {ll:PHONE.ll,src:"phone",q:0,acc:PHONE.acc};return null}
async function connect(){
  R.err="";
  if(!("serial" in navigator)){roverSheet();return}
  let port;
  try{port=await navigator.serial.requestPort(ASK)}
  catch(e){R.err=e.name==="NotFoundError"?"Nothing was picked. If the rover wasn't in the list, see “If it won't connect” below.":"Couldn't open the list: "+e.message;roverSheet();return}
  closeSheet();R.want=true;R.tries=0;await open(port);
  if(R.on&&S.pole==null)poleSheet();
}
async function open(port){
  if(R.busy)return;R.busy=true;status();
  try{await port.open({baudRate:115200,bufferSize:8192})}
  catch(e){R.busy=false;if(R.want&&R.tries++<4){status();setTimeout(()=>R.want&&open(port),3000);return}
    R.want=false;R.err="Couldn't connect. Something else is probably holding the rover: close 12d and any South app, and turn Bluetooth off on the other tablet.";status();roverSheet();return}
  Object.assign(R,{port,on:true,busy:false,opened:Date.now(),bytes:0,lines:0,last:0,g:null,gst:null,err:"",tries:0});put("rover",1);S.follow=true;
  try{if(navigator.wakeLock)R.wake=await navigator.wakeLock.request("screen")}catch(e){}
  status();dock();read(port);
}
async function read(port){
  const dec=new TextDecoder("latin1");let buf="";
  try{
    while(R.on&&port.readable){
      R.reader=port.readable.getReader();
      try{for(;;){const {value,done}=await R.reader.read();if(done)break;R.bytes+=value.length;buf+=dec.decode(value,{stream:true});const p=buf.split(/\r\n|\n|\r/);buf=p.pop();if(buf.length>4000)buf=buf.slice(-1000);p.forEach(l=>{try{line(l)}catch(e){console.error(e)}})}}
      finally{R.reader.releaseLock();R.reader=null}
      if(R.on)await new Promise(k=>setTimeout(k,200));
    }
  }catch(e){}
  if(!R.on)return;
  R.on=false;try{await port.close()}catch(e){}
  if(R.want){toast("Lost the rover. Trying again…");R.tries=0;setTimeout(()=>R.want&&open(port),1500)}
  status();dock();
}
async function disconnect(){R.want=false;R.on=false;try{if(R.reader)await R.reader.cancel()}catch(e){}try{if(R.port)await R.port.close()}catch(e){}try{if(R.wake)await R.wake.release()}catch(e){}R.port=null;status();dock();drawMe()}
function line(l){const p=parseNmea(l);if(!p)return;R.lines++;if(p.ty==="GST")R.gst={h:p.h,v:p.v,t:Date.now()};if(p.ty==="GGA"){R.g=p;R.last=Date.now();tick(p)}}
function tick(g){
  if(SCAN)scanTick(g);if(CAP)collect(g);
  const d=S.draft;
  if(d&&d.walk&&S.mode==="draw"&&g.q===4&&!CAP){const l=d.v[d.v.length-1];if(!l||gap(l,[g.lat,g.lon])>=S.walk)addCorner(vtx([g]))}
  drawMe();if(NAV)navTick();
}
/* reconnect by itself, but only on a device that has connected before: asking Android's Chrome for its list before
   Bluetooth is allowed leaves it stuck on an empty list until it restarts */
async function auto(){if(DEMO||!get("rover",0)||!("serial" in navigator))return;try{const p=await navigator.serial.getPorts();if(p.length===1){R.want=true;R.tries=3;const e=R.err;await open(p[0]);if(!R.on)R.err=e}}catch(e){}}
function phone(){
  if(pw!=null||!navigator.geolocation)return;
  pw=navigator.geolocation.watchPosition(p=>{PHONE={ll:[p.coords.latitude,p.coords.longitude],acc:p.coords.accuracy,t:Date.now()};if(!fresh()){drawMe();if(NAV)navTick()}},e=>{if(e.code===1)toast("Location is blocked for this site in your browser settings.")},{enableHighAccuracy:true,maximumAge:1000,timeout:30000});
}
let dotM=null,ringM=null,rubber=null;
function drawMe(){
  const h=here();
  if(!h){G.mine.clearLayers();dotM=ringM=rubber=null;return}
  const c=h.src==="rover"?(h.q===4?"#34c759":"#ff9f0a"):"#0a84ff";
  if(!dotM){ringM=L.circle(h.ll,{radius:1,weight:1,opacity:.6,fillOpacity:.12,interactive:false,pane:"mine"}).addTo(G.mine);dotM=L.circleMarker(h.ll,{radius:9,weight:3,color:"#fff",fillOpacity:1,interactive:false,pane:"mine"}).addTo(G.mine);rubber=L.polyline([],{pane:"mine",interactive:false,weight:2.500,color:"#fff",dashArray:"2 7"}).addTo(G.mine)}
  dotM.setLatLng(h.ll).setStyle({fillColor:c});ringM.setLatLng(h.ll).setRadius(h.acc||.01).setStyle({color:c,fillColor:c});
  const d=S.draft,l=[];if(S.mode==="draw"&&d&&d.v.length&&!d.hand&&h.src==="rover"){l.push(d.v[d.v.length-1].slice(0,2),h.ll);if(d.k==="ar"&&d.v.length>1)l.push(d.v[0].slice(0,2))}else if(NAV)l.push(h.ll,NAV.ll);rubber.setLatLngs(l);
  if(S.follow&&(R.on||NAV)&&!S.hand){const p=map.latLngToContainerPoint(h.ll),z=map.getZoom();if(z<18)map.setView(h.ll,20,{animate:false});else{const w=map.getSize(),q=pad(),x0=q.paddingTopLeft[0]+30,y0=q.paddingTopLeft[1]+10,x1=w.x-q.paddingBottomRight[0]-10,y1=w.y-q.paddingBottomRight[1]-20;if(p.x<x0||p.x>x1||p.y<y0||p.y>y1)centre(h.ll)}}
}
/* put a spot in the middle of the clear part of the screen, not under the panels */
function centre(ll,z){ll=[ll[0],ll[1]];z=z||map.getZoom();const q=pad(),dx=(q.paddingTopLeft[0]-q.paddingBottomRight[0])/2,dy=(q.paddingTopLeft[1]-q.paddingBottomRight[1])/2;map.setView(map.unproject(map.project(ll,z).subtract([dx,dy]),z),z,{animate:map.getZoom()===z})}
map.on("dragstart",()=>{if(S.follow){S.follow=false;$("#bLocate").classList.remove("on")}});

/* ---------- taking a shot ---------- */
let CAP=null;
function vtx(a,src){
  const n=a.length,la=a.reduce((s,g)=>s+g.lat,0)/n,lo=a.reduce((s,g)=>s+g.lon,0)/n,alts=a.filter(g=>isFinite(g.alt));
  const h=S.pole!=null&&alts.length?+(alts.reduce((s,g)=>s+g.alt,0)/alts.length-S.pole).toFixed(3):null,sp=Math.max(0,...a.map(g=>gap([la,lo],[g.lat,g.lon])));
  return [+la.toFixed(9),+lo.toFixed(9),h,+Math.max(accNow()||0,sp).toFixed(3),src||"r"];
}
function shoot(need,done,rough){
  if(CAP)return;
  if(!fresh()||!(R.g.q===4||(rough&&R.g.q>0))){toast(R.on?"Wait for the full RTK fix (green).":"Connect the rover first.");return}
  CAP={need,done,rough,a:[],t0:Date.now(),t:setTimeout(()=>{CAP=null;dock();toast("Didn't get enough steady readings. Try again.")},20000)};dock();
}
function collect(g){
  if(!(g.q===4||(CAP.rough&&g.q>0))){clearTimeout(CAP.t);CAP=null;dock();toast("Lost the full fix part way through. Wait for green, then try again.");return}
  CAP.a.push(g);const p=$("#capN");if(p)p.style.width=Math.min(100,CAP.a.length/CAP.need*100)+"%";
  if(CAP.a.length<CAP.need||Date.now()-CAP.t0<900)return;
  const c=CAP;clearTimeout(c.t);CAP=null;
  const v=vtx(c.a,c.rough?"x":"r"),sp=Math.max(...c.a.map(q=>gap(v,[q.lat,q.lon])));
  if(!c.rough&&sp>.05){dock();toast("The pole moved while it was reading. Hold it still and try again.");return}
  if(navigator.vibrate)navigator.vibrate(60);
  try{c.done(v)}finally{dock()}
}
const howOf=v=>v.some(p=>p[4]==="h")?"h":v.some(p=>p[4]==="x")?"x":"r";
function nextName(l,k){const a=items(l).filter(r=>r.d.k===k&&r.d.n&&!r.d.sc),b=a.length?a[a.length-1].d.n:"",m=/^(.*?)(\d+)$/.exec(b);if(m)return m[1]+(+m[2]+1);return (b?b+" ":{pt:"Point ",ln:"Line ",ar:"Area "}[k])+(b?2:1)}
function saveItem(k,v,n){
  const id=uid("F");S.last=id;change("item",id,{k,l:S.act,n:n||nextName(S.act,k),t:"",v,at:new Date(now()).toISOString(),by:S.me,p:S.pole});if(S.vis[S.act]===0){S.vis[S.act]=1;put("vis",S.vis);draw()}return id;
}
function ready(then){if(!layer(S.act)){const a=layers();if(!a.length)newLayer(()=>ready(then));else{layerSheet();toast("Pick the layer to plot in, or make a new one.")}return}if(canEdit(S.act))needMe(then)}
function start(k){
  if(k==="sc")return scanStart();
  if(k==="ms"){S.draft={k:"ln",v:[],ms:1,hand:!R.on};S.mode="draw"}
  else return ready(()=>{
    if(k==="pt"){if(full())return shoot(5,v=>saveItem("pt",[v]));return pointChoice()}
    S.draft={k,v:[],hand:!R.on};S.mode="draw";keepDraft();dock();drawDraft();
  });
  keepDraft();dock();drawDraft();
}
function keepDraft(){put("draft",S.draft)}
function addCorner(v){const d=S.draft;if(!d)return;if(d.v.length>=800){d.walk=0;toast("That's 800 corners, the most one shape can hold. Finish it and start another.");dock();return}d.v.push(v);keepDraft();drawDraft();if(d.walk)liveNums();else dock()}
function drawDraft(){
  G.draft.clearLayers();const d=S.draft;if(!d||S.mode!=="draw"){drawMe();return}
  const c=d.ms?"#ffffff":(layer(S.act)||{d:{c:"#fff"}}).d.c,v=d.v.map(p=>[p[0],p[1]]),o={renderer:workSv,pane:"work",interactive:false};
  if(v.length>1){(d.k==="ar"&&v.length>2?L.polygon:L.polyline)(v,{...o,weight:6,color:"#000",opacity:.45,fill:false}).addTo(G.draft);(d.k==="ar"&&v.length>2?L.polygon:L.polyline)(v,{...o,weight:3,color:c,fill:d.k==="ar",fillOpacity:.2}).addTo(G.draft)}
  if(v.length<120)v.forEach(p=>L.circleMarker(p,{...o,radius:4.500,weight:2,color:"#fff",fillColor:c,fillOpacity:1}).addTo(G.draft));
  drawMe();
}
function draftNums(){const d=S.draft,n=d.v.length;if(d.k==="ar"&&n>2)return fmtA(areaOf(d.v))+" · "+fmtD(lineLen(d.v,true))+" around";if(n>1)return fmtD(lineLen(d.v));return n?"1 corner":"No corners yet"}
function liveNums(){const e=$("#dNum");if(e)e.textContent=draftNums()}
function finish(){
  const d=S.draft,min=d.k==="ar"?3:2;if(d.v.length<min){toast(d.k==="ar"?"An area needs at least 3 corners.":"A line needs at least 2 corners.");return}
  const v=d.v,k=d.k,ms=d.ms;
  const end=()=>{S.draft=null;S.mode="idle";S.hand=false;document.body.classList.remove("cross");keepDraft();drawDraft();dock()};
  if(ms){sheet('<h2>'+(k==="ar"?fmtA(areaOf(v)):fmtD(lineLen(v)))+'</h2><p class="mute">'+(k==="ar"?fmtD(lineLen(v,true))+" around the edge":v.length-1+" stretch"+(v.length>2?"es":""))+". Not saved yet.</p>"+'<div class="acts"><button class="btn go" id="mk">Keep it in a layer</button><button class="btn soft" id="mc">Clear it</button></div>');
    $("#mk").onclick=()=>{closeSheet();ready(()=>{const id=saveItem(k,v);end();itemSheet(id)})};$("#mc").onclick=()=>{closeSheet();end()};return}
  saveItem(k,v);end();
}
function dropDraft(){const go=()=>{S.draft=null;S.mode="idle";S.hand=false;document.body.classList.remove("cross");keepDraft();drawDraft();dock();closeSheet()};if(S.draft&&S.draft.v.length>2){sheet('<h2>Throw it away?</h2><p class="mute">'+S.draft.v.length+' corners haven\'t been saved.</p><div class="acts"><button class="btn bad" id="dy">Throw it away</button><button class="btn soft" data-close>Keep going</button></div>');$("#dy").onclick=go}else go()}
/* by hand: tap the map for corners, or put the cross on a spot */
map.on("click",e=>{
  if(S.mode==="draw"&&S.draft&&S.draft.hand&&!CAP){addCorner([+e.latlng.lat.toFixed(9),+e.latlng.lng.toFixed(9),null,null,"h"]);return}
  if(S.sel){S.sel=null;draw()}
});
function clearMid(){const q=pad(),s=map.getSize();return map.containerPointToLatLng([(q.paddingTopLeft[0]+s.x-q.paddingBottomRight[0])/2,(q.paddingTopLeft[1]+s.y-q.paddingBottomRight[1])/2])}
function cross(txt,btn,done,cancel){S.mode="cross";S.hand=true;S.cross={txt,btn,done,cancel};document.body.classList.add("cross");if(map.getZoom()<19)map.setZoom(19.500);dock()}
function endCross(){S.mode="idle";S.hand=false;S.cross=null;document.body.classList.remove("cross");dock()}
function pointChoice(){
  const q=fresh()?R.g.q:0,rough=q===5||q===2||q===1;
  sheet('<h2>'+(R.on?"No full fix yet":"The rover isn't connected")+'</h2><p class="mute">'+(R.on?"Give it a minute in the open. The dot at the top goes green when it's ready.":"Connect it for survey accuracy, or put the point on the photo by hand.")+'</p><div class="stack">'+(R.on?"":'<button class="btn go" id="pc">Connect the rover</button>')+(rough?'<button class="btn soft" id="pr">Take a rough shot'+(accNow()?" (about ± "+fmtD(accNow())+")":"")+'</button>':"")+'<button class="btn soft" id="ph">Put it on by hand</button></div><p class="small">Rough and by-hand points are drawn hollow and marked in every export, so nobody mistakes them for surveyed ones.</p>');
  if($("#pc"))$("#pc").onclick=connect;if($("#pr"))$("#pr").onclick=()=>{closeSheet();shoot(5,v=>saveItem("pt",[v]),true)};
  $("#ph").onclick=()=>{closeSheet();cross("Move the map so the cross is on the spot","Put it here",ll=>{endCross();saveItem("pt",[[+ll.lat.toFixed(9),+ll.lng.toFixed(9),null,null,"h"]])},endCross)};
}

/* ---------- take me there ---------- */
let NAV=null;
function go(name,ll,note){closeSheet();S.sel=null;NAV={name,ll,note,trail:[]};S.mode="nav";S.follow=true;if(!R.on)phone();dock();navTick();const h=here();if(h&&gap(h.ll,ll)<400){const b=L.latLngBounds([h.ll,ll]);map.fitBounds(b.pad(.3),{...pad(),maxZoom:21})}else centre(ll,20);G.hand.clearLayers();L.circleMarker(ll,{radius:13,weight:4,color:"#ff3b30",fill:false,interactive:false}).addTo(G.hand)}
function stopNav(){NAV=null;S.mode="idle";G.hand.clearLayers();dock();drawMe()}
function navTick(){
  const el=$("#nav");if(!el||!NAV)return;const h=here();
  if(!h){$("#nD").textContent="–";$("#nT").textContent=R.on?"Waiting for the rover…":"Finding where you are…";return}
  const k=perDeg(NAV.ll[0]),e=(NAV.ll[1]-h.ll[1])*k.x,n=(NAV.ll[0]-h.ll[0])*k.y,d=Math.hypot(e,n),t=Date.now(),tr=NAV.trail;
  if(!tr.length||gap(tr[tr.length-1].ll,h.ll)>(h.src==="rover"?.25:2.500))tr.push({ll:h.ll,t});while(tr.length>5||(tr.length&&t-tr[0].t>9000))tr.shift();
  let hd=null;if(tr.length>1&&t-tr[tr.length-1].t<4000){const a=tr[0].ll;hd=Math.atan2((h.ll[1]-a[1])*k.x,(h.ll[0]-a[0])*k.y)}
  const close=d<1.500&&h.src==="rover",brg=Math.atan2(e,n),dial=$("#dial");
  $("#nD").textContent=d<10?(d<1?Math.round(d*1000)+" mm":d.toFixed(2)+" m"):Math.round(d)+" m";
  const on=h.src==="rover"&&h.q===4&&d<.02;el.classList.toggle("there",on);
  if(on)$("#nT").textContent="You're on it";
  else if(close||hd==null)$("#nT").textContent=fmtD(n)+(n>=0?" north, ":" south, ")+fmtD(e)+(e>=0?" east":" west");
  else{const r=((brg-hd)/D2R+540)%360-180,a=Math.abs(r);$("#nT").textContent=a<20?"Straight ahead":a<70?"Bear "+(r>0?"right":"left"):a<130?"Turn "+(r>0?"right":"left"):"It's behind you"}
  if(close){const R0=d<.15?.15:d<.5?.5:1.500,x=e/R0*40,y=-n/R0*40;dial.innerHTML='<circle cx="50" cy="50" r="42" class="r"/><circle cx="50" cy="50" r="21" class="r"/><path d="M50 8v84M8 50h84" class="r"/><text x="50" y="7.500">N</text><circle cx="'+(50+x).toFixed(1)+'" cy="'+(50+y).toFixed(1)+'" r="7" class="t"/><circle cx="50" cy="50" r="3.500" class="m"/>'}
  else{const a=(brg-(hd==null?0:hd))/D2R;dial.innerHTML='<circle cx="50" cy="50" r="42" class="r"/>'+(hd==null?'<text x="50" y="7.500">N</text>':"")+'<path d="M50 16 68 66 50 56 32 66z" class="a" transform="rotate('+a.toFixed(1)+' 50 50)"/>'}
  $("#nS").textContent=h.src==="rover"?(h.q===4?"Rover, full fix. Hold the pole upright.":"Rover, no full fix yet"):"This device's own GPS: good to a few metres. Connect the rover for exact.";
}

/* ---------- reshape ---------- */
const HAND=L.divIcon({className:"",html:'<i class="hd"></i>',iconSize:[34,34],iconAnchor:[17,17]}),MID=L.divIcon({className:"",html:'<i class="hd mid"></i>',iconSize:[26,26],iconAnchor:[13,13]});
function reshape(id){closeSheet();const r=CUR[id];if(!r||!canEdit(r.d.l))return;needMe(()=>{S.mode="shape";S.sel=id;S.shape={v:r.d.v.map(p=>p.slice()),k:r.d.k,c:CUR[r.d.l].d.c,i:null,ch:0};draw();drawHandles();dock();const v=r.d.v.map(p=>[p[0],p[1]]);if(v.length>1)map.fitBounds(L.latLngBounds(v).pad(.25),{...pad(),maxZoom:22});else centre(v[0],Math.max(21,map.getZoom()))})}
function drawHandles(){
  G.draft.clearLayers();const s=S.shape,o={renderer:workSv,pane:"work",interactive:false},ln=s.k==="pt"?null:(s.k==="ar"?L.polygon:L.polyline)(s.v.map(p=>[p[0],p[1]]),{...o,weight:3,color:s.c,fill:s.k==="ar",fillOpacity:.2}).addTo(G.draft);
  s.v.forEach((p,i)=>{const m=L.marker([p[0],p[1]],{icon:HAND,draggable:true,autoPan:true}).addTo(G.draft);if(s.i===i)setTimeout(()=>{const e=m.getElement();if(e)e.firstChild.classList.add("on")},0);
    m.on("drag",()=>{const q=m.getLatLng();p[0]=+q.lat.toFixed(9);p[1]=+q.lng.toFixed(9);if(ln)ln.setLatLngs(s.v.map(a=>[a[0],a[1]]))});m.on("dragend",()=>{p[2]=null;p[3]=null;p[4]="h";s.ch=1;s.i=i;drawHandles();dock()});m.on("click",()=>{s.i=s.i===i?null:i;drawHandles();dock()})});
  if(s.k!=="pt"&&s.v.length<60)s.v.forEach((p,i)=>{const q=s.v[i+1]||(s.k==="ar"?s.v[0]:null);if(!q)return;L.marker([(p[0]+q[0])/2,(p[1]+q[1])/2],{icon:MID}).addTo(G.draft).on("click",()=>{s.v.splice(i+1,0,[+((p[0]+q[0])/2).toFixed(9),+((p[1]+q[1])/2).toFixed(9),null,null,"h"]);s.i=i+1;s.ch=1;drawHandles();dock()})});
}
function endShape(save){const s=S.shape,id=S.sel,r=CUR[id];S.mode="idle";S.shape=null;G.draft.clearLayers();if(save&&s.ch&&r)change("item",id,{...r.d,v:s.v});else draw();dock()}

/* ---------- the panel along the bottom (left side on the big tablet) ---------- */
function dock(){
  const el=$("#dock"),m=S.mode;let h="";map.doubleClickZoom[m==="draw"?"disable":"enable"]();
  if(CAP)h='<div class="hold"><b>Hold it still and upright</b><div class="bar"><i id="capN" style="width:'+Math.min(100,CAP.a.length/CAP.need*100)+'%"></i></div></div>';
  else if(m==="draw"){const d=S.draft,L0=layer(S.act);
    h='<div class="dh"><span>'+(d.ms?'Measuring':(d.k==="ar"?"Area":"Line")+" in "+esc(L0?L0.d.n:""))+'</span><button class="lk" id="dX">Cancel</button></div><b class="num" id="dNum">'+draftNums()+'</b>'+
      (d.ms?'<div class="seg" id="dK"><button data-k="ln" aria-pressed="'+(d.k==="ln")+'">Distance</button><button data-k="ar" aria-pressed="'+(d.k==="ar")+'">Area</button></div>':"")+
      (d.hand?'<p class="tip">Tap the map to add each corner.</p>':d.walk?'<p class="tip">Walking: a corner every '+S.walk+' m while the dot is green.</p>':"")+
      '<div class="r2">'+(d.hand?"":d.walk?'<button class="btn bad" id="dW">Stop walking</button>':'<button class="btn go" id="dA">Add corner</button>')+'<button class="btn '+(d.hand&&d.v.length>1?"go":"soft")+'" id="dF">Finish</button></div><div class="r3"><button class="lk" id="dU"'+(d.v.length?"":" disabled")+'>Undo last</button>'+(d.hand||d.walk?"":'<button class="lk" id="dW">Walk the edge</button>')+'<button class="lk" id="dH">'+(d.hand?"Use the rover":"By hand")+'</button></div>'}
  else if(m==="scan"&&SCAN)h=scanDock();
  else if(m==="cross")h='<p class="tip big">'+esc(S.cross.txt)+'</p><div class="r2"><button class="btn go" id="cY">'+esc(S.cross.btn)+'</button><button class="btn soft" id="cN">Cancel</button></div>';
  else if(m==="shape"){const s=S.shape;h='<div class="dh"><span>Reshape '+esc(CUR[S.sel].d.n)+'</span><button class="lk" id="hX">Cancel</button></div><p class="tip">'+(s.i==null?(s.k==="pt"?"Drag the point, or tap it to shoot it again with the rover.":"Drag a corner to move it. Tap one to pick it. Tap a small dot to add one."):"Corner "+(s.i+1)+" picked.")+'</p>'+(s.i!=null?'<div class="r3"><button class="lk" id="hR">Shoot it again</button>'+(s.k!=="pt"&&s.v.length>(s.k==="ar"?3:2)?'<button class="lk red" id="hD">Take it out</button>':"")+'</div>':"")+'<button class="btn go w" id="hS">Save the shape</button>'}
  else if(m==="nav")h='<div id="nav"><svg id="dial" viewBox="0 0 100 100"></svg><div><span class="nn">'+esc(NAV.name)+'</span><b class="num" id="nD">–</b><span id="nT"></span></div></div><p class="tip" id="nS"></p>'+(NAV.note?'<p class="tip">'+esc(NAV.note)+'</p>':"")+'<button class="btn soft w" id="nX">Done</button>';
  else{const a=layer(S.act),l=S.last&&CUR[S.last]&&!CUR[S.last].del?CUR[S.last]:null;
    h=(l?'<div class="saved"><span><b>'+esc(l.d.n)+'</b> '+(l.d.k==="pt"?(l.d.v[0][3]!=null?"± "+fmtD(l.d.v[0][3]):"by hand"):l.d.k==="ln"?fmtD(lineLen(l.d.v)):fmtA(areaOf(l.d.v)))+'</span><button class="lk" id="sN">Name it</button><button class="lk red" id="sU">Undo</button></div>':"")+
      '<button class="lay" id="kL">'+(a?'<i style="background:'+a.d.c+'"></i><span>'+esc(a.d.n)+(a.d.k?" (locked)":"")+'<small>'+things(a.id)+' in this layer</small></span><em>Change</em>':(layers().length?'<i class="none"></i><span>Pick a layer<small>'+layers().length+' on the map</small></span><em>Choose</em>':'<i class="none"></i><span>No layer yet<small>Make one to start plotting</small></span><em>New layer</em>'))+'</button>'+
      '<div class="tools">'+[["pt","Point"],["ln","Line"],["ar","Area"],["ms","Measure"],["sc","Scan"]].map(t=>'<button data-t="'+t[0]+'">'+ic(t[0])+t[1]+'</button>').join("")+'</div>'+(R.on||R.busy?"":'<button class="btn go w" id="kC">Connect the rover</button>')}
  el.innerHTML=h;
  const on=(i,f)=>{const e=$("#"+i,el);if(e)e.onclick=f};
  on("dX",dropDraft);on("dF",finish);on("dA",()=>shoot(3,addCorner));on("dU",()=>{S.draft.v.pop();keepDraft();drawDraft();dock()});on("dW",()=>{if(S.draft.walk){S.draft.walk=0;keepDraft();dock();return}walkSheet()});
  on("dH",()=>{const d=S.draft;if(d.hand&&!R.on){connect();return}d.hand=!d.hand;d.walk=0;keepDraft();dock();drawMe()});$$("#dK button",el).forEach(b=>b.onclick=()=>{S.draft.k=b.dataset.k;keepDraft();drawDraft();dock()});
  on("cY",()=>S.cross.done(clearMid()));on("cN",()=>S.cross.cancel());
  on("hX",()=>endShape(false));on("hS",()=>endShape(true));on("hD",()=>{S.shape.v.splice(S.shape.i,1);S.shape.i=null;S.shape.ch=1;drawHandles();dock()});on("hR",()=>shoot(5,v=>{S.shape.v[S.shape.i]=v;S.shape.ch=1;drawHandles()}));
  if(m==="scan"&&SCAN)scanWire(on);
  on("nX",stopNav);on("sN",()=>itemSheet(S.last,true));on("sU",()=>{const r=CUR[S.last];if(r&&canEdit(r.d.l)){change("item",r.id,r.d,1);S.last=null;dock();toast(r.d.n+" taken off.")}});
  on("kL",()=>layers().length?layerSheet():newLayer());on("kC",connect);$$(".tools button",el).forEach(b=>b.onclick=()=>start(b.dataset.t));
  if(m==="nav")navTick();
}
function walkSheet(){sheet('<h2>Walk the edge</h2><p class="mute">Walk with the pole upright and it drops a corner as you go. It stops by itself if the fix drops out.</p><h3>A corner every</h3><div class="seg" id="wk">'+[.25,.5,1,2,5].map(x=>'<button data-v="'+x+'" aria-pressed="'+(S.walk===x)+'">'+(x<1?x*100+" cm":x+" m")+'</button>').join("")+'</div><button class="btn go w" id="wg">Start walking</button>');
  $$("#wk button").forEach(b=>b.onclick=()=>{S.walk=+b.dataset.v;put("walk",S.walk);$$("#wk button").forEach(x=>x.setAttribute("aria-pressed",String(x===b)))});$("#wg").onclick=()=>{if(!full()){toast("Wait for the full RTK fix (green).");return}S.draft.walk=1;S.draft.hand=false;keepDraft();closeSheet();dock()}}

/* ---------- the card at the top ---------- */
function status(){
  const c=$("#fix"),n=S.out.length;let k="",t,d;
  if(R.busy){t="Connecting…";d="This can take a few seconds"}
  else if(!R.on){t="Survey";d=n?n+" change"+(n>1?"s":"")+" waiting for signal":S.online?"Rover not connected":"No signal. Your work is kept here"}
  else{const g=R.g,f=fresh(),w=Date.now()-R.opened>8000;
    if(!g){t=w?"Rover is silent":"Rover connected";k=w?"warn":"";d=w?"No positions coming through":"Waiting for a position…"}
    else if(!f){t="Positions stopped";k="warn";d="Check the rover is on and close by"}
    else{t=FIX[g.q]||"Fix type "+g.q;k=g.q===4?"ok":"warn";const a=accNow();d=(a!=null?"± "+fmtD(a):isFinite(g.sat)?g.sat+" satellites":"")+(n?" · "+n+" to upload":S.online?" · all saved":" · no signal")}}
  c.className="glass "+k;$("#fT").textContent=t;$("#fD").textContent=(TEST?(DEMO?"EXAMPLE · ":"TEST · "):"")+d;
}

/* ---------- sheets ---------- */
let onClose=null;
function sheet(html,o){closeSheet(true);o=o||{};$("#layer").innerHTML='<div class="scrim" data-close></div><div class="sheet" role="dialog" aria-modal="true"><button class="ib x" data-close aria-label="Close">'+ic("x")+'</button>'+html+'</div>';onClose=o.onClose||null;$$("[data-close]",$("#layer")).forEach(b=>b.onclick=()=>closeSheet());document.body.classList.add("up");return $(".sheet")}
function closeSheet(q){const f=onClose;onClose=null;$("#layer").innerHTML="";document.body.classList.remove("up");if(f&&!q)f()}
let tt=null;function toast(t,ms){const e=$("#toast");e.textContent=t;e.classList.add("on");clearTimeout(tt);tt=setTimeout(()=>e.classList.remove("on"),ms||4200)}
document.addEventListener("keydown",e=>{
  if(e.key==="Escape"&&$("#layer").innerHTML)return closeSheet();
  if(e.key!=="Enter"||$("#layer").innerHTML||/INPUT|TEXTAREA|SELECT|BUTTON/.test(document.activeElement.tagName))return;
  if(CAP)return;if(S.mode==="idle"&&full())start("pt");else if(S.mode==="draw"&&!S.draft.hand&&!S.draft.walk)shoot(3,addCorner);   /* the Enter key on the H6 takes the shot */
});
function whoSheet(then){
  const a=S.staff.length?S.staff:["Andrew Anderson","Ben Hartley","Neil Harper"];
  sheet('<h2>Who\'s surveying?</h2><p class="mute">Your name goes on everything you plot. This device remembers it.</p><div class="names">'+a.map(n=>'<button class="opt'+(n===S.me?" sel":"")+'" data-n="'+esc(n)+'">'+esc(n)+'</button>').join("")+'</div>');
  $$(".names .opt").forEach(b=>b.onclick=()=>{S.me=b.dataset.n;put("me",S.me);closeSheet();if(then)then()});
}
const swatch=c=>'<div class="sw" id="cs">'+COL.map(x=>'<button data-c="'+x+'" aria-label="Colour" aria-pressed="'+(x===c)+'" style="background:'+x+'"></button>').join("")+'</div>';
function newLayer(then){
  needMe(()=>{let c=COL[layers().length%COL.length];
    sheet('<h2>New layer</h2><label>Name<input id="ln" maxlength="60" placeholder="Drain pits, 7th green edge, cable run…" autocomplete="off"></label><h3>Colour</h3>'+swatch(c)+'<button class="btn go w" id="lg">Make the layer</button><p class="small">Everything else is hidden so you only see what you\'re plotting. Turn things back on in Layers.</p>');
    $$("#cs button").forEach(b=>b.onclick=()=>{c=b.dataset.c;$$("#cs button").forEach(x=>x.setAttribute("aria-pressed",String(x===b)))});
    const f=()=>{const n=$("#ln").value.trim();if(!n){toast("Give the layer a name.");$("#ln").focus();return}if(layers().some(l=>l.d.n.toLowerCase()===n.toLowerCase())){toast("There's already a layer called "+n+".");return}
      const id=uid("L");layers().forEach(l=>{S.vis[l.id]=0});S.vis[id]=1;EXTRA().forEach(k=>{S.bg[k]=0});S.act=id;S.last=null;put("vis",S.vis);put("bg",S.bg);put("act",id);change("layer",id,{n,c,k:0,at:new Date(now()).toISOString(),by:S.me});drawRef();closeSheet();toast("Only “"+n+"” is showing now.");if(then)then()};
    $("#lg").onclick=f;$("#ln").onkeydown=e=>{if(e.key==="Enter")f()};$("#ln").focus()});
}
function layerSheet(){
  const ls=layers(),dl=Object.values(CUR).filter(r=>r.del&&(r.kind==="layer"||(r.kind==="item"&&CUR[r.d.l]&&!CUR[r.d.l].del&&!(r.d.sc&&r.d.sp>1)))).sort((a,b)=>b.ts-a.ts).slice(0,15);
  sheet('<h2>Layers</h2><button class="btn go w" id="nl">'+ic("plus")+'New layer</button>'+(ls.length?'<div class="grp" id="ll">'+ls.map(l=>{const n=things(l.id);return '<div class="row'+(l.id===S.act?" act":"")+'" data-id="'+l.id+'"><button class="ey" data-a="eye" aria-label="'+(shown(l.id)?"Hide ":"Show ")+esc(l.d.n)+'">'+ic(shown(l.id)?"eye":"off")+'</button><button class="mid" data-a="use"><i style="background:'+l.d.c+'"></i><span>'+esc(l.d.n)+(l.d.k?" "+ic("lock","width:15px;height:15px;vertical-align:-2px"):"")+'<small>'+n+(n===1?" item":" items")+(l.id===S.act?" · plotting here":"")+'</small></span></button><button class="ey" data-a="more" aria-label="Options for '+esc(l.d.n)+'">'+ic("dots")+'</button></div>'}).join("")+'</div><p class="small">Tap a layer to plot in it. Tap the eye to show or hide it.</p>':'<p class="mute">No layers yet. Make one for each thing you\'re mapping, such as drain pits or a green edge.</p>')+
    '<h3>Course map</h3><div class="grp">'+[["photo","Aerial photo","","Jan 2026"+(SH.m.length?", lined up with "+SH.m.length+" mark"+(SH.m.length>1?"s":""):"")]].concat(REFSETS).concat([["names","Names on the map","",""]]).map(r=>'<label class="row tg"><span>'+r[1]+(r[3]?'<small>'+r[3]+'</small>':"")+'</span><input type="checkbox" data-b="'+r[0]+'"'+(S.bg[r[0]]?" checked":"")+'></label>').join("")+'</div>'+
    '<h3>Irrigation and drainage plans</h3><div class="grp">'+PLANSETS.filter(r=>REF[r[0]].length).map(r=>'<label class="row tg"><i style="background:'+r[2]+'"></i><span>'+esc(r[1])+'<small>'+esc(r[3])+'</small></span><input type="checkbox" data-b="'+r[0]+'"'+(S.bg[r[0]]?" checked":"")+'></label>').join("")+'</div>'+
    (dl.length?'<h3>Recently deleted</h3><div class="grp">'+dl.map(r=>'<div class="row"><span class="gt">'+esc(r.d.sn||r.d.n)+'<small>'+(r.kind==="layer"?"Layer":"From "+esc(CUR[r.d.l].d.n))+" · "+esc(r.who)+'</small></span><button class="lk" data-back="'+r.id+'">Put back</button></div>').join("")+'</div>':"")+
    '<p class="small">Surveying as <b>'+esc(S.me||"nobody yet")+'</b>. <button class="lk in" id="cw">Change</button></p>');
  $("#nl").onclick=()=>newLayer();$("#cw").onclick=()=>whoSheet(layerSheet);
  if($("#ll"))$("#ll").onclick=e=>{const b=e.target.closest("[data-a]");if(!b)return;const id=b.closest(".row").dataset.id;
    if(b.dataset.a==="eye"){S.vis[id]=shown(id)?0:1;put("vis",S.vis);draw();keepScroll(layerSheet)}else if(b.dataset.a==="use"){S.act=id;S.vis[id]=1;S.last=null;put("act",id);put("vis",S.vis);draw();dock();closeSheet();zoomLayer(id)}else layerOpts(id)};
  $$("[data-b]").forEach(b=>b.onchange=()=>{const k=b.dataset.b;S.bg[k]=b.checked?1:0;put("bg",S.bg);if(b.checked&&!R.on&&k!=="main"&&PLANSETS.some(p=>p[0]===k)){S.follow=false;zoomPlan(k)}drawRef()});
  $$("[data-back]").forEach(b=>b.onclick=()=>needMe(()=>{const r=CUR[b.dataset.back];(r.d.sc?Object.values(CUR).filter(x=>x.kind==="item"&&x.del&&x.d.sc===r.d.sc):[r]).forEach(x=>change(x.kind,x.id,x.d));toast((r.d.sn||r.d.n)+" is back.");layerSheet()}));
}
const things=l=>{const a=items(l),z=new Set();let n=0;a.forEach(r=>{if(r.d.sc)z.add(r.d.sc);else n++});return n+z.size};
function keepScroll(f){const y=$(".sheet").scrollTop;f();$(".sheet").scrollTop=y}
function zoomLayer(id){const v=[].concat(...items(id).map(r=>r.d.v.map(p=>[p[0],p[1]])));if(v.length&&!S.follow||v.length&&!R.on)map.fitBounds(L.latLngBounds(v).pad(.15),{...pad(),maxZoom:20})}
function layerOpts(id){
  const l=layer(id),all=items(id),it=all.filter(r=>!r.d.sc),zs=Object.values(scans()).filter(s=>s.l===id),A=it.filter(r=>r.d.k==="ar").reduce((s,r)=>s+areaOf(r.d.v),0),Ln=it.filter(r=>r.d.k==="ln").reduce((s,r)=>s+lineLen(r.d.v),0);let c=l.d.c;
  sheet('<h2>'+esc(l.d.n)+'</h2><p class="mute">'+[it.length||!zs.length?it.filter(r=>r.d.k==="pt").length+" points":"",Ln?fmtD(Ln)+" of line":"",A?fmtA(A)+" in total":"",zs.length?zs.length+(zs.length===1?" scan":" scans"):""].filter(Boolean).join(" · ")+'</p><div class="acts"><button class="btn go" id="oe">Export</button><button class="btn soft" id="os">Share a link</button><button class="btn soft" id="oo">Show only this</button><button class="btn soft" id="ok">'+(l.d.k?"Unlock":"Lock")+'</button></div>'+
    (zs.length?'<h3>Scans</h3><div class="grp">'+zs.reverse().map(s=>'<button class="row li" data-z="'+s.id+'"><span class="gt">'+esc(s.n)+'<small>'+scanPts(s).length.toLocaleString("en-AU")+' points · '+esc(when(s.at))+'</small></span></button>').join("")+'</div>':"")+
    (it.length?'<h3>In this layer</h3><div class="grp">'+it.slice().reverse().slice(0,60).map(r=>'<button class="row li" data-i="'+r.id+'"><span class="gt">'+esc(r.d.n)+'<small>'+(r.d.k==="pt"?"Point":r.d.k==="ln"?"Line, "+fmtD(lineLen(r.d.v)):"Area, "+fmtA(areaOf(r.d.v)))+(howOf(r.d.v)!=="r"?" · "+SRC[howOf(r.d.v)].toLowerCase():"")+'</small></span></button>').join("")+'</div>':"")+
    (l.d.k?"":'<h3>Change it</h3><label>Name<input id="on" maxlength="60" value="'+esc(l.d.n)+'" autocomplete="off"></label>'+swatch(c)+'<div class="acts"><button class="btn soft" id="ov">Save changes</button><button class="btn soft red" id="od">Delete layer</button></div>'));
  $("#oe").onclick=()=>exportSheet({layers:[id]});$("#os").onclick=()=>share(l.d.n,PAGE+"?layer="+id);
  $("#oo").onclick=()=>{layers().forEach(x=>{S.vis[x.id]=x.id===id?1:0});EXTRA().forEach(k=>{S.bg[k]=0});put("vis",S.vis);put("bg",S.bg);draw();drawRef();closeSheet();S.follow=false;zoomLayer(id)};
  $("#ok").onclick=()=>needMe(()=>{change("layer",id,{...l.d,k:l.d.k?0:1});layerOpts(id)});
  $$("[data-z]").forEach(b=>b.onclick=()=>scanView(b.dataset.z));
  $$("[data-i]").forEach(b=>b.onclick=()=>{const r=CUR[b.dataset.i];S.vis[id]=1;put("vis",S.vis);S.follow=false;centre(middle(r.d.v),Math.max(19,map.getZoom()));itemSheet(r.id)});
  $$("#cs button").forEach(b=>b.onclick=()=>{c=b.dataset.c;$$("#cs button").forEach(x=>x.setAttribute("aria-pressed",String(x===b)))});
  if($("#ov"))$("#ov").onclick=()=>needMe(()=>{const n=$("#on").value.trim();if(!n)return;change("layer",id,{...l.d,n,c});closeSheet();toast("Saved.")});
  if($("#od"))$("#od").onclick=()=>{sheet('<h2>Delete “'+esc(l.d.n)+'”?</h2><p class="mute">It goes for everyone, with the '+things(id)+' item'+(things(id)===1?"":"s")+' in it. You can put it back from the bottom of Layers.</p><div class="acts"><button class="btn bad" id="dy">Delete layer</button><button class="btn soft" data-close>Keep it</button></div>');$("#dy").onclick=()=>needMe(()=>{change("layer",id,l.d,1);if(S.act===id){S.act="";put("act","")}S.last=null;closeSheet();dock()})};
}
function when(s){const d=new Date(s);return isNaN(d)?"":d.toLocaleDateString("en-AU",{day:"numeric",month:"short",year:"numeric"})+", "+d.toLocaleTimeString("en-AU",{hour:"numeric",minute:"2-digit"})}
const gridOf=()=>setting("grid").r||"2020";
function itemSheet(id,edit){
  const r=CUR[id];if(!r||r.del)return;if(r.d.sc)return scanView(r.d.sc);const d=r.d,l=CUR[d.l],p=d.v[0],how=howOf(d.v),acc=d.v.map(q=>q[3]).filter(x=>x!=null),c=EN(p,gridOf(),gridOf());S.sel=id;draw();
  const rows=d.k==="pt"?[["Easting",c.E.toFixed(3)],["Northing",c.N.toFixed(3)],["Height",p[2]!=null?p[2].toFixed(3)+" m (guide only)":"Not recorded"]]:d.k==="ln"?[["Length",fmtD(lineLen(d.v))],["Corners",d.v.length]]:[["Area",fmtA(areaOf(d.v))],["Around the edge",fmtD(lineLen(d.v,true))],["Corners",d.v.length]];
  rows.push(["How",SRC[how]+(acc.length?", ± "+fmtD(Math.max(...acc)):"")],["Plotted",(d.by||r.who)+", "+when(d.at)],["Layer",l.d.n]);
  sheet('<h2>'+esc(d.n||"No name")+'</h2>'+(d.t?'<p class="mute">'+esc(d.t)+'</p>':"")+'<dl>'+rows.map(x=>'<dt>'+x[0]+'</dt><dd>'+esc(x[1])+'</dd>').join("")+'</dl><div class="acts"><button class="btn go" id="ig">Take me there</button><button class="btn soft" id="ie">Export</button><button class="btn soft" id="is">Share location</button><button class="btn soft" id="ir">'+(d.k==="pt"?"Move it":"Reshape")+'</button></div><h3>Name and note</h3><label>Name<input id="in" maxlength="80" value="'+esc(d.n)+'" autocomplete="off"></label><label>Note<textarea id="it" maxlength="400" rows="2">'+esc(d.t)+'</textarea></label><label>Layer<select id="il">'+layers().map(x=>'<option value="'+x.id+'"'+(x.id===d.l?" selected":"")+'>'+esc(x.d.n)+'</option>').join("")+'</select></label><div class="acts"><button class="btn soft" id="iv">Save changes</button><button class="btn soft red" id="ix">Delete</button></div>',{onClose:()=>{S.sel=null;draw()}});
  $("#ig").onclick=()=>go(d.n,middle(d.v).slice(0,2),d.t);$("#ie").onclick=()=>exportSheet({item:id});$("#ir").onclick=()=>reshape(id);
  $("#is").onclick=()=>{const m=middle(d.v);share(d.n+" ("+l.d.n+")",PAGE+"?item="+id,m)};
  $("#iv").onclick=()=>{if(!canEdit(d.l)||!canEdit($("#il").value))return;needMe(()=>{change("item",id,{...d,n:$("#in").value.trim(),t:$("#it").value.trim(),l:$("#il").value});closeSheet();toast("Saved.")})};
  $("#ix").onclick=()=>{if(!canEdit(d.l))return;needMe(()=>{change("item",id,d,1);S.last=null;closeSheet();dock();toast(d.n+" deleted. You can put it back from Layers.",6000)})};
  if(edit){$("#in").focus();$("#in").select()}
}
function refSheet(r){const src=esc((REFALL().find(s=>REF[s[0]].includes(r))||[])[3]||"");
  if(r.ln){sheet('<h2>'+esc(r.n)+'</h2><p class="mute">'+esc(r.k)+(r.t?" · "+esc(r.t):"")+'</p>'+(/^Water/.test(r.k)?"":'<dl><dt>Length</dt><dd>'+Math.round(lineLen(r.v))+' m</dd></dl>')+'<p class="small">'+src+'.</p>');return}
  const ll=bg(r.ll),c=EN(ll,gridOf(),gridOf());sheet('<h2>'+esc(r.n)+'</h2><p class="mute">'+esc(r.k)+(r.t?" · "+esc(r.t):"")+'</p><dl><dt>Easting</dt><dd>'+c.E.toFixed(1)+'</dd><dt>Northing</dt><dd>'+c.N.toFixed(1)+'</dd></dl><p class="small">'+src+'. To fix the spot for good, stand on it and plot a point.</p><button class="btn go w" id="rg">Take me there</button>');$("#rg").onclick=()=>go(r.n,ll,r.t)}
async function share(title,url,ll){
  if(TEST)url+="&test=1";const g=ll?"https://www.google.com/maps?q="+ll[0].toFixed(7)+","+ll[1].toFixed(7):"";
  sheet('<h2>Share '+esc(title)+'</h2><div class="stack">'+(navigator.share?'<button class="btn go" id="s1">Send the link</button>':"")+'<button class="btn '+(navigator.share?"soft":"go")+'" id="s2">Copy the link</button>'+(g?'<button class="btn soft" id="s3">Copy a Google Maps link</button>':"")+'</div><p class="small">'+(g?"The first link opens it here, with Take me there. The Google Maps one is for a contractor who only needs to find it.":"The link opens the map with only this layer showing.")+'</p>');
  const cp=async(u,b)=>{try{await navigator.clipboard.writeText(u);b.textContent="Copied"}catch(e){prompt("Copy this link:",u)}};
  if($("#s1"))$("#s1").onclick=()=>navigator.share({title:"Ranfurlie survey: "+title,url}).catch(()=>{});$("#s2").onclick=e=>cp(url,e.target);if($("#s3"))$("#s3").onclick=e=>cp(g,e.target);
}

/* ---------- export ---------- */
const FMT=[["dxf","12d or CAD","DXF"],["kml","Google Earth or Cirrus Pro","KML"],["csv","Spreadsheet","CSV"],["zip","GIS","Shapefile"]];
const stamp=s=>{const d=new Date(s);return isNaN(d)?"":new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,16).replace("T"," ")};
function rowOf(r){const l=CUR[r.d.l];return {layer:l.d.n,col:l.d.c,name:r.d.n,type:r.d.k,v:r.d.v,note:r.d.t||"",by:r.d.by||r.who,at:stamp(r.d.at),how:SRC[howOf(r.d.v)]}}
function refRows(k){const s=REFALL().find(x=>x[0]===k);return REF[k].map(r=>({layer:k==="outline"?"Traced "+r.k:s[1],col:k==="outline"?"#ffffff":(r.c||s[2]),name:r.n,type:r.ln?"ln":r.v?"ar":"pt",v:(r.v||[r.ll]).map(p=>bg(p).concat([null,null,"m"])),note:r.t||"",by:"",at:"",how:s[3]}))}
function exportSheet(o){
  o=o||{};const g=setting("grid"),one=o.item&&CUR[o.item],ls=layers();let f=get("fmt","dxf"),gr=g.d12||g.r||"2020";
  const pick=new Set(one?[]:(o.layers||ls.filter(l=>shown(l.id)&&items(l.id).length).map(l=>l.id)));
  sheet('<h2>Export'+(one?" "+esc(one.d.n):"")+'</h2>'+(one?"":'<h3>What to export</h3><div class="grp">'+(ls.length?ls.map(l=>'<label class="row tg"><i style="background:'+l.d.c+'"></i><span>'+esc(l.d.n)+'<small>'+items(l.id).length+' items</small></span><input type="checkbox" data-l="'+l.id+'"'+(pick.has(l.id)?" checked":"")+'></label>').join(""):'<div class="row"><span class="mute">No survey layers yet</span></div>')+'</div><details><summary>Add things from the course map</summary><div class="grp">'+REFALL().filter(s=>REF[s[0]].length).map(s=>'<label class="row tg"><span>'+s[1]+'<small>'+s[3]+'</small></span><input type="checkbox" data-l="ref:'+s[0]+'"></label>').join("")+'</div></details>')+
    '<h3>What it\'s for</h3><div class="fm">'+FMT.map(x=>'<button class="opt'+(x[0]===f?" sel":"")+'" data-f="'+x[0]+'">'+x[1]+'<small>'+x[2]+'</small></button>').join("")+'</div><div id="gx"><h3>Grid</h3><div class="seg">'+[["2020","GDA2020"],["94","GDA94"]].map(x=>'<button data-g="'+x[0]+'" aria-pressed="'+(x[0]===gr)+'">'+x[1]+'</button>').join("")+'</div><p class="small">'+(g.d12?"Our 12d job is in "+(g.d12==="94"?"GDA94":"GDA2020")+". ":"The two are about 1.5 m apart, so it has to match the job it's going into. ")+(g.r?"":"The rover's own grid hasn't been checked against 12d yet, so treat this as not confirmed. Do the check from the card at the top.")+'</p></div><div class="acts" style="margin-top:16px"><button class="btn go" id="xd">Save the file</button><button class="btn soft" id="xs">Send it</button></div><p class="small">MGA zone 55, metres. Heights are a guide only.</p>');
  const gv=()=>{$("#gx").style.display=f==="kml"?"none":""};gv();
  $$("[data-f]").forEach(b=>b.onclick=()=>{f=b.dataset.f;put("fmt",f);$$("[data-f]").forEach(x=>x.classList.toggle("sel",x===b));gv()});$$("[data-g]").forEach(b=>b.onclick=()=>{gr=b.dataset.g;$$("[data-g]").forEach(x=>x.setAttribute("aria-pressed",String(x===b)))});
  $$("[data-l]").forEach(b=>b.onchange=()=>{b.checked?pick.add(b.dataset.l):pick.delete(b.dataset.l)});
  const make=()=>{let rows=[],nm;if(one){rows=[rowOf(one)];nm=one.d.n}else{pick.forEach(k=>{rows=rows.concat(k.startsWith("ref:")?refRows(k.slice(4)):items(k).map(rowOf))});nm=pick.size===1&&!String([...pick][0]).startsWith("ref:")?CUR[[...pick][0]].d.n:"survey"}
    if(!rows.length){toast("Pick something with points in it first.");return null}const from=g.r||"2020",b="Ranfurlie_"+ascii(nm).replace(/[^A-Za-z0-9]+/g,"_").replace(/^_+|_+$/g,"").slice(0,40)+(f==="kml"?"":"_GDA"+(gr==="94"?"94":"2020"))+"_"+stamp(now()).slice(0,10);
    const T={dxf:()=>["dxf",dxf(rows,from,gr),"application/dxf"],kml:()=>["kml",kml(rows,"Ranfurlie "+nm),"application/vnd.google-earth.kml+xml"],csv:()=>["csv",csv(rows,from,gr),"text/csv"],zip:()=>["zip",shp(rows,from,gr,b),"application/zip"]}[f]();return {name:b+"."+T[0],data:T[1],type:T[2],n:rows.length}};
  $("#xd").onclick=()=>{const x=make();if(!x)return;const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([x.data],{type:x.type}));a.download=x.name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},2000);toast("Saved to Downloads: "+x.name,6000)};
  const tf=typeof File==="function"?new File(["x"],"x.csv",{type:"text/csv"}):null;if(!(tf&&navigator.canShare&&navigator.canShare({files:[tf]})))$("#xs").style.display="none";
  $("#xs").onclick=async()=>{const x=make();if(!x)return;let q=new File([x.data],x.name,{type:x.type});if(!navigator.canShare({files:[q]}))q=new File([x.data],x.name,{type:"text/plain"});if(!navigator.canShare({files:[q]})){toast("This device can't send that type of file. Save it instead, then attach it.");return}try{await navigator.share({files:[q],title:x.name})}catch(e){if(e.name!=="AbortError")toast("Couldn't send it. Save the file instead.")}};
}

/* ---------- rover sheet, checks, instructions ---------- */
function roverSheet(){
  const g=R.g,f=fresh(),can="serial" in navigator,gd=setting("grid"),a=accNow();
  sheet('<h2>Rover</h2>'+(R.err?'<p class="note bad">'+esc(R.err)+'</p>':"")+(!can?'<p class="note bad">This browser can\'t talk to the rover. Open this page in Google Chrome on the ToughPad or the H6. You can still look at the map, plot by hand and export from here.</p>':"")+
    (R.on?'<dl><dt>Fix</dt><dd>'+(f?FIX[g.q]||g.q:"Nothing coming through")+'</dd><dt>Accuracy</dt><dd>'+(f&&a!=null?"± "+fmtD(a)+" across":"Not sent")+'</dd><dt>Satellites</dt><dd>'+(f&&isFinite(g.sat)?g.sat:"–")+'</dd><dt>Corrections</dt><dd>'+(f&&isFinite(g.age)?Math.round(g.age)+" s old":f&&g.q>=4?"Arriving":"None")+'</dd></dl>'+(f&&g.dec<6?'<p class="note">The rover is rounding its position to about '+fmtD(1855*Math.pow(10,-g.dec))+' steps before sending it. That\'s a setting on the rover.</p>':"")+'<button class="btn soft w" id="rx">Disconnect</button>':can?'<button class="btn go w" id="rc">Connect the rover</button>':"")+
    '<h3>Pole height</h3><label>From the ground to the bottom of the rover, in metres<input id="rp" inputmode="decimal" value="'+(S.pole!=null?S.pole:"")+'" placeholder="1.800" autocomplete="off"></label><p class="small">Only used for heights. Leave it blank and no heights are recorded.</p>'+
    (R.on?'<h3>Checks</h3><div class="stack"><button class="btn soft" id="r12">Check it against 12d</button><button class="btn soft" id="rph">Line the photo up with the rover</button></div><p class="small">'+(gd.r?"Rover checked against 12d: "+(gd.r==="94"?"GDA94":"GDA2020")+". ":"Not checked against 12d yet. ")+(SH.m.length?"Photo lined up with "+SH.m.length+" mark"+(SH.m.length>1?"s":"")+", moved "+fmtD(Math.hypot(SH.e,SH.n))+".":"Photo not lined up yet: it can sit up to about 1 m out.")+'</p>':"")+
    '<h3>If it won\'t connect</h3>'+FIXIT);
  if($("#rc"))$("#rc").onclick=connect;if($("#rx"))$("#rx").onclick=()=>{disconnect();closeSheet()};
  $("#rp").onchange=()=>{const v=$("#rp").value.trim().replace(",","."),n=Number(v);if(v===""){S.pole=null}else if(!isFinite(n)||n<0||n>5){toast("Pole height should be in metres, such as 1.8.");return}else S.pole=n;put("pole",S.pole);toast(S.pole==null?"No pole height: heights won't be recorded.":"Pole height "+S.pole+" m.")};
  if($("#r12"))$("#r12").onclick=check12;if($("#rph"))$("#rph").onclick=lineUp;
}
function poleSheet(){sheet('<h2>Rover connected</h2><p class="mute">How high is the pole? From the ground to the bottom of the rover.</p><label>Metres<input id="pp" inputmode="decimal" placeholder="1.800" autocomplete="off"></label><div class="acts"><button class="btn go" id="ps">Set it</button><button class="btn soft" data-close>Skip: no heights</button></div><p class="small">It only matters for heights. You can change it from the card at the top.</p>');$("#ps").onclick=()=>{const n=Number($("#pp").value.trim().replace(",","."));if(!(n>0&&n<=5)){toast("Type it in metres, such as 1.8.");return}S.pole=n;put("pole",n);closeSheet()}}
function check12(){
  let P=null;
  sheet('<h2>Check against 12d</h2><p class="mute">Stand the pole on a point you already have in 12d. Type in what 12d says, then take the shot.</p><div class="two"><label>12d easting<input id="ce" inputmode="decimal" autocomplete="off" placeholder="345700.000"></label><label>12d northing<input id="cn" inputmode="decimal" autocomplete="off" placeholder="5779200.000"></label></div><button class="btn go w" id="cs2">Take the shot</button><div id="co"></div>');
  const num=i=>{const v=$(i).value.replace(/[\s,]/g,"");return v===""?NaN:Number(v)};
  $("#cs2").onclick=()=>{const e=num("#ce"),n=num("#cn");if(!isFinite(e)||!isFinite(n)){toast("Type in the easting and northing from 12d.");return}shoot(10,v=>{P=v;res(e,n)})};
  function res(e,n){
    const c=mga(P[0],P[1]),de=c.E-e,dn=c.N-n,d=Math.hypot(de,dn),o=$("#co");if(!o)return;const t=fmtD(de)+(de>=0?" east, ":" west, ")+fmtD(dn)+(dn>=0?" north":" south");
    const save=(r,x)=>needMe(()=>{change("set","S.grid",{r,d12:x,de:+de.toFixed(3),dn:+dn.toFixed(3),at:new Date(now()).toISOString()});closeSheet();toast("Saved. Exports now match the 12d job.")});
    if(d<=.05){o.innerHTML='<p class="note ok"><b>Matches 12d, '+fmtD(d)+' apart.</b></p><h3>Which grid is that 12d job in?</h3><div class="acts"><button class="btn soft" id="g2">GDA2020</button><button class="btn soft" id="g9">GDA94</button></div><p class="small">It\'s in the 12d project details. If you don\'t know, close this: nothing changes.</p>';$("#g2").onclick=()=>save("2020","2020");$("#g9").onclick=()=>save("94","94")}
    else if(Math.hypot(de-.486,dn-1.468)<=.15){o.innerHTML='<p class="note ok"><b>Same spot, two grids.</b> The rover works in GDA2020 and the 12d job is in GDA94. That accounts for the gap ('+t+').</p><button class="btn go w" id="g1">Use that for exports</button>';$("#g1").onclick=()=>save("2020","94")}
    else if(Math.hypot(de+.486,dn+1.468)<=.15){o.innerHTML='<p class="note ok"><b>Same spot, two grids.</b> The rover works in GDA94 and the 12d job is in GDA2020. That accounts for the gap ('+t+').</p><button class="btn go w" id="g1">Use that for exports</button>';$("#g1").onclick=()=>save("94","2020")}
    else o.innerHTML='<p class="note bad"><b>'+(Math.hypot(c.E-n,c.N-e)<5?"The easting and northing look swapped.":"Doesn't match: "+t+".")+'</b> Check it\'s the right point and the pole was upright, then try again.</p>';
  }
}
function lineUp(){
  const m=SH.m,sp=m.length>1?Math.max(...m.map(x=>{const k=perDeg(x.p[0]);return Math.hypot((x.p[1]-x.q[1])*k.x-SH.e,(x.p[0]-x.q[0])*k.y-SH.n)})):null;
  sheet('<h2>Line up the photo</h2><p class="mute">The photo can sit up to about a metre off the rover. Shoot a few things you can see clearly in it, such as path corners, pit lids or the edge of concrete. Only the photo and the course map move. Survey points never do.</p>'+(m.length?'<p class="note ok">'+m.length+' mark'+(m.length>1?"s":"")+' so far. Photo moved '+fmtD(Math.hypot(SH.e,SH.n))+'.'+(sp!=null?" Marks agree to within "+fmtD(sp)+".":" Do at least three, spread around the course.")+'</p>':"")+'<ol class="ol"><li>Stand the pole on something you can see in the photo.</li><li>Take the shot.</li><li>Move the map so the cross sits on that same thing in the photo.</li></ol><button class="btn go w" id="lu">Take the shot</button>'+(m.length?'<button class="btn soft red w" id="lr">Start again from scratch</button>':""));
  $("#lu").onclick=()=>needMe(()=>{if(!full()){toast("Wait for the full RTK fix (green).");return}closeSheet();shoot(5,v=>{S.follow=false;centre(v,21);setTimeout(()=>cross("Put the cross on that same spot in the photo","That's it",ll=>{endCross();const q=move([ll.lat,ll.lng],-SH.e,-SH.n),k=perDeg(v[0]),d=Math.hypot((v[1]-q[1])*k.x,(v[0]-q[0])*k.y);if(d>6){toast("That's "+fmtD(d)+" away, too far to be the same thing. Not used.",7000);return}change("set","S.base",{m:SH.m.concat([{p:[v[0],v[1]],q:[+q[0].toFixed(9),+q[1].toFixed(9)],by:S.me,at:new Date(now()).toISOString()}])});drawRef();lineUp()},endCross),50)})});
  if($("#lr"))$("#lr").onclick=()=>needMe(()=>{change("set","S.base",{m:[]});drawRef();lineUp()});
}
const FIXIT='<div class="grp"><details class="row dt"><summary>The rover isn\'t in the list</summary><p>Pair it in the device\'s Bluetooth settings first. “Previously connected” in those settings is normal: the real connection is made from this page.</p><p><b>On the H6:</b> Settings &gt; Apps &gt; Chrome &gt; Permissions &gt; Nearby devices &gt; Allow, then restart the H6.</p></details><details class="row dt"><summary>“Couldn\'t connect”</summary><p>Something else has the rover. Close 12d and any South app, and turn Bluetooth off on the other tablet. If that doesn\'t do it, turn the rover off and on.</p></details><details class="row dt"><summary>It connects but never goes green</summary><p>Get out in the open, away from trees and the shed, and give it a few minutes. If it says “No corrections”, the rover has lost its correction service: check its SIM or signal.</p></details></div>';
function helpSheet(){
  sheet('<h2>How to use this</h2><h3>Every time</h3><ol class="ol"><li>Turn the rover on. Close 12d and any South app: only one thing can use the rover at a time.</li><li>Tap <b>Connect the rover</b> and pick it from the list.</li><li>Wait outside for the card at the top to go green: <b>Full RTK fix</b>.</li></ol><h3>Plot something</h3><ol class="ol"><li>Tap the layer name and pick a layer, or make a new one. One layer for each kind of thing: drain pits, a green edge, a cable run.</li><li><b>Point:</b> stand the pole on it, hold it upright and still, tap Point. It saves by itself. Tap <b>Name it</b> once and the next ones count up: Pit 1, Pit 2, Pit 3.</li><li><b>Line or area:</b> tap Add corner at each corner, then Finish. For curves, tap <b>Walk the edge</b> and it drops corners as you go.</li><li><b>Measure</b> gives you a distance or an area without saving it.</li></ol><h3>Scan a green</h3><ol class="ol"><li>Fix the rover to the cart or mower, upright and solid. Measure from the turf to the bottom of the rover.</li><li>Tap <b>Scan</b>, type that height in, pick how often it logs, and start.</li><li>Drive one lap around the edge, then up and back about 1.5 m apart, at walking pace. It logs by itself and uploads as it goes. If the fix drops out it stops and tells you.</li><li>Tap <b>Finish</b> for the green in 3D, with its slopes. <b>Save the points</b> gives you the file for the pin tool or 12d.</li></ol><h3>Find something again</h3><p>Tap it on the map, then <b>Take me there</b>. The arrow turns as you walk. In the last metre and a half it shows how far north, south, east or west to move. It works for sprinkler heads, valves and today\'s pins too: turn them on in Layers.</p><h3>Get a file out</h3><p>Tap the export button at the top. Pick the layers, pick what it\'s for (12d, Google Earth, spreadsheet, GIS) and save it. To export one thing, tap it on the map first.</p><h3>No signal</h3><p>Keep going. Everything is kept on the device and uploads when it\'s back in range. Open this page once on Wi-Fi first so the map is saved. <span id="hs"></span></p><h3>What to trust</h3><p>Solid dots and lines came off the rover with a full fix. Hollow dots and dashed lines were rough or put on by hand. The photo and the course map are only good to about 1 to 2 m. Use 12d for levels, volumes, boundaries and anything a contractor builds from.</p><h3>If it won\'t connect</h3>'+FIXIT);
  swState();
}

/* ---------- links in ---------- */
let linked=false;
function openLink(){
  if(linked)return;const i=QS.get("item"),l=QS.get("layer");if(!i&&!l){linked=true;return}
  const r=CUR[i||l];if(!r||r.del){if(S.rev&&S.online){linked=true;toast("That one has been deleted.")}return}linked=true;S.follow=false;
  if(i){S.vis[r.d.l]=1;draw();const v=r.d.v.map(p=>[p[0],p[1]]);if(v.length>1)map.fitBounds(L.latLngBounds(v).pad(.3),{...pad(),maxZoom:20});else centre(v[0],20);itemSheet(i)}
  else{layers().forEach(x=>{S.vis[x.id]=x.id===l?1:0});draw();zoomLayer(l)}
}

/* ---------- no signal: keep the page and the photo on the device ---------- */
let swMsg="";
function swState(){const e=$("#hs");if(e)e.innerHTML=swMsg?"<b>"+esc(swMsg)+"</b>":""}
if("serviceWorker" in navigator&&!DEMO&&/github\.io$/.test(location.hostname)){
  navigator.serviceWorker.register("sw.js").then(()=>navigator.serviceWorker.ready).then(r=>setTimeout(()=>r.active&&r.active.postMessage("keep"),6000)).catch(()=>{});
  navigator.serviceWorker.addEventListener("message",e=>{const d=e.data||{};if(d.kept!=null){swMsg=d.kept>=d.of?"The map is saved on this device.":"Saving the map: "+Math.round(d.kept/d.of*100)+"%.";swState()}});
}

/* ---------- go ---------- */
$("#fix").onclick=()=>{R.err="";roverSheet()};$("#bLayers").onclick=layerSheet;$("#bOut").onclick=()=>exportSheet();$("#bHelp").onclick=helpSheet;$("#bFit").onclick=()=>{S.follow=false;$("#bLocate").classList.remove("on");fitCourse()};
$("#bLocate").onclick=()=>{S.follow=true;$("#bLocate").classList.add("on");if(!R.on)phone();const h=here();if(h)centre(h.ll,Math.max(20,map.getZoom()));else{toast(R.on?"Waiting for the rover…":"Finding you with this device's own GPS…");const t=setInterval(()=>{const q=here();if(q){clearInterval(t);if(S.follow)centre(q.ll,19)}},500);setTimeout(()=>clearInterval(t),25000)}};
addEventListener("online",()=>{flush();pull()});addEventListener("beforeunload",e=>{if(CAP||(SCAN&&!SCAN.paused)){if(SCAN)keepScan();e.preventDefault()}});
document.addEventListener("visibilitychange",async()=>{if(document.visibilityState!=="visible")return;flush();pull();try{if(R.on&&navigator.wakeLock)R.wake=await navigator.wakeLock.request("screen")}catch(e){}});
setInterval(()=>{status();if($("#nav")&&!fresh())navTick()},1000);setInterval(()=>{if(document.visibilityState==="visible"){flush();pull()}},60000);setInterval(()=>{if(S.out.length)flush()},15000);
if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
if(DEMO)demo();
merge();SH=shiftNow();if(S.draft&&S.draft.v)S.mode="draw";scanBack();draw();drawDraft();drawRef();dock();status();loadRef();pull().then(()=>{flush();openLink()});auto();
if(!get("seen",0)&&!QS.get("item")&&!QS.get("layer")&&!QS.get("plan")){put("seen",1);if(!window.SV_QUIET)helpSheet()}

/* a pretend rover for looking around: ?demo=1 */
function demo(){
  const nm=b=>{let c=0;for(let i=0;i<b.length;i++)c^=b.charCodeAt(i);return "$"+b+"*"+("0"+c.toString(16).toUpperCase()).slice(-2)+"\r\n"},pos=window.SV_POS=window.SV_POS||[-38.12069,145.24435],a=(v,w)=>{v=Math.abs(v);const d=Math.floor(v);return String(d).padStart(w,"0")+((v-d)*60).toFixed(7).padStart(10,"0")},t0=Date.now();let t;
  const f={open:async function(){this.readable=new ReadableStream({start:c=>{const en=new TextEncoder();t=setInterval(()=>{const z=()=>(Math.random()-.5)*1.4e-7,q=window.SV_Q||(Date.now()-t0<1500?5:4);c.enqueue(en.encode(nm("GNGGA,215100.00,"+a(pos[0]+z(),2)+",S,"+a(pos[1]+z(),3)+",E,"+q+",31,0.6,"+((window.SV_ALT==null?21.48:window.SV_ALT)+Math.random()*.01).toFixed(3)+",M,3.9,M,1.0,0012")+nm("GNGST,215100.00,0.01,0.01,0.01,0,0.008,0.007,0.014")))},200)},cancel:()=>clearInterval(t)})},close:async()=>{}};
  Object.defineProperty(navigator,"serial",{configurable:true,value:{requestPort:async()=>f,getPorts:async()=>[]}});
}
