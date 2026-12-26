/* The course record as one A4 picture, drawn on the phone. Species, sightings and tree counts only: no names, no spots, nothing personal. */
window.RFshot=async o=>{
 const N=Math.max(2,Math.min(8,o.groups.filter(q=>q[2]).length)),up=(8-N)*45,W=1240,H=1754-up,c=document.createElement("canvas");c.width=W;c.height=H;const x=c.getContext("2d"),F='-apple-system,BlinkMacSystemFont,"SF Pro Text",Inter,"Segoe UI",Roboto,sans-serif';
 const load=u=>new Promise(y=>{const i=new Image();i.onload=()=>y(i);i.onerror=()=>y(null);i.src=u});
 const t=(s,X,Y,z,w,col,al)=>{x.font=(w||500)+" "+z+"px "+F;x.fillStyle=col||"#1d1d1f";x.textAlign=al||"left";x.fillText(s,X,Y)};
 const box=(X,Y,w,h,r,f)=>{x.beginPath();x.roundRect(X,Y,w,h,r);x.fillStyle=f;x.fill()};
 const wrap=(s,X,Y,w,z,lh,wt,col)=>{x.font=(wt||500)+" "+z+"px "+F;let l="";for(const q of s.split(" ")){if(l&&x.measureText(l+" "+q).width>w){t(l,X,Y,z,wt,col);Y+=lh;l=q}else l=l?l+" "+q:q}t(l,X,Y,z,wt,col);return Y+lh};
 const [bg,...art]=await Promise.all([load("course.webp"),...o.art.map(k=>load("art/"+k+".webp"))]);
 x.fillStyle="#f2f2f6";x.fillRect(0,0,W,H);
 /* the course, with the title on it */
 x.save();x.beginPath();x.rect(0,0,W,520);x.clip();x.fillStyle="#3c4a35";x.fillRect(0,0,W,520);if(bg){const s=1.05,w=W*s,h=w*bg.height/bg.width;x.drawImage(bg,-30,-150,w,h)}const g=x.createLinearGradient(0,0,0,520);g.addColorStop(0,"rgba(12,22,15,.72)");g.addColorStop(.6,"rgba(12,22,15,.2)");g.addColorStop(1,"rgba(12,22,15,.45)");x.fillStyle=g;x.fillRect(0,0,W,520);x.restore();
 t("Ranfurlie field book",70,128,76,800,"#fff");t("The course record as it stood on "+o.date,72,180,30,600,"#fff");
 x.save();x.shadowColor="rgba(0,0,0,.45)";x.shadowBlur=22;x.shadowOffsetY=10;art.filter(Boolean).forEach((i,q,a)=>{const s=290,k=Math.min(s/i.width,s/i.height),w=i.width*k,h=i.height*k,cx=W/(a.length*2)*(q*2+1);x.save();x.translate(cx,392);x.rotate([-.07,.05,-.04,.08][q%4]);x.drawImage(i,-w/2,-h/2,w,h);x.restore()});x.restore();
 /* the two totals */
 const L=70,cw=530;box(L,570,cw,190,28,"#fff");box(L+cw+40,570,cw,190,28,"#fff");
 t(o.species.toLocaleString("en-AU"),L+34,674,92,800);t(o.species===1?"species recorded":"species recorded",L+36,724,28,500,"#5d5d64");
 t(o.sightings.toLocaleString("en-AU"),L+cw+74,674,92,800);t(o.sightings===1?"sighting logged":"sightings logged",L+cw+76,724,28,500,"#5d5d64");
 /* by group */
 const G=o.groups.filter(q=>q[2]).sort((a,b)=>b[2]-a[2]).slice(0,8),mx=Math.max(1,...G.map(q=>q[2]));
 box(L,800,W-140,470-up,28,"#fff");t("Sightings by group",L+34,858,34,700);
 if(!G.length)t("Nothing logged yet.",L+34,920,26,500,"#5d5d64");
 G.forEach((q,i)=>{const Y=892+i*45;t(q[0],L+34,Y+24,25,500);const X=L+470,w=Math.max(8,(W-140-470-110)*q[2]/mx);x.beginPath();x.roundRect(X,Y+4,w,24,[0,6,6,0]);x.fillStyle=q[1];x.fill();t(String(q[2]),X+w+14,Y+25,25,700)});
 x.translate(0,-up);
 /* month by month, once there are two to compare; the red gums beside it */
 const two=o.months.length>1,rw=two?cw:W-140,rx=two?L+cw+40:L;
 if(two){box(L,1310,cw,300,28,"#fff");t("Sightings by month",L+34,1366,32,700);const m=Math.max(1,...o.months.map(q=>q[1])),s=(cw-68)/o.months.length;o.months.forEach((q,i)=>{const h=130*q[1]/m,X=L+34+i*s,b=Math.min(34,s*.66);if(q[1]){x.beginPath();x.roundRect(X+(s-b)/2,1558-h,b,h,[6,6,0,0]);x.fillStyle="#056c5b";x.fill();t(String(q[1]),X+s/2,1548-h,20,700,"#1d1d1f","center")}t(o.months.length>8?q[0][0]:q[0],X+s/2,1588,20,500,"#5d5d64","center")});x.fillStyle="rgba(60,60,67,.25)";x.fillRect(L+34,1558,cw-68,1.5)}
 box(rx,1310,rw,300,28,"#2b5a41");t("The red gums",rx+34,1366,32,700,"#fff");wrap("Eight of our river red gums are on the City of Casey’s Significant Tree Register. At the 2024 count there were 1,713 trees on the course, and 322 were river red gums.",rx+34,1414,rw-68,26,37,500,"#fff");
 t("Based on what members and staff have logged. It shows sightings, not how many animals live here.",L,1664,23,500,"#5d5d64");
 t("andranf.github.io/ranfurlie-today/book",L,1700,23,600,"#056c5b");t("Course photo: MetroMap",W-L,1700,20,500,"#5d5d64","right");
 return c};
