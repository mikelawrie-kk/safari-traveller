import raw from './site.json';
export const site = raw;
export const settings = raw.settings;
export const listings = raw.listings;
export const bySlug = Object.fromEntries(raw.listings.map((p) => [p.slug, p]));
export const countries = raw.countries;
export const media = Object.fromEntries(raw.media.map((m) => [m.slug, m]));
// Library photos used when a listing has no photo of its own (always labelled as such on the page)
const pool = ['elephant-bull', 'leopard-portrait', 'lionesses', 'zebra-golden', 'giraffe-road', 'buffalo', 'cheetah-lookout', 'kudu-bull', 'hippo-yawn', 'lion-male', 'lilac-breasted-roller', 'bushveld-sunset'];
export const libraryFor = (p) => { const s = pool[(p.id || p.name.length) % pool.length]; return { src: `/media/${s}-900.webp`, alt: media[s]?.alt || 'Wildlife photographed in the Greater Kruger' }; };
export const hrefFor = (p) => p.external ? p.website : `/${p.kind === 'guide' ? 'guides' : 'lodges'}/${p.slug}/`;
export const countryImage = { 'south-africa': 'leopard-portrait', botswana: 'hippo-yawn', kenya: 'lionesses', tanzania: 'zebra-golden', namibia: 'kudu-bull', zambia: 'elephant-close', zimbabwe: 'elephant-bull', uganda: 'buffalo', rwanda: 'bushveld-sunset' };
