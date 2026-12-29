/* Ranfurlie pins, the shed's copy (andranf.github.io/ranfurlie-greens/pins/): slope maps for every visitor, and for staff phones "Take me to this pin".
   Not published with the members' page. Staff phones: open the page once with ?crew=1 and it sticks (?crew=0 turns it off). */
(()=>{
const SLOPE_FOR_ALL=true;   /* Andy, 17 Dec 2026: "just show it". false = staff phones only */
const RAMP=[[187,228,255],[136,237,181],[232,211,79],[242,153,78],[214,113,97],[165,82,84]],ST=[.5,1.5,2.5,3.5,5,7],DECL=11.7;   /* colours and the slope (%) each sits at; compass to true north, degrees */
const qs=new URLSearchParams(location.search),el=i=>document.getElementById(i);let crew=false;
try{if(qs.get('crew')==='1')localStorage.setItem('rgc-pins-crew','1');if(qs.get('crew')==='0')localStorage.removeItem('rgc-pins-crew');crew=localStorage.getItem('rgc-pins-crew')==='1'}catch(e){crew=qs.get('crew')==='1'}
let S=null,on=true,made={};try{on=localStorage.getItem('rgc-pins-slope')!=='0'}catch(e){}
const at=(s,x,y)=>{const fx=(x-s.x0)/s.res,fy=(y-s.y0)/s.res,i=Math.floor(fx),j=Math.floor(fy);if(i<0||j<0||i>=s.w-1||j>=s.h-1)return null;const u=fx-i,v=fy-j,k=j*s.w+i,K=[k,k+1,k+s.w,k+s.w+1],w=[(1-u)*(1-v),u*(1-v),(1-u)*v,u*v];let a=0,b=0;for(let q=0;q<4;q++){if(s.sx[K[q]]==null||s.sy[K[q]]==null)return null;a+=s.sx[K[q]]*w[q];b+=s.sy[K[q]]*w[q]}a/=10;b/=10;return{pct:Math.hypot(a,b),gx:a,gy:b}};
const cub=(a,b,c,d,t)=>b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)));
/* the scan (0.5 m points) refined to 12.5 cm with a smooth curve, then one sample per screen pixel, so it stays sharp */
function fine(s){const K=4,W=s.w,H=s.h,w=(W-1)*K+1,h=(H-1)*K+1,P=new Float32Array(w*h),a=s.sx,b=s.sy,rx=[0,0,0,0],ry=[0,0,0,0];
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){const gi=Math.min(Math.floor(i/K),W-2),gj=Math.min(Math.floor(j/K),H-2),u=i/K-gi,v=j/K-gj;let ok=true;
  for(let r=0;r<4&&ok;r++){const o=Math.min(Math.max(gj+r-1,0),H-1)*W,c=[o+Math.max(gi-1,0),o+gi,o+gi+1,o+Math.min(gi+2,W-1)];if(c.some(q=>a[q]==null||b[q]==null)){ok=false;break}rx[r]=cub(a[c[0]],a[c[1]],a[c[2]],a[c[3]],u);ry[r]=cub(b[c[0]],b[c[1]],b[c[2]],b[c[3]],u)}
  if(ok)P[j*w+i]=Math.hypot(cub(...rx,v),cub(...ry,v))*.1;else{const q=at(s,s.x0+i/K*s.res,s.y0+j/K*s.res);P[j*w+i]=q?q.pct:-1}}
 return{P,w,h,step:s.res/K}}
function paint(h){if(made[h]||!S?.[h])return;const s=S[h],g=PINS.G[h],F=fine(s),xs=g.poly.map(p=>p[0]),x0=Math.min(...xs)-1,x1=Math.max(...xs)+1,y0=-1,y1=g.depth+1,art=document.querySelector('.hole[data-h="'+h+'"] .art'),px=Math.min(40,Math.max(14,art.clientWidth*Math.min(3,devicePixelRatio||1)/GreenArt.frame(g).w)),w=Math.round((x1-x0)*px),hh=Math.round((y1-y0)*px);
 const c=document.createElement('canvas');c.width=w;c.height=hh;const x=c.getContext('2d'),im=x.createImageData(w,hh),D=im.data,V=new Float32Array(w*hh);
 for(let j=0;j<hh;j++)for(let i=0;i<w;i++){const fx=(x0+(i+.5)/px-s.x0)/F.step,fy=(y1-(j+.5)/px-s.y0)/F.step,a=Math.floor(fx),b=Math.floor(fy);let v=-1;if(a>=0&&b>=0&&a<F.w-1&&b<F.h-1){const k=b*F.w+a,q=[F.P[k],F.P[k+1],F.P[k+F.w],F.P[k+F.w+1]];if(q.every(z=>z>=0)){const u=fx-a,t=fy-b;v=(q[0]+(q[1]-q[0])*u)*(1-t)+(q[2]+(q[3]-q[2])*u)*t}}V[j*w+i]=v}
 const lw=Math.max(1,px/26*1.6);
 for(let n=0;n<V.length;n++){const p=V[n];if(p<0)continue;let k=0;while(k<ST.length-2&&p>ST[k+1])k++;const f=Math.min(Math.max((p-ST[k])/(ST[k+1]-ST[k]),0),1),o=n*4,C=[0,1,2].map(q=>RAMP[k][q]+(RAMP[k+1][q]-RAMP[k][q])*f),z=Math.round(p);
  if(z>=1&&z<=4){const r=n%w<w-1?V[n+1]:-1,d=n+w<V.length?V[n+w]:-1,gr=Math.max(r<0?0:Math.abs(r-p),d<0?0:Math.abs(d-p),.0005),al=Math.min(Math.max(lw-Math.abs(p-z)/gr,0),1)*.3;C[0]+=(38-C[0])*al;C[1]+=(28-C[1])*al;C[2]+=(64-C[2])*al}
  D[o]=C[0];D[o+1]=C[1];D[o+2]=C[2];D[o+3]=255}
 x.putImageData(im,0,0);let A='';
 for(let y=2;y<g.depth;y+=3)for(let X=Math.ceil(s.x0/3)*3;X<s.x0+s.w*s.res;X+=3){if(!hit(X,y,g.poly))continue;const q=at(s,X,y);if(!q||q.pct<.4)continue;const L=Math.min(1.5,.6+q.pct*.2),ex=X-q.gx/q.pct*L,ey=y-q.gy/q.pct*L,an=Math.atan2(-(ey-y),ex-X),t=v=>v.toFixed(2),hd=d=>`M${t(ex)} ${t(-ey)}L${t(ex-.55*Math.cos(an+d))} ${t(-ey-.55*Math.sin(an+d))}`;A+=`<path d="M${X} ${-y}L${t(ex)} ${t(-ey)}${hd(.55)}${hd(-.55)}" stroke="${q.pct>=5?'#fff':'#261c40'}" stroke-opacity="${q.pct>=5?.8:.5}"/>`}
 const d=GreenArt.curve(g.poly);el('u'+h).innerHTML=`<clipPath id="sc${h}"><path d="${d}"/></clipPath><g clip-path="url(#sc${h})"><image href="${c.toDataURL()}" x="${x0}" y="${-y1}" width="${x1-x0}" height="${y1-y0}" preserveAspectRatio="none"/><g fill="none" stroke-width=".13" stroke-linecap="round">${A}</g></g><path d="${d}" fill="none" stroke="#3f7f3a" stroke-width=".3"/>`;made[h]=1}
function hit(x,y,P){let c=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const[a,b]=P[i],[q,r]=P[j];if((b>y)!==(r>y)&&x<(q-a)*(y-b)/(r-b)+a)c=!c}return c}
const near=()=>{if(!on||!S)return;const h=PINS.cur();[h,h%18+1,(h+16)%18+1].forEach((q,i)=>i?setTimeout(paint,60*i,q):paint(q))};
const lab=['0 to 1%','1 to 2','2 to 3','3 to 4','4 to 6','Over 6'];
function box(h){const s=S?.[h],p=PINS.PN[h],e=el('x'+h);if(!e)return;const pc=p?(typeof p.slope==='number'?p.slope:s?at(s,p.x,p.y)?.pct:null):null;let o='';
 if(S&&(SLOPE_FOR_ALL||crew))o+=`<div class="sl"><div class="row"><span>${typeof pc==='number'?`Slope at the hole ${pc.toFixed(1)}%`:s?'Slope':'No slope map for this green yet'}</span>${s?`<button class="pill" data-sl>${on?'Hide slope':'Show slope'}</button>`:''}</div>${s&&on?`<div class="ramp">${RAMP.map((c,i)=>`<span><i style="background:rgb(${c})"></i>${lab[i]}</span>`).join('')}</div><span>Arrows point the way the ground falls.</span>`:''}</div>`;
 if(crew&&p&&navigator.geolocation)o+=`<div id="nav${h}" style="margin-top:14px"><button class="pill go" data-go>Take me to this pin</button></div>`;
 e.innerHTML=o;el('u'+h).style.display=on?'':'none'}
document.addEventListener('click',e=>{if(e.target.closest('[data-sl]')){on=!on;try{localStorage.setItem('rgc-pins-slope',on?'1':'0')}catch(x){}stop();for(let h=1;h<=18;h++)box(h);near()}else if(e.target.closest('[data-go]'))go(PINS.cur())});
addEventListener('hole',()=>{if(nav&&nav.h!==PINS.cur())stop();near()});
addEventListener('ready',async()=>{if(SLOPE_FOR_ALL||crew)try{S=(await(await fetch('slopes.json?v='+Date.now(),{cache:'no-store'})).json()).greens}catch(e){}for(let h=1;h<=18;h++)box(h);near()});

/* ---- Take me to this pin: the phone's place on the green, an arrow that turns with the phone, and the distance. Nothing leaves the phone ---- */
let nav=null,raf=0;
const toGreen=(g,X,Y)=>{const b=g.bearing*Math.PI/180,ux=Math.sin(b),uy=Math.cos(b),qx=X-g.cx,qy=Y-g.cy;return[qx*uy-qy*ux,qx*ux+qy*uy-g.y0]};
const say=t=>{const e=el('nvh');if(e&&e.textContent!==t)e.textContent=t};
function stop(){if(!nav)return;const n=nav;nav=null;if(n.watch!=null)navigator.geolocation.clearWatch(n.watch);removeEventListener('deviceorientationabsolute',n.o,true);removeEventListener('deviceorientation',n.o,true);n.lock?.release?.().catch(()=>{});if(el('s'+n.h))el('s'+n.h).innerHTML='';box(n.h)}
function draw(){raf=0;if(!nav?.me)return;const h=nav.h,g=PINS.G[h],p=PINS.PN[h],m=nav.me,dx=p.x-m.x,dy=p.y-m.y,d=Math.hypot(dx,dy),fine=m.acc<=1,acc=fine?Math.max(1,Math.round(m.acc*100))+' cm':(m.acc<=3?3:m.acc<=5?5:m.acc<=8?8:m.acc<=12?12:Math.round(m.acc/5)*5)+' m',brg=g.bearing+Math.atan2(dx,dy)*180/Math.PI,hd=nav.head;
 el('nvd').innerHTML=(fine&&d<10?d.toFixed(2)+' m':d<1000?Math.round(d)+' m':(d/1000).toFixed(1)+' km')+'<small> to the pin</small>';el('nvc').classList.toggle('off',hd==null);if(hd!=null)el('nva').style.transform=`rotate(${(brg-hd).toFixed(1)}deg)`;
 const f=GreenArt.frame(g),k=f.h/420,vis=m.x>f.x&&m.x<f.x+f.w&&-m.y>f.y&&-m.y<f.y+f.h;
 el('s'+h).innerHTML=vis?`<circle cx="${m.x}" cy="${-m.y}" r="${Math.max(1,m.acc)}" fill="#257de0" opacity=".22"/><path d="M${m.x} ${-m.y}L${p.x} ${-p.y}" stroke="#cfe4ff" stroke-width="${2*k}" stroke-dasharray="${2*k} ${6*k}" stroke-linecap="round"/><circle cx="${m.x}" cy="${-m.y}" r="${8*k}" fill="#257de0" stroke="#fff" stroke-width="${3*k}"/>`:'';
 say(d>2000?'You are a long way from this green.':m.acc>15?`GPS is rough right now (within about ${acc}). Stand in the open and give it a few seconds.`:fine&&d<=Math.max(m.acc,.1)?`On the spot, within about ${acc}. Cut here.`:!fine&&d<=Math.max(m.acc,3)?`You are on it, as near as a phone can tell (within about ${acc}). Finish with the measurements: ${p.on} m on, ${p.from} m in from the ${p.side==='L'?'left':'right'}.`:(hd!=null?'Follow the arrow.':'No compass reading yet: hold the phone flat, or walk and watch your dot on the picture.')+` GPS is within about ${acc}.`)}
const later=()=>{if(!raf)raf=requestAnimationFrame(draw)};
function go(h){stop();const n=nav={h,fix:[],me:null,head:null,ct:0,watch:null,lock:null,o:null},fr=PINS.frame;
 el('nav'+h).innerHTML='<div class="nv"><div class="dial off" id="nvc"><svg id="nva" viewBox="0 0 64 64"><path d="M32 6 50 54 32 43 14 54Z"/></svg></div><div><b id="nvd" style="font-size:24px">Finding you</b><p id="nvh" aria-live="polite">Allow location if your phone asks, and stand in the open.</p></div></div><p style="font-size:14px;color:var(--sec);margin-top:10px">A phone’s GPS is only good to a few metres. Use the arrow to get close, then the measurements to finish. Your location stays on your phone.</p>';
 n.o=e=>{if(nav!==n)return;let q=null;if(typeof e.webkitCompassHeading==='number'&&!isNaN(e.webkitCompassHeading))q=e.webkitCompassHeading;else if((e.absolute||e.type==='deviceorientationabsolute')&&typeof e.alpha==='number')q=360-e.alpha;if(q==null)return;const so=typeof screen.orientation?.angle==='number'?screen.orientation.angle:typeof window.orientation==='number'?window.orientation:0;q=(q+so+DECL+720)%360;
  n.head=n.head==null||Date.now()-n.ct>3000?q:(n.head+((q-n.head+540)%360-180)*.25+360)%360;n.ct=Date.now();later()};
 const listen=()=>{if(nav!==n)return;addEventListener('deviceorientationabsolute',n.o,true);addEventListener('deviceorientation',n.o,true)},DO=window.DeviceOrientationEvent;if(DO)listen();if(DO&&typeof DO.requestPermission==='function')DO.requestPermission().then(listen).catch(()=>{});   /* iPhones ask the first time */
 navigator.wakeLock?.request?.('screen').then(l=>{if(nav===n)n.lock=l;else l.release()}).catch(()=>{});
 n.watch=navigator.geolocation.watchPosition(z=>{if(nav!==n)return;const c=z.coords,t=Date.now(),q=toGreen(PINS.G[h],(c.longitude-fr.lon0)*fr.kx,(c.latitude-fr.lat0)*fr.ky),f={x:q[0],y:q[1],a:Math.max(c.accuracy||5,.01),t};
  /* steady the dot: the last 3 seconds of fixes, newest counting most, older ones dropped once the phone has clearly moved */
  n.fix.push(f);n.fix=n.fix.filter(v=>t-v.t<3000&&Math.hypot(v.x-f.x,v.y-f.y)<=Math.max(f.a,1));let w=0,x=0,y=0,a=0;n.fix.forEach(v=>{const k=Math.pow(.5,(t-v.t)/1000)/(v.a*v.a);w+=k;x+=v.x*k;y+=v.y*k;a+=v.a*k});n.me={x:x/w,y:y/w,acc:a/w};
  if(t-n.ct>3000)n.head=typeof c.heading==='number'&&!isNaN(c.heading)&&c.speed>.7?c.heading:null;el('nvd').style.fontSize='';later()},
 e=>{if(nav!==n)return;if(e?.code===1){el('nvd').textContent='Location is off';say('Allow location for this page in your phone’s browser settings, then open the page again.')}else if(!n.me)say('No GPS fix yet. Stand in the open and give it a few seconds.')},{enableHighAccuracy:true,maximumAge:1000,timeout:20000})}
})();
