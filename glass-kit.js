/* GLASS KIT v1 (30 Nov 2026). One file gives every Ranfurlie dashboard the look set on the machinery page:
   a soft pastel canvas, white glass panels, dark type (Bricolage Grotesque + Figtree), chartreuse for the main action.
   Each dashboard has its own colour: change the word after `bg:` in PAGES below (names are in CANVAS).
   How it gets onto a page: automation/push_public.py adds one <script> tag for this file to every dashboard page it
   publishes, so no page builder needs to know about it.
   Switch it all off: publish this file empty, or empty GLASS_PAGES in push_public.py and re-publish the pages.
   It only restyles pages while they are in their light theme; in dark mode a page keeps its own dark look (new type only).
   The machinery page carries its own fuller version (automation/mx-glass.css) and ignores this file. */
(function () {
  'use strict';
  if (window.__gxKit || document.querySelector('.mx[data-gx-bg]')) return; window.__gxKit = 1;
  var PAGES = {
    '':           { fam: 'A', bg: 'mist',   name: 'Greens Live' },
    'ops':        { fam: 'C', bg: 'sky',    name: 'Course Ops' },
    'irrigation': { fam: 'B', bg: 'aqua',   name: 'Irrigation' },
    'bunkers':    { fam: 'B', bg: 'sand',   name: 'Bunkers' },
    'drainage':   { fam: 'B', bg: 'storm',  name: 'Drainage' },
    'grounds':    { fam: 'E', bg: 'meadow', name: 'Grounds' },
    'safety':     { fam: 'D', bg: 'coral',  name: 'Safety' },
    'stock.html': { fam: 'F', bg: 'butter', name: 'Shed stock' }
  };
  // canvas = [three stops of the wash, three glows (rgb), ink, swatch]
  var CANVAS = {
    mist:   [['#e6f4ea', '#dff1e8', '#e3eef6'], ['255,226,180', '176,232,206', '190,220,250'], '#0e2a1f', 'Morning mist'],
    sky:    [['#d9eaff', '#e5f1ff', '#e9f6f6'], ['255,236,200', '170,214,255', '200,196,255'], '#0e2240', 'Clear sky'],
    blush:  [['#e2e6ff', '#ecdcfb', '#ffe8cf'], ['255,214,170', '190,200,255', '255,190,214'], '#1c1a3d', 'Soft dawn'],
    aqua:   [['#d3f2f0', '#dcf5ef', '#e2eefb'], ['255,240,200', '140,224,220', '170,206,250'], '#06303a', 'Aqua'],
    sand:   [['#f7e9d6', '#f8eedf', '#f4e6ee'], ['255,204,146', '246,220,176', '255,200,190'], '#33241a', 'Warm sand'],
    storm:  [['#dfe2fb', '#e6e9fd', '#e9effa'], ['222,200,255', '172,188,250', '190,226,250'], '#1b1f4a', 'Periwinkle'],
    meadow: [['#eef6d4', '#e8f5da', '#e0f3e6'], ['255,236,156', '204,236,146', '170,226,196'], '#1f2b0c', 'Meadow'],
    coral:  [['#ffe2da', '#ffe9e1', '#fdeaf0'], ['255,198,156', '255,174,168', '250,196,224'], '#3b1a1a', 'Coral'],
    butter: [['#fff2c9', '#fff6da', '#f6f3e4'], ['255,212,136', '255,236,166', '220,236,190'], '#33290a', 'Butter'],
    rose:   [['#ffe0ec', '#fde6f3', '#f1e6fb'], ['255,206,176', '255,176,206', '214,196,255'], '#3a1630', 'Rose'],
    lilac:  [['#ece0fb', '#f0e6fd', '#e6ecfb'], ['255,214,226', '206,180,255', '180,206,255'], '#281a45', 'Lilac'],
    peach:  [['#ffe6d2', '#ffecdc', '#fdf0e2'], ['255,196,140', '255,214,176', '255,206,200'], '#3a2110', 'Peach']
  };
  var key = location.pathname.replace(/^\/ranfurlie-greens/, '').replace(/index\.html$/, '').replace(/^\/+|\/+$/g, '');
  var cfg = PAGES[key]; if (!cfg) return;
  var H = document.documentElement, store = 'gx_bg_' + (key || 'home');
  function canvasCss(n) { var c = CANVAS[n] || CANVAS.mist, g = c[0], b = c[1];
    return 'radial-gradient(55% 42% at 90% 0%,rgba(' + b[0] + ',.82),transparent 70%),radial-gradient(55% 45% at 0% 36%,rgba(' + b[1] + ',.85),transparent 70%),radial-gradient(60% 45% at 78% 100%,rgba(' + b[2] + ',.72),transparent 70%),linear-gradient(175deg,' + g[0] + ' 0%,' + g[1] + ' 46%,' + g[2] + ' 100%)'; }
  function rgb(hex) { var n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255].join(','); }
  function setBg(n, save) { if (!CANVAS[n]) n = cfg.bg; var c = CANVAS[n], i = rgb(c[2]);
    H.setAttribute('data-gx', n); H.style.setProperty('--gx-canvas', canvasCss(n)); H.style.setProperty('--gx-ink', c[2]); H.style.setProperty('--gx-ink-rgb', i); H.style.setProperty('--gx-base', c[0][1]);
    if (save) { try { localStorage.setItem(store, n); } catch (e) {} }
    var sw = document.getElementById('gx-sw'); if (sw) Array.prototype.forEach.call(sw.querySelectorAll('button'), function (b) { b.setAttribute('aria-pressed', b.dataset.k === n ? 'true' : 'false'); }); }
  function tone() { var b = document.body; if (!b) return; var k = document.getElementById('gx-kit'); if (k) k.disabled = true;   // read the page's own text colour, not ours
    var m = /(\d+)[^\d]+(\d+)[^\d]+(\d+)/.exec(getComputedStyle(b).color || ''); if (k) k.disabled = false; if (!m) return;
    var light = (0.2126 * m[1] + 0.7152 * m[2] + 0.0722 * m[3]) < 140; var want = light ? 'light' : 'dark'; if (H.getAttribute('data-gx-tone') !== want) H.setAttribute('data-gx-tone', want); }

  var L = 'html[data-gx-tone="light"]', F = function (f) { return L + '[data-gx-fam="' + f + '"] '; };
  var GLASS = 'background:rgba(255,255,255,.72)!important;background-image:none!important;border-color:transparent!important;box-shadow:inset 0 1px 0 #fff,inset 0 0 0 1px rgba(255,255,255,.6),0 22px 44px -26px rgba(var(--gx-ink-rgb),.45),0 2px 6px rgba(var(--gx-ink-rgb),.06)!important;';
  var CHROME = 'background:rgba(255,255,255,.5)!important;background-image:none!important;border-color:transparent!important;box-shadow:inset 0 1px 0 #fff,inset 0 0 0 1px rgba(255,255,255,.55),0 18px 36px -24px rgba(var(--gx-ink-rgb),.4)!important;';
  var LIME = 'background:#c9f24f!important;background-image:linear-gradient(180deg,rgba(255,255,255,.5),rgba(255,255,255,0) 58%)!important;color:#1b2a05!important;border-color:transparent!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.75),inset 0 -3px 6px rgba(92,130,0,.22),0 10px 20px -10px rgba(130,185,10,.85)!important;';
  var css =
    'html[data-gx-fam]{--gx-display:"Bricolage Grotesque","Figtree",-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;--gx-text:"Figtree",-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif}' +
    'html[data-gx-fam] body{font-family:var(--gx-text)}html[data-gx-fam] h1,html[data-gx-fam] h2{font-family:var(--gx-display)!important;letter-spacing:-.022em!important;text-transform:none!important}' +
    'html[data-gx-fam] h1{font-weight:500!important}html[data-gx-fam] h2{font-weight:650!important}' +
    '#gx-canvas{display:none;position:fixed;inset:0;z-index:-1;pointer-events:none;background:var(--gx-canvas)}' + L + ' #gx-canvas{display:block}' +
    L + '{background:var(--gx-base)!important}' + L + ' body{background:transparent!important;color:var(--gx-ink)}' +
    L + ' .sky,' + L + ' .tm-sky{background:var(--gx-canvas)!important}' + L + ' .sky i,' + L + ' .tm-sky i{display:none!important}' +
    L + ' h1,' + L + ' h2{color:var(--gx-ink)!important}' +
    // cards that stay dark under the kit (Course Ops "Do first" list): their headings were written white and must stay white
    L + ' .gw h2,' + L + ' .gw h3{color:#fff!important}' + L + ' .gw-list .head h2{color:rgba(255,255,255,.6)!important}' +
    '#gx-sw{display:none;gap:9px;align-items:center;justify-content:center;flex-wrap:wrap;padding:22px 12px 26px;font:500 13px var(--gx-text);color:rgba(var(--gx-ink-rgb),.62)}' + L + ' #gx-sw{display:flex}' +
    '#gx-sw button{appearance:none;width:26px;height:26px;border-radius:50%;padding:0;cursor:pointer;border:2px solid #fff;box-shadow:0 0 0 1px rgba(0,0,0,.12),0 6px 14px -6px rgba(0,0,0,.4)}#gx-sw button[aria-pressed="true"]{outline:3px solid var(--gx-ink);outline-offset:2px}' +
    // A: Greens Live
    F('A') + '#dash-root,' + F('A') + '.rg{background:transparent!important}' + F('A') + '.rg::before{display:none!important}' +
    F('A') + '.rg-card,' + F('A') + '.rg-vid{' + GLASS + 'border-radius:26px!important}' +
    F('A') + '.rg-title{font-family:var(--gx-display)!important;font-weight:500!important;letter-spacing:-.03em!important;color:var(--gx-ink)!important}' +
    F('A') + '.rg-kpis{background:transparent!important;background-image:none!important;box-shadow:none!important}' + F('A') + '.rg-kpis::before,' + F('A') + '.rg-kpis::after{display:none!important}' +
    F('A') + '.rg-kpi{' + CHROME + 'border-radius:24px!important;color:var(--gx-ink)!important}' +
    // the Greens tiles were written for a dark panel (white text): on white glass every label and number has to turn ink
    F('A') + '.rg-kpi-v{color:var(--gx-ink)!important;text-shadow:none!important}' + F('A') + '.rg-kpi-l,' + F('A') + '.rg-kpi-s,' + F('A') + '.rg-delta,' + F('A') + '.rg-kpi span:not(.rg-kpi-v){color:rgba(var(--gx-ink-rgb),.7)!important}' +
    F('A') + '.rg-kpi small{color:rgba(var(--gx-ink-rgb),.7)!important}' + F('A') + '.rg-delta b{color:var(--gx-ink)!important}' + F('A') + '.rg-delta.up b{color:#12854a!important}' + F('A') + '.rg-delta.down b{color:#c22516!important}' +
    F('A') + '.rg-kpi text{fill:rgba(var(--gx-ink-rgb),.72)!important}' + F('A') + '.rg-kpi .rg-dial line{stroke:var(--gx-ink)!important}' + F('A') + '.rg-kpi .rg-dial circle{fill:var(--gx-ink)!important}' +
    F('A') + '.rg-kpi .rg-fbar{background-color:rgba(var(--gx-ink-rgb),.12)!important}' + F('A') + '.rg-kpi::before,' + F('A') + '.rg-kpi::after{display:none!important}' +
    F('A') + '.rg-tabs{background:rgba(255,255,255,.55)!important;border-radius:999px!important;box-shadow:inset 0 1px 0 #fff,inset 0 0 0 1px rgba(255,255,255,.55),0 18px 36px -24px rgba(var(--gx-ink-rgb),.5)!important;-webkit-backdrop-filter:blur(22px) saturate(165%);backdrop-filter:blur(22px) saturate(165%)}' +
    F('A') + '.rg-tab{font-family:var(--gx-text)!important;color:var(--gx-ink)!important}' + F('A') + '.rg-tab[aria-selected="true"]{background:var(--gx-ink)!important;color:#fff!important;border-radius:999px!important;box-shadow:0 10px 20px -10px rgba(var(--gx-ink-rgb),.7)!important}' + F('A') + '.rg-tabs .rg-ind{display:none!important}' +
    F('A') + '.rg-btn{' + LIME + 'border-radius:999px!important}' +
    // B: irrigation, bunkers, drainage
    F('B') + '.panel,' + F('B') + '.ticker{' + GLASS + '}' + F('B') + '.kpi{' + CHROME + '}' +
    F('B') + '.job,' + F('B') + '.dcard,' + F('B') + '.howto{background-color:rgba(255,255,255,.62)!important}' +
    F('B') + 'body,' + F('B') + '.panel,' + F('B') + '.kpi{color:var(--gx-ink)}' +
    // C: course ops
    F('C') + '#tabs.bar{border-radius:999px!important;' + CHROME + '}' + F('C') + '.atile{' + CHROME + '}' +
    F('C') + ':root,' + L + '[data-gx-fam="C"]{--glass:rgba(255,255,255,.7);--glass-hi:rgba(255,255,255,.86);--glass-lo:rgba(255,255,255,.5)}' +
    // D: safety
    L + '[data-gx-fam="D"]{--glass:rgba(255,255,255,.7);--glass-hi:rgba(255,255,255,.86);--glass-lo:rgba(255,255,255,.5)}' +
    F('D') + '.swp-link,' + F('D') + '.stat{background-color:rgba(255,255,255,.66)!important;box-shadow:inset 0 1px 0 #fff,0 14px 28px -22px rgba(var(--gx-ink-rgb),.5)!important}' + F('D') + '.card{' + GLASS + '}' +
    // E: grounds
    F('E') + '.panel{' + GLASS + 'border-radius:24px!important}' + F('E') + '.kpi{' + CHROME + 'border-radius:22px!important}' + F('E') + '.item{background:rgba(255,255,255,.6)!important;border-color:transparent!important;border-radius:16px!important}' +
    F('E') + 'nav#chips{background:transparent!important;background-image:none!important}' + F('E') + '.chip{border-radius:999px!important;font-family:var(--gx-text)!important}' + F('E') + 'h3{font-family:var(--gx-text)!important;text-transform:none!important;letter-spacing:0!important}' +
    // F: shed stock
    F('F') + '.card,' + F('F') + '.grpc{background:rgba(255,255,255,.74)!important;border-color:transparent!important;box-shadow:inset 0 1px 0 #fff,0 14px 28px -22px rgba(var(--gx-ink-rgb),.5)!important;border-radius:18px!important}' +
    F('F') + 'header{background:rgba(255,255,255,.55)!important;-webkit-backdrop-filter:blur(22px) saturate(165%);backdrop-filter:blur(22px) saturate(165%);box-shadow:inset 0 -1px 0 rgba(255,255,255,.7)}' +
    F('F') + 'footer{background:rgba(255,255,255,.72)!important;-webkit-backdrop-filter:blur(22px) saturate(165%);backdrop-filter:blur(22px) saturate(165%)}' + F('F') + '.send{' + LIME + 'border-radius:999px!important}' +
    F('F') + '#gx-sw{padding-bottom:110px}';

  function start() {
    H.setAttribute('data-gx-fam', cfg.fam);
    var f = document.createElement('link'); f.rel = 'stylesheet'; f.href = 'https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,300..800&family=Figtree:wght@400..800&display=swap'; document.head.appendChild(f);
    var st = document.createElement('style'); st.id = 'gx-kit'; st.textContent = css; document.head.appendChild(st);
    if (!document.querySelector('.sky,.tm-sky')) { var c = document.createElement('div'); c.id = 'gx-canvas'; c.setAttribute('aria-hidden', 'true'); document.body.insertBefore(c, document.body.firstChild); }
    var sw = document.createElement('div'); sw.id = 'gx-sw'; var lab = document.createElement('span'); lab.textContent = 'Colour'; sw.appendChild(lab);
    Object.keys(CANVAS).forEach(function (k) { var b = document.createElement('button'); b.type = 'button'; b.dataset.k = k; b.title = CANVAS[k][3]; b.setAttribute('aria-label', 'Colour: ' + CANVAS[k][3]);
      b.style.background = 'linear-gradient(160deg,' + CANVAS[k][0][0] + ',rgb(' + CANVAS[k][1][1] + '))'; b.addEventListener('click', function () { setBg(k, true); }); sw.appendChild(b); });
    document.body.appendChild(sw);
    var saved = null; try { saved = localStorage.getItem(store); } catch (e) {} setBg(saved || cfg.bg, false);
    tone(); setTimeout(tone, 600); setTimeout(tone, 2500);
    if (window.matchMedia) { var mq = matchMedia('(prefers-color-scheme: dark)'); if (mq.addEventListener) mq.addEventListener('change', function () { setTimeout(tone, 50); }); }
    if (window.MutationObserver) { var mo = new MutationObserver(function () { setTimeout(tone, 30); }); mo.observe(H, { attributes: true, attributeFilter: ['class', 'data-theme', 'data-mode', 'style'] }); mo.observe(document.body, { attributes: true, attributeFilter: ['class', 'data-theme'] }); }
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
