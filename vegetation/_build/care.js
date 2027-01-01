/* ---- CARE: when a new planting needs water. The same lines sit in FieldBook.gs, which sends the Slack reminders, and build.py stops if the two differ ----
   First four weeks: every 14 days. First summer (Nov to Mar): every 14 days, and ahead of any day of 35 or more. Rest of the first year: every 28 days. Second summer: every 28 days. Then they're on their own.
   20 mm of rain inside three days counts as a soaking: that's the same 10 L on the half square metre round each plant. */
const CARE = (() => {
  const D = 864e5, t = s => Date.parse(s + 'T00:00:00Z'), ymd = n => new Date(n).toISOString().slice(0, 10), gap = (a, b) => Math.round((t(b) - t(a)) / D), add = (d, n) => ymd(t(d) + n * D);
  const rain = days => { const m = {}; days.forEach(x => { m[x.d] = Number(x.mm) || 0; }); return Object.keys(m).sort().filter(d => m[d] > 0 && m[d] + (m[add(d, -1)] || 0) + (m[add(d, -2)] || 0) >= 20); };
  const ends = on => { let y = Number(on.slice(0, 4)); while (gap(on, y + '-04-30') < 120) y++; return [y + '-04-30', (y + 1) + '-04-30']; };
  const every = (on, d) => { const e = ends(on), m = Number(d.slice(5, 7)), dry = m >= 11 || m <= 3; return d > e[1] || d < on ? 0 : d > e[0] ? (dry ? 28 : 0) : gap(on, d) < 28 || dry ? 14 : 28; };
  /* on = planting date, water = dates somebody watered, soaks = dates of a good rain, hot = [date, degrees] of the next hot day or null */
  const state = (on, water, soaks, today, hot) => {
    const e = ends(on), all = [[on, 'planted']].concat(soaks.filter(d => d > on).map(d => [d, 'rain']), water.filter(d => d >= on).map(d => [d, 'watered'])).filter(x => x[0] <= today).sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0), last = all.length ? all[all.length - 1] : [on, 'planted'], since = gap(last[0], today), now = every(on, today);
    const heat = !!(hot && now && today <= e[0] && since >= 5); let next = '';
    for (let i = 0; i < 420; i++) { const d = add(today, i), v = every(on, d); if (d > e[1]) break; if (v && gap(last[0], d) >= v) { next = d; break; } }
    return { last: last[0], by: last[1], since: since, heat: heat, due: heat || next === today, next: heat ? today : next, ends: e[1], first: e[0], over: today > e[1] };
  };
  return { rain: rain, ends: ends, every: every, state: state, gap: gap, add: add };
})();
/* ---- end of CARE ---- */
