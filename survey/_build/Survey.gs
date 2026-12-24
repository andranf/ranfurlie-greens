/**
 * Ranfurlie Survey - backend for the survey tool (andranf.github.io/ranfurlie-greens/survey/) and the Survey layers on the hardware map.
 *
 * Lives in its OWN file in the "Ranfurlie Safety" Apps Script project, BELOW Code.gs and Clip.gs: it wraps doGet/doPost and passes
 * every other action straight through unchanged. Everything goes in its own Google Sheet, "Ranfurlie Survey Log" (SV_SHEET_ID).
 *
 *   GET  action=surveyData   every layer, point, line and area as it stands now (rev=<n> answers "same" when nothing has changed)
 *   POST action=surveySave   one or more changes
 *
 * The Log tab is ADD ONLY. Nothing here edits or deletes a row: a change is a new row, a delete is a new row marked Deleted.
 * For each ID the row with the latest "Changed at" counts, so a tablet that was out of signal can't undo newer work.
 * Manual run from the editor: svSelfTest (checks the routing, writes nothing).
 * Added 24 Dec 2026.
 */

const SV_SHEET_ID = '1Q27HEtMZMbM9VxAo8lWNeSvh2CCs5ipWf_EiRnDauDs';
const SV_HEAD = ['Changed at', 'Saved at', 'Kind', 'ID', 'Name', 'Layer ID', 'Who', 'Points', 'Deleted', 'Data', 'Client ID', 'Test', 'Device'];
const SV_MAX_PTS = 800, SV_MAX_CHARS = 49000, SV_MAX_ITEMS = 60;

/* ---- routing: wrap doGet / doPost (nothing else changes) ---- */
(function () {
  const g = globalThis;
  const prevGet = g.doGet, prevPost = g.doPost;
  if (typeof prevGet !== 'function' || typeof prevPost !== 'function') return;
  g.doGet = function (e) {
    const p = (e && e.parameter) || {};
    if (p.action === 'surveyData') {
      try { return json_(svData_(p)); } catch (err) { return json_({ ok: false, error: msg_(err) }); }
    }
    return prevGet(e);
  };
  g.doPost = function (e) {
    let b = null;
    try { b = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (err) { b = null; }
    if (b && b.action === 'surveySave') {
      try { return json_(svSave_(b)); } catch (err) { return json_({ ok: false, error: msg_(err) }); }
    }
    return prevPost(e);
  };
})();

function svSelfTest() {
  const ping = JSON.parse(doGet({ parameter: { action: 'ping' } }).getContent());
  const clip = JSON.parse(doGet({ parameter: { action: 'clipData' } }).getContent());
  const d = JSON.parse(doGet({ parameter: { action: 'surveyData' } }).getContent());
  Logger.log('ping ok=' + ping.ok + ' | clipData ok=' + clip.ok + ' | surveyData ok=' + d.ok + ' rev=' + d.rev + ' items=' + (d.items || []).length + ' staff=' + (d.staff || []).length + ' ' + (d.error || ''));
}

/* ---- helpers ---- */
function svLog_() {
  const sh = SpreadsheetApp.openById(SV_SHEET_ID).getSheetByName('Log');
  if (!sh) throw new Error('The survey sheet is missing its Log tab.');
  return sh;
}

function svStaff_() {
  try {
    return read_(TAB.STAFF).rows.filter(r => isActive_(r) && !isGuest_(r)).map(r => String(r.Name).trim()).filter(Boolean).sort();
  } catch (e) { return []; }
}

function svText_(v, n) {
  const s = String(v == null ? '' : v).replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, n);
  return /^[=+\-@]/.test(s) ? "'" + s : s;   // never let a name turn into a formula
}

/* ---- read ---- */
function svData_(p) {
  const sh = svLog_(), last = sh.getLastRow(), now = new Date().toISOString(), test = String(p.test || '') === '1';
  if (String(p.rev || '') === String(last)) return { ok: true, same: true, rev: last, now: now };
  const items = {};
  if (last > 1) {
    const vals = sh.getRange(1, 1, last, sh.getLastColumn()).getValues(), head = vals[0].map(String), ix = {};
    SV_HEAD.forEach(h => { ix[h] = head.indexOf(h); if (ix[h] < 0) throw new Error('The survey sheet headings have been changed: ' + h); });
    for (let i = 1; i < vals.length; i++) {
      const r = vals[i], id = String(r[ix.ID] || '');
      if (!id || (String(r[ix.Test]) === 'Yes') !== test) continue;
      const ts = Number(r[ix['Changed at']]) || 0;
      if (items[id] && items[id].ts > ts) continue;
      let d = null;
      try { d = JSON.parse(String(r[ix.Data])); } catch (e) { continue; }
      items[id] = { id: id, kind: String(r[ix.Kind]), ts: ts, who: String(r[ix.Who] || ''), del: String(r[ix.Deleted]) === 'Yes' ? 1 : 0, d: d };
    }
  }
  return { ok: true, rev: last, now: now, items: Object.keys(items).map(k => items[k]), staff: svStaff_() };
}

/* ---- save ---- */
function svClean_(it, now) {
  const id = String((it && it.id) || ''), kind = String((it && it.kind) || '');
  if (!/^[LFS][A-Za-z0-9.\-]{2,30}$/.test(id)) throw new Error('Bad ID.');
  if (['layer', 'item', 'set'].indexOf(kind) < 0) throw new Error('Bad kind.');
  const who = svText_(it.who, 60);
  if (who.length < 2) throw new Error('Pick your name first.');
  const d = it.d;
  if (!d || typeof d !== 'object') throw new Error('Nothing to save.');
  let pts = '';
  if (kind === 'item') {
    if (!Array.isArray(d.v) || !d.v.length || d.v.length > SV_MAX_PTS) throw new Error('Between 1 and ' + SV_MAX_PTS + ' points, please.');
    if (!d.v.every(q => Array.isArray(q) && Number(q[0]) > -45 && Number(q[0]) < -9 && Number(q[1]) > 110 && Number(q[1]) < 155)) throw new Error('A position is outside Australia.');
    if (['pt', 'ln', 'ar'].indexOf(d.k) < 0) throw new Error('Bad shape.');
    pts = d.v.length;
  }
  const data = JSON.stringify(d);
  if (data.length > SV_MAX_CHARS) throw new Error('That shape has too many points to save.');
  let ts = Math.round(Number(it.ts)) || now;
  if (ts > now + 60000) ts = now;
  return { ts: ts, kind: kind, id: id, name: svText_(d.n, 80), layer: svText_(d.l, 32), who: who, pts: pts, del: it.del ? 'Yes' : '', data: data, cid: String(it.cid || '').slice(0, 60) };
}

function svSave_(b) {
  const list = Array.isArray(b.items) ? b.items : [];
  if (!list.length || list.length > SV_MAX_ITEMS) throw new Error('Send between 1 and ' + SV_MAX_ITEMS + ' changes at a time.');
  const now = Date.now(), done = [], bad = [], ok = [];
  list.forEach(it => { try { ok.push(svClean_(it, now)); } catch (err) { bad.push({ cid: String((it && it.cid) || ''), error: msg_(err) }); } });
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const sh = svLog_(), last = sh.getLastRow(), ci = SV_HEAD.indexOf('Client ID') + 1;
    const from = Math.max(2, last - 1500), seen = {};
    if (last >= from) sh.getRange(from, ci, last - from + 1, 1).getValues().forEach(r => { if (r[0]) seen[String(r[0])] = 1; });
    const rows = [], dev = svText_(b.ua, 160), test = b.test === true ? 'Yes' : '', at = Utilities.formatDate(new Date(now), TZ, "yyyy-MM-dd'T'HH:mm:ssXXX");
    ok.forEach(o => {
      done.push(o.cid);
      if (o.cid && seen[o.cid]) return;   // already here: the tablet never heard back the first time
      if (o.cid) seen[o.cid] = 1;
      rows.push([o.ts, at, o.kind, o.id, o.name, o.layer, o.who, o.pts, o.del, o.data, o.cid, test, dev]);
    });
    if (rows.length) {
      const need = last + rows.length - sh.getMaxRows();
      if (need > 0) sh.insertRowsAfter(sh.getMaxRows(), need + 500);
      const rg = sh.getRange(last + 1, 1, rows.length, SV_HEAD.length);
      rg.setNumberFormats(rows.map(() => SV_HEAD.map(h => (h === 'Changed at' || h === 'Points' ? '0' : '@'))));
      rg.setValues(rows);
      SpreadsheetApp.flush();
    }
    return { ok: true, done: done, bad: bad, rev: last + rows.length, now: new Date().toISOString() };
  } finally {
    lock.releaseLock();
  }
}
