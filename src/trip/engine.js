// The sums behind the trip builder. No page code here, so it can be tested on its own (scripts/check-trip.mjs).
const M = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const monthName = (m) => M[m - 1];
export const findLeg = (legs, a, b) => legs.find((l) => (l.a === a && l.b === b) || (l.a === b && l.b === a));
export const addDays = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const monthOf = (iso) => Number(iso.slice(5, 7));
const add = (tot, cur, lo, hi) => { const t = (tot[cur] ||= { lo: 0, hi: 0 }); t.lo += lo; t.hi += hi; };
const pick = (f, m) => (f.by ? f.by.find((x) => x.m.includes(m)) : f);
// One person's price. Returns null when the price for that age is not published in our sources
const personPrice = (f, row, age) => {
  const adult = row.a, hi = row.hi ?? row.a;
  if (age === null) return [adult, hi];
  if (!f.kid) return age >= 18 ? [adult, hi] : null;
  const [from, to, k] = f.kid; const kp = row.k ?? k;
  if (age > to) return [adult, hi]; if (age < from) return [0, 0];
  return kp == null ? null : [kp, kp];
};
// plan = { start:'2027-06-10', adults:2, kids:[8], stops:[{id, n, mode:'road'|'air', off:[ids], on:[ids]}] }
export function price(plan, D) {
  const S = Object.fromEntries(D.stops.map((s) => [s.id, s])); const people = [...Array(plan.adults).fill(null), ...plan.kids];
  const tot = {}, ask = [], lines = [], warn = [], stay = { lo: 0, hi: 0, nights: 0, all: 0 }; let day = 0; const seenOnce = new Set();
  const out = plan.stops.map((p, i) => {
    const s = S[p.id]; const nights = Array.from({ length: p.n }, (_, k) => addDays(plan.start, day + k)); const from = nights[0] || addDays(plan.start, day); const m = monthOf(from);
    const r = { id: p.id, from, to: addDays(from, p.n), m, lines: [], notes: [], stay: null, good: s.b ? s.b.includes(m) : null, leg: null };
    const put = (label, cur, lo, hi, f, missing) => { r.lines.push({ label, cur, lo, hi, c: f.c || f.src, note: f.note, missing }); add(tot, cur, lo, hi); if (missing) ask.push(`${s.n}: ${label.toLowerCase()}, child price`); };
    for (const f of s.fees || []) {
      let lo = 0, hi = 0, miss = false;
      if (f.steps) { const k = Math.min(p.n, f.steps.length) - 1; if (p.n > f.steps.length) { miss = true; ask.push(`${s.n}: park fee for more than ${f.steps.length} nights`); } for (const age of people) { const child = age !== null && age < 18; if (child && !f.ksteps) { miss = true; continue; } const v = (child ? f.ksteps : f.steps)[k]; lo += v; hi += v; } }
      else { const days = f.extraDay ? [...nights, addDays(from, p.n)] : nights; for (const d of days) { const row = pick(f, monthOf(d)); for (const age of people) { const v = personPrice(f, row, age); if (!v) { miss = true; continue; } lo += v[0]; hi += v[1]; } } }
      put(f.l, f.cur, lo, hi, f, miss);
    }
    for (const o of s.once || []) {
      const chosen = o.on ? !(p.off || []).includes(o.id) : (p.on || []).includes(o.id); let lo = 0, miss = false, tooYoung = 0; let row = pick(o, m), deal = false;
      if (o.deal && o.deal.m.includes(m) && plan.stops.some((q) => o.deal.with.includes(q.id) && q.n >= o.deal.nights)) { row = { a: o.deal.a }; deal = true; }
      if (o.per === 'car') lo = row.a * Math.max(1, Math.ceil(people.length / 6));
      else for (const age of people) { if (age !== null && o.min && age < o.min) { tooYoung++; continue; } const v = o.min && age !== null ? [row.a, row.a] : personPrice(o, row, age); if (!v) { miss = true; continue; } lo += v[0] * (o.per === 'night' ? p.n : 1); }
      r.lines.push({ label: o.l, cur: o.cur, lo, hi: lo, c: o.c, note: o.note, missing: chosen && miss, once: o.id, chosen, deal });
      if (chosen) { add(tot, o.cur, lo, lo); if (miss) ask.push(`${s.n}: ${o.l.toLowerCase()}, child price`); if (tooYoung) warn.push({ i, t: `${o.l}: you must be at least ${o.min}. ${tooYoung === 1 ? 'One of your children is' : tooYoung + ' of your children are'} too young, so we left ${tooYoung === 1 ? 'that permit' : 'those permits'} out.` }); }
      if (chosen && o.deal && !deal && o.deal.m.includes(m)) r.notes.push(`Sleep ${o.deal.nights} nights in ${o.deal.with.map((x) => S[x].n).join(' or ')} on the same trip and this permit drops from US$${o.a.toLocaleString('en-US')} to US$${o.deal.a.toLocaleString('en-US')} a person.`);
    }
    const st = s.stay || (s.stayBy || []).find((x) => x.m.includes(m)); stay.all += p.n;
    if (st) { r.stay = st; stay.nights += p.n; stay.lo += st.lo * p.n * plan.adults; stay.hi += (st.hi ?? st.lo) * p.n * plan.adults; if (!st.hi) stay.from = true; }
    for (const w of s.warn || []) if (!w.m || w.m.includes(m)) warn.push({ i, t: w.t, c: w.c, co: s.c });
    day += p.n;
    if (i > 0) { const prev = plan.stops[i - 1]; const leg = findLeg(D.legs, prev.id, p.id);
      if (prev.id === p.id) r.leg = { same: true };
      else if (!leg) r.leg = { none: true };
      else { const modes = ['road', 'air'].filter((k) => leg[k]); const mode = modes.includes(p.mode) ? p.mode : (leg.road && leg.road.h <= 6 ? 'road' : modes[modes.length - 1]); const v = leg[mode]; r.leg = { ...v, mode, modes, co: leg.co };
        if (v.cost) { const n = people.length; r.leg.sum = [v.cost[0] * n, v.cost[1] * n]; add(tot, 'US$', v.cost[0] * n, v.cost[1] * n); } else if (mode === 'air') ask.push(`Flight, ${S[prev.id].n} to ${s.n}`);
        if (v.m && !v.m.includes(m)) warn.push({ i, t: `${v.off}. Your dates fall outside that.`, c: v.c, co: leg.co, bad: 1 });
        if (mode === 'road' && v.h > 6) warn.push({ i, t: `${S[prev.id].n} to ${s.n} can take ${v.h} hours by road. Leave early and be there before dark${leg.air ? ', or fly' : ''}.`, c: v.c, co: leg.co }); } }
    return r;
  });
  const cs = [...new Set(plan.stops.map((p) => S[p.id].c))]; const trip = [];
  for (const o of D.tripOnce) if (cs.includes(o.c)) { let lo = 0; for (const age of people) { const v = personPrice(o, o, age); if (v) lo += v[0]; else ask.push(`${o.l}, child price`); } trip.push({ label: o.l, cur: o.cur, lo, hi: lo, c: o.src, co: o.c }); add(tot, o.cur, lo, lo); }
  // Pace: our own advice, not a sourced fact
  const wild = plan.stops.filter((p) => !S[p.id].hub); const ones = wild.filter((p) => p.n === 1).length; const pace = [];
  if (ones > 1) pace.push(`${ones} of your stops are for one night only. Two nights is the least that gives you one whole day in a place.`);
  if (day > 0 && wild.length >= 4 && day / wild.length < 2) pace.push('You move almost every day. Take one stop out and stay longer in the others.');
  if (out.filter((r) => r.leg?.none).length) pace.push('One or more jumps have no travel time we could check. We work those out for you when you send us the plan.');
  return { stops: out, tot, ask: [...new Set(ask)], warn, stay, trip, nights: day, end: addDays(plan.start, day), countries: cs, pace };
}
export const money = (cur, lo, hi = lo) => { const f = (n) => cur + (Math.round(n) === n ? n.toLocaleString('en-US') : n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })); return Math.abs(hi - lo) < 0.005 ? f(lo) : `${f(lo)} to ${f(hi)}`; };
// "Not sure": the trips that fit best, with the reason
export const suggest = (routes, { tags, month, nights }) => routes.map((r) => { const hit = r.tags.filter((t) => tags.includes(t)); const n = r.stops.reduce((a, s) => a + s[1], 0); const season = !month || r.b.includes(month); return { r, n, hit, season, score: hit.length * 3 + (season ? 2 : -2) - Math.abs(n - nights) * 0.4 }; }).sort((a, b) => b.score - a.score).slice(0, 3);
// A plan in the address, so it can be saved, sent and opened again. Only place names, nights and ages: no personal details
export const pack = (p) => [p.start, p.adults, p.kids.join('.') || '-', ...p.stops.map((s) => [s.id, s.n, s.mode === 'air' ? 'a' : s.mode === 'road' ? 'r' : '', (s.off || []).join('.'), (s.on || []).join('.'), s.lodge || ''].join('~').replace(/~+$/, ''))].join('_');
export const unpack = (str, D) => { try { const [start, ad, kids, ...st] = decodeURIComponent(str).split('_'); const ids = new Set(D.stops.map((s) => s.id)); const clamp = (n, a, b, d) => (Number.isInteger(+n) ? Math.min(b, Math.max(a, +n)) : d);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || isNaN(Date.parse(start))) return null;
  const stops = st.map((x) => x.split('~')).filter((x) => ids.has(x[0])).slice(0, 14).map(([id, n, md, off, on, lodge]) => ({ id, n: clamp(n, 1, 14, 2), mode: md === 'a' ? 'air' : md === 'r' ? 'road' : undefined, off: off ? off.split('.') : [], on: on ? on.split('.') : [], lodge: /^[a-z0-9-]{1,90}$/.test(lodge || '') ? lodge : '' }));
  return { start, adults: clamp(ad, 1, 12, 2), kids: kids === '-' || !kids ? [] : kids.split('.').map((k) => clamp(k, 0, 17, 8)).slice(0, 8), stops }; } catch { return null; } };
