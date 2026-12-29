/**
 * Ranfurlie spray sheets - backend for andranf.github.io/ranfurlie-greens/sheets/ and the mixing guides made from a sheet (spray/mix/).
 *
 * Lives in its OWN file in the "Ranfurlie Safety" Apps Script project, BELOW Code.gs and the others: it wraps doGet/doPost and passes every other
 * action straight through unchanged. Everything goes in its own Google Sheet, "Ranfurlie Spray Records", with a PDF of every sheet and every
 * finished record in the Drive folder "Ranfurlie Spray Records" (private to Andy unless he shares it).
 *
 *   GET  ssMix {id}            what a mixing guide needs (no phone numbers, no weather)
 *   GET  ssPublic {from}       products, rates, areas and dates only, for the dashboards and the scheduled tasks. No names.
 *   POST ssLogin {code}        passcode in, token and role out (office = can issue, crew = can look and finish records)
 *   POST ssData {token,rev}    everything as it stands now       POST ssGet {token,id}   one older sheet in full
 *   POST ssSave {token,items}  drafts and settings (office)
 *   POST ssIssue {token,...}   locks a sheet, saves the PDF, posts in #spraying, asks Claude to set the watering
 *   POST ssClose {token,...}   the record of what was sprayed: checked against the legal list, written to the Register tab, PDF saved
 *   POST ssWater {token,...}   ask again for the watering        POST ssVoid {token,id,why}
 *
 * Log and Register are ADD ONLY. A change is a new row. The legal record is the Register tab and the PDFs:
 * Agricultural and Veterinary Chemicals (Control of Use) Regulations 2017 (Vic) reg 6: made within 48 hours, kept 2 years. Nothing here deletes.
 * Manual runs from the editor: ssSetup (makes the sheet, folder and anything missing), ssSelfTest (checks the routing, writes nothing),
 * ssPractice (one whole practice sheet, marked Test, nothing to Slack).
 * Added 29 Dec 2026.
 */
const SS_HEAD = {
  Log: ['Changed at', 'Saved at', 'Kind', 'ID', 'Who', 'Status', 'Spray date', 'Title', 'Data', 'Client ID', 'Device', 'Test'],
  Register: ['Entered at', 'Sheet ID', 'Entry', 'Product trade name', 'APVMA no.', 'Active', 'Date used', 'Start', 'Finish', 'Rate per ha', 'Rate unit', 'Amount used', 'Amount unit', 'Area sprayed (ha)', 'Water (L/ha)',
    'Situation', 'Location', 'Wind speed (km/h)', 'Wind direction', 'Gusts (km/h)', 'Temperature (C)', 'Humidity (%)', 'Weather read from', 'Applicator', 'Applicator contact', 'Supervisor', 'Supervisor contact', 'Done for',
    'Sprayer and set-up', 'Sprayed for', 'Batch no.', 'Water in (mm)', 'Notes', 'Entered by', 'PDF', 'Test'],
  'Water requests': ['Asked at', 'Request ID', 'Sheet ID', 'Sheet', 'Asked by', 'Millimetres', 'Passes', 'Programs', 'Start within (min)', 'Spray date', 'Start', 'Areas', 'Not covered', 'Data', 'Test'],
  'Water results': ['At', 'Request ID', 'Status', 'Message'],
  People: ['Name', 'Phone', 'ACUP no.', 'Updated at', 'Updated by'],
  Settings: ['Setting', 'Value', 'What it does']
};
const SS_MAX = 48000, SS_FULL_DAYS = 75;

/* ---- routing: wrap doGet / doPost (nothing else changes) ---- */
(function () {
  const g = globalThis, prevGet = g.doGet, prevPost = g.doPost;
  if (typeof prevGet !== 'function' || typeof prevPost !== 'function') return;
  const act = { ssLogin: b => ssLogin_(b), ssData: b => ssData_(b), ssGet: b => ssGet_(b), ssSave: b => ssSave_(b), ssIssue: b => ssIssue_(b), ssClose: b => ssClose_(b), ssWater: b => ssWater_(b), ssVoid: b => ssVoid_(b) };
  g.doGet = function (e) {
    const p = (e && e.parameter) || {};
    if (p.action === 'ssMix' || p.action === 'ssPublic') {
      try { return json_(p.action === 'ssMix' ? ssMix_(p) : ssPublic_(p)); } catch (err) { return json_({ ok: false, error: msg_(err) }); }
    }
    return prevGet(e);
  };
  g.doPost = function (e) {
    let b = null;
    try { b = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (err) { b = null; }
    if (b && typeof b.action === 'string' && Object.prototype.hasOwnProperty.call(act, b.action)) {
      try {
        if (b.action !== 'ssLogin') {
          b.role = ssRole_(b.token);
          if (!b.role) return json_({ ok: false, locked: true, error: 'Put the passcode in again.' });
          if (b.role !== 'office' && ['ssSave', 'ssIssue', 'ssVoid'].indexOf(b.action) >= 0) return json_({ ok: false, error: 'Only Andy, Ben or Neil can do that.' });
        }
        return json_(act[b.action](b));
      } catch (err) { return json_({ ok: false, error: msg_(err) }); }
    }
    return prevPost(e);
  };
})();

/* ---- the sheet, the folder, the settings ---- */
let SS_BOOK_ = null;
const ssProp_ = (k, v) => { const p = PropertiesService.getScriptProperties(); if (v === undefined) return p.getProperty('SS_' + k); p.setProperty('SS_' + k, v); return v; };
function ssBook_() { if (SS_BOOK_) return SS_BOOK_; const id = ssProp_('SHEET_ID'); if (!id) throw new Error('The spray records sheet has not been set up.'); return (SS_BOOK_ = SpreadsheetApp.openById(id)); }
function ssTab_(n) { const s = ssBook_().getSheetByName(n); if (!s) throw new Error('The spray records sheet is missing its ' + n + ' tab.'); return s; }
const ssNow_ = () => Utilities.formatDate(new Date(), TZ, "yyyy-MM-dd'T'HH:mm:ssXXX");
const ssToday_ = () => Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
function ssText_(v, n) { const s = String(v == null ? '' : v).replace(/[\u0000-\u0008\u000b-\u001f]+/g, ' ').trim().slice(0, n || 300); return /^[=+\-@]/.test(s) ? "'" + s : s; }
function ssCode_() { const w = ['bent', 'couch', 'fescue', 'galah', 'wattle', 'banksia', 'dollar', 'tawny', 'plover', 'rosella'], r = Utilities.getUuid().replace(/-/g, ''); return w[parseInt(r.slice(0, 6), 16) % w.length] + String(1000 + parseInt(r.slice(6, 14), 16) % 9000); }

function ssSetup() {
  let id = ssProp_('SHEET_ID'), ss;
  if (id) ss = SpreadsheetApp.openById(id);
  else { ss = SpreadsheetApp.create('Ranfurlie Spray Records'); ssProp_('SHEET_ID', ss.getId()); }
  SS_BOOK_ = ss;
  let fid = ssProp_('FOLDER_ID');
  if (!fid) { const f = DriveApp.createFolder('Ranfurlie Spray Records'); fid = f.getId(); ssProp_('FOLDER_ID', fid); DriveApp.getFileById(ss.getId()).moveTo(f); }
  Object.keys(SS_HEAD).forEach(n => {
    let sh = ss.getSheetByName(n); if (!sh) sh = ss.insertSheet(n, ss.getSheets().length);
    const h = SS_HEAD[n];
    if (sh.getLastRow() === 0) { sh.getRange(1, 1, sh.getMaxRows(), Math.max(h.length, 1)).setNumberFormat('@'); sh.getRange(1, 1, 1, h.length).setValues([h]).setFontWeight('bold').setBackground('#dfe9dd'); sh.setFrozenRows(1); }
  });
  const d = ss.getSheetByName('Sheet1'); if (d && ss.getSheets().length > 1) ss.deleteSheet(d);
  const st = ss.getSheetByName('Settings'), have = {}; if (st.getLastRow() > 1) st.getRange(2, 1, st.getLastRow() - 1, 1).getValues().forEach(r => { have[r[0]] = 1; });
  [['Office passcode', ssCode_(), 'Lets someone build and issue sheets. For Andy, Ben and Neil. Change it here and every phone using it has to put the new one in.'],
   ['Crew passcode', ssCode_(), 'Lets the crew look at sheets and finish the record. They cannot issue or change a sheet.'],
   ['Can issue sheets', 'Andy Anderson, Ben Hartley, Neil Harper', 'Names offered on the Issued by list, separated by commas.'],
   ['Done for', 'Ranfurlie Golf Club, 825 Cranbourne-Frankston Rd, Cranbourne VIC 3977', 'Goes on every record as who the spraying was done for.'],
   ['Slack post address', '', 'The Slack incoming webhook for #spraying (starts https://hooks.slack.com/). Leave blank to stop the posts.'],
   ['Claude address', '', 'The web address of the Claude task that sets the watering in Cirrus Pro.'],
   ['Claude key', '', 'Paste the key for that Claude task here. It is moved out of this sheet the next time anyone opens the tool, and this cell then says Saved.']
  ].forEach(r => { if (!have[r[0]]) st.appendRow(r); });
  st.setColumnWidth(1, 170); st.setColumnWidth(2, 380); st.setColumnWidth(3, 620);
  if (!ssProp_('SECRET')) ssProp_('SECRET', Utilities.getUuid() + Utilities.getUuid());
  Logger.log('Ready. Sheet ' + ss.getUrl());
}
function ssSettings_() {
  const v = ssTab_('Settings').getDataRange().getValues(), o = {}; v.slice(1).forEach((r, i) => { o[r[0]] = String(r[1] == null ? '' : r[1]).trim(); if (r[0] === 'Claude key') o._row = i + 2; });
  if (/^sk-/.test(o['Claude key'] || '')) { ssProp_('CLAUDE_KEY', o['Claude key']); ssTab_('Settings').getRange(o._row, 2).setValue('Saved ' + Utilities.formatDate(new Date(), TZ, 'd MMM yyyy')); }
  delete o['Claude key'];
  return o;
}
function ssSelfTest() {
  const g = JSON.parse(doGet({ parameter: { action: 'ping' } }).getContent()), p = JSON.parse(doGet({ parameter: { action: 'ssPublic' } }).getContent()), n = JSON.parse(doPost({ postData: { contents: JSON.stringify({ action: 'ssData', token: 'x' }) } }).getContent());
  Logger.log('ping ok=' + g.ok + ' | ssPublic ok=' + p.ok + ' items=' + (p.items || []).length + ' ' + (p.error || '') + ' | locked without a passcode=' + (n.locked === true));
}

/* a whole practice sheet, start to finish: issue, PDF, then the record. Rows are marked Test, nothing counts */
function ssPractice() {
  const J = JSON.parse(UrlFetchApp.fetch('https://andranf.github.io/ranfurlie-greens/sheets/practice.json?t=' + Date.now()).getContentText()), day = ssToday_();
  const id = 'S' + Date.now().toString(36).toUpperCase(), was = J.issue.id;
  J.issue.test = J.close.test = true; J.issue.d.date = day; J.close.d.date = day; J.issue.post = J.issue.post.split(was.toLowerCase()).join(id.toLowerCase());
  J.issue.id = J.close.id = id; J.issue.cid = J.close.cid = id; J.issue.water = true;
  const a = ssIssue_(J.issue), m = ssMix_({ id: J.issue.id, test: '1' }), c = ssClose_(J.close), n = ssPublic_({}).items.length;
  Logger.log('issued rev ' + a.d.rev + ', posted ' + (a.posted || 0) + ', notes ' + JSON.stringify(a.notes) + ' | sheet PDF ' + (a.pdf ? a.pdf.url : 'none') + ' | mixing guide ok=' + m.ok + ' | record notes ' + JSON.stringify(c.notes) + ' PDF ' + (c.pdf ? c.pdf.url : 'none') + ' | practice rows in the public list ' + n);
}

/* ---- passcodes ---- */
function ssSign_(role, code) { return role + '.' + Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(role + '|' + code, ssProp_('SECRET'))).replace(/=+$/, ''); }
function ssRole_(t) {
  if (typeof t !== 'string' || t.length < 20) return '';
  const s = ssSettings_();
  if (s['Office passcode'] && t === ssSign_('office', s['Office passcode'])) return 'office';
  if (s['Crew passcode'] && t === ssSign_('crew', s['Crew passcode'])) return 'crew';
  return '';
}
function ssLogin_(b) {
  const c = CacheService.getScriptCache(), n = Number(c.get('ss_tries') || 0);
  if (n >= 25) throw new Error('Too many tries. Wait 10 minutes.');
  const s = ssSettings_(), code = String(b.code || '').trim().toLowerCase();
  const role = code && code === s['Office passcode'].toLowerCase() ? 'office' : code && code === s['Crew passcode'].toLowerCase() ? 'crew' : '';
  if (!role) { c.put('ss_tries', String(n + 1), 600); throw new Error("That passcode isn't right."); }
  return { ok: true, role: role, token: ssSign_(role, s[role === 'office' ? 'Office passcode' : 'Crew passcode']) };
}

/* ---- read ---- */
function ssRows_(test) {
  const sh = ssTab_('Log'), last = sh.getLastRow(), o = {};
  if (last > 1) sh.getRange(2, 1, last - 1, SS_HEAD.Log.length).getValues().forEach(r => {
    if ((String(r[11]) === 'Yes') !== !!test) return;
    const id = String(r[3]), ts = Number(r[0]) || 0; if (!id || (o[id] && o[id].ts > ts)) return;
    o[id] = { id: id, kind: String(r[2]), ts: ts, who: String(r[4]), raw: String(r[8]) };
  });
  Object.keys(o).forEach(k => { try { o[k].d = JSON.parse(o[k].raw); } catch (e) { delete o[k]; return; } delete o[k].raw; });
  return o;
}
function ssWaterNow_(rows) {   /* the newest result Claude wrote for each request goes on the sheet's water record */
  const sh = ssTab_('Water results'), last = sh.getLastRow(), res = {};
  if (last > 1) sh.getRange(2, 1, last - 1, 4).getValues().forEach(r => { res[String(r[1])] = { at: String(r[0]), st: String(r[2]).toLowerCase(), msg: String(r[3]) }; });
  Object.keys(rows).forEach(k => { const w = rows[k]; if (w.kind === 'water' && res[w.d.rq]) w.d.res = res[w.d.rq]; });
  return last;
}
const ssLite_ = d => ({ lite: 1, n: d.n, date: d.date, start: d.start, st: d.st, ha: d.ha, where: d.where, areas: d.areas, tk: d.tk, rig: d.rig && { s: d.rig.s }, app: d.app, prods: (d.prods || []).map(p => ({ id: p.id, k: p.k, n: p.n, t: p.t, u: p.u, r: p.r, g: p.g, tgt: p.tgt })), wat: d.wat && { on: d.wat.on, mm: d.wat.mm } });
function ssData_(b) {
  const test = b.test === true, sh = ssTab_('Log'), rows0 = sh.getLastRow() + '.' + ssTab_('Water results').getLastRow();
  const s = ssSettings_(), rev = rows0 + '.' + (ssProp_('CLAUDE_KEY') && s['Claude address'] ? 1 : 0);
  if (String(b.rev || '') === rev) return { ok: true, same: true, rev: rev, role: b.role, now: new Date().toISOString() };
  const o = ssRows_(test); ssWaterNow_(o);
  const cut = Utilities.formatDate(new Date(Date.now() - SS_FULL_DAYS * 864e5), TZ, 'yyyy-MM-dd'), items = Object.keys(o).map(k => { const x = o[k]; return x.kind === 'sheet' && x.d.date < cut ? Object.assign({}, x, { d: ssLite_(x.d) }) : x; });
  const ph = {}, pv = ssTab_('People').getDataRange().getValues(); pv.slice(1).forEach(r => { if (r[0]) ph[String(r[0])] = { ph: String(r[1] || ''), ac: String(r[2] || '') }; });
  let staff = []; try { staff = read_(TAB.STAFF).rows.filter(r => isActive_(r) && !isGuest_(r)).map(r => [String(r.Name).trim(), String(r['Slack ID'] || '').trim()]).filter(r => r[0]).sort(); } catch (e) { }
  return { ok: true, rev: rev, role: b.role, now: new Date().toISOString(), items: items, people: ph, staff: staff, issuers: (s['Can issue sheets'] || '').split(',').map(x => x.trim()).filter(Boolean), client: s['Done for'] || '',
    slack: !!s['Slack post address'], claude: !!(ssProp_('CLAUDE_KEY') && s['Claude address']) };
}
function ssGet_(b) { const o = ssRows_(b.test === true)[String(b.id)]; if (!o) throw new Error('That sheet is not in the record.'); return { ok: true, item: o }; }
function ssMix_(p) {
  const id = String(p.id || '').toUpperCase(), test = String(p.test || '') === '1', all = ssRows_(test), o = all[id];
  if (!o || o.kind !== 'sheet' || o.d.st !== 'issued') throw new Error('That sheet has been pulled or was never issued. Ask Andy, Ben or Neil.');
  const d = o.d, pick = {}; ['n', 'date', 'start', 'ha', 'tk', 'where', 'site', 'lastload', 'notes', 'dryh', 'wat', 'rev'].forEach(k => { pick[k] = d[k]; });
  pick.id = id; pick.rig = d.rig; pick.app = { n: d.app.n, s: d.app.s }; pick.prods = d.prods.map(q => ({ id: q.id, k: q.k, n: q.n, u: q.u, r: q.r }));
  const others = Object.keys(all).map(k => all[k]).filter(x => x.kind === 'sheet' && x.d.st === 'issued' && x.d.date === d.date && x.id !== id && x.d.mix).map(x => ({ slug: 'sheet-' + x.id.toLowerCase() + '-t1', title: x.d.n, sprayer: x.d.rig.s, applicator: x.d.app.n, date_iso: x.d.date }));
  return { ok: true, sheet: pick, others: others };
}
function ssPublic_(p) {
  const from = /^\d{4}-\d{2}-\d{2}$/.test(p.from || '') ? p.from : Utilities.formatDate(new Date(Date.now() - 60 * 864e5), TZ, 'yyyy-MM-dd'), o = ssRows_(String(p.test || '') === '1'); ssWaterNow_(o);
  const out = Object.keys(o).map(k => o[k]).filter(x => x.kind === 'sheet' && x.d.st !== 'draft' && x.d.date >= from).map(x => {
    const d = x.d, c = (o['C' + x.id] || {}).d, w = (o['W' + x.id] || {}).d;
    return { id: x.id, st: d.st, title: d.n, date: d.date, start: d.start || '', ha: d.ha, where: d.where, surfaces: d.surf || [], areas: d.areas, sprayer: d.rig && d.rig.s, lha: d.rig && d.rig.lha, gk: d.gk ? 1 : 0, mix: d.mix ? 1 : 0,
      prods: d.prods.map(q => ({ id: q.id, k: q.k || '', name: q.sn || q.n, type: q.t, unit: q.u, rate: q.r, group: q.g || '', target: q.tgt || '', amount: Math.round(q.r * d.ha * 1000) / 1000, used: c ? Number((c.amts || {})[q.id]) || Math.round(q.r * c.ha * 1000) / 1000 : null })),
      water: d.wat && d.wat.on ? { mm: d.wat.mm, passes: d.wat.passes, programs: d.wat.prog || [], rq: w ? w.rq : '', status: w && w.res ? w.res.st : w ? 'asked' : '' } : null,
      done: c ? { date: c.date, start: c.start, finish: c.finish, ha: c.ha, at: c.at } : null };
  });
  return { ok: true, now: new Date().toISOString(), items: out.sort((a, b) => a.date < b.date ? -1 : 1) };
}

/* ---- write ---- */
function ssAppend_(tab, rows) {
  if (!rows.length) return; const sh = ssTab_(tab), last = sh.getLastRow(), need = last + rows.length - sh.getMaxRows();
  if (need > 0) sh.insertRowsAfter(sh.getMaxRows(), need + 300);
  const rg = sh.getRange(last + 1, 1, rows.length, rows[0].length); rg.setNumberFormat('@'); rg.setValues(rows);
}
function ssPut_(b, list) {   /* list: {id,kind,d,ts,cid} */
  const now = Date.now(), at = ssNow_(), dev = ssText_(b.ua, 140), who = ssText_(b.who, 60), test = b.test === true ? 'Yes' : '';
  if (who.length < 2) throw new Error('Pick your name first.');
  ssAppend_('Log', list.map(x => {
    const j = JSON.stringify(x.d); if (j.length > SS_MAX) throw new Error('That sheet is too big to save.');
    return [String(Math.min(Math.round(Number(x.ts)) || now, now + 60000)), at, x.kind, x.id, who, ssText_(x.d.st || '', 20), ssText_(x.d.date || '', 10), ssText_(x.d.n || '', 120), j, ssText_(x.cid, 60), dev, test];
  }));
}
const ssIdOk_ = id => /^S[A-Z0-9]{5,20}$/.test(String(id || ''));
function ssLocked_(f) { const l = LockService.getScriptLock(); l.waitLock(28000); try { const r = f(); SpreadsheetApp.flush(); return r; } finally { l.releaseLock(); } }
function ssSave_(b) {
  const list = Array.isArray(b.items) ? b.items : []; if (!list.length || list.length > 30) throw new Error('Nothing to save.');
  return ssLocked_(() => {
    const o = ssRows_(b.test === true), good = [];
    list.forEach(x => {
      if (x.kind === 'sheet') { if (!ssIdOk_(x.id)) throw new Error('Bad ID.'); if (!x.d || ['draft', 'gone'].indexOf(x.d.st) < 0) throw new Error('Use Issue to issue a sheet.'); if (o[x.id] && o[x.id].d.st === 'issued') throw new Error('That sheet is issued. Change it with Edit, then issue it again.'); }
      else if (x.kind === 'set') { if (!/^X\.[a-z0-9.]{1,40}$/i.test(String(x.id))) throw new Error('Bad ID.'); }
      else throw new Error('Bad kind.');
      good.push(x);
    });
    ssPut_(b, good); return { ok: true, saved: good.map(x => x.id) };
  });
}
function ssIssue_(b) {
  const d = b.d, id = String(b.id || ''); if (!ssIdOk_(id)) throw new Error('Bad ID.');
  if (!d || !(d.areas || []).length || !(d.prods || []).length || !(d.ha > 0) || !d.app || !d.app.n || !/^\d{4}-\d{2}-\d{2}$/.test(d.date || '') || !d.rig || !(d.rig.lha > 0) || !(d.tk || []).length) throw new Error('Something is missing from the sheet.');
  if (!d.prods.every(p => p.r > 0 && p.n)) throw new Error('A product has no rate.');
  const out = { ok: true, id: id, notes: [] }, test = b.test === true;
  ssLocked_(() => {
    const o = ssRows_(test), was = o[id]; if (was && was.d.st === 'issued' && o['C' + id] && !o['C' + id].d.redo) throw new Error('This one is already sprayed and on record. Copy it to a new sheet instead.');
    d.st = 'issued'; d.at = ssNow_(); d.by = ssText_(b.who, 60); d.rev = was && was.d.rev ? was.d.rev + 1 : 1; d.mix = b.recipe ? 1 : 0;
    ssPut_(b, [{ id: id, kind: 'sheet', d: d, cid: b.cid }]);
  });
  out.d = d;
  if (b.post) { let r; try { r = ssSlack_(b.post, test, id); } catch (e) { r = 'Slack could not be reached. Copy the post and put it in yourself.'; } if (r) out.notes.push(r); else out.posted = 1; }
  try { out.pdf = ssPdf_(id, d, null, b.img, test); } catch (e) { out.notes.push('The PDF copy did not save: ' + msg_(e)); }
  ssLocked_(() => ssPut_(b, [{ id: 'P' + id, kind: 'pdf', d: { sheet: out.pdf || null, st: 'issued', posted: out.posted || 0 } }]));
  if (b.water && d.wat && d.wat.on) { const w = ssAsk_(b, id, d); out.water = w; if (w.err) out.notes.push(w.err); }
  return out;
}
function ssVoid_(b) {
  const id = String(b.id || ''), why = ssText_(b.why, 300); if (why.length < 3) throw new Error('Say why it was pulled.');
  return ssLocked_(() => {
    const o = ssRows_(b.test === true), x = o[id]; if (!x) throw new Error('That sheet is not in the record.');
    if (o['C' + id] && !o['C' + id].d.redo) throw new Error('This one was sprayed, so it stays on record.');
    const d = Object.assign({}, x.d, { st: 'void', why: why, voidBy: ssText_(b.who, 60), voidAt: ssNow_() }); ssPut_(b, [{ id: id, kind: 'sheet', d: d }]); return { ok: true, d: d };
  });
}
function ssClose_(b) {
  const id = String(b.id || ''), c = b.d || {}, test = b.test === true, miss = [], dig = v => String(v || '').replace(/\D/g, '').length >= 8, num = v => v !== '' && v != null && isFinite(Number(v));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(c.date || '') || c.date > ssToday_()) miss.push('the date it was sprayed');
  if (!c.start || !c.finish) miss.push('start and finish times'); if (!(Number(c.ha) > 0)) miss.push('the area sprayed'); if (!(c.areas || []).length || !c.where) miss.push('where it was sprayed');
  if (!num(c.wind) || Number(c.wind) < 0) miss.push('wind speed'); if (!c.dir) miss.push('wind direction');
  if (!c.app || !c.app.n || !dig(c.app.ph)) miss.push("the applicator's name and phone number"); if (c.sup && c.sup.n && !dig(c.sup.ph)) miss.push("the supervisor's phone number"); if (!c.sign) miss.push('the tick to say it is a true record');
  if (miss.length) throw new Error('Still needed: ' + miss.join(', ') + '.');
  let d, amended = false; const s = ssSettings_(), at = ssNow_();
  const done = ssLocked_(() => {
    const o = ssRows_(test), x = o[id]; if (!x || x.kind !== 'sheet' || x.d.st !== 'issued') throw new Error('That sheet is not issued.');
    d = x.d; const was = o['C' + id]; if (was && b.cid && was.d.cid === b.cid) return { dup: 1, d: was.d };
    amended = !!was; c.at = at; c.by = ssText_(b.who, 60); c.cid = ssText_(b.cid, 60); c.amend = amended ? 1 : 0; c.client = s['Done for'] || '';
    ssPut_(b, [{ id: 'C' + id, kind: 'close', d: c }]);
    const P = ssTab_('People'), pv = P.getDataRange().getValues();
    if (!test) [c.app, c.sup].forEach(q => { if (!q || !q.n || !dig(q.ph)) return; const i = pv.findIndex(r => String(r[0]) === q.n), row = [ssText_(q.n, 60), String(q.ph).replace(/[^\d+ ]/g, '').trim().slice(0, 20), ssText_(q.ac || (i > 0 ? pv[i][2] : ''), 30), at, c.by]; if (i > 0) { if (String(pv[i][1]) !== row[1] || (q.ac && String(pv[i][2]) !== row[2])) P.getRange(i + 1, 1, 1, 5).setNumberFormat('@').setValues([row]); } else { ssAppend_('People', [row]); pv.push(row); } });
    return { dup: 0 };
  });
  if (done.dup) return { ok: true, d: done.d, notes: [] };
  const out = { ok: true, d: c, notes: [] };
  try { out.pdf = ssPdf_(id, d, c, b.img, test); } catch (e) { out.notes.push('The PDF copy did not save: ' + msg_(e)); }
  ssLocked_(() => {
    ssAppend_('Register', d.prods.map(p => {
      const used = Number((c.amts || {})[p.id]) || Math.round(p.r * c.ha * 1000) / 1000;
      return [at, id, amended ? 'Amended: replaces the earlier rows for this sheet' : 'Record', ssText_(p.sn || p.n, 90), ssText_(p.ap, 30), ssText_(p.ai, 160), c.date, c.start, c.finish, String(p.r), p.u + '/ha', String(used), p.u, String(c.ha), String(d.rig.lha), ssText_(d.situ || 'Golf course turf', 120), ssText_(c.where, 900),
        String(c.wind), ssText_(c.dir, 10), ssText_(c.gust, 8), ssText_(c.temp, 8), ssText_(c.rh, 8), ssText_(c.src, 80), ssText_(c.app.n, 60), ssText_(c.app.ph, 20), ssText_(c.sup && c.sup.n, 60), ssText_(c.sup && c.sup.ph, 20), ssText_(c.client, 160),
        ssText_([d.rig.s, d.rig.nz, d.rig.sp, d.rig.pr].filter(String).join(', '), 160), ssText_(p.tn || p.why, 120), ssText_((c.batch || {})[p.id], 60), d.wat && d.wat.on ? String(c.wmm || d.wat.mm) : '', ssText_(c.notes, 500), c.by, out.pdf ? out.pdf.url : '', test ? 'Yes' : ''];
    }));
    const pf = (ssRows_(test)['P' + id] || { d: {} }).d; ssPut_(b, [{ id: 'P' + id, kind: 'pdf', d: Object.assign({}, pf, { record: out.pdf || null }) }]);
  });
  return out;
}

/* ---- Slack: straight to #spraying through Slack's own incoming webhook (the address in Settings). No Zapier: on 29 Dec 2026 Zapier hit its
   monthly task limit, answered OK to every post and held them all ---- */
function ssSlack_(text, test, id) {
  if (test) return 'Practice: nothing goes to Slack.';
  const u = ssSettings_()['Slack post address']; if (!/^https:\/\/hooks\.slack\.com\//.test(u || '')) return 'Not posted in #spraying yet. Copy the post and put it in yourself.';
  const r = UrlFetchApp.fetch(u, { method: 'post', contentType: 'application/json', payload: JSON.stringify({ text: String(text).slice(0, 3500), unfurl_links: false, unfurl_media: false }), muteHttpExceptions: true });
  return r.getResponseCode() === 200 ? '' : 'Slack did not take the post (' + r.getResponseCode() + '). Copy the post and put it in yourself.';
}

/* ---- watering in: writes the request, then starts the Claude task. Claude writes back in Water results. It only sets run times, never runs anything ---- */
function ssAsk_(b, id, d) {
  const test = b.test === true, w = d.wat || {}, mm = Number(b.mm || w.mm), n = Math.max(1, Math.round(Number(b.passes || w.passes || 1)));
  if (!(mm > 0 && mm <= 15)) return { err: 'Watering not asked for: millimetres have to be between 0 and 15.' }; if (n > 12) return { err: 'Watering not asked for: 12 passes at the most.' };
  if (!(w.prog || []).length) return { err: 'No wash-in program covers those areas.' };
  const rq = 'W' + Date.now().toString(36).toUpperCase(), rec = { rq: rq, mm: mm, passes: n, prog: w.prog, at: ssNow_(), by: ssText_(b.who, 60) };
  const s = ssSettings_(), key = ssProp_('CLAUDE_KEY'), url = s['Claude address'];
  if (test) rec.res = { st: 'test', msg: 'Practice: Claude was not asked.' };
  ssLocked_(() => {
    ssAppend_('Water requests', [[rec.at, rq, id, ssText_(d.n, 120), rec.by, String(mm), String(n), w.prog.map(x => '#' + x).join(', '), String(w.within || ''), d.date, d.start || '', ssText_(d.where, 900), ssText_((w.miss || []).join(', '), 200), JSON.stringify({ holes: w.holes || {}, areas: d.areas }), test ? 'Yes' : '']]);
    ssPut_(b, [{ id: 'W' + id, kind: 'water', d: rec }]);
  });
  if (test) return rec;
  if (!key || !/^https:\/\/api\.anthropic\.com\//.test(url || '')) return Object.assign(rec, { err: 'Watering is asked for. Claude sets it on the next hourly run, about 40 past the hour from 5:40 am to 9:40 pm. Wait for Ready to run.' });
  const r = UrlFetchApp.fetch(url, { method: 'post', contentType: 'application/json', headers: { Authorization: 'Bearer ' + key, 'anthropic-version': '2023-06-01', 'anthropic-beta': 'experimental-cc-routine-2026-04-01' }, payload: JSON.stringify({ text: 'Water request ' + rq }), muteHttpExceptions: true });
  return r.getResponseCode() < 300 ? rec : Object.assign(rec, { err: 'Claude did not answer straight away (' + r.getResponseCode() + '). It sets the watering on the next hourly run, about 40 past the hour. Wait for Ready to run.' });
}
function ssWater_(b) {
  const o = ssRows_(b.test === true)[String(b.id)]; if (!o || o.d.st !== 'issued') throw new Error('That sheet is not issued.');
  if (b.role !== 'office') throw new Error('Only Andy, Ben or Neil can do that.');
  const w = ssAsk_(b, o.id, o.d); if (w.err && !w.rq) throw new Error(w.err); return { ok: true, water: w, notes: w.err ? [w.err] : [] };
}

/* ---- the PDF copies ---- */
function ssFolder_(date, test) {
  const sub = (f, n) => { const i = f.getFoldersByName(n); return i.hasNext() ? i.next() : f.createFolder(n); }, root = DriveApp.getFolderById(ssProp_('FOLDER_ID'));
  if (test) return sub(root, 'Practice');
  const m = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], p = date.split('-'); return sub(sub(root, p[0]), p[1] + ' ' + m[Number(p[1]) - 1]);
}
function ssPdf_(id, d, c, img, test) {
  const e = v => String(v == null ? '' : v).replace(/[&<>"]/g, x => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[x])), D = x => Utilities.formatDate(Utilities.parseDate(x + ' 12:00', TZ, 'yyyy-MM-dd HH:mm'), TZ, 'EEE d MMM yyyy');
  const T = v => { const q = String(v || '').split(':'); return q.length < 2 ? '' : ((+q[0] % 12) || 12) + ':' + q[1] + (+q[0] < 12 ? ' am' : ' pm'); }, rt = (r, u) => r < 1 ? Math.round(r * 10000) / 10 + (u === 'kg' ? ' g/ha' : ' mL/ha') : Math.round(r * 1000) / 1000 + ' ' + u + '/ha', am = (v, u) => v < 1 ? Math.round(v * 1000) + (u === 'kg' ? ' g' : ' mL') : Math.round(v * 100) / 100 + ' ' + u;
  const row = (a, b) => b === '' || b == null ? '' : '<tr><th>' + e(a) + '</th><td>' + b + '</td></tr>', ha = c ? Number(c.ha) : d.ha;
  const pic = /^data:image\/(jpeg|png);base64,[A-Za-z0-9+\/=]{100,900000}$/.test(img || '') ? '<img src="' + img + '" style="width:100%;border:1px solid #bbb">' : '';
  let h = '<html><head><meta charset="utf-8"><style>@page{size:A4;margin:13mm}body{font:10.5pt Arial,sans-serif;color:#111}h1{font-size:17pt;margin:0 0 2pt}h2{font-size:12pt;margin:13pt 0 4pt;border-bottom:1.5pt solid #2f6b3a;padding-bottom:2pt}table{border-collapse:collapse;width:100%}th,td{text-align:left;vertical-align:top;padding:3.5pt 5pt;border-bottom:.5pt solid #ccc}.k th{width:32%;color:#444;font-weight:normal}.p th{background:#eef4ee}.s{color:#555;font-size:9pt}</style></head><body>';
  h += '<h1>' + (c ? 'Spray record' : 'Spray sheet') + ': ' + e(d.n) + '</h1><div class="s">' + (test ? 'PRACTICE, NOT A RECORD. ' : '') + 'Sheet ' + id + (d.rev > 1 ? ', version ' + d.rev : '') + '. Issued by ' + e(d.by) + ', ' + e(String(d.at).slice(0, 16).replace('T', ' ')) + (c ? '. Record ' + (c.amend ? 'amended' : 'entered') + ' by ' + e(c.by) + ', ' + e(c.at.slice(0, 16).replace('T', ' ')) : '') + '</div>';
  if (c) h += '<h2>What was done</h2><table class="k">' + row('Date used', D(c.date)) + row('Start and finish', T(c.start) + ' to ' + T(c.finish)) + row('Situation', e(d.situ || 'Golf course turf')) + row('Location', e(c.where)) + row('Area sprayed', c.ha + ' ha') + row('Wind', c.wind + ' km/h from the ' + e(c.dir) + (c.gust ? ', gusts ' + e(c.gust) + ' km/h' : '')) + row('Temperature and humidity', [c.temp !== '' && c.temp != null ? e(c.temp) + ' °C' : '', c.rh !== '' && c.rh != null ? e(c.rh) + ' %' : ''].filter(String).join(', ')) + row('Weather read from', e(c.src)) +
    row('Applicator', e(c.app.n) + ', ' + e(c.app.ph) + (c.app.ac ? ', ACUP ' + e(c.app.ac) : '')) + row('Supervisor', c.sup && c.sup.n ? e(c.sup.n) + ', ' + e(c.sup.ph) : '') + row('Done for', e(c.client)) + row('Watered in', d.wat && d.wat.on ? e(c.wmm || d.wat.mm) + ' mm' : '') + row('Notes', e(c.notes)) + '</table>';
  else h += '<h2>The job</h2><table class="k">' + row('Date', D(d.date) + (d.start ? ', ' + T(d.start) + ' start' : '')) + row('Where', e(d.where)) + row('Area', d.ha + ' ha') + row('Applicator', e(d.app.n)) + row('Supervisor', e(d.sup && d.sup.n)) + row('Water in', d.wat && d.wat.on ? d.wat.mm + ' mm in ' + d.wat.passes + ' pass' + (d.wat.passes > 1 ? 'es' : '') : 'No') + row('Keep off until', e(d.ree)) + row('Notes', e(d.notes).replace(/\n/g, '<br>')) + '</table>';
  h += '<h2>Products</h2><table class="p"><tr><th>Product</th><th>APVMA no.</th><th>Rate</th><th>' + (c ? 'Used' : 'Total') + '</th><th>For</th>' + (c ? '<th>Batch</th>' : '') + '</tr>' + d.prods.map(p => '<tr><td><b>' + e(p.sn || p.n) + '</b><br><span class="s">' + e(p.ai) + '</span></td><td>' + e(p.ap) + '</td><td>' + rt(p.r, p.u) + '</td><td>' + am(c && Number((c.amts || {})[p.id]) || p.r * ha, p.u) + '</td><td>' + e(p.tn || p.why) + '</td>' + (c ? '<td>' + e((c.batch || {})[p.id]) + '</td>' : '') + '</tr>').join('') + '</table>';
  h += '<h2>Sprayer</h2><table class="k">' + row('Sprayer', e(d.rig.s)) + row('Water', d.rig.lha + ' L/ha') + row('Nozzles', e(d.rig.nz)) + row('Speed', e(d.rig.sp)) + row('Pressure', e(d.rig.pr)) + row('Boom height', e(d.rig.bh)) + row('Tanks', d.tk.map(t => (t.n > 1 ? t.n + ' x ' : '') + Math.round(t.l) + ' L (' + Math.round(t.ha * 100) / 100 + ' ha)').join(' + ')) + '</table>' + (pic ? '<h2 style="page-break-before:always">Areas</h2>' + pic : '') + '</body></html>';
  const name = (c ? c.date : d.date) + ' ' + String(d.n).replace(/[^\w \-().]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 90) + ' ' + id + (c ? ' RECORD' + (c.amend ? ' amended ' + Utilities.formatDate(new Date(), TZ, 'yyyyMMdd HHmm') : '') : ' sheet' + (d.rev > 1 ? ' v' + d.rev : '')) + '.pdf';
  const f = ssFolder_(c ? c.date : d.date, test).createFile(Utilities.newBlob(h, 'text/html', 'x.html').getAs('application/pdf').setName(name)); return { id: f.getId(), url: f.getUrl(), name: name };
}
