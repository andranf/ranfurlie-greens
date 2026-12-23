/* Greens Live: map look (v1, 23 Dec 2026). Puts the course behind the page with a pin on every green, turns the header into
   the glass title card and the page into a sheet, the same as the moisture map, clip and Course Ops pages. Styles are the
   MAP LOOK block in automation/greens-look.css. The pins follow the open tab: clip off the last cut, or TurfRad moisture.
   Every figure comes from data.json, the file the page itself reads. If this script fails the page still works without it. */
(function () {
  'use strict';
  var root = document.getElementById('dash-root'), rg = root && root.querySelector('.rg'), head = rg && rg.querySelector('.rg-head'), tabs = rg && rg.querySelector('.rg-tabs'), title = head && head.querySelector('.rg-title');
  if (!rg || !head || !tabs || !title) return;
  // centre of each green, metres on the course frame (moisture/geo2.json); PPG = Members PPG
  var G = {"1":[685,30],"2":[213,138],"3":[42,171],"4":[112,524],"5":[151,177],"6":[289,576],"7":[377,625],"8":[810,565],"9":[851,304],"10":[383,196],"11":[239,190],"12":[344,581],"13":[753,464],"14":[393,543],"15":[485,393],"16":[790,311],"17":[384,356],"18":[824,200],"Practice":[943,150]}, ORDER = Object.keys(G), FRAMED = ['moisture', 'salt', 'fungicides', 'clip'], WET = ['soil', 'turfrad', 'map', 'fairways'];
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], D = null;
  function dm(d) { var p = String(d).slice(0, 10).split('-'); return (+p[2]) + ' ' + MON[+p[1] - 1]; }
  function el(t, c) { var e = document.createElement(t); if (c) e.className = c; return e; }
  var gm = el('div'); gm.id = 'gm'; gm.innerHTML = '<img src="clip/course.webp" alt="" width="1900" height="1370"><div class="pins"></div>';
  var cap = el('p', 'gm-cap'); cap.style.margin = 0; cap.hidden = true; gm.appendChild(cap);
  var top = el('header', 'gm-top'), card = el('div', 'gm-card'), stat = el('p', 'gm-stat'); stat.innerHTML = '<i></i><span>Loading</span>';
  card.appendChild(stat); card.appendChild(title); top.appendChild(card);
  document.body.insertBefore(gm, document.body.firstChild); document.body.insertBefore(top, root);
  rg.insertBefore(tabs, rg.firstChild); rg.insertBefore(head, tabs.nextSibling); document.body.classList.add('gm');
  function tab() { var t = tabs.querySelector('[aria-selected="true"]'); return t ? t.dataset.page : 'today'; }

  function set() {   // what the pins say on this tab: {green: text}, caption
    if (!D) return { v: {}, cap: '' };
    var k = tab(), v = {}, d = '';
    if (WET.indexOf(k) >= 0) {
      (D.turfrad || []).forEach(function (r) { if (r.date > d) d = r.date; });
      (D.turfrad || []).forEach(function (r) { if (r.date === d && G[r.green] && r.moist_mean != null) v[r.green] = Math.round(r.moist_mean) + '%'; });
      return { v: v, cap: d ? 'TurfRad moisture, ' + dm(d) : '', go: 'moisture', c: '#1f6fd6' };
    }
    (D.clips || []).forEach(function (r) { if (r.date > d) d = r.date; });
    (D.clips || []).forEach(function (r) { if (r.date === d && G[r.green]) v[r.green] = Math.round(r.ml_m2); });
    return { v: v, cap: d ? 'Clip, mL/m\u00b2, ' + dm(d) : '', go: 'clip' };
  }
  function draw() {
    var k = tab(), fr = FRAMED.indexOf(k) >= 0; document.body.classList.toggle('gm-frame', fr); document.body.classList.toggle('gm-lead', k === 'today');
    var gt = top.offsetTop + top.offsetHeight; document.documentElement.style.setProperty('--gt', gt + 'px');
    var vw = innerWidth, st = parseFloat(getComputedStyle(root).paddingTop), wide = vw >= 900, y0 = wide ? 0 : gt, y1 = Math.max(st, y0 + 40), cx = wide ? vw * .56 : vw / 2, cy = (y0 + y1 - (wide ? 0 : 36)) / 2;
    var s = wide ? Math.max((y1 - y0) / 760, 900 / 1900) : Math.max(vw / 1040, cy / 750), im = gm.querySelector('img');
    im.style.transform = 'translate(' + (cx - 950 * s).toFixed(1) + 'px,' + (cy - 750 * s).toFixed(1) + 'px) scale(' + s.toFixed(4) + ')';
    if (wide) { im.style.webkitMask = im.style.mask = 'radial-gradient(60% 62% at 50% 55%,#000 72%,transparent)'; } else { im.style.webkitMask = im.style.mask = ''; }
    var box = gm.querySelector('.pins'), q = set(); box.hidden = fr; cap.hidden = fr || !q.cap; cap.textContent = q.cap; cap.style.top = (y1 - 50) + 'px'; if (fr) return;
    var h = ORDER.map(function (g) { var x = q.v[g], n = g === 'Practice' ? 'PPG' : g; return '<button class="pin' + (x != null ? ' on' : '') + '" data-g="' + g + '" aria-label="' + (g === 'Practice' ? 'PPG' : 'Green ' + g) + (x != null ? ', ' + x : '') + '"' + (q.c ? ' style="--pc:' + q.c + '"' : '') + '><i>' + n + '</i>' + (x != null ? '<b>' + x + '</b>' : '') + '</button>'; }).join('');
    if (box.dataset.h !== h) { box.innerHTML = h; box.dataset.h = h; }
    var P = [].map.call(box.children, function (e, i) { var c = G[ORDER[i]], w = e.offsetWidth, z = e.offsetHeight; return { e: e, w: w, z: z, x: cx + (c[0] - 484) * s + (w - z) / 2, y: cy - (c[1] - 345) * s }; });
    for (var n = 0; n < 80; n++) {
      var hit = false;
      for (var i = 0; i < P.length; i++) for (var j = i + 1; j < P.length; j++) {
        var a = P[i], b = P[j], dx = b.x - a.x, dy = b.y - a.y, ox = (a.w + b.w) / 2 + 3 - Math.abs(dx), oy = (a.z + b.z) / 2 + 3 - Math.abs(dy); if (ox <= 0 || oy <= 0) continue; hit = true;
        if (ox < oy) { var m = ox / 2 * (dx < 0 ? -1 : 1); a.x -= m; b.x += m; } else { var u = oy / 2 * (dy < 0 ? -1 : 1); a.y -= u; b.y += u; }
      }
      P.forEach(function (p) { p.x = Math.min(vw - p.w / 2 - 5, Math.max(p.w / 2 + 5, p.x)); p.y = Math.min(y1 - p.z / 2 - 5, Math.max(y0 + p.z / 2 + 6, p.y)); }); if (!hit) break;
    }
    P.forEach(function (p) { p.e.style.transform = 'translate(' + (p.x - p.w / 2).toFixed(1) + 'px,' + (p.y - p.z / 2).toFixed(1) + 'px)'; });
  }
  gm.addEventListener('click', function (e) {
    var b = e.target.closest('.pin'); if (!b) return; var go = set().go, t = document.getElementById('tab-' + go); if (!t) return;
    if (go === 'clip') { var f = document.getElementById('rg-clip-frame'); if (f) f.setAttribute('src', f.dataset.src + '#green-' + b.dataset.g); } t.click();
  });
  /* the menu turns to frosted glass only while it is stuck to the top (24 Dec 2026) */
  (function () { var b = tabs, on = null; if (!b) return; function f() { var s = window.scrollY > 4 && b.getBoundingClientRect().top <= (parseFloat(getComputedStyle(b).top) || 0) + .5; if (s !== on) { on = s; b.classList.toggle('stuck', s); } } addEventListener('scroll', f, { passive: true }); addEventListener('resize', f); f(); })();
  // a new tab starts at its own top, not wherever the last one was scrolled to
  var cur = tab();
  new MutationObserver(function () { var k = tab(); if (k === cur) return; cur = k; var st0 = parseFloat(getComputedStyle(root).paddingTop); draw(); var st = parseFloat(getComputedStyle(root).paddingTop); if (scrollY > st0 - 20) scrollTo(0, Math.max(0, st)); else if (FRAMED.indexOf(k) >= 0) scrollTo(0, 0); }).observe(tabs, { subtree: true, attributes: true, attributeFilter: ['aria-selected'] });
  var rs; addEventListener('resize', function () { clearTimeout(rs); rs = setTimeout(draw, 120); });
  // the lead sentence: drop the ethephon clause when there is no window to give (it read "opens —")
  var lp = null;   // hidden, never removed: the page keeps writing to that field
  function lead() {
    var b = head.querySelector('[data-source="eth_window"]'); if (!b) return;
    if (!lp) { var p = b.previousSibling; if (!p || p.nodeType !== 3 || !/,\s*and the ethephon window\s*opens\s*$/.test(p.nodeValue)) return; lp = { n: p, t: p.nodeValue }; new MutationObserver(lead).observe(b, { childList: true, characterData: true, subtree: true }); }
    var none = /^[\s\u2014-]*$/.test(b.textContent); b.style.display = none ? 'none' : ''; lp.n.nodeValue = none ? lp.t.replace(/,\s*and the ethephon window\s*opens\s*$/, '') : lp.t;
  }
  draw();
  fetch('data.json').then(function (r) { return r.json(); }).then(function (d) {
    D = d; var L = (d.daily || []).slice(-1)[0], bad = document.getElementById('stale-bn');
    var late = bad && !bad.hidden; stat.classList.toggle('late', !!late); stat.lastChild.textContent = (late ? 'Check data' : 'Live') + (L ? ' \u00b7 data to ' + dm(L.date) : '');
    draw(); setTimeout(lead, 1500); setTimeout(lead, 5000);
  }).catch(function () { stat.classList.add('late'); stat.lastChild.textContent = 'Couldn\u2019t load'; });
  addEventListener('load', draw);
})();
