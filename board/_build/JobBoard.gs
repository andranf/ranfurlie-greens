/**
 * Ranfurlie job board - backend for andranf.github.io/ranfurlie-greens/board/ (31 Dec 2026).
 *
 * Lives in its OWN file in the "Ranfurlie Safety" Apps Script project, BELOW every other file: it wraps doGet/doPost and passes every other
 * action straight through unchanged. Everything goes in its own Google Sheet, "Ranfurlie Job Board", private to Andy. Photos go in a Drive folder of the same name.
 *
 *   POST jbLogin {code}             passcode in, token and role out (office = builds the board, crew = sees it, ticks jobs, leaves notes)
 *   POST jbData  {token,from,to,rev,lrev}   the board between two dates, and the lists (crew, machines, jobs, SWPs) when they have changed
 *   POST jbSave  {token,who,items}  cards, days and leave (office); ticks and notes (crew)
 *   POST jbPhoto {token,who,card,data}      a photo on a note      POST jbPic {token,id}   that photo back
 *   POST jbSeed  {...}              fills the People, Machines and Jobs tabs once. Does nothing when they already hold anything
 *
 * Log (cards, days, ticks, notes) and Standing (leave, machines out of action) are ADD ONLY: a change is a new row, the newest row for an ID counts, nothing here deletes one.
 * The Board tab is a plain copy of what is out to the crew, yesterday to a week ahead, for scheduled tasks to read. It is rewritten on every change: never type in it.
 * Manual runs from the editor: jbSetup (makes the sheet and anything missing), jbSelfTest (checks the routing, writes nothing).
 * Notes: Turf Data tasks/job-board.md
 */
const JB_HEAD = {
  Board: ['Date', 'Slot', 'Job', 'Area', 'Person', 'Machines', 'Direction', 'Instructions', 'Start', 'Finish', 'Out to crew', 'Card ID'],
  Log: ['Changed at', 'Saved at', 'Kind', 'ID', 'Who', 'Date', 'Data', 'Client ID', 'Device', 'Test'],
  Standing: ['Changed at', 'Saved at', 'Kind', 'ID', 'Who', 'Date', 'Data', 'Client ID', 'Device', 'Test'],
  People: ['Name', 'Short name', 'Colour', 'Usual job', 'Usual machines', 'Days in (1 = Mon)', 'Standing job', 'Order'],
  Machines: ['Machine', 'Short name', 'Group', 'SWP', 'Also called', 'On the board'],
  Jobs: ['Job', 'Area', 'Group', 'Usual machines', 'Usual crew', 'Mon %', 'Tue %', 'Wed %', 'Thu %', 'Fri %', 'Sat %', 'Sun %', 'Who has done it', 'Usual note', 'Flags', 'On the list'],
  Settings: ['Setting', 'Value', 'What it does']
};
const JB_KIND = { card: /^C[A-Z0-9]{5,24}$/, day: /^D\d{4}-\d{2}-\d{2}$/, away: /^A[A-Z0-9]{5,24}$/, mach: /^K.{2,80}$/, tick: /^TC[A-Z0-9]{5,24}\|.{2,60}$/, msg: /^M[A-Z0-9]{5,24}$/ };
const JB_CREW = { tick: 1, msg: 1 }, JB_MAX = 20000;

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
  });
  const d = ss.getSheetByName('Sheet1'); if (d && ss.getSheets().length > 1) ss.deleteSheet(d);
  const st = ss.getSheetByName('Settings'), have = {}; if (st.getLastRow() > 1) st.getRange(2, 1, st.getLastRow() - 1, 1).getValues().forEach(r => { have[r[0]] = 1; });
  [['Board passcode', jbCode_(), 'Lets someone build and change the board. For Andy, Ben and Neil. Change it here and every phone using it has to put the new one in.'],
   ['Crew passcode', jbCode_(), 'Lets the crew see the board, tick jobs and leave notes. The crew passcode for the spray sheets works here too.'],
   ['Can build the board', '', 'Names that can build and change the board, separated by commas, spelt the same as the Staff tab of the safety register.']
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
  const out = { people: people, machines: machines, jobs: jobs, swp: swp, can: jbCsv_(jbSettings_()['Can build the board']) };
  out.v = Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(JSON.stringify(out), 'v')).slice(0, 12);
  try { c.put('jb_lists', JSON.stringify(out), 600); } catch (e) { }
  return out;
}
function jbPre_() {   /* pre-starts already done today, from the safety register (they still happen in TurfDog) */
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
function jbData_(b) {
  const ok = s => /^\d{4}-\d{2}-\d{2}$/.test(s || ''), test = b.test === true, from = ok(b.from) ? b.from : jbDay_(-14), to = ok(b.to) ? b.to : jbDay_(14);
  const L = jbLists_(b.fresh === true && b.role === 'office'), pre = jbPre_(); let sn = 0; try { sn = ssTab_('Log').getLastRow(); } catch (e) { }
  const rev = [jbTab_('Log').getLastRow(), jbTab_('Standing').getLastRow(), sn, pre.length, from, to, b.role, jbDay_(0)].join('.'), out = { ok: true, rev: rev, role: b.role, now: new Date().toISOString() };
  if (b.lrev !== L.v) { out.lists = b.role === 'office' ? L : Object.assign({}, L, { swp: L.swp[b.who] ? { [b.who]: L.swp[b.who] } : {}, jobs: L.jobs.map(j => Object.assign({}, j, { who: {}, wk: [] })) }); out.lrev = L.v; }
  if (String(b.rev || '') === rev) { out.same = true; return out; }
  const o = jbRead_(from, to, test); let items = Object.keys(o).map(k => o[k]);
  if (b.role !== 'office') {   /* the crew only ever get days that have been put out, and never why somebody is off sick */
    const shown = {}; items.forEach(x => { if (x.kind === 'day' && x.d.st === 'out') shown[x.d.date] = 1; });
    items = items.filter(x => x.kind === 'day' || x.kind === 'card' || x.kind === 'tick' || x.kind === 'msg' ? shown[x.d.date] : true).map(x => x.kind === 'away' && x.d.kind === 'Sick' ? Object.assign({}, x, { d: Object.assign({}, x.d, { kind: 'Not in' }) }) : x);
  }
  out.items = items; out.pre = pre; out.sheets = jbSheets_(from, to, test);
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
    if (['card', 'day', 'tick', 'msg'].indexOf(x.kind) >= 0 && !/^\d{4}-\d{2}-\d{2}$/.test(x.d.date || '')) throw new Error('No date on it.');
    const j = JSON.stringify(x.d); if (j.length > JB_MAX) throw new Error('That note is too long to save.');
    if ((x.kind === 'away' || x.kind === 'mach') && x.d.date) throw new Error('Bad entry.');
    return [String(Math.min(Math.round(Number(x.ts)) || now, now + 60000)), at, x.kind, String(x.id), who, x.d.date || '', j, jbText_(x.cid, 60), dev, test ? 'Yes' : ''];
  });
  return jbLocked_(() => {
    const c = CacheService.getScriptCache(), key = b.batch ? 'jb_b' + jbText_(b.batch, 60) : ''; if (key && c.get(key)) return { ok: true, dup: true };   /* the same save sent twice (a phone that lost signal) is one row */
    jbAppend_('Log', rows.filter(r => r[5])); jbAppend_('Standing', rows.filter(r => !r[5])); if (key) c.put(key, '1', 21600);
    if (!test) try { jbFlat_(); } catch (e) { }
    return { ok: true, saved: list.map(x => x.id) };
  });
}
function jbFlat_() {   /* the Board tab: what is out to the crew, one row per person per job */
  const from = jbDay_(-1), to = jbDay_(8), o = jbRead_(from, to, false), L = jbLists_(), k = n => { const m = L.machines.filter(x => x.n === n)[0]; return m ? m.k : n; }, rows = [];
  const out = {}; Object.keys(o).forEach(i => { const x = o[i]; if (x.kind === 'day' && x.d.st === 'out') out[x.d.date] = x.d.outAt || 'Yes'; });
  Object.keys(o).map(i => o[i]).filter(x => x.kind === 'card' && x.d.st === 'on' && out[x.d.date]).sort((a, b) => a.d.date < b.d.date ? -1 : a.d.date > b.d.date ? 1 : a.d.slot - b.d.slot || (a.d.ord || 0) - (b.d.ord || 0)).forEach(x => {
    (x.d.who.length ? x.d.who : [{ n: '', m: [] }]).forEach(w => { const t = (o['T' + x.id + '|' + w.n] || {}).d || {}; rows.push([x.d.date, ['', '1st job', '2nd job', 'Afternoon'][x.d.slot] || '', jbText_(x.d.job, 120), jbText_(x.d.area, 60), w.n, (w.m || []).map(k).join(', '), x.d.dir || '', jbText_([w.t, x.d.note].filter(Boolean).join(' / '), 3000), t.s || '', t.f || '', out[x.d.date], x.id]); });
  });
  const sh = jbTab_('Board'), last = sh.getLastRow(), w = JB_HEAD.Board.length;
  if (rows.length) sh.getRange(2, 1, rows.length, w).setNumberFormat('@').setValues(rows);
  if (last - 1 > rows.length) sh.getRange(2 + rows.length, 1, last - 1 - rows.length, w).clearContent();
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
    const done = []; ['People', 'Machines', 'Jobs'].forEach(n => { const r = b[n]; if (!Array.isArray(r) || !r.length || r.length > 300 || jbTab_(n).getLastRow() > 1) return; const w = JB_HEAD[n].length; jbAppend_(n, r.map(x => { const y = x.slice(0, w).map(v => jbText_(v, 600)); while (y.length < w) y.push(''); return y; })); done.push(n + ' ' + r.length); });
    if (Array.isArray(b.Log) && b.Log.length <= 200 && jbTab_('Log').getLastRow() < 2) { const v = b.Log.filter(x => JB_KIND[x.kind] && JB_KIND[x.kind].test(x.id)).map((x, i) => [String(Date.now() + i), jbNow_(), x.kind, x.id, 'Copied from TurfDog', x.d.date || '', JSON.stringify(x.d).slice(0, JB_MAX), '', 'seed', '']); jbAppend_('Log', v.filter(r => r[5])); jbAppend_('Standing', v.filter(r => !r[5])); done.push('Log ' + v.length); }
    if (b.can) { const st = jbTab_('Settings'), v = st.getDataRange().getValues(), i = v.findIndex(r => r[0] === 'Can build the board'); if (i > 0 && !String(v[i][1]).trim()) { st.getRange(i + 1, 2).setValue(jbText_(b.can, 300)); done.push('builders'); } }
    CacheService.getScriptCache().remove('jb_lists'); try { jbFlat_(); } catch (e) { done.push('board copy: ' + msg_(e)); }
    return { ok: true, done: done };
  });
}
