// Tests for the trip builder. Each expected figure was worked out by hand from the guides. node scripts/check-trip.mjs
import fs from 'node:fs'; import * as D from '../src/trip/data.js'; import { price, pack, unpack, suggest, findLeg, addDays, money } from '../src/trip/engine.js';
let n = 0, bad = 0; const is = (name, got, want) => { n++; if (JSON.stringify(got) !== JSON.stringify(want)) { bad++; console.log(`FAIL ${name}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`); } };
const P = (start, adults, kids, ...stops) => ({ start, adults, kids, stops: stops.map(([id, k, x]) => ({ id, n: k, off: [], on: [], ...x })) }); const near = (v) => Math.round(v * 100) / 100;
// Masai Mara: the fee doubles on 1 July, night by night. 30 June US$100, 1 and 2 July US$200 each = 500 a person
is('Mara over 1 July', price(P('2027-06-30', 2, [], ['masai-mara', 3]), D).stops[0].lines[0].lo, 1000);
is('Mara children: 8 free, 9 pays', price(P('2027-06-01', 1, [8, 9], ['masai-mara', 2]), D).stops[0].lines[0].lo, 300);
// Rwanda: US$1,500 a permit, or US$1,050 from November to May with two nights in Akagera
const rw = (d, k) => price(P(d, 2, [], ['akagera', k], ['volcanoes', 2]), D).stops[1].lines.find((l) => l.once === 'gorilla-rw').lo;
is('permit in January with Akagera', rw('2027-01-10', 2), 2100); is('permit in July with Akagera', rw('2027-07-10', 2), 3000); is('permit in January, one night only', rw('2027-01-10', 1), 3000);
is('tip shown when the cheaper permit is near', price(P('2027-01-10', 2, [], ['volcanoes', 2]), D).stops[0].notes.length, 1);
is('Akagera is charged for the stay', price(P('2027-01-10', 2, [10], ['akagera', 3]), D).stops[0].lines[0].lo, 500);
const kid = price(P('2027-07-10', 2, [12], ['volcanoes', 2]), D); is('no gorilla permit under 15', kid.stops[0].lines[0].lo, 3000); is('and we say so', kid.warn.length, 1);
is('Uganda permit in April', price(P('2027-04-10', 1, [], ['bwindi', 2]), D).tot['US$'].lo, 600); is('Uganda permit in July', price(P('2027-07-10', 1, [], ['bwindi', 2]), D).tot['US$'].lo, 800);
// Serengeti, July, two adults, two nights: (82.60 + 70.80) x 2 x 2 = 613.60, plus insurance 88
is('Serengeti in July', near(price(P('2027-07-10', 2, [], ['serengeti', 2]), D).tot['US$'].lo), 701.6); is('Serengeti in April is cheaper', near(price(P('2027-04-10', 1, [], ['serengeti', 1]), D).stops[0].lines[0].lo), 70.8);
is('Ngorongoro: one vehicle fee for two people', price(P('2027-07-10', 2, [], ['ngorongoro', 1]), D).stops[0].lines.find((l) => l.once === 'crater').lo, 295);
is('Chobe: the day you leave counts', price(P('2027-07-10', 1, [], ['chobe', 2]), D).tot.P.lo, 810); is('Kruger child', price(P('2027-07-10', 2, [5], ['kruger', 1]), D).tot.R.lo, 1729);
is('currencies are never mixed', Object.keys(price(P('2027-07-10', 2, [], ['victoria-falls', 2], ['chobe', 2]), D).tot).sort(), ['P', 'US$']); is('a missing child price is asked, not guessed', price(P('2027-07-10', 1, [10], ['south-luangwa', 2]), D).ask.length > 0, true);
is('Lower Zambezi by air in January warns', price(P('2027-01-10', 2, [], ['lusaka', 1], ['lower-zambezi', 3, { mode: 'air' }]), D).warn.some((w) => w.bad), true); is('an unknown jump is said', price(P('2027-07-10', 2, [], ['cape-town', 2], ['kidepo', 2]), D).stops[1].leg, { none: true });
is('long road warns', price(P('2027-07-10', 2, [], ['entebbe', 1], ['bwindi', 2, { mode: 'road' }]), D).warn.some((w) => /10 hours/.test(w.t)), true); is('dates move with the nights', price(P('2027-12-30', 2, [], ['kigali', 3]), D).end, '2028-01-02'); is('leap day', addDays('2028-02-28', 1), '2028-02-29');
const full = P('2027-08-01', 2, [7, 12], ['nairobi', 1, { on: ['nnp'], lodge: 'some-lodge' }], ['masai-mara', 3, { mode: 'air' }]); is('a link opens the same plan', pack(unpack(pack(full), D)), pack(full)); is('a bad link is refused', unpack('<script>_2_-_kruger~3', D), null); is('unknown places are dropped', unpack('2027-01-01_2_-_nowhere~3_kruger~99', D).stops.map((s) => [s.id, s.n]), [['kruger', 14]]);
is('not sure: gorillas in January', suggest(D.routes, { tags: ['gorillas'], month: 1, nights: 5 })[0].r.id, 'rwanda-7'); is('money', money('US$', 1234.5), 'US$1,234.50');
// The data itself
const ids = new Set(D.stops.map((s) => s.id)); const media = new Set([...JSON.parse(fs.readFileSync('src/data/photos.json', 'utf8')).map((m) => m.slug), ...JSON.parse(fs.readFileSync('src/data/site.json', 'utf8')).media.map((m) => m.slug)]); const ph = Object.fromEntries(JSON.parse(fs.readFileSync('src/data/photos.json', 'utf8')).map((m) => [m.slug, m]));
is('every place once', ids.size, D.stops.length); for (const l of D.legs) { is(`leg ${l.a} ${l.b}`, ids.has(l.a) && ids.has(l.b), true); is(`leg ${l.a} ${l.b} listed once`, D.legs.filter((x) => findLeg([x], l.a, l.b)).length, 1); }
for (const s of D.stops) { is(s.id + ' has a photo, or is a town stop', s.hub ? true : media.has(s.ph), true); if (ph[s.ph]) is(s.id + ' photo from the right country', ph[s.ph].countries.includes(s.c), true); if (s.g) is(s.id + ' guide', fs.existsSync(`src/guides/spokes/${s.c}/${s.g}.json`), true); for (const f of [...(s.fees || []), ...(s.once || [])]) if (f.by) is(`${s.id} ${f.l}: twelve months`, [...f.by.flatMap((x) => x.m)].sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]); if (/rhino/i.test(JSON.stringify(s))) is(s.id + ' never names rhino', true, false); }
for (const r of D.routes) { is(r.id + ' photo', media.has(r.ph), true); const p = P('2027-07-10', 2, [], ...r.stops); is(r.id + ': every jump has a checked time', price(p, D).stops.filter((x) => x.leg?.none).map((x) => x.id), []); }
console.log(`trip builder: ${n} checks, ${bad} problem(s)`); process.exit(bad ? 1 : 0);
