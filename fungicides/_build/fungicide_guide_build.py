"""Build the fungicide group guide's data from the Ranfurlie fungicide library (Andy, 13 Dec 2026).

The guide is the page at fungicides/ on the public site (andranf.github.io/ranfurlie-greens/fungicides/), also the Fungicides tab on
Greens Live. It reads three things:
  fungicides/data.json   this script's full output: every active against the diseases on its Australian label, label rates per
                         hectare, FRAC groups, trade names, plus a saved copy of spray history, pressure, cover and stock.
                         Rebuild and republish it only when the label library changes.
  ../data.json           the Greens Live public data, read live on every page load: disease pressure (disease_watch), cover
                         (coverage) and the guide's spray history (fungicide_guide, written by build_public_dash.py from
                         `--history` below on every turf run).
  ../stock.json          the shed stock page's data, read live: on hand, suppliers, invoice prices, re-order list.

Usage (from the Turf Data folder):
  python3 automation/fungicide_guide_build.py              writes public_dash/fungicides/data.json
  python3 automation/fungicide_guide_build.py --history    prints only the spray-history block as JSON (what build_public_dash.py calls)
  python3 automation/fungicide_guide_build.py <Turf Data root> <out.json> [stock.json]    explicit paths

Everything in the output comes from the library and ledger files; nothing is typed in by hand except the FRAC code per active,
which is checked against the library's own frac field.
"""
import csv, json, os, re, sys, collections, datetime

HIST = '--history' in sys.argv
_args = [a for a in sys.argv[1:] if not a.startswith('--')]
base = _args[0] if _args else os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
out = _args[1] if len(_args) > 1 else os.path.join(base, 'public_dash', 'fungicides', 'data.json')
stock_path = _args[2] if len(_args) > 2 else base + '/public_dash/stock.json'


def log(*a):
    """Progress lines: stdout normally, stderr in --history mode so stdout carries only the JSON."""
    print(*a, file=sys.stderr if HIST else sys.stdout)

_NUM = r'(\d+(?:\.\d+)?)'
_RNG = _NUM + r'(?:\s*(?:-|–|to)\s*' + _NUM + r')?\s*(mL|ml|L|l|g|kg)'
_RATE_HA = re.compile(_RNG + r'\s*/\s*ha\b')
_RATE_100 = re.compile(_RNG + r'\s*/\s*100\s*m(?:2|²)')
_RATE_PER100 = re.compile(_RNG + r'\s+(?:in\s+[^()]*?\s)?per\s+100\s*m(?:2|²)')


def _rate_set(pat, mult, txt):
    vals, unit = [], ''
    for m in pat.finditer(txt or ''):
        u = m.group(3).lower()
        k = (0.001 if u in ('ml', 'g') else 1.0) * mult
        base_u = 'L' if u in ('ml', 'l') else 'kg'
        if unit and base_u != unit:
            continue
        unit = base_u
        vals += [float(m.group(1)) * k] + ([float(m.group(2)) * k] if m.group(2) else [])
    return vals, unit


def parse_rate(txt):
    """Product rate per hectare from the label's rate text: (low, high, 'L' or 'kg'), or (None, None, '').
    Reads the per-hectare figure and the per-100 m2 figure. When both are printed and agree, the cell's lowest and highest
    figures are used. When they disagree (a label misprint, e.g. '12-24 mL/100 m2 ... or 12 - 24 L/ha'), the per-100 m2
    figure is used and the cell is listed in rate_conflicts. Active-ingredient figures ('375 g a.i./ha') and water
    volumes do not match the patterns."""
    ha, uh = _rate_set(_RATE_HA, 1.0, txt)
    sq, us = _rate_set(_RATE_100, 100.0, txt)
    if not sq:
        sq, us = _rate_set(_RATE_PER100, 100.0, txt)
    if ha and sq and uh == us:
        if abs(max(ha) - max(sq)) <= 0.05 * max(sq):
            v = ha + sq
            return round(min(v), 4), round(max(v), 4), uh
        rate_conflicts.add((txt or '')[:110])
        return round(min(sq), 4), round(max(sq), 4), us
    v, u = (ha, uh) if ha else (sq, us)
    if v:
        return round(min(v), 4), round(max(v), 4), u
    return None, None, ''


rate_conflicts = set()
rate_unparsed = set()
lib = base + '/library/fungicides/'
rows = list(csv.DictReader(open(lib + 'fungicide_label_rows.csv', encoding='utf-8-sig')))
eq = list(csv.DictReader(open(lib + 'fungicide_equivalents.csv', encoding='utf-8-sig')))
apps = list(csv.DictReader(open(base + '/coverage/applications.csv', encoding='utf-8-sig')))
shed = list(csv.DictReader(open(base + '/coverage/shed_products.csv', encoding='utf-8-sig')))

FRAC = {
    'azoxystrobin': '11', 'propiconazole': '3', 'tebuconazole': '3', 'triticonazole': '3',
    'boscalid': '7', 'pyraclostrobin': '11', 'captan': 'M4', 'chlorothalonil': 'M5',
    'fludioxonil': '12', 'iprodione': '2', 'thiophanate-methyl': '1', 'cyazofamid': '21',
    'etridiazole': '14', 'fluazinam': '29', 'fluopyram': '7', 'trifloxystrobin': '11',
    'flutolanil': '7', 'fluxapyroxad': '7', 'fosetyl-al': 'P07', 'mancozeb': 'M3',
    'mandestrobin': '11', 'mefentrifluconazole': '3', 'metalaxyl': '4', 'metalaxyl-m': '4',
    'penthiopyrad': '7', 'prochloraz': '3', 'propamocarb': '28', 'pydiflumetofen': '7',
    'thiabendazole': '1', 'thiram': 'M3', 'tolclofos-methyl': '14', 'triadimenol': '3',
}
GROUP_NAMES = {
    '1': 'Benzimidazole', '2': 'Dicarboximide', '3': 'DMI', '4': 'Phenylamide', '7': 'SDHI',
    '11': 'Strobilurin (QoI)', '12': 'Phenylpyrrole', '14': 'Aromatic hydrocarbon',
    '21': 'QiI', '28': 'Carbamate', '29': 'Uncoupler', 'P07': 'Phosphonate',
    'M3': 'Dithiocarbamate (multi-site)', 'M4': 'Phthalimide (multi-site)',
    'M5': 'Chloronitrile (multi-site)',
}
GROUP_ORDER = ['3', '11', '7', '2', '12', '1', '14', '29', 'M3', 'M4', 'M5', '4', '21', '28', 'P07']

COLS = [
    ('dollar_spot', 'Dollar spot', 'Leaf and crown', ['dollar_spot']),
    ('anthracnose', 'Anthracnose', 'Leaf and crown', ['anthracnose']),
    ('brown_patch', 'Brown patch', 'Leaf and crown', ['brown_patch', 'other_rhizoctonia_unspecified']),
    ('rhizoc_other', 'Large patch, other Rhizoctonia', 'Leaf and crown',
     ['large_patch', 'other_brown_ring_patch', 'leaf_and_sheath_spot']),
    ('microdochium', 'Winter fusarium', 'Leaf and crown', ['microdochium', 'other_fusarium_unspecified']),
    ('helminthosporium', 'Helminthosporium', 'Leaf and crown', ['helminthosporium']),
    ('curvularia', 'Curvularia', 'Leaf and crown', ['curvularia']),
    ('grey_leaf_spot', 'Grey leaf spot', 'Leaf and crown', ['grey_leaf_spot']),
    ('rust', 'Rust', 'Leaf and crown', ['rust']),
    ('red_thread', 'Red thread', 'Leaf and crown', ['red_thread']),
    ('pythium_blight', 'Pythium blight', 'Pythium and seedling', ['pythium_blight']),
    ('pythium_root_rot', 'Pythium root rot', 'Pythium and seedling', ['pythium_root_rot']),
    ('pythium_root_dysfunction', 'Pythium root dysfunction', 'Pythium and seedling', ['pythium_root_dysfunction']),
    ('pythium_unspecified', 'Pythium, type not stated', 'Pythium and seedling', ['pythium_unspecified']),
    ('damping_off', 'Damping off', 'Pythium and seedling', ['damping_off']),
    ('take_all_patch', 'Take-all patch', 'Root and patch', ['take_all_patch']),
    ('summer_patch', 'Summer patch', 'Root and patch', ['summer_patch']),
    ('fairy_ring', 'Fairy ring', 'Root and patch', ['fairy_ring', 'lepista']),
    ('spring_dead_spot', 'Spring dead spot', 'Root and patch', ['spring_dead_spot']),
    ('eri', 'ERI, couch decline', 'Root and patch',
     ['ectotrophic_root_infecting_fungi', 'couch_decline', 'take_all_root_rot', 'other_summer_decline',
      'other_magnaporthiopsis', 'other_fairway_patch']),
    ('algae', 'Algae, moss', 'Other', ['algae', 'other_moss']),
    ('lepto', 'Leptosphaerulina', 'Other', ['other_leptosphaerulina']),
]
GENERIC = {'other_fusarium_unspecified', 'other_rhizoctonia_unspecified'}
SKIP = {'(register only - label not read)', '(NO TURF ROWS)'}
key2col = {k: c[0] for c in COLS for k in c[3]}


def comps(active_group):
    parts = []
    for p in active_group.split(' + '):
        n = re.sub(r'\s*\(.*?\)', '', p).strip().lower()
        parts.append(n)
    return parts


def norm_active_string(s):
    """'azoxystrobin 95 g/L; tebuconazole 200 g/L' -> frozenset of active names."""
    names = []
    for p in re.split(r'[;+]| and ', s):
        p = re.sub(r'\(.*?\)', '', p)
        m = re.match(r'\s*([A-Za-z][A-Za-z\- ]*?)\s*(\d|$)', p)
        if m:
            n = m.group(1).strip().lower()
            n = {'fosetyl-aluminium': 'fosetyl-al', 'fosetyl aluminium': 'fosetyl-al',
                 'propamocarb hydrochloride': 'propamocarb', 'metalaxyl-m': 'metalaxyl-m'}.get(n, n)
            n = re.sub(r'\s+present.*$| as .*$', '', n).strip()
            if n:
                names.append(n)
    return frozenset(names)


# ---- rows (one per active group) -------------------------------------------------
groups = collections.OrderedDict()
for e in eq:
    groups.setdefault(e['active_group'], []).append(e)

by_trade = {e['trade_name']: e['active_group'] for e in eq}
by_apvma = {e['apvma_no'].split('/')[0]: e['active_group'] for e in eq if e['apvma_no']}
unmatched = set()
out_rows = {}
problems = []
for ag, prods in groups.items():
    parts = comps(ag)
    for p in parts:
        if p not in FRAC:
            problems.append('no FRAC for ' + p)
    lib_fr = set(re.split(r'\+', re.sub(r'\s*\(.*?\)', '', prods[0]['frac']).strip()))
    mine = set(FRAC.get(p, '?') for p in parts)
    if lib_fr != mine:
        problems.append(f'FRAC mismatch {ag}: library {sorted(lib_fr)} vs map {sorted(mine)}')
    plist = []
    for e in prods:
        ps = e['price_seen'].strip()
        if re.match(r'(?i)^(none|no price|not checked)', ps) or 'no real price' in ps.lower() \
                or 'no price shown' in ps.lower():
            ps = ''
        plist.append({
            'n': e['trade_name'], 'conc': e['concentration'], 'co': e['company'],
            'apvma': e['apvma_no'], 'read': e['label_read'] == 'True',
            'turf': {'yes': 'yes', 'NO TURF CLAIM': 'no', 'register only': 'reg'}[e['turf_claim']],
            'used': e['ranfurlie_uses_as'], 'price': ps,
        })
    out_rows[ag] = {
        'id': re.sub(r'[^a-z0-9]+', '-', ag.lower()).strip('-'),
        'name': ag.replace(' (as monohydrochloride)', '').replace('fosetyl-al', 'fosetyl-aluminium'),
        'parts': [{'a': p, 'g': FRAC.get(p, '?')} for p in parts],
        'mix': len(parts) > 1, 'prods': plist, 'cells': {}, 'modes': set(),
        'used': any(p['used'] for p in plist), 'lastGreens': '', 'lastAny': '', 'lastProd': '',
    }

dropped_vic = 0
for r in rows:
    if r['disease_key'] in SKIP:
        continue
    ag = by_trade.get(r['trade_name']) or by_apvma.get(r['apvma_no'].split('/')[0])
    if not ag:
        unmatched.add(r['trade_name'])
        continue
    if r['vic'] == 'no':
        dropped_vic += 1
        continue
    col = key2col.get(r['disease_key'])
    if not col:
        problems.append('unmapped disease key ' + r['disease_key'])
        continue
    row = out_rows[ag]
    if r['mode']:
        row['modes'].add(r['mode'])
    cell = row['cells'].setdefault(col, {'items': []})
    wi = {'required': 'wet', 'leave_dry': 'dry', 'do_not': 'dry', 'light': 'light'}.get(r['water_in'], 'na')
    qual = 'generic' if r['disease_key'] in GENERIC else ('suppr' if 'suppress' in r['label_text'].lower() else '')
    dmin = int(float(r['interval_days_min'])) if r['interval_days_min'].strip() else None
    dmax = int(float(r['interval_days_max'])) if r['interval_days_max'].strip() else None
    cell['items'].append({
        'p': r['trade_name'], 't': r['label_text'], 'r': r['rate'], 'v': r['water_volume'],
        'i': r['interval'], 'dmin': dmin, 'dmax': dmax, 'w': wi, 'wq': r['water_in_quote'],
        'm': r['max_sequential'], 'vic': r['vic'], 'q': qual, 'u': r['label_source_url'],
        'gk': r['ranfurlie_gk_names'],
    })
    rl, rh, ru = parse_rate(r['rate'])
    if rh is not None:
        cell['items'][-1].update(rl=rl, rh=rh, ru=ru)
    else:
        rate_unparsed.add(r['rate'][:60])

for row in out_rows.values():
    for col, cell in row['cells'].items():
        it = cell['items']
        ds = [x['dmin'] for x in it if x['dmin'] is not None]
        cell['d'] = min(ds) if ds else None
        ws = set(x['w'] for x in it)
        cell['w'] = ws.pop() if len(ws) == 1 else 'mix'
        qs = set(x['q'] for x in it)
        cell['q'] = qs.pop() if len(qs) == 1 else ''
        cell['n'] = len(set(x['p'] for x in it))
    m = row.pop('modes')
    row['mode'] = 'mixed' if len(m) > 1 else (next(iter(m)) if m else '')

# ---- application history (GreenKeeper, via the coverage ledger) -------------------
set2ag = {frozenset(comps(ag)): ag for ag in out_rows}
gk2ag = {}
for e in eq:
    for nm in re.split(r';', e['ranfurlie_uses_as']):
        nm = nm.strip()
        if nm:
            gk2ag[nm.lower()] = e['active_group']
shed_unmapped = []
for s in shed:
    if s['type'].lower() != 'fungicide':
        continue
    k = s['gk_name'].strip().lower()
    if k in gk2ag:
        continue
    ag = set2ag.get(norm_active_string(s['active']))
    if ag:
        gk2ag[k] = ag
    else:
        shed_unmapped.append((s['gk_name'], s['active']))

held_names = {x['gk_name'].strip().lower(): re.sub(r'\s*\(AU\)$', '', x['gk_name'].strip()) for x in shed
              if x['held'].strip().lower() == 'yes'}
for k, ag in gk2ag.items():
    if k in held_names:
        out_rows[ag].setdefault('heldAs', []).append(held_names[k])
for row in out_rows.values():
    seen = {}
    for nm in row.get('heldAs', []):
        seen.setdefault(nm.lower(), nm)
    row['heldAs'] = sorted(seen.values())
    row['held'] = bool(row['heldAs'])
for e in eq:
    if e['ranfurlie_uses_as'] and e['turf_claim'] == 'NO TURF CLAIM':
        for nm in e['ranfurlie_uses_as'].split(';'):
            nm = re.sub(r'\s*\(AU\)$', '', nm.strip())
            lst = out_rows[e['active_group']].setdefault('noTurfHeld', [])
            if nm and nm not in lst:
                lst.append(nm)

grp_last = {}
grp_dates = {}
zones = collections.Counter()
statuses = collections.Counter()
for a in apps:
    zones[a['zone']] += 1
    statuses[a['status']] += 1
    if not a['status'].startswith('applied'):
        continue
    for prod in a['products'].split('|'):
        ag = gk2ag.get(prod.strip().lower())
        if not ag:
            continue
        row = out_rows[ag]
        row['used'] = True
        if a['zone'] == 'greens':
            row.setdefault('_dates', set()).add(a['date'])
            for p in row['parts']:
                grp_dates.setdefault(p['g'], set()).add(a['date'])
        if a['date'] > row['lastAny']:
            row['lastAny'] = a['date']
        if a['zone'] == 'greens':
            if a['date'] > row['lastGreens']:
                row['lastGreens'] = a['date']
                row['lastProd'] = prod.strip()
            for p in row['parts']:
                g = grp_last.setdefault(p['g'], {'d': '', 'p': ''})
                if a['date'] > g['d']:
                    g['d'], g['p'] = a['date'], prod.strip()


def sort_key(row):
    if row['mix']:
        return (1, row['name'])
    return (0, GROUP_ORDER.index(row['parts'][0]['g']), row['name'])


for row in out_rows.values():
    row['n'] = len(row.pop('_dates', set()))

colkeys = {c[0] for c in COLS}
watch_raw = json.load(open(base + '/live_dash/disease_watch.json'))
cov_raw = json.load(open(base + '/live_dash/coverage.json'))
watch = {w['disease']: {'today': w['level_today'], 'peak': w['level_peak'], 'peakDate': w['peak_date'],
                        'note': w['note_today'], 'rule': w['rule_note'],
                        'days': [{'d': x['date'], 'l': x['level'], 'n': x.get('note', '')} for x in w['days']]}
         for w in watch_raw if w['disease'] in colkeys}
as_of = max(w['as_of'] for w in watch_raw)
greens = []
for c in cov_raw:
    if c['zone'] != 'greens':
        continue
    key = c['id'].split('|')[1]
    if key not in colkeys:
        problems.append('greens disease not a column: ' + key)
        continue
    greens.append({'k': key, 'label': c['disease'], 'inSeason': c['in_season'], 'status': c['status'],
                   'until': c['covered_until'] or '', 'by': c['by'] or '', 'applied': c['applied'] or '',
                   'prov': bool(c['provisional'])})

ordered = sorted(out_rows.values(), key=sort_key)
data = {
    'built': datetime.date.today().isoformat(),
    'cols': [{'k': c[0], 'label': c[1], 'grp': c[2]} for c in COLS],
    'groups': [{'code': g, 'name': GROUP_NAMES[g], 'last': grp_last.get(g, {}).get('d', ''), 'n': len(grp_dates.get(g, ())),
                'lastProd': grp_last.get(g, {}).get('p', '')} for g in GROUP_ORDER],
    'rows': ordered,
    'watch': watch, 'greens': greens, 'asOf': as_of,
    'ledgerFrom': min(a['date'] for a in apps if a['status'].startswith('applied')),
    'ledgerTo': max(a['date'] for a in apps if a['status'].startswith('applied')),
    'counts': {'products': len(eq), 'labelRows': sum(len(c['items']) for r in ordered for c in r['cells'].values()),
               'droppedVic': dropped_vic},
}
# Spray history only (13 Dec 2026, Andy: "this will have to pull that data daily and update it accordingly"): the part of the guide
# that changes with every spray. build_public_dash.py puts it in the public data.json as `fungicide_guide` on every turf run and the
# page lays it over its saved copy, so the rotation (which group has rested longest) is always worked from the current ledger.
if HIST:
    print(json.dumps({
        'built': data['built'], 'ledgerFrom': data['ledgerFrom'], 'ledgerTo': data['ledgerTo'],
        'groups': {g['code']: {'last': g['last'], 'n': g['n'], 'lastProd': g['lastProd']} for g in data['groups']},
        'rows': {r['id']: {k: r[k] for k in ('used', 'lastGreens', 'lastAny', 'lastProd', 'n', 'held', 'heldAs')} for r in ordered},
    }, ensure_ascii=False, separators=(',', ':')))
    sys.exit(0)

# Stock snapshot (13 Dec 2026, Andy: "if we dont have the appropriate fungicides in stock, suggest what, where and how to buy").
# The page reads ../stock.json live (the shed stock page's data: on hand, invoice prices, suppliers, re-order list) and falls back
# to this trimmed copy of the same file, fungicides only, same field names.
if os.path.exists(stock_path):
    sj = json.load(open(stock_path, encoding='utf-8'))
    keep = ('id', 'name', 'type', 'unit', 'expected', 'low', 'price', 'price_src', 'price_pack', 'buy', 'group')
    data['stock'] = {'built': sj.get('built', ''), 'snapshot': sj.get('snapshot', ''),
                     'items': [{k: i.get(k) for k in keep} for i in sj.get('items', []) if i.get('type') == 'Fungicide'],
                     'inbox': [{'key': x.get('key', ''), 'product': x.get('product', '')} for x in sj.get('inbox', [])]}
    log('stock snapshot', data['stock']['built'], len(data['stock']['items']), 'fungicides')
else:
    log('NO stock.json at', stock_path, '- page will rely on the live file')
os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
json.dump(data, open(out, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
log('rates not parsed', sorted(rate_unparsed))
log('rate conflicts (per-100 m2 figure used)', sorted(rate_conflicts))

log('rows', len(ordered), 'singles', sum(1 for r in ordered if not r['mix']))
log('label rows kept', data['counts']['labelRows'], 'dropped (not Vic)', dropped_vic)
log('unmatched label products', sorted(unmatched))
log('problems', problems)
log('shed fungicides not mapped', shed_unmapped)
log('zones', dict(zones)); log('statuses', dict(statuses))
log('group last on greens', {g['code']: (g['last'], g['lastProd']) for g in data['groups']})
log('used rows', [(r['name'], r['lastGreens']) for r in ordered if r['used']])
log('modes', collections.Counter(r['mode'] for r in ordered))
log('bytes', os.path.getsize(out))
log('watch', {k: (v['today'], v['peak'], v['peakDate']) for k, v in watch.items()}, 'asOf', as_of)
log('greens', [(g['k'], g['status'], g['until']) for g in greens])
log('held rows', [(r['name'], r['heldAs']) for r in ordered if r['held']])
log('group uses on greens', {g['code']: g['n'] for g in data['groups']})
log('fungicide guide data written:', out, '| ledger', data['ledgerFrom'], 'to', data['ledgerTo'], '| problems', len(problems))
