// Safari Traveller as schema.org markup. Every line repeats something shown on the site.
import { settings } from './index.js';
import { person } from './author.js';
const base = settings.siteUrl;
export const orgId = `${base}/#organization`;
export const organization = { '@type': 'Organization', '@id': orgId, name: settings.siteName, url: `${base}/`, logo: { '@type': 'ImageObject', url: `${base}/icon-512.png`, width: 512, height: 512 }, description: 'A directory of safari lodges, camps and guides in Africa, with planning guides, run from Hoedspruit on the edge of the Greater Kruger.', email: settings.email, telephone: settings.phoneDisplay, address: { '@type': 'PostalAddress', addressLocality: 'Hoedspruit', addressRegion: 'Limpopo', addressCountry: 'ZA' }, contactPoint: { '@type': 'ContactPoint', contactType: 'customer service', telephone: settings.phoneDisplay, email: settings.email, availableLanguage: 'English' }, ...(Object.values(settings.social).some(Boolean) ? { sameAs: Object.values(settings.social).filter(Boolean) } : {}) };
export const publisher = { '@type': 'Organization', '@id': orgId, name: settings.siteName, url: `${base}/`, logo: organization.logo };
export const author = { ...person, '@id': `${base}/about/#mike-lawrie`, worksFor: { '@id': orgId } };
export const crumbs = (list) => ({ '@type': 'BreadcrumbList', itemListElement: list.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: `${base}${path}` })) });
