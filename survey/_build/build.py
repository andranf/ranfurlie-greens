"""Builds the survey page. python3 build.py <repo or public_dash folder>  ->  <folder>/survey/
core.js = sums and export files, scan.js = scanning a green from a cart, app.js = the tool, page.html = markup and look, sw.js = no-signal copy."""
import sys,os,json,glob,re
here=os.path.dirname(os.path.abspath(__file__)); root=sys.argv[1]; out=os.path.join(root,'survey'); os.makedirs(out,exist_ok=True)
rd=lambda f:open(os.path.join(here,f),encoding='utf-8').read()
src='src/' if os.path.isdir(os.path.join(here,'src')) else ''
h=rd(src+'page.html').replace('/*CORE*/',rd(src+'core.js')).replace('/*SCAN*/',rd(src+'scan.js')).replace('/*APP*/',rd(src+'app.js'))
open(os.path.join(out,'index.html'),'w',encoding='utf-8',newline='\n').write(h)
open(os.path.join(out,'sw.js'),'w',encoding='utf-8',newline='\n').write(rd(src+'sw.js'))
t=sorted(os.path.relpath(p,os.path.join(root,'moisture/tiles')).replace('\\','/')[:-4] for p in glob.glob(os.path.join(root,'moisture/tiles/*/*/*.jpg')))
if t: open(os.path.join(out,'tiles.json'),'w').write(json.dumps(t,separators=(',',':')))
m={"name":"Ranfurlie Survey","short_name":"Survey","start_url":"./","scope":"./","display":"standalone","background_color":"#3c4a35","theme_color":"#3c4a35","icons":[{"src":"icon-192.png","sizes":"192x192","type":"image/png"},{"src":"icon-512.png","sizes":"512x512","type":"image/png"}]}
open(os.path.join(out,'manifest.webmanifest'),'w').write(json.dumps(m,indent=1))
print('built',len(h),'chars,',len(t),'tiles')
