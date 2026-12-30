// Joins listings to guides: which guides a lodge page should point at, and which lodges a guide should show.
import { listings, countries } from './index.js';
import parkGuides from '../../settings/park-guides.json';
import notStay from '../../settings/not-a-place-to-stay.json';
const files = import.meta.glob('../guides/spokes/*/*.json', { eager: true });
export const spokes = Object.entries(files).map(([path, m]) => ({ ...m.default, country: path.split('/').at(-2), slug: path.split('/').at(-1).replace('.json', '') })).sort((a, b) => (a.order || 99) - (b.order || 99));
export const pillars = Object.fromEntries(Object.entries(import.meta.glob('../guides/countries/*.json', { eager: true })).map(([p, m]) => [p.split('/').at(-1).replace('.json', ''), m.default]));
const filler = /^(national|private|game|nature|reserve|park|conservancy|conservation|area|delta|lake|pans|river|safari|south|north|east|west)$/;
const words = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/maasai/g, 'masai').split(/[^a-z]+/).filter((w) => w.length > 3 && !filler.test(w));
const belongs = (country, reserve, slug) => (parkGuides[country]?.[reserve] || []).includes(slug) || (country !== 'south-africa' && words(reserve).some((w) => slug.includes(w)));
export const spokeHref = (s) => `/countries/${s.country}/${s.slug}/`;
export const parkGuidesFor = (country, reserve) => (reserve ? spokes.filter((s) => s.country === country && belongs(country, reserve, s.slug)).sort((a, b) => { const o = parkGuides[country]?.[reserve] || []; return o.indexOf(a.slug) - o.indexOf(b.slug); }) : []);
// For a listing page: the guides to its park, then when to go and what it costs
export const guidesFor = (p) => { const general = ['best-time-to-visit', 'safari-cost'].map((x) => spokes.find((s) => s.country === p.countrySlug && s.slug === x)).filter(Boolean); return [...parkGuidesFor(p.countrySlug, p.reserve), ...general]; };
// For a guide page: places to stay in the park the guide is about
export const staysFor = (s, max = 4) => listings.filter((p) => p.kind === 'lodge' && p.countrySlug === s.country && p.reserve && p.name !== p.reserve && !notStay.ids[p.id] && belongs(s.country, p.reserve, s.slug)).sort((a, z) => (z.indexable ? 1 : 0) - (a.indexable ? 1 : 0) || (z.reviews || 0) - (a.reviews || 0)).slice(0, max);
export const fact = (country, re) => pillars[country]?.facts.find((f) => re.test(f.label))?.value;
export { countries };
