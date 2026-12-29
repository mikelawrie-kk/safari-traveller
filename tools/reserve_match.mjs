// Works out which reserve or park a lodge belongs to, using only evidence already in the listing:
// the reserve's name appearing in the lodge's own name, its Google address, or the title and description of the
// lodge's own website (data/own-site-meta.json, pulled from the database), in the same country,
// and (where the reserve has coordinates) within a sensible distance. Nothing is guessed.
// Writes data/reserve-corrections.json, which scripts/build-data.mjs applies. Run: node tools/reserve_match.mjs
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
const ROOT = fileURLToPath(new URL('../', import.meta.url));
const db = JSON.parse(fs.readFileSync(ROOT + 'data/db-export.json', 'utf8'));
const frec = JSON.parse(fs.readFileSync(ROOT + 'data/featured-records.json', 'utf8')).rows || [];
const manual = JSON.parse(fs.readFileSync(ROOT + 'settings/reserve-manual.json', 'utf8'));
const own = Object.fromEntries((JSON.parse(fs.readFileSync(ROOT + 'data/own-site-meta.json', 'utf8')).rows || []).map((r) => [r.property_id, r]));
// A lodge tagged with one of these big parks is moved when its own details name a specific private reserve
const GENERAL = ['Kruger National Park', 'Addo Elephant National Park'];
const countryById = Object.fromEntries(db.countries.map((c) => [c.id, c.name]));
const reserves = db.reserves.map((r) => ({ ...r, country: countryById[r.country_id] }));
const byName = Object.fromEntries(reserves.map((r) => [r.name, r]));

// Words that identify each reserve. Only distinctive names are used; plain "Kruger" is left out on purpose,
// because many lodges outside the park carry it in their name.
const ALIASES = {
  'Sabi Sands Game Reserve': ['sabi sand', 'sabi sands', 'sabie sand', 'sabisand', 'londolozi'],
  'Timbavati Private Nature Reserve': ['timbavati'], 'Klaserie Private Nature Reserve': ['klaserie'], 'Balule Nature Reserve': ['balule'],
  'Thornybush Game Reserve': ['thornybush'], 'Kapama Private Game Reserve': ['kapama'], 'Karongwe Private Game Reserve': ['karongwe'],
  'Manyeleti Game Reserve': ['manyeleti'], 'Makalali Private Game Reserve': ['makalali'], 'MalaMala Game Reserve': ['malamala', 'mala mala'],
  'Madikwe Game Reserve': ['madikwe'], 'Pilanesberg National Park': ['pilanesberg'], 'Welgevonden Game Reserve': ['welgevonden'],
  'Phinda Private Game Reserve': ['phinda'], 'Shamwari Private Game Reserve': ['shamwari'], 'Kwandwe Private Game Reserve': ['kwandwe'],
  'Amakhala Game Reserve': ['amakhala'], 'Gondwana Game Reserve': ['gondwana game reserve'], 'Tswalu Kalahari Reserve': ['tswalu'],
  'Addo Elephant National Park': ['addo elephant'], 'Hluhluwe-iMfolozi Park': ['hluhluwe', 'imfolozi'], 'iSimangaliso Wetland Park': ['isimangaliso'],
  'Kgalagadi Transfrontier Park': ['kgalagadi'], 'Karoo National Park': ['karoo national park'],
  'Okavango Delta': ['okavango'], 'Moremi Game Reserve': ['moremi'], 'Chobe National Park': ['chobe'], 'Makgadikgadi Pans National Park': ['makgadikgadi'],
  'Masai Mara National Reserve': ['masai mara', 'maasai mara'], 'Amboseli National Park': ['amboseli'], 'Samburu National Reserve': ['samburu'],
  'Tsavo East National Park': ['tsavo east'], 'Tsavo West National Park': ['tsavo west'], 'Laikipia Plateau': ['laikipia'],
  'Serengeti National Park': ['serengeti'], 'Ngorongoro Conservation Area': ['ngorongoro'], 'Tarangire National Park': ['tarangire'],
  'Ruaha National Park': ['ruaha'], 'Nyerere National Park': ['nyerere national park', 'selous'], 'Katavi National Park': ['katavi'],
  'Etosha National Park': ['etosha'], 'Damaraland': ['damaraland'], 'Skeleton Coast National Park': ['skeleton coast'],
  'South Luangwa National Park': ['south luangwa'], 'Lower Zambezi National Park': ['lower zambezi'], 'Kafue National Park': ['kafue national park'],
  'North Luangwa National Park': ['north luangwa'], 'Hwange National Park': ['hwange'], 'Mana Pools National Park': ['mana pools'],
  'Gonarezhou National Park': ['gonarezhou'], 'Matusadona National Park': ['matusadona'],
  'Bwindi Impenetrable National Park': ['bwindi'], 'Queen Elizabeth National Park': ['queen elizabeth national park'], 'Murchison Falls National Park': ['murchison falls'],
  'Volcanoes National Park': ['volcanoes national park'],
};
const MAX_KM = 150;
// On a lodge's own website a loose word such as 'Samburu' or 'Chobe' often means the wider region, so website evidence
// needs the reserve's full name, except for these reserves whose name is distinctive on its own. Only the page title and main heading are read, and only for safari lodges and tented camps (most listings have no coordinates, so distance cannot be checked).
const SITE_OK = new Set(['Sabi Sands Game Reserve', 'Timbavati Private Nature Reserve', 'Klaserie Private Nature Reserve', 'Balule Nature Reserve', 'Thornybush Game Reserve', 'Kapama Private Game Reserve', 'Karongwe Private Game Reserve', 'Manyeleti Game Reserve', 'Makalali Private Game Reserve', 'MalaMala Game Reserve', 'Madikwe Game Reserve', 'Welgevonden Game Reserve', 'Phinda Private Game Reserve', 'Shamwari Private Game Reserve', 'Kwandwe Private Game Reserve', 'Amakhala Game Reserve', 'Tswalu Kalahari Reserve', 'Masai Mara National Reserve', 'Bwindi Impenetrable National Park', 'Serengeti National Park', 'Ngorongoro Conservation Area', 'Hwange National Park', 'Mana Pools National Park', 'Etosha National Park', 'South Luangwa National Park', 'Lower Zambezi National Park']);
const km = (a, b, c, d) => { const R = 6371, t = Math.PI / 180, x = (c - a) * t, y = (d - b) * t; const h = Math.sin(x / 2) ** 2 + Math.cos(a * t) * Math.cos(c * t) * Math.sin(y / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
const has = (text, word) => new RegExp('(^|[^a-z])' + word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^a-z]|$)', 'i').test(text || '');

const rows = new Map();
for (const r of [...frec, ...db.published]) if (!rows.has(r.id)) rows.set(r.id, r);
const set = {}, clear = {}, review = []; let skippedSite = 0;
for (const r of rows.values()) {
  const country = countryById[r.country_id]; if (!country) continue;
  const isGuide = ['tour_operator', 'guide'].includes(r.property_type);
  const current = reserves.find((x) => x.id === r.reserve_park_id);
  // 1. An existing tag in the wrong country is removed
  if (current && current.country !== country) clear[r.id] = { name: r.name, was: current.name, why: `reserve is in ${current.country}, listing is in ${country}` };
  // 2. Corrections made by hand, each with its source
  if (manual[r.id]) { if (manual[r.id].reserve) set[r.id] = { name: r.name, reserve: manual[r.id].reserve, was: current?.name || null, evidence: 'checked by hand', source: manual[r.id].source }; else if (current) clear[r.id] = { name: r.name, was: current.name, why: 'checked by hand: ' + manual[r.id].source }; continue; }
  if (isGuide) continue; // a guiding company named after a park is not necessarily based in it
  const hits = [];
  const site = own[r.id];
  const siteText = site && ['lodge', 'tented_camp'].includes(r.property_type) ? [site.page_title, site.h1_heading].filter(Boolean).join(' | ') : '';
  for (const [resName, words] of Object.entries(ALIASES)) {
    const res = byName[resName]; if (!res || res.country !== country) continue;
    const inName = words.find((w) => has(r.name, w)), inAddr = words.find((w) => has(r.formatted_address, w));
    const inSite = (SITE_OK.has(resName) ? words : [resName.toLowerCase()]).find((w) => has(siteText, w));
    if (!inName && !inAddr && !inSite) continue;
    let dist = null;
    if (res.latitude && res.longitude && r.latitude && r.longitude) dist = Math.round(km(+res.latitude, +res.longitude, +r.latitude, +r.longitude));
    hits.push({ reserve: resName, listing: !!(inName || inAddr), evidence: inName && inAddr ? 'name and address' : inName ? 'name' : inAddr ? 'address' : 'own website title', quote: inName || inAddr ? undefined : siteText.slice(0, 160), url: inName || inAddr ? undefined : site.url, dist });
  }
  let ok = hits.filter((h) => h.dist === null || h.dist <= MAX_KM);
  // The listing's own name and address outrank its website; a website that names several reserves proves nothing
  if (ok.some((h) => h.listing)) ok = ok.filter((h) => h.listing);
  else if (new Set(ok.map((h) => h.reserve)).size > 1) { skippedSite++; ok = []; }
  const far = hits.filter((h) => h.listing && h.dist !== null && h.dist > MAX_KM);
  for (const h of far) review.push({ id: r.id, name: r.name, issue: `name or address mentions ${h.reserve} but it is ${h.dist} km away`, address: r.formatted_address });
  const names = [...new Set(ok.map((h) => h.reserve))];
  if (names.length > 1) { review.push({ id: r.id, name: r.name, issue: 'matches more than one reserve: ' + names.join(', '), address: r.formatted_address }); continue; }
  if (names.length === 1) {
    const h = ok[0];
    if (!current || clear[r.id] || (GENERAL.includes(current.name) && current.name !== h.reserve)) set[r.id] = { name: r.name, reserve: h.reserve, was: current?.name || null, evidence: h.evidence, source: h.url, quote: h.quote, km: h.dist };
    else if (current.name !== h.reserve) review.push({ id: r.id, name: r.name, issue: `tagged ${current.name} but its ${h.evidence} says ${h.reserve}`, address: r.formatted_address });
  }
}
for (const id of Object.keys(set)) delete clear[id];
const out = { _note: 'Made by tools/reserve_match.mjs. "set" gives a lodge its reserve or park; "clear" removes a wrong one. Each entry says what the evidence was. Applied by scripts/build-data.mjs. Hand corrections live in settings/reserve-manual.json.', made: new Date().toISOString().slice(0, 10), set, clear, review };
fs.writeFileSync(ROOT + 'data/reserve-corrections.json', JSON.stringify(out, null, 1));
const tally = {}; for (const v of Object.values(set)) tally[v.reserve] = (tally[v.reserve] || 0) + 1;
console.log('websites naming more than one reserve (left alone)', skippedSite);
console.log('listings looked at', rows.size, '| reserve added or corrected', Object.keys(set).length, '| wrong tag removed', Object.keys(clear).length, '| needs a human look', review.length);
console.log(Object.entries(tally).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} +${v}`).join('; '));
