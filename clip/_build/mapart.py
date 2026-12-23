"""Aerial for the clip page: one course picture plus a close-up of each green, cut from the moisture map's own tiles."""
import json, math, os, sys
import numpy as np, cv2
M=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','moisture','')  ; OUT=sys.argv[1]   # usage: python3 mapart.py art
G=json.load(open(M+'geo2.json')); F=G['frame']
def wpx(x,y,z):
    lon=F['lon0']+x/F['kx']; lat=F['lat0']+y/F['ky']; n=256*2**z; s=math.sin(math.radians(lat))
    return ((lon+180)/360*n, (.5-math.log((1+s)/(1-s))/(4*math.pi))*n)
def crop(z,cx,cy,wm,hm):
    X,Y=wpx(cx,cy,z); s=wpx(cx+100,cy,z)[0]-X; s/=100
    w,h=round(wm*s),round(hm*s); x0,y0=round(X-w/2),round(Y-h/2); im=np.zeros((h,w,3),np.uint8); miss=0
    for tx in range(x0//256,(x0+w-1)//256+1):
        for ty in range(y0//256,(y0+h-1)//256+1):
            t=cv2.imread(f'{M}tiles/{z}/{tx}/{ty}.jpg')
            if t is None: miss+=1; continue
            a,b=tx*256-x0,ty*256-y0; xa,ya=max(a,0),max(b,0); xb,yb=min(a+256,w),min(b+256,h)
            im[ya:yb,xa:xb]=t[ya-b:yb-b,xa-a:xb-a]
    return im,miss,s,(x0,y0)
greens=dict(G['greens'])
if __name__=='__main__':
    # --- finished art ---
    greens['Practice']=G['extra']['Members PPG']['p']
    os.makedirs(OUT+'/greens',exist_ok=True)
    W,UP,DN,CX,CY=1900,750,620,484,345
    im,miss,s,(x0,y0)=crop(17,CX,CY+(UP-DN)/2,W,UP+DN)
    pts=[p for v in G['course'] for p in v['p']]+[p for v in G['other'] for p in v['p']]+[p for v in greens.values() for p in v]
    P=np.array([[wpx(a,b,17)[0]-x0,wpx(a,b,17)[1]-y0] for a,b in pts],np.float32)
    m=np.zeros(im.shape[:2],np.uint8); cv2.fillConvexPoly(m,cv2.convexHull(P).astype(np.int32),255); m=cv2.dilate(m,np.ones((45,45),np.uint8)); m=cv2.GaussianBlur(m,(0,0),22)
    # the houses go quiet so the course reads first
    out=im   # no blur (Andy, 24 Dec 2026: it showed as a smear across the top of every dashboard). The live course.webp and course_wide.webp are made by automation/course_photo.py
    grey=cv2.cvtColor(cv2.cvtColor(out,cv2.COLOR_BGR2GRAY),cv2.COLOR_GRAY2BGR); out=cv2.addWeighted(out,.62,grey,.22,0)
    a=(m.astype(np.float32)/255)[...,None]; base=(im*a+out*(1-a)).astype(np.uint8)
    cv2.imwrite(OUT+'/course.webp',base,[cv2.IMWRITE_WEBP_QUALITY,58]); print('course',base.shape,miss,os.path.getsize(OUT+'/course.webp')//1024,'KB')
    geo={}; tot=0
    for k,v in greens.items():
        xs=[p[0] for p in v]; ys=[p[1] for p in v]; cx,cy=(min(xs)+max(xs))/2,(min(ys)+max(ys))/2
        g,ms,_,_=crop(19,cx,cy,150,130); f=f'{OUT}/greens/{k.lower()}.webp'; cv2.imwrite(f,g,[cv2.IMWRITE_WEBP_QUALITY,55]); tot+=os.path.getsize(f); assert ms==0,k
        ap=cv2.approxPolyDP(np.array([[p[0]-cx,p[1]-cy] for p in v],np.float32),.35,True)[:,0]
        geo[k]=[round(cx),round(cy),' '.join(f'{75+a:.1f},{65-b:.1f}' for a,b in ap)]
    print('greens',tot//1024,'KB'); json.dump(geo,open(OUT+'/geo.json','w'),separators=(',',':')); print('geo',os.path.getsize(OUT+'/geo.json'))
