// TurfDog whiteboard from the page itself (1 Jan 2027). Every step here was tried on the live site that day with the testing account on an empty date, then taken off again.
// Paste the whole file into javascript_tool on a signed-in https://turfdog.net/dashboard tab that has finished loading. It only defines TDB; nothing happens until it is called.
// Reads the page only: no keys, cookies or stored sign-ins. Anything over about 40 s must run in the background: see tasks/job-board-to-turfdog.md for the calls.
//   TDB.read(date)            all three shifts as rows [date, slot, job, person, machines, direction, card note, just for them]
//   TDB.want(date, board)     turns rows of the job board's Board tab (its columns, as read) into the same rows, with TurfDog's own job and machine names
//   TDB.same(rows, want)      {ok, missing, extra}: person, job, machines and direction. TDB.notes(rows, want) = card notes that differ
//   TDB.isSet(date)           what is already on TurfDog for that day, any shift: [] = empty
//   TDB.apply(date, want)     fills an EMPTY TurfDog day from `want`. Andy, 1 Jan 2027: "If a TurfDog board is already set, don't edit it please". A day with any card on it is refused and not touched.
//                             gives {ok, rows, noMach}, or {ok:false, set:true}. Check with a fresh load: TDB.check(read rows, rows)
//   TDB.apply(date, want, rows) only to finish a copy this same run started: `rows` = what it put there. Refused if anyone else is on the day by then
window.TDB = (() => {
  const W = ms => new Promise(r => setTimeout(r, ms)), T = e => ((e && e.innerText) || '').replace(/\s+/g, ' ').trim(), K = s => String(s || '').toLowerCase().replace(/[^a-z ]/g, '').replace(/\s+/g, ' ').trim(), J = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const DAY = /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun), /, LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], X = 'M18 6', log = [];
  const btn = () => [...document.querySelectorAll('button')].find(b => DAY.test(T(b))), shown = () => T(btn()), want1 = d => { const x = new Date(d + 'T00:00:00Z'); return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][x.getUTCDay()] + ', ' + LONG[x.getUTCMonth()].slice(0, 3) + ' ' + x.getUTCDate(); };
  const DIR = ['12-6', '7-1', '8-2', '3-9', '10-4', '11-5'], path = b => ((b && b.querySelector('path')) || { getAttribute() { return ''; } }).getAttribute('d') || '', MB = 'button[aria-label="Choose the machine this crew member is using"]', RM = 'button[aria-label="Remove this staff member"]', DRAG = '[aria-roledescription="draggable"]';
  const split = s => String(s || '').replace(/^(Choose|Assign equipment).*$/i, '').split(/\s*,\s*/).filter(Boolean);
  async function go(d) {
    for (let i = 0; i < 20 && !btn(); i++) await W(500); if (shown() === want1(d)) return shown();
    const x = new Date(d + 'T00:00:00Z'), title = LONG[x.getUTCMonth()] + ' ' + x.getUTCFullYear(), grid = () => document.querySelector('[role=grid]'); btn().click(); await W(900); if (!grid()) { btn().click(); await W(900); } if (!grid()) return 'PICKER DID NOT OPEN, still on ' + shown();
    const box = () => { let e = grid(); while (e && !new RegExp('\\b(' + LONG.join('|') + ') \\d{4}\\b').test(T(e))) e = e.parentElement; return e; };
    for (let i = 0; i < 3 && T(box()).indexOf(title) < 0; i++) { const n = [...box().querySelectorAll('button')].filter(b => !T(b)); n[n.length - 1].click(); await W(600); } if (T(box()).indexOf(title) < 0) return 'MONTH NOT FOUND, still on ' + shown();
    const B = [...grid().querySelectorAll('button')].filter(b => /^\d+$/.test(T(b))), one = B.findIndex(b => T(b) === '1'); B[one + x.getUTCDate() - 1].click(); await W(3500); return shown();
  }
  async function shift(n) { const q = () => document.querySelector('button[aria-label="Shift ' + n + '"]'); for (let i = 0; i < 10 && !q(); i++) await W(400); if (!/\bbg-primary\b/.test(q().className)) { q().click(); await W(3500); } else await W(600); }
  const box = job => { const h = [...document.querySelectorAll('h3')].find(x => T(x) === job); let c = h; while (c && !(c.querySelector('button') && path(c.querySelector('button')).indexOf(X) === 0)) c = c.parentElement; return c; };
  function cards() { const o = new Map(); document.querySelectorAll(MB).forEach(b => { const chip = b.closest(DRAG) || b.parentElement, h = (() => { let c = chip.parentElement; while (c && !c.querySelector('h3')) c = c.parentElement; return c && c.querySelector('h3'); })(); if (!h) return; const c = box(T(h)); if (!o.has(c)) o.set(c, []); o.get(c).push({ chip, b, name: T(chip.querySelector('p')).replace(/^[^A-Za-z]+/, '') }); }); return o; }
  const on = name => { let z = null; cards().forEach((l, c) => l.forEach(q => { if (K(q.name) === K(name)) z = { ...q, c, job: T(c.querySelector('h3')) }; })); return z; };
  const dirOf = c => { const b = [...c.querySelectorAll('button[aria-label^="Edit mow direction"]')][0], m = b && /(\d+)\u00b0/.exec(b.getAttribute('aria-label')); return m ? DIR[(+m[1] % 180) / 30] || '' : ''; };
  const noteBox = c => { const d = [...c.querySelectorAll('button')].find(b => T(b) === 'Delete'); if (!d) return null; let p = d.parentElement; while (p && p !== c && ![...p.querySelectorAll('button')].some(b => T(b) === 'Edit')) p = p.parentElement; return p === c ? null : p.parentElement; };   /* from Delete outwards: the mow direction button also says Edit */
  const noteOf = c => { const p = noteBox(c); if (!p) return ''; const k = [...p.querySelectorAll('div,p,span')].filter(x => !x.children.length && T(x) && !/^(edit|delete|today only|saved to this task)$/i.test(T(x))).sort((a, b) => T(b).length - T(a).length)[0]; return k ? k.innerText.trim() : ''; };
  const look = (d, n) => { const rows = []; cards().forEach((l, c) => l.forEach(q => { const per = q.chip.querySelector('button[aria-label^="Edit note for"]'); rows.push([d, String(n), T(c.querySelector('h3')), q.name, split(q.b.getAttribute('title')).join(', '), dirOf(c), noteOf(c), per ? per.getAttribute('title') || '' : '']); })); return rows; };
  /* directions and notes come in after the cards do (seen 1 Jan 2027: a saved direction read as blank on a fresh load), so look until three readings in a row agree */
  async function settled(d, n) { let a = '', same = 0, r = []; for (let i = 0; i < 12 && same < 2; i++) { r = look(d, n); const b = JSON.stringify(r); same = b === a ? same + 1 : 0; a = b; if (same < 2) await W(1300); } return r; }
  async function read(d) {
    const got = await go(d); if (got !== want1(d)) return { error: 'asked for ' + want1(d) + ', page shows ' + got }; const rows = [];
    for (const n of [1, 2, 3]) { await shift(n); rows.push(...await settled(d, n)); }
    await shift(1); return { day: shown(), rows };
  }
  /* our job names that TurfDog calls something else. Anything else it doesn't have goes on "Misc Course Management" with its own name on the first line of the note */
  const NAMES = { bunkerrepairs: 'Bunker Refurbishment', irrigationrepairs: 'Irrigation', groundsjobs: 'Facilities & Repairs', drainageworks: 'Drainage Works' };
  async function tasks() { const b = [...document.querySelectorAll('button')].find(x => /^(\d+ )?Tasks?$/i.test(T(x))); b.click(); await W(1500); const i = document.querySelector('input[placeholder="Search tasks..."]'); let p = i; for (let k = 0; k < 8 && p && p.querySelectorAll('p.font-medium').length < 20; k++) p = p.parentElement; const a = p ? [...p.querySelectorAll('p.font-medium')].map(e => e.textContent.trim()) : []; const x = document.querySelector('button[aria-label="Close the task selector"]'); x && x.click(); await W(600); return a; }
  /* our full name -> the name TurfDog uses (Nicholas / Nick, Samuel / Sam): same surname and the same first two letters, and only if one person fits. No fit = our own name, which then shows up as missing */
  function who(name) { const all = [...new Set([...document.querySelectorAll(DRAG)].map(e => T(e.querySelector('p')).replace(/^[^A-Za-z]+/, '')).filter(Boolean))], k = K(name).split(' '), hit = all.filter(n => K(n) === K(name)); if (hit.length) return hit[0]; const f = all.filter(n => { const q = K(n).split(' '); return q.length > 1 && q.slice(1).join(' ') === k.slice(1).join(' ') && q[0].slice(0, 2) === k[0].slice(0, 2); }); return f.length === 1 ? f[0] : name; }
  async function want(d, board) {
    const list = await tasks(); if (list.length < 50) return { error: 'task list not read (' + list.length + ')' }; const key = {}; list.forEach(n => { key[J(n)] = key[J(n)] || n; }); const C = {}, rows = [];
    board.filter(r => r[0] === d).forEach(r => { const slot = { '1st job': '1', '2nd job': '2', Afternoon: '3' }[r[1]] || '1', own = r[2], td = key[J(own)] || NAMES[J(own)] || (/^spray/i.test(own) ? 'Spray Selected Areas' : 'Misc Course Management'), k = slot + '|' + td, c = C[k] = C[k] || { slot, td, dir: r[6] || '', cards: {}, per: [] }; c.cards[r[11]] = [J(td) === J(own) ? '' : own, r[7] || ''].filter(Boolean).join('\n'); if (r[14]) c.per.push(r[4].split(' ')[0] + ': ' + r[14]); if (r[4]) rows.push([d, slot, td, who(r[4]), r[13] || '', c, '']); });
    const mow = Object.values(C).find(c => /^Mow Greens$/i.test(c.td) && c.dir); if (mow) Object.values(C).forEach(c => { if (/roll greens/i.test(c.td) && !c.dir) c.dir = mow.dir; });   /* the crew's rolling cards carry the mowing direction (boards of 1 and 2 Jan 2027) */
    return rows.map(r => { const c = r[5]; return [r[0], r[1], r[2], r[3], r[4], c.dir, Object.values(c.cards).concat(c.per).filter(Boolean).join('\n'), '']; });
  }
  const key = r => [r[1], K(r[3]), J(r[2]), split(r[4]).sort().join('+').toLowerCase(), r[5] || ''].join(' | ');
  const same = (rows, w) => { const a = rows.map(key), b = w.map(key); return { ok: a.slice().sort().join('\n') === b.slice().sort().join('\n'), missing: b.filter(x => a.indexOf(x) < 0), extra: a.filter(x => b.indexOf(x) < 0) }; };
  const notes = (rows, w) => { const f = a => { const o = {}; a.forEach(r => { o[r[1] + '|' + J(r[2])] = J(r[6]); }); return o; }, a = f(rows), b = f(w); return Object.keys(b).filter(k => a[k] !== b[k]); };
  async function add(n) { if (box(n)) return 'there'; const b = [...document.querySelectorAll('button')].find(x => /^(\d+ )?Tasks?$/i.test(T(x))); b.click(); await W(1500); const row = [...document.querySelectorAll('p.font-medium')].find(e => e.textContent.trim() === n && e.closest('div.cursor-pointer')); if (row) { row.closest('div.cursor-pointer').click(); await W(900); } const x = document.querySelector('button[aria-label="Close the task selector"]'); x && x.click(); await W(700); return box(n) ? 'added' : 'NOT ADDED'; }
  async function dir(d) {
    const dl = [...document.querySelectorAll('[role=dialog]')].find(x => /Mow Direction/i.test(T(x))); if (!dl) return 'no dialog'; if (!d) { [...dl.querySelectorAll('button')].find(b => T(b) === 'Skip').click(); await W(2200); return 'skipped'; }
    const s = [...dl.querySelectorAll('svg')].sort((a, b) => b.getBoundingClientRect().width - a.getBoundingClientRect().width)[0], r = s.getBoundingClientRect(), g = (+d.split('-')[1] % 12) * 30 % 180, a = g * Math.PI / 180, x = r.x + r.width / 2 + Math.sin(a) * r.width * .36, y = r.y + r.height / 2 - Math.cos(a) * r.height * .36;
    for (const t of ['mousedown', 'mouseup', 'click']) s.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, clientX: x, clientY: y })); await W(700); const say = (/Direction: ?(\d+)/.exec(T(dl)) || [])[1]; if (say === undefined || +say % 180 !== g) return 'CLOCK SAYS ' + say + ', wanted ' + g; [...dl.querySelectorAll('button')].find(b => /^(Set|Update|Save) ?Direction|^Save$/i.test(T(b))).click(); await W(2500); return 'set';
  }
  async function assign(name, job, d) {
    const P = [...document.querySelectorAll(DRAG)].filter(e => K(T(e.querySelector('p'))) === K(name)); if (!P.length) return 'NO STAFF ROW'; const chip = P.find(e => !e.querySelector(MB)) || P[0], h = [...document.querySelectorAll('h3')].find(x => T(x) === job); if (!h) return 'NO CARD';
    h.scrollIntoView({ block: 'center' }); await W(350); const g = chip.querySelector('p').getBoundingClientRect(), b = h.getBoundingClientRect(), x0 = g.x + Math.min(g.width / 2, 30), y0 = g.y + g.height / 2, x1 = b.x + 60, y1 = b.y + b.height + 14;
    const ev = (t, el, x, y, bt) => el.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, composed: true, pointerId: 1, isPrimary: true, pointerType: 'mouse', button: t === 'pointermove' ? -1 : 0, buttons: bt, clientX: x, clientY: y }));
    ev('pointerdown', chip, x0, y0, 1); await W(120); for (let i = 1; i <= 14; i++) { ev('pointermove', document, x0 + (x1 - x0) * i / 14, y0 + (y1 - y0) * i / 14, 1); await W(40); } await W(250);
    const ring = [...document.querySelectorAll('.ring-2')].some(e => T(e.querySelector('h3') || e).indexOf(job) === 0); if (!ring) { ev('pointermove', document, x0, y0, 1); await W(200); ev('pointerup', document, x0, y0, 0); await W(800); return 'WOULD HAVE DROPPED ON THE WRONG CARD, put back'; }
    ev('pointerup', document, x1, y1, 0); await W(2500); await dir(d); const z = on(name); return z && z.job === job ? 'on' : 'DID NOT LAND';
  }
  async function mach(name, list) {
    const z = () => on(name); if (!z()) return { now: [], miss: list }; const has = () => split(z().b.getAttribute('title')), opts = () => [...document.querySelectorAll('[data-radix-popper-content-wrapper] [role=option]')], miss = [];
    for (const n of [...has().filter(x => !list.includes(x)), ...list.filter(x => !has().includes(x))]) { for (let i = 0; i < 3 && !opts().length; i++) { z().b.click(); await W(1500); } const o = opts().find(e => e.innerText.split('\n')[0].trim() === n); if (!o) { miss.push(n); continue; } o.click(); await W(1500); } if (opts().length) { z().b.click(); await W(700); } return { now: has(), miss };
  }
  async function note(job, txt) {
    const c = box(job), q = () => [...c.querySelectorAll('textarea')].find(t => /notes for this task/i.test(t.placeholder)); if (!c) return 'NO CARD'; if (!q()) { const b = [...c.querySelectorAll('button')].filter(x => /^M15 2H6/.test(path(x))).pop(); if (!b) return 'NO NOTE BUTTON'; b.click(); await W(1200); } const ta = q(); if (!ta) return 'NOTE BOX DID NOT OPEN';
    const keep = [...c.querySelectorAll('input[type=checkbox],[role=checkbox]')].find(x => /Save note to this task/i.test(T(x.closest('label') || x.parentElement))), ticked = () => keep && (keep.checked || keep.getAttribute('data-state') === 'checked'); if (ticked()) { keep.click(); await W(500); if (ticked()) return 'COULD NOT UNTICK "save to this task", note left alone'; }   // today only: a saved note would turn up on that job every day after
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(ta, txt); for (const e of ['input', 'change']) ta.dispatchEvent(new Event(e, { bubbles: true })); await W(500); [...c.querySelectorAll('button')].find(b => T(b) === 'Done').click(); await W(1800); return 'noted';
  }
  async function unnote(job) { const c = box(job), b = c && [...c.querySelectorAll('button')].find(x => T(x) === 'Delete'); if (!b) return 'no note'; if (!/Today only/i.test(T(noteBox(c)))) return 'saved note, left'; b.click(); await W(1500); return noteOf(box(job)) ? 'NOTE STILL THERE' : 'note off'; }
  async function off(job) { const c = box(job); if (!c) return 'not there'; if (c.querySelector(RM)) return 'still has people on it, left'; c.querySelector('button').click(); await W(1200); return box(job) ? 'still there' : 'removed'; }
  async function isSet(d) { const got = await go(d); if (got !== want1(d)) return ['page shows ' + got]; const o = []; for (const n of [1, 2, 3]) { await shift(n); const r = await settled(d, n); r.forEach(q => o.push([String(n), q[2], q[3]])); [...document.querySelectorAll('h3')].map(T).filter(j => !/^(Calendar Events|Notes|Course Map|Available Staff)$/.test(j) && box(j) && !r.some(q => q[2] === j)).forEach(j => o.push([String(n), j, ''])); } await shift(1); return o; }
  async function apply(d, w, last) {
    log.length = 0; const say = (...a) => log.push(a.join(' ')), there = await isSet(d), fin = [], kept = [], noMach = []; if (/^page shows/.test(there[0])) return { ok: false, stop: there[0] };
    if (there.length && !(last && last.length && there.every(t => !t[2] || last.some(r => r[1] === t[0] && K(r[3]) === K(t[2]))))) return { ok: false, set: true, stop: 'TurfDog already has a board for this day: left alone', there }; last = last || [];
    for (const n of ['1', '2', '3']) {
      const R = w.filter(r => r[1] === n), P = last.filter(r => r[1] === n); await shift(+n); await settled(d, n); const before = [...cards().keys()].map(c => T(c.querySelector('h3'))); if (!R.length && !before.length) continue; const jobs = [...new Set(R.map(r => r[2]))], miss = {};
      for (const j of jobs) { const a = await add(j); if (a !== 'there') say(n, j, a); if (a === 'NOT ADDED') return { ok: false, stop: j + ' could not be added' }; }
      for (const r of R) { const z = on(r[3]); if (!z || z.job !== r[2]) { let a = await assign(r[3], r[2], r[5]); if (/WRONG CARD|DID NOT/.test(a)) a += ', again: ' + await assign(r[3], r[2], r[5]); say(n, r[3], '->', r[2], a); } }
      for (const r of R) { const m = await mach(r[3], split(r[4])); if (m.miss.length) { miss[r[3]] = m.miss; noMach.push(r[3] + ': ' + m.miss.join(', ')); say(n, r[3], 'not offered:', m.miss.join(', ')); } }
      const mine = R.map(r => K(r[3])), was = P.map(r => K(r[3])); for (let i = 0; i < 25; i++) { let x = null; cards().forEach(l => l.forEach(q => { const k = K(q.name); if (mine.indexOf(k) < 0 && was.indexOf(k) >= 0) x = q; })); if (!x) break; say(n, 'off:', x.name); x.chip.querySelector(RM).click(); await W(1800); }
      cards().forEach((l, c) => l.forEach(q => { if (mine.indexOf(K(q.name)) < 0) kept.push([d, n, T(c.querySelector('h3')), q.name]); }));
      for (const j of jobs) {
        const r = R.find(q => q[2] === j), c = box(j), extra = R.filter(q => q[2] === j && miss[q[3]]).map(q => q[3].split(' ')[0] + ' uses ' + miss[q[3]].join(' and ')), txt = [r[6], ...extra].filter(Boolean).join('\n');
        if (r[5] && dirOf(c) !== r[5]) { const b = c.querySelector('button[aria-label*="mow direction" i]'); if (b) { b.click(); await W(1500); say(n, j, 'direction', await dir(r[5])); } }
        if (txt && J(noteOf(box(j))) !== J(txt)) say(n, j, 'note', await note(j, txt)); else if (!txt && noteOf(box(j)) && P.some(q => q[2] === j && q[6])) say(n, j, await unnote(j));
        R.filter(q => q[2] === j).forEach(q => fin.push([q[0], n, j, q[3], split(q[4]).filter(m => (miss[q[3]] || []).indexOf(m) < 0).join(', '), q[5], txt, '']));
      }
      for (const j of before) if (jobs.indexOf(j) < 0 && box(j) && !box(j).querySelector(RM)) say(n, 'card', j, await off(j));
    }
    return { ok: true, rows: fin, kept, noMach };
  }
  const check = (rows, fin, kept) => { const k = (kept || []).map(r => r[1] + '|' + K(r[3])), a = rows.filter(r => k.indexOf(r[1] + '|' + K(r[3])) < 0).map(r => fin.some(f => f[1] === r[1] && J(f[2]) === J(r[2]) && !f[5]) ? [...r.slice(0, 5), '', ...r.slice(6)] : r), z = same(a, fin), n = notes(a, fin).filter(q => fin.some(r => r[1] + '|' + J(r[2]) === q && r[6])); return { ok: z.ok && !n.length, missing: z.missing, extra: z.extra, notes: n }; };
  /* run something long without the 45 s limit: TDB.bg('apply', d, w), then look at TDB.res.apply until it is filled */
  const res = {}; function bg(f, ...a) { res[f] = null; api[f](...a).then(r => { res[f] = r || {}; }).catch(e => { res[f] = { error: String(e && e.stack || e).slice(0, 400) }; }); return 'started'; }
  const api = { go, read, isSet, who, want, same, notes, check, apply, tasks, add, assign, mach, dir, note, unnote, off, on, cards, shift, shown, log, res, bg }; return api;
})(); 'TDB ready';
