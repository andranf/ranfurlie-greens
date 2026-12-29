/* The green pictures for "Today's pins": shapes from greens.json, drawn once each and reused at any size.
   Used by pins/index.html and by the pins strip on the front page. Metres, front of the green at the bottom. */
window.GreenArt=(()=>{
const NS='http://www.w3.org/2000/svg',ZONE={F:'Front',M:'Middle',B:'Back'},RATIO=1.12;
const n1=v=>Math.round(v*100)/100;
/* a traced outline as a smooth closed curve through its own points (centripetal Catmull-Rom, written as beziers) */
function curve(poly,soft){let P=[];for(const q of poly){const l=P[P.length-1];if(!l||Math.abs(q[0]-l[0])+Math.abs(q[1]-l[1])>.05)P.push(q)}
 const a=P[0],z=P[P.length-1];if(P.length>2&&Math.abs(a[0]-z[0])+Math.abs(a[1]-z[1])<=.05)P.pop();
 if(soft&&P.length>3){const C=[];P.forEach((p,i)=>{const q=P[(i+1)%P.length];C.push([p[0]*.75+q[0]*.25,p[1]*.75+q[1]*.25],[p[0]*.25+q[0]*.75,p[1]*.25+q[1]*.75])});P=C}
 const n=P.length;let d=`M${n1(P[0][0])} ${n1(-P[0][1])}`;
 for(let i=0;i<n;i++){const p0=P[(i+n-1)%n],p1=P[i],p2=P[(i+1)%n],p3=P[(i+2)%n],D=(u,v)=>Math.sqrt(Math.hypot(u[0]-v[0],u[1]-v[1]))||.01,a=D(p0,p1),b=D(p1,p2),c=D(p2,p3);
  const c1=[0,1].map(k=>(a*a*p2[k]-b*b*p0[k]+(2*a*a+3*a*b+b*b)*p1[k])/(3*a*(a+b))),c2=[0,1].map(k=>(c*c*p1[k]-b*b*p3[k]+(2*c*c+3*c*b+b*b)*p2[k])/(3*c*(c+b)));
  d+=`C${n1(c1[0])} ${n1(-c1[1])} ${n1(c2[0])} ${n1(-c2[1])} ${n1(p2[0])} ${n1(-p2[1])}`}
 return d+'Z'}
/* the frame: the whole green with some ground round it, always the same shape of picture */
function frame(g){const xs=g.poly.map(p=>p[0]),m=5.2,x0=Math.min(...xs)-m,x1=Math.max(...xs)+m,y0=-m,y1=g.depth+m;let w=x1-x0,h=y1-y0;if(h/w>RATIO)w=h/RATIO;else h=w*RATIO;const cx=(x0+x1)/2,cy=(y0+y1)/2;
 return{x:cx-w/2,y:-(cy+h/2),w,h}}
/* left and right edge of the green level with the pin, and the front edge straight below it */
function edges(poly,x,y){const X=[],Y=[];poly.forEach((a,i)=>{const b=poly[(i+1)%poly.length];if((a[1]>y)!==(b[1]>y))X.push(a[0]+(y-a[1])*(b[0]-a[0])/(b[1]-a[1]));if((a[0]>x)!==(b[0]>x))Y.push(a[1]+(x-a[0])*(b[1]-a[1])/(b[0]-a[0]))});
 const L=X.filter(v=>v<=x),R=X.filter(v=>v>=x),D=Y.filter(v=>v<=y);return{l:L.length?Math.max(...L):x,r:R.length?Math.min(...R):x,f:D.length?Math.min(...D):0}}
let ready=false;
function grain(){const c=document.createElement('canvas');c.width=c.height=96;const x=c.getContext('2d'),im=x.createImageData(96,96);let s=7;for(let i=0;i<im.data.length;i+=4){s=(s*16807)%2147483647;const v=s/2147483647;im.data[i]=im.data[i+1]=im.data[i+2]=v>.5?255:0;im.data[i+3]=Math.abs(v-.5)*46}x.putImageData(im,0,0);return c.toDataURL()}
/* one hidden drawing per green; every picture on the page points at it */
function define(greens){if(ready)return;ready=true;const s=document.createElementNS(NS,'svg');s.setAttribute('width',0);s.setAttribute('height',0);s.setAttribute('aria-hidden','true');s.style.cssText='position:absolute;pointer-events:none';
 let o=`<defs><pattern id="ga-grain" width="4.8" height="4.8" patternUnits="userSpaceOnUse"><image href="${grain()}" width="4.8" height="4.8" preserveAspectRatio="none"/></pattern>
 <pattern id="ga-cut" width="3.2" height="3.2" patternUnits="userSpaceOnUse" patternTransform="rotate(38)"><rect width="3.2" height="3.2" fill="#8fc776"/><rect width="1.6" height="3.2" fill="#82bc6a"/></pattern>
 <pattern id="ga-fw" width="5.4" height="5.4" patternUnits="userSpaceOnUse" patternTransform="rotate(-24)"><rect width="5.4" height="5.4" fill="#5f9150"/><rect width="2.7" height="5.4" fill="#57884a"/></pattern>
 <radialGradient id="ga-sun" cx=".34" cy=".22" r=".95"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#0c2a12" stop-opacity=".2"/></radialGradient>
 <linearGradient id="ga-sand" x1="0" y1="0" x2=".5" y2="1"><stop offset="0" stop-color="#d9c593"/><stop offset=".5" stop-color="#eddfb8"/><stop offset="1" stop-color="#f4e9ca"/></linearGradient></defs>`;
 for(const h in greens){const g=greens[h],f=frame(g),R=`x="${n1(f.x-3)}" y="${n1(f.y-3)}" width="${n1(f.w+6)}" height="${n1(f.h+6)}"`,G=curve(g.poly);
  const sur=(g.surround||[]).map(q=>curve(q,1)).join(''),app=(g.approach||[]).map(q=>curve(q,1)).join(''),bun=(g.bunkers||[]).map(q=>curve(q));
  o+=`<symbol id="ga${h}" viewBox="${n1(f.x)} ${n1(f.y)} ${n1(f.w)} ${n1(f.h)}" preserveAspectRatio="xMidYMid slice"><clipPath id="gc${h}"><path d="${G}"/></clipPath>${bun.map((b,i)=>`<clipPath id="gb${h}-${i}"><path d="${b}"/></clipPath>`).join('')}
  <rect ${R} fill="#4a6a3c"/><path d="${sur}" fill="#5b8549"/><path d="${app}" fill="url(#ga-fw)"/><rect ${R} fill="url(#ga-grain)"/>
  <path d="${G}" fill="none" stroke="#12300f" stroke-opacity=".2" stroke-width="3.6"/><path d="${G}" fill="#6fa55a" stroke="#6fa55a" stroke-width="2.1"/>
  ${bun.map((b,i)=>`<path d="${b}" fill="#2f4a28" stroke="#2f4a28" stroke-width=".75" stroke-linejoin="round"/><path d="${b}" fill="url(#ga-sand)"/><g clip-path="url(#gb${h}-${i})"><path d="${b}" fill="none" stroke="#8d7440" stroke-opacity=".55" stroke-width="1.5" transform="translate(.35 .55)"/></g>`).join('')}
  <path d="${G}" fill="url(#ga-cut)"/><g clip-path="url(#gc${h})"><rect ${R} fill="url(#ga-grain)" opacity=".55"/><path d="${G}" fill="none" stroke="#2f6a2c" stroke-opacity=".5" stroke-width=".5"/></g><rect ${R} fill="url(#ga-sun)"/></symbol>`}
 s.innerHTML=o;document.body.appendChild(s)}
/* the small picture: green and flag, nothing else */
const FLAG={F:'#e5372b',M:'#ffffff',B:'#1f6fe0'};
function mini(h,g,p){const f=frame(g),k=f.h/100,vb=`${n1(f.x)} ${n1(f.y)} ${n1(f.w)} ${n1(f.h)}`;
 return `<svg viewBox="${vb}" aria-hidden="true"><use href="#ga${h}" x="${n1(f.x)}" y="${n1(f.y)}" width="${n1(f.w)}" height="${n1(f.h)}"/>${p?`<g transform="translate(${p.x} ${-p.y}) scale(${n1(k)})"><ellipse cx="7" cy="1.5" rx="8" ry="1.6" fill="#0b210b" opacity=".28"/><path d="M0 0V-25" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/><path d="M1.2-26L18-20.500 1.200-15Z" fill="${FLAG[p.zone]}" stroke="#14210f" stroke-opacity=".35" stroke-width=".8" stroke-linejoin="round"/><circle r="3" fill="#14210f" stroke="#fff" stroke-width="1.3"/></g>`:''}</svg>`}
return{define,mini,frame,edges,curve,ZONE,FLAG,RATIO}})();
