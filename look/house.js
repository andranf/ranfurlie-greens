/* The house look, part two (see house.css). Runs in the head: says which kind of page this is, then once the page is there puts the title in
   its card, lays the sheet under it, gives the map pages a menu, and turns the menu bar frosted while it is stuck to the top. */
(function () {
  'use strict';
  var H = document.documentElement; if (H.classList.contains('house')) return;
  var p = location.pathname.replace(/^.*?\/ranfurlie-greens\//, '').replace(/index\.html$/, ''), fam =
    /^(irrigation|drainage|bunkers)\//.test(p) ? 'map' : /^grounds\//.test(p) ? 'grounds' : /^stock/.test(p) ? 'stock' : /^pins\//.test(p) ? 'pins' :
    /^spray\/bunker-map\//.test(p) ? 'bmap' : /^spray\//.test(p) ? 'spray' : /^safety\//.test(p) ? 'swp' : /parts-book/.test(p) ? 'parts' : '';
  if (!fam) return;
  H.classList.add('house'); H.setAttribute('data-fam', fam); H.setAttribute('data-page', p.split('/')[0]);
  var framed = false; try { framed = window.self !== window.top; } catch (e) { framed = true; }
  if (framed) H.classList.add('hs-in');
  function theme() { if (!framed) return; var t = null; try { t = JSON.parse(localStorage.getItem('ops.theme')); } catch (e) {} if (t === 'light' || t === 'dark') H.setAttribute('data-theme', t); }
  theme(); window.addEventListener('storage', function (e) { if (e.key === 'ops.theme') { H.removeAttribute('data-theme'); theme(); } });
  var $ = function (q, r) { return (r || document).querySelector(q); }, $$ = function (q, r) { return Array.prototype.slice.call((r || document).querySelectorAll(q)); };
  function mk(t, c, h) { var e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; }
  function wrapCard(nodes) { nodes = nodes.filter(Boolean); if (!nodes.length || nodes[0].closest('.hs-card')) return; var d = mk('div', 'hs-card'); nodes[0].parentNode.insertBefore(d, nodes[0]); nodes.forEach(function (n) { d.appendChild(n); }); return d; }

  function top() { var c = $$('.hs-card').filter(function (x) { return x.offsetParent; })[0]; if (!c || framed) return;
    var y = c.offsetHeight, e = c; while (e && e !== document.body) { y += e.offsetTop; e = e.offsetParent; }   /* offsets, not rects: a card still sliding in would measure low */
    H.style.setProperty('--hs-top', Math.round(y + 13) + 'px'); }
  var bars = [];
  function stuck() { bars.forEach(function (b) { var t = parseFloat(getComputedStyle(b).top) || 0; b.classList.toggle('stuck', window.scrollY > 4 && b.getBoundingClientRect().top <= t + .5); }); }

  function mapPage() {
    var h = $('header.top'), b = $('.brand', h); b.classList.add('hs-card');
    var s = $('.sync .pill', h); if (s) { s.className = 'hs-stat'; var d = $('.dot', s); if (d) d.outerHTML = '<i></i>'; b.insertBefore(s, b.firstChild); }
    var a = $('.sync a', h); if (a) { a.className = 'hs-round'; a.textContent = a.textContent.replace(/^Open /, '').replace(' ↗', ''); }
    /* menu: one pill for each part of the page */
    var nav = mk('nav', 'hs-bar'), row = mk('div', 'hs-pills'); nav.setAttribute('aria-label', 'On this page'); nav.appendChild(row); var links = [];
    var SHORT = { 'Course': 'Map', 'Job board': 'Jobs', 'Cirrus alarms': 'Alarms', 'Sand & materials': 'Sand', 'Drainage plans': 'Plans', 'Bunkers by hole': 'By hole', 'Reported vs fixed': 'Trend' };
    $$('.panel').forEach(function (q) { var t = $('.ph h2', q); if (!t) return; var n = t.textContent.trim(), k = mk('button', '', ''); k.type = 'button'; k.textContent = SHORT[n] || n; k.onclick = function () { var y = q.getBoundingClientRect().top + scrollY - nav.offsetHeight - 6; scrollTo({ top: y, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); }; row.appendChild(k); links.push([q, k]); });
    h.parentNode.insertBefore(nav, h.nextSibling); bars.push(nav);
    var spy = function () { var y = nav.getBoundingClientRect().bottom + 40, cur = null; links.forEach(function (l) { var r = l[0].getBoundingClientRect(); if (r.top <= y && r.bottom > y - 30 && !cur) cur = l; }); links.forEach(function (l) { var on = l === cur; if ((l[1].getAttribute('aria-current') === 'true') !== on) { l[1].setAttribute('aria-current', String(on)); if (on && nav.classList.contains('stuck')) row.scrollTo({ left: l[1].offsetLeft - row.clientWidth / 2 + l[1].offsetWidth / 2, behavior: 'smooth' }); } }); };
    addEventListener('scroll', spy, { passive: true });
    /* the same photo under the drawn course */
    var svg = $('#m2'), busy = false;
    function photo() { if (busy) return; var g = $('g.draw', svg); if (!g || $('image.hs-air', g)) return; try { /* proj: the page's own metres-to-map function; y runs north */
      var a = proj(-699.4, 1982.1), c = proj(1700.6, -387.9), im = document.createElementNS('http://www.w3.org/2000/svg', 'image');
      im.setAttribute('class', 'hs-air'); im.setAttribute('href', '../clip/course_wide.webp?v=24dec'); im.setAttribute('x', a[0]); im.setAttribute('y', a[1]); im.setAttribute('width', c[0] - a[0]); im.setAttribute('height', c[1] - a[1]); im.setAttribute('preserveAspectRatio', 'none');
      busy = true; g.insertBefore(im, g.firstChild); busy = false; } catch (e) { busy = false; } }
    if (svg) { photo(); new MutationObserver(photo).observe(svg, { childList: true, subtree: false }); }
  }
  var DO = {
    map: mapPage,
    grounds: function () { var d = $('header > div'); d.classList.add('hs-card'); var n = $('#chips'), w = mk('div', 'hs-bar'); n.parentNode.insertBefore(w, n); w.appendChild(n); n.classList.add('hs-pills'); n.style.cssText = 'position:static;background:none;margin:0;padding:0'; bars.push(w); },
    stock: function () { wrapCard([$('.top h1')]); var c = $('#chips'), q = $('#q'), m = $('main'); if (!c || !q || !m) return; var w = mk('div', 'hs-bar'), r = mk('div', 'bar'); r.appendChild(q); w.appendChild(r); w.appendChild(c); c.classList.add('hs-pills'); m.insertBefore(w, m.firstChild); bars.push(w); },
    pins: function () { wrapCard([$('.club'), $('main > h1')]); },
    spray: function () { $$('header.top .wrap').forEach(function (w) { wrapCard([$('.when', w), $('h1', w)]); }); if (!$('.hs-card')) wrapCard([$('.when'), $('h1')]); var s = $('#status'); if (s) bars.push(s); },
    bmap: function () { wrapCard([$('.when'), $('h1')]); },
    swp: function () { if (p === 'safety/') H.style.setProperty('--hs-w', '1112px'); var t = $('.top'); if (t) wrapCard([$('.breadcrumb', t), $('.topline', t)]); },
    parts: function () { var d = $('header.top .wrap > div'); if (d) d.classList.add('hs-card'); }
  };
  function go() {
    try { DO[fam](); } catch (e) { if (window.console) console.warn('house look', e); }
    top(); stuck(); addEventListener('scroll', stuck, { passive: true }); addEventListener('resize', function () { top(); stuck(); }); addEventListener('load', top);
    if (window.ResizeObserver) { var ro = new ResizeObserver(top); $$('.hs-card').forEach(function (c) { ro.observe(c); }); }
    if (fam === 'spray') { var mo = new MutationObserver(function () { top(); stuck(); }); $$('#mixView,#dashView').forEach(function (v) { mo.observe(v, { attributes: true, attributeFilter: ['hidden'] }); }); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();
