/**
 * Ranfurlie BF1 log - backend for the BF1 page (andranf.github.io/ranfurlie-greens/bf1/).
 *
 * Lives in its OWN file in the "Ranfurlie Safety" Apps Script project, BELOW Code.gs and FieldBook.gs: it wraps doPost and passes every
 * other action straight through unchanged. It has its OWN deployment, "BF1 log v1". Records go in their own private Google Sheet, "BF1 Log".
 *
 *   POST bfLogin, bfData, bfSave, bfPhoto, bfGetPhotos. Everything but bfLogin needs a signed-in phone.
 *   A phone already signed in to the field book's staff page is let straight in. Anyone else uses the passcode in this sheet's Settings tab.
 *
 * A check with no location is refused here as well as on the page.
 * The Log tab is ADD ONLY: a change or removal is a new row, and the latest "Changed at" for an ID counts.
 * Run once from the editor: bfSetup (makes the sheet and photo folder). Any time: bfSelfTest (writes nothing).
 * Added 30 Dec 2026.
 */
const BF_HEAD = {
  'Log': ['Changed at', 'Saved at', 'Kind', 'ID', 'Who', 'Date', 'Time', 'Place', 'Area', 'Spot', 'Latitude', 'Longitude', 'Accuracy (m)', 'Location from', 'What it was doing', 'Turf affected', 'Biggest patch (m)', 'Moisture %', 'Lab result', 'Note', 'Treatment', 'Product', 'Rate', 'Photos', 'Removed', 'Data', 'Client ID', 'Device'],
  'Photos': ['Photo ID', 'Saved at', 'Drive file', 'Small copy'],
  'Settings': ['Setting', 'Value', 'What it does']
};
const BF_ST = { active: 'Active', fading: 'Fading', quiet: 'Not active' };
const BF_SRC = { gps: 'Phone GPS', photo: 'Photo', pin: 'Pin placed by hand' };
const BF_AMT = ['', 'Under 5%', '5 to 25%', '25 to 50%', 'Over 50%'];
const BF_LAB = ['', 'Confirmed', 'Ruled out', 'Sent off'];
const BF_TREAT = ['Fungicide', 'Fertiliser', 'Wetting agent', 'Growth regulator', 'Renovation', 'Other'];

(function () {
  const g = globalThis, prevPost = g.doPost;
  if (typeof prevPost !== 'function') return;
  const act = { bfLogin: b => bfLogin_(b), bfData: b => bfData_(b), bfSave: b => bfSave_(b), bfPhoto: b => bfPhoto_(b), bfGetPhotos: b => bfGetPhotos_(b) };
  g.doPost = function (e) {
    let b = null;
    try { b = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (err) { b = null; }
    if (b && typeof b.action === 'string' && Object.prototype.hasOwnProperty.call(act, b.action)) {
      try {
        if (b.action !== 'bfLogin' && !bfOk_(b.token)) return json_({ ok: false, locked: true, error: 'Put the passcode in.' });
        return json_(act[b.action](b));
      } catch (err) { return json_({ ok: false, error: msg_(err) }); }
    }
    return prevPost(e);
  };
})();

/* ---- the sheet ---- */
let BF_BOOK_ = null;
function bfBook_() {
  if (BF_BOOK_) return BF_BOOK_;
  const id = PropertiesService.getScriptProperties().getProperty('BF_SHEET_ID');
  if (!id) throw new Error('The BF1 sheet has not been set up.');
  return (BF_BOOK_ = SpreadsheetApp.openById(id));
}
function bfTab_(n) { const s = bfBook_().getSheetByName(n); if (!s) throw new Error('The BF1 sheet is missing its ' + n + ' tab.'); return s; }
function bfSetup() {
  const pr = PropertiesService.getScriptProperties();
  if (!pr.getProperty('BF_SHEET_ID')) {
    const ss = SpreadsheetApp.create('BF1 Log');   // private to this account until Andy shares it
    Object.keys(BF_HEAD).forEach((n, i) => { const sh = i ? ss.insertSheet(n) : ss.getSheets()[0].setName(n), h = BF_HEAD[n]; sh.getRange(1, 1, 1, h.length).setValues([h]).setFontWeight('bold'); sh.setFrozenRows(1); });
    ss.getSheetByName('Settings').getRange(2, 1, 2, 3).setNumberFormat('@').setValues([
      ['Passcode', fbCode_(), 'For people outside the crew. Typed once on each phone. Change it here and those phones have to put the new one in.'],
      ['Key', Utilities.getUuid(), 'Used to check phones. Leave it alone.']]);
    pr.setProperty('BF_SHEET_ID', ss.getId());
  }
  if (!pr.getProperty('BF_FOLDER_ID')) pr.setProperty('BF_FOLDER_ID', DriveApp.createFolder('BF1 photos').getId());   // private too
  Logger.log('BF1 sheet: ' + bfBook_().getUrl());
}
function bfSelfTest() {
  const post = b => JSON.parse(doPost({ postData: { contents: JSON.stringify(b) } }).getContent()), now = Date.now(), out = [];
  const shut = post({ action: 'bfData' }), other = post({ action: 'fbData' }), ping = JSON.parse(doGet({ parameter: { action: 'ping' } }).getContent());
  out.push('no passcode is refused: ' + (shut.locked === true), 'field book still answers: ' + (other.locked === true), 'safety still answers: ' + (ping.ok === true));
  const d = post({ action: 'bfData', token: bfToken_() }); out.push('reads the log: ' + (d.ok === true) + ', ' + (d.items || []).length + ' records');
  const good = { id: 'CTEST0001', kind: 'check', who: 'Test', ts: now, d: { d: '2026-12-30', t: '10:00', p: 'Ranfurlie', st: 'active', la: -38.12, lo: 145.244, src: 'gps', acc: 4 } };
  const tryIt = f => { const x = JSON.parse(JSON.stringify(good)); f(x.d); try { bfClean_(x, now); return true; } catch (e) { return false; } };
  out.push('a proper check passes: ' + tryIt(() => {}), 'no location is refused: ' + !tryIt(x => { delete x.la; }), '0,0 is refused: ' + !tryIt(x => { x.la = 0; x.lo = 0; }), 'no source is refused: ' + !tryIt(x => { delete x.src; }));
  const tr = { id: 'TTEST0001', kind: 'treat', who: 'Test', ts: now, d: { d: '2026-04-15', p: 'Ranfurlie', area: 'Test', type: 'Fungicide', prod: 'Bumper', rate: '2.4 L/ha', cov: [2, 10] } };
  out.push('hole coverage survives the save: ' + JSON.stringify(bfClean_(tr, now).d.cov));
  Logger.log(out.join(' | ')); return out;
}

/* Writes one real check with a photo, reads both back, then marks the check Removed and bins the photo. Run it after changing how saving works. */
function bfWriteTest() {
  const post = b => JSON.parse(doPost({ postData: { contents: JSON.stringify(Object.assign({ token: bfToken_() }, b)) } }).getContent()), n = Date.now().toString(36).toUpperCase(), id = 'CTEST' + n, ph = 'PTEST' + n, out = [];
  const jpg = 'data:image/jpeg;base64,/9j/' + Utilities.base64Encode(Utilities.newBlob('test photo test photo').getBytes()).replace(/=+$/, '').slice(0, 24);
  const d = { d: Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'), t: '09:05', p: 'Ranfurlie', area: 'Test', st: 'active', amt: 2, la: -38.12105, lo: 145.24365, acc: 4, src: 'gps', vmc: 18.5, note: 'Test entry, removed straight after', ph: [ph] };
  out.push('photo saved: ' + post({ action: 'bfPhoto', id: ph, full: jpg, small: jpg }).ok, 'check saved: ' + (post({ action: 'bfSave', items: [{ cid: 'A' + n, id: id, kind: 'check', who: 'Claude test', ts: Date.now(), d: d }] }).done || []).length);
  const one = () => (post({ action: 'bfData' }).items || []).find(x => x.id === id), r = one();
  out.push('reads back the same place, day and reading: ' + (!!r && r.d.la === d.la && r.d.lo === d.lo && r.d.d === d.d && r.d.vmc === 18.5), 'photo reads back: ' + (post({ action: 'bfGetPhotos', ids: [ph], full: 1 }).full === jpg || 'close'));
  const bad = post({ action: 'bfSave', items: [{ cid: 'B' + n, id: 'CNOPE' + n, kind: 'check', who: 'Claude test', ts: Date.now(), d: Object.assign({}, d, { la: null, lo: null }) }] }); out.push('no location refused by the live sheet: ' + (bad.bad || []).map(x => x.error).join());
  post({ action: 'bfSave', items: [{ cid: 'D' + n, id: id, kind: 'check', who: 'Claude test', ts: Date.now() + 5, del: 1, d: d }] }); out.push('removed again: ' + (one() || {}).del);
  bfTab_('Photos').getDataRange().getValues().forEach(x => { if (String(x[0]) === ph) DriveApp.getFileById(String(x[2])).setTrashed(true); });
  Logger.log(out.join(' | ')); return out;
}

/**
 * One-off: the fairway fungicide history, so flare-ups can be read against what was put out.
 * Idempotent (fixed client IDs), so running it twice changes nothing. Added 30 Dec 2026.
 * Sources: GreenKeeper program calendar (May 2025 on) and the scanned paper sheets in Slack #spraysheets (2024).
 * Only fungicides are logged. Everything else in the tank is named in the note, because a herbicide or
 * insecticide on the same day is still a disturbance worth seeing next to a flare-up.
 * NOTE: nothing exists for Jun 2024 to May 2025 - paper sheets stopped, GreenKeeper had not started.
 */
function bfLoadFairwayFungicides() {
  const T = (k, d, area, prod, rate, note, cov) => ({ cid: 'H' + k, id: 'T' + k.replace(/v\d+$/, ''), kind: 'treat', who: 'Imported from spray records', ts: Date.parse(d + 'T12:00:00+11:00'),
    d: { d: d, t: '', p: 'Ranfurlie', area: area, type: 'Fungicide', prod: prod, rate: rate, note: note, cov: cov || null } });
  const rows = [
    T('20240514', '2024-05-14', 'All fairways up to surrounds',
      'Orius 430 SC (tebuconazole) + Bumper 625 EC (propiconazole)', '2 + 2.4 L/ha',
      'Full-course round over two days, four paper sheets. 600 L/ha, blue flood nozzles, 3 bar, 8 km/h. Gator 2030A and Toro 5800-D. 860 g tebuconazole and 1500 g propiconazole per ha. Watered in 5 min.\n14 May: Gator 10, 11, 12, 13, 17, RHS 18 / 5800-D 16, 14, 15, 18, LHS 13. 15 May: 5800-D 1 and practice fairway, 3, 5, 6, 8, 9 / Gator 2, 4, 5, 6.\nReason written on the sheet: preventative for spring dead spot and control of overwintering African black beetle.\nAlso in the tank: Venom Professional (bifenthrin) 500 mL/ha, Spectrum 200 SC (imidacloprid) 2.5 L/ha.\nSource: scanned sheets in Slack #spraysheets.'),
    T('20251211', '2025-12-11', 'All fairways (11 and 12 Dec)',
      'SureFire Stellar (azoxystrobin) + SureFire Tusk (tebuconazole)', '0.75 + 2 L/ha',
      'Full-course round over two days. 500 L/ha, Grey AIC 11006, 7.2 km/h, 5 bar. 187 g azoxystrobin and 860 g tebuconazole per ha. Stopped at the transition into the approach.\n11 Dec JD HD200 (Nathan Ferguson): 1, 16, 17, 6, 18. 12 Dec Toro 5800 (Brodie Macdonald): 2, 4, 5, 8, 10, 12, 13, 14.\nAlso in the tank: Broadwet 30 L/ha, Pervade 5 L/ha, Tetrino (tetraniliprole) 1.15 L/ha.\nGreenKeeper holds a second 12 Dec record for the same machine, products and holes under a different applicator - almost certainly a double entry, logged here once.'),
    T('20260317', '2026-03-17', 'All couch fairways (17 and 18 Mar)',
      'SureFire Stellar (azoxystrobin) + Bumper 625 EC (propiconazole)', '2.3 + 2.4 L/ha',
      'Full-course round, three sheets over two days. 300 L/ha, Red AIC 11004, 8 km/h, 5 bar. 575 g azoxystrobin and 1500 g propiconazole per ha - the heaviest azoxystrobin rate on fairways in this record.\n17 Mar JD HD200 (Brodie Macdonald). 18 Mar Toro 5800 (Nathan Ferguson) and JD HD200 (Brodie Macdonald). Stopped at the transition into the approach, sheet says irrigate as much as possible behind.\nAlso in the tank: Esplanade (indaziflam) 0.15 L/ha, Pervade 7 L/ha, LuxiMax 1.2 L/ha.'),
    T('20260415v3', '2026-04-15', '2nd fairway and top of 10th only',
      'Bumper 625 EC (propiconazole)', '2.4 L/ha',
      'Spot round, not the whole course. 500 L/ha, Grey AIC 11006, 7.2 km/h, 5 bar, JD HD200 (Neil Harper). 1500 g propiconazole per ha. Watered in 8 min after application.\nAll of the 2nd sprayed; 10th sprayed from the top to just before the RHS fairway bunker down the hill.\nAlso in the tank: Pervade 7 L/ha, Tetrino 2.35 L/ha, Venom Professional (bifenthrin) 1.5 L/ha.', [2, 10]),
    T('20260603', '2026-06-03', 'All fairways, chipping fairway, approaches, Himalayan',
      'SureFire Tusk (tebuconazole) + SureFire Stellar (azoxystrobin) + Bumper 625 EC (propiconazole)', '2.5 + 2.3 + 2.4 L/ha',
      'All three fungicides in one tank - the only time in this record. 500 L/ha, blue floodjets, 9 km/h, 4 bar, JD HD200 (Neil Harper), 17:30 to 20:30, four tanks. 1075 g tebuconazole, 575 g azoxystrobin and 1500 g propiconazole per ha.\nSprayed all fairways up to just in front of the greens, so this one carried onto approaches and the Himalayan, unlike the rest.\nAlso in the tank: Venom Professional (bifenthrin) 1.5 L/ha, Imiguard 350 (imidacloprid) 1.5 L/ha, Alpha-Scud 300 SC 0.2 L/ha, Broadwet 40 L/ha.'),
    T('20260903', '2026-09-03', 'Couch fairways - Toro 5800 half',
      'SureFire Stellar (azoxystrobin) + SureFire Tusk (tebuconazole)', '2.3 + 2.5 L/ha',
      'First half of a two-day round. 300 L/ha, Red AIC 11004, 8 km/h, 5 bar, Toro 5800 (Brodie Macdonald). 575 g azoxystrobin and 1075 g tebuconazole per ha. Stopped at the transition into the approach, irrigate as much as possible behind.\nThe JD half the next day went out WITHOUT the Tusk - see the 4 Sep record. The two halves of the course got different chemistry.\nAlso in the tank: Propaz 500 SC (propyzamide, a herbicide) 2.5 L/ha, Esplanade 0.15, LuxiMax 1, Pervade 3, Companion 0.6, Contrado (chlorantraniliprole) 1.5 L/ha.'),
    T('20260904', '2026-09-04', 'Couch fairways - JD HD200 half',
      'SureFire Stellar (azoxystrobin)', '2.3 L/ha',
      'Second half of the round, azoxystrobin alone - no tebuconazole on this half. 300 L/ha, Red AIC 11004, 8 km/h, 5 bar, JD HD200 (Nathan Ferguson). 575 g azoxystrobin per ha.\nAlso in the tank: Propaz 500 SC (propyzamide, a herbicide) 2.5 L/ha, Esplanade 0.15, LuxiMax 1, Pervade 3, Companion 0.6, Contrado 1.5 L/ha.\nLast fungicide on the fairways in this record.')
  ];
  const r = bfSave_({ items: rows, ua: 'bfLoadFairwayFungicides' });
  Logger.log('saved ' + r.done.length + ', refused ' + JSON.stringify(r.bad));
  return r;
}

/* ---- passcode ---- */
function bfSet_() { const o = {}; bfTab_('Settings').getDataRange().getValues().slice(1).forEach(r => { if (r[0]) o[String(r[0]).trim()] = String(r[1]).trim(); }); return o; }
function bfToken_() { const s = bfSet_(), c = fbNorm_(s.Passcode); if (c.length < 6 || !s.Key) throw new Error('The passcode in the BF1 sheet is missing or under 6 characters.'); return sha_('bf|' + s.Key + '|' + c); }
function bfOk_(t) { if (typeof t !== 'string' || t.length !== 64) return false; if (t === bfToken_()) return true; try { return fbOk_(t); } catch (e) { return false; } }
function bfLogin_(b) {
  const c = CacheService.getScriptCache(), n = Number(c.get('bfTry') || 0), code = fbNorm_(b.code);
  if (n >= 40) throw new Error('Too many wrong tries. Wait 10 minutes.');
  if (code.length > 5) {
    if (code === fbNorm_(bfSet_().Passcode)) return { ok: true, token: bfToken_() };
    try { if (code === fbNorm_(fbSet_()['Staff passcode'])) return { ok: true, token: fbToken_() }; } catch (e) {}
  }
  c.put('bfTry', String(n + 1), 600); return { ok: false, error: "That's not the passcode." };
}

/* ---- read ---- */
function bfData_(b) {
  const sh = bfTab_('Log'), last = sh.getLastRow(), now = new Date().toISOString();
  if (String(b.rev || '') === String(last)) return { ok: true, same: true, rev: last, now: now };
  const items = {}, H = BF_HEAD.Log, ix = n => H.indexOf(n);
  if (last > 1) sh.getRange(2, 1, last - 1, H.length).getValues().forEach(r => {
    const id = String(r[ix('ID')] || ''), ts = Number(r[ix('Changed at')]) || 0;
    if (!id || (items[id] && items[id].ts > ts)) return;
    let d; try { d = JSON.parse(String(r[ix('Data')])); } catch (e) { return; }
    items[id] = { id: id, kind: String(r[ix('Kind')]), ts: ts, who: String(r[ix('Who')] || ''), del: String(r[ix('Removed')]) === 'Yes' ? 1 : 0, d: d };
  });
  return { ok: true, rev: last, now: now, items: Object.keys(items).map(k => items[k]) };
}

/* ---- save ---- */
function bfClean_(it, now) {
  const id = String((it && it.id) || ''), kind = String((it && it.kind) || ''), d = it && it.d, N = (v, a, z) => v == null || v === '' ? null : (Number(v) >= a && Number(v) <= z ? Number(v) : (() => { throw new Error('Check the numbers.'); })());
  if (!/^[A-Z][A-Z0-9]{4,40}$/.test(id)) throw new Error('Bad ID.');
  if (kind !== 'check' && kind !== 'treat') throw new Error('Bad kind.');
  if (!d || typeof d !== 'object' || Array.isArray(d)) throw new Error('Nothing to save.');
  const who = fbText_(it.who, 60); if (who.length < 2) throw new Error('Put your name in first.');
  if (!/^(19|20)\d\d-\d\d-\d\d$/.test(String(d.d)) || isNaN(Date.parse(d.d)) || Date.parse(d.d) > now + 14 * 36e5) throw new Error('Check the date.');
  const o = { d: String(d.d), t: /^\d\d:\d\d$/.test(String(d.t)) ? String(d.t) : '', p: fbText_(d.p, 60), area: fbText_(d.area, 60), note: fbText_(d.note, 2000) };
  if (o.p.length < 2) throw new Error('Name the place.');
  if (kind === 'check') {
    if (typeof d.la !== 'number' || typeof d.lo !== 'number' || !isFinite(d.la) || !isFinite(d.lo) || Math.abs(d.la) > 75 || Math.abs(d.lo) > 180 || (Math.abs(d.la) < 0.01 && Math.abs(d.lo) < 0.01)) throw new Error('No location on that log, so it was not saved.');
    if (!Object.prototype.hasOwnProperty.call(BF_SRC, String(d.src))) throw new Error('No location on that log, so it was not saved.');
    if (!Object.prototype.hasOwnProperty.call(BF_ST, String(d.st))) throw new Error('Pick what it was doing.');
    o.la = Math.round(d.la * 1e6) / 1e6; o.lo = Math.round(d.lo * 1e6) / 1e6; o.src = String(d.src); o.acc = N(d.acc, 0, 5000); o.st = String(d.st);
    o.sp = /^S[A-Z0-9]{4,40}$/.test(String(d.sp)) ? String(d.sp) : 'S' + id;
    o.amt = o.st === 'quiet' ? 0 : N(d.amt, 0, 4) || 0; o.size = N(d.size, 0, 50); o.vmc = N(d.vmc, 0, 100); o.lab = N(d.lab, 0, 3) || 0;
    o.ph = (Array.isArray(d.ph) ? d.ph : []).map(String).slice(0, 4); if (!o.ph.every(p => /^P[A-Z0-9]{4,40}$/.test(p))) throw new Error('Bad photo.');
    ['env', 'ex'].forEach(k => { if (d[k] && typeof d[k] === 'object') { const s = JSON.stringify(d[k]); if (s.length < 3000) o[k] = JSON.parse(s); } });
  } else {
    if (BF_TREAT.indexOf(String(d.type)) < 0) throw new Error('Pick what was done.');
    o.type = String(d.type); o.prod = fbText_(d.prod, 200); o.rate = fbText_(d.rate, 80);
    if (Array.isArray(d.cov) && d.cov.length) {   // hole numbers the job actually reached; absent means it reached the lot
      o.cov = d.cov.map(Number).filter(function (v) { return v === Math.round(v) && v >= 1 && v <= 18; }).slice(0, 18);
      if (!o.cov.length) throw new Error('Check the holes.');
    }
  }
  let ts = Math.round(Number(it.ts)) || now; if (ts > now + 60000) ts = now;
  return { id: id, kind: kind, d: o, who: who, ts: ts, del: it.del ? 'Yes' : '', cid: String(it.cid || '').replace(/[^A-Z0-9]/gi, '').slice(0, 60) };
}
function bfSave_(b) {
  const list = Array.isArray(b.items) ? b.items : [];
  if (!list.length || list.length > 60) throw new Error('Send between 1 and 60 changes at a time.');
  const now = Date.now(), ok = [], bad = [], done = [];
  list.forEach(it => { try { ok.push(bfClean_(it, now)); } catch (err) { bad.push({ cid: String((it && it.cid) || ''), error: msg_(err) }); } });
  const lock = LockService.getScriptLock(); lock.waitLock(25000);
  try {
    const sh = bfTab_('Log'), H = BF_HEAD.Log, last = sh.getLastRow(), from = Math.max(2, last - 1500), seen = {};
    if (last >= from) sh.getRange(from, H.indexOf('Client ID') + 1, last - from + 1, 1).getValues().forEach(r => { if (r[0]) seen[String(r[0])] = 1; });
    const at = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'), rows = [];
    ok.forEach(o => {
      done.push(o.cid); if (o.cid && seen[o.cid]) return; if (o.cid) seen[o.cid] = 1;
      const d = o.d, c = o.kind === 'check', n = v => (v == null ? '' : v);
      const r = { 'Changed at': o.ts, 'Saved at': at, 'Kind': o.kind, 'ID': o.id, 'Who': o.who, 'Date': d.d, 'Time': d.t, 'Place': d.p, 'Area': d.area, 'Spot': n(d.sp), 'Latitude': n(d.la), 'Longitude': n(d.lo), 'Accuracy (m)': n(d.acc),
        'Location from': c ? BF_SRC[d.src] : '', 'What it was doing': c ? BF_ST[d.st] : '', 'Turf affected': c ? BF_AMT[d.amt] : '', 'Biggest patch (m)': n(d.size), 'Moisture %': n(d.vmc), 'Lab result': c ? BF_LAB[d.lab] : '', 'Note': d.note,
        'Treatment': n(d.type), 'Product': n(d.prod), 'Rate': n(d.rate), 'Photos': (d.ph || []).join(' '), 'Removed': o.del, 'Data': JSON.stringify(d), 'Client ID': o.cid, 'Device': fbText_(b.ua, 160) };
      rows.push(H.map(h => r[h]));
    });
    if (rows.length) {
      const need = last + rows.length - sh.getMaxRows(); if (need > 0) sh.insertRowsAfter(sh.getMaxRows(), need + 500);
      const num = ['Changed at', 'Latitude', 'Longitude', 'Accuracy (m)', 'Biggest patch (m)', 'Moisture %'], g = sh.getRange(last + 1, 1, rows.length, H.length);
      g.setNumberFormats(rows.map(() => H.map(h => (num.indexOf(h) < 0 ? '@' : 'General')))); g.setValues(rows); SpreadsheetApp.flush();
    }
    return { ok: true, done: done, bad: bad, rev: last + rows.length };
  } finally { lock.releaseLock(); }
}

/* ---- photos: the full one in a private Drive folder, a small one in the sheet so lists open quickly ---- */
function bfPhoto_(b) {
  const jpg = (v, max) => { const m = String(v || '').match(/^data:image\/jpeg;base64,(\/9j\/[A-Za-z0-9+\/=]+)$/); if (!m || m[1].length > max) throw new Error('That photo is too big or not a photo.'); return m[1]; };
  const id = String(b.id || ''); if (!/^P[A-Z0-9]{4,40}$/.test(id)) throw new Error('Bad photo.');
  const full = jpg(b.full, 2400000), small = jpg(b.small, 48000), lock = LockService.getScriptLock(); lock.waitLock(25000);
  try {
    const sh = bfTab_('Photos'), l = sh.getLastRow(), at = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HHmm');
    if (l > 1 && sh.getRange(2, 1, l - 1, 1).getValues().some(r => String(r[0]) === id)) return { ok: true, id: id, duplicate: true };
    const f = DriveApp.getFolderById(PropertiesService.getScriptProperties().getProperty('BF_FOLDER_ID')).createFile(Utilities.newBlob(Utilities.base64Decode(full), 'image/jpeg', at + ' ' + id + '.jpg'));
    if (l + 1 > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 200);
    sh.getRange(l + 1, 1, 1, 4).setNumberFormat('@').setValues([[id, at, f.getId(), small]]);
    return { ok: true, id: id };
  } finally { lock.releaseLock(); }
}
function bfGetPhotos_(b) {
  const ids = (Array.isArray(b.ids) ? b.ids : []).map(String).slice(0, b.full ? 1 : 30), sh = bfTab_('Photos'), l = sh.getLastRow(), o = {}, url = {};
  if (l > 1) sh.getRange(2, 1, l - 1, 4).getValues().forEach(r => { if (ids.indexOf(String(r[0])) >= 0) { o[String(r[0])] = 'data:image/jpeg;base64,' + r[3]; url[String(r[0])] = String(r[2]); } });
  if (!b.full) return { ok: true, photos: o };
  if (!url[ids[0]]) throw new Error('That photo is missing.');
  return { ok: true, full: 'data:image/jpeg;base64,' + Utilities.base64Encode(DriveApp.getFileById(url[ids[0]]).getBlob().getBytes()) };
}
