/**
 * Ranfurlie job board - backend for andranf.github.io/ranfurlie-greens/board/ (31 Dec 2026).
 *
 * Lives in its OWN file in the "Ranfurlie Safety" Apps Script project, BELOW every other file: it wraps doGet/doPost and passes every other
 * action straight through unchanged. Everything goes in its own Google Sheet, "Ranfurlie Job Board", private to Andy. Photos go in a Drive folder of the same name.
 *
 *   POST jbLogin {code}             passcode in, token and role out (office = builds the board, crew = sees it, ticks jobs, leaves notes)
 *   POST jbData  {token,from,to,rev,lrev}   the board between two dates, and the lists (crew, machines, jobs, SWPs) when they have changed
 *   POST jbSave  {token,who,items}  cards, days, leave and machine sign-offs (office); ticks, notes, pre-starts and machine faults (crew)
 *   POST jbPhoto {token,who,card,data}      a photo on a note      POST jbPic {token,id}   that photo back
 *   POST jbSeed  {...}              fills the People, Machines and Jobs tabs once. Does nothing when they already hold anything
 *
 * Log (cards, days, ticks, notes) and Standing (leave, machines out of action) are ADD ONLY: a change is a new row, the newest row for an ID counts, nothing here deletes one.
 * The Board tab is a plain copy of what is out to the crew, yesterday to a week ahead, for scheduled tasks to read. It is rewritten on every change: never type in it.
 * Checklists = the pre-start questions, edited in the sheet. Leave, Day info, On TurfDog and TurfDog copies are written by scheduled tasks. Faults and Hours are
 * written here. A pre-start also goes in the safety register's Pre-starts tab, next to the TurfDog ones.
 * Manual runs from the editor: jbSetup (makes the sheet and anything missing), jbSelfTest (checks the routing, writes nothing).
 * Notes: Turf Data tasks/job-board.md
 */
const JB_HEAD = {
  Board: ['Date', 'Slot', 'Job', 'Area', 'Person', 'Machines', 'Direction', 'Instructions', 'Start', 'Finish', 'Out to crew', 'Card ID', 'Version', 'TurfDog machines', 'Just for them'],
  Log: ['Changed at', 'Saved at', 'Kind', 'ID', 'Who', 'Date', 'Data', 'Client ID', 'Device', 'Test'],
  Standing: ['Changed at', 'Saved at', 'Kind', 'ID', 'Who', 'Date', 'Data', 'Client ID', 'Device', 'Test'],
  People: ['Name', 'Short name', 'Colour', 'Usual job', 'Usual machines', 'Days in (1 = Mon)', 'Standing job', 'Order'],
  Machines: ['Machine', 'Short name', 'Group', 'SWP', 'Also called', 'On the board'],
  Jobs: ['Job', 'Area', 'Group', 'Usual machines', 'Usual crew', 'Mon %', 'Tue %', 'Wed %', 'Thu %', 'Fri %', 'Sat %', 'Sun %', 'Who has done it', 'Usual note', 'Flags', 'On the list'],
  Settings: ['Setting', 'Value', 'What it does'],
  Checklists: ['Checklist', 'Machines', 'Checks (one a line, ! at the start makes it a warning in bold)', 'In use'],
  Leave: ['Name', 'First day', 'Last day', 'Kind', 'Read at'],
  'Day info': ['Date', 'Tees and first times', 'Comp', 'Read at'],
  'On TurfDog': ['Date', 'Slot', 'Job', 'Person', 'Machines', 'Direction', 'Instructions', 'Read at'],
  'TurfDog copies': ['Copied at', 'Date', 'Version', 'Result', 'Note'],
  Faults: ['Reported at', 'Fault ID', 'Machine', 'Fault', 'Safe to use', 'Reported by', 'State', 'Posted in #machinery'],
  Hours: ['Month', 'Job', 'Area', 'Hours', 'Days', 'Person-jobs', 'With times']
};
const JB_KIND = { card: /^C[A-Z0-9]{5,24}$/, day: /^D\d{4}-\d{2}-\d{2}$/, away: /^A[A-Z0-9]{5,24}$/, mach: /^K.{2,80}$/, tick: /^TC[A-Z0-9]{5,24}\|.{2,60}$/, msg: /^M[A-Z0-9]{5,24}$/,
  pre: /^P\d{4}-\d{2}-\d{2}\|.{2,60}\|.{2,60}$/, flt: /^F[A-Z0-9]{5,24}$/, okd: /^O.{2,60}\|[A-Z]{3}-\d+$/ };
const JB_CREW = { tick: 1, msg: 1, pre: 1, flt: 1 }, JB_LOG = { card: 1, day: 1, tick: 1, msg: 1, pre: 1 }, JB_MAX = 20000;

/* ---- routing: wrap doGet / doPost (nothing else changes) ---- */
(function () {
  const g = globalThis, prevPost = g.doPost;
  if (typeof prevPost !== 'function') return;
  const act = { jbLogin: b => jbLogin_(b), jbData: b => jbData_(b), jbSave: b => jbSave_(b), jbPhoto: b => jbPhoto_(b), jbPic: b => jbPic_(b), jbSeed: b => jbSeed_(b) };
  g.doPost = function (e) {
    let b = null;
    try { b = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (err) { b = null; }
    if (b && typeof b.action === 'string' && Object.prototype.hasOwnProperty.call(act, b.action)) {
      try {
        if (b.action !== 'jbLogin' && b.action !== 'jbSeed') { b.role = jbRole_(b.token); if (!b.role) return json_({ ok: false, locked: true, error: 'Put the passcode in again.' }); }
        return json_(act[b.action](b));
      } catch (err) { return json_({ ok: false, error: msg_(err) }); }
    }
    return prevPost(e);
  };
})();

/* ---- the sheet, the folder, the settings ---- */
let JB_BOOK_ = null;
const jbProp_ = (k, v) => { const p = PropertiesService.getScriptProperties(); if (v === undefined) return p.getProperty('JB_' + k); p.setProperty('JB_' + k, v); return v; };
function jbBook_() { if (JB_BOOK_) return JB_BOOK_; const id = jbProp_('SHEET_ID'); if (!id) throw new Error('The job board sheet has not been set up.'); return (JB_BOOK_ = SpreadsheetApp.openById(id)); }
function jbTab_(n) { const s = jbBook_().getSheetByName(n); if (!s) throw new Error('The job board sheet is missing its ' + n + ' tab.'); return s; }
const jbNow_ = () => Utilities.formatDate(new Date(), TZ, "yyyy-MM-dd'T'HH:mm:ssXXX");
const jbDay_ = n => Utilities.formatDate(new Date(Date.now() + (n || 0) * 864e5), TZ, 'yyyy-MM-dd');
function jbText_(v, n) { const s = String(v == null ? '' : v).replace(/[\u0000-\u0008\u000b-\u001f]+/g, ' ').trim().slice(0, n || 300); return /^[=+\-@]/.test(s) ? "'" + s : s; }
function jbCode_() { const w = ['mower', 'bunker', 'fairway', 'roller', 'wedge', 'divot', 'collar', 'rough', 'marker', 'couch'], r = Utilities.getUuid().replace(/-/g, ''); return w[parseInt(r.slice(0, 6), 16) % w.length] + String(1000 + parseInt(r.slice(6, 14), 16) % 9000); }

function jbSetup() {
  let id = jbProp_('SHEET_ID'), ss;
  if (id) ss = SpreadsheetApp.openById(id);
  else { ss = SpreadsheetApp.create('Ranfurlie Job Board'); jbProp_('SHEET_ID', ss.getId()); }
  JB_BOOK_ = ss;
  Object.keys(JB_HEAD).forEach(n => {
    let sh = ss.getSheetByName(n); if (!sh) sh = ss.insertSheet(n, ss.getSheets().length);
    const h = JB_HEAD[n];
    if (sh.getLastRow() === 0) { sh.getRange(1, 1, sh.getMaxRows(), h.length).setNumberFormat('@'); sh.getRange(1, 1, 1, h.length).setValues([h]).setFontWeight('bold').setBackground('#dfe9dd'); sh.setFrozenRows(1); }
    else if (sh.getLastColumn() < h.length) { sh.getRange(1, 1, sh.getMaxRows(), h.length).setNumberFormat('@'); sh.getRange(1, 1, 1, h.length).setValues([h]).setFontWeight('bold').setBackground('#dfe9dd'); }   /* a column added since */
  });
  const d = ss.getSheetByName('Sheet1'); if (d && ss.getSheets().length > 1) ss.deleteSheet(d);
  const st = ss.getSheetByName('Settings'), have = {}; if (st.getLastRow() > 1) st.getRange(2, 1, st.getLastRow() - 1, 1).getValues().forEach(r => { have[r[0]] = 1; });
  [['Board passcode', jbCode_(), 'Lets someone build and change the board. For Andy, Ben and Neil. Change it here and every phone using it has to put the new one in.'],
   ['Crew passcode', jbCode_(), 'Lets the crew see the board, tick jobs and leave notes. The crew passcode for the spray sheets works here too.'],
   ['Can build the board', '', 'Names that can build and change the board, separated by commas, spelt the same as the Staff tab of the safety register.'],
   ['Pre-start gate', 'warn', 'warn = a pre-start opens for everyone and says what is missing. block = it stays shut until the SWP is signed AND a supervisor has signed them off on that machine.']
  ].forEach(r => { if (!have[r[0]]) st.appendRow(r); });
  st.setColumnWidth(1, 170); st.setColumnWidth(2, 380); st.setColumnWidth(3, 620);
  if (!jbProp_('SECRET')) jbProp_('SECRET', Utilities.getUuid() + Utilities.getUuid());
  Logger.log('Ready. Sheet ' + ss.getUrl());
}
function jbSettings_() { const o = {}; jbTab_('Settings').getDataRange().getValues().slice(1).forEach(r => { o[r[0]] = String(r[1] == null ? '' : r[1]).trim(); }); return o; }
function jbSelfTest() {
  const g = JSON.parse(doGet({ parameter: { action: 'ping' } }).getContent()), q = a => JSON.parse(doPost({ postData: { contents: JSON.stringify(a) } }).getContent());
  const n = q({ action: 'jbData', token: 'x' }), s = q({ action: 'ssData', token: 'x' }), L = jbLists_(true), t = jbRead_(jbDay_(-14), jbDay_(14), false);
  Logger.log('ping ok=' + g.ok + ' | locked without a passcode=' + (n.locked === true) + ' | spray sheets still answer=' + (s.locked === true) + ' | crew ' + L.people.length + ', machines ' + L.machines.length + ', jobs ' + L.jobs.length + ', SWP rows ' + Object.keys(L.swp).length + ' | on the board now: ' + Object.keys(t).length);
}

/* ---- passcodes ---- */
function jbSign_(role, code) { return role + '.' + Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature('jb|' + role + '|' + code, jbProp_('SECRET'))).replace(/=+$/, ''); }
function jbRole_(t) {
  if (typeof t !== 'string' || t.length < 20) return '';
  const s = jbSettings_();
  if (s['Board passcode'] && t === jbSign_('office', s['Board passcode'])) return 'office';
  if (s['Crew passcode'] && t === jbSign_('crew', s['Crew passcode'])) return 'crew';
  try { return ssRole_(t) ? 'crew' : ''; } catch (e) { return ''; }   /* a phone already signed in to the spray sheets gets in as crew */
}
function jbLogin_(b) {
  const c = CacheService.getScriptCache(), n = Number(c.get('jb_tries') || 0);
  if (n >= 25) throw new Error('Too many tries. Wait 10 minutes.');
  const s = jbSettings_(), code = String(b.code || '').trim().toLowerCase(), is = v => !!v && code === String(v).toLowerCase();
  let spray = ''; try { spray = ssSettings_()['Crew passcode']; } catch (e) { }
  const role = is(s['Board passcode']) ? 'office' : is(s['Crew passcode']) || is(spray) ? 'crew' : '';
  if (!role) { c.put('jb_tries', String(n + 1), 600); throw new Error("That passcode isn't right."); }
  return { ok: true, role: role, token: jbSign_(role, s[role === 'office' ? 'Board passcode' : 'Crew passcode']) };
}

/* ---- read ---- */
function jbRead_(from, to, test) {   /* newest row per ID: the log between two dates, and all of the standing list */
  const o = {}, w = JB_HEAD.Log.length, take = r => {
    const d = String(r[5]); if (d && (d < from || d > to)) return; if ((String(r[9]) === 'Yes') !== !!test) return;
    const id = String(r[3]), ts = Number(r[0]) || 0; if (!id || (o[id] && o[id].ts > ts)) return;
    o[id] = { id: id, kind: String(r[2]), ts: ts, who: String(r[4]), at: String(r[1]), raw: String(r[6]) };
  };
  const st = jbTab_('Standing'), sl = st.getLastRow(); if (sl > 1) st.getRange(2, 1, sl - 1, w).getValues().forEach(take);
  const sh = jbTab_('Log'), last = sh.getLastRow();
  if (last > 1) {
    const D = sh.getRange(2, 6, last - 1, 1).getValues(); let a = -1, z = -1;
    for (let i = 0; i < D.length; i++) { const d = String(D[i][0]); if (d >= from && d <= to) { if (a < 0) a = i; z = i; } }
    if (a >= 0) sh.getRange(2 + a, 1, z - a + 1, w).getValues().forEach(take);
  }
  Object.keys(o).forEach(k => { try { o[k].d = JSON.parse(o[k].raw); } catch (e) { delete o[k]; return; } delete o[k].raw; });
  return o;
}
function jbCsv_(v) { return String(v || '').split(',').map(x => x.trim()).filter(Boolean); }
function jbLists_(fresh) {   /* crew, machines, jobs, SWP sign-offs. Kept for 10 minutes */
  const c = CacheService.getScriptCache(); if (!fresh) { try { const k = c.get('jb_lists'); if (k) return JSON.parse(k); } catch (e) { } }
  const rows = n => { const v = jbTab_(n).getDataRange().getValues(); return v.slice(1).filter(r => r[0]); };
  const extra = {}; rows('People').forEach(r => { extra[String(r[0]).trim()] = r; });
  let staff = []; try { staff = read_(TAB.STAFF).rows.filter(r => isActive_(r) && !isGuest_(r)).map(r => ({ n: String(r.Name).trim(), role: String(r.Role || '').trim() })); } catch (e) { }
  if (!staff.length) staff = Object.keys(extra).map(n => ({ n: n, role: '' }));
  const people = staff.map((s, i) => { const r = extra[s.n] || []; return { n: s.n, k: String(r[1] || s.n.split(' ')[0]), c: String(r[2] || '#8e8e93'), role: s.role, job: String(r[3] || ''), m: jbCsv_(r[4]), days: r.length ? String(r[5] == null ? '' : r[5]) || '0' : '12345', fixed: /^y/i.test(String(r[6] || '')) ? 1 : 0, o: Number(r[7]) || 50 + i }; }).sort((a, b) => a.o - b.o);
  const machines = rows('Machines').filter(r => !/^n/i.test(String(r[5]))).map(r => ({ n: String(r[0]).trim(), k: String(r[1] || r[0]).trim(), g: String(r[2] || ''), swp: String(r[3] || '').trim(), also: jbCsv_(r[4]) }));
  const jobs = rows('Jobs').filter(r => !/^n/i.test(String(r[15]))).map(r => { const who = {}; jbCsv_(r[12]).forEach(x => { const m = /^(.*\S)\s+(\d+)$/.exec(x); if (m) who[m[1]] = Number(m[2]); }); return { n: String(r[0]).trim(), area: String(r[1] || ''), g: String(r[2] || ''), m: jbCsv_(r[3]), crew: Number(r[4]) || 1, wk: [5, 6, 7, 8, 9, 10, 11].map(i => Number(r[i]) || 0), who: who, note: String(r[13] || ''), f: String(r[14] || '') }; });
  const swp = {}, names = {};
  try {   /* the safety register's Matrix: a tick is signed, "Sign by" is not due yet, OVERDUE is overdue, blank means nobody has asked them to */
    const v = sheet_(TAB.MATRIX).getDataRange().getValues(), h = v[0].map(String), need = {}; machines.forEach(m => { if (m.swp) need[m.swp] = 1; });
    h.forEach((x, j) => { if (need[x]) names[x] = String((v[1] || [])[j] || ''); });
    v.slice(2).forEach(r => { const o = {}; h.forEach((x, j) => { if (!need[x]) return; const s = String(r[j] || ''); o[x] = /^\u2713/.test(s) ? 'ok' : /^OVERDUE/i.test(s) ? 'no' : /^Sign by/i.test(s) ? 'due' : 'none'; }); swp[String(r[0]).trim()] = o; });
  } catch (e) { }
  machines.forEach(m => { if (m.swp && names[m.swp]) m.type = names[m.swp]; });
  const set = jbSettings_();
  let lists = []; try { lists = rows('Checklists').filter(r => !/^n/i.test(String(r[3]))).map(r => ({ n: String(r[0]).trim(), m: jbCsv_(r[1]), c: String(r[2] || '').split('\n').map(x => x.trim()).filter(Boolean) })).filter(x => x.c.length); } catch (e) { }
  const out = { people: people, machines: machines, jobs: jobs, swp: swp, can: jbCsv_(set['Can build the board']), lists: lists, gate: /^block/i.test(set['Pre-start gate'] || '') ? 'block' : 'warn' };
  out.v = Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(JSON.stringify(out), 'v')).slice(0, 12);
  try { c.put('jb_lists', JSON.stringify(out), 600); } catch (e) { }
  return out;
}
function jbPre_() {   /* pre-starts already done today, from the safety register: TurfDog's, and the ones done here */
  const c = CacheService.getScriptCache(); try { const k = c.get('jb_pre'); if (k) return JSON.parse(k); } catch (e) { }
  const o = [], day = jbDay_(0);
  try { const sh = sheet_(TAB.PRESTARTS), last = sh.getLastRow(), n = Math.min(80, last - 1); if (n > 0) sh.getRange(last - n + 1, 1, n, 6).getValues().forEach(r => { const at = r[0] instanceof Date ? Utilities.formatDate(r[0], TZ, 'yyyy-MM-dd HH:mm') : String(r[0]); if (at.slice(0, 10) === day) o.push([String(r[1]), String(r[2]), at.slice(11, 16), r[5] ? 1 : 0]); }); } catch (e) { }
  try { c.put('jb_pre', JSON.stringify(o), 120); } catch (e) { }
  return o;
}
function jbSheets_(from, to, test) {   /* issued spray sheets in the window */
  try {
    const o = ssRows_(test); return Object.keys(o).map(k => o[k]).filter(x => x.kind === 'sheet' && x.d.st === 'issued' && x.d.date >= from && x.d.date <= to).map(x => ({ id: x.id, t: x.d.n, date: x.d.date, start: x.d.start || '', app: (x.d.app || {}).n || '', rig: (x.d.rig || {}).s || '', ha: x.d.ha, where: x.d.where || '', prods: (x.d.prods || []).map(p => p.sn || p.n), tanks: (x.d.tk || []).reduce((a, t) => a + (Number(t.n) || 1), 0), mix: x.d.mix ? 1 : 0, wat: x.d.wat && x.d.wat.on ? x.d.wat.mm : 0, done: o['C' + x.id] ? 1 : 0 }));
  } catch (e) { return []; }
}
/* what scheduled tasks leave here: the leave calendar, tee times, what TurfDog shows, and when it was last copied. Kept for 2 minutes */
const jbYmd_ = v => v instanceof Date ? Utilities.formatDate(v, TZ, 'yyyy-MM-dd') : String(v || '').trim().slice(0, 10), jbAt_ = v => v instanceof Date ? Utilities.formatDate(v, TZ, 'yyyy-MM-dd HH:mm') : String(v || '').trim().replace('T', ' ').slice(0, 16);
const jbHash_ = (s, n) => Utilities.computeHmacSha256Signature(String(s), 'jb').map(x => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[(x + 256) % 32]).join('').slice(0, n || 10);
function jbExtra_(L) {
  const c = CacheService.getScriptCache(); try { const k = c.get('jb_extra'); if (k) return JSON.parse(k); } catch (e) { }
  const tail = (n, max) => { try { const sh = jbTab_(n), last = sh.getLastRow(); if (last < 2) return []; const k = Math.min(max, last - 1); return sh.getRange(last - k + 1, 1, k, JB_HEAD[n].length).getValues().filter(r => String(r[0])); } catch (e) { return []; } }, ok = s => /^\d{4}-\d{2}-\d{2}$/.test(s), lo = jbDay_(-14), o = { leave: [], miss: [], info: {}, tdb: {}, copies: {} };
  const key = s => String(s || '').toLowerCase().replace(/[^a-z ]/g, '').trim(), find = n => { const k = key(n), p = L.people.filter(x => key(x.n) === k); if (p.length) return p[0]; const q = k.split(' '), m = L.people.filter(x => { const w = key(x.n).split(' '); return q.length > 1 && w[w.length - 1] === q[q.length - 1] && w[0].slice(0, 3) === q[0].slice(0, 3); }); return m.length === 1 ? m[0] : null; };
  tail('Leave', 400).forEach(r => { const a = jbYmd_(r[1]), z = jbYmd_(r[2]) || a; if (!ok(a) || !ok(z) || z < lo) return; const p = find(r[0]); if (!p) { if (o.miss.indexOf(String(r[0])) < 0) o.miss.push(String(r[0]).slice(0, 60)); return; } const kind = jbText_(r[3] || 'Annual leave', 40); o.leave.push({ id: 'A' + jbHash_([p.n, a, z, kind].join('|'), 12), d: { n: p.n, from: a, to: z, kind: kind, st: 'on', cal: 1 } }); });
  tail('Day info', 60).forEach(r => { const d = jbYmd_(r[0]); if (ok(d) && d >= lo) o.info[d] = { tees: jbText_(r[1], 140), comp: jbText_(r[2], 90), at: jbAt_(r[3]) }; });
  const mach = {}; L.machines.forEach(m => [m.n, m.k].concat(m.also).forEach(x => { mach[key2_(x)] = m.n; }));
  tail('On TurfDog', 120).forEach(r => { const d = jbYmd_(r[0]); if (!ok(d) || d < jbDay_(-1)) return; const p = find(r[3]), t = o.tdb[d] = o.tdb[d] || { at: '', cards: [] }; t.at = jbAt_(r[7]) || t.at; const slot = Math.min(3, Math.max(1, Number(r[1]) || 1)), job = jbText_(r[2], 120); let k = t.cards.filter(x => x.job === job && x.slot === slot)[0]; if (!k) t.cards.push(k = { job: job, slot: slot, dir: jbText_(r[5], 8), note: jbText_(r[6], 3000), who: [] }); if (p) k.who.push({ n: p.n, m: String(r[4] || '').split(/\s*[,\u00b7+]\s*/).map(x => mach[key2_(x)]).filter(Boolean) }); });
  tail('TurfDog copies', 60).forEach(r => { const d = jbYmd_(r[1]); if (ok(d)) o.copies[d] = { at: jbAt_(r[0]), v: String(r[2]), res: jbText_(r[3], 40), note: jbText_(r[4], 300) }; });
  o.v = jbHash_(JSON.stringify(o), 8); try { c.put('jb_extra', JSON.stringify(o), 120); } catch (e) { }
  return o;
}
function key2_(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, ''); }
function jbData_(b) {
  const ok = s => /^\d{4}-\d{2}-\d{2}$/.test(s || ''), test = b.test === true, from = ok(b.from) ? b.from : jbDay_(-14), to = ok(b.to) ? b.to : jbDay_(14);
  const L = jbLists_(b.fresh === true && b.role === 'office'), pre = jbPre_(), X = jbExtra_(L); let sn = 0; try { sn = ssTab_('Log').getLastRow(); } catch (e) { }
  const rev = [jbTab_('Log').getLastRow(), jbTab_('Standing').getLastRow(), sn, pre.length, from, to, b.role, jbDay_(0), X.v].join('.'), out = { ok: true, rev: rev, role: b.role, now: new Date().toISOString() };
  if (b.lrev !== L.v) { out.lists = b.role === 'office' ? L : Object.assign({}, L, { swp: L.swp[b.who] ? { [b.who]: L.swp[b.who] } : {}, jobs: L.jobs.map(j => Object.assign({}, j, { who: {}, wk: [] })) }); out.lrev = L.v; }
  if (String(b.rev || '') === rev) { out.same = true; return out; }
  const o = jbRead_(from, to, test); X.leave.forEach(x => { if (!o[x.id]) o[x.id] = { id: x.id, kind: 'away', ts: 0, who: 'Leave calendar', at: '', d: x.d }; });   /* taken off on the board = a newer row with the same ID */
  let items = Object.keys(o).map(k => o[k]);
  if (b.role !== 'office') {   /* the crew only ever get days that have been put out, and never why somebody is off sick */
    const shown = {}; items.forEach(x => { if (x.kind === 'day' && x.d.st === 'out') shown[x.d.date] = 1; });
    items = items.filter(x => x.kind === 'pre' ? true : JB_LOG[x.kind] ? shown[x.d.date] : x.kind === 'okd' ? x.d.n === b.who : x.kind === 'flt' ? x.d.st === 'open' : true).map(x => x.kind === 'away' && x.d.kind === 'Sick' ? Object.assign({}, x, { d: Object.assign({}, x.d, { kind: 'Not in' }) }) : x);
  }
  out.items = items; out.pre = pre; out.sheets = jbSheets_(from, to, test); out.info = X.info;
  if (b.role === 'office') { out.tdb = X.tdb; out.copies = X.copies; out.miss = X.miss; }
  return out;
}

/* ---- write ---- */
function jbAppend_(tab, rows) {
  if (!rows.length) return; const sh = jbTab_(tab), last = sh.getLastRow(), need = last + rows.length - sh.getMaxRows();
  if (need > 0) sh.insertRowsAfter(sh.getMaxRows(), need + 500);
  const rg = sh.getRange(last + 1, 1, rows.length, rows[0].length); rg.setNumberFormat('@'); rg.setValues(rows);
}
function jbLocked_(f) { const l = LockService.getScriptLock(); l.waitLock(28000); try { const r = f(); SpreadsheetApp.flush(); return r; } finally { l.releaseLock(); } }
function jbSave_(b) {
  const list = Array.isArray(b.items) ? b.items : [], who = jbText_(b.who, 60), test = b.test === true; if (!list.length || list.length > 80) throw new Error('Nothing to save.');
  if (who.length < 2) throw new Error('Pick your name first.');
  if (b.role === 'office' && list.some(x => !JB_CREW[x.kind]) && jbLists_().can.indexOf(who) < 0) throw new Error('Only Andy, Ben or Neil can change the board.');
  const now = Date.now(), at = jbNow_(), dev = jbText_(b.ua, 140);
  const rows = list.map(x => {
    if (!JB_KIND[x.kind] || !JB_KIND[x.kind].test(String(x.id)) || !x.d || typeof x.d !== 'object') throw new Error('Bad entry.');
    if (b.role !== 'office' && !JB_CREW[x.kind]) throw new Error('Only Andy, Ben or Neil can change the board.');
    if (JB_LOG[x.kind] && !/^\d{4}-\d{2}-\d{2}$/.test(x.d.date || '')) throw new Error('No date on it.');
    const j = JSON.stringify(x.d); if (j.length > JB_MAX) throw new Error('That note is too long to save.');
    if (!JB_LOG[x.kind] && x.d.date) throw new Error('Bad entry.');
    if (x.kind === 'pre' && (x.d.n !== who || x.id !== 'P' + x.d.date + '|' + x.d.m + '|' + who)) throw new Error('A pre-start has to be done by the person using the machine.');
    if (x.kind === 'flt' && (!String(x.d.m || '').trim() || !String(x.d.t || '').trim() || (b.role !== 'office' && x.d.st !== 'open'))) throw new Error('Bad entry.');
    return [String(Math.min(Math.round(Number(x.ts)) || now, now + 60000)), at, x.kind, String(x.id), who, x.d.date || '', j, jbText_(x.cid, 60), dev, test ? 'Yes' : ''];
  });
  return jbLocked_(() => {
    const c = CacheService.getScriptCache(), key = b.batch ? 'jb_b' + jbText_(b.batch, 60) : ''; if (key && c.get(key)) return { ok: true, dup: true };   /* the same save sent twice (a phone that lost signal) is one row */
    jbAppend_('Log', rows.filter(r => r[5])); jbAppend_('Standing', rows.filter(r => !r[5])); if (key) c.put(key, '1', 21600);
    if (!test) [() => jbFlat_(), () => jbPreLog_(list.filter(x => x.kind === 'pre'), who), () => jbFaults_(list.filter(x => x.kind === 'flt'), who), () => { if (list.some(x => x.kind === 'tick')) jbHours_(); }].forEach(f => { try { f(); } catch (e) { } });
    return { ok: true, saved: list.map(x => x.id) };
  });
}
function jbFlat_() {   /* the Board tab: what is out to the crew, one row per person per job */
  const from = jbDay_(-1), to = jbDay_(8), o = jbRead_(from, to, false), L = jbLists_(), k = n => { const m = L.machines.filter(x => x.n === n)[0]; return m ? m.k : n; }, rows = [];
  const out = {}, blk = {}, td = n => { const m = L.machines.filter(x => x.n === n)[0]; return m && m.also.length ? m.also[m.also.length - 1] : n; }, sig = {}; Object.keys(o).forEach(i => { const x = o[i]; if (x.kind === 'day' && x.d.st === 'out') { out[x.d.date] = x.d.outAt || 'Yes'; blk[x.d.date] = x.d.blk || ''; } });
  const flag = {}; L.jobs.forEach(j => { flag[j.n] = j.f; });
  const lines = x => { const f = flag[x.d.job] !== undefined ? flag[x.d.job] : /set-?up|trim holes|move markers|change holes/i.test(x.d.job) ? 'S' : '', b = blk[x.d.date], o = []; if (b && (f.indexOf('S') >= 0 || (f.indexOf('C') >= 0 && /FOR MEDAL/.test(b)))) o.push(b); if (f.indexOf('S') >= 0) o.push('4th and 8th tee markers: face them away from the fence'); return o; };   /* the lines the page writes by itself */
  Object.keys(o).map(i => o[i]).filter(x => x.kind === 'card' && x.d.st === 'on' && out[x.d.date]).sort((a, b) => a.d.date < b.d.date ? -1 : a.d.date > b.d.date ? 1 : a.d.slot - b.d.slot || (a.d.ord || 0) - (b.d.ord || 0)).forEach(x => {
    (x.d.who.length ? x.d.who : [{ n: '', m: [] }]).forEach(w => { const t = (o['T' + x.id + '|' + w.n] || {}).d || {}; rows.push([x.d.date, ['', '1st job', '2nd job', 'Afternoon'][x.d.slot] || '', jbText_(x.d.job, 120), jbText_(x.d.area, 60), w.n, (w.m || []).map(k).join(', '), x.d.dir || '', jbText_(lines(x).concat(x.d.note || []).filter(Boolean).join('\n'), 3000), t.s || '', t.f || '', out[x.d.date], x.id, '', (w.m || []).map(td).join(', '), jbText_(w.t, 400)]); });
  });
  rows.forEach(r => { sig[r[0]] = (sig[r[0]] || '') + [r[1], r[2], r[4], r[6], r[7], r[13], r[14]].join('|') + '\n'; }); rows.forEach(r => { r[12] = jbHash_(sig[r[0]], 8); });   /* Version changes when the jobs do, not when somebody ticks one */
  const sh = jbTab_('Board'), last = sh.getLastRow(), w = JB_HEAD.Board.length;
  if (rows.length) sh.getRange(2, 1, rows.length, w).setNumberFormat('@').setValues(rows);
  if (last - 1 > rows.length) sh.getRange(2 + rows.length, 1, last - 1 - rows.length, w).clearContent();
}

/* a pre-start done here sits beside the TurfDog ones in the safety register */
function jbPreLog_(list, who) {
  if (!list.length) return; const L = jbLists_(), sh = sheet_(TAB.PRESTARTS), h = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String), now = new Date();
  const rows = list.map(x => { const m = L.machines.filter(q => q.n === x.d.m)[0], r = { 'Done at': x.d.date + ' ' + jbText_(x.d.at, 5), Staff: who, Machine: m && m.also.length ? m.also[m.also.length - 1] : jbText_(x.d.m, 60), Checklist: jbText_(x.d.c, 120) + ' (job board)', Items: Number(x.d.k) || '', Issues: x.d.bad ? 'Yes' : '', 'On the board': x.d.card ? 'Yes' : 'Not booked on the board', 'Logged at': now }; return h.map(k => k in r ? r[k] : ''); });
  sh.getRange(sh.getLastRow() + 1, 1, rows.length, h.length).setValues(rows); CacheService.getScriptCache().remove('jb_pre');
}
function jbFaults_(list, who) {   /* one row a fault: the hourly machinery task posts new ones in #machinery and fills the last column */
  if (!list.length) return; const sh = jbTab_('Faults'), v = sh.getDataRange().getValues();
  list.forEach(x => { const i = v.findIndex(r => String(r[1]) === x.id), safe = x.d.safe ? 'Yes' : 'NO', state = x.d.st === 'open' ? 'Open' : 'Cleared by ' + who + ' ' + jbNow_().slice(0, 16).replace('T', ' '); if (i > 0) { sh.getRange(i + 1, 4, 1, 4).setValues([[jbText_(x.d.t, 400), safe, String(v[i][5]), state]]); } else jbAppend_('Faults', [[x.d.day + ' ' + jbText_(x.d.at, 5), x.id, jbText_(x.d.m, 60), jbText_(x.d.t, 400), safe, who, state, '']]); });
}
function jbHours_() {   /* this month's hours by job, off the start and finish taps. Other months are left as they were */
  const day = jbDay_(0), mon = day.slice(0, 7), o = jbRead_(mon + '-01', day, false), J = {}, mins = t => { const m = /^(\d{1,2}):(\d{2})$/.exec(t || ''); return m ? +m[1] * 60 + +m[2] : null; };
  Object.keys(o).map(i => o[i]).filter(x => x.kind === 'card' && x.d.st === 'on').forEach(x => x.d.who.forEach(w => { const t = (o['T' + x.id + '|' + w.n] || {}).d || {}, a = mins(t.s), z = mins(t.f), r = J[x.d.job] = J[x.d.job] || { area: x.d.area || '', min: 0, days: {}, n: 0, k: 0 }; r.n++; r.days[x.d.date] = 1; if (a != null && z != null && z > a) { r.min += z - a; r.k++; } }));
  const sh = jbTab_('Hours'), old = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, 7).getValues().filter(r => String(r[0]) !== mon) : [], rows = old.concat(Object.keys(J).sort((a, b) => J[b].min - J[a].min).map(k => [mon, jbText_(k, 120), J[k].area, (J[k].min / 60).toFixed(2), String(Object.keys(J[k].days).length), String(J[k].n), String(J[k].k)])), last = sh.getLastRow();
  if (rows.length) sh.getRange(2, 1, rows.length, 7).setNumberFormat('@').setValues(rows); if (last - 1 > rows.length) sh.getRange(2 + rows.length, 1, last - 1 - rows.length, 7).clearContent();
}

/* ---- photos on notes: kept in a private Drive folder, handed back only to a phone with the passcode ---- */
function jbPhoto_(b) {
  const d = String(b.data || '').replace(/^data:image\/jpeg;base64,/, ''); if (d.length < 200 || d.length > 1400000 || /[^A-Za-z0-9+\/=]/.test(d)) throw new Error('That photo did not come through.');
  let fid = jbProp_('FOLDER_ID'); if (!fid) { const f = DriveApp.createFolder('Ranfurlie Job Board'); fid = f.getId(); jbProp_('FOLDER_ID', fid); }
  const f = DriveApp.getFolderById(fid).createFile(Utilities.newBlob(Utilities.base64Decode(d), 'image/jpeg', jbDay_(0) + ' ' + jbText_(b.who, 40).replace(/[^\w ]/g, '') + ' ' + String(b.card || '').replace(/[^A-Z0-9]/gi, '') + '.jpg'));
  return { ok: true, id: f.getId() };
}
function jbPic_(b) {
  const id = String(b.id || ''), fid = jbProp_('FOLDER_ID'); if (!/^[\w-]{10,80}$/.test(id) || !fid) throw new Error('No such photo.');
  const f = DriveApp.getFileById(id), p = f.getParents(); let mine = false; while (p.hasNext()) if (p.next().getId() === fid) mine = true; if (!mine) throw new Error('No such photo.');
  return { ok: true, data: 'data:image/jpeg;base64,' + Utilities.base64Encode(f.getBlob().getBytes()) };
}

/* ---- first fill: only ever writes to an empty list ---- */
function jbSeed_(b) {
  return jbLocked_(() => {
    const done = []; ['People', 'Machines', 'Jobs', 'Checklists'].forEach(n => { const r = b[n]; if (!Array.isArray(r) || !r.length || r.length > 300 || jbTab_(n).getLastRow() > 1) return; const w = JB_HEAD[n].length; jbAppend_(n, r.map(x => { const y = x.slice(0, w).map(v => n === 'Checklists' ? String(v == null ? '' : v).slice(0, 4000) : jbText_(v, 600)); while (y.length < w) y.push(''); return y; })); done.push(n + ' ' + r.length); });
    if (Array.isArray(b.Log) && b.Log.length <= 200 && jbTab_('Log').getLastRow() < 2) { const v = b.Log.filter(x => JB_KIND[x.kind] && JB_KIND[x.kind].test(x.id)).map((x, i) => [String(Date.now() + i), jbNow_(), x.kind, x.id, 'Copied from TurfDog', x.d.date || '', JSON.stringify(x.d).slice(0, JB_MAX), '', 'seed', '']); jbAppend_('Log', v.filter(r => r[5])); jbAppend_('Standing', v.filter(r => !r[5])); done.push('Log ' + v.length); }
    if (b.can) { const st = jbTab_('Settings'), v = st.getDataRange().getValues(), i = v.findIndex(r => r[0] === 'Can build the board'); if (i > 0 && !String(v[i][1]).trim()) { st.getRange(i + 1, 2).setValue(jbText_(b.can, 300)); done.push('builders'); } }
    CacheService.getScriptCache().remove('jb_lists'); try { jbFlat_(); } catch (e) { done.push('board copy: ' + msg_(e)); }
    return { ok: true, done: done };
  });
}
