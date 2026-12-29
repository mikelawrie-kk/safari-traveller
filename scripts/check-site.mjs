// Post-build checks: every internal link resolves, featured counts are right, key pages exist.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const site = JSON.parse(fs.readFileSync(new URL('../src/data/site.json', import.meta.url)));
const pages = []; (function walk(d) { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); f.isDirectory() ? walk(p) : p.endsWith('.html') && pages.push(p); } })(dist);
let fail = 0; const bad = new Set();
const exists = (href) => { const clean = href.split(/[?#]/)[0]; if (!clean.startsWith('/') || clean.includes("'")) return true; const p = path.join(dist, clean); return fs.existsSync(p) && (fs.statSync(p).isFile() || fs.existsSync(path.join(p, 'index.html'))); };
for (const p of pages) { const html = fs.readFileSync(p, 'utf8'); for (const m of html.matchAll(/(?:href|src|poster)="(\/[^"]*)"/g)) if (!exists(m[1])) bad.add(`${m[1]}  (in ${p.replace(dist, '/')})`); if (!/<title>[^<]{10,}<\/title>/.test(html) || !/name="description" content="[^"]{30,}/.test(html)) { console.log('Missing title/description:', p.replace(dist, '/')); fail++; } }
// Link rule: a link written as [words](/path/) in a guide must come out as a real link, on the page and in the data for search engines
for (const p of pages) { const n = (fs.readFileSync(p, 'utf8').match(/\[[^\]<>{}"]{2,80}\]\((?:\/|https?:)[^)\s]*\)/g) || []); if (n.length) { console.log(`FAIL ${n.length} link(s) shown as raw text, first ${n[0]}: ${p.replace(dist, '/')}`); fail++; } }
if (bad.size) { console.log('Broken internal links:\n ' + [...bad].slice(0, 20).join('\n ')); fail += bad.size; }
for (const c of site.countries) { if (c.lodges.length !== site.settings.featuredPerCountry) { console.log(`FAIL ${c.name}: ${c.lodges.length} featured lodges`); fail++; } if (c.guides.length < site.settings.featuredPerCountry) console.log(`note  ${c.name}: ${c.guides.length} of ${site.settings.featuredPerCountry} featured guides chosen`); }
for (const need of ['index.html', 'search/index.html', 'map/index.html', 'enquire/index.html', 'guides/index.html', '404.html', 'sitemap-index.xml', 'robots.txt', 'favicon.ico', 'search-index.json']) if (!fs.existsSync(path.join(dist, need))) { console.log('Missing', need); fail++; }
// Indexing rule: a listing page has noindex exactly when it is not indexable, and the sitemap holds no noindex page
const sm = fs.readdirSync(dist).filter((f) => /^sitemap-\d+\.xml$/.test(f)).map((f) => fs.readFileSync(path.join(dist, f), 'utf8')).join('');
let idx = 0, hid = 0;
for (const p of site.listings) { const rel = `${p.kind === 'guide' ? 'guides' : 'lodges'}/${p.slug}/`; const f = path.join(dist, rel, 'index.html'); if (!fs.existsSync(f)) continue; const has = /name="robots" content="noindex/.test(fs.readFileSync(f, 'utf8')); const inMap = sm.includes(`/${rel}<`); if (p.indexable) { idx++; if (has || !inMap) { console.log('FAIL should be indexable:', rel); fail++; } } else { hid++; if (!has || inMap) { console.log('FAIL should be hidden:', rel); fail++; } } }
// Photo rule: a country page or guide shows photos taken in that country, every outside photo is credited on the page, and no photo is a stand-in
const photos = Object.fromEntries(JSON.parse(fs.readFileSync(new URL('../src/data/photos.json', import.meta.url))).map((m) => [m.slug, m])); const ownPhotos = new Set(site.media.map((m) => m.slug)); let shots = 0;
for (const c of site.countries) { const root = path.join(dist, 'countries', c.slug); const files = [path.join(root, 'index.html'), ...fs.readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => path.join(root, d.name, 'index.html'))];
  for (const f of files) { const html = fs.readFileSync(f, 'utf8'); const rel = f.replace(dist, '/');
    for (const slug of new Set([...html.matchAll(/\/media\/([a-z0-9-]+)-(?:1920|900)\.webp/g)].map((m) => m[1]))) { shots++; const m = photos[slug];
      if (m ? !m.countries.includes(c.slug) : !(ownPhotos.has(slug) && c.slug === 'south-africa')) { console.log(`FAIL photo "${slug}" was not taken in ${c.name}: ${rel}`); fail++; }
      if (m && html.includes(`/media/${slug}-1920.webp" alt`) && !html.includes(m.page.replaceAll('&', '&#38;')) && !html.includes(m.page) && !html.includes(m.page.replaceAll("'", '&#39;'))) { console.log(`FAIL photo "${slug}" has no credit: ${rel}`); fail++; } } } }
console.log(`photos: ${shots} uses on country pages checked for the right country and a credit`);
console.log(`indexing: ${idx} listing pages open to search engines, ${hid} hidden`);
console.log(`${pages.length} pages checked, ${fail} problem(s)`); process.exit(fail ? 1 : 0);
