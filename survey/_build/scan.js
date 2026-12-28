/* ---------- scan a green (29 Dec 2026) ----------
   Rover fixed to a cart or a mower: logs a point by itself every half second, second or two seconds while it's moving on a full fix, keeps every
   point on the device as it lands and uploads in batches. Saved as ordinary lines of up to PART points so the record sheet and its script need no change:
     item d:{k:'ln', sc scan id, sn scan name, sp part number, sm total so far, v:[[lat,lng,height,accuracy,'r']...], p height of the rover off the ground}
   Never drawn as a line on the hardware map. The surface is worked out here from the points each time; nothing worked out is saved. */
const PART=400,SCMIN=.12;
let SCAN=null,SPIN=0;
const scans=()=>{const m={};items().filter(r=>r.d.sc).forEach(r=>{const s=m[r.d.sc]=m[r.d.sc]||{id:r.d.sc,n:r.d.sn||"Scan",l:r.d.l,at:r.d.at,by:r.d.by,p:r.d.p,parts:[]};s.parts.push(r);if(String(r.d.at)<String(s.at))s.at=r.d.at});
  Object.values(m).forEach(s=>s.parts.sort((a,b)=>a.d.sp-b.d.sp));return m};
const scanPts=s=>[].concat(...s.parts.map(r=>r.d.v));
const keepScan=()=>put("scan",SCAN?{...SCAN,paused:1,times:[]}:null);
function scanStart(){ready(()=>{
  const l=layer(S.act),k=Object.values(scans()).filter(s=>s.l===S.act).length+1;let ev=get("scanEv",.5);
  sheet('<h2>Scan a green</h2><p class="mute">Fix the rover to the cart or mower so it can\'t lean or bounce, then drive. It logs by itself and uploads as it goes.</p>'+
    '<label>Name<input id="zn" maxlength="50" value="'+esc(l.d.n+" scan"+(k>1?" "+k:""))+'" autocomplete="off"></label>'+
    '<label>From the turf to the bottom of the rover, in metres<input id="zh" inputmode="decimal" value="'+esc(get("scanH",""))+'" placeholder="Measure it on the cart, such as 1.950" autocomplete="off"></label>'+
    '<h3>Log a point every</h3><div class="seg" id="ze">'+[[.5,"½ second"],[1,"1 second"],[2,"2 seconds"]].map(x=>'<button data-v="'+x[0]+'" aria-pressed="'+(ev===x[0])+'">'+x[1]+'</button>').join("")+'</div>'+
    '<button class="btn go w" id="zg">Start the scan</button>'+
    '<p class="small">Drive at walking pace. One lap around the edge, then up and back with the lines about 1.5 m apart. Good for slope and shape. Rover heights are only good to about 15 to 30 mm, so it won\'t show bumpiness or topdressing depth.</p>');
  $$("#ze button").forEach(b=>b.onclick=()=>{ev=+b.dataset.v;put("scanEv",ev);$$("#ze button").forEach(x=>x.setAttribute("aria-pressed",String(x===b)))});
  $("#zg").onclick=()=>{const n=$("#zn").value.trim(),h=Number($("#zh").value.trim().replace(",","."));
    if(!n){toast("Give the scan a name.");return}if(!(h>0&&h<=5)){toast("Type the rover's height off the turf in metres, such as 1.95.");$("#zh").focus();return}
    if(!full()){toast(R.on?"Wait for the full RTK fix (green).":"Connect the rover first.");return}
    put("scanH",h);SCAN={id:uid("Z"),n,l:S.act,h,ev,buf:[],part:0,tot:0,dist:0,last:null,lt:0,paused:0,times:[],lo:null,hi:null,lost:0};S.mode="scan";S.follow=true;keepScan();closeSheet();G.draft.clearLayers();dock()};
})}
/* every position the rover sends comes through here */
function scanTick(g){
  const s=SCAN,t=Date.now();s.times.push(t);while(s.times.length>12)s.times.shift();
  if(s.paused)return;
  if(g.q!==4||!isFinite(g.alt)){if(!s.lost){s.lost=1;if(navigator.vibrate)navigator.vibrate([120,80,120]);dock()}return}
  if(s.lost){s.lost=0;dock()}
  if(t-s.lt<s.ev*1000-60)return;
  const p=[+g.lat.toFixed(9),+g.lon.toFixed(9),+(g.alt-s.h).toFixed(3),accNow()!=null?+accNow().toFixed(3):null,"r"];
  if(s.last){const d=gap(s.last,p);if(d<SCMIN)return;if(d<30)s.dist+=d}   /* parked: don't pile points up on one spot */
  s.last=p;s.lt=t;s.buf.push(p);s.tot++;s.lo=s.lo==null?p[2]:Math.min(s.lo,p[2]);s.hi=s.hi==null?p[2]:Math.max(s.hi,p[2]);
  L.circleMarker([p[0],p[1]],{renderer:refCv,pane:"ref",radius:3,stroke:false,fillColor:layer(s.l)?layer(s.l).d.c:"#fff",fillOpacity:.95,interactive:false}).addTo(G.draft);
  if(s.buf.length>=PART)scanSave();else if(s.tot%5===0)keepScan();
  scanNums();
}
function scanSave(){const s=SCAN;if(!s||!s.buf.length)return;const v=s.buf;s.buf=[];s.part++;
  change("item",uid("F"),{k:"ln",l:s.l,n:s.n+" ("+s.part+")",t:"",v,at:new Date(now()).toISOString(),by:S.me,p:s.h,sc:s.id,sn:s.n,sp:s.part,sm:s.tot});keepScan()}
const rate=()=>{const a=SCAN?SCAN.times:[];return a.length>3?(a.length-1)*1000/(a[a.length-1]-a[0]):0};
function scanNums(){const s=SCAN,e=$("#zNum");if(!s||!e)return;e.textContent=s.tot.toLocaleString("en-AU")+" points";const r=rate(),slow=r&&r<.9/s.ev;
  $("#zSub").textContent=fmtD(s.dist)+" driven"+(s.lo!=null?" · "+fmtD(s.hi-s.lo)+" high to low":"")+(slow?" · the rover is only sending "+(r<1.05?"1":r.toFixed(1))+" a second":"")}
function scanDock(){const s=SCAN;return '<div class="dh"><span>Scanning '+esc(s.n)+'</span><button class="lk" id="zX">Cancel</button></div><b class="num" id="zNum"></b><p class="tip" id="zSub"></p>'+
  (s.paused?'<p class="note">Paused. Nothing is being logged.</p>':s.lost||!full()?'<p class="note bad"><b>No full fix.</b> Nothing is being logged. Stop and wait for green.</p>':"")+
  '<div class="r2"><button class="btn '+(s.paused?"go":"soft")+'" id="zP">'+(s.paused?"Carry on":"Pause")+'</button><button class="btn '+(s.paused?"soft":"go")+'" id="zF">Finish</button></div>'}
function scanWire(on){
  on("zP",()=>{const s=SCAN;if(s.paused&&!full()){toast(R.on?"Wait for the full RTK fix (green).":"Connect the rover first.");if(!R.on)connect();return}s.paused=s.paused?0:1;s.lost=0;keepScan();dock()});
  on("zF",()=>{const s=SCAN;if(s.tot<20){toast("Only "+s.tot+" points so far. Drive a bit more, or cancel.");return}scanSave();endScan();scanView(s.id)});
  on("zX",()=>{const s=SCAN;s.paused=1;dock();sheet('<h2>Throw this scan away?</h2><p class="mute">'+s.tot.toLocaleString("en-AU")+' points.</p><div class="acts"><button class="btn bad" id="dy">Throw it away</button><button class="btn soft" data-close>Keep it</button></div>');
    $("#dy").onclick=()=>{items().filter(r=>r.d.sc===s.id).forEach(r=>change("item",r.id,r.d,1));endScan();closeSheet()}});
  scanNums();
}
function endScan(){SCAN=null;S.mode="idle";keepScan();G.draft.clearLayers();draw();dock()}
/* the page was closed or reloaded part way through: pick it up again, paused */
function scanBack(){const s=get("scan",null);if(!s||!s.id||SCAN)return;SCAN={...s,times:[],paused:1,lost:0};S.mode="scan";
  const c=layer(s.l)?layer(s.l).d.c:"#fff";items().filter(r=>r.d.sc===s.id).map(r=>r.d.v).concat([s.buf]).forEach(v=>v.forEach(p=>L.circleMarker([p[0],p[1]],{renderer:refCv,pane:"ref",radius:3,stroke:false,fillColor:c,fillOpacity:.95,interactive:false}).addTo(G.draft)))}

/* ---------- the surface: a flat patch fitted to the points around each spot ----------
   Same idea as the slope maps on the pins page (a plane over about 1 m, every half metre). Returns null if there isn't enough to go on. */
function surface(v){
  const o=v[0],k=perDeg(o[0]),P=v.filter(p=>p[2]!=null).map(p=>[(p[1]-o[1])*k.x,(p[0]-o[0])*k.y,p[2]]);if(P.length<20)return null;
  let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;P.forEach(p=>{x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);y0=Math.min(y0,p[1]);y1=Math.max(y1,p[1])});
  const size=Math.max(x1-x0,y1-y0),st=size>120?2:size>60?1:.5,RR=Math.max(1.5,st*2),B={},bk=(a,b)=>Math.floor(a/RR)+","+Math.floor(b/RR);
  P.forEach(p=>{const q=bk(p[0],p[1]);(B[q]=B[q]||[]).push(p)});
  const near=(x,y,r)=>{const out=[],a=Math.floor(x/RR),b=Math.floor(y/RR),n=Math.ceil(r/RR);for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++)(B[(a+i)+","+(b+j)]||[]).forEach(p=>{const d=Math.hypot(p[0]-x,p[1]-y);if(d<=r)out.push([p[0]-x,p[1]-y,p[2],1-d/r*.8])});return out};
  const fit=N=>{let w=0,sx=0,sy=0,sz=0,xx=0,xy=0,yy=0,xz=0,yz=0;N.forEach(([x,y,z,q])=>{w+=q;sx+=q*x;sy+=q*y;sz+=q*z});sx/=w;sy/=w;sz/=w;
    N.forEach(([x,y,z,q])=>{x-=sx;y-=sy;z-=sz;xx+=q*x*x;xy+=q*x*y;yy+=q*y*y;xz+=q*x*z;yz+=q*y*z});
    const D=xx*yy-xy*xy,tr=(xx+yy)/w,mn=(tr-Math.sqrt(Math.max(0,tr*tr-4*D/w/w)))/2;if(mn<.06)return null;   /* points all along one line can't give a slope */
    const a=(xz*yy-yz*xy)/D,b=(yz*xx-xz*xy)/D;return {z:sz-a*sx-b*sy,a,b}};
  const nx=Math.floor((x1-x0)/st)+1,ny=Math.floor((y1-y0)/st)+1,Z=[],Q=[];let lo=Infinity,hi=-Infinity,cnt=0,ss=0,mx=0,res=0,rn=0;
  for(let j=0;j<ny;j++){Z.push([]);Q.push([]);for(let i=0;i<nx;i++){
    const x=x0+i*st,y=y0+j*st;let N=near(x,y,RR),f=null;
    if(N.length<5)N=near(x,y,RR*1.6);
    /* only where there are points on more than one side, so it doesn't run on past the edge */
    if(N.length>=5){const mxo=N.reduce((s,p)=>s+p[0],0)/N.length,myo=N.reduce((s,p)=>s+p[1],0)/N.length;if(Math.hypot(mxo,myo)<RR*.55){f=fit(N);
      if(f){const e=N.map(p=>Math.abs(p[2]-(f.z+f.a*p[0]+f.b*p[1]))),rm=Math.sqrt(e.reduce((s,q)=>s+q*q,0)/e.length),K=N.filter((p,m)=>e[m]<=Math.max(.04,2.5*rm));if(K.length>=5&&K.length<N.length)f=fit(K)||f}}}
    if(!f){Z[j].push(null);Q[j].push(null);continue}
    const g=Math.hypot(f.a,f.b)*100;Z[j].push(f.z);Q[j].push(g);lo=Math.min(lo,f.z);hi=Math.max(hi,f.z);cnt++;ss+=g;mx=Math.max(mx,g)}}
  if(cnt<12)return null;
  P.forEach(p=>{const i=Math.round((p[0]-x0)/st),j=Math.round((p[1]-y0)/st);if(Z[j]&&Z[j][i]!=null){const N=near(p[0],p[1],RR),f=N.length>=5&&fit(N);if(f){res+=(p[2]-f.z)*(p[2]-f.z);rn++}}});
  const all=[].concat(...Q).filter(q=>q!=null).sort((a,b)=>a-b);
  return {Z,Q,nx,ny,st,lo,hi,area:cnt*st*st,mean:ss/cnt,p95:all[Math.floor(all.length*.95)],fit:rn?Math.sqrt(res/rn):null,n:P.length};
}
const SLOPE=[[1,"#a9d8ef","Under 1%"],[2,"#9bd3a0","1 to 2%"],[3,"#f3dc7a","2 to 3%"],[4,"#f0a860","3 to 4%"],[6,"#d9704f","4 to 6%"],[1e9,"#a3262a","Over 6%"]];
const slopeCol=q=>SLOPE.find(s=>q<s[0])[1];
const hexmix=(a,b,t)=>"rgb("+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t)).join(",")+")";
const HT=["#2b5c8a","#4fa3b5","#a8d08d","#f2e08a","#d98b4f"],highCol=t=>{t=Math.max(0,Math.min(.9999,t))*4;const i=Math.floor(t);return hexmix(HT[i],HT[i+1],t-i)};
function scanView(id){
  const s=scans()[id];if(!s){toast("That scan isn't here any more.");return}
  const F=surface(scanPts(s)),dl=when(s.at);let by="slope",ex=5,rot=-.6;
  sheet('<h2>'+esc(s.n)+'</h2><p class="mute">'+esc((s.by||"")+", "+dl)+'</p>'+(F?'<canvas id="z3" aria-label="The green in 3D. Drag to turn it."></canvas><div class="seg" id="zb"><button data-v="slope" aria-pressed="true">Slope</button><button data-v="high" aria-pressed="false">Height</button></div><div class="zk" id="zk"></div>'+
    '<h3>Make the heights stand out</h3><div class="seg" id="zx">'+[1,5,10].map(x=>'<button data-v="'+x+'" aria-pressed="'+(x===5)+'">'+(x===1?"True":"×"+x)+'</button>').join("")+'</div>'+
    '<dl><dt>Points</dt><dd>'+F.n.toLocaleString("en-AU")+'</dd><dt>Covered</dt><dd>'+fmtA(F.area)+'</dd><dt>High to low</dt><dd>'+fmtD(F.hi-F.lo)+'</dd><dt>Average slope</dt><dd>'+F.mean.toFixed(1)+'%</dd><dt>Steepest parts</dt><dd>'+F.p95.toFixed(1)+'%</dd>'+(F.fit!=null?'<dt>Points agree to</dt><dd>± '+fmtD(F.fit)+'</dd>':"")+'</dl>':
    '<p class="note">Not enough spread to draw a surface yet. The points are saved. Drive more lines across the green, not just one.</p>')+
    '<div class="acts"><button class="btn go" id="zs">Save the points</button><button class="btn soft" id="zm">Show on the map</button></div><p class="small">Easting, northing and height for every point: loads into the pin tool as a slope survey, or into 12d. '+(setting("grid").r?"":"The rover hasn\'t been checked against 12d yet, so the grid isn\'t confirmed. ")+'Heights are a guide, not AHD.</p><button class="btn soft red w" id="zd">Delete this scan</button>',{onClose:()=>{SPIN++}});
  $("#zs").onclick=()=>{const g=setting("grid"),from=g.r||"2020",to=g.d12||from,a=document.createElement("a"),nm="Ranfurlie_"+ascii(s.n).replace(/[^A-Za-z0-9]+/g,"_").slice(0,40)+"_GDA"+(to==="94"?"94":"2020")+"_"+stamp(s.at).slice(0,10)+".csv";
    a.href=URL.createObjectURL(new Blob(["Easting,Northing,Height\r\n"+scanPts(s).filter(p=>p[2]!=null).map(p=>{const c=EN(p,from,to);return c.E.toFixed(3)+","+c.N.toFixed(3)+","+p[2].toFixed(3)}).join("\r\n")+"\r\n"],{type:"text/csv"}));a.download=nm;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},2000);toast("Saved to Downloads: "+nm,6000)};
  $("#zm").onclick=()=>{closeSheet();S.follow=false;S.vis[s.l]=1;put("vis",S.vis);draw();map.fitBounds(L.latLngBounds(scanPts(s).map(p=>[p[0],p[1]])).pad(.15),{...pad(),maxZoom:21})};
  $("#zd").onclick=()=>{if(!canEdit(s.l))return;needMe(()=>{s.parts.forEach(r=>change("item",r.id,r.d,1));closeSheet();toast(s.n+" deleted. You can put it back from Layers.",6000)})};
  if(!F)return;
  const cv=$("#z3"),me=++SPIN;
  const paint=()=>{
    const w=cv.clientWidth,h=cv.clientHeight,dp=Math.min(2,devicePixelRatio||1);if(!w)return;if(cv.width!==Math.round(w*dp)){cv.width=Math.round(w*dp);cv.height=Math.round(h*dp)}
    const c=cv.getContext("2d");c.setTransform(dp,0,0,dp,0,0);c.clearRect(0,0,w,h);
    const cx=(F.nx-1)*F.st/2,cy=(F.ny-1)*F.st/2,cr=Math.cos(rot),sr=Math.sin(rot),tilt=.52,mz=(F.hi+F.lo)/2,ext=Math.hypot(cx,cy)*2,sc=Math.min(w/ext*1.08,h/(ext*tilt+(F.hi-F.lo)*ex*.86)*1.02);
    const pr=(i,j)=>{const x=i*F.st-cx,y=j*F.st-cy,X=x*cr-y*sr,Y=x*sr+y*cr;return [w/2+X*sc,h/2-Y*tilt*sc-(F.Z[j][i]-mz)*ex*.86*sc,Y]};
    const q=[];for(let j=0;j<F.ny-1;j++)for(let i=0;i<F.nx-1;i++){const z=[F.Z[j][i],F.Z[j][i+1],F.Z[j+1][i+1],F.Z[j+1][i]];if(z.some(a=>a==null))continue;const p=[pr(i,j),pr(i+1,j),pr(i+1,j+1),pr(i,j+1)];q.push([p,(p[0][2]+p[2][2])/2,(z[0]+z[1]+z[2]+z[3])/4,(F.Q[j][i]+F.Q[j][i+1]+F.Q[j+1][i+1]+F.Q[j+1][i])/4])}
    q.sort((a,b)=>b[1]-a[1]);c.lineWidth=.8;c.lineJoin="round";
    q.forEach(([p,,z,g])=>{const f=by==="slope"?slopeCol(g):highCol((z-F.lo)/Math.max(.001,F.hi-F.lo));c.fillStyle=f;c.strokeStyle=f;c.beginPath();p.forEach((a,i)=>i?c.lineTo(a[0],a[1]):c.moveTo(a[0],a[1]));c.closePath();c.fill();c.stroke()});
    /* north */
    const nx=-sr,ny=cr*tilt,m=Math.hypot(nx,ny)||1,ox=w-28,oy=30;c.strokeStyle=c.fillStyle=getComputedStyle(cv).color;c.lineWidth=2;c.beginPath();c.moveTo(ox-nx/m*11,oy+ny/m*11);c.lineTo(ox+nx/m*11,oy-ny/m*11);c.stroke();c.font="700 12px system-ui";c.textAlign="center";c.textBaseline="middle";c.fillText("N",ox+nx/m*20,oy-ny/m*20);
  };
  const key=()=>{$("#zk").innerHTML=by==="slope"?SLOPE.map(x=>'<span><i style="background:'+x[1]+'"></i>'+x[2]+'</span>').join(""):'<span><i style="background:'+HT[0]+'"></i>Low</span><span><i style="background:'+HT[2]+'"></i>Middle</span><span><i style="background:'+HT[4]+'"></i>High</span>'};
  $$("#zb button").forEach(b=>b.onclick=()=>{by=b.dataset.v;$$("#zb button").forEach(x=>x.setAttribute("aria-pressed",String(x===b)));key();paint()});
  $$("#zx button").forEach(b=>b.onclick=()=>{ex=+b.dataset.v;$$("#zx button").forEach(x=>x.setAttribute("aria-pressed",String(x===b)));paint()});
  let dx=null,touched=false;cv.onpointerdown=e=>{dx=e.clientX;touched=true;cv.setPointerCapture(e.pointerId)};cv.onpointermove=e=>{if(dx==null)return;rot+=(e.clientX-dx)*.01;dx=e.clientX;paint()};cv.onpointerup=cv.onpointercancel=()=>{dx=null};
  key();paint();
  if(!matchMedia("(prefers-reduced-motion:reduce)").matches){let t0=null;const spin=t=>{if(me!==SPIN||touched||!document.body.contains(cv))return;if(t0==null)t0=t;rot=-.6+(t-t0)*.00025;paint();if(t-t0<13000)requestAnimationFrame(spin)};requestAnimationFrame(spin)}
}
