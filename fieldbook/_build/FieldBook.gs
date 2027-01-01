/**
 * Ranfurlie Field Book - backend for the wildlife and plant sticker book.
 *   Staff page:   andranf.github.io/ranfurlie-greens/fieldbook/   (passcode)
 *   Members page: andranf.github.io/ranfurlie-today/book/         (look, and send finds in for Andy to approve)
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
 *   POST fbPending / fbDecide {review}  member finds waiting, and approve or deny (review passcode only)
 *
 * TREES (29 Dec 2026), page vegetation/ (fieldbook/trees/ until 2 Jan 2027, which now forwards there). Staff use the staff passcode. Tree contractors have their own, which opens the trees and NOTHING else here.
 *   POST fbtLogin {code}   POST fbtData {token, rev, chk, arev}   POST fbtSave {token, items}   POST fbtPhoto / fbtGetPhotos {token, id(s)}
 *   "Trees 2024" tab = the arborist's audit, never changed. "Tree log" tab = everything since, ADD ONLY. Risk ratings and work still to do are in there,
 *   so none of it ever goes in a public file.
 *
 * PLANTING PLANS (2 Jan 2027), same page, staff passcode ONLY: a contractor's passcode is refused and is never sent a plan.
 *   POST fbpSave {token, items}   plans come back with fbtData when the page sends prev. "Planting plans" tab is ADD ONLY: every save is a new row, the last one counts.
 *
 * MEMBER FINDS come in through a SEPARATE web address, the deployment "Field book members inbox". It is made from a version saved with
 * FB_GATE = 'members', and that version answers fbmSend and fbmStatus and NOTHING ELSE in this project, so the address on the
 * members page can't be used to reach staff names, keys, the survey or the safety register. Always put FB_GATE back to 'off' afterwards.
 * Nothing a member sends is in the book until it is approved. To stop members sending, put Off beside "Member finds" in the Settings tab.
 *
 * Both passcodes are in the sheet's Settings tab. Change one there and phones using it have to put the new one in.
 * Manual runs from the editor: fbSetup (makes the sheet and anything missing), fbSelfTest (checks everything, then clears up after itself).
 * Added 25 Dec 2026.
 */
const FB_HEAD = {
  Log: ['Changed at', 'Saved at', 'Kind', 'ID', 'Who', 'Species', 'Scientific name', 'Native or introduced', 'Count', 'Seen at', 'Where', 'Latitude', 'Longitude', 'Note', 'Removed', 'Data', 'Client ID', 'Device'],
  'Survey counts': ['Survey ID', 'Date', 'Counted by', 'Spot', 'Minutes', 'Species', 'Scientific name', 'Native or introduced', 'Count'],
  Photos: ['Photo ID', 'Saved at', 'File ID', 'Small'],
  'Member finds': ['Sent at', 'ID', 'Status', 'Member name', 'Says it is', 'Count', 'Seen at', 'Where', 'Latitude', 'Longitude', 'Location from', 'Note', 'Photo ID', 'Decided at', 'Decided as', 'Reason given', 'Data', 'Phone'],
  Settings: ['Setting', 'Value', 'What it does'],
  'Trees 2024': ['Tag', 'Area', 'Position', 'Botanical name', 'Common name', 'Origin', 'Height m', 'Canopy radius m', 'Trunk width cm', 'Age', 'Health', 'Structure', 'What was seen', 'Arborist comments', 'Priority', 'Recommended work', 'Work detail', 'Useful life', 'Audit map', 'Casey register no', 'Latitude', 'Longitude', 'Position from'],
  'Tree log': ['Changed at', 'Saved at', 'ID', 'Tag', 'What', 'Date', 'Who', 'From', 'Species', 'Area', 'Work done', 'Priority now', 'Note', 'Photos', 'Latitude', 'Longitude', 'Removed', 'Data', 'Client ID', 'Device'],
  'Planting plans': ['Changed at', 'Saved at', 'ID', 'Plan', 'Status', 'Who', 'Where', 'Size m2', 'Plant in', 'Trees coming out', 'What goes in', 'Notes', 'Removed', 'Data', 'Client ID', 'Device']
};
const FB_HIDE = ['bandicoot', 'orchid'];   // where these are never leaves the staff side
const FB_MAX = 60;
const FB_GATE = 'off';   // 'members' ONLY while making a version for the members inbox, then straight back to 'off'
const FB_LIMIT = { day: 150, hour: 50, phone: 12, waiting: 300 };   // member finds: a day, an hour, a day from one phone, waiting at once

/* ---- routing: wrap doGet / doPost (nothing else changes) ---- */
(function () {
  const g = globalThis, prevGet = g.doGet, prevPost = g.doPost;
  if (typeof prevGet !== 'function' || typeof prevPost !== 'function') return;
  const act = { fbLogin: b => fbLogin_(b), fbData: b => fbData_(b), fbSave: b => fbSave_(b), fbPhoto: b => fbPhoto_(b), fbGetPhotos: b => fbGetPhotos_(b), fbPending: b => fbPending_(), fbDecide: b => fbDecide_(b) };
  const tree = { fbtLogin: b => fbtLogin_(b), fbtData: fbtData_, fbtSave: fbtSave_, fbtPhoto: fbtPhoto_, fbtGetPhotos: fbtGetPhotos_, fbpSave: fbpSave_ };
  if (FB_GATE === 'members') { g.doGet = fbMemGet_; g.doPost = fbMemPost_; return; }
  g.doGet = function (e) {
    const p = (e && e.parameter) || {};
    if (p.action === 'fbPublic') { try { return json_(fbPublic_()); } catch (err) { return json_({ ok: false, error: 'Not ready.' }); } }
    return prevGet(e);
  };
  g.doPost = function (e) {
    let b = null;
    try { b = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (err) { b = null; }
    if (b && typeof b.action === 'string' && Object.prototype.hasOwnProperty.call(act, b.action)) {
      try {
        if (b.action !== 'fbLogin' && !fbOk_(b.token)) return json_({ ok: false, locked: true, error: 'Put the staff passcode in again.' });
        if ((b.action === 'fbPending' || b.action === 'fbDecide') && !fbOk_(b.review, 1)) return json_({ ok: false, relock: true, error: 'Put the review passcode in again.' });
        return json_(act[b.action](b));
      } catch (err) { return json_({ ok: false, error: msg_(err) }); }
    }
    if (b && typeof b.action === 'string' && Object.prototype.hasOwnProperty.call(tree, b.action)) {
      try {
        const role = b.action === 'fbtLogin' ? '' : fbtRole_(b.token);
        if (b.action !== 'fbtLogin' && !role) return json_({ ok: false, locked: true, error: 'Put the passcode in again.' });
        return json_(tree[b.action](b, role));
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
function fbCode_() {
  const w = ['wren', 'galah', 'heron', 'magpie', 'banksia', 'rosella', 'wattle', 'echidna', 'swan', 'kestrel', 'redgum', 'ibis'], r = Utilities.getUuid().replace(/-/g, '');
  return w[parseInt(r.slice(0, 6), 16) % w.length] + String(100000 + parseInt(r.slice(6, 14), 16) % 900000);
}
function fbSetup() {
  const pr = PropertiesService.getScriptProperties();
  if (!pr.getProperty('FB_SHEET_ID')) {
    const ss = SpreadsheetApp.create('Ranfurlie Field Book');   // private to this account until Andy shares it
    Object.keys(FB_HEAD).forEach((n, i) => {
      const sh = i ? ss.insertSheet(n) : ss.getSheets()[0].setName(n), h = FB_HEAD[n];
      sh.getRange(1, 1, 1, h.length).setValues([h]).setFontWeight('bold');
      sh.setFrozenRows(1);
    });
    ss.getSheetByName('Settings').getRange(2, 1, 2, 3).setNumberFormat('@').setValues([
      ['Staff passcode', fbCode_(), 'What staff type once on each phone. Change it here and every phone has to put the new one in.'],
      ['Key', Utilities.getUuid(), 'Used to check phones. Leave it alone.']]);
    pr.setProperty('FB_SHEET_ID', ss.getId());
  }
  if (!pr.getProperty('FB_FOLDER_ID')) pr.setProperty('FB_FOLDER_ID', DriveApp.createFolder('Ranfurlie Field Book photos').getId());   // private too
  const ss = fbBook_();   // anything added since the sheet was made
  Object.keys(FB_HEAD).forEach(n => { if (ss.getSheetByName(n)) return; const sh = ss.insertSheet(n), h = FB_HEAD[n]; sh.getRange(1, 1, 1, h.length).setValues([h]).setFontWeight('bold'); sh.setFrozenRows(1); });
  const have = fbSet_(), st = fbTab_('Settings'), add = [];
  if (!('Review passcode' in have)) add.push(['Review passcode', fbCode_(), "Yours only. Type it in place of the staff one to approve or deny members' finds."]);
  if (!('Member finds' in have)) add.push(['Member finds', 'On', 'Put Off here to stop members sending finds in.']);
  if (!('Tree contractor passcode' in have)) add.push(['Tree contractor passcode', fbCode_(), 'For tree contractors. Opens the trees page and nothing else. Change it when a job is finished to shut them out.']);
  if (add.length) st.getRange(st.getLastRow() + 1, 1, add.length, 3).setNumberFormat('@').setValues(add);
  Logger.log('Field book sheet: ' + ss.getUrl());
}

/* ---- passcode ---- */
function fbSet_() { const o = {}; fbTab_('Settings').getDataRange().getValues().slice(1).forEach(r => { if (r[0]) o[String(r[0]).trim()] = String(r[1]).trim(); }); return o; }
const fbNorm_ = s => String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9]/g, '');
function fbToken_(rev) { const s = fbSet_(), c = fbNorm_(s[rev ? 'Review passcode' : 'Staff passcode']); if (c.length < 6 || !s.Key) throw new Error('The ' + (rev ? 'review' : 'staff') + ' passcode in the sheet is missing or under 6 characters.'); return sha_((rev ? 'fbr|' : 'fb|') + s.Key + '|' + c); }
function fbOk_(t, rev) { return typeof t === 'string' && t.length === 64 && t === fbToken_(rev); }
function fbLogin_(b) {
  const c = CacheService.getScriptCache(), n = Number(c.get('fbTry') || 0);
  if (n >= 40) throw new Error('Too many wrong tries. Wait 10 minutes.');
  const s = fbSet_(), code = fbNorm_(b.code), rev = fbNorm_(s['Review passcode']), tok = fbToken_();
  if (code.length > 5 && code === rev && rev !== fbNorm_(s['Staff passcode'])) return { ok: true, token: tok, review: fbToken_(1) };
  if (code !== fbNorm_(s['Staff passcode'])) { c.put('fbTry', String(n + 1), 600); return { ok: false, error: "That's not the passcode." }; }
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
    if (x.kind === 'sight' && x.d.k) out.push({ k: x.d.k, n: x.d.n, w: x.d.w, t: x.d.t, ph: x.d.mp && x.d.ph ? x.d.ph : '', m: x.d.m ? 1 : 0 });
    if (x.kind === 'survey') (x.d.spots || []).forEach(s => Object.keys(s.c || {}).forEach(k => out.push({ k: k, n: s.c[k], w: s.n, t: x.d.z, ph: '', m: 0 })));
  });
  // newest day first, then by species: walking order would give away where a hidden species was
  out.forEach(o => { o.d = day(o.t); });
  out.sort((a, b) => (a.d !== b.d ? (a.d < b.d ? 1 : -1) : a.k < b.k ? -1 : a.k > b.k ? 1 : 0));
  const found = {}; out.forEach(o => { found[o.k] = (found[o.k] || 0) + 1; });
  const latest = out.slice(0, 40), want = latest.filter(o => o.ph && FB_HIDE.indexOf(o.k) < 0).slice(0, 8).map(o => o.ph), th = want.length ? fbSmall_(want) : {};
  return { ok: true, found: found, latest: latest.map(o => { const hid = FB_HIDE.indexOf(o.k) >= 0, r = { k: o.k, n: o.n, w: hid ? '' : o.w, d: o.d }; if (!hid && th[o.ph]) r.p = th[o.ph]; if (o.m) r.m = 1; return r; }) };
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
    ok.forEach(o => done.push(o.cid));
    return { ok: true, done: done, bad: bad, rev: fbLog_(ok, b.ua) };
  } finally { lock.releaseLock(); }
}

/* writes to the Log and Survey counts tabs; the caller holds the lock */
function fbLog_(ok, ua) {
  const sh = fbTab_('Log'), H = FB_HEAD.Log, last = sh.getLastRow(), from = Math.max(2, last - 1500), seen = {};
  if (last >= from) sh.getRange(from, H.indexOf('Client ID') + 1, last - from + 1, 1).getValues().forEach(r => { if (r[0]) seen[String(r[0])] = 1; });
  const rows = [], cnt = [], at = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'), f = t => Utilities.formatDate(new Date(t), TZ, 'yyyy-MM-dd HH:mm'), dev = fbText_(ua, 160);
  ok.forEach(o => {
    if (o.cid && seen[o.cid]) return; if (o.cid) seen[o.cid] = 1;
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
  return last + rows.length;
}

/* ---- photos: the full one in a private Drive folder, a small one in the sheet so lists open quickly ---- */
function fbPhoto_(b) { const p = fbJpgs_(b), lock = LockService.getScriptLock(); lock.waitLock(25000); try { return fbKeepPhoto_(b.id, p); } finally { lock.releaseLock(); } }
function fbJpgs_(b) {
  const jpg = (v, max) => { const m = String(v || '').match(/^data:image\/jpeg;base64,(\/9j\/[A-Za-z0-9+\/=]+)$/); if (!m || m[1].length > max) throw new Error('That photo is too big or not a photo.'); return m[1]; };
  if (!/^P[A-Za-z0-9.\-]{2,40}$/.test(String(b.id || ''))) throw new Error('Bad photo.');
  return { full: jpg(b.full, 1600000), small: jpg(b.small, 48000) };
}
function fbKeepPhoto_(id, p) {
  const sh = fbTab_('Photos'), l = sh.getLastRow(), at = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HHmm');
  if (l > 1 && sh.getRange(2, 1, l - 1, 1).getValues().some(r => String(r[0]) === id)) return { ok: true, id: id, duplicate: true };
  const f = DriveApp.getFolderById(PropertiesService.getScriptProperties().getProperty('FB_FOLDER_ID')).createFile(Utilities.newBlob(Utilities.base64Decode(p.full), 'image/jpeg', at + ' ' + id + '.jpg'));
  if (l + 1 > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 200);
  sh.getRange(l + 1, 1, 1, 4).setNumberFormat('@').setValues([[id, at, f.getId(), p.small]]);
  return { ok: true, id: id };
}
function fbPhotoRows_(ids) { const sh = fbTab_('Photos'), l = sh.getLastRow(), o = {}; if (l > 1) sh.getRange(2, 1, l - 1, 4).getValues().forEach(r => { if (ids.indexOf(String(r[0])) >= 0) o[String(r[0])] = r; }); return o; }
function fbSmall_(ids) { const r = fbPhotoRows_(ids), o = {}; Object.keys(r).forEach(k => { o[k] = 'data:image/jpeg;base64,' + r[k][3]; }); return o; }
function fbGetPhotos_(b) {
  const ids = (Array.isArray(b.ids) ? b.ids : []).map(String).slice(0, b.full ? 1 : 30);
  if (!b.full) return { ok: true, photos: fbSmall_(ids) };
  const r = fbPhotoRows_(ids)[ids[0]]; if (!r) throw new Error('That photo is missing.');
  return { ok: true, photos: { [ids[0]]: 'data:image/jpeg;base64,' + Utilities.base64Encode(DriveApp.getFileById(String(r[2])).getBlob().getBytes()) } };
}

/* ---- member finds: the inbox (this is all the members' address can do) ---- */
function fbMemGet_() { return json_({ ok: true }); }
function fbMemPost_(e) {
  let b = null; try { b = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (err) { b = null; }
  try { if (b && b.action === 'fbmSend') return json_(fbmSend_(b)); if (b && b.action === 'fbmStatus') return json_(fbmStatus_(b)); }
  catch (err) { return json_(err && err.fix ? { ok: false, error: msg_(err) } : { ok: false, later: true, error: (err && err.say) || 'Busy.' }); }   // fix = the member can put it right; anything else, the phone keeps it and tries again
  return json_({ ok: false, error: 'Not available.' });
}
const fbFix_ = m => Object.assign(new Error(m), { fix: true }), fbLater_ = m => Object.assign(new Error(m), { say: m });
const FB_M = n => FB_HEAD['Member finds'].indexOf(n);
function fbMemRows_() { const sh = fbTab_('Member finds'), l = sh.getLastRow(); return { sh: sh, rows: l > 1 ? sh.getRange(2, 1, l - 1, FB_HEAD['Member finds'].length).getValues() : [] }; }
function fbmSend_(b) {
  const id = String(b.id || ''), dev = String(b.dev || ''), name = fbText_(b.name, 60), now = Date.now(), k = String(b.k || ''), n = Math.round(Number(b.n)), la = Number(b.la), lo = Number(b.lo);
  if (b.web) return { ok: true, id: id };   // a box people never see: only a robot fills it in
  if (!/^M[A-Z0-9]{12,40}$/.test(id) || !/^D[A-Z0-9]{12,40}$/.test(dev)) throw fbFix_('Something went wrong. Close the page and try again.');
  if (name.replace(/[^\p{L}]/gu, '').length < 3) throw fbFix_('Put your first and last name in.');
  if (!/^[a-z]{0,30}$/.test(k)) throw fbFix_('Pick what you saw.');
  if (!(n >= 1 && n <= 999)) throw fbFix_('Check how many.');
  if (!(la > -38.1236 && la < -38.1169 && lo > 145.2378 && lo < 145.2505)) throw fbFix_("That spot isn't on the course.");
  const note = fbText_(b.note, 400), guess = fbText_(b.guess, 60), w = /^Near the \d{1,2}(st|nd|rd|th)$/.test(String(b.w)) ? b.w : '';
  if (!k && !b.full && note.length < 5 && guess.length < 3) throw fbFix_('Add a photo or a few words so we can work out what it was.');
  let seen = Date.parse(b.t); if (isNaN(seen) || seen > now + 300000 || seen < now - 7 * 864e5) seen = now;
  const pid = b.full ? 'P' + id : ''; let p = null; if (pid) try { p = fbJpgs_({ id: pid, full: b.full, small: b.small }); } catch (err) { throw fbFix_(msg_(err)); }
  const busy = 'We have more finds than we can check right now.', c = CacheService.getScriptCache(), ck = 'fbmH' + Math.floor(now / 36e5);
  if (Number(c.get(ck) || 0) >= FB_LIMIT.hour) throw fbLater_(busy);   // a flood is turned away before it can hold up anything else in this project
  if (/^off$/i.test(String(fbSet_()['Member finds'] || '').trim())) throw fbFix_('Members\' finds are closed at the moment.');
  const lock = LockService.getScriptLock(); lock.waitLock(12000);
  try {
    const m = fbMemRows_(), H = FB_HEAD['Member finds'], sent = r => Date.parse(JSON.parse(String(r[FB_M('Data')]) || '{}').at || 0) || 0;
    if (m.rows.some(r => String(r[FB_M('ID')]) === id)) return { ok: true, id: id, duplicate: true };
    const today = m.rows.slice(-1000).filter(r => sent(r) > now - 864e5);
    if (today.filter(r => String(r[FB_M('Phone')]) === dev).length >= FB_LIMIT.phone) throw fbLater_("That's a big day of finds.");
    if (today.length >= FB_LIMIT.day || m.rows.filter(r => r[FB_M('Status')] === 'Waiting').length >= FB_LIMIT.waiting) throw fbLater_(busy);
    if (p) fbKeepPhoto_(pid, p);
    const f = t => Utilities.formatDate(new Date(t), TZ, 'yyyy-MM-dd HH:mm'), src = b.src === 'gps' ? 'Phone GPS' + (Number(b.acc) > 0 ? ', within ' + Math.min(9999, Math.round(Number(b.acc))) + ' m' : '') : 'Tapped on the map';
    const d = { k: k, name: k ? '' : guess, n: n, la: la, lo: lo, w: w, t: new Date(seen).toISOString(), note: note, ph: pid, at: new Date(now).toISOString() };
    const row = { 'Sent at': f(now), ID: id, Status: 'Waiting', 'Member name': name, 'Says it is': fbText_(b.label || guess || 'Not sure', 80), Count: n, 'Seen at': f(seen), Where: d.w, Latitude: la, Longitude: lo, 'Location from': src, Note: note, 'Photo ID': pid, Data: JSON.stringify(d), Phone: dev };
    const l = m.sh.getLastRow(); if (l + 1 > m.sh.getMaxRows()) m.sh.insertRowsAfter(m.sh.getMaxRows(), 300);
    m.sh.getRange(l + 1, 1, 1, H.length).setNumberFormats([H.map(h => (['Count', 'Latitude', 'Longitude'].indexOf(h) < 0 ? '@' : 'General'))]).setValues([H.map(h => (h in row ? row[h] : ''))]);
    SpreadsheetApp.flush(); c.put(ck, String(Number(c.get(ck) || 0) + 1), 3600);
    return { ok: true, id: id };
  } finally { lock.releaseLock(); }
}
/* a phone asking after its own finds: it has to know the ID, and gets the answer and nothing else */
function fbmStatus_(b) {
  const ids = (Array.isArray(b.ids) ? b.ids : []).map(String).slice(0, 60), o = {};
  fbMemRows_().rows.forEach(r => { const i = String(r[FB_M('ID')]); if (ids.indexOf(i) >= 0) o[i] = { s: String(r[FB_M('Status')]), k: r[FB_M('Status')] === 'Approved' ? String(r[FB_M('Decided as')]) : '', why: r[FB_M('Status')] === 'Denied' ? String(r[FB_M('Reason given')]) : '' }; });
  return { ok: true, finds: o };
}

/* ---- member finds: Andy's side ---- */
function fbPending_() {
  const w = fbMemRows_().rows.filter(r => r[FB_M('Status')] === 'Waiting');
  return { ok: true, waiting: w.length, finds: w.slice(0, 60).map(r => { const d = JSON.parse(String(r[FB_M('Data')])); return { id: String(r[FB_M('ID')]), by: String(r[FB_M('Member name')]), src: String(r[FB_M('Location from')]), d: d }; }) };
}
function fbDecide_(b) {
  const id = String(b.id || ''), yes = b.yes === true, why = fbText_(b.why, 120), who = fbText_(b.who, 60) || 'Reviewer', L = b.L && typeof b.L === 'object' ? b.L : {};
  let save = null, out = null;
  const lock = LockService.getScriptLock(); lock.waitLock(25000);
  try {
    const m = fbMemRows_(), i = m.rows.findIndex(r => String(r[FB_M('ID')]) === id); if (i < 0) throw new Error('That one has gone.');
    const r = m.rows[i], st = String(r[FB_M('Status')]); if (st !== 'Waiting') return { ok: true, already: st };
    const d = JSON.parse(String(r[FB_M('Data')]));
    if (yes) {
      const k = String(b.k || ''), nm = fbText_(b.name, 60), n = Math.round(Number(b.n)) || d.n;
      if (!k && nm.length < 3) throw new Error('Say what it is before you approve it.');
      const v = { k: k, name: k ? '' : nm, n: n, la: d.la, lo: d.lo, w: d.w, t: d.t, note: d.note || '', m: 1 }; if (!k) v.ok = 1; if (d.ph) { v.ph = d.ph; if (b.show === true && FB_HIDE.indexOf(k) < 0) v.mp = 1; }
      save = fbClean_({ id: 'S' + id, kind: 'sight', who: 'A member', ts: Date.now(), cid: 'A' + id, d: v, L: L }, Date.now());   // throws before anything is written if it's not right
      out = { item: { id: save.id, kind: 'sight', ts: save.ts, who: 'A member', del: 0, d: v } };
      fbLog_([save], 'approved by ' + who);
    } else if (d.ph) fbBinPhoto_(d.ph);
    const put = (h, v) => m.sh.getRange(i + 2, FB_M(h) + 1, 1, 1).setNumberFormat('@').setValues([[v]]);
    put('Status', yes ? 'Approved' : 'Denied'); put('Decided at', Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm')); if (yes) put('Decided as', save.d.k || save.d.name); else put('Reason given', why);
    SpreadsheetApp.flush();
    return Object.assign({ ok: true }, out || {});
  } finally { lock.releaseLock(); }
}
function fbBinPhoto_(id) { const sh = fbTab_('Photos'), l = sh.getLastRow(); if (l < 2) return; const v = sh.getRange(2, 1, l - 1, 3).getValues(), i = v.findIndex(r => String(r[0]) === id); if (i < 0) return; try { DriveApp.getFileById(String(v[i][2])).setTrashed(true); } catch (e) {} sh.deleteRows(i + 2, 1); }

/* ---- trees ---- */
const FBT_KIND = { fine: 'Checked, looks fine', limb: 'Lost a limb', gone: 'Removed', work: 'Work done', look: 'Needs a look', note: 'Note', move: 'Position fixed' };
const FBT_PRI = ['High', 'Moderate', 'Low', 'None'];
const FB_T = n => FB_HEAD['Trees 2024'].indexOf(n), FB_TL = n => FB_HEAD['Tree log'].indexOf(n);
function fbtRole_(t) {
  if (typeof t !== 'string' || t.length !== 64) return '';
  const s = fbSet_(), a = fbNorm_(s['Staff passcode']), c = fbNorm_(s['Tree contractor passcode']); if (!s.Key) return '';
  if (a.length > 5 && t === sha_('fb|' + s.Key + '|' + a)) return 'staff';
  return c.length > 5 && t === sha_('fbc|' + s.Key + '|' + c) ? 'contractor' : '';
}
function fbtLogin_(b) {
  const s = fbSet_(), code = fbNorm_(b.code), c = fbNorm_(s['Tree contractor passcode']);
  if (Number(CacheService.getScriptCache().get('fbTry') || 0) < 40 && s.Key && c.length > 5 && code === c && c !== fbNorm_(s['Staff passcode']) && c !== fbNorm_(s['Review passcode'])) return { ok: true, token: sha_('fbc|' + s.Key + '|' + c), role: 'contractor' };
  const r = fbLogin_(b); return r.ok ? { ok: true, token: r.token, role: 'staff' } : r;   // same count of wrong tries as the book
}
function fbtAudit_() { const sh = fbTab_('Trees 2024'), l = sh.getLastRow(); return l > 1 ? sh.getRange(2, 1, l - 1, FB_HEAD['Trees 2024'].length).getValues() : []; }
function fbtRows_() {
  const sh = fbTab_('Tree log'), l = sh.getLastRow(), o = {};
  if (l > 1) sh.getRange(2, 1, l - 1, FB_HEAD['Tree log'].length).getValues().forEach(r => {
    const id = String(r[FB_TL('ID')] || ''), ts = Number(r[FB_TL('Changed at')]) || 0; if (!id || (o[id] && o[id].ts > ts)) return;
    let d; try { d = JSON.parse(String(r[FB_TL('Data')])); } catch (e) { return; }
    o[id] = { id: id, ts: ts, who: String(r[FB_TL('Who')]), role: String(r[FB_TL('From')]), del: String(r[FB_TL('Removed')]) === 'Yes' ? 1 : 0, d: d };
  });
  return { rev: l, items: o };
}
function fbtData_(b, role) {
  const out = { ok: true, role: role };
  if (b.chk) { const a = fbtAudit_(), h = sha_(JSON.stringify(a)).slice(0, 16); out.arev = h; if (String(b.arev || '') !== h) { out.head = FB_HEAD['Trees 2024']; out.trees = a; } }
  if (role === 'staff' && b.prev !== undefined) { const pl = fbTab_('Planting plans').getLastRow(); out.prev = pl; if (String(b.prev || '') !== String(pl)) { const q = fbpRows_().items; out.plans = Object.keys(q).map(k => q[k]); } }
  const last = fbTab_('Tree log').getLastRow();
  if (String(b.rev || '') === String(last)) { out.same = true; out.rev = last; return out; }
  const r = fbtRows_(); out.rev = r.rev;
  out.items = Object.keys(r.items).map(k => { const x = r.items[k]; return role === 'contractor' && x.role !== 'contractor' ? Object.assign({}, x, { who: 'Course staff' }) : x; });
  if (role === 'staff') out.staff = fbStaff_();
  return out;
}
function fbtClean_(it, role, now, tags, have) {
  const id = String((it && it.id) || ''), s = it && it.d, who = fbText_(it && it.who, 80);
  if (!/^T[A-Z0-9]{4,40}$/.test(id)) throw new Error('Bad ID.');
  if (!s || typeof s !== 'object' || Array.isArray(s)) throw new Error('Nothing to save.');
  if (who.length < 2) throw new Error('Put your name in first.');
  if (!Object.prototype.hasOwnProperty.call(FBT_KIND, String(s.k))) throw new Error('Pick what happened.');
  const t = tags[String(s.g)]; if (!t) throw new Error('No tree has that tag.');
  if (!/^20\d\d-\d\d-\d\d$/.test(String(s.on)) || isNaN(Date.parse(s.on)) || Date.parse(s.on) > now + 864e5) throw new Error('Check the date.');
  const was = have[id]; if (was && role === 'contractor' && was.role !== 'contractor') throw new Error('Course staff logged that one, so only they can change it.');
  if (was && String(was.d.g) !== String(s.g)) throw new Error('That entry belongs to another tree.');
  const d = { g: Number(s.g), k: String(s.k), on: String(s.on), n: String(s.n || '').replace(/[\u0000-\u0009\u000b-\u001f]+/g, ' ').trim().slice(0, 600) };
  if (s.pr) { if (FBT_PRI.indexOf(String(s.pr)) < 0) throw new Error('Bad priority.'); d.pr = String(s.pr); }
  if (d.k === 'work') { d.w = (Array.isArray(s.w) ? s.w : []).slice(0, 12).map(x => String(x).replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, 60)).filter(Boolean); d.left = s.left ? 1 : 0; if (!d.w.length && d.n.length < 3) throw new Error('Say what was done.'); }
  if ((d.k === 'note' || d.k === 'look') && d.n.length < 3) throw new Error('Add a few words.');
  if (d.k === 'move') { d.la = Number(s.la); d.lo = Number(s.lo); if (!(d.la > -38.1245 && d.la < -38.1165 && d.lo > 145.2375 && d.lo < 145.2512)) throw new Error("That spot isn't on the course."); }
  if (s.ph) { d.ph = (Array.isArray(s.ph) ? s.ph : []).map(String).slice(0, 6); if (!d.ph.every(p => /^PTR-[A-Z0-9]{8,38}$/.test(p))) throw new Error('Bad photo.'); }
  let ts = Math.round(Number(it.ts)) || now; if (ts > now + 60000) ts = now;
  return { id: id, d: d, who: who, role: was ? was.role : role, ts: ts, del: it.del ? 'Yes' : '', cid: String(it.cid || '').slice(0, 60), t: t };
}
function fbtSave_(b, role) {
  const list = Array.isArray(b.items) ? b.items : [], now = Date.now(), ok = [], bad = [], done = [];
  if (!list.length || list.length > FB_MAX) throw new Error('Send between 1 and ' + FB_MAX + ' changes at a time.');
  const lock = LockService.getScriptLock(); lock.waitLock(25000);
  try {
    const tags = {}; fbtAudit_().forEach(r => { tags[String(r[0])] = { s: r[FB_T('Common name')], a: r[FB_T('Area')] }; });
    const sh = fbTab_('Tree log'), H = FB_HEAD['Tree log'], cur = fbtRows_(), have = cur.items, seen = {};
    const from = Math.max(2, cur.rev - 1500); if (cur.rev >= from) sh.getRange(from, FB_TL('Client ID') + 1, cur.rev - from + 1, 1).getValues().forEach(r => { if (r[0]) seen[String(r[0])] = 1; });
    list.forEach(it => { try { const o = fbtClean_(it, role, now, tags, have); have[o.id] = o; ok.push(o); } catch (err) { bad.push({ cid: String((it && it.cid) || ''), error: msg_(err) }); } });
    const at = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'), rows = [];
    ok.forEach(o => {
      done.push(o.cid); if (o.cid && seen[o.cid]) return; if (o.cid) seen[o.cid] = 1; const d = o.d;
      // a removal keeps the name of whoever made it in Who; the entry it takes out keeps its own row above
      rows.push([o.ts, at, o.id, d.g, FBT_KIND[d.k], d.on, o.who, o.role, fbText_(o.t.s, 80), fbText_(o.t.a, 60), fbText_((d.w || []).join(', ') + (d.k === 'work' && d.left ? ' (more to do)' : ''), 300), d.pr || '', fbText_(d.n, 600), (d.ph || []).join(', '), d.la || '', d.lo || '', o.del, JSON.stringify(d), o.cid, fbText_(b.ua, 160)]);
    });
    if (rows.length) {
      const l = sh.getLastRow(), need = l + rows.length - sh.getMaxRows(), num = ['Changed at', 'Tag', 'Latitude', 'Longitude']; if (need > 0) sh.insertRowsAfter(sh.getMaxRows(), need + 500);
      const g = sh.getRange(l + 1, 1, rows.length, H.length); g.setNumberFormats(rows.map(() => H.map(h => (num.indexOf(h) < 0 ? '@' : 'General')))); g.setValues(rows); SpreadsheetApp.flush();
    }
    return { ok: true, done: done, bad: bad, rev: sh.getLastRow() };
  } finally { lock.releaseLock(); }
}
/* tree photos share the photo folder and tab, but only IDs starting PTR- can be put in or read from the trees page */
function fbtPhoto_(b) { if (!/^PTR-[A-Z0-9]{8,38}$/.test(String(b.id || ''))) throw new Error('Bad photo.'); return fbPhoto_(b); }
function fbtGetPhotos_(b) { const ids = (Array.isArray(b.ids) ? b.ids : []).map(String).filter(i => /^PTR-[A-Z0-9]{8,38}$/.test(i)); if (!ids.length) return { ok: true, photos: {} }; return fbGetPhotos_({ ids: ids, full: b.full }); }

/* ---- planting plans, staff only ---- */
const FBP_ST = { idea: 'Idea', plan: 'Planned', done: 'Planted' }, FB_TP = n => FB_HEAD['Planting plans'].indexOf(n);
function fbpRows_() {
  const sh = fbTab_('Planting plans'), l = sh.getLastRow(), o = {};
  if (l > 1) sh.getRange(2, 1, l - 1, FB_HEAD['Planting plans'].length).getValues().forEach(r => {
    const id = String(r[FB_TP('ID')] || ''), ts = Number(r[FB_TP('Changed at')]) || 0; if (!id || (o[id] && o[id].ts > ts)) return;
    let d; try { d = JSON.parse(String(r[FB_TP('Data')])); } catch (e) { return; }
    o[id] = { id: id, ts: ts, who: String(r[FB_TP('Who')]), del: String(r[FB_TP('Removed')]) === 'Yes' ? 1 : 0, d: d };
  });
  return { rev: l, items: o };
}
function fbpClean_(it, now, tags) {
  const id = String((it && it.id) || ''), s = it && it.d, who = fbText_(it && it.who, 80), num = (v, a, b, n) => { const x = Number(v); if (!(x >= a && x <= b)) throw new Error('Bad ' + n + '.'); return x; }, long = (v, n) => String(v || '').replace(/[\u0000-\u0009\u000b-\u001f]+/g, ' ').trim().slice(0, n), key = v => { if (!/^[a-z0-9]{3,20}$/.test(String(v))) throw new Error('Bad species.'); return String(v); };
  if (!/^N[A-Z0-9]{4,40}$/.test(id)) throw new Error('Bad ID.');
  if (!s || typeof s !== 'object' || Array.isArray(s)) throw new Error('Nothing to save.');
  if (who.length < 2) throw new Error('Put your name in first.');
  const d = { nm: long(s.nm, 60).replace(/\n/g, ' '), st: String(s.st), wh: long(s.wh, 80), m2: Math.round(num(s.m2, 10, 200000, 'size')), look: String(s.look), wet: String(s.wet || 'ok'), yr: num(s.yr, 2024, 2045, 'year'), nt: long(s.nt, 2000), sun: s.sun === 0 ? 0 : 1, tight: num(s.tight || 1, .3, 3, 'spacing'), grass: num(s.grass || 0, 0, 10, 'grass') };
  if (d.nm.length < 2) throw new Error('Give the plan a name.'); if (!Object.prototype.hasOwnProperty.call(FBP_ST, d.st)) throw new Error('Bad status.'); if (!/^(wood|screen|clump|under)$/.test(d.look)) throw new Error('Bad look.'); if (!/^(dry|ok|wet)$/.test(d.wet)) throw new Error('Bad ground.');
  if (!Array.isArray(s.p) || !s.p.length || s.p.length > 40) throw new Error('Trace the area again.'); let n = 0;
  d.p = s.p.map(r => { if (!Array.isArray(r) || r.length < 3) throw new Error('Trace the area again.'); n += r.length; if (n > 1500) throw new Error('That outline is too detailed. Trace it again.'); return r.map(q => [num(q[0], -38.1265, -38.1145, 'spot'), num(q[1], 145.2355, 145.2532, 'spot')]); });
  d.rm = (Array.isArray(s.rm) ? s.rm : []).slice(0, 600).map(Number); if (!d.rm.every(g => tags[String(g)])) throw new Error('No tree has that tag.');
  d.mix = (Array.isArray(s.mix) ? s.mix : []).slice(0, 40).map(m => ({ k: key(m.k), n: Math.round(num(m.n, 1, 100000, 'number')), s: fbText_(m.s, 60) }));
  d.dots = (Array.isArray(s.dots) ? s.dots : []).slice(0, 700).map(q => [key(q[0]), num(q[1], -38.1265, -38.1145, 'spot'), num(q[2], 145.2355, 145.2532, 'spot')]);
  if (d.st === 'done') { if (!/^20\d\d-\d\d-\d\d$/.test(String(s.on)) || isNaN(Date.parse(s.on)) || Date.parse(s.on) > now + 864e5) throw new Error('Check the planting date.'); d.on = String(s.on); }
  if (JSON.stringify(d).length > 48000) throw new Error('That plan is too big to keep as one. Split the area in two.');
  let ts = Math.round(Number(it.ts)) || now; if (ts > now + 60000) ts = now;
  return { id: id, d: d, who: who, ts: ts, del: it.del ? 'Yes' : '', cid: String(it.cid || '').slice(0, 60) };
}
function fbpSave_(b, role) {
  if (role !== 'staff') throw new Error('Planting plans are for course staff.');
  const list = Array.isArray(b.items) ? b.items : [], now = Date.now(), ok = [], bad = [], done = []; if (!list.length || list.length > 20) throw new Error('Send between 1 and 20 plans at a time.');
  const lock = LockService.getScriptLock(); lock.waitLock(25000);
  try {
    const tags = {}; fbtAudit_().forEach(r => { tags[String(r[0])] = 1; }); const sh = fbTab_('Planting plans'), H = FB_HEAD['Planting plans'], l0 = sh.getLastRow(), seen = {};
    if (l0 > 1) sh.getRange(2, FB_TP('Client ID') + 1, l0 - 1, 1).getValues().forEach(r => { if (r[0]) seen[String(r[0])] = 1; });
    list.forEach(it => { try { ok.push(fbpClean_(it, now, tags)); } catch (err) { bad.push({ cid: String((it && it.cid) || ''), error: msg_(err) }); } });
    const at = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'), rows = [];
    ok.forEach(o => { done.push(o.cid); if (o.cid && seen[o.cid]) return; if (o.cid) seen[o.cid] = 1; const d = o.d;
      rows.push([o.ts, at, o.id, fbText_(d.nm, 60), FBP_ST[d.st], o.who, fbText_(d.wh, 80), d.m2, d.st === 'done' ? d.on : 'Winter ' + d.yr, fbText_(d.rm.join(', '), 3000), fbText_(d.mix.map(m => m.n + ' ' + (m.s || m.k)).join(', '), 3000), fbText_(d.nt, 2000), o.del, JSON.stringify(d), o.cid, fbText_(b.ua, 160)]); });
    if (rows.length) { const l = sh.getLastRow(), need = l + rows.length - sh.getMaxRows(), num = ['Changed at', 'Size m2']; if (need > 0) sh.insertRowsAfter(sh.getMaxRows(), need + 200); const g = sh.getRange(l + 1, 1, rows.length, H.length); g.setNumberFormats(rows.map(() => H.map(h => (num.indexOf(h) < 0 ? '@' : 'General')))); g.setValues(rows); SpreadsheetApp.flush(); }
    return { ok: true, done: done, bad: bad, prev: sh.getLastRow() };
  } finally { lock.releaseLock(); }
}

/* ---- check it from the editor: saves one sighting, one survey and one photo, reads them back, then takes its own rows and file out ---- */
function fbSelfTest() {
  const post = o => JSON.parse(doPost({ postData: { contents: JSON.stringify(o) } }).getContent()), get = p => JSON.parse(doGet({ parameter: p }).getContent()), out = [];
  const code = fbSet_()['Staff passcode'], t = post({ action: 'fbLogin', code: code }).token, L = fbTab_('Log'), P = fbTab_('Photos'), C = fbTab_('Survey counts');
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
  const rv = post({ action: 'fbLogin', code: fbSet_()['Review passcode'] }), mp = o => JSON.parse(fbMemPost_({ postData: { contents: JSON.stringify(o) } }).getContent()), M = 'MTESTTESTTEST', D = 'DTESTTESTTEST';
  const find = (i, o) => mp(Object.assign({ action: 'fbmSend', id: M + i, dev: D, name: 'Self Test', k: 'galah', n: 1, la: -38.12, lo: 145.244, w: 'Near the 7th', t: now, src: 'gps', acc: 9 }, o));
  say('review passcode', rv.ok && rv.review && rv.review.length === 64 && rv.token === t); say('staff passcode cannot review', post({ action: 'fbPending', token: t }).relock === true && !post({ action: 'fbLogin', code: code }).review);
  say('member find with photo', find(1, { full: px, small: px }).ok); say('member find, no photo', find(2, {}).ok); say('sent twice, kept once', find(2, {}).duplicate === true);
  say('no name refused', !find(3, { name: ' ' }).ok); say('off the course refused', !find(3, { la: -37.8 }).ok); say('unknown with nothing to go on refused', !find(3, { k: '' }).ok);
  const pn = post({ action: 'fbPending', token: t, review: rv.review }).finds.filter(x => x.id.indexOf(M) === 0); say('waiting for review', pn.length === 2 && pn[0].by === 'Self Test'); say('not in the book yet', !post({ action: 'fbData', token: t }).items.some(x => x.id.indexOf('S' + M) === 0));
  say('approve', post({ action: 'fbDecide', token: t, review: rv.review, id: M + 1, yes: true, k: 'bandicoot', n: 1, show: true, L: { n: 'Southern Brown Bandicoot' } }).ok); say('deny', post({ action: 'fbDecide', token: t, review: rv.review, id: M + 2, yes: false, why: 'Too far away to tell' }).ok);
  const ap = post({ action: 'fbData', token: t }).items.filter(x => x.id === 'S' + M + 1)[0]; say('approved one is in the book, without the name', ap && ap.d.k === 'bandicoot' && ap.d.m === 1 && !ap.d.mp && !/Self Test/.test(JSON.stringify(ap)));
  const ss = mp({ action: 'fbmStatus', ids: [M + 1, M + 2, 'MNOTREAL'] }).finds; say('member sees the answer', ss[M + 1].s === 'Approved' && ss[M + 2].s === 'Denied' && /Too far/.test(ss[M + 2].why) && !ss.MNOTREAL);
  say("members' address does nothing else", ['fbData', 'fbLogin', 'fbSave', 'fbPending', 'surveySave', 'keys'].every(x => mp({ action: x, token: t, review: rv.review }).error === 'Not available.') && ['ping', 'surveyData', 'fbPublic'].every(x => fbMemGet_({ parameter: { action: x } }).getContent() === '{"ok":true}'));
  const cc = post({ action: 'fbtLogin', code: fbSet_()['Tree contractor passcode'] }), ct = cc.token, st = post({ action: 'fbtLogin', code: code }), day = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'), X = 'TTESTTEST', PT = 'PTR-TESTTEST1';
  const te = (i, o, who) => Object.assign({ id: X + i, cid: X + i + Math.random(), who: who || 'Self Test', ts: Date.now(), d: { g: 1, k: 'note', on: day, n: 'self test' } }, o || {}), tsv = (tk, items) => post({ action: 'fbtSave', token: tk, ua: 'self test', items: items });
  say('trees: both passcodes', cc.ok && cc.role === 'contractor' && st.role === 'staff' && st.token === t && ct !== t); say('trees: wrong passcode, no token', !post({ action: 'fbtLogin', code: 'nope12' }).ok && post({ action: 'fbtData' }).locked === true);
  say('trees: contractor gets nothing from the book', ['fbData', 'fbSave', 'fbPhoto', 'fbGetPhotos', 'fbPending', 'fbDecide'].every(x => post({ action: x, token: ct, items: [], ids: ['PTEST1'] }).locked === true));
  const ta = post({ action: 'fbtData', token: ct, chk: 1 }); say('trees: audit loads', ta.ok && ta.trees.length === 1713 && ta.trees[0].length === ta.head.length && !ta.staff); say('trees: audit not sent twice', !post({ action: 'fbtData', token: ct, chk: 1, arev: ta.arev }).trees);
  say('trees: staff save', tsv(t, [te(1), te(2, { d: { g: 1054, k: 'work', on: day, w: ['Deadwood'], left: 1, pr: 'Moderate', n: '' } })]).done.length === 2); say('trees: contractor save', tsv(ct, [te(3, { who: 'Climber, Tree Co', d: { g: 1054, k: 'limb', on: day, n: 'self test', ph: [PT] } })]).done.length === 1);
  say('trees: photo in and out', post({ action: 'fbtPhoto', token: ct, id: PT, full: px, small: px }).ok && post({ action: 'fbtGetPhotos', token: ct, ids: [PT, 'PTEST1'] }).photos[PT] === px && !post({ action: 'fbtGetPhotos', token: ct, ids: ['PTEST1'] }).photos.PTEST1 && !post({ action: 'fbtPhoto', token: ct, id: 'PTEST9', full: px, small: px }).ok);
  const mine = tk => post({ action: 'fbtData', token: tk }).items.filter(x => x.id.indexOf(X) === 0), tc = mine(ct), tf = mine(t); say('trees: contractor sees no staff names', tc.length === 3 && tc.filter(x => x.who === 'Course staff').length === 2 && tf.filter(x => x.who === 'Self Test').length === 2);
  say("trees: contractor can't change a staff entry", tsv(ct, [te(1, { del: 1 })]).bad.length === 1); say('trees: contractor can undo their own', tsv(ct, [te(3, { del: 1, d: { g: 1054, k: 'limb', on: day, n: 'self test' } })]).done.length === 1 && mine(ct).filter(x => x.id === X + 3)[0].del === 1);
  say('trees: bad ones refused', tsv(t, [te(4, { d: { g: 9999, k: 'note', on: day, n: 'self test' } }), te(5, { d: { g: 1, k: 'nope', on: day, n: 'self test' } }), te(6, { d: { g: 1, k: 'move', on: day, la: -37.8, lo: 145 } }), te(7, { d: { g: 1, k: 'fine', on: '2031-01-01' } })]).bad.length === 4);
  const pln = (i, o, who) => Object.assign({ id: 'NTESTTEST' + i, cid: 'NTESTTEST' + i + Math.random(), who: who || 'Self Test', ts: Date.now(), d: { nm: 'Self test', st: 'idea', wh: 'Hole 8', m2: 400, look: 'wood', yr: 2027, p: [[[-38.12, 145.244], [-38.12, 145.245], [-38.121, 145.245]]], rm: [1054], mix: [{ k: 'sheoak', n: 4, s: 'Drooping She-oak' }], dots: [['sheoak', -38.1203, 145.2447]], nt: 'self test' } }, o || {}), ps = (tk, items) => post({ action: 'fbpSave', token: tk, ua: 'self test', items: items }), pd = tk => post({ action: 'fbtData', token: tk, prev: '' });
  say('plans: staff save', ps(t, [pln(1)]).done.length === 1); const pb = (pd(t).plans || []).filter(x => x.id === 'NTESTTEST1')[0]; say('plans: reads back', pb && pb.d.mix[0].n === 4 && pb.d.p[0].length === 3 && pb.d.rm[0] === 1054);
  say('plans: contractor gets none and saves none', !('plans' in pd(ct)) && !('prev' in pd(ct)) && !ps(ct, [pln(2)]).ok); say('plans: no passcode, nothing', post({ action: 'fbpSave', items: [pln(3)] }).locked === true);
  say('plans: bad ones refused', ps(t, [pln(4, { d: {} }), pln(5, { d: Object.assign({}, pln(5).d, { rm: [99999] }) }), pln(6, { d: Object.assign({}, pln(6).d, { p: [[[-37.8, 145], [-37.8, 145.1], [-37.9, 145]]] }) }), pln(7, { d: Object.assign({}, pln(7).d, { st: 'done', on: '2031-01-01' }) })]).bad.length === 4);
  say('plans: taken out but kept in the sheet', ps(t, [pln(1, { del: 1 })]).done.length === 1 && pd(t).plans.filter(x => x.id === 'NTESTTEST1')[0].del === 1);
  say("trees: not on the members' address or in the public feed", ['fbtLogin', 'fbtData', 'fbtSave', 'fbtPhoto', 'fbtGetPhotos', 'fbpSave'].every(x => mp({ action: x, token: t, code: code }).error === 'Not available.') && !/TTESTTEST|self test/.test(JSON.stringify(get({ action: 'fbPublic' }))));
  fbBinPhoto_(PT); fbBinPhoto_('PTEST1'); fbBinPhoto_('P' + M + 1);
  const MINE = /^([SVCP]TEST\d|[SAP]?MTESTTESTTEST\d|TTESTTEST\d|PTR-TESTTEST\d|NTESTTEST\d)$/;   // only rows this test made
  const wipe = (tab, col) => { const n = tab.getLastRow(); for (let i = n; i > Math.max(1, n - 40); i--) if (MINE.test(String(tab.getRange(i, col, 1, 1).getValues()[0][0]))) tab.deleteRows(i, 1); }, has = (tab, col) => { const n = tab.getLastRow(); return n > 1 && tab.getRange(2, col, n - 1, 1).getValues().some(r => MINE.test(String(r[0]))); }, F = fbTab_('Member finds'), TL = fbTab_('Tree log'), PP = fbTab_('Planting plans');
  [[L, 4], [P, 1], [C, 1], [F, 2], [TL, 3], [PP, 3]].forEach(q => wipe(q[0], q[1])); say('cleared up', ![[L, 4], [P, 1], [C, 1], [F, 2], [TL, 3], [PP, 3]].some(q => has(q[0], q[1])));
  say('ping', get({ action: 'ping' }).ok); say('clip log', get({ action: 'clipData' }).ok); say('survey tool', get({ action: 'surveyData' }).ok);
  Logger.log(out.join('\n') + '\n' + (out.some(x => /^FAIL/.test(x)) ? 'SOMETHING FAILED' : 'ALL GOOD'));
}
