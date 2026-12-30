/* node test.js : checks the sums in core.js, including whether the pattern finder can be fooled */
const C=require("./core.js"),fs=require("fs"),path=require("path"),assert=require("assert");
const file=JSON.parse(fs.readFileSync(path.join(__dirname,"../wx/ranfurlie.json"))),W=C.joinWx(file),WX={R:W};let ok=0;const t=(n,f)=>{f();ok++;console.log("ok  "+n)};
let seed=7;const rnd=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648};
t("days round trip, leap day moves to the 28th",()=>{assert.equal(C.ds(C.dn("2026-12-30")),"2026-12-30");assert.equal(C.ds(C.shiftY(C.dn("2024-02-29"),-1)),"2023-02-28");assert.equal(C.ds(C.shiftY(C.dn("2026-01-15"),-10)),"2016-01-15")});
t("a morning log keeps today's date",()=>{process.env.TZ="Australia/Melbourne";assert.equal(C.localDay(new Date("2026-12-30T06:30:00+11:00")),"2026-12-30")});
t("rain total matches the record added up by hand",()=>{const D=C.dn("2026-12-24"),i=D-C.dn(file.from);let s=0;for(let k=1;k<=14;k++)s+=file.d.r[i-k]/10;assert(Math.abs(C.FE.find(f=>f.id==="rain14").f(W,D)-s)<1e-6)});
t("the check day's own weather is left out",()=>{const c={};["r","e","x","n","h","s"].forEach(k=>c[k]=Array(200).fill(1));c.r[150]=99;const w=C.mkWx("2020-01-01",c),q=C.FE.find(f=>f.id==="rain3");assert.equal(q.f(w,C.dn("2020-01-01")+150),3);assert.equal(q.f(w,C.dn("2020-01-01")+151),101)});
t("no position, 0,0 or rubbish is refused",()=>{assert(!C.goodPos(null,null));assert(!C.goodPos(0,0));assert(!C.goodPos(NaN,1));assert(C.goodPos(-38.12,145.24))});
t("five spots on one day count once, fading alone sits out",()=>{const d=C.toDays([1,2,3,4,5].map(()=>({p:"R",d:"2026-01-01",st:"quiet"})).concat([{p:"R",d:"2026-01-02",st:"fading"},{p:"R",d:"2026-01-03",st:"active"},{p:"R",d:"2026-01-03",st:"quiet"}]));assert.deepEqual(d.map(x=>x.y),[0,null,1])});
t("says nothing on two logs",()=>assert.equal(C.findPatterns(C.toDays([{p:"R",d:"2026-01-01",st:"active"},{p:"R",d:"2026-02-01",st:"quiet"}]),WX).mode,"wait"));
/* patchy checks: one to three a week, October to April */
const dates=(y,n)=>{const a=[];for(let s=0;s<n;s++){let D=C.dn((y+s)+"-10-01");const e=C.dn((y+s+1)+"-04-30");while(D<e){a.push(D);D+=2+Math.floor(rnd()*6)}}return a};
const last=C.dn("2026-12-23");
const run=(y,n,f)=>C.findPatterns(C.toDays(dates(y,n).map(D=>({p:"R",d:C.ds(D),st:f(D)?"active":"quiet"}))),WX,{last});
t("finds a real trigger I planted (dry 14 days, 15% of logs wrong)",()=>{const q=C.FE.find(f=>f.id==="dry14"),v=dates(2010,1).map(D=>q.f(W,D)).sort((a,b)=>a-b)[20];let hit=0;for(const y of [2008,2012,2015,2018,2021,2023]){const r=run(y,2,D=>(q.f(W,D)>v)!==(rnd()<.15)),top=C.topRows(r,3).map(x=>x.fam+":"+x.grade);if(top.some(x=>/^(Dryness|Rain|Days since rain):strong/.test(x)))hit++}console.log("    found as a strong lead in "+hit+" of 6 two-summer runs");assert(hit>=4)});
t("finds a planted combination (wet spell, then hot days)",()=>{const e=(D)=>C.wSum(W,"r",D-30,D-8),l=D=>C.wAvg(W,"x",D-7,D-1);let hit=0;for(const y of [2008,2012,2015,2018,2021,2023]){const r=run(y,2,D=>e(D)>45&&l(D)>24!==(rnd()<.1));if(C.topRows(r,6).some(x=>/^wet>(hot|nights)|^humid>(hot|nights)/.test(x.id)&&x.grade!=="luck"))hit++}console.log("    in the top leads in "+hit+" of 6");assert(hit>=3)});
t("isn't fooled by the season: BF1 on every January to March whatever the weather",()=>{let strong=0,season=0;for(let y=2000;y<2024;y+=2){const r=run(y,2,D=>+C.ds(D).slice(5,7)<4);const g=C.topRows(r,20);if(g.some(x=>x.grade==="strong"))strong++;if(g.some(x=>x.grade==="season"))season++}console.log("    called a strong lead in "+strong+" of 12, flagged as time of year in "+season+" of 12");assert(strong<=2&&season>=10)});
t("isn't fooled by luck: random flare-ups lasting 2 to 5 weeks",()=>{let strong=0,watch=0,n=60;for(let i=0;i<n;i++){let on=false,until=0;const r=run(1998+i%26,1+i%2,D=>{if(D>until){on=!on;until=D+14+rnd()*21}return on});if(r.rows.some(x=>x.grade==="strong"))strong++;watch+=C.topRows(r,30).filter(x=>x.grade==="watch").length}console.log("    strong lead in "+strong+" of "+n+" runs of pure luck, "+(watch/n).toFixed(1)+" worth-watching rows a run");assert(strong<=7)});
t("flare watch needs a lead, then counts days ahead",()=>{const q=C.FE.find(f=>f.id==="dry14"),r=run(2018,2,D=>q.f(W,D)>35);const w=C.watchAhead(r,W,C.dn("2026-12-10"),7);assert(w&&w.days.length===8);assert.equal(C.watchAhead({rows:[]},W,C.dn("2026-12-10")),null)});
t("this time last week against other years",()=>{const v=C.versusUsual(W,C.dn("2026-12-22"),["rain14","soil7"]);assert(v[0].n>=30&&v[0].p>=0&&v[0].p<=1);console.log("    ",v.map(x=>x.name+" "+x.v.toFixed(1)+" (usual "+x.avg.toFixed(1)+", higher than "+Math.round(x.p*x.n)+" of "+x.n+")").join("; "))});
/* ---- treatments ---- */
t("reads the actives and the holes out of a treatment",()=>{const T=C.tidyTreats([{d:"2026-09-03",p:"R",type:"Fungicide",prod:"SureFire Stellar (azoxystrobin) + SureFire Tusk (tebuconazole)",note:"also Propaz 500 SC (propyzamide, a herbicide)",cov:[2,4]}]);
  assert.deepEqual(T[0].act,["azoxystrobin","tebuconazole"]);assert.deepEqual(T[0].cov,[2,4]);assert.equal(C.holeOf("12th fairway"),12);assert.equal(C.holeOf("Near the 7th"),7);assert.equal(C.holeOf("nursery"),null)});
t("a spot spray is not credited to a fairway it never reached",()=>{const T=C.tidyTreats([{d:"2026-04-15",p:"R",type:"Fungicide",prod:"Bumper (propiconazole)",cov:[2,10]}]),q=C.treatFE(T.concat(T))[0];
  const day=h=>({p:"R",D:C.dn("2026-04-29"),h:h});
  assert.equal(C.treatVal(q,T,day([2]),0),14);               // sprayed hole: 14 days
  assert.equal(C.treatVal(q,T,day([12]),0),C.TREACH);        // unsprayed hole: as if never
  assert.equal(C.treatVal(q,T,day([2,12]),0),null);          // half and half: can't say, so it sits out
  assert.equal(C.treatVal(q,T,day([]),0),14)});              // no hole recorded: take it as covered
/* a spray calendar like Andy's: a round every few months through the warm half */
const sprays=(y,n)=>{const out=[];for(let s=0;s<n;s++)[ "-03-17","-06-03","-09-03","-12-11" ].forEach(m=>out.push({d:(y+s)+m,p:"R",type:"Fungicide",prod:"SureFire Stellar (azoxystrobin)"}));return out};
const runT=(y,n,f)=>{const tr=sprays(y,n),byD=tr.map(x=>C.dn(x.d));
  const ds=dates(y,n).map(D=>{let g=1e9;byD.forEach(b=>{if(b<D)g=Math.min(g,D-b)});return {p:"R",d:C.ds(D),area:"7th fairway",st:f(D,g)?"active":"quiet"}});
  return C.findTreatPatterns(C.toDays(ds),tr)};
t("finds a planted spray effect (flares once cover is over 70 days old)",()=>{let hit=0;for(const y of [2008,2012,2015,2018,2021,2023]){
    const r=runT(y,2,(D,g)=>(g>70)!==(rnd()<.12)),top=r.rows.slice().sort((a,b)=>a.p-b.p)[0];
    if(top&&/^sinceFungicide|^onFungicide/.test(top.id)&&top.grade!=="luck")hit++}
  console.log("    found in "+hit+" of 6 two-season runs");assert(hit>=4)});
t("isn't fooled by luck: flare-ups unrelated to any spray",()=>{let strong=0,watch=0,n=40;for(let i=0;i<n;i++){let on=false,until=0;
    const r=runT(1998+i%26,1+i%2,D=>{if(D>until){on=!on;until=D+14+rnd()*21}return on});
    if(r.rows.some(x=>x.grade==="strong"))strong++;watch+=r.rows.filter(x=>x.grade==="watch").length}
  console.log("    strong in "+strong+" of "+n+" runs of pure luck, "+(watch/n).toFixed(1)+" worth-watching rows a run");assert(strong<=5)});
t("says nothing until there are enough checks either way",()=>{const tr=sprays(2024,2);
  const few=C.findTreatPatterns(C.toDays([{p:"R",d:"2026-09-14",area:"12th fairway",st:"fading"},{p:"R",d:"2026-10-01",area:"12th fairway",st:"active"}]),tr);
  assert.equal(few.mode,"wait");assert.equal(few.rows.length,0);
  assert.equal(C.findTreatPatterns(C.toDays([]),[]).mode,"wait")});
t("the real fairway log loads and names its factors",()=>{const real=JSON.parse(fs.readFileSync(path.join(__dirname,"cache/treats.json"),"utf8"));
  const T=C.tidyTreats(real),F=C.treatFE(T);console.log("    "+T.length+" treatments -> "+F.length+" factors: "+[...new Set(F.map(q=>q.fam))].join(", "));
  assert(T.length===7&&F.length>=12);
  const r=C.findTreatPatterns(C.toDays([{p:"Ranfurlie",d:"2026-09-14",area:"12th fairway",st:"fading"}]),real);assert.equal(r.mode,"wait")});

/* photos: made by test_photos.py */
const ph=path.join(__dirname,"cache/ph");if(fs.existsSync(ph)){const rd=f=>{const b=fs.readFileSync(path.join(ph,f));return C.readExif(b.buffer.slice(b.byteOffset,b.byteOffset+b.length))};
 t("photo with GPS: south and east the right way round, own date kept",()=>{const e=rd("gps.jpg");assert(Math.abs(e.la+38.120312)<2e-5&&Math.abs(e.lo-145.244111)<2e-5);assert.equal(e.date+" "+e.time,"2026-02-14 15:42")});
 t("photo without GPS gives a date and no place",()=>{const e=rd("nogps.jpg");assert.equal(e.date,"2016-02-08");assert(!("la" in e))});
 t("photo with nothing on it gives nothing",()=>assert.equal(rd("bare.jpg"),null))}
const geo=process.argv[2]&&JSON.parse(fs.readFileSync(process.argv[2]));if(geo)t("place names off the course map",()=>{const f=geo.frame,ll=(x,y)=>[f.lat0+y/f.ky,f.lon0+x/f.kx];const s=geo.sprinklers.find(q=>/^7F/.test(q[0]));const a=C.areaName(geo,...ll(s[1],s[2]));console.log("    "+s[0]+" is on the "+a);assert(/7th/.test(a));assert.equal(C.areaName(geo,-33.9,151.2),"")});
console.log(ok+" checks passed");
