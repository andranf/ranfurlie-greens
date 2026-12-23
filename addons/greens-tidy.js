/* Ranfurlie Greens: tidy-up (Andy, 23 Dec 2026: "clean, and just not overwhelmed with information when you open it up").
   1. The sentence and small print under the title are gone; the title card already says Live and the data date. A stale-data warning still shows.
   2. Today opens on four tiles, disease watch, PGR clocks and soil moisture. Everything else on Today is behind one button.
   3. ?crew=1 (the lunchroom QR code) leaves the Budget tab off on that phone from then on; ?crew=0 puts it back.
      That hides the tab only. The figures are still in data.json for anyone who goes looking.
   Tab order, the retired Map tab and the growth video's new place are set in automation/build_public_dash.py. */
(function () {
  'use strict';
  var KEEP = ['kpis', 'card-dwatch', 'card-clocks', 'card-probes'], $ = function (i) { return document.getElementById(i); };
  var st = document.createElement('style');
  st.textContent = 'body.gm #dash-root .rg-take,body.gm #dash-root .rg-asof{display:none!important}body.gm #dash-root .rg-head:has(.rg-stale[hidden]):not(:has(#src-quiet)){display:none}' +
    '#today .td-more{display:none!important}#today.td-open .td-more{display:flex!important}#today.td-open .rg-grid.td-more{display:grid!important}' +
    '#card-dwatch .o{display:block}#card-dwatch .rg-dw-opt .m{display:none}#card-dwatch .rg-dw-opt{display:inline;font-size:14px}#card-dwatch .rg-dw-opt+.rg-dw-opt::before{content:", "}' +   // names only here; rates and FRAC groups are on Fungicides
    '#dash-root .td-btn{appearance:none;width:100%;display:flex;align-items:center;justify-content:space-between;gap:14px;text-align:left;border:0;border-radius:20px;padding:15px 18px;min-height:56px;cursor:pointer;background:var(--gl-card,#fff);box-shadow:var(--gl-shadow);color:var(--color-fg);font:inherit}' +
    '#dash-root .td-btn b{display:block;font-size:17px;font-weight:600;letter-spacing:-.015em}#dash-root .td-btn span span{display:block;color:var(--color-fg-muted);font-size:14.5px;line-height:1.35}' +
    '#dash-root .td-btn svg{flex:none;width:20px;height:20px;color:var(--gl-blue-t,#0062d1);transition:transform .3s cubic-bezier(.32,.72,0,1)}#today.td-open .td-btn svg{transform:rotate(180deg)}' +
    '@media (min-width:900px){html body.gm #dash-root .rg-tabs{gap:5px}html body.gm #dash-root .rg-tab{padding:0 10.5px;font-size:14.5px}}@media (prefers-reduced-motion:reduce){#dash-root .td-btn svg{transition:none}}';
  document.head.appendChild(st);

  var crew = null;
  try { var q = new URLSearchParams(location.search).get('crew'); if (q === '1' || q === '0') localStorage.setItem('rg_crew', q); crew = localStorage.getItem('rg_crew'); } catch (e) { crew = /[?&]crew=1/.test(location.search) ? '1' : null; }
  if (crew === '1') {
    var b = $('tab-budget'), s = $('budget'); if (b && b.getAttribute('aria-selected') === 'true') { var t = $('tab-today'); if (t) t.click(); }
    if (b) b.remove(); if (s) s.hidden = true;
  }

  var today = $('today'); if (!today) return;
  var names = [];
  [].forEach.call(today.children, function (c) {
    if (/^(STYLE|SCRIPT)$/.test(c.tagName) || KEEP.some(function (k) { return c.id === k || c.querySelector('#' + k); })) return;
    c.classList.add('td-more'); [].forEach.call(c.id && c.classList.contains('rg-card') ? [c] : c.querySelectorAll('.rg-card'), function (k) { var h = k.querySelector('h3'); if (h) names.push(h.textContent.trim()); });
  });
  if (!names.length) return;
  var btn = document.createElement('button'), list = names.map(function (n, i) { return i ? n.replace(/^[A-Z](?![A-Z])/, function (x) { return x.toLowerCase(); }) : n; }).join(', ');
  btn.type = 'button'; btn.className = 'td-btn'; btn.setAttribute('aria-expanded', 'false');
  btn.innerHTML = '<span><b>More for today</b><span></span></span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 9 7 7 7-7"/></svg>';
  btn.querySelector('span span').textContent = list;
  btn.onclick = function () { var o = today.classList.toggle('td-open'); btn.setAttribute('aria-expanded', String(o)); btn.querySelector('b').textContent = o ? 'Show less' : 'More for today'; if (o) window.dispatchEvent(new Event('resize')); };   // the charts size themselves on resize
  today.insertBefore(btn, today.querySelector('.td-more'));
  var last = [].filter.call(today.children, function (c) { return !c.classList.contains('td-more') && c !== btn; }).pop();
  if (last && last.nextSibling !== btn) today.insertBefore(btn, last.nextSibling);
  [].slice.call(today.querySelectorAll(':scope > .td-more')).reverse().forEach(function (c) { btn.after(c); });
})();
