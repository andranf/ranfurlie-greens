"""Salt and EC data for the Salt / EC tab on Greens Live (Andy, 13 Dec 2026).

Andy: "do something similar, but for managing EC and soil ... a separate tab on the Ranfurlie Greens, EC or salt, and just pull live
values from ... the TDRs when we do some measurements, but mostly the Spiios ... put in thresholds ... indicate when that is the case
and make recommendations as to how to best reduce those EC or keep on top of the EC. Tining recommendations in a program, solid
tining ... use products ... Terreplex ... Remediator".

The page is public_dash/salt/index.html (andranf.github.io/ranfurlie-greens/salt/, and the Salt / EC tab). It reads the public
data.json live on every load: `spiio`, `salinity_risk`, `tdr`, `water_quality`, `wetting_agent`, `disease_watch`, `coverage`, and the
`salt` block this script prints, which build_public_dash.py adds on every turf run.

Usage (from the Turf Data folder):
  python3 automation/salt_build.py               prints the `salt` block as JSON (what build_public_dash.py calls)
  python3 automation/salt_build.py --snapshot    also writes public_dash/salt/snapshot.json: the block plus the public datasets the
                                                 page uses, as its fallback when the live data.json cannot be read

THRESHOLDS live here and nowhere else. Change them below; the page and the tab's red dot follow on the next turf run.
"""
import csv, json, os, re, sys, collections, statistics as st, datetime as dt
from zoneinfo import ZoneInfo

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
P = lambda *a: os.path.join(ROOT, *a)

# ---- thresholds, dS/m (bulk EC as each instrument reports it) -------------------------------------------------------------------
# TDR-350 handheld. 0.60 is the alert line the dashboard already uses (plan_extras.py). USGA's trigger for a portable meter is
# 0.7 dS/m, about 2.7 dS/m on a lab saturated-paste test, with damage to Poa annua and bentgrass from 3.0. 0.30 is about the
# 90th percentile of Ranfurlie's own TDR readings since Nov 2025; 0.45 is midway to the alert line. PROPOSED 13 Dec 2026.
TDR = {'watch': 0.30, 'act': 0.45, 'danger': 0.60}
# Spiio in-ground probes read much lower than the TDR here (capacitive sensor, fixed point), so they need their own scale. No
# published Spiio thresholds were found. These come from Ranfurlie's own record: probes sit at 0.00-0.12 most days, 0.15 is
# about each probe's 95th percentile, 0.25 has only been passed in the July 2026 spike on the 9th (0.38), 0.40 is above
# anything recorded. PROPOSED 13 Dec 2026: tune once a few TDR walks and a lab paste test have been taken beside a probe.
SPIIO = {'watch': 0.15, 'act': 0.25, 'danger': 0.40}
# "Creeping up": the last 7 days' mean against the 21 days before it.
RISE_RATIO, RISE_MIN = 1.5, 0.03

# ---- program intervals, days ---------------------------------------------------------------------------------------------------
FLUSH_DAYS = 21        # routine deep flush when there has been no leaching rain (USGA: every 2-4 weeks through summer)
REMEDIATOR_DAYS = 30   # AQUA-AID Remediator label: maintenance 25 L/ha at 30-day intervals (curative 50-100 L/ha)
TDR_WALK_DAYS = 7      # USGA: weekly through summer, front, middle and back of each green, and the day after a flush
TINE_DAYS = 28         # solid / needle tine venting ahead of a flush: PROPOSED cadence, Andy's call
TINE_HOLD_DAYS = 7     # Andy's PoaCure rule (Nov 2026): no solid tining within a week of an application
PROBE_STALE_HOURS = 48
HIST_DAYS = 180

KINDS = [('ca', r'remediator|gypsum|calcium|\b5\.?0 ?cal\b'),
         ('acid', r'terreplex'),
         ('wet', r'hydroforce|pervade|revolution|sprinta|wetting|penetrant'),
         ('salt', r'sul(f|ph)ate|chloride|muriate')]


def rd(*a):
    p = P(*a)
    return list(csv.DictReader(open(p, encoding='utf-8-sig'))) if os.path.exists(p) else []


def num(v):
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def pct(xs, q):
    xs = sorted(xs)
    return xs[min(len(xs) - 1, max(0, int(round(q * (len(xs) - 1)))))] if xs else None


def gkey(g):
    return (0, int(g)) if g.isdigit() else (1, g)


def build():
    now = dt.datetime.now(ZoneInfo('Australia/Melbourne'))
    today = now.date()
    cut = (today - dt.timedelta(days=HIST_DAYS)).isoformat()

    # ---- Spiio probes: daily history and the latest reading
    daily = collections.defaultdict(list)
    allv = collections.defaultdict(list)
    for r in rd('spiio_daily.csv'):
        s = num(r.get('salinity_dsm'))
        if s is None:
            continue
        allv[r['green']].append((r['date'], s))
        if r['date'] >= cut:
            daily[r['green']].append([r['date'], round(s, 3), num(r.get('moisture_pct'))])
    last = {}
    for r in rd('spiio_readings.csv'):
        s = num(r.get('salinity_dsm'))
        if s is None:
            continue
        g = r['green']
        if g not in last or r['datetime_local'] > last[g]['t']:
            last[g] = {'t': r['datetime_local'], 'sal': round(s, 3), 'vwc': num(r.get('moisture_pct')), 'temp': num(r.get('soil_temp_c'))}
    probes = []
    for g in sorted(set(daily) | set(last), key=gkey):
        days = sorted(daily.get(g, []))
        xs = [x for _, x in allv.get(g, [])]
        peak = max(allv.get(g, []), key=lambda t: t[1], default=None)
        probes.append({'green': g, 'last': last.get(g), 'days': days, 'n': len(xs), 'p95': pct(xs, 0.95),
                       'peak': {'d': peak[0], 'sal': peak[1]} if peak else None})
    flat = [(x, d, g) for g, v in allv.items() for d, x in v]
    smax = max(flat, default=None)

    # ---- TDR walks
    td = collections.defaultdict(list)
    for r in rd('tdr_readings.csv'):
        e = num(r.get('ec'))
        if e is not None:
            td[r['date']].append((e, r['green']))
    walks = []
    for d in sorted(td)[-12:]:
        v = td[d]
        m = max(v)
        walks.append({'d': d, 'n': len(v), 'mean': round(st.mean(x for x, _ in v), 3), 'max': m[0], 'maxGreen': m[1]})
    ld = max(td) if td else None
    lastwalk = sorted(({'green': g, 'ec': e} for e, g in td[ld]), key=lambda x: gkey(x['green'])) if ld else []
    tall = [e for v in td.values() for e, _ in v]

    # ---- what has gone on the greens that bears on salt: calcium / flush products, acidifier, wetting agents, soluble salts
    apps, poa = [], []
    acut = (today - dt.timedelta(days=200)).isoformat()
    for a in rd('coverage', 'applications.csv'):
        if not a['status'].startswith('applied') or 'green' not in a['zone'].lower():
            continue
        prods = [p.strip() for p in a['products'].split('|') if p.strip()]
        if any('poacure' in p.lower() for p in prods) and a['zone'].lower() == 'greens':
            poa.append(a['date'])
        if a['date'] < acut:
            continue
        items = []
        for p in prods:
            for k, pat in KINDS:
                if re.search(pat, p, re.I):
                    items.append({'p': re.sub(r'\s*\((AU|\d[\d-]*)\)$', '', p), 'k': k})
                    break
        flush = 'flush' in a['app_name'].lower()
        if items or flush:
            apps.append({'d': a['date'], 'name': a['app_name'][:90], 'zone': a['zone'], 'items': items, 'flush': flush})
    apps.sort(key=lambda x: x['d'])

    # PoaCure program constants come from automation/poacure.py so the two never drift
    interval, n_apps = 14, 4
    try:
        src = open(P('automation', 'poacure.py'), encoding='utf-8').read()
        m = re.search(r'^INTERVAL\s*=\s*(\d+)', src, re.M)
        interval = int(m.group(1)) if m else interval
        m = re.search(r'^N_APPS\s*=\s*(\d+)', src, re.M)
        n_apps = int(m.group(1)) if m else n_apps
    except OSError:
        pass

    # ---- dusting and (when someone logs it) tining. cultivation_events.csv is date,event[,area,note]; it does not exist until the
    # first tining is logged, and the tab says so.
    dcut = (today - dt.timedelta(days=120)).isoformat()
    dust = sorted({r['date'] for r in rd('topdressing_events.csv') if r['date'] >= dcut})
    tine = sorted({r['date'] for r in rd('cultivation_events.csv') if re.search(r'tin|tyn|vent|aerat|cor(e|ing)|dryject|verti', r.get('event', ''), re.I)})

    return {
        'built': now.strftime('%Y-%m-%d %H:%M'),
        'thresholds': {'spiio': SPIIO, 'tdr': TDR, 'rise': {'ratio': RISE_RATIO, 'min': RISE_MIN}},
        'program': {'flush': FLUSH_DAYS, 'remediator': REMEDIATOR_DAYS, 'tdr': TDR_WALK_DAYS, 'tine': TINE_DAYS,
                    'tineHold': TINE_HOLD_DAYS, 'stale': PROBE_STALE_HOURS},
        'probes': probes,
        'stats': {'spiioMax': {'sal': smax[0], 'd': smax[1], 'green': smax[2]} if smax else None,
                  'tdrN': len(tall), 'tdrP90': pct(tall, 0.90), 'tdrFrom': min(td) if td else None,
                  'tdrOver': {k: sum(1 for e in tall if e >= v) for k, v in TDR.items()}},
        'tdr': {'date': ld, 'last': lastwalk, 'walks': walks},
        'apps': apps,
        'poacure': {'applied': sorted(set(poa)), 'interval': interval, 'apps': n_apps},
        'dust': dust, 'tine': tine, 'tineLogged': os.path.exists(P('cultivation_events.csv')),
    }


if __name__ == '__main__':
    block = build()
    if '--snapshot' in sys.argv:
        pub = json.load(open(P('public_dash', 'data.json'), encoding='utf-8'))
        snap = {k: pub.get(k) for k in ('spiio', 'salinity_risk', 'tdr', 'water_quality', 'wetting_agent', 'disease_watch', 'coverage', '_built')}
        snap['salt'] = block
        os.makedirs(P('public_dash', 'salt'), exist_ok=True)
        json.dump(snap, open(P('public_dash', 'salt', 'snapshot.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
        print('salt snapshot written:', len(json.dumps(snap)), 'bytes |', len(block['probes']), 'probes |', len(block['apps']), 'applications | last TDR walk',
              block['tdr']['date'], file=sys.stderr)
    print(json.dumps(block, ensure_ascii=False, separators=(',', ':')))
