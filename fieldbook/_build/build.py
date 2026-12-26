"""Field book. python3 fieldbook/_build/build.py <public_dash or repo folder> <members site folder>  ->  <first>/fieldbook/ (staff) and <second>/book/ (members)
species.js = the species (names, facts, search words, local record counts), core.js = shared parts, staff.js / members.js = the two pages, look.css = the look.
Members only: page_members.html, members.css, season.js (what to look for each month, also read by the front page) and snapshot.js (the one-page picture)."""
import sys,os,re,json,shutil,glob
H=os.path.dirname(os.path.abspath(__file__)); A=os.path.join(H,'art') if os.path.isdir(os.path.join(H,'art')) else os.path.join(H,'..','art'); K=H if os.path.exists(os.path.join(H,'course.webp')) else os.path.join(H,'..'); rd=lambda f:open(os.path.join(H,f),encoding='utf-8').read()
apif=os.path.join(H,'api.txt'); api=os.environ.get('FB_API') or (rd('api.txt').strip() if os.path.exists(apif) else '')   # api.txt = the web address of the "Field book" deployment
inbf=os.path.join(H,'inbox.txt'); inbox=os.environ.get('FB_INBOX') or (rd('inbox.txt').strip() if os.path.exists(inbf) else '')   # inbox.txt = the "Field book members inbox" deployment, which only takes members' finds. Empty = members can look but not send
if inbox and inbox==api: sys.exit('STOP: the members page must never carry the staff address')
# Species kept off everything members can see: the page, its source, and season.js. They stay in species.js, the art and the staff page.
OFF=['bandicoot']
def members(t):
    for o in OFF:
        n=len(t); t=re.sub(r'\n\{"id": "%s",[^\n]*\},(?=\n)'%o,'',t); assert len(t)<n,'could not take out '+o
        t=re.sub(r'const LIST=\{%s:"[^"]*"\}'%o,'const LIST={}',t); t=t.replace('"%s",'%o,'')
    return t.replace('Hunts ground-nesting birds, turtles and bandicoots.','Hunts ground-nesting birds, turtles and small mammals.')
def clean(p):   # stop the build rather than let a withheld name through
    t=open(p,encoding='utf-8').read().lower(); bad=[o for o in OFF if o in t]
    if bad: os.remove(p); sys.exit('STOP: %s would have named a withheld species'%p)
def page(js,html='page.html',css='',only=lambda t:t,**k):
    h=rd(html).replace('/*CSS*/',rd('look.css')+css)
    for a,b in k.items(): h=h.replace('/*'+a+'*/',b)
    return h.replace('/*JS*/',only(rd('species.js')+rd('core.js'))+rd(js).replace('/*API*/',api).replace('/*INBOX*/',inbox))
def cp(a,b):
    if os.path.abspath(a)!=os.path.abspath(b): shutil.copy(a,b)
def w(p,t): os.makedirs(os.path.dirname(p),exist_ok=True); open(p,'w',encoding='utf-8',newline='\n').write(t)
S=os.path.join(sys.argv[1],'fieldbook'); M=os.path.join(sys.argv[2],'book')
w(S+'/index.html',page('staff.js',TITLE='Field book, staff',DESC='Log wildlife and plants at Ranfurlie.',HC='s',HEAD='<link rel="manifest" href="manifest.webmanifest"><link rel="icon" href="icon-192.png"><link rel="apple-touch-icon" href="icon-192.png">',PILL='<div class="pill" id="st" hidden></div>',FAB='<button class="fab" id="fab">Log a sighting</button>',LOCK='<div id="lock"></div>'))
w(M+'/index.html',page('members.js',html='page_members.html',css=rd('members.css'),only=members,TITLE='Ranfurlie field book',DESC='The birds, animals, insects and plants found on the course at Ranfurlie Golf Club.',HEAD='<meta property="og:title" content="Ranfurlie field book"><meta property="og:description" content="The birds, animals, insects and plants found on the course."><meta property="og:image" content="https://andranf.github.io/ranfurlie-today/book/og.jpg"><link rel="icon" href="icon-192.png"><link rel="apple-touch-icon" href="icon-192.png">',FAB='<button class="fab" id="fab" hidden>Log a find</button>'))
sp,_=json.JSONDecoder().raw_decode(rd('species.js').split('=',1)[1]); cols=dict((a,c) for a,b,c in json.loads(re.search(r'const PG=(\[\[.*?\]\]);',rd('core.js')).group(1)))
w(M+'/season.js',rd('season.js')+'/* added by build.py: names and page colours for the front page */\nwindow.RF.sp='+json.dumps({s['id']:[s['n'],s['p']] for s in sp if s['id'] not in OFF},ensure_ascii=False,separators=(',',':'))+';window.RF.col='+json.dumps(cols,separators=(',',':'))+';\n')
w(M+'/snapshot.js',rd('snapshot.js'))
for f in ('index.html','season.js','snapshot.js'): clean(M+'/'+f)
art=sorted(os.path.basename(f) for f in glob.glob(os.path.join(A,'*.webp')))
w(S+'/sw.js',rd('sw.js').replace('/*ART*/',','.join('"art/%s"'%a for a in art)))
w(S+'/manifest.webmanifest',json.dumps({"name":"Ranfurlie field book","short_name":"Field book","start_url":"./","scope":"./","display":"standalone","background_color":"#3c4a35","theme_color":"#3c4a35","icons":[{"src":"icon-192.png","sizes":"192x192","type":"image/png"},{"src":"icon-512.png","sizes":"512x512","type":"image/png"}]},indent=1))
for d in (S,M):
    os.makedirs(d+'/art',exist_ok=True)
    for a in art: cp(os.path.join(A,a),d+'/art/'+a)
    for f in ['course.webp','icon-192.png']+(['icon-512.png'] if d==S else ['og.jpg']): cp(os.path.join(H if f=='og.jpg' else K,f),d+'/'+f)
ids=re.findall(r'"id": "([a-z]+)"',rd('species.js')); miss=[i for i in ids if i+'.webp' not in art]; assert not miss,miss
print('built',len(ids),'species, saving to',api or 'NOWHERE YET','| members send to',inbox or 'NOWHERE, look only')
