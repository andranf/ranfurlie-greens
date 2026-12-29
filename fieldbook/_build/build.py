"""Field book. python3 fieldbook/_build/build.py <public_dash or repo folder> <members site folder>  ->  <first>/fieldbook/ (staff) and <second>/book/ (members)
species.js = the species (names, facts, search words, local record counts), core.js = shared parts, staff.js / members.js = the two pages, look.css = the look.
Trees: page_trees.html, trees.css, trees.js, lib/ (Leaflet) -> <first>/fieldbook/trees/. Code only: the tree records stay in the Google Sheet behind the passcode.
Members only: page_members.html, members.css, season.js (what to look for each month, also read by the front page), calls/ and calls.json (short recordings, and who made them) and snapshot.js (the one-page picture)."""
import sys,os,re,json,shutil,glob
H=os.path.dirname(os.path.abspath(__file__)); A=os.path.join(H,'art') if os.path.isdir(os.path.join(H,'art')) else os.path.join(H,'..','art'); K=H if os.path.exists(os.path.join(H,'course.webp')) else os.path.join(H,'..'); rd=lambda f:open(os.path.join(H,f),encoding='utf-8').read()
apif=os.path.join(H,'api.txt'); api=os.environ.get('FB_API') or (rd('api.txt').strip() if os.path.exists(apif) else '')   # api.txt = the web address of the "Field book" deployment
inbf=os.path.join(H,'inbox.txt'); inbox=os.environ.get('FB_INBOX') or (rd('inbox.txt').strip() if os.path.exists(inbf) else '')   # inbox.txt = the "Field book members inbox" deployment, which only takes members' finds. Empty = members can look but not send
if inbox and inbox==api: sys.exit('STOP: the members page must never carry the staff address')
# Species kept off everything members can see. Add an id here and the next build takes it out of the book, the front page data and the calls, and won't finish while its name is anywhere public.
# They stay in species.js, the art and the staff page.
OFF=['bandicoot']
SPS,_=json.JSONDecoder().raw_decode(rd('species.js').split('=',1)[1]); REC={s['id']:s for s in SPS}
assert all(o in REC for o in OFF),'an id in OFF is not in species.js'
WORDS=sorted({w for o in OFF for w in [o,REC[o]['n'].lower(),REC[o]['s'].lower(),REC[o]['s'].lower().split()[0]]})   # id, common name, scientific name and genus
def members(t):
    for o in OFF:
        n=len(t); t=re.sub(r'\n\{"id": "%s",[^\n]*\},(?=\n)'%o,'',t); assert len(t)<n,'could not take out '+o
        t=re.sub(r'const LIST=\{%s:"[^"]*"\}'%o,'const LIST={}',t); t=t.replace('"%s",'%o,'')
    return t.replace('Hunts ground-nesting birds, turtles and bandicoots.','Hunts ground-nesting birds, turtles and small mammals.')
def clean(p,mine=True):   # stop the build rather than let a withheld name through. mine = this build wrote it, so take it away again
    t=open(p,encoding='utf-8').read().lower()
    if any(w in t for w in WORDS):
        if mine: os.remove(p)
        sys.exit('STOP: %s names a withheld species'%p)
def sweep():   # every readable file on the members site (front page, book, notes, anything added later), every file name, and the sightings feed next door
    for d,ds,fs in os.walk(sys.argv[2]):
        ds[:]=[x for x in ds if x!='.git']
        for f in fs:
            p=os.path.join(d,f); r=os.path.relpath(p,sys.argv[2]).replace(os.sep,'/')
            if r in ['book/art/%s.webp'%o for o in OFF]: continue   # the picture stays in the art library. Nothing links to it
            if any(w in r.lower() for w in WORDS): sys.exit('STOP: the file name %s names a withheld species'%r)
            if not re.search(r'\.(webp|png|jpg|m4a|ico)$',f): clean(p,False)
    for f in ('members/book.json','members/day.json'):
        p=os.path.join(sys.argv[1],f)
        if os.path.exists(p): clean(p,False)
def page(js,html='page.html',css='',only=lambda t:t,**k):
    h=rd(html).replace('/*CSS*/',rd('look.css')+css)
    for a,b in k.items(): h=h.replace('/*'+a+'*/',b)
    return h.replace('/*JS*/',only(rd('species.js')+rd('core.js'))+rd(js).replace('/*API*/',api).replace('/*INBOX*/',inbox))
def cp(a,b):
    if os.path.abspath(a)!=os.path.abspath(b): shutil.copy(a,b)
def w(p,t): os.makedirs(os.path.dirname(p),exist_ok=True); open(p,'w',encoding='utf-8',newline='\n').write(t)
S=os.path.join(sys.argv[1],'fieldbook'); M=os.path.join(sys.argv[2],'book')
w(S+'/index.html',page('staff.js',TITLE='Field book, staff',DESC='Log wildlife and plants at Ranfurlie.',HC='s',HEAD='<link rel="manifest" href="manifest.webmanifest"><link rel="icon" href="icon-192.png"><link rel="apple-touch-icon" href="icon-192.png">',PILL='<div class="pill" id="st" hidden></div>',FAB='<button class="fab" id="fab">Log a sighting</button>',LOCK='<div id="lock"></div>'))
CACHE=re.search(r'const C="([^"]+)"',rd('sw.js')).group(1)
tp=rd('page_trees.html').replace('/*CSS*/',rd('look.css')+rd('trees.css')).replace('/*JS*/',rd('trees.js')).replace('/*API*/',api).replace('/*CACHE*/',CACHE)
assert not re.search(r'-38\.1[12]\d{3,}.{0,40}145\.24\d{3,}.{0,200}(High|Moderate)',tp),'tree records must never be in the page'
w(S+'/trees/index.html',tp)
for f in ('leaflet.js','leaflet.css'): cp(os.path.join(H,'lib',f),S+'/trees/'+f)
w(M+'/index.html',page('members.js',html='page_members.html',css=rd('members.css'),only=members,TITLE='Ranfurlie field book',DESC='The birds, animals, insects and plants found on the course at Ranfurlie Golf Club.',HEAD='<meta property="og:title" content="Ranfurlie field book"><meta property="og:description" content="The birds, animals, insects and plants found on the course."><meta property="og:image" content="https://andranf.github.io/ranfurlie-today/book/og.jpg"><link rel="icon" href="icon-192.png"><link rel="apple-touch-icon" href="icon-192.png">',FAB='<button class="fab" id="fab" hidden>Log a find</button>'))
sp=[s for s in SPS if s['id'] not in OFF]; calls={k:v for k,v in json.loads(rd('calls.json')).items() if k not in OFF}; cols=dict((a,c) for a,b,c in json.loads(re.search(r'const PG=(\[\[.*?\]\]);',rd('core.js')).group(1)))
w(M+'/season.js',rd('season.js')+'/* added by build.py: names and page colours, flowering months and who recorded the calls */\nwindow.RF.sp='+json.dumps({s['id']:[s['n'],s['p']] for s in sp},ensure_ascii=False,separators=(',',':'))+';window.RF.bloom='+json.dumps({s['id']:s['f'] for s in sp if s.get('f')},separators=(',',':'))+';window.RF.call='+json.dumps(calls,ensure_ascii=False,separators=(',',':'))+';window.RF.col='+json.dumps(cols,separators=(',',':'))+';\n')
w(M+'/snapshot.js',rd('snapshot.js'))
for f in ('index.html','season.js','snapshot.js'): clean(M+'/'+f)
art=sorted(os.path.basename(f) for f in glob.glob(os.path.join(A,'*.webp')))
w(S+'/sw.js',rd('sw.js').replace('/*ART*/',','.join('"art/%s"'%a for a in art)))
w(S+'/manifest.webmanifest',json.dumps({"name":"Ranfurlie field book","short_name":"Field book","start_url":"./","scope":"./","display":"standalone","background_color":"#3c4a35","theme_color":"#3c4a35","icons":[{"src":"icon-192.png","sizes":"192x192","type":"image/png"},{"src":"icon-512.png","sizes":"512x512","type":"image/png"}]},indent=1))
for d in (S,M):
    os.makedirs(d+'/art',exist_ok=True)
    for a in art: cp(os.path.join(A,a),d+'/art/'+a)
    for f in ['course.webp','icon-192.png']+(['icon-512.png'] if d==S else ['og.jpg']): cp(os.path.join(H if f=='og.jpg' else K,f),d+'/'+f)
os.makedirs(M+'/calls',exist_ok=True)
for f in os.listdir(M+'/calls'):
    if f[:-4] not in calls: os.remove(M+'/calls/'+f)
for k in calls:
    assert k in REC,k; cp(os.path.join(H,'calls',k+'.m4a'),M+'/calls/'+k+'.m4a')
sweep()
ids=re.findall(r'"id": "([a-z]+)"',rd('species.js')); miss=[i for i in ids if i+'.webp' not in art]; assert not miss,miss
print('built',len(ids),'species, saving to',api or 'NOWHERE YET','| members send to',inbox or 'NOWHERE, look only')
