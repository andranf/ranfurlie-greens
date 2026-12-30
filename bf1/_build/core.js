/* BF1 sums. No page code in here, so test.js can check it: dates, photo details, place names, weather lead-ups and the pattern finder. */
const DAY=864e5,pad=n=>String(n).padStart(2,"0");
const dn=s=>Math.round(Date.UTC(+s.slice(0,4),+s.slice(5,7)-1,+s.slice(8,10))/DAY),ds=n=>new Date(n*DAY).toISOString().slice(0,10);
const localDay=d=>d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate()),localTime=d=>pad(d.getHours())+":"+pad(d.getMinutes());
const metres=(a,b,c,d)=>{const k=Math.PI/180,x=(d-b)*k*Math.cos((a+c)/2*k),y=(c-a)*k;return Math.sqrt(x*x+y*y)*6371008};
const goodPos=(la,lo)=>typeof la==="number"&&typeof lo==="number"&&isFinite(la)&&isFinite(lo)&&Math.abs(la)<=75&&Math.abs(lo)<=180&&!(Math.abs(la)<.01&&Math.abs(lo)<.01);

/* ---- what a photo says about itself: where, when, which way. JPEG or HEIC, looks for the Exif block wherever it sits ---- */
function readExif(buf){try{
  const u=new Uint8Array(buf),lim=Math.min(u.length-14,2e6);let t=-1;
  for(let i=0;i<lim;i++)if(u[i]===0x45&&u[i+1]===0x78&&u[i+2]===0x69&&u[i+3]===0x66&&u[i+4]===0&&(u[i+6]===0x49&&u[i+7]===0x49||u[i+6]===0x4D&&u[i+7]===0x4D)){t=i+6;break}
  if(t<0)return null;
  const v=new DataView(buf),le=u[t]===0x49,g2=o=>v.getUint16(t+o,le),g4=o=>v.getUint32(t+o,le),rat=o=>{const b=g4(o+4);return b?g4(o)/b:NaN},out={};
  const ifd=(o,f)=>{const n=g2(o);if(n>400)return;for(let i=0;i<n;i++){const e=o+2+i*12;f(g2(e),g2(e+2),g4(e+4),e+8)}};
  const str=(n,p)=>{const o=n>4?g4(p):p;let s="";for(let i=0;i<n;i++){const c=u[t+o+i];if(!c)break;s+=String.fromCharCode(c)}return s.trim()};
  let ex=0,gp=0,d0="";
  ifd(g4(4),(tag,ty,n,p)=>{if(tag===0x8769)ex=g4(p);if(tag===0x8825)gp=g4(p);if(tag===0x132)d0=str(n,p);if(tag===0x110)out.cam=str(n,p).slice(0,40)});
  if(ex)ifd(ex,(tag,ty,n,p)=>{if(tag===0x9003)d0=str(n,p)});
  const m=d0.match(/^(\d{4}):(\d\d):(\d\d)[ T](\d\d):(\d\d)/);if(m&&+m[1]>1990&&+m[2]>0){out.date=m[1]+"-"+m[2]+"-"+m[3];out.time=m[4]+":"+m[5]}
  if(gp){let la,lo,ns="",ew="";ifd(gp,(tag,ty,n,p)=>{const dms=()=>{const o=g4(p);return rat(o)+rat(o+8)/60+rat(o+16)/3600};
    if(tag===1)ns=str(n,p);if(tag===2)la=dms();if(tag===3)ew=str(n,p);if(tag===4)lo=dms();if(tag===17)out.dir=Math.round(rat(g4(p)));if(tag===6)out.alt=Math.round(rat(g4(p)));if(tag===31)out.acc=Math.round(rat(g4(p)))});
    la=/^S/i.test(ns)?-la:la;lo=/^W/i.test(ew)?-lo:lo;if(ns&&ew&&goodPos(la,lo)){out.la=+la.toFixed(6);out.lo=+lo.toFixed(6)}}
  ["dir","alt","acc"].forEach(k=>{if(!isFinite(out[k]))delete out[k]});
  return Object.keys(out).length?out:null}catch(e){return null}}

/* ---- where on the course: "7th fairway" ---- */
const nth=n=>{n=+n;const t=n%100;return n+(t>10&&t<14?"th":["th","st","nd","rd"][n%10]||"th")};
const inside=(x,y,p)=>{let r=false;for(let i=0,j=p.length-1;i<p.length;j=i++)if((p[i][1]>y)!==(p[j][1]>y)&&x<(p[j][0]-p[i][0])*(y-p[i][1])/(p[j][1]-p[i][1])+p[i][0])r=!r;return r};
function areaName(geo,la,lo){if(!geo)return "";const f=geo.frame,x=(lo-f.lon0)*f.kx,y=(la-f.lat0)*f.ky;
  let h=null,hd=1e9;(geo.sprinklers||[]).forEach(s=>{const m=/^(\d+)[A-Z]/.exec(s[0]);if(!m||+m[1]<1||+m[1]>18)return;const q=Math.hypot(s[1]-x,s[2]-y);if(q<hd){hd=q;h=+m[1]}});
  if(hd>150)return "";
  for(const g in geo.greens)if(inside(x,y,geo.greens[g]))return nth(g)+" green";
  for(const l of ["Fairway","Tee","Surround"])for(const c of geo.course)if(c.l===l&&inside(x,y,c.p)){const q=+c.h>=1&&+c.h<=18?+c.h:h;return nth(q)+(l==="Surround"?" green surround":" "+l.toLowerCase())}
  return "Near the "+nth(h)}

/* ---- weather: one long daily record a place, with running totals so any lead-up is quick ---- */
const WK=["r","e","x","n","h","s"];   // rain mm, ET0 mm, top temp, overnight low, humidity %, root-zone soil temp
function mkWx(from,cols){const n0=dn(from),len=Math.min(...WK.map(k=>cols[k].length)),P={};
  let end=len;WK.forEach(k=>{for(let i=0;i<end;i++)if(cols[k][i]==null||!isFinite(cols[k][i])){end=i;break}});
  WK.forEach(k=>{const p=P[k]=new Float64Array(end+1);for(let i=0;i<end;i++)p[i+1]=p[i]+cols[k][i]});
  return {n0,n1:n0+end-1,c:cols,P,has:(a,b)=>a>=n0&&b<n0+end}}
const wSum=(w,k,a,b)=>w.P[k][b-w.n0+1]-w.P[k][a-w.n0],wAvg=(w,k,a,b)=>wSum(w,k,a,b)/(b-a+1),wAt=(w,k,a)=>w.c[k][a-w.n0];
function joinWx(file,tail){const c={};WK.forEach(k=>{c[k]=file.d[k].map(v=>v==null?null:v/file.scale[k])});const n0=dn(file.from),end=n0+c.r.length;   // the long record first, newer days on the end
  if(tail){const t0=dn(tail.time[0]);if(t0<=end)WK.forEach(k=>{for(let i=end-t0;i<tail.time.length;i++)c[k].push(tail[k][i])})}return mkWx(file.from,c)}

/* ---- the lead-ups. Every one stops the day before the check ---- */
const WINS=[3,7,14,30,60],FE=[],REACH=74;
const put_=(id,fam,name,unit,dp,up,down,f)=>FE.push({id,fam,name,unit,dp,up,down,f});
WINS.forEach(w=>{const o=w+" days before";
  put_("rain"+w,"Rain","Rain, "+o,"mm",0,"More rain","Less rain",(W,D)=>wSum(W,"r",D-w,D-1));
  put_("dry"+w,"Dryness","ET minus rain, "+o,"mm",0,"Drier","Wetter",(W,D)=>wSum(W,"e",D-w,D-1)-wSum(W,"r",D-w,D-1));
  put_("max"+w,"Day temperature","Day temperature, "+o,"°C",1,"Hotter","Cooler",(W,D)=>wAvg(W,"x",D-w,D-1));
  put_("min"+w,"Night temperature","Night temperature, "+o,"°C",1,"Warmer nights","Cooler nights",(W,D)=>wAvg(W,"n",D-w,D-1));
  put_("rh"+w,"Humidity","Humidity, "+o,"%",0,"More humid","Less humid",(W,D)=>wAvg(W,"h",D-w,D-1));
  put_("soil"+w,"Soil temperature","Root-zone soil temperature, "+o,"°C",1,"Warmer soil","Cooler soil",(W,D)=>wAvg(W,"s",D-w,D-1))});
put_("since","Days since rain","Days since 5 mm of rain","days",0,"Longer since rain","Sooner after rain",(W,D)=>{for(let i=1;i<=REACH;i++)if(wAt(W,"r",D-i)>=5)return i;return REACH});
put_("hot14","Hot days","Days of 30°C or more, 14 days before","days",0,"More hot days","Fewer hot days",(W,D)=>{let n=0;for(let i=1;i<=14;i++)if(wAt(W,"x",D-i)>=30)n++;return n});
put_("big14","Big rain","Biggest day of rain, 14 days before","mm",0,"A bigger downpour","No big downpour",(W,D)=>{let n=0;for(let i=1;i<=14;i++)n=Math.max(n,wAt(W,"r",D-i));return n});
put_("rise","Soil warming","Soil temperature change, last 7 days on the 14 before","°C",1,"Soil warming up","Soil cooling down",(W,D)=>wAvg(W,"s",D-7,D-1)-wAvg(W,"s",D-21,D-8));
/* one after the other: 8 to 30 days before, then the last 7 */
const EARLY=[["wet","A wet spell",(W,D)=>wSum(W,"r",D-30,D-8)],["dry","A dry spell",(W,D)=>wSum(W,"e",D-30,D-8)-wSum(W,"r",D-30,D-8)],["warm","Warm soil",(W,D)=>wAvg(W,"s",D-30,D-8)],["cool","Cool soil",(W,D)=>-wAvg(W,"s",D-30,D-8)],["humid","Humid weather",(W,D)=>wAvg(W,"h",D-30,D-8)]];
const LATE=[["wet","rain",(W,D)=>wSum(W,"r",D-7,D-1)],["dry","a dry-down",(W,D)=>wSum(W,"e",D-7,D-1)-wSum(W,"r",D-7,D-1)],["hot","hot days",(W,D)=>wAvg(W,"x",D-7,D-1)],["cool","cool days",(W,D)=>-wAvg(W,"x",D-7,D-1)],["humid","humid days",(W,D)=>wAvg(W,"h",D-7,D-1)],["nights","warm nights",(W,D)=>wAvg(W,"n",D-7,D-1)]];
const CO=[];EARLY.forEach((a,i)=>LATE.forEach((b,j)=>{if(a[0]===b[0])return;CO.push({id:a[0]+">"+b[0],fam:a[0]+">"+b[0],name:a[1]+", then "+b[1],i,j,co:1})}));
const BOTH=.6;   // a combination counts as "happened" when both halves were in the top 40% for that time of year
const ALL=FE.concat(CO);

/* same day of the year, k years away */
const shiftY=(D,k)=>{if(!k)return D;const s=ds(D),y=+s.slice(0,4)+k;let r=s.slice(4);if(r==="-02-29")r="-02-28";return dn(y+r)};
const covered=(W,D)=>W.has(D-REACH,D-1);
function rowOf(W,D){return {f:FE.map(q=>q.f(W,D)),a:EARLY.map(q=>q[2](W,D)),b:LATE.map(q=>q[2](W,D))}}
const pct=(v,a)=>{let l=0,e=0;for(const x of a){if(x<v-1e-9)l++;else if(x<v+1e-9)e++}return (l+e/2)/a.length};

/* ---- days: every spot checked at a place on one day shares the same weather, so it's one day, not five ---- */
function toDays(checks){const m={};checks.forEach(c=>{const k=c.p+"|"+c.d;(m[k]=m[k]||{p:c.p,d:c.d,D:dn(c.d),a:0,f:0,q:0})[c.st==="active"?"a":c.st==="fading"?"f":"q"]++});
  return Object.values(m).map(o=>({...o,y:o.a?1:o.f?null:0})).sort((x,y)=>x.D-y.D)}

/* The test for luck and for season in one: put the same check dates into every other year on record and see how often that year's weather
   lines up just as well. The real year has to beat nearly all of them. For a strong lead it has to beat their best result out of everything compared. */
function findPatterns(days,WX,opt){opt=opt||{};const use=days.filter(d=>d.y!==null&&WX[d.p]&&covered(WX[d.p],d.D)),A=[],Q=[];use.forEach((d,i)=>(d.y?A:Q).push(i));
  const nA=A.length,nQ=Q.length,mode=nA>=4&&nQ>=4?"compare":nA>=3?"unusual":"wait",res={nA,nQ,mode,years:0,rows:[],tried:ALL.length,left:days.filter(d=>d.y!==null).length-use.length};
  if(mode==="wait")return res;
  const ks=[0];for(let k=-60;k<=60;k++)if(k&&use.every(d=>covered(WX[d.p],shiftY(d.D,k))&&(opt.last==null||shiftY(d.D,k)<=opt.last)))ks.push(k);
  const K=ks.length-1;res.years=K;if(K<8)return res;
  const F=FE.length,N=ALL.length,X=use.map(d=>{const R=ks.map(k=>rowOf(WX[d.p],shiftY(d.D,k))),col=(g,i)=>R.map(r=>r[g][i]);
    const pa=EARLY.map((_,i)=>{const c=col("a",i);return c.map(v=>pct(v,c))}),pb=LATE.map((_,i)=>{const c=col("b",i);return c.map(v=>pct(v,c))});
    const v=R.map((r,k)=>r.f.concat(CO.map(q=>Math.min(pa[q.i][k],pb[q.j][k]))));
    const p=mode==="unusual"?ALL.map((_,f)=>{const c=v.map(r=>r[f]);return c.map(x=>pct(x,c))}):null;return {v,p}});
  const stat=(f,k)=>{let s;if(mode==="compare"){const all=use.map((_,i)=>[X[i].v[k][f],use[i].y]).sort((a,b)=>a[0]-b[0]);let r=0,i=0;
      while(i<all.length){let j=i;while(j<all.length&&all[j][0]-all[i][0]<1e-9)j++;const mid=(i+j+1)/2;for(let q=i;q<j;q++)if(all[q][1])r+=mid;i=j}s=2*(r-nA*(nA+1)/2)/(nA*nQ)-1}
    else s=2*(A.reduce((t,i)=>t+X[i].p[f][k],0)/nA)-1;return f>=F?Math.max(0,s):s};
  const S=ALL.map((_,f)=>ks.map((_,k)=>stat(f,k))),best=ks.map((_,k)=>{let m=0;for(let f=0;f<N;f++)m=Math.max(m,Math.abs(S[f][k]));return m});
  const avg=(ix,f,k)=>ix.length?ix.reduce((t,i)=>t+X[i].v[k][f],0)/ix.length:null;
  res.rows=ALL.map((q,f)=>{const s=S[f][0],m=Math.abs(s);let hit=0,fam=0;for(let k=1;k<=K;k++){if(Math.abs(S[f][k])>=m-1e-9)hit++;if(best[k]>=m-1e-9)fam++}
    const p=(1+hit)/(K+1),pf=(1+fam)/(K+1),r={id:q.id,fam:q.fam,name:q.name,unit:q.unit,dp:q.dp,co:q.co||0,s,p,pf,beats:K-hit,dir:s>=0?1:-1,say:q.co?q.name:s>=0?q.up:q.down};
    if(q.co){const n=ix=>ix.filter(i=>X[i].v[0][f]>=BOTH).length;r.onA=n(A);r.onQ=n(Q)}else{r.mA=avg(A,f,0);r.mQ=avg(Q,f,0);let t=0;for(let k=1;k<=K;k++)t+=avg(A,f,k);r.mN=t/K}
    r.grade=m<.2?"none":mode==="compare"&&nA>=10&&nQ>=10&&pf<=.05?"strong":mode==="compare"&&nA>=5&&nQ>=5&&p<=.05?"watch":mode==="unusual"&&p<=.05?"early":mode==="compare"&&m>=.5&&p>.25?"season":"luck";
    if(mode==="compare"&&!q.co){const v=[...new Set(use.map((_,i)=>X[i].v[0][f]))].sort((a,b)=>a-b);let bj=-2;for(let i=0;i<v.length-1;i++){const c=(v[i]+v[i+1])/2,on=ix=>ix.filter(z=>r.dir*(X[z].v[0][f]-c)>0).length,j=on(A)/nA-on(Q)/nQ;if(j>bj){bj=j;r.cut=c;r.onA=on(A);r.onQ=on(Q)}}}
    return r});
  return res}
const RANK={strong:0,watch:1,early:1,season:2,luck:3,none:4};
/* the best of each kind, so rain over 14 days and rain over 30 don't fill the list between them */
function topRows(res,n){const seen={};return res.rows.slice().sort((a,b)=>RANK[a.grade]-RANK[b.grade]||a.p-b.p||Math.abs(b.s)-Math.abs(a.s)).filter(r=>r.grade!=="none"&&!seen[r.fam]&&(seen[r.fam]=1)).slice(0,n||8)}
/* flare watch: how many of the leads are switched on, today and through the forecast */
function watchAhead(res,W,today,n){const L=topRows(res,5).filter(r=>r.grade==="strong"||r.grade==="watch");if(!L.length||!W)return null;const out=[];
  for(let D=today;D<=today+(n||7);D++){if(!covered(W,D))break;const now=rowOf(W,D),ys=[];for(let k=-60;k<0;k++)if(covered(W,shiftY(D,k)))ys.push(rowOf(W,shiftY(D,k)));
    out.push({d:ds(D),on:L.filter(r=>{if(!r.co)return r.dir*(now.f[FE.findIndex(q=>q.id===r.id)]-r.cut)>0;const q=CO.find(c=>c.id===r.id);return Math.min(pct(now.a[q.i],ys.map(y=>y.a[q.i])),pct(now.b[q.j],ys.map(y=>y.b[q.j])))>=BOTH}).map(r=>r.id)})}
  return {leads:L,days:out}}
/* how the lead-up to a day compares with the same date in other years */
function versusUsual(W,D,ids){const ys=[];for(let k=-60;k<=60;k++)if(k&&covered(W,shiftY(D,k))&&shiftY(D,k)<D)ys.push(shiftY(D,k));
  return ids.map(id=>{const q=FE.find(f=>f.id===id),v=q.f(W,D),a=ys.map(y=>q.f(W,y));return {id,name:q.name,unit:q.unit,dp:q.dp,up:q.up,down:q.down,v,avg:a.reduce((s,x)=>s+x,0)/a.length,p:pct(v,a),n:a.length}})}
if(typeof module!=="undefined")module.exports={dn,ds,localDay,localTime,metres,goodPos,readExif,areaName,joinWx,mkWx,wSum,wAvg,FE,CO,ALL,shiftY,toDays,findPatterns,topRows,watchAhead,versusUsual,covered,nth};
