"""Builds the clip page: crew copy (GitHub) and Claude copy from one source. Usage: python3 build.py <src> <history.json> <gh_out_dir> <claude_out_dir>"""
import sys, os, json, shutil
src, hist, gh, cl = sys.argv[1:5]
s = open(src, encoding='utf-8').read(); h = json.dumps(json.load(open(hist)), separators=(',', ':'))
ART = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'art')   # course.webp, greens/*.webp, geo.json (made by mapart.py)
s = s.replace('/*HISTORY*/', h.replace('<', '\\u003c')).replace('/*GEO*/', open(os.path.join(ART, 'geo.json')).read())
HEAD = '''<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="icon-192.png"><link rel="apple-touch-icon" href="icon-192.png">
<meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Clip">
<meta property="og:title" content="Ranfurlie clip log"><meta property="og:description" content="Pick the green, key in the litres, save. Always opens on today.">'''
os.makedirs(gh, exist_ok=True); os.makedirs(cl, exist_ok=True)
for o in (gh, cl):
    shutil.copy(os.path.join(ART, 'course.webp'), o); shutil.copytree(os.path.join(ART, 'greens'), os.path.join(o, 'greens'), dirs_exist_ok=True)
open(os.path.join(gh, 'index.html'), 'w', encoding='utf-8', newline='\n').write(s.replace('<!--GH-HEAD-->', HEAD))
open(os.path.join(cl, 'index.html'), 'w', encoding='utf-8', newline='\n').write(s.replace('<!--GH-HEAD-->\n', ''))
open(os.path.join(gh, 'manifest.webmanifest'), 'w').write(json.dumps({"name": "Ranfurlie clip log", "short_name": "Clip", "start_url": "./", "scope": "./", "display": "standalone", "background_color": "#3c4a35", "theme_color": "#3c4a35", "icons": [{"src": "icon-192.png", "sizes": "192x192", "type": "image/png"}, {"src": "icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any"}]}, indent=1))
open(os.path.join(gh, 'sw.js'), 'w').write('''// Lets the clip page open with no signal. Always tries the network first; numbers never go through here.
const C = 'clip-v2', FILES = ['./', 'manifest.webmanifest', 'icon-192.png', 'course.webp'], PICS = [...Array(18).keys()].map(i => 'greens/' + (i + 1) + '.webp').concat('greens/practice.webp');
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(FILES).then(() => { PICS.forEach(p => c.add(p).catch(() => {})); }))); self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('clip-') && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const key = e.request.mode === 'navigate' ? './' : e.request;
  if (u.pathname.endsWith('.webp')) { e.respondWith(caches.match(key).then(m => m || fetch(e.request).then(r => { if (r.ok) { const k = r.clone(); caches.open(C).then(c => c.put(key, k)); } return r; }))); return; }   // pictures: the saved copy first
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const k = r.clone(); caches.open(C).then(c => c.put(key, k)); } return r; }).catch(() => caches.match(key).then(r => r || Response.error())));
});
''')
try:
    from PIL import Image, ImageDraw
    N = 1024; im = Image.new('RGB', (N, N), '#33752f'); d = ImageDraw.Draw(im)
    for i in range(-2, 12, 2): d.polygon([(i*128, 0), (i*128+128, 0), (i*128-60, N), (i*128-188, N)], fill='#3f8f3a')
    d.ellipse([190, 560, 834, 860], fill='#d3f34b'); d.rectangle([500, 190, 524, 715], fill='#ffffff'); d.polygon([(524, 190), (800, 285), (524, 380)], fill='#ffffff'); d.ellipse([472, 695, 552, 731], fill='#25511f')
    for z in (192, 512): im.resize((z, z), Image.LANCZOS).save(os.path.join(gh, f'icon-{z}.png'))
except ImportError: pass
print('built', os.path.getsize(os.path.join(gh, 'index.html')))
