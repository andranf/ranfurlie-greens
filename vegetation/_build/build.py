"""Vegetation page. python3 vegetation/_build/build.py <public_dash or repo folder>  ->  <folder>/vegetation/ and the forwarding page at <folder>/fieldbook/trees/
page.html + veg.css + engine.js (the working-out) + veg.js (trees, log, records) + planner.js (planting plans) + care.js (when to water, shared with FieldBook.gs) + share.js (watering, counts, nursery orders, PDF). lib/jspdf.js makes the PDF and only loads when one is made. Code only: tree records and plans stay in the Google Sheet behind the passcode.
The saving side is FieldBook.gs in fieldbook/_build/. The boundary in engine.js is the state's land parcel (Vicmap Property, CC BY 4.0)."""
import sys,os,re,json,shutil
H=os.path.dirname(os.path.abspath(__file__)); rd=lambda f:open(os.path.join(H,f),encoding='utf-8').read(); O=sys.argv[1]
F=next(d for d in (os.path.join(H,'..','..','fieldbook','_build'),'/home/claude/fb/src') if os.path.exists(os.path.join(d,'api.txt')))   # the saving address is kept once, with the field book
read=lambda f:open(os.path.join(F,f),encoding='utf-8').read().strip(); api=os.environ.get('FB_API') or read('api.txt'); inbox=read('inbox.txt')
gs=read('FieldBook.gs'); assert rd('care.js').strip() in gs,'the watering rules in care.js and FieldBook.gs differ: change both'
assert api and api!=inbox,'the staff address is missing or wrong'
cache=re.search(r'const C="([^"]+)"',rd('sw.js')).group(1); js=rd('engine.js').replace('if(typeof module!=="undefined")module.exports=ENG;\n','')+rd('veg.js').replace('/*CARE*/',rd('care.js')).replace('/*PLANNER*/',rd('planner.js')).replace('/*SHARE*/',rd('share.js')).replace('/*API*/',api).replace('/*CACHE*/',cache)
p=rd('page.html').replace('/*CSS*/',rd('veg.css')).replace('/*JS*/',js)
assert not re.search(r'-38\.1[12]\d{3,}.{0,40}145\.24\d{3,}.{0,200}(High|Moderate)',p),'tree records must never be in the page'; assert p.count('</script>')==2
V=os.path.join(O,'vegetation'); M=os.path.join(O,'fieldbook','trees')
for d in (V,M): os.makedirs(d,exist_ok=True)
def w(f,t): open(f,'w',encoding='utf-8',newline='\n').write(t)
def cp(a,b):
    if os.path.abspath(a)!=os.path.abspath(b): shutil.copy(a,b)
w(V+'/index.html',p); w(V+'/sw.js',rd('sw.js')); w(M+'/index.html',rd('moved.html'))
for f in ('leaflet.js','leaflet.css','jspdf.js'):
    cp(os.path.join(H,'lib',f),V+'/'+f)
    if os.path.exists(M+'/'+f): os.remove(M+'/'+f)
for f in ('icon-192.png','icon-512.png'): cp(os.path.join(H,'..',f) if os.path.exists(os.path.join(H,'..',f)) else os.path.join(H,f),V+'/'+f)
w(V+'/manifest.webmanifest',json.dumps({"name":"Ranfurlie Vegetation","short_name":"Vegetation","start_url":"./","scope":"./","display":"standalone","background_color":"#0d1b22","theme_color":"#0d1b22","icons":[{"src":"icon-192.png","sizes":"192x192","type":"image/png"},{"src":"icon-512.png","sizes":"512x512","type":"image/png"}]},indent=1))
print('built vegetation,',len(p),'bytes, saving to',api)
