"""What can water a planting. python3 vegetation/_build/water.py <public_dash or repo folder> "<Turf Data>/Course Mapping"  ->  <folder>/vegetation/water.json
Run it again after the sprinkler arc layer is refreshed, a head's arc is changed or a quick coupler is found or moved. Hardware only: nothing about trees or plans goes in here.
heads: name -> [throw m, arc] or [throw m, arc, left edge bearing]; left edge -1 = part circle, but nobody has recorded which way it faces. Where each head is comes from moisture/geo2.json when the page opens, so a moved head stays right.
extra: the Toro heads at the 4th green and 5th tee and the 752s on the 4th tee, off the marked-up plans (about 2 m). Their arcs aren't recorded. Throw is taken as the spacing they were drawn at.
qcv: quick couplers. 1 at the end = check it's still there (the 2000 plan, in a part of the course rebuilt since)."""
import sys,os,csv,json,math,re,glob,statistics as st
O,C=sys.argv[1:3]; rd=lambda p:list(csv.DictReader(open(os.path.join(C,p),encoding='utf-8-sig')))
geo=json.load(open(os.path.join(O,'moisture','geo2.json'))); F=geo['frame']; xy=lambda la,lo:((lo-F['lon0'])*F['kx'],(la-F['lat0'])*F['ky'])
arcs=rd('Sprinkler arcs (CirrusPro)/Sprinkler_arcs_all_heads.csv'); log=rd('Sprinkler arcs (CirrusPro)/arc_changes_log.csv')
num=lambda v:float(v) if re.fullmatch(r'-?\d+(\.\d+)?',str(v or '').strip()) else None
by={}
for r in arcs:
    t=num(r['throw_m'])
    if t and r['model']: by.setdefault(r['model'],[]).append(t)
mid={k:st.median(v) for k,v in by.items()}; on={s[0] for s in geo['sprinklers']}; H={}
for r in arcs:
    if r['head'] not in on or not r['model']: continue   # no position, or nothing set for it: can't say where it throws
    t=num(r['throw_m']) or mid.get(r['model']); a=num(r['arc_in_cirrus'])
    if t and a: H[r['head']]=[round(t,1),int(a)] if a>=340 else [round(t,1),int(a),-1]
for r in sorted(log,key=lambda r:r['date']):
    h=r['head'].strip(); a=num(r['new_arc']); l=num(r['left_edge_bearing'])
    if h in H and a: H[h]=[H[h][0],int(a)] if a>=340 else [H[h][0],int(a),round(l) if l is not None else -1]
plans={s['id']:s for s in json.load(open(os.path.join(O,'survey','plans.json')))['sets']}; ext=[]; Q=[]
spot=[('the '+o['h']+' tee',o['p']) for o in geo['course']+geo.get('labels',[]) if o['l']=='Tee']+[('the '+h+' green',p) for h,p in geo['greens'].items()]
th=lambda s:re.sub(r'the (\d+) ',lambda m:'the '+m[1]+({1:'st',2:'nd',3:'rd'}.get(int(m[1])%10,'th') if int(m[1]) not in (11,12,13) else 'th')+' ',s)
def near(la,lo):
    x,y=xy(la,lo); return th(min(spot,key=lambda s:min(math.hypot(p[0]-x,p[1]-y) for p in s[1]))[0])
for sid,kinds in (('d4',(('Infinity 55',18,'Toro 55'),('Infinity 35',13,'Toro 35'),('inner loop',13,'Toro 35'))),('t4',(('752',12,'752'),))):
    for p in plans[sid]['pts']:
        if p['k']=='Quick coupler': Q.append([near(*p['ll']),*[round(v,6) for v in p['ll']],0]); continue
        for key,t,lab in kinds:
            if key in p['k']: ext.append([lab+' by '+near(*p['ll']),*[round(v,6) for v in p['ll']],t]); break
at=dict((s[0],s[1:]) for s in geo['sprinklers']); E=[xy(e[1],e[2]) for e in ext]
gone=sorted(h for h in at if re.match(r'(4[GPAT]|5T)\d',h) and min(math.hypot(at[h][0]-x,at[h][1]-y) for x,y in E)<30)   # the old heads these replaced
for h in gone: H.pop(h,None)
new=[(q[1],q[2]) for q in Q]
for r in rd('Irrigation layer (CirrusPro)/v3 (TurfRad GPS)/Irrigation_QCVs_2000_list.csv'):
    la,lo=float(r['Latitude']),float(r['Longitude'])
    if r['ID'] in ('QCV-04','QCV-06','QCV-07','QCV-09') or str(r.get('Found in field (Y/N)') or '').strip().upper().startswith('N'): continue   # replaced by the plans above
    fix=re.findall(r'-?\d+\.\d+',r.get('GPS-corrected lat,lon') or ''); la,lo=(float(fix[0]),float(fix[1])) if len(fix)==2 else (la,lo)
    w=r['Location'].split(' / ')[0]; w=re.sub(r'\s*\(.*?\)','',w); Q.append([w if re.match('north|practice|range|Himal',w) else 'the '+w,round(la,6),round(lo,6),int('rebuilt' in r['Status'])])
for r in rd('Rover survey/Surveyed hardware (rover).csv'):
    if r['Type']=='Quick coupler': Q.append([re.sub(r'^QCV ','',r['Item']).replace('SW of','south-west of the').replace('NW of','north-west of the'),round(float(r['Latitude']),6),round(float(r['Longitude']),6),0])
d=lambda a,b:math.hypot((a[1]-b[1])*F['ky'],(a[2]-b[2])*F['kx']); Q=[q for i,q in enumerate(Q) if not any(j!=i and d(q,o)<8 and (q[3],i)>(o[3],j) for j,o in enumerate(Q))]   # the same one twice
import datetime as dt
out=dict(v=1,updated=dt.date.today().isoformat(),heads=H,gone=gone,extra=ext,qcv=Q)
open(os.path.join(O,'vegetation','water.json'),'w',encoding='utf-8',newline='\n').write(json.dumps(out,separators=(',',':')).replace('],"','],\n"').replace('"extra":[','\n"extra":[').replace('"qcv":[','\n"qcv":['))
a=[h[1] if len(h)<3 else h for h in H.values()]; print('water.json:',len(H),'heads with a throw,',sum(len(h)==2 for h in H.values()),'full circle,',sum(len(h)==3 and h[2]>=0 for h in H.values()),'part circle with a direction,',sum(len(h)==3 and h[2]<0 for h in H.values()),'part circle without;',len(ext),'off the plans; old heads left out:',' '.join(gone),';',len(Q),'quick couplers')
