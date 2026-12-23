/**
 * Ranfurlie Clip Log - backend for the clip page (andranf.github.io/ranfurlie-greens/clip/).
 *
 * Lives in its OWN file in the "Ranfurlie Safety" Apps Script project, BELOW Code.gs in the file list: it wraps doGet/doPost
 * and passes every other action straight through unchanged. The numbers go in their own Google Sheet, "Ranfurlie Clip Log"
 * (CL_SHEET_ID), not in the safety register.
 *
 *   GET  action=clipData   every green logged since `from` (default 45 days back) + the crew names for the picker
 *   POST action=clipSave   one green, one number. Saved on its own, straight away.
 *
 * The Log tab is ADD ONLY. Nothing here edits or deletes a row. A corrected number is a new row; the latest row for a
 * date + green is the one that counts, and the earlier ones stay as the record.
 * Manual run from the editor: clSelfTest (checks the routing, writes nothing).
 * Added 23 Dec 2026.
 */

const CL_SHEET_ID = '1zw3gs7iNQZIG3KhPb596INseJQqqc72jH_g-amALC3M';
const CL_HEAD = ['Date', 'Green', 'Litres', 'Logged by', 'Logged at', 'Source', 'Client ID', 'Test', 'Device'];
const CL_MAX_L = 150;      // more than this in one green is a typing slip
const CL_BACK_DAYS = 10;   // how far back a green can be logged for

/* ---- routing: wrap doGet / doPost (nothing else changes) ---- */
(function () {
  const g = globalThis;
  const prevGet = g.doGet, prevPost = g.doPost;
  if (typeof prevGet !== 'function' || typeof prevPost !== 'function') return;
  g.doGet = function (e) {
    const p = (e && e.parameter) || {};
    if (p.action === 'clipData') {
      try { return json_(clData_(p)); } catch (err) { return json_({ ok: false, error: msg_(err) }); }
    }
    return prevGet(e);
  };
  g.doPost = function (e) {
    let b = null;
    try { b = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (err) { b = null; }
    if (b && b.action === 'clipSave') {
      try { return json_(clSave_(b)); } catch (err) { return json_({ ok: false, error: msg_(err) }); }
    }
    return prevPost(e);
  };
})();

function clSelfTest() {
  const ping = JSON.parse(doGet({ parameter: { action: 'ping' } }).getContent());
  const data = JSON.parse(doGet({ parameter: { action: 'clipData' } }).getContent());
  Logger.log('ping ok=' + ping.ok + ' | clipData ok=' + data.ok + ' rows=' + (data.rows || []).length + ' staff=' + (data.staff || []).length + ' ' + (data.error || ''));
}

/* ---- helpers ---- */
function clLog_() {
  const sh = SpreadsheetApp.openById(CL_SHEET_ID).getSheetByName('Log');
  if (!sh) throw new Error('The clip log sheet is missing its Log tab.');
  return sh;
}

function clDay_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, TZ, 'yyyy-MM-dd');
  const s = String(v || '').trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : '';
}

function clGreen_(v) {
  const s = String(v == null ? '' : v).trim();
  if (/^(ppg|practice)$/i.test(s)) return 'Practice';
  const n = Number(s);
  return Number.isInteger(n) && n >= 1 && n <= 18 ? String(n) : '';
}

function clAt_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, TZ, "yyyy-MM-dd'T'HH:mm:ssXXX");
  return String(v || '');
}

// Every usable row in the order it was written
function clRows_(sh) {
  const vals = sh.getDataRange().getValues();
  const head = vals[0].map(String);
  const ix = {};
  CL_HEAD.forEach(h => { ix[h] = head.indexOf(h); });
  if (ix.Date < 0 || ix.Green < 0 || ix.Litres < 0) throw new Error('The clip log headings have been changed.');
  const get = (r, h) => (ix[h] < 0 ? '' : r[ix[h]]);
  const out = [];
  for (let i = 1; i < vals.length; i++) {
    const r = vals[i], d = clDay_(get(r, 'Date')), g = clGreen_(get(r, 'Green')), raw = get(r, 'Litres');
    if (!d || !g || raw === '' || raw === null || isNaN(Number(raw))) continue;
    out.push({ d: d, g: g, l: Number(raw), by: String(get(r, 'Logged by') || ''), at: clAt_(get(r, 'Logged at')),
      src: String(get(r, 'Source') || ''), cid: String(get(r, 'Client ID') || ''), test: bool_(get(r, 'Test')) });
  }
  return out;
}

// Latest row per date + green; n = how many times that green has been entered for the day
function clCurrent_(rows) {
  const m = {};
  rows.forEach(r => { const k = r.d + '|' + r.g; m[k] = Object.assign({}, r, { n: ((m[k] && m[k].n) || 0) + 1 }); });
  return m;
}

function clStaff_() {
  try {
    return read_(TAB.STAFF).rows.filter(r => isActive_(r) && !isGuest_(r) && /crew/i.test(String(r.Groups || '')))
      .map(r => String(r.Name).trim()).filter(Boolean).sort();
  } catch (e) { return []; }
}

/* ---- read ---- */
function clData_(p) {
  const now = new Date();
  const def = Utilities.formatDate(new Date(now.getTime() - 45 * 86400000), TZ, 'yyyy-MM-dd');
  const from = clDay_(p.from) || def;
  const test = String(p.test || '') === '1';
  const cur = clCurrent_(clRows_(clLog_()).filter(r => r.test === test && r.d >= from));
  const rows = Object.keys(cur).map(k => ({ d: cur[k].d, g: cur[k].g, l: cur[k].l, by: cur[k].by, at: cur[k].at, cid: cur[k].cid, n: cur[k].n }));
  rows.sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
  return { ok: true, today: Utilities.formatDate(now, TZ, 'yyyy-MM-dd'), now: now.toISOString(), rows: rows, staff: clStaff_() };
}

/* ---- save one green ---- */
function clSave_(b) {
  const green = clGreen_(b.green);
  if (!green) throw new Error('Pick a green.');
  const litres = Math.round(Number(b.litres) * 100) / 100;
  if (b.litres === '' || b.litres == null || isNaN(litres) || litres < 0 || litres > CL_MAX_L) throw new Error('Litres must be between 0 and ' + CL_MAX_L + '.');
  const name = String(b.name || '').replace(/\s+/g, ' ').trim().slice(0, 60);
  if (name.length < 2) throw new Error('Pick your name first.');
  const now = new Date();
  const today = Utilities.formatDate(now, TZ, 'yyyy-MM-dd');
  const oldest = Utilities.formatDate(new Date(now.getTime() - CL_BACK_DAYS * 86400000), TZ, 'yyyy-MM-dd');
  const date = clDay_(b.date) || today;
  if (date > today || date < oldest) throw new Error('That day is out of range.');
  const cid = String(b.clientId || '').slice(0, 60);
  const test = b.test === true;
  let at = b.at ? new Date(b.at) : now;
  if (isNaN(at.getTime()) || at > now || at < new Date(now.getTime() - (CL_BACK_DAYS + 1) * 86400000)) at = now;

  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const sh = clLog_();
    const rows = clRows_(sh).filter(r => r.test === test);
    const pack = r => ({ d: r.d, g: r.g, l: r.l, by: r.by, at: r.at, cid: r.cid, n: r.n });
    const cur = clCurrent_(rows)[date + '|' + green];
    if (cid && rows.some(r => r.cid === cid)) return { ok: true, duplicate: true, saved: pack(cur) };
    if (cur && b.replace !== true) {
      if (cur.l === litres) return { ok: true, duplicate: true, saved: pack(cur) };
      return { ok: false, conflict: true, saved: pack(cur), error: 'Already logged' };
    }
    const row = { 'Date': date, 'Green': green, 'Litres': litres, 'Logged by': name, 'Logged at': clAt_(at), 'Source': 'Clip page',
      'Client ID': cid, 'Test': test ? 'Yes' : '', 'Device': String(b.ua || '').slice(0, 160) };
    const rg = sh.getRange(sh.getLastRow() + 1, 1, 1, CL_HEAD.length);
    rg.setNumberFormats([CL_HEAD.map(h => (h === 'Litres' ? '0.##' : '@'))]);
    rg.setValues([CL_HEAD.map(h => row[h])]);
    SpreadsheetApp.flush();
    return { ok: true, saved: { d: date, g: green, l: litres, by: name, at: row['Logged at'], cid: cid, n: ((cur && cur.n) || 0) + 1 } };
  } finally {
    lock.releaseLock();
  }
}
