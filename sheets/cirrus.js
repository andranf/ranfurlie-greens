/* Wash-in button for Cirrus Pro (31 Dec 2026). A bookmark loads this into a signed-in Cirrus Pro page. It reads the watering asked for on a spray sheet and sets the run times on
   #24 and #46, the same way and with the same code the Claude task uses (automation/washin_set.js, put in below by build.py). It uses the person's own Cirrus Pro sign-in, which never leaves the page.
   It SETS ONLY: it never switches a program on, never starts one, never touches a start time or any other program. Notes: Turf Data tasks/spray-sheets.md */
(()=>{
const API=window.SS_API||"https://script.google.com/macros/s/AKfycbyAi1mi0iK0GI5Lt50wK9J5uZjjUcLjvuHWwxgv7f-oGz9ha4MlGtsX1bA4zkbpMC3z/exec",BASE=window.SS_BASE||"https://andranf.github.io/ranfurlie-greens/sheets/",TEST=/[?&]test=1/.test((document.currentScript||{}).src||""),KEY="rg-washin-pass";
/* Shared by the Wash-in button (cirrus.js) and the Google script (Cirrus.src.gs): put in by build.py. The rules in build() are automation/washin.py's: change one, change both */
const NAMES={24:"#24 Spray App Grns/Srds",46:"#46 Spray App Tee/Fwy/Approach"};
const hm=m=>m<60?m+" min":Math.floor(m/60)+" h"+(m%60?" "+m%60+" min":""),list=a=>a.length<2?a.join(""):a.slice(0,-1).join(", ")+" and "+a[a.length-1];
/* the request -> what the setter wants. Same rules as automation/washin.py: change one, change both */
const build=(q,M,dry)=>{
  const mm=+q.mm,passes=parseInt(q.passes,10)||1,prog=(q.prog||[]).map(x=>+String(x).replace(/\D/g,"")),holes={};
  if(!/^W[A-Z0-9]{4,20}$/.test(q.rq)||!(mm>0&&mm<=15)||passes<1||passes>12||!prog.length||prog.some(p=>p!==24&&p!==46))throw new Error("The amount on that sheet doesn't add up. Check it on the spray sheet.");
  ["Greens","Approaches and surrounds","Fairways","Tees"].forEach(k=>{if((q.holes||{})[k])holes[k]=q.holes[k].map(h=>/^\d+$/.test(String(h))?+h:h)});
  const p46=prog.includes(46),edge=p46||!!holes["Approaches and surrounds"],hs=new Set([19]),moist={};Object.values(holes).forEach(v=>v.forEach(h=>{if(typeof h==="number")hs.add(h)}));
  const want=n=>edge?/^\d+(G|O|N|HPPG|D6[0-8]|P|F|T)/.test(n)&&(p46||!/^\d+T/.test(n)):/^\d+(G|O|N|HPPG|D6[0-8])/.test(n);
  Object.keys(M).forEach(n=>{if(want(n)&&hs.has(parseInt(n,10)))moist[n]=M[n]});
  return {rq:q.rq,mm,passes,prog,holes,moist,...(dry?{dry:1}:{})}};
/* what the setter says -> plain words for the sheet */
const words=(q,out)=>{
  const L=out.split("\n"),P=L.map(l=>/^#(24|46) \d+ heads, .*?, (\d+) kL, at least (\d+) min/.exec(l)).filter(Boolean),get=k=>{const l=L.find(x=>x.startsWith(k+" "));const v=l?l.slice(k.length+1).trim():"none";return v==="none"?[]:v.split(/ (?!\()/)};
  const no=get("SUSPENDED").map(n=>n+" (suspended)").concat(get("CANNOT").map(n=>/\(/.test(n)?n:n+" (no rate in Cirrus)"));
  return q.mm+" mm in "+q.passes+(q.passes>1?" passes":" pass")+". "+q.where+". In Cirrus Pro go to Programs, tick "+list(P.map(p=>NAMES[p[1]]))+" and press Start. "+P.reduce((a,p)=>a+ +p[2],0)+" kL, at least "+hm(P.reduce((a,p)=>a+ +p[3],0))+"."+
    (no.length?" Not watering: "+no.join(", ")+".":"")+((q.miss||[]).length?" By hand or Lynx: "+q.miss.join(", ")+".":"")+(P.some(p=>p[1]==="46")?" Dam water only: check town supply is off first.":"")};
/* what a STOP means to the person */
const stopped=out=>{const p=(/#\d+( and #\d+)?/.exec(out)||["The program"])[0];return /watering now/.test(out)?p+" is watering right now. Let it finish, or stop it, then set it again. Nothing was changed.":/switched on/.test(out)?p+" is switched on in Cirrus Pro. Switch it off, then set it again. Nothing was changed.":/over 4 hours/.test(out)?"That amount would run for more than 4 hours. Set it by hand or lower the amount on the sheet. Nothing was changed.":/no heads/.test(out)?"No sprinklers on those programs cover that sheet. Water it by hand. Nothing was changed.":"Couldn't see what is running in Cirrus Pro, so nothing was changed. Try again."};
/* it stopped part way or read back wrong, and the old run times went back in (clean) or didn't */
const failed=(q,clean)=>"Not set. "+(clean?"The old run times are still in. ":"Some run times may have changed. ")+"Set "+list(q.prog.map(p=>"#"+String(p).replace(/\D/g,"")))+" by hand"+(clean?", or try again.":" and check every head before you run it.");

const SET=async W=>{
const key=Object.keys(sessionStorage).find(k=>k.startsWith('oidc.user')); if(!key) return 'SIGNED OUT';
const H={Authorization:'Bearer '+JSON.parse(sessionStorage.getItem(key)).access_token,'Content-Type':'application/json'};
const get=async u=>{const r=await fetch('/coreapi/api/'+u,{headers:H});if(!r.ok)throw new Error(u.split('?')[0]+' '+r.status);return r.json()};
const patch=async(u,p)=>{for(let i=0;i<p.length;i+=150){const r=await fetch('/coreapi/api/'+u,{method:'PATCH',headers:H,body:JSON.stringify({patch:p.slice(i,i+150)})});if(!r.ok)throw new Error(u+' '+r.status)}};
const sec=t=>String(t||'0:0:0').split(':').reduce((a,b)=>a*60+ +b,0),clean=s=>String(s).replace(/[=&?]/g,' ');
const load=async()=>{const G=(await get('ProgramGroup/GetProgramGroups')).filter(g=>[24,46].includes(g.number)&&(W.undo||W.prog.includes(g.number))),S=Object.fromEntries((await get('Station/GetStationList')).map(s=>[s.id,s])),st=[];
  for(const g of G){const P=Object.fromEntries(g.program.map(p=>[p.id,p]));for(const x of await get('ProgramStep/GetProgramStepsAndAdjustedRunTimesByProgramGroupId?programGroupId='+g.id))st.push({id:x.programStep.id,g,p:P[x.programStep.programId],s:S[x.programStep.stationId],b:sec(x.programStep.runTime),r:sec(x.runTime)})}
  return {G,S,st:st.filter(x=>x.p&&x.s)}};
let L=await load(); const state=L.G.map(g=>g.number+':'+g.isEnabled+':'+g.groupStartTime.length).join(' ');
if(!L.G.length) return 'STOP programs not found';
// 31 Dec 2026: never change run times while #24 or #46 is watering. The newest line of the flow history lists the programs running now
const u_=m=>new Date(Date.now()-m*6e4).toISOString().slice(0,19);let busy;
try{const f=(await get('EventLog/GetHistoricalFlowChartItems?startTimeUTC='+u_(180)+'&endTimeUTC='+u_(-2))).activeFlowChartItems,n=f[f.length-1];busy=((n&&n.runningProgramGroups)||[]).filter(p=>L.G.some(g=>g.id===p.programGroupId)).map(p=>'#'+L.G.find(g=>g.id===p.programGroupId).number)}catch(e){if(!W.dry)return 'STOP could not see what is running, nothing changed'}
if(busy&&busy.length&&!W.dry)return 'STOP '+busy.join(' and ')+' is watering now, nothing changed';
const live=L.G.filter(g=>g.isEnabled); if(live.length) return 'STOP '+live.map(g=>'#'+g.number).join(' and ')+' switched on in Cirrus, nothing changed';
if(W.undo){const B=JSON.parse(localStorage.getItem('washin_'+W.undo)||'null');if(!B)return 'NO BACKUP';
  await patch('ProgramStep/v3/UpdateBatches',B.steps.map(([id,b])=>({id,op:'replace',path:'/baseRunTime',value:b})));
  await patch('Station/v3/UpdateBatches',B.cyc.flatMap(([id,c,k])=>[{id,op:'replace',path:'/cycleTimeLong',value:c*1e7},{id,op:'replace',path:'/soakTimeLong',value:k*1e7}]));
  L=await load();const bad=B.steps.filter(([id,b])=>L.st.find(x=>x.id===id)?.b!==b).length+B.cyc.filter(([id,c,k])=>L.S[id].cycleTimeLong!==c*1e7||L.S[id].soakTimeLong!==k*1e7).length;return 'PUT BACK '+B.steps.length+' heads, '+bad+' wrong'}
const on=(s,h)=>(W.holes[s]||[]).includes(h),F24=['Members\' putting green','Himalayan green','Greens nursery','Greens nursery'];
const isOn=x=>{const n=x.p.number;
  if(x.g.number===46){const h=Math.floor(n/10);return on(['','Tees','Fairways','Approaches and surrounds'][n%10],h)}
  if(n===4)return false;                                   // the 4th green is on Lynx
  const edge=/^\d+[PF]\d/.test(x.s.name);
  return edge?on('Approaches and surrounds',n):n<=18?on('Greens',n):on('Greens',F24[n-19])};
const in46=new Set(L.st.filter(x=>x.g.number===46&&isOn(x)).map(x=>x.s.id));
L.st.forEach(x=>{x.on=isOn(x)&&!(x.g.number===24&&in46.has(x.s.id));x.m=W.moist[x.s.name];x.rate=(x.s.precRateFinal||0)*25.4});
const mean={};L.st.filter(x=>x.on&&x.m!=null).forEach(x=>{const k=x.p.id;(mean[k]=mean[k]||[]).push(x.m)});
const cant=[],plan=L.st.map(x=>{const adj=(x.g.programGroupAdjust/100)*(x.p.programAdjust/100)*(x.g.overrideStationAdjust?1:(x.s.yearlyAdjFactor??100)/100);
  if(!x.on)return {x,mm:0,sec:0,base:0};
  if(!(x.rate>0)||!(adj>0)){cant.push(x.s.name);return {x,mm:0,sec:0,base:0}}
  const a=mean[x.p.id],k=x.m==null||!a?1:Math.min(1.3,Math.max(.8,1+.05*(a.reduce((t,v)=>t+v,0)/a.length-x.m)));
  let s=Math.round(W.mm*k/x.rate*3600/5)*5,base=Math.round(s/adj);
  if(base>86390){cant.push(x.s.name+' (short)');base=86390;s=Math.round(base*adj)}
  return {x,k,mm:s/3600*x.rate,sec:s,base,adj}});
const hot=plan.filter(q=>q.sec>4*3600);if(hot.length)return 'STOP run time over 4 hours on '+hot.map(q=>q.x.s.name).join(' ');
const act=plan.filter(q=>q.sec>0);if(!act.length)return 'STOP no heads cover those areas';
const cyc=[];act.forEach(q=>{const c=q.x.s.cycleTimeLong/1e7,k=q.x.s.soakTimeLong/1e7;let nc=c,nk=k;if(W.passes>1){nc=Math.ceil(q.sec/W.passes)+2;nk=180}else if(c>0&&c<q.sec){nc=q.sec+2}if(nc!==c||nk!==k)cyc.push([q.x.s.id,nc,nk,c,k])});
const flow=x=>({'16G3':24.5,'18G5':23.2}[x.s.name]||+x.s.flowRate||0)*3.785411784,out=[];
for(const g of L.G){const t=act.filter(q=>q.x.g===g&&!q.x.s.suspended);if(!t.length){out.push('#'+g.number+' every head at zero');continue}
  const kl=t.reduce((a,q)=>a+q.sec/60*flow(q.x),0)/1000,av=t.reduce((a,q)=>a+q.mm,0)/t.length,ser={};t.forEach(q=>{ser[q.x.p.id]=(ser[q.x.p.id]||0)+q.sec/(q.x.p.simultaneousStations||1)});
  const mins=Math.max(kl*1000/30/60,...Object.values(ser).map(v=>v/60),...t.map(q=>(q.sec+(W.passes-1)*180)/60)),o=t.slice().sort((a,b)=>b.k-a.k);
  out.push('#'+g.number+' '+t.length+' heads, '+av.toFixed(1)+' mm average ('+Math.min(...t.map(q=>q.mm)).toFixed(1)+' to '+Math.max(...t.map(q=>q.mm)).toFixed(1)+'), '+Math.round(kl)+' kL, at least '+Math.round(mins)+' min. Most: '+o.slice(0,4).map(q=>q.x.s.name+' '+q.mm.toFixed(1)).join(', ')+'. Least: '+o.slice(-4).map(q=>q.x.s.name+' '+q.mm.toFixed(1)).join(', ')+'. No moisture figure: '+t.filter(q=>q.x.m==null).length+'. Heads at zero: '+plan.filter(q=>q.x.g===g&&!q.sec).length)}
const susp=act.filter(q=>q.x.s.suspended).map(q=>q.x.s.name);
out.push('SUSPENDED '+(susp.join(' ')||'none'),'CANNOT '+(cant.join(' ')||'none'),'CYCLES CHANGED '+cyc.length,'STATE '+state,'WATERING NOW '+(busy?busy.join(' ')||'none':'not known'));
if(W.dry)return clean('DRY RUN, nothing written\n'+out.join('\n'));
localStorage.setItem('washin_'+W.rq,JSON.stringify({at:new Date().toISOString(),steps:plan.map(q=>[q.x.id,q.x.b]),cyc:cyc.map(c=>[c[0],c[3],c[4]])}));
const old=Object.keys(localStorage).filter(k=>k.startsWith('washin_')).map(k=>[JSON.parse(localStorage.getItem(k)).at,k]).sort();old.slice(0,-12).forEach(o=>localStorage.removeItem(o[1]));
await patch('ProgramStep/v3/UpdateBatches',plan.filter(q=>q.base!==q.x.b).map(q=>({id:q.x.id,op:'replace',path:'/baseRunTime',value:q.base})));
await patch('Station/v3/UpdateBatches',cyc.flatMap(c=>[{id:c[0],op:'replace',path:'/cycleTimeLong',value:c[1]*1e7},{id:c[0],op:'replace',path:'/soakTimeLong',value:c[2]*1e7}]));
const N=await load(),by=Object.fromEntries(N.st.map(x=>[x.id,x])),bad=plan.filter(q=>Math.abs((by[q.x.id]?.r??-9)-q.sec)>3).map(q=>q.x.s.name),badc=cyc.filter(c=>N.S[c[0]].cycleTimeLong!==c[1]*1e7||N.S[c[0]].soakTimeLong!==c[2]*1e7).length,after=N.G.map(g=>g.number+':'+g.isEnabled+':'+g.groupStartTime.length).join(' ');
return clean((bad.length||badc||after!==state?'CHECK FAILED heads '+bad.slice(0,20).join(' ')+' cycles '+badc+' state '+state+' now '+after:'READY, read back and matched on '+plan.length+' heads. Still switched off')+'\n'+out.join('\n'));
};
const old=document.getElementById("rg-washin");if(old)old.remove();
const host=document.createElement("div");host.id="rg-washin";host.style.cssText="position:fixed;z-index:2147483647;right:12px;top:84px;left:auto;max-width:calc(100vw - 24px)";document.body.appendChild(host);
const R=host.attachShadow({mode:"open"});R.innerHTML='<style>:host{all:initial}*{box-sizing:border-box}.c{width:380px;max-width:100%;max-height:calc(100vh - 96px);overflow:auto;background:#f2f2f6;color:#1d1d1f;border-radius:20px;box-shadow:0 14px 50px -10px rgba(0,0,0,.55);font:16px/1.42 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;padding:16px}h1{font-size:19px;margin:0 40px 2px 0}p{margin:6px 0}.m{color:rgba(60,60,67,.84);font-size:14.5px}.g{background:#fff;border-radius:16px;padding:12px 14px;margin:10px 0}.g b{display:block}button,.b{display:block;width:100%;font-size:16px;font-weight:600;line-height:1.2;font-family:inherit;border:0;border-radius:14px;padding:14px;margin-top:10px;background:#0a66d8;color:#fff;cursor:pointer;text-align:center;text-decoration:none}button:focus-visible,input:focus-visible{outline:3px solid #0a66d8;outline-offset:2px}button.s{background:rgba(120,120,128,.18);color:#1d1d1f}button.x{position:absolute;right:12px;top:12px;width:36px;height:36px;margin:0;padding:0;border-radius:50%;background:rgba(120,120,128,.18);color:#1d1d1f;font-size:20px}button[disabled]{opacity:.5;cursor:default}.ok{background:#dff3e4;color:#0f5e29}.bad{background:#fbe0de;color:#8f1c14}.warn{background:#ffeccc;color:#6d3b00}input{width:100%;font-size:16px;font-family:inherit;padding:12px;border-radius:12px;border:1px solid rgba(60,60,67,.3);background:#fff;color:#1d1d1f;margin-top:6px}.w{position:relative}</style><div class="w"><div class="c" role="dialog" aria-label="Wash-in"><h1>Wash-in</h1><div id="o" aria-live="polite"></div></div><button class="x" aria-label="Close">&times;</button></div>';
R.querySelector(".x").onclick=()=>host.remove();
const O=R.getElementById("o"),esc=s=>String(s==null?"":s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const show=h=>{O.innerHTML=(TEST?'<p class="m"><b>Practice.</b> Nothing gets changed.</p>':"")+h},on=(id,f)=>{const e=R.getElementById(id);if(e)e.onclick=f},note=(k,t,b)=>'<div class="g '+k+'">'+(b?"<b>"+esc(b)+"</b>":"")+esc(t)+"</div>";
const pass=v=>{try{if(v===undefined)return localStorage.getItem(KEY)||"";v?localStorage.setItem(KEY,v):localStorage.removeItem(KEY)}catch(e){}return v||""};
const user=()=>{try{const k=Object.keys(sessionStorage).find(k=>k.startsWith("oidc.user")),u=k&&JSON.parse(sessionStorage.getItem(k));return u&&(!u.expires_at||u.expires_at*1000>Date.now())?u:null}catch(e){return null}};
let tok=pass();
const call=async(action,b)=>{const r=await fetch(API,{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify({action,token:tok,test:TEST,...b})});return r.json()};

const who=()=>{const p=(user()||{}).profile||{};return String(p.name||p.preferred_username||p.sub||"").slice(0,40)||"the Wash-in button"};
const tell=async(q,st,msg)=>{for(let i=0;i<2;i++)try{const r=await call("ssWashed",{rq:q.rq,st,msg,who:"Wash-in button: "+who()});if(r.ok)return true}catch(e){}return false};

async function set(q){
  show('<p>'+esc(q.n)+'</p><div class="g">Working out every head and setting it. About 20 seconds, leave this page open.</div>');
  let W,out="",wrote=()=>{try{return !TEST&&!!localStorage.getItem("washin_"+q.rq)}catch(e){return false}};
  try{
    const m=await(await fetch(BASE+"moist.json?t="+Date.now())).json();W=build(q,m.m||{},TEST);try{if(!TEST)localStorage.removeItem("washin_"+q.rq)}catch(e){}
    out=await SET(W);
  }catch(e){out="ERROR "+(e&&e.message||e)}
  if(/^SIGNED OUT/.test(out)||(/^ERROR .* 401/.test(out)&&!wrote()))return signin();
  if(/^STOP/.test(out)){show(note("warn",stopped(out),"Not set")+'<button id="a">Try again</button>');return on("a",()=>set(q))}
  if(/^(READY|DRY RUN)/.test(out)){const msg=words(q,out),st=TEST?"Test":"Ready";const ok=await tell(q,st,(TEST?"Practice, nothing set. A real one: ":"")+msg);
    window.__washin=out;return show(note("ok",msg,TEST?"Practice worked":"Ready to run")+(ok?'<p class="m">The spray sheet says so too.</p>':'<p class="m">The spray sheet couldn\'t be told, but the run times are in.</p>')+'<button id="a">Go to Programs</button>'),on("a",()=>{location.hash="#/programs/programgroups"})}
  /* it stopped part way, or didn't read back right: put the old run times back */
  let back="";if(wrote())try{back=await SET({undo:q.rq})}catch(e){back="ERROR"}
  const msg=failed(q,!wrote()||/ 0 wrong$/.test(back));
  if(wrote())await tell(q,"Failed",msg);window.__washin=out+"\n"+back;
  show(note("bad",msg,"Something went wrong")+'<p class="m">'+esc(out.slice(0,140))+'</p><button id="a">Try again</button>');on("a",()=>set(q))}

async function jobs(){
  show('<p>Looking for spray sheets to water in.</p>');let r;
  try{r=await call("ssWaiting",{})}catch(e){show(note("bad","Couldn't reach the spray sheets. Check the internet and try again.")+'<button id="a">Try again</button>');return on("a",jobs)}
  if(!r.ok){if(r.locked){tok=pass("");return code()}show(note("bad",r.error||"Try again.")+'<button id="a">Try again</button>');return on("a",jobs)}
  if(!r.items.length)return show(note("","Nothing to water in from the last two days. On the spray sheet, press Set the watering first.")+'<button class="s" id="a">Look again</button>'),on("a",jobs);
  show('<p class="m">This sets the run times. Nothing waters until you press Start.</p>'+r.items.map((q,i)=>'<div class="g"><b>'+esc(q.n)+'</b><span class="m">'+esc(q.mm+" mm in "+q.passes+(q.passes>1?" passes":" pass")+", "+(q.prog||[]).map(p=>"#"+String(p).replace(/\D/g,"")).join(" and ")+". "+q.where+". Asked by "+q.by+", "+q.when)+'</span>'+(q.st==="ready"?'<p class="m">Already set.</p>':"")+'<button data-i="'+i+'"'+(q.st==="ready"?' class="s"':"")+'>'+(q.st==="ready"?"Set it again":"Set the run times")+'</button></div>').join(""));
  R.querySelectorAll("[data-i]").forEach(b=>b.onclick=()=>set(r.items[+b.dataset.i]))}
function code(){show('<p>Put in the spray sheet passcode. It stays on this computer.</p><input id="c" aria-label="Spray sheet passcode" autocapitalize="none" autocomplete="off" spellcheck="false"><p class="bad" id="e" style="background:none"></p><button id="a">Open</button>');
  const go=async()=>{const b=R.getElementById("a"),e=R.getElementById("e");b.disabled=true;e.textContent="";try{const r=await call("ssLogin",{code:R.getElementById("c").value});if(!r.ok)throw new Error(r.error);tok=pass(r.token);jobs()}catch(x){e.textContent=x.message||"Try again.";b.disabled=false}};
  on("a",go);R.getElementById("c").onkeydown=e=>{e.stopPropagation();if(e.key==="Enter")go()};R.getElementById("c").focus()}
function signin(){show(note("warn","Sign in to Cirrus Pro first, then press Wash-in again."))}
if(!/(^|\.)rainbird\.mobi$|^localhost$/.test(location.hostname))show(note("warn","This button works inside Cirrus Pro. Open it, sign in, then press Wash-in again.")+'<a class="b" href="https://ranfurlie.rainbird.mobi:50020">Open Cirrus Pro</a>');
else if(!user())signin();else if(!tok)code();else jobs();
})();
