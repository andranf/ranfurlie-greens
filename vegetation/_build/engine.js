/* Planting planner, the working-out. No page code in here, so it can be tested on its own (test/engine_test.js).
   Everything is in metres on the moisture map's frame: x east, y north.
   Where the numbers come from:
   - The course is EVC 175, Grassy Woodland, Gippsland Plain (Arbor Assess audit, April 2024, section 5.1).
   - Trees and shrubs per hectare: state benchmark for EVC 175 (15% canopy, 10% small trees and tall shrubs, 15% medium shrubs, 5% small shrubs) put through the
     state Revegetation Planting Standards (DSE 2006): 50 canopy trees/ha in woodland, 50 small trees/ha, 200 medium shrubs/ha and 500 small shrubs/ha for every 5% of cover.
   - Sizes, soils and distances from pipes: City of Casey and Cardinia Indigenous Plant Guide. "h" and "w" are the sizes we plan for, inside the guide's range. */
const ENG=(()=>{
const TREES=[
 // k, name, botanical, layer, plan height, plan width, EVC 175, likes wet, dislikes wet, pipes m, notes
 {k:"peppermint",n:"Narrow-leaved Peppermint",b:"Eucalyptus radiata",l:"big",h:15,w:10,evc:2,pipe:15,t:"The main gum of our vegetation type."},
 {k:"redgum",n:"River Red Gum",b:"Eucalyptus camaldulensis",l:"big",h:20,w:16,evc:1,wet:1,pipe:22,drop:1,t:"Huge with age and drops limbs, so give it room well away from play."},
 {k:"snowgum",n:"Snow Gum",b:"Eucalyptus pauciflora",l:"big",h:10,w:8,evc:1,t:"Small for a gum, so it suits spots closer to play."},
 {k:"gippsmanna",n:"Gippsland Manna Gum",b:"Eucalyptus viminalis subsp. pryoriana",l:"big",h:14,w:9,evc:1,pipe:9,drop:1,t:"The local form of Manna Gum, smaller than the ordinary one."},
 {k:"mannagum",n:"Manna Gum",b:"Eucalyptus viminalis",l:"big",h:18,w:11,evc:0,pipe:10,drop:1,t:"Known for dropping limbs. Keep it away from tees, greens and paths."},
 {k:"swampgum",n:"Swamp Gum",b:"Eucalyptus ovata",l:"big",h:15,w:12,evc:0,wet:2,pipe:14,t:"For ground that stays wet."},
 {k:"stringybark",n:"Mealy Stringybark",b:"Eucalyptus cephalocarpa",l:"big",h:14,w:9,evc:1,wet:1,pipe:9,t:"Copes with wet winters and dry summers."},
 {k:"blackwood",n:"Blackwood",b:"Acacia melanoxylon",l:"big",h:12,w:8,evc:1,wet:1,t:"Dense and long-lived for a wattle. Doesn't like being pruned."},
 {k:"sheoak",n:"Drooping She-oak",b:"Allocasuarina verticillata",l:"small",h:8,w:5,evc:2,dry:1,t:"One of the two main trees of our vegetation type."},
 {k:"blacksheoak",n:"Black She-oak",b:"Allocasuarina littoralis",l:"small",h:6,w:4,evc:1,dry:1,t:"Small and upright. Handles pruning."},
 {k:"banksia",n:"Silver Banksia",b:"Banksia marginata",l:"small",h:5,w:3.5,evc:1,wet:1,t:"Feeds honeyeaters when little else is flowering."},
 {k:"lightwood",n:"Lightwood",b:"Acacia implexa",l:"small",h:9,w:5,evc:1,t:"A slim wattle that fits between bigger trees."},
 {k:"blackwattle",n:"Black Wattle",b:"Acacia mearnsii",l:"small",h:10,w:7,evc:1,fast:1,t:"Quick cover while the slower trees get going. Short-lived, so keep it to a few."},
 {k:"goldenwattle",n:"Golden Wattle",b:"Acacia pycnantha",l:"small",h:6,w:4,evc:1,fast:1,dry:1,t:"Quick, and bright in late winter. Short-lived."},
 {k:"paperbark",n:"Swamp Paperbark",b:"Melaleuca ericifolia",l:"small",h:6,w:3,evc:0,wet:2,t:"Makes a thick screen on wet ground."},
 {k:"bursaria",n:"Sweet Bursaria",b:"Bursaria spinosa",l:"small",h:4,w:2.5,evc:1,t:"Thorny, so small birds nest in it. Keep it out of where balls finish."}],
SHRUBS=[
 {k:"cassinia",n:"Common Cassinia",b:"Cassinia aculeata",l:"mid",evc:1},{k:"teatree",n:"Prickly Tea-tree",b:"Leptospermum continentale",l:"mid",evc:1,wet:1,at4:1},{k:"hopgoodenia",n:"Hop Goodenia",b:"Goodenia ovata",l:"mid",evc:0,wet:1,at4:1},{k:"correa",n:"Common Correa",b:"Correa reflexa",l:"mid",evc:0,at4:1},
 {k:"hedgewattle",n:"Hedge Wattle",b:"Acacia paradoxa",l:"mid",evc:1,prick:1},{k:"goldenspray",n:"Golden Spray",b:"Viminaria juncea",l:"mid",evc:1,wet:2},
 {k:"riceflower",n:"Common Rice-flower",b:"Pimelea humilis",l:"low",evc:1,at4:1},{k:"guineaflower",n:"Erect Guinea-flower",b:"Hibbertia riparia",l:"low",evc:1,at4:1},{k:"bossiaea",n:"Creeping Bossiaea",b:"Bossiaea prostrata",l:"low",evc:1,at4:1},
 {k:"kangaroograss",n:"Kangaroo Grass",b:"Themeda triandra",l:"grass",evc:1},{k:"weepinggrass",n:"Weeping Grass",b:"Microlaena stipoides",l:"grass",evc:1,at4:1},{k:"tussock",n:"Common Tussock-grass",b:"Poa labillardierei",l:"grass",evc:1,wet:1}],
/* not to be planted again: never suggested, never in the list to add, and taken out of any plan that isn't in the ground yet. Andy, 2 Jan 2027: no lomandras, any kind.
   Kept here only so an old record can still show its name. FBP_NO in FieldBook.gs is the same list */
NO=[{k:"matrush",n:"Spiny-headed Mat-rush",b:"Lomandra longifolia",l:"grass"}],
/* what went in round the 4th in winter 2026: the revegetation list of 16 Feb 2026. Here so that planting can be looked after, counted and topped up. Not suggested, because it was picked for that spot */
AT4=[["showybossiaea","Showy Bossiaea","Bossiaea cinerea"],["bitterpea","Hop Bitter-pea","Daviesia latifolia"],["parrotpea","Grey Parrot-pea","Dillwynia cinerascens"],["commonheath","Common Heath","Epacris impressa"],["bundledguinea","Bundled Guinea-flower","Hibbertia fasciculata"],["silkyguinea","Silky Guinea-flower","Hibbertia sericea"],["hovea","Common Hovea","Hovea heterophylla"],["beardheath","Common Beard-heath","Leucopogon virgatus"],["daisybush","Twiggy Daisy-bush","Olearia ramulosa"],["flatpea","Common Flat-pea","Platylobium obtusangulum"],["bushpea","Golden Bush-pea","Pultenaea gunnii"],
 ["commonwallaby","Common Wallaby-grass","Rytidosperma caespitosum",1],["kneedwallaby","Kneed Wallaby-grass","Rytidosperma geniculatum",1],["stipedwallaby","Stiped Wallaby-grass","Rytidosperma racemosum",1],["bristlywallaby","Bristly Wallaby-grass","Rytidosperma setaceum",1],["speargrass","Supple Spear-grass","Austrostipa mollis",1],["reedbent","Reed Bent-grass","Deyeuxia quadriseta",1],["plumegrass","Long-hair Plume-grass","Dichelachne crinita",1],["lovegrass","Common Love-grass","Eragrostis brownii",1],["softtussock","Soft Tussock-grass","Poa morrisii",1],
 ["bidgeewidgee","Bidgee-widgee","Acaena novae-zelandiae"],["vanillalily","Pale Vanilla-lily","Arthropodium milleflorum"],["chocolatelily","Chocolate Lily","Arthropodium strictum"],["cranberryheath","Cranberry Heath","Astroloma humifusum"],["fielddaisy","Field Daisy","Brachyscome decipiens"],["pincushion","Blue Pincushion","Brunonia australis"],["bulbinelily","Bulbine Lily","Bulbine bulbosa"],["grasslily","Pale Grass-lily","Caesia parviflora"],["bluestars","Blue Stars","Chamaescilla corymbosa"],["everlasting","Common Everlasting","Chrysocephalum apiculatum"],["bindweed","Pink Bindweed","Convolvulus erubescens"],["smallflaxlily","Small-flower Flax-lily","Dianella brevicaulis"],["blackflaxlily","Black-anther Flax-lily","Dianella revoluta"],["sawsedge","Thatch Saw-sedge","Gahnia radula"],["raspwort","Common Raspwort","Gonocarpus tetragynus"],["bentgoodenia","Bent Goodenia","Goodenia geniculata"],["buttoneverlast","Button Everlasting","Helichrysum scorpioides"],["runningpostman","Running Postman","Kennedia prostrata"],["bottledaisy","Common Bottle-daisy","Lagenophora stipitata"],["sandsedge","Sandhill Sword-sedge","Lepidosperma concavum"],["swordsedge","Variable Sword-sedge","Lepidosperma laterale"],["scalybuttons","Scaly Buttons","Leptorhynchos squamatus"],["wirybuttons","Wiry Buttons","Leptorhynchos tenuifolius"],["nativeflax","Native Flax","Linum marginale"],["purpleflag","Purple-flag","Patersonia occidentalis"],["triggerplant","Grass Trigger-plant","Stylidium graminifolium"],["fringelily","Common Fringe-lily","Thysanotus tuberosus"],["rushlily","Yellow Rush-lily","Tricoryne elatior"],["showyviolet","Showy Violet","Viola betonicifolia"],["ivyviolet","Ivy-leaf Violet","Viola hederacea"],["bluebell","Sprawling Bluebell","Wahlenbergia gracilis"],["grasstree","Small Grass-tree","Xanthorrhoea minor"]].map(a=>({k:a[0],n:a[1],b:a[2],l:a[3]?"grass":"low",at4:1})),
ALL=Object.fromEntries(TREES.concat(SHRUBS,NO,AT4).map(s=>[s.k,s]));
/* takes them out of a mix and shares their number between the others of the same layer, so the cover stays the same */
const weed=mix=>{const out=mix.filter(m=>NO.some(s=>s.k===m.k));if(!out.length)return mix;const keep=mix.filter(m=>!out.includes(m)).map(m=>({...m}));out.forEach(x=>{const l=keep.filter(m=>(ALL[m.k]||{}).l===ALL[x.k].l);l.forEach((m,i)=>{m.n+=Math.floor((x.n+i)/l.length)})});return keep};
/* the audit's names for our species, so what we have can be lined up with what we could plant */
const SAME={"Eucalyptus radiata":"peppermint","Eucalyptus camaldulensis":"redgum","Eucalyptus pauciflora":"snowgum","Eucalyptus viminalis subsp. pryoriana":"gippsmanna","Eucalyptus viminalis":"mannagum","Eucalyptus ovata":"swampgum","Acacia melanoxylon":"blackwood","Allocasuarina verticillata":"sheoak","Allocasuarina littoralis":"blacksheoak","Banksia marginata":"banksia","Acacia implexa":"lightwood","Acacia mearnsii":"blackwattle","Acacia pycnantha":"goldenwattle","Melaleuca ericifolia":"paperbark"};
/* plants to a hectare. wood = the state numbers for our vegetation type. The others are working figures of ours, set from the same scale */
const LOOK={wood:{n:"Open woodland",d:"Scattered trees with shrubs under them. How this land looked before it was farmed.",big:50,small:100,mid:600,low:500},
 screen:{n:"Screen",d:"Thick and layered, for fences and houses.",big:50,small:200,mid:1600,low:0},
 clump:{n:"Clump",d:"Trees grouped close, little under them.",big:130,small:130,mid:200,low:0},
 under:{n:"Shrubs only",d:"No trees. Keeps views open and the sun on the greens.",big:0,small:0,mid:1000,low:1000}};
/* ---- shapes ---- */
const inRing=(x,y,r)=>{let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])c=!c}return c},
 inside=(x,y,R)=>{let c=false;for(const r of R)if(inRing(x,y,r))c=!c;return c},
 box=R=>{let a=1e9,b=1e9,c=-1e9,d=-1e9;for(const r of R)for(const p of r){if(p[0]<a)a=p[0];if(p[0]>c)c=p[0];if(p[1]<b)b=p[1];if(p[1]>d)d=p[1]}return [a,b,c,d]},
 dSeg=(x,y,a,b)=>{const u=b[0]-a[0],v=b[1]-a[1],q=u*u+v*v,t=q?Math.max(0,Math.min(1,((x-a[0])*u+(y-a[1])*v)/q)):0;return Math.hypot(x-a[0]-t*u,y-a[1]-t*v)},
 dRing=(x,y,r)=>{if(inRing(x,y,r))return 0;let m=1e9;for(let i=0,j=r.length-1;i<r.length;j=i++){const d=dSeg(x,y,r[j],r[i]);if(d<m)m=d}return m},
 areaOf=r=>{let s=0;for(let i=0,j=r.length-1;i<r.length;j=i++)s+=r[j][0]*r[i][1]-r[i][0]*r[j][1];return s/2};
function thin(p,e){if(p.length<4)return p.slice();const k=new Uint8Array(p.length);k[0]=k[p.length-1]=1;const st=[[0,p.length-1]];while(st.length){const [a,b]=st.pop();let m=0,i=-1;for(let j=a+1;j<b;j++){const d=dSeg(p[j][0],p[j][1],p[a],p[b]);if(d>m){m=d;i=j}}if(m>e){k[i]=1;st.push([a,i],[i,b])}}return p.filter((_,i)=>k[i])}
function thinRing(r,e){if(r.length<5)return r;let f=0,m=-1;r.forEach((p,i)=>{const d=Math.hypot(p[0]-r[0][0],p[1]-r[0][1]);if(d>m){m=d;f=i}});return thin(r.slice(0,f+1),e).slice(0,-1).concat(thin(r.slice(f).concat([r[0]]),e).slice(0,-1))}
/* grid: w x h cells of size s from x0,y0 */
function mkGrid(b,s){const g={x0:b[0]-s,y0:b[1]-s,s};g.w=Math.ceil((b[2]-b[0])/s)+2;g.h=Math.ceil((b[3]-b[1])/s)+2;g.d=new Uint8Array(g.w*g.h);return g}
function fill(g,rings,v,nonzero){for(let j=0;j<g.h;j++){const y=g.y0+(j+.5)*g.s,x=[];for(const r of rings)for(let i=0,k=r.length-1;i<r.length;k=i++){const a=r[k],b=r[i];if((a[1]>y)!==(b[1]>y))x.push([a[0]+(y-a[1])*(b[0]-a[0])/(b[1]-a[1]),b[1]>a[1]?1:-1])}
  x.sort((p,q)=>p[0]-q[0]);let w=0;for(let i=0;i<x.length-1;i++){w+=nonzero?x[i][1]:1;if(nonzero?w===0:w%2===0)continue;const p=Math.max(0,Math.ceil((x[i][0]-g.x0)/g.s-.5)),q=Math.min(g.w-1,Math.floor((x[i+1][0]-g.x0)/g.s-.5));for(let k=p;k<=q;k++)g.d[j*g.w+k]=v}}}
const count=g=>{let n=0;for(const v of g.d)n+=v;return n};
function specks(g,min){const seen=new Uint8Array(g.d.length),W=g.w;for(let s=0;s<g.d.length;s++){if(!g.d[s]||seen[s])continue;const q=[s];seen[s]=1;for(let i=0;i<q.length;i++){const c=q[i],x=c%W;for(const n of [x?c-1:-1,x<W-1?c+1:-1,c-W,c+W])if(n>=0&&n<g.d.length&&g.d[n]&&!seen[n]){seen[n]=1;q.push(n)}}if(q.length*g.s*g.s<min)q.forEach(c=>{g.d[c]=0})}}
function outline(g,e){const at=(i,j)=>i>=0&&j>=0&&i<g.w&&j<g.h?g.d[j*g.w+i]:0,next=new Map(),K=(x,y)=>y*(g.w+1)+x,add=(a,b)=>{const l=next.get(a);l?l.push(b):next.set(a,[b])};
  for(let j=0;j<g.h;j++)for(let i=0;i<g.w;i++)if(at(i,j)){if(!at(i,j-1))add(K(i,j),K(i+1,j));if(!at(i+1,j))add(K(i+1,j),K(i+1,j+1));if(!at(i,j+1))add(K(i+1,j+1),K(i,j+1));if(!at(i-1,j))add(K(i,j+1),K(i,j))}
  const out=[];while(next.size){const s=next.keys().next().value;let c=s,r=[];do{const l=next.get(c);if(!l)break;r.push([g.x0+(c%(g.w+1))*g.s,g.y0+Math.floor(c/(g.w+1))*g.s]);const n=l.pop();if(!l.length)next.delete(c);c=n}while(c!==s);if(r.length>3)out.push(r)}
  // knock the steps off the edge: average each corner with its neighbours, then drop points that add nothing
  return out.map(r=>thinRing(r.map((p,i)=>{const a=r[(i+r.length-1)%r.length],b=r[(i+1)%r.length];return [(a[0]+2*p[0]+b[0])/4,(a[1]+2*p[1]+b[1])/4]}),e)).filter(r=>r.length>2&&Math.abs(areaOf(r))>3).sort((a,b)=>Math.abs(areaOf(b))-Math.abs(areaOf(a)))}
/* everything outside the club's land, as one shape to cut areas back with. The line is the state's land parcel (Vicmap Property, CC BY 4.0, 57 ha, read 2 Jan 2027) */
const LAND=[[55.7,527.2],[57.9,540.9],[60.1,554.2],[62.0,566.6],[67.0,598.0],[79.2,596.2],[92.9,594.0],[105.3,592.1],[119.1,590.0],[132.8,587.8],[145.2,585.9],[157.5,584.1],[173.3,581.6],[191.6,578.7],[236.0,571.9],[238.5,587.6],[241.0,603.4],[243.5,619.1],[245.7,632.9],[247.9,646.6],[249.8,658.9],[252.0,672.7],[254.7,689.1],[256.0,696.9],[287.4,691.5],[332.7,683.8],[381.9,675.3],[413.4,669.9],[444.9,664.4],[494.1,656.0],[539.4,648.2],[570.9,642.8],[602.3,637.3],[617.7,634.7],[696.8,621.1],[728.3,615.7],[744.1,613.0],[759.9,610.4],[773.6,608.0],[783.5,606.3],[931.2,581.0],[1042.4,561.8],[1055.7,559.6],[980.6,106.8],[948.2,18.5],[935.5,-0.9],[909.2,-23.7],[879.1,-28.0],[682.9,10.5],[639.5,17.7],[267.4,79.7],[160.0,95.4],[-9.0,121.5],[38.5,419.4],[40.2,429.8],[42.1,442.1],[44.3,455.9],[46.9,471.6],[49.0,485.4],[51.2,499.1],[53.2,511.4]];
/* audit positions can be a few metres out, so a tree plotted just over the line counts with the ground beside it */
const within=(t,R)=>{if(!t.at){t.at=[t.X,t.Y];if(!inRing(t.X,t.Y,LAND)){let m=1e9,q=null;for(let i=0,j=LAND.length-1;i<LAND.length;j=i++){const a=LAND[j],b=LAND[i],u=b[0]-a[0],v=b[1]-a[1],l=Math.hypot(u,v)||1,k=Math.max(0,Math.min(1,((t.X-a[0])*u+(t.Y-a[1])*v)/l/l)),x=a[0]+k*u,y=a[1]+k*v,d=Math.hypot(t.X-x,t.Y-y);if(d<m){m=d;q=[[x-v/l,y+u/l],[x+v/l,y-u/l]]}}if(m<12)t.at=q.find(c=>inRing(c[0],c[1],LAND))||t.at}}return inside(t.at[0],t.at[1],R)};
const off=()=>{const a=LAND,f=a[0];return {k:"off",p:[...a,f,[-900,f[1]],[-900,2000],[2200,2000],[2200,-900],[-900,-900],[-900,f[1]-.001]]}};
/* ---- a traced line becomes a clean area with the playing surfaces, water and next door taken out ---- */
function clean(rings,surf,opt){opt=opt||{};const b=box(rings),sz=(b[2]-b[0])*(b[3]-b[1]),s=sz>20000?1:.5,g=mkGrid(b,s);fill(g,rings,1,!opt.keep);if(opt.cut)fill(g,opt.cut,0,true);const gross=count(g)*s*s;
  for(const u of surf)if(touch(box([u.p]),b))fill(g,[u.p],0,false);specks(g,12);return {rings:outline(g,s*.9),m2:Math.round(count(g)*s*s),gross:Math.round(gross),turf:Math.round(gross-count(g)*s*s)}}
/* add a bit to an area, or trim a bit off */
function join(prev,line,surf,trim){const b=box(prev.concat([line])),sz=(b[2]-b[0])*(b[3]-b[1]),s=sz>20000?1:.5,g=mkGrid(b,s);fill(g,prev,1,false);fill(g,[line],trim?0:1,true);const gross=count(g)*s*s;for(const u of surf)if(touch(box([u.p]),b))fill(g,[u.p],0,false);specks(g,12);return {rings:outline(g,s*.9),m2:Math.round(count(g)*s*s),gross:Math.round(gross),turf:Math.round(gross-count(g)*s*s)}}
const touch=(a,b,m)=>a[0]<=b[2]+(m||0)&&a[2]>=b[0]-(m||0)&&a[1]<=b[3]+(m||0)&&a[3]>=b[1]-(m||0);
function near(pts,rad,surf){ // an outline round a set of points, for the trouble spots
  const b=box([pts]),g=mkGrid([b[0]-rad-2,b[1]-rad-2,b[2]+rad+2,b[3]+rad+2],1);for(let j=0;j<g.h;j++)for(let i=0;i<g.w;i++){const x=g.x0+i+.5,y=g.y0+j+.5;if(pts.some(p=>Math.hypot(p[0]-x,p[1]-y)<rad))g.d[j*g.w+i]=1}
  for(const u of surf)if(touch(box([u.p]),b,rad))fill(g,[u.p],0,false);specks(g,60);return {rings:outline(g,1.2),m2:count(g)}}
/* ---- the sun. Solar time, good to a degree ---- */
const LAT=-38.1207*Math.PI/180;
function sun(day,hr){const dec=-23.44*Math.PI/180*Math.cos(2*Math.PI*(day+10)/365),H=(hr-12)*Math.PI/12,sa=Math.sin(LAT)*Math.sin(dec)+Math.cos(LAT)*Math.cos(dec)*Math.cos(H),alt=Math.asin(sa),e=-Math.cos(dec)*Math.sin(H),n=Math.sin(dec)*Math.cos(LAT)-Math.cos(dec)*Math.cos(H)*Math.sin(LAT),l=Math.hypot(e,n)||1;return {alt,e:e/l,n:n/l}}
const JUN=172,MID=[10,10.5,11,11.5,12,12.5,13,13.5,14].map(h=>sun(JUN,h)),EARLY=[8,8.5,9,9.5].map(h=>({hr:h,...sun(JUN,h)}));
function ray(x,y,dx,dy,r){let m=1e9;if(inRing(x,y,r))return 0;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[j],b=r[i],ex=b[0]-a[0],ey=b[1]-a[1],D=dx*ey-dy*ex;if(Math.abs(D)<1e-9)continue;const t=((a[0]-x)*ey-(a[1]-y)*ex)/D,u=((a[0]-x)*dy-(a[1]-y)*dx)/D;if(t>0&&u>=0&&u<=1&&t<m)m=t}return m}
function shade(x,y,greens,suns,half){ // tallest tree that can stand here without its shadow reaching a green
  let h=1e9,who="";for(const g of greens){if(dRing(x,y,g.p)>150)continue;for(const s of suns){const dx=-s.e,dy=-s.n,T=Math.tan(s.alt);if(T<=.02)continue;for(const o of [-half,0,half]){const d=ray(x-dy*o,y+dx*o,dx,dy,g.p);if(d<1e8&&d*T<h){h=d*T;who=g.h}}}}return {h,who}}
/* ---- what the audit says ---- */
const lasts=t=>!/^(0|1-5) /.test(t.ul);   // the arborist gave it more than five years
const removal=t=>!t.gone&&((t.now!=="None"&&t.rec.includes("Removal to ground level"))||t.hl==="Dead"),sick=t=>!t.gone&&t.hl==="Poor";
function tally(T){const live=T.filter(t=>!t.gone),S={};live.forEach(t=>{const k=SAME[t.b]||t.b,o=S[k]=S[k]||{n:0,bad:0,name:(ALL[k]||{}).n||t.c};o.n++;if(removal(t)||sick(t))o.bad++});return {live:live.length,S,bad:live.filter(t=>removal(t)||sick(t)).length}}
/* ---- trouble spots: where trees to come out and sick trees bunch up ---- */
function spots(T,surf){const P=T.filter(t=>removal(t)||sick(t)).map(t=>({t,p:[t.X,t.Y],c:-1})),eps=16,out=[];let c=0;
  for(const a of P){if(a.c>=0)continue;const q=[a];a.c=c;for(let i=0;i<q.length;i++)for(const b of P)if(b.c<0&&Math.hypot(b.p[0]-q[i].p[0],b.p[1]-q[i].p[1])<eps){b.c=c;q.push(b)}c++;
    const split=l=>{const n=l.length,mx=l.reduce((s,a)=>s+a.p[0],0)/n,my=l.reduce((s,a)=>s+a.p[1],0)/n;let xx=0,xy=0,yy=0;l.forEach(a=>{const u=a.p[0]-mx,v=a.p[1]-my;xx+=u*u;xy+=u*v;yy+=v*v});const th=.5*Math.atan2(2*xy,xx-yy),d=a=>(a.p[0]-mx)*Math.cos(th)+(a.p[1]-my)*Math.sin(th),s=l.slice().sort((a,b)=>d(a)-d(b)),len=d(s[n-1])-d(s[0]);
      if(len<=85||n<8)return [l];let g=0,at=0;for(let i=3;i<n-3;i++){const w=d(s[i])-d(s[i-1]),mid=1-Math.abs(d(s[i])-(d(s[0])+len/2))/(len/2);const v=w*(.3+mid);if(v>g){g=v;at=i}}if(!at)at=n>>1;return split(s.slice(0,at)).concat(split(s.slice(at)))};
    split(q).forEach(l=>{if(l.length<4)return;const o=near(l.map(a=>a.p),9,surf);if(!o.rings.length||o.m2<150)return;const inn=T.filter(t=>!t.gone&&within(t,o.rings));const rm=inn.filter(removal),sk=inn.filter(t=>sick(t)&&!removal(t));if(rm.length+sk.length<4)return;
      out.push({rings:o.rings,m2:o.m2,n:inn.length,rm:rm.length,sick:sk.length,hi:rm.filter(t=>t.now==="High").length,ids:inn.map(t=>t.g),where:whereIs(inn),sp:top(rm.concat(sk))})})}
  // spots that share a name get told apart by where they sit along the hole or the fence
  const by={};out.forEach(o=>(by[o.where]=by[o.where]||[]).push(o));Object.values(by).forEach(l=>{if(l.length<2)return;const h=(l[0].where.match(/^Hole (\d+)/)||[])[1],g=h&&surf.find(u=>u.k==="green"&&u.h===h),mid=o=>{const b=box(o.rings);return [(b[0]+b[2])/2,(b[1]+b[3])/2]},gm=g&&mid({rings:[g.p]}),d=o=>{const m=mid(o);return gm?Math.hypot(m[0]-gm[0],m[1]-gm[1]):0},m=l.map(mid),ns=Math.max(...m.map(c=>c[1]))-Math.min(...m.map(c=>c[1])),ew=Math.max(...m.map(c=>c[0]))-Math.min(...m.map(c=>c[0]));
    const E=gm?["green end","nearer the green","middle","nearer the tee","tee end"]:ns>ew?["north end","nearer the north","middle","nearer the south","south end"]:["west end","nearer the west","middle","nearer the east","east end"],key=o=>gm?d(o):ns>ew?-mid(o)[1]:mid(o)[0];l.sort((a,b)=>key(a)-key(b));const n=l.length,w=n===2?[0,4]:n===3?[0,2,4]:n===4?[0,1,3,4]:null;l.forEach((o,i)=>{o.where+=", "+(w?E[w[i]]:"part "+(i+1))})});
  return out.map(o=>({...o,score:o.rm*1+o.sick*.5+o.hi*1.5+4*(o.rm+o.sick)/o.n})).sort((a,b)=>b.score-a.score)}
const top=l=>{const n={};l.forEach(t=>{n[t.c]=(n[t.c]||0)+1});return Object.entries(n).sort((a,b)=>b[1]-a[1])},SIDE={"LHS Rough":"left rough","RHS Rough":"right rough","LHS Green":"left of the green","RHS Green":"right of the green","LHS Tee Box":"left of the tee","RHS Tee Box":"right of the tee","Behind Green":"behind the green","Behind Tee Box":"behind the tee"};
function whereIs(l){if(!l.length)return "";const a={},p={};l.forEach(t=>{a[t.a]=(a[t.a]||0)+1});const A=Object.entries(a).sort((x,y)=>y[1]-x[1])[0][0];l.forEach(t=>{if(t.a===A&&SIDE[t.p])p[t.p]=(p[t.p]||0)+1});const P=Object.entries(p).sort((x,y)=>y[1]-x[1])[0];return A+(P&&P[1]>=l.length*.4?", "+SIDE[P[0]]:"")}
/* ---- a plan, worked out ---- */
function rnd(seed){let a=2166136261;for(const c of String(seed))a=Math.imul(a^c.charCodeAt(0),16777619);return ()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296}}
/* everything about the ground inside an area that doesn't depend on what gets planted */
function ground(rings,T,surf,heads,seed){const b=box(rings),sz=(b[2]-b[0])*(b[3]-b[1]),s=sz>20000?1:.5,g=mkGrid(b,s);fill(g,rings,1,false);const R=rnd(seed||"x"),cells=[];for(let i=0;i<g.d.length;i++)if(g.d[i])cells.push(i);
  const m2=cells.length*s*s,nr=T.filter(t=>!t.gone&&t.X>b[0]-20&&t.X<b[2]+20&&t.Y>b[1]-20&&t.Y<b[3]+20),inn=nr.filter(t=>within(t,rings)),S=surf.filter(u=>touch(box([u.p]),b,160)),G=S.filter(u=>u.k==="green"),H=heads.filter(h=>h[1]>b[0]-25&&h[1]<b[2]+25&&h[2]>b[1]-25&&h[2]<b[3]+25);
  const N=Math.min(cells.length,Math.max(500,Math.min(1600,Math.round(m2/2)))),pts=[];for(let i=0;i<N;i++){const j=i+Math.floor(R()*(cells.length-i)),c=cells[j];cells[j]=cells[i];cells[i]=c;const x=g.x0+(c%g.w+.5)*s,y=g.y0+(Math.floor(c/g.w)+.5)*s,p={x,y,green:1e9,tee:1e9,turf:1e9,head:1e9,off:1e9};
    for(const u of S){if(u.k==="water")continue;const d=dRing(x,y,u.p);if(u.k==="off")p.off=d;else if(u.k==="green"){if(d<p.green){p.green=d;p.gh=u.h}}else if(u.k==="tee")p.tee=Math.min(p.tee,d);else p.turf=Math.min(p.turf,d)}for(const h of H){const d=Math.hypot(h[1]-x,h[2]-y);if(d<p.head)p.head=d}
    const q=shade(x,y,G,MID,2);p.max=q.h;p.who=q.who;pts.push(p)}
  const wd=Math.min(1e9,...surf.filter(u=>u.k==="water").map(u=>{let m=1e9;for(const p of pts.slice(0,200))m=Math.min(m,dRing(p.x,p.y,u.p));return m}));
  return {m2:Math.round(m2),inn,nr,pts,heads:H.filter(h=>inside(h[1],h[2],rings)).map(h=>h[0]),H,G,S,water:wd,fence:pts.length?pts.filter(p=>p.off<12).length/pts.length:0,play:Math.min(1e9,...pts.map(p=>Math.min(p.green,p.tee))),rings,seed}}
const keepOff=(s,p)=>p.green>=Math.max(6,s.w/2+3)&&p.tee>=s.w/2+1&&p.turf>=Math.max(1.5,s.w*.35)&&p.head>=(s.l==="big"?3:1.5)&&p.off>=s.w/2;
/* where each tree goes. Biggest first, each one in the roomiest spot left, clear of turf, heads, the trees that are staying and winter sun on the greens */
function lay(G,o){const R=rnd(G.seed+"|"+o.look),rm=new Set(o.rm||[]),stay=G.nr.filter(t=>!rm.has(t.g)),spots=[],miss={},pr=LOOK[o.look],tight=o.tight||1,gap={wood:.95,clump:.62,screen:.62,under:1}[o.look]/Math.sqrt(tight);
  const L=(o.mix||[]).filter(m=>ALL[m.k]&&(ALL[m.k].l==="big"||ALL[m.k].l==="small")&&m.n>0).sort((a,b)=>ALL[b.k].w-ALL[a.k].w||(a.k<b.k?-1:1)),q=[];let left=L.map(m=>m.n);while(left.some(n=>n>0))for(let lay2 of ["big","small"])L.forEach((m,i)=>{if(ALL[m.k].l===lay2&&left[i]>0&&(lay2==="big"||!L.some((z,j)=>ALL[z.k].l==="big"&&left[j]>0))){left[i]--;q.push(m.k)}});
  for(const k of q){const s=ALL[k];let best=null,bs=-1,why={};for(let t=0,n=Math.min(G.pts.length,q.length>40?170:260),st=Math.floor(R()*G.pts.length);t<n;t++){const p=G.pts[(st+t*7)%G.pts.length];if(!keepOff(s,p)){why.turf=(why.turf||0)+1;continue}if(o.sun!==0&&s.h>p.max){why.sun=(why.sun||0)+1;why.who=p.who;continue}
      let room=1e9;for(const t2 of stay){const d=Math.hypot(t2.X-p.x,t2.Y-p.y),need=t2.reg?Math.max(t2.w*.12,t2.r+s.w*.35):Math.max(2.5,t2.r*.9+s.w*.3*gap);const z=d/need;if(z<room)room=z}for(const q2 of spots){const need=(s.w+ALL[q2.k].w)/2*gap,z=Math.hypot(q2.x-p.x,q2.y-p.y)/need;if(z<room)room=z}
      if(room<1){why.room=(why.room||0)+1;continue}const v=Math.min(room,2.2)+R()*.5;if(v>bs){bs=v;best=p}}
    if(best)spots.push({k,x:best.x,y:best.y});else{const e=miss[k]=miss[k]||{n:0,room:0,sun:0,turf:0};e.n++;["room","sun","turf"].forEach(z=>{e[z]+=why[z]||0});if(why.who)e.who=why.who}}
  return {spots,miss}}
/* early sun: which greens lose light before 10 on a June morning because of this planting */
function early(G,spots){const o={};for(const s of spots)for(const g of G.G)for(const e of EARLY){const h=ALL[s.k].h,T=Math.tan(e.alt);if(T<=.02)continue;const d=ray(s.x,s.y,-e.e,-e.n,g.p);if(d*T<h)(o[g.h]=o[g.h]||new Set()).add(e.hr)}return Object.entries(o).map(([h,t])=>({h,to:Math.max(...t)+.5})).sort((a,b)=>b.to-a.to)}
function midday(G,spots){const o={};for(const s of spots)for(const g of G.G)for(const e of MID)if(ray(s.x,s.y,-e.e,-e.n,g.p)*Math.tan(e.alt)<ALL[s.k].h)o[g.h]=(o[g.h]||0)+1;return Object.keys(o)}
/* ---- what can water it. heads: [name, x, y, throw m, arc, left edge bearing or -1], qcv: [name, x, y, check]. Bearings from north, clockwise; an arc runs clockwise from its left edge.
   reach = already throwing in there, open = part circles that could be opened up to, ask = in range but nobody has recorded which way they face. Full circle heads can't be opened any further */
const brg=(a,b,x,y)=>(Math.atan2(x-a,y-b)*180/Math.PI+360)%360,faces=(h,x,y)=>h[4]>=340?1:h[5]<0?-1:(brg(h[1],h[2],x,y)-h[5]+360)%360<=h[4]?1:0;
function water(G,heads,qcv){const P=G.pts.length>700?G.pts.filter((_,i)=>i<700):G.pts,N=P.length||1,R=G.rings,b=box(R),hit=new Uint8Array(N),hit2=new Uint8Array(N),reach=[],open=[],ask=[];
  for(const h of heads){const t=h[3];if(h[1]<b[0]-t||h[1]>b[2]+t||h[2]<b[1]-t||h[2]>b[3]+t)continue;const q=[];P.forEach((p,i)=>{if(Math.hypot(p.x-h[1],p.y-h[2])<=t)q.push(i)});if(q.length/N*G.m2<12)continue;
    const f=q.map(i=>faces(h,P[i].x,P[i].y)),y=q.filter((_,j)=>f[j]===1),n=q.filter((_,j)=>f[j]===0);if(f[0]===-1){ask.push({n:h[0],x:h[1],y:h[2],t,h,part:q.length/N});continue}
    y.forEach(i=>{hit[i]=hit2[i]=1});if(y.length/N*G.m2>=12)reach.push({n:h[0],x:h[1],y:h[2],t,h,part:y.length/N});
    if(n.length/N*G.m2>=20){let L=0,Rt=0;const m=h[5]+h[4]/2;n.forEach(i=>{const d=((brg(h[1],h[2],P[i].x,P[i].y)-m+540)%360)-180;d<0?L=Math.max(L,-d-h[4]/2):Rt=Math.max(Rt,d-h[4]/2)});
      const a=Math.ceil((h[4]+L+Rt)/10)*10,full=a>330;open.push({n:h[0],x:h[1],y:h[2],t,h,part:n.length/N,from:h[4],to:full?360:a,L,R:Rt,add:n})}}
  open.sort((a,c)=>c.part-a.part);const gain=[];for(const o of open){const k=o.add.filter(i=>!hit2[i]).length/N;o.gain=k;o.add.forEach(i=>{hit2[i]=1});if(k*G.m2>=15)gain.push(o)}
  const q=qcv.map(c=>{let e=1e9,f=0;for(const r of R)e=Math.min(e,dRing(c[1],c[2],r));if(inside(c[1],c[2],R))e=0;P.forEach(p=>{f=Math.max(f,Math.hypot(p.x-c[1],p.y-c[2]))});return {n:c[0],x:c[1],y:c[2],chk:c[3],d:Math.round(e),far:Math.round(f)}}).filter(c=>c.d<=80).sort((a,c)=>a.d-c.d||a.far-c.far),nr50=q.filter(c=>c.d<=50);
  const dry=P.filter((_,i)=>!hit[i]),lat=heads.map(h=>{let m=1e9;(dry.length?dry:P).forEach(p=>{m=Math.min(m,Math.hypot(p.x-h[1],p.y-h[2]))});return {n:h[0],x:h[1],y:h[2],d:Math.round(m)}}).sort((a,c)=>a.d-c.d)[0]||null,s=a=>{let n=0;for(const v of a)n+=v;return n/N};
  return {now:s(hit),can:s(hit2),may:P.filter((p,i)=>hit[i]||ask.some(h=>h.n.includes(" by ")&&Math.hypot(p.x-h.x,p.y-h.y)<=h.t)).length/N,near:nr50.length,hose:P.filter(p=>nr50.some(c=>Math.hypot(p.x-c.x,p.y-c.y)<=50)).length/N,reach:reach.sort((a,c)=>c.part-a.part),open:gain,ask:ask.sort((a,c)=>c.part-a.part),qcv:q.slice(0,3),lat:lat&&lat.d<=40?lat:null}}
/* how well each species suits this spot, and why */
function rank(G,o,C){const inn=G.inn,wet=o.wet||"ok",close=G.play<15;
  return TREES.map(s=>{const c=C.S[s.k]||{n:0,bad:0},A=C.A||C,share=(A.S[s.k]||{n:0}).n/A.live,rate=(c.bad+1.3)/(c.n+10),here=inn.filter(t=>(SAME[t.b]||"")===s.k),hb=here.filter(t=>removal(t)||sick(t)).length,fit=G.pts.filter(p=>keepOff(s,p)&&(o.sun===0||s.h<=p.max)).length/G.pts.length,why=[];let v=s.evc===2?1.25:s.evc===1?1:.55;
    v*=1.15-rate;v*=share>.15?.72:share>.08?.88:share<.02?1.2:1;v*=Math.pow(Math.max(fit,.0001),.5);
    if(here.length>=3&&hb/here.length>.4){v*=.45;why.push(hb+" of the "+here.length+" in here are sick or coming out")}
    if(wet==="wet"){v*=s.wet===2?1.8:s.wet?1.25:s.dry?.15:.6}else{if(s.wet===2)v*=.2;if(wet==="dry"&&s.dry)v*=1.2;if(wet==="dry"&&s.wet)v*=.75}
    if(s.drop&&(close||G.fence>.5))v*=.45;if(o.look==="screen"){if(s.l==="small"&&!s.fast)v*=1.15;if(s.k==="snowgum"||s.k==="redgum")v*=.7}if(s.fast)v*=.8;
    if(fit<.02)v=0;
    if(s.evc===2)why.unshift("Main tree of our vegetation type");else if(s.evc)why.unshift("Belongs here");
    if(c.n>=10)why.push(rate<.08?"doing well on the course, "+c.bad+" of "+c.n+" sick or marked to go":Math.round(100*c.bad/c.n)+"% of our "+c.n+" are sick or marked to go");else why.push(c.n?"only "+c.n+" on the course":"none on the course yet");
    return {k:s.k,s,v,n:c.n,fit,why}}).sort((a,b)=>b.v-a.v)}
const split=(n,w)=>{if(n<=0)return w.map(()=>0);const r=w.map(x=>Math.floor(n*x));let l=n-r.reduce((a,b)=>a+b,0);for(let i=0;l>0;i=(i+1)%w.length){r[i]++;l--}return r};
function suggest(G,o,C){const P=LOOK[o.look],t=o.tight||1,ha=G.m2/10000,rm=new Set(o.rm||[]),stay=G.inn.filter(x=>!rm.has(x.g)),last=stay.filter(lasts),sb=last.filter(x=>x.r>=2.5||/^(Eucalyptus|Corymbia|Angophora)/.test(x.b)).length,ss=last.length-sb;
  const want={big:Math.max(0,Math.round(P.big*ha*t)-sb),small:Math.max(0,Math.round(P.small*ha*t)-ss),mid:Math.round(P.mid*ha*t),low:Math.round(P.low*ha*t)},rk=rank(G,o,C),mix=[];
  if(!want.big&&P.big&&!sb&&G.m2>120)want.big=1;
  const pick=(l,n)=>{const c=rk.filter(r=>r.s.l===l&&r.v>.12),slow=c.filter(r=>!r.s.fast),fast=c.filter(r=>r.s.fast);if(!n||!c.length)return;let a=slow.slice(0,n<3?1:n<7?2:3);if(l==="small"&&fast.length&&n>=6){a=a.slice(0,3);const f=Math.max(1,Math.round(n*.15));mix.push({k:fast[0].k,n:f});n-=f}if(!a.length)a=c.slice(0,1);split(n,a.length===1?[1]:a.length===2?[.6,.4]:[.45,.33,.22]).forEach((m,i)=>{if(m)mix.push({k:a[i].k,n:m})})};
  pick("big",want.big);pick("small",want.small);
  // leave out what won't fit, so the first answer is one you could plant
  const tr=lay(G,{...o,mix});Object.entries(tr.miss).forEach(([k,e])=>{const m=mix.find(x=>x.k===k);m.n-=e.n});
  const wet=o.wet==="wet",sh=(l,n)=>{let c=SHRUBS.filter(s=>s.l===l&&!(s.prick&&G.play<20)&&(wet?s.wet:s.wet!==2)).sort((a,b)=>b.evc-a.evc);c=c.slice(0,n<6?1:n<20?2:4);if(!n||!c.length)return;split(n,c.map(()=>1/c.length)).forEach((m,i)=>{if(m)mix.push({k:c[i].k,n:m})})};
  sh("mid",want.mid);sh("low",want.low);if(o.grass)sh("grass",Math.round(o.grass*G.m2*.8));
  return {mix:mix.filter(m=>m.n>0),want,stay:{all:stay.length,big:sb,small:ss,short:stay.length-last.length},cut:tr.miss,rank:rk}}
/* ---- when. Plant between the autumn break and early winter; nurseries want about six months ---- */
const DAY=864e5,iso=d=>d.toISOString().slice(0,10);
function seasons(now){const y=+now.slice(0,4),o=[];for(let i=0;i<4;i++){const e=Date.UTC(y+i,6,31);if(e-Date.parse(now)<20*DAY)continue;o.push(y+i)}return o.slice(0,3)}
function when(now,yr,o){o=o||{};const t=Date.parse(now),early=Date.UTC(yr,4,15),last=Date.UTC(yr,6,31),lead=t+182*DAY;let p=Math.max(early,Math.min(lead,last));const P=new Date(p),back=(m,d)=>{const x=new Date(p);x.setUTCMonth(x.getUTCMonth()-m);x.setUTCDate(x.getUTCDate()-(d||0));return x},S=[];
  S.push([back(6),"Order the plants","Nurseries need up to six months to grow them. Ask for seed from around Cranbourne."]);
  if(o.rm)S.push([back(4,15),"Trees out","Council or state permits first where a tree needs one. Get it done while the ground is dry."]);
  S.push([back(3),"Kill the grass and weeds","First spray. Rip or dig where the trees go, by hand near any tree that's staying."]);S.push([back(1),"Second spray","Whatever came back. Mark the spots and check for pipes and wires."]);
  S.push([P,"Plant","After good rain, with the soil wet. Water in, guard, and a ring of mulch kept off the stem so mowers and snippers stay away."]);
  S.push([new Date(Date.UTC(yr,11,1)),"First summer","Deep soak through dry spells, December to March. Keep the mulch ring clear of weeds."]);S.push([new Date(Date.UTC(yr+1,3,20)),"Fill the gaps","Count what made it and replace the losses that autumn."]);
  return {plant:iso(P),tight:lead>last,late:lead>early+30*DAY,steps:S.map(([d,a,b])=>({on:iso(d),a,b,now:+d<t})).sort((a,b)=>a.on<b.on?-1:1)}}
const SPARE=1.2,order=mix=>mix.map(m=>({...m,o:Math.ceil(m.n*SPARE)}));
/* the course once the trees come out and the plan goes in */
function after(C,plans,T){const S={};Object.entries(C.S).forEach(([k,o])=>{S[k]={n:o.n,name:o.name}});let live=C.live;const by=Object.fromEntries(T.map(t=>[t.g,t])),done=new Set();plans.forEach(p=>{(p.rm||[]).forEach(g=>{const t=by[g];if(!t||t.gone||done.has(g))return;done.add(g);const k=SAME[t.b]||t.b;S[k].n--;live--});(p.mix||[]).forEach(m=>{const s=ALL[m.k];if(!s||(s.l!=="big"&&s.l!=="small"))return;S[m.k]=S[m.k]||{n:0,name:s.n};S[m.k].n+=m.n;live+=m.n})});return {live,S}}
return {TREES,SHRUBS,NO,weed,ALL,SAME,LOOK,inside,inRing,box,dRing,areaOf,thin,clean,join,near,spots,tally,removal,sick,lasts,whereIs,top,LAND,off,within,ground,lay,early,midday,rank,suggest,seasons,when,order,after,sun,shade,keepOff,SPARE,AT4,water,brg};
})();
if(typeof module!=="undefined")module.exports=ENG;
