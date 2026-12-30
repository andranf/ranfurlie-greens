"""Builds the BF1 page. python3 bf1/_build/build.py <repo folder>  ->  <repo folder>/bf1/
core.js = the sums (node test.js checks them), app.js = the page, page.html = markup and look, sw.js = no-signal copy, api.txt = the "BF1 log v1" web address, BF1.gs = saving."""
import sys,os,json,re
H=os.path.dirname(os.path.abspath(__file__)); out=os.path.join(sys.argv[1],'bf1'); os.makedirs(out,exist_ok=True)
rd=lambda f:open(os.path.join(H,f),encoding='utf-8').read(); api=rd('api.txt').strip() if os.path.exists(os.path.join(H,'api.txt')) else ''
core=re.sub(r'\nif\(typeof module!==.*','',rd('core.js'))
h=rd('page.html').replace('/*CORE*/',core).replace('/*APP*/',rd('app.js').replace('/*API*/',api))
assert '/*API*/' not in h
open(os.path.join(out,'index.html'),'w',encoding='utf-8',newline='\n').write(h); open(os.path.join(out,'sw.js'),'w',encoding='utf-8',newline='\n').write(rd('sw.js'))
json.dump({"name":"BF1 log","short_name":"BF1","description":"BF1 (fairway patch) log and trigger finder","start_url":"./","scope":"./","display":"standalone","background_color":"#3c4a35","theme_color":"#3c4a35","icons":[{"src":"icon-192.png","sizes":"192x192","type":"image/png"},{"src":"icon-512.png","sizes":"512x512","type":"image/png"}]},open(os.path.join(out,'manifest.webmanifest'),'w'),indent=1)
print('built',len(h),'chars, api' if api else 'chars, NO API ADDRESS')
