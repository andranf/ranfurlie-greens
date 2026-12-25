/**
 * Ranfurlie Field Book - backend for the wildlife and plant sticker book.
 *   Staff page:   andranf.github.io/ranfurlie-greens/fieldbook/   (passcode)
 *   Members page: andranf.github.io/ranfurlie-today/book/         (look only, never talks to this script: it reads members/book.json)
 *
 * Lives in its OWN file in the "Ranfurlie Safety" Apps Script project, BELOW Code.gs, Clip.gs and Survey.gs: it wraps doGet/doPost
 * and passes every other action straight through unchanged. Everything goes in its own Google Sheet, "Ranfurlie Field Book".
 *
 *   GET  fbPublic                       what members may see: species found, latest finds by area, photos staff ticked for members
 *   POST fbLogin  {code}                staff passcode in, token out
 *   POST fbData   {token, rev}          everything as it stands now
 *   POST fbSave   {token, items}        one or more changes (Log is ADD ONLY: a change or a removal is a new row)
 *   POST fbPhoto  {token, id, full, small}     POST fbGetPhotos {token, ids, full}
 *
 * The passcode is in the sheet's Settings tab. Change it there and every phone has to put the new one in.
 * Manual runs from the editor: fbSetup (makes the sheet, once), fbSelfTest (checks a save and a photo, then clears up after itself).
 * Added 25 Dec 2026.
 */
const FB_HEAD = {
  Log: ['Changed at', 'Saved at', 'Kind', 'ID', 'Who', 'Species', 'Scientific name', 'Native or introduced', 'Count', 'Seen at', 'Where', 'Latitude', 'Longitude', 'Note', 'Removed', 'Data', 'Client ID', 'Device'],
  'Survey counts': ['Survey ID', 'Date', 'Counted by', 'Spot', 'Minutes', 'Species', 'Scientific name', 'Native or introduced', 'Count'],
  Photos: ['Photo ID', 'Saved at', 'File ID', 'Small'],
  Settings: ['Setting', 'Value', 'What it does']
};
const FB_HIDE = ['bandicoot', 'orchid'];   // where these are never leaves the staff side
const FB_MAX = 60;

/* ---- routing: wrap doGet / doPost (nothing else changes) ---- */
(function () {
  const g = globalThis, prevGet = g.doGet, prevPost = g.doPost;
  if (typeof prevGet !== 'function' || typeof prevPost !== 'function') return;
  g.doGet = function (e) {
    const p = (e && e.parameter) || {};
    if (p.action === 'fbPublic') { try { return json_(fbPublic_()); } catch (err) { return json_({ ok: false, error: 'Not ready.' }); } }
    return prevGet(e);
  };
  const act = { fbLogin: b => fbLogin_(b), fbData: b => fbData_(b), fbSave: b => fbSave_(b), fbPhoto: b => fbPhoto_(b), fbGetPhotos: b => fbGetPhotos_(b) };
  g.doPost = function (e) {
    let b = null;
    try { b = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (err) { b = null; }
    if (b && typeof b.action === 'string' && Object.prototype.hasOwnProperty.call(act, b.action)) {
      try {
        if (b.action !== 'fbLogin' && !fbOk_(b.token)) return json_({ ok: false, locked: true, error: 'Put the staff passcode in again.' });
        return json_(act[b.action](b));
      } catch (err) { return json_({ ok: false, error: msg_(err) }); }
    }
    return prevPost(e);
  };
})();

/* ---- the sheet ---- */
let FB_BOOK_ = null;
function fbBook_() {
  if (FB_BOOK_) return FB_BOOK_;
  const id = PropertiesService.getScriptProperties().getProperty('FB_SHEET_ID');
  if (!id) throw new Error('The field book sheet has not been set up.');
  return (FB_BOOK_ = SpreadsheetApp.openById(id));
}
function fbTab_(n) { const s = fbBook_().getSheetByName(n); if (!s) throw new Error('The field book sheet is missing its ' + n + ' tab.'); return s; }
function fbSetup() {
  const pr = PropertiesService.getScriptProperties();
  if (!pr.getProperty('FB_SHEET_ID')) {
    const ss = SpreadsheetApp.create('Ranfurlie Field Book');   // private to this account until Andy shares it
    Object.keys(FB_HEAD).forEach((n, i) => {
      const sh = i ? ss.insertSheet(n) : ss.getSheets()[0].setName(n), h = FB_HEAD[n];
      sh.getRange(1, 1, 1, h.length).setValues([h]).setFontWeight('bold');
      sh.setFrozenRows(1);
    });
    const w = ['wren', 'galah', 'heron', 'magpie', 'banksia', 'rosella', 'wattle', 'echidna', 'swan', 'kestrel', 'redgum', 'ibis'];
    const r = Utilities.getUuid().replace(/-/g, ''), code = w[parseInt(r.slice(0, 6), 16) % w.length] + String(100000 + parseInt(r.slice(6, 14), 16) % 900000);
    ss.getSheetByName('Settings').getRange(2, 1, 2, 3).setNumberFormat('@').setValues([
      ['Staff passcode', code, 'What staff type once on each phone. Change it here and every phone has to put the new one in.'],
      ['Key', Utilities.getUuid(), 'Used to check phones. Leave it alone.']]);
    pr.setProperty('FB_SHEET_ID', ss.getId());
  }
  if (!pr.getProperty('FB_FOLDER_ID')) pr.setProperty('FB_FOLDER_ID', DriveApp.createFolder('Ranfurlie Field Book photos').getId());   // private too
  Logger.log('Field book sheet: ' + fbBook_().getUrl());
}

/* ---- passcode ---- */
function fbSet_() { const o = {}; fbTab_('Settings').getDataRange().getValues().slice(1).forEach(r => { if (r[0]) o[String(r[0]).trim()] = String(r[1]).trim(); }); return o; }
const fbNorm_ = s => String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9]/g, '');
function fbToken_() { const s = fbSet_(), c = fbNorm_(s['Staff passcode']); if (c.length < 6 || !s.Key) throw new Error('The passcode in the sheet is missing or under 6 characters.'); return sha_('fb|' + s.Key + '|' + c); }
function fbOk_(t) { return typeof t === 'string' && t.length === 64 && t === fbToken_(); }
function fbLogin_(b) {
  const c = CacheService.getScriptCache(), n = Number(c.get('fbTry') || 0);
  if (n >= 40) throw new Error('Too many wrong tries. Wait 10 minutes.');
  const s = fbSet_(), want = fbNorm_(s['Staff passcode']), tok = fbToken_();
  if (fbNorm_(b.code) !== want) { c.put('fbTry', String(n + 1), 600); return { ok: false, error: "That's not the passcode." }; }
  return { ok: true, token: tok };
}

/* ---- read ---- */
function fbItems_() {
  const sh = fbTab_('Log'), last = sh.getLastRow(), items = {};
  if (last > 1) {
    const H = FB_HEAD.Log, ix = n => H.indexOf(n);
    sh.getRange(2, 1, last - 1, H.length).getValues().forEach(r => {
      const id = String(r[ix('ID')] || ''), ts = Number(r[ix('Changed at')]) || 0;
      if (!id || (items[id] && items[id].ts > ts)) return;
      let d; try { d = JSON.parse(String(r[ix('Data')])); } catch (e) { return; }
      items[id] = { id: id, kind: String(r[ix('Kind')]), ts: ts, who: String(r[ix('Who')] || ''), del: String(r[ix('Removed')]) === 'Yes' ? 1 : 0, d: d };
    });
  }
  return { rev: last, list: Object.keys(items).map(k => items[k]) };
}
function fbStaff_() { try { return read_(TAB.STAFF).rows.filter(r => isActive_(r) && !isGuest_(r)).map(r => String(r.Name).trim()).filter(Boolean).sort(); } catch (e) { return []; } }
function fbData_(b) {
  const last = fbTab_('Log').getLastRow(), now = new Date().toISOString();
  if (String(b.rev || '') === String(last)) return { ok: true, same: true, rev: last, now: now };
  const r = fbItems_();
  return { ok: true, rev: r.rev, now: now, items: r.list, staff: fbStaff_() };
}
/* What members may see. No names, notes, positions or times: the species, how many, the area and the date. */
function fbPublic_() {
  const L = fbItems_().list.filter(x => !x.del), out = [], day = t => Utilities.formatDate(new Date(t), TZ, 'yyyy-MM-dd');
  L.forEach(x => {
    if (x.kind === 'sight' && x.d.k) out.push({ k: x.d.k, n: x.d.n, w: x.d.w, t: x.d.t, ph: x.d.mp && x.d.ph ? x.d.ph : '' });
    if (x.kind === 'survey') (x.d.spots || []).forEach(s => Object.keys(s.c || {}).forEach(k => out.push({ k: k, n: s.c[k], w: s.n, t: x.d.z, ph: '' })));
  });
  // newest day first, then by species: walking order would give away where a hidden species was
  out.forEach(o => { o.d = day(o.t); });
  out.sort((a, b) => (a.d !== b.d ? (a.d < b.d ? 1 : -1) : a.k < b.k ? -1 : a.k > b.k ? 1 : 0));
  const found = {}; out.forEach(o => { found[o.k] = (found[o.k] || 0) + 1; });
  const latest = out.slice(0, 40), want = latest.filter(o => o.ph && FB_HIDE.indexOf(o.k) < 0).slice(0, 8).map(o => o.ph), th = want.length ? fbSmall_(want) : {};
  return { ok: true, found: found, latest: latest.map(o => { const hid = FB_HIDE.indexOf(o.k) >= 0, r = { k: o.k, n: o.n, w: hid ? '' : o.w, d: o.d }; if (!hid && th[o.ph]) r.p = th[o.ph]; return r; }) };
}

/* ---- save ---- */
function fbText_(v, n) { const s = String(v == null ? '' : v).replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, n); return /^[=+\-@]/.test(s) ? "'" + s : s; }
function fbClean_(it, now) {
  const id = String((it && it.id) || ''), kind = String((it && it.kind) || ''), d = it && it.d;
  if (!/^[A-Z][A-Za-z0-9.\-]{2,40}$/.test(id)) throw new Error('Bad ID.');
  if (['sight', 'survey', 'spots'].indexOf(kind) < 0) throw new Error('Bad kind.');
  if (!d || typeof d !== 'object' || Array.isArray(d)) throw new Error('Nothing to save.');
  const who = fbText_(it.who, 60); if (who.length < 2) throw new Error('Pick your name first.');
  const pos = (a, o) => Number(a) > -38.2 && Number(a) < -38.05 && Number(o) > 145.15 && Number(o) < 145.35;
  if (kind === 'sight') {
    if (!pos(d.la, d.lo)) throw new Error("That spot isn't on the course.");
    if (!/^[a-z]{0,30}$/.test(String(d.k || ''))) throw new Error('Bad species.');
    if (!(Number(d.n) >= 1 && Number(d.n) <= 999)) throw new Error('Check the count.');
    if (isNaN(Date.parse(d.t))) throw new Error('Check the time.');
    if (d.ph && !/^P[A-Za-z0-9.\-]{2,40}$/.test(String(d.ph))) throw new Error('Bad photo.');
  }
  if (kind === 'survey' && (!Array.isArray(d.spots) || !d.spots.length || d.spots.length > 20 || isNaN(Date.parse(d.a)) || isNaN(Date.parse(d.z)))) throw new Error('That survey is not complete.');
  if (kind === 'spots' && (!Array.isArray(d.s) || !d.s.length || d.s.length > 20 || !d.s.every(q => pos(q[1], q[2])))) throw new Error('Check the survey spots.');
  const data = JSON.stringify(d); if (data.length > 45000) throw new Error('Too much to save in one go.');
  let ts = Math.round(Number(it.ts)) || now; if (ts > now + 60000) ts = now;
  return { id: id, kind: kind, d: d, who: who, ts: ts, del: it.del ? 'Yes' : '', data: data, cid: String(it.cid || '').slice(0, 60), L: it.L && typeof it.L === 'object' ? it.L : {} };
}
function fbSave_(b) {
  const list = Array.isArray(b.items) ? b.items : [];
  if (!list.length || list.length > FB_MAX) throw new Error('Send between 1 and ' + FB_MAX + ' changes at a time.');
  const now = Date.now(), ok = [], bad = [], done = [];
  list.forEach(it => { try { ok.push(fbClean_(it, now)); } catch (err) { bad.push({ cid: String((it && it.cid) || ''), error: msg_(err) }); } });
  const lock = LockService.getScriptLock(); lock.waitLock(25000);
  try {
    const sh = fbTab_('Log'), H = FB_HEAD.Log, last = sh.getLastRow(), from = Math.max(2, last - 1500), seen = {};
    if (last >= from) sh.getRange(from, H.indexOf('Client ID') + 1, last - from + 1, 1).getValues().forEach(r => { if (r[0]) seen[String(r[0])] = 1; });
    const rows = [], cnt = [], at = Utilities.formatDate(new Date(now), TZ, 'yyyy-MM-dd HH:mm'), f = t => Utilities.formatDate(new Date(t), TZ, 'yyyy-MM-dd HH:mm'), dev = fbText_(b.ua, 160);
    ok.forEach(o => {
      done.push(o.cid); if (o.cid && seen[o.cid]) return; if (o.cid) seen[o.cid] = 1;
      const d = o.d, s = o.kind === 'sight';
      rows.push([o.ts, at, o.kind, o.id, o.who, s ? fbText_(o.L.n || (d.name ? 'Not confirmed: ' + d.name : 'Not confirmed'), 80) : '', s ? fbText_(o.L.s, 80) : '', s ? fbText_(o.L.o, 20) : '', s ? Number(d.n) : '',
        s ? f(d.t) : o.kind === 'survey' ? f(d.a) : '', s ? fbText_(d.w, 60) : '', s ? Number(d.la) : '', s ? Number(d.lo) : '', s ? fbText_(d.note, 400) : '', o.del, o.data, o.cid, dev]);
      if (o.kind === 'survey' && !o.del) (Array.isArray(o.L.rows) ? o.L.rows.slice(0, 1000) : []).forEach(q => cnt.push([o.id, f(d.a).slice(0, 10), o.who, fbText_(q[0], 60), Number(q[1]) || 0, fbText_(q[2], 80), fbText_(q[3], 80), fbText_(q[4], 20), Number(q[5]) || 0]));
    });
    const put = (tab, a, text) => { if (!a.length) return; const l = tab.getLastRow(), need = l + a.length - tab.getMaxRows(); if (need > 0) tab.insertRowsAfter(tab.getMaxRows(), need + 500); const g = tab.getRange(l + 1, 1, a.length, a[0].length); g.setNumberFormats(a.map(r => r.map((v, i) => (text(i) ? '@' : 'General')))); g.setValues(a); };
    const num = ['Changed at', 'Count', 'Latitude', 'Longitude'];
    put(sh, rows, i => num.indexOf(H[i]) < 0);
    put(fbTab_('Survey counts'), cnt, i => i !== 4 && i !== 8);
    if (rows.length) SpreadsheetApp.flush();
    return { ok: true, done: done, bad: bad, rev: last + rows.length };
  } finally { lock.releaseLock(); }
}

/* ---- photos: the full one in a private Drive folder, a small one in the sheet so lists open quickly ---- */
function fbPhoto_(b) {
  const id = String(b.id || ''); if (!/^P[A-Za-z0-9.\-]{2,40}$/.test(id)) throw new Error('Bad photo.');
  const jpg = (v, max) => { const m = String(v || '').match(/^data:image\/jpeg;base64,([A-Za-z0-9+\/=]+)$/); if (!m || m[1].length > max) throw new Error('That photo is too big or not a photo.'); return m[1]; };
  const full = jpg(b.full, 1600000), small = jpg(b.small, 48000);
  const lock = LockService.getScriptLock(); lock.waitLock(25000);
  try {
    const sh = fbTab_('Photos'), l = sh.getLastRow();
    if (l > 1 && sh.getRange(2, 1, l - 1, 1).getValues().some(r => String(r[0]) === id)) return { ok: true, id: id, duplicate: true };
    const f = DriveApp.getFolderById(PropertiesService.getScriptProperties().getProperty('FB_FOLDER_ID')).createFile(Utilities.newBlob(Utilities.base64Decode(full), 'image/jpeg', Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HHmm') + ' ' + id + '.jpg'));
    sh.getRange(l + 1, 1, 1, 4).setNumberFormat('@').setValues([[id, Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'), f.getId(), small]]);
    return { ok: true, id: id };
  } finally { lock.releaseLock(); }
}
function fbPhotoRows_(ids) { const sh = fbTab_('Photos'), l = sh.getLastRow(), o = {}; if (l > 1) sh.getRange(2, 1, l - 1, 4).getValues().forEach(r => { if (ids.indexOf(String(r[0])) >= 0) o[String(r[0])] = r; }); return o; }
function fbSmall_(ids) { const r = fbPhotoRows_(ids), o = {}; Object.keys(r).forEach(k => { o[k] = 'data:image/jpeg;base64,' + r[k][3]; }); return o; }
function fbGetPhotos_(b) {
  const ids = (Array.isArray(b.ids) ? b.ids : []).map(String).slice(0, b.full ? 1 : 30);
  if (!b.full) return { ok: true, photos: fbSmall_(ids) };
  const r = fbPhotoRows_(ids)[ids[0]]; if (!r) throw new Error('That photo is missing.');
  return { ok: true, photos: { [ids[0]]: 'data:image/jpeg;base64,' + Utilities.base64Encode(DriveApp.getFileById(String(r[2])).getBlob().getBytes()) } };
}

/* ---- check it from the editor: saves one sighting, one survey and one photo, reads them back, then takes its own rows and file out ---- */
function fbSelfTest() {
  const post = o => JSON.parse(doPost({ postData: { contents: JSON.stringify(o) } }).getContent()), get = p => JSON.parse(doGet({ parameter: p }).getContent()), out = [];
  const code = fbSet_()['Staff passcode'], t = post({ action: 'fbLogin', code: code }).token, L = fbTab_('Log'), P = fbTab_('Photos'), C = fbTab_('Survey counts'), a = [L.getLastRow(), P.getLastRow(), C.getLastRow()];
  const say = (n, v) => out.push((v ? 'ok   ' : 'FAIL ') + n);
  say('passcode gives a token', t && t.length === 64); say('no token, no data', post({ action: 'fbData' }).locked === true); say('no token, no save', post({ action: 'fbSave', items: [] }).locked === true);
  const px = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAAA//EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AN//Z';
  const now = new Date().toISOString(), base = { who: 'Self test', ts: Date.now() };
  say('photo saves', post({ action: 'fbPhoto', token: t, id: 'PTEST1', full: px, small: px }).ok);
  const r = post({ action: 'fbSave', token: t, ua: 'self test', items: [
    Object.assign({ id: 'STEST1', kind: 'sight', cid: 'CTEST1', d: { k: 'bandicoot', n: 2, la: -38.12, lo: 145.244, w: 'Near the 7th', t: now, note: 'secret', ph: 'PTEST1', mp: 1 }, L: { n: 'Southern Brown Bandicoot', s: 'Isoodon obesulus', o: 'Native' } }, base),
    Object.assign({ id: 'STEST2', kind: 'sight', cid: 'CTEST2', d: { k: 'galah', n: 3, la: -38.12, lo: 145.244, w: 'Near the 7th', t: now, note: 'secret', ph: 'PTEST1', mp: 1 }, L: { n: 'Galah' } }, base),
    Object.assign({ id: 'VTEST1', kind: 'survey', cid: 'CTEST3', d: { by: 'Self test', wx: 'Fine', a: now, z: now, spots: [{ n: 'Main dam', sec: 1200, c: { coot: 4 } }] }, L: { rows: [['Main dam', 20, 'Eurasian Coot', 'Fulica atra', 'Native', 4]] } }, base)] });
  say('three saved', r.ok && r.done.length === 3 && !r.bad.length);
  const d = post({ action: 'fbData', token: t }); say('reads back', d.ok && d.items.filter(x => /TEST/.test(x.id)).length === 3); say('staff names load', d.staff.length > 0);
  say('small photo back', post({ action: 'fbGetPhotos', token: t, ids: ['PTEST1'] }).photos.PTEST1 === px); say('full photo back', post({ action: 'fbGetPhotos', token: t, ids: ['PTEST1'], full: 1 }).photos.PTEST1 === px);
  const p = get({ action: 'fbPublic' }), s = JSON.stringify(p), bd = p.latest.find(x => x.k === 'bandicoot'), gl = p.latest.find(x => x.k === 'galah');
  say('members: no names, notes or positions', !/Self test|secret|38\.12|145\.2/.test(s)); say('members: bandicoot spot and photo kept back', bd && bd.w === '' && !bd.p); say('members: galah area and photo shown', gl && gl.w === 'Near the 7th' && !!gl.p);
  try { DriveApp.getFileById(fbPhotoRows_(['PTEST1']).PTEST1[2]).setTrashed(true); } catch (e) { say('test photo binned', false); }
  [[L, a[0]], [P, a[1]], [C, a[2]]].forEach(q => { const n = q[0].getLastRow() - q[1]; if (n > 0 && n < 5) q[0].deleteRows(q[1] + 1, n); });
  say('members: finds not in walking order', p.latest.filter(x => x.d === p.latest[0].d).every((x, i, q) => !i || q[i - 1].k <= x.k));
  say('cleared up', L.getLastRow() === a[0] && P.getLastRow() === a[1] && C.getLastRow() === a[2]);
  say('ping', get({ action: 'ping' }).ok); say('clip log', get({ action: 'clipData' }).ok); say('survey tool', get({ action: 'surveyData' }).ok);
  Logger.log(out.join('\n') + '\n' + (out.some(x => /^FAIL/.test(x)) ? 'SOMETHING FAILED' : 'ALL GOOD'));
}
