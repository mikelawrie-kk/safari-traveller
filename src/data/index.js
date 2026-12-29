import raw from './site.json';
import credited from './photos.json';
export const site = raw;
export const settings = raw.settings;
export const listings = raw.listings;
export const bySlug = Object.fromEntries(raw.listings.map((p) => [p.slug, p]));
export const countries = raw.countries;
// Two kinds of photo: our own (site.json, all taken in the Greater Kruger) and openly licensed photos of other places (photos.json, always credited)
export const photos = credited;
export const media = Object.fromEntries([...raw.media, ...credited].map((m) => [m.slug, m]));
// Photo shown when a listing has none of its own: first one from the same reserve or park, then one from the same country,
// and our Greater Kruger photos only for South Africa. Always labelled on the page as not being the property.
const pool = ['elephant-bull', 'leopard-portrait', 'lionesses', 'zebra-golden', 'giraffe-road', 'buffalo', 'cheetah-lookout', 'kudu-bull', 'hippo-yawn', 'lion-male', 'lilac-breasted-roller', 'bushveld-sunset'];
const word = (s) => String(s || '').toLowerCase().replace(/maasai/g, 'masai').replace(/\b(national|game|private|nature|reserve|park|conservancy|the|of|area)\b/g, '').trim().split(/[^a-z]+/).filter((w) => w.length > 3);
const areaPool = (p) => { const here = credited.filter((m) => m.area && m.countries[0] === p.countrySlug); const w = word(p.reserve || p.hub); const near = here.filter((m) => w.some((x) => word(m.place).includes(x))); return near.length ? near : here; };
export const libraryFor = (p) => {
  const n = p.id || p.name.length;
  const area = p.countrySlug === 'south-africa' ? [] : areaPool(p);
  if (area.length) { const m = area[n % area.length]; return { slug: m.slug, src: `/media/${m.slug}-900.webp`, alt: m.alt, note: `Area photo: ${m.place}, not this property` }; }
  const s = pool[n % pool.length]; return { slug: s, src: `/media/${s}-900.webp`, alt: media[s]?.alt || 'Wildlife photographed in the Greater Kruger', note: 'Safari Traveller library photo, not this property' };
};
export const hrefFor = (p) => p.external ? p.website : `/${p.kind === 'guide' ? 'guides' : 'lodges'}/${p.slug}/`;
export const countryImage = { 'south-africa': 'leopard-portrait', botswana: 'okavango-mokoro-air', kenya: 'mara-lioness-vehicle', tanzania: 'mara-river-giraffes', namibia: 'sossusvlei-dunes', zambia: 'luangwa', zimbabwe: 'mana-pools', uganda: 'bwindi-gorilla', rwanda: 'volcanoes-gorilla' };
// Search engines read the photographer and licence of a photo from this (schema.org ImageObject)
export const imageObject = (slug) => { const m = media[slug]; const url = `${raw.settings.siteUrl}/media/${slug}-1920.webp`; return { '@type': 'ImageObject', url, contentUrl: url, caption: m?.caption || m?.alt, ...(m?.by ? { creator: { '@type': 'Person', name: m.by }, creditText: `${m.by}, via Wikimedia Commons`, copyrightNotice: `${m.by}, ${m.licence}`, license: m.licenceUrl || m.page, acquireLicensePage: m.page, contentLocation: { '@type': 'Place', name: m.place } } : { creditText: 'Safari Traveller' }) }; };
// Keeps the subject of a photo in view when a wide header or a 16:9 frame crops it
export const focus = (slug) => `object-position:50% ${media[slug]?.focus ?? 50}%`;
