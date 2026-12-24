/* ---------- sums: grids, distances, areas ---------- */
/* Rover positions are kept exactly as the rover sends them (latitude, longitude). Eastings and northings are worked out from them. */
const D2R=Math.PI/180;
const GRS={a:6378137,f:1/298.257222101};
/* MGA zone 55 (Krueger series, GRS80). The sums are the same for GDA94 and GDA2020. */
function mga(lat,lon){
  const a=GRS.a,f=GRS.f,k0=.9996,n=f/(2-f),e=Math.sqrt(f*(2-f));
  const A=a/(1+n)*(1+n*n/4+Math.pow(n,4)/64);
  const al=[n/2-2/3*n*n+5/16*Math.pow(n,3)+41/180*Math.pow(n,4),13/48*n*n-3/5*Math.pow(n,3)+557/1440*Math.pow(n,4),61/240*Math.pow(n,3)-103/140*Math.pow(n,4),49561/161280*Math.pow(n,4)];
  const p=lat*D2R,l=(lon-147)*D2R,s=Math.sin(p),t=Math.sinh(Math.atanh(s)-e*Math.atanh(e*s));
  const xi=Math.atan2(t,Math.cos(l)),et=Math.asinh(Math.sin(l)/Math.sqrt(t*t+Math.cos(l)*Math.cos(l)));let x=xi,y=et;
  for(let j=1;j<=4;j++){x+=al[j-1]*Math.sin(2*j*xi)*Math.cosh(2*j*et);y+=al[j-1]*Math.cos(2*j*xi)*Math.sinh(2*j*et)}
  return {E:500000+k0*A*y,N:10000000+k0*A*x};
}
/* GDA94 <-> GDA2020 (ICSM seven-parameter transformation), good to a few mm */
function shiftGrid(lat,lon,to94){
  const s=to94?-1:1,T=[.06155*s,-.01087*s,-.04019*s],as=D2R/3600,R=[-.0394924*as*s,-.0327221*as*s,-.0328979*as*s],sc=1+-.009994e-6*s;
  const a=GRS.a,e2=GRS.f*(2-GRS.f),p=lat*D2R,l=lon*D2R,nu=a/Math.sqrt(1-e2*Math.sin(p)*Math.sin(p));
  const X=nu*Math.cos(p)*Math.cos(l),Y=nu*Math.cos(p)*Math.sin(l),Z=nu*(1-e2)*Math.sin(p);
  const x=T[0]+sc*(X+R[2]*Y-R[1]*Z),y=T[1]+sc*(-R[2]*X+Y+R[0]*Z),z=T[2]+sc*(R[1]*X-R[0]*Y+Z);
  const q=Math.hypot(x,y);let ph=Math.atan2(z,q*(1-e2));
  for(let i=0;i<6;i++){const v=a/Math.sqrt(1-e2*Math.sin(ph)*Math.sin(ph));ph=Math.atan2(z+e2*v*Math.sin(ph),q)}
  return [ph/D2R,Math.atan2(y,x)/D2R];
}
/* metres on the ground around a latitude: east-west and north-south per degree */
function perDeg(lat){const a=GRS.a,e2=GRS.f*(2-GRS.f),s=Math.sin(lat*D2R),w=1-e2*s*s;return {x:a/Math.sqrt(w)*Math.cos(lat*D2R)*D2R,y:a*(1-e2)/Math.pow(w,1.5)*D2R}}
function flat(v){const la=v.reduce((s,p)=>s+p[0],0)/v.length,k=perDeg(la),o=v[0];return v.map(p=>[(p[1]-o[1])*k.x,(p[0]-o[0])*k.y])}
function gap(a,b){const k=perDeg((a[0]+b[0])/2);return Math.hypot((b[1]-a[1])*k.x,(b[0]-a[0])*k.y)}
function lineLen(v,closed){let s=0;for(let i=1;i<v.length;i++)s+=gap(v[i-1],v[i]);if(closed&&v.length>2)s+=gap(v[v.length-1],v[0]);return s}
function areaOf(v){if(v.length<3)return 0;const q=flat(v);let s=0;for(let i=0;i<q.length;i++){const a=q[i],b=q[(i+1)%q.length];s+=a[0]*b[1]-b[0]*a[1]}return Math.abs(s)/2}
function move(ll,e,n){const k=perDeg(ll[0]);return [ll[0]+n/k.y,ll[1]+e/k.x]}
function middle(v){if(v.length<3)return v.length===2?[(v[0][0]+v[1][0])/2,(v[0][1]+v[1][1])/2]:v[0];const q=flat(v);let A=0,x=0,y=0;for(let i=0;i<q.length;i++){const a=q[i],b=q[(i+1)%q.length],c=a[0]*b[1]-b[0]*a[1];A+=c;x+=(a[0]+b[0])*c;y+=(a[1]+b[1])*c}if(Math.abs(A)<1e-6)return v[0];return move(v[0],x/(3*A),y/(3*A))}
function fmtD(m){m=Math.abs(m);return m<1?Math.round(m*1000)+" mm":m<100?m.toFixed(2)+" m":m<1000?m.toFixed(1)+" m":(m/1000).toFixed(2)+" km"}
function fmtA(a){return a<100?a.toFixed(1)+" m²":a<10000?Math.round(a).toLocaleString("en-AU")+" m²":Math.round(a).toLocaleString("en-AU")+" m² ("+(a/10000).toFixed(2)+" ha)"}

/* ---------- reading the rover's sentences ---------- */
function nmeaOk(l){const i=l.lastIndexOf("*");if(i<0)return false;let c=0;for(let j=1;j<i;j++)c^=l.charCodeAt(j);return c===parseInt(l.slice(i+1,i+3),16)}
function dm(v,h){if(!v)return NaN;let i=v.indexOf(".");if(i<0)i=v.length;const d=parseFloat(v.slice(0,i-2)),m=parseFloat(v.slice(i-2)),o=d+m/60;return h==="S"||h==="W"?-o:o}
function parseNmea(l){
  const i=l.indexOf("$");if(i<0)return null;l=l.slice(i).trim();
  if(!/^\$[A-Z]{2}[A-Z]{3},/.test(l)||!nmeaOk(l))return null;
  const ty=l.slice(3,6),f=l.slice(0,l.lastIndexOf("*")).split(",");
  if(ty==="GST"){const a=parseFloat(f[6]),b=parseFloat(f[7]);return {ty,h:isFinite(a)&&isFinite(b)?Math.hypot(a,b):NaN,v:parseFloat(f[8])}}
  if(ty==="GGA"){const g={ty,q:parseInt(f[6],10)||0,lat:dm(f[2],f[3]),lon:dm(f[4],f[5]),sat:parseInt(f[7],10),alt:parseFloat(f[9]),age:parseFloat(f[13]),dec:((f[2]||"").split(".")[1]||"").length};
    if(!isFinite(g.lat)||!isFinite(g.lon))g.q=0;return g}
  return {ty};
}

/* ---------- export files ----------
   rows: [{layer,col,name,type:'pt'|'ln'|'ar',v:[[lat,lng,h|null,acc|null,src]],note,by,at,how}] in the rover's own grid.
   grid: '2020' or '94' is what the file is written in; from: the grid the rover works in. */
const EP={"2020":7855,"94":28355};
function regrid(p,from,to){return from===to?[p[0],p[1]]:shiftGrid(p[0],p[1],to==="94")}
function EN(p,from,to){const q=regrid(p,from,to);return mga(q[0],q[1])}
function prj(g){const n=g==="94"?"1994":"2020",d=g==="94"?"D_GDA_1994":"GDA2020",s=g==="94"?"GCS_GDA_1994":"GDA2020";
  return 'PROJCS["GDA_'+n+'_MGA_Zone_55",GEOGCS["'+s+'",DATUM["'+d+'",SPHEROID["GRS_1980",6378137.0,298.257222101]],PRIMEM["Greenwich",0.0],UNIT["Degree",0.0174532925199433]],PROJECTION["Transverse_Mercator"],PARAMETER["False_Easting",500000.0],PARAMETER["False_Northing",10000000.0],PARAMETER["Central_Meridian",147.0],PARAMETER["Scale_Factor",0.9996],PARAMETER["Latitude_Of_Origin",0.0],UNIT["Meter",1.0]]'}
function ascii(s){return String(s==null?"":s).normalize("NFKD").replace(/[²]/g,"2").replace(/[–—]/g,"-").replace(/[‘’]/g,"'").replace(/[^\x20-\x7e]/g,"")}
const ACI={"#ff3b30":1,"#ff9f0a":30,"#ffd60a":2,"#34c759":3,"#00c7be":4,"#0a84ff":5,"#5e5ce6":170,"#bf5af2":200,"#ff2d95":6,"#ffffff":7};
function dxf(rows,from,to){
  const o=[],p=(c,v)=>o.push(c,v),nm={},used={};
  const lay=s=>{if(nm[s])return nm[s];let b=ascii(s).toUpperCase().replace(/[^A-Z0-9_$-]+/g,"_").replace(/^_+|_+$/g,"").slice(0,22)||"LAYER",n=b,i=2;while(used[n])n=b+"_"+i++;used[n]=1;return nm[s]=n};
  const cols={};rows.forEach(r=>{cols[lay(r.layer)]=ACI[r.col]||7});
  p(999,"Ranfurlie survey, GDA"+(to==="94"?"94":"2020")+" / MGA zone 55 (EPSG:"+EP[to]+"), metres");
  p(0,"SECTION");p(2,"HEADER");p(9,"$ACADVER");p(1,"AC1009");
  let b=[Infinity,Infinity,-Infinity,-Infinity];rows.forEach(r=>r.v.forEach(q=>{const c=EN(q,from,to);b=[Math.min(b[0],c.E),Math.min(b[1],c.N),Math.max(b[2],c.E),Math.max(b[3],c.N)]}));
  p(9,"$EXTMIN");p(10,b[0].toFixed(3));p(20,b[1].toFixed(3));p(30,"0.0");p(9,"$EXTMAX");p(10,b[2].toFixed(3));p(20,b[3].toFixed(3));p(30,"0.0");p(9,"$PDMODE");p(70,35);p(9,"$PDSIZE");p(40,"0.3");p(0,"ENDSEC");
  p(0,"SECTION");p(2,"TABLES");p(0,"TABLE");p(2,"LTYPE");p(70,1);p(0,"LTYPE");p(2,"CONTINUOUS");p(70,0);p(3,"Solid line");p(72,65);p(73,0);p(40,"0.0");p(0,"ENDTAB");
  const L=Object.keys(cols);p(0,"TABLE");p(2,"LAYER");p(70,L.length*2+1);
  p(0,"LAYER");p(2,"0");p(70,0);p(62,7);p(6,"CONTINUOUS");
  L.forEach(n=>{[n,n+"_LABELS"].forEach(x=>{p(0,"LAYER");p(2,x);p(70,0);p(62,cols[n]);p(6,"CONTINUOUS")})});p(0,"ENDTAB");p(0,"ENDSEC");
  p(0,"SECTION");p(2,"ENTITIES");
  const xyz=(q)=>{const c=EN(q,from,to);p(10,c.E.toFixed(3));p(20,c.N.toFixed(3));p(30,(q[2]!=null?q[2]:0).toFixed(3))};
  rows.forEach(r=>{const l=lay(r.layer);
    if(r.type==="pt"){p(0,"POINT");p(8,l);xyz(r.v[0])}
    else{const z=r.v.every(q=>q[2]!=null);p(0,"POLYLINE");p(8,l);p(66,1);p(10,"0.0");p(20,"0.0");p(30,"0.0");p(70,(r.type==="ar"?1:0)|(z?8:0));
      r.v.forEach(q=>{p(0,"VERTEX");p(8,l);xyz(q);p(70,z?32:0)});p(0,"SEQEND");p(8,l)}
    const t=ascii(r.name);if(t){const m=r.type==="pt"?r.v[0]:r.type==="ar"?middle(r.v):r.v[0],c=EN(m,from,to);p(0,"TEXT");p(8,l+"_LABELS");p(10,(c.E+.3).toFixed(3));p(20,(c.N+.3).toFixed(3));p(30,"0.0");p(40,"0.6");p(1,t)}
  });
  p(0,"ENDSEC");p(0,"EOF");return o.join("\r\n")+"\r\n";
}
function xesc(s){return String(s==null?"":s).replace(/[<>&'"]/g,c=>({"<":"&lt;",">":"&gt;","&":"&amp;","'":"&apos;",'"':"&quot;"}[c]))}
function measureText(r){return r.type==="ln"?fmtD(lineLen(r.v)):r.type==="ar"?fmtA(areaOf(r.v))+", "+fmtD(lineLen(r.v,true))+" around":""}
function kml(rows,title){
  const kc=(h,a)=>a+h.slice(5,7)+h.slice(3,5)+h.slice(1,3),by={};rows.forEach(r=>{(by[r.layer]=by[r.layer]||[]).push(r)});
  const c=q=>q[1].toFixed(9)+","+q[0].toFixed(9)+","+(q[2]!=null?q[2].toFixed(3):"0");
  return '<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>'+xesc(title)+'</name>\n'+Object.keys(by).map((l,i)=>{const h=by[l][0].col;
    return '<Style id="s'+i+'"><IconStyle><color>'+kc(h,"ff")+'</color><scale>0.8</scale><Icon><href>http://maps.google.com/mapfiles/kml/shapes/placemark_circle.png</href></Icon></IconStyle><LineStyle><color>'+kc(h,"ff")+'</color><width>3</width></LineStyle><PolyStyle><color>'+kc(h,"55")+'</color></PolyStyle></Style>\n<Folder><name>'+xesc(l)+'</name>\n'+
    by[l].map(r=>'<Placemark><name>'+xesc(r.name)+'</name><description>'+xesc([measureText(r),r.note,r.how,r.by].filter(Boolean).join(" · "))+'</description><styleUrl>#s'+i+'</styleUrl>'+(r.type==="pt"?'<Point><coordinates>'+c(r.v[0])+'</coordinates></Point>':r.type==="ln"?'<LineString><tessellate>1</tessellate><coordinates>'+r.v.map(c).join(" ")+'</coordinates></LineString>':'<Polygon><outerBoundaryIs><LinearRing><coordinates>'+r.v.concat([r.v[0]]).map(c).join(" ")+'</coordinates></LinearRing></outerBoundaryIs></Polygon>')+'</Placemark>').join("\n")+'\n</Folder>'}).join("\n")+'\n</Document></kml>\n';
}
const SRC={r:"RTK rover",x:"Rough, no full fix",h:"Put on by hand"};
function csv(rows,from,to){
  const q=v=>{v=v==null?"":String(v);if(/^[=+@]/.test(v)||/^-[^\d.]/.test(v))v="'"+v;return /[",\r\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v},T={pt:"Point",ln:"Line",ar:"Area"};
  const o=[["Layer","Name","Type","Point no","Easting","Northing","Height (m)","Latitude","Longitude","Accuracy (m)","How","Length or edge (m)","Area (m2)","Note","Recorded by","Recorded at","Grid"].join(",")];
  rows.forEach(r=>r.v.forEach((p,i)=>{const c=EN(p,from,to),f=i===0;o.push([r.layer,r.name,T[r.type],i+1,c.E.toFixed(3),c.N.toFixed(3),p[2]!=null?p[2].toFixed(3):"",p[0].toFixed(9),p[1].toFixed(9),p[3]!=null?p[3]:"",SRC[p[4]]||r.how||"",f&&r.type!=="pt"?lineLen(r.v,r.type==="ar").toFixed(3):"",f&&r.type==="ar"?areaOf(r.v).toFixed(2):"",f?r.note:"",r.by,r.at,"GDA"+(to==="94"?"94":"2020")+" MGA55"].map(q).join(","))}));
  return "\ufeff"+o.join("\r\n")+"\r\n";
}
/* shapefile set (points, lines, areas) in one zip */
function crc32(u){let t=crc32.t;if(!t){t=crc32.t=[];for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}}let c=0xFFFFFFFF;for(let i=0;i<u.length;i++)c=t[(c^u[i])&255]^(c>>>8);return (c^0xFFFFFFFF)>>>0}
function zip(files){
  const te=new TextEncoder(),parts=[],cd=[];let off=0;const now=new Date(),dt=((now.getFullYear()-1980)<<9)|((now.getMonth()+1)<<5)|now.getDate(),tm=(now.getHours()<<11)|(now.getMinutes()<<5)|(now.getSeconds()>>1);
  files.forEach(f=>{const n=te.encode(f.name),d=typeof f.data==="string"?te.encode(f.data):f.data,c=crc32(d),h=new DataView(new ArrayBuffer(30));
    h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x800,true);h.setUint16(10,tm,true);h.setUint16(12,dt,true);h.setUint32(14,c,true);h.setUint32(18,d.length,true);h.setUint32(22,d.length,true);h.setUint16(26,n.length,true);
    const e=new DataView(new ArrayBuffer(46));e.setUint32(0,0x02014b50,true);e.setUint16(4,20,true);e.setUint16(6,20,true);e.setUint16(8,0x800,true);e.setUint16(12,tm,true);e.setUint16(14,dt,true);e.setUint32(16,c,true);e.setUint32(20,d.length,true);e.setUint32(24,d.length,true);e.setUint16(28,n.length,true);e.setUint32(42,off,true);
    parts.push(new Uint8Array(h.buffer),n,d);cd.push(new Uint8Array(e.buffer),n);off+=30+n.length+d.length});
  const cl=cd.reduce((s,x)=>s+x.length,0),z=new DataView(new ArrayBuffer(22));z.setUint32(0,0x06054b50,true);z.setUint16(8,files.length,true);z.setUint16(10,files.length,true);z.setUint32(12,cl,true);z.setUint32(16,off,true);
  const all=parts.concat(cd,[new Uint8Array(z.buffer)]),out=new Uint8Array(all.reduce((s,x)=>s+x.length,0));let i=0;all.forEach(x=>{out.set(x,i);i+=x.length});return out;
}
function shp(rows,from,to,base){
  const files=[],te=new TextEncoder();
  [["pt","points",1],["ln","lines",3],["ar","areas",5]].forEach(([k,nm,ty])=>{
    const R=rows.filter(r=>r.type===k);if(!R.length)return;
    const geo=R.map(r=>{let c=r.v.map(p=>{const q=EN(p,from,to);return [q.E,q.N]});if(k==="ar"){let s=0;for(let i=0;i<c.length;i++){const a=c[i],b=c[(i+1)%c.length];s+=a[0]*b[1]-b[0]*a[1]}if(s>0)c=c.reverse();c=c.concat([c[0]])}return c});
    const box=c=>[Math.min(...c.map(p=>p[0])),Math.min(...c.map(p=>p[1])),Math.max(...c.map(p=>p[0])),Math.max(...c.map(p=>p[1]))];
    const recs=geo.map(c=>{if(k==="pt"){const d=new DataView(new ArrayBuffer(20));d.setInt32(0,1,true);d.setFloat64(4,c[0][0],true);d.setFloat64(12,c[0][1],true);return new Uint8Array(d.buffer)}
      const d=new DataView(new ArrayBuffer(48+16*c.length)),b=box(c);d.setInt32(0,ty,true);b.forEach((x,i)=>d.setFloat64(4+8*i,x,true));d.setInt32(36,1,true);d.setInt32(40,c.length,true);d.setInt32(44,0,true);c.forEach((p,i)=>{d.setFloat64(48+16*i,p[0],true);d.setFloat64(56+16*i,p[1],true)});return new Uint8Array(d.buffer)});
    const all=box([].concat(...geo)),len=100+recs.reduce((s,r)=>s+8+r.length,0),A=new DataView(new ArrayBuffer(len)),X=new DataView(new ArrayBuffer(100+8*recs.length));
    [[A,len],[X,100+8*recs.length]].forEach(([d,l])=>{d.setInt32(0,9994);d.setInt32(24,l/2);d.setInt32(28,1000,true);d.setInt32(32,ty,true);all.forEach((x,i)=>d.setFloat64(36+8*i,x,true))});
    let o=100;const au=new Uint8Array(A.buffer);recs.forEach((r,i)=>{A.setInt32(o,i+1);A.setInt32(o+4,r.length/2);au.set(r,o+8);X.setInt32(100+8*i,o/2);X.setInt32(104+8*i,r.length/2);o+=8+r.length});
    const F=[["LAYER","C",40,0,r=>r.layer],["NAME","C",60,0,r=>r.name],["NOTE","C",160,0,r=>r.note],["HEIGHT","N",10,3,r=>k==="pt"&&r.v[0][2]!=null?r.v[0][2].toFixed(3):""],["ACCURACY","N",8,3,r=>{const a=r.v.map(p=>p[3]).filter(x=>x!=null);return a.length?Math.max(...a).toFixed(3):""}],["LENGTH_M","N",12,3,r=>k==="pt"?"":lineLen(r.v,k==="ar").toFixed(3)],["AREA_M2","N",14,2,r=>k==="ar"?areaOf(r.v).toFixed(2):""],["HOW","C",24,0,r=>r.how],["WHO","C",40,0,r=>r.by],["WHEN","C",20,0,r=>r.at]];
    const rl=1+F.reduce((s,f)=>s+f[2],0),hl=33+32*F.length,D=new Uint8Array(hl+rl*R.length+1).fill(32),dv=new DataView(D.buffer),now=new Date();D.fill(0,0,hl);
    D[0]=3;D[1]=now.getFullYear()-1900;D[2]=now.getMonth()+1;D[3]=now.getDate();dv.setUint32(4,R.length,true);dv.setUint16(8,hl,true);dv.setUint16(10,rl,true);
    F.forEach((f,i)=>{const b=32+32*i;D.set(te.encode(f[0]),b);D[b+11]=f[1].charCodeAt(0);D[b+16]=f[2];D[b+17]=f[3]});D[hl-1]=13;
    const fit=(s,n)=>{let u=te.encode(String(s==null?"":s));if(u.length>n){let e=n;while(e>0&&(u[e]&0xC0)===0x80)e--;u=u.slice(0,e)}return u};
    R.forEach((r,j)=>{let b=hl+rl*j+1;F.forEach(f=>{const u=fit(f[4](r),f[2]);D.set(u,f[1]==="N"?b+f[2]-u.length:b);b+=f[2]})});D[D.length-1]=26;
    const n=base+"_"+nm;files.push({name:n+".shp",data:au},{name:n+".shx",data:new Uint8Array(X.buffer)},{name:n+".dbf",data:D},{name:n+".prj",data:prj(to)},{name:n+".cpg",data:"UTF-8"});
  });
  return zip(files);
}
