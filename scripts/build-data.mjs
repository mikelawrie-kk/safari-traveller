// Turns the database export + settings into the single data file the site is built from.
import fs from 'node:fs';
const read = (p) => JSON.parse(fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8'));
const db = read('data/db-export.json');
const settings = read('settings/site.json');
const featured = read('settings/featured.json');
const media = read('data/media.json');
const frec = read('data/featured-records.json').rows || [];
const fimg = read('data/featured-images.json').rows || [];
const fog = read('data/featured-og.json');
const indexing = read('settings/indexing.json');
const takenOff = read('settings/taken-off.json').ids; // listings Mike has taken off the site
const inCountry = read('settings/country-manual.json').ids; // listings filed in the wrong country on the live site
const corr = read('data/reserve-corrections.json'); // made by tools/reserve_match.mjs
const hubs = read('settings/hubs.json'); // gateway towns where a night before or after a safari is conceivable
const hubOf = (country, address) => { for (const [hub, words] of Object.entries(hubs[country] || {})) if (words.some((w) => new RegExp('(^|[^a-z])' + w + '([^a-z]|$)', 'i').test(address || ''))) return hub; return null; };
const STAY = ['hotel', 'guesthouse', 'resort', 'beach_resort'];
const named = read('settings/name-manual.json').ids; // names the site cut short
const tman = read('settings/type-manual.json'); // type corrections read from each listing's own website

const slugify = (s) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const countryById = Object.fromEntries(db.countries.map((c) => [c.id, c.name]));
const reserveById = Object.fromEntries(db.reserves.map((r) => [r.id, r.name]));
const TYPE = { lodge: 'Safari lodge', tented_camp: 'Tented camp', hotel: 'Hotel', guesthouse: 'Guesthouse', resort: 'Resort', camp: 'Safari camp', country_lodge: 'Lodge', beach_resort: 'Beach resort', villa: 'Villa', tour_operator: 'Safari guide', guide: 'Safari guide', '': 'Safari stay' };
const cleanName = (n) => {
  let s = String(n || '').split(/\s[|:]\s|\s[-–—]\s(?=best|luxury|tanzania|uganda|rwanda|kenya)/i)[0].split(/[|:]/)[0].trim();
  if (s === s.toUpperCase() && s.length > 6) s = s.toLowerCase().replace(/\b[a-z]/g, (m) => m.toUpperCase());
  return s.replace(/\s+/g, ' ').replace(/[,.\s]+$/, '');
};
const okUrl = (u) => typeof u === 'string' && /^https:\/\//.test(u) && !/\.(svg|gif)(\?|$)/i.test(u) && !/logo|icon|favicon|sprite|placeholder|blur_/i.test(u);
const website = (u) => { try { const x = new URL(u); x.search = ''; x.hash = ''; return x.toString(); } catch { return null; } };

const imgs = {};
for (const r of fimg) if (okUrl(r.url)) (imgs[r.property_id] ||= []).push(r.url);
for (const [id, list] of Object.entries(db.images || {})) for (const u of list) if (okUrl(u)) (imgs[id] ||= []).push(u);

const seen = new Set();
const norm = (r, extra = {}) => {
  const country = inCountry[r.id]?.country || countryById[r.country_id];
  const isGuide = ['tour_operator', 'guide'].includes(r.property_type) || tman[r.id]?.type === 'tour_operator';
  const ptype = tman[r.id]?.type || r.property_type;
  const name = named[r.id]?.name || cleanName(r.name);
  let slug = slugify(name) || `listing-${r.id}`;
  if (seen.has(slug)) slug = `${slug}-${slugify(country || 'africa')}`;
  if (seen.has(slug)) slug = `${slug}-${r.id}`;
  seen.add(slug);
  let reserve = r.reserve_name || reserveById[r.reserve_park_id] || null;
  if (corr.clear[r.id]) reserve = null;
  if (corr.set[r.id]) reserve = corr.set[r.id].reserve;
  const og = fog[r.id]?.image;
  // Photos already held for the property come first; its website share image is the last resort (it is sometimes just a logo)
  const list = [...new Set([...(imgs[r.id] || []), ...(okUrl(r.og_image) ? [r.og_image] : []), ...(okUrl(og) ? [og] : [])])].slice(0, 4);
  const rating = r.google_rating ? Number(r.google_rating) : null;
  const reviews = r.google_review_count ? Number(r.google_review_count) : null;
  const hub = hubOf(country, r.formatted_address);
  // A hotel, guesthouse or resort in a gateway town (and not in a reserve) is a stopover stay.
  // The same type inside a reserve is not a town hotel, so it gets the neutral label.
  const stopover = !isGuide && !reserve && !!hub && STAY.includes(ptype);
  const typeLabel = STAY.includes(ptype) && reserve ? 'Safari stay' : TYPE[ptype] ?? 'Safari stay';
  const where = reserve ? `${reserve}, ${country}` : hub && !isGuide ? `${hub}, ${country}` : country;
  const summary = `${typeLabel} in ${where}.` + (rating && reviews ? ` Rated ${rating.toFixed(1)} out of 5 from ${reviews.toLocaleString('en')} Google reviews.` : rating ? ` Rated ${rating.toFixed(1)} out of 5 on Google.` : '');
  return {
    id: r.id, slug, name, kind: isGuide ? 'guide' : 'lodge', typeLabel, country, countrySlug: slugify(country || ''),
    reserve, hub: isGuide ? null : hub, stopover, address: r.formatted_address || null, lat: r.latitude ? Number(r.latitude) : null, lng: r.longitude ? Number(r.longitude) : null,
    website: website(r.website), phone: r.international_phone || r.phone || null, mapsUrl: r.google_maps_url || null,
    rating, reviews, grade: r.external_grade || null, summary, images: list, ...extra,
  };
};

const byId = new Map();
for (const r of frec) byId.set(r.id, norm(r, { featured: true }));
for (const r of db.published) if (!byId.has(r.id) && countryById[r.country_id]) byId.set(r.id, norm(r));
const all = [...byId.values()].filter((p) => settings.countries.includes(p.country) && !takenOff[p.id]);

const pick = (ids = []) => ids.map((id) => byId.get(id)).filter(Boolean);
const countries = settings.countries.map((name) => {
  const slug = slugify(name);
  const extra = (featured.extraGuides || []).filter((g) => g.country === name).map((g) => ({ ...g, kind: 'guide', typeLabel: 'Private safari guide', countrySlug: slug, images: [], external: true, featured: true }));
  const guides = [...extra.filter((g) => g.first), ...pick(featured.guides[name]), ...extra.filter((g) => !g.first)].slice(0, settings.featuredPerCountry);
  const lodges = pick(featured.lodges[name]).slice(0, settings.featuredPerCountry);
  const listings = all.filter((p) => p.country === name);
  return { name, slug, lodges: lodges.map((p) => p.slug), guides: guides.map((g) => g.slug), extraGuides: extra,
    lodgeCount: listings.filter((p) => p.kind === 'lodge').length, guideCount: listings.filter((p) => p.kind === 'guide').length + extra.length };
});

// Only the chosen featured listings, plus any slug in settings/indexing.json, may be indexed by search engines
const chosen = new Set([...countries.flatMap((c) => [...c.lodges, ...c.guides]), ...(indexing.alsoIndex || [])]);
for (const p of all) p.indexable = chosen.has(p.slug);
console.log(`stopover stays in gateway towns ${all.filter((p) => p.stopover).length}; listings with a gateway town ${all.filter((p) => p.hub).length}`);
console.log(`indexable listings ${all.filter((p) => p.indexable).length} of ${all.length}`);

const out = { settings, media, countries, listings: all, builtAt: new Date().toISOString().slice(0, 10) };
fs.mkdirSync(new URL('../src/data/', import.meta.url), { recursive: true });
fs.writeFileSync(new URL('../src/data/site.json', import.meta.url), JSON.stringify(out));
// Slim search index served to the browser
const idx = all.map((p) => ({ s: p.slug, n: p.name, k: p.kind, t: p.typeLabel, c: p.country, r: p.reserve, h: p.hub, g: p.rating, v: p.reviews, i: p.images[0] || null, f: p.featured ? 1 : 0, a: p.lat, o: p.lng }));
fs.writeFileSync(new URL('../public/search-index.json', import.meta.url), JSON.stringify(idx));
console.log(`listings ${all.length}; ` + countries.map((c) => `${c.name} ${c.lodges.length}L/${c.guides.length}G`).join(', '));
const short = countries.filter((c) => c.lodges.length < settings.featuredPerCountry || c.guides.length < settings.featuredPerCountry);
if (short.length) console.log('Short of 5:', short.map((c) => `${c.name} (${c.lodges.length} lodges, ${c.guides.length} guides)`).join('; '));
