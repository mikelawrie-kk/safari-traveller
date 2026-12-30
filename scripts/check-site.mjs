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
// Search and AI rules, added 30 December 2026: what every page open to search must carry
const seen = {}; let open = 0; const guideText = (c, s) => fs.readFileSync(new URL(`../src/guides/spokes/${c}/${s}.json`, import.meta.url), 'utf8');
for (const p of pages) { const html = fs.readFileSync(p, 'utf8'); const rel = p.replace(dist, '/').replaceAll('\\', '/'); const say = (t) => { console.log('FAIL', t + ':', rel); fail++; };
  for (const m of html.matchAll(/srcset="([^"]+)"/g)) for (const u of m[1].split(',').map((x) => x.trim().split(' ')[0])) if (!exists(u)) say('missing photo ' + u);
  if (/content="noindex/.test(html) || rel.endsWith('404.html')) continue; open++;
  const title = html.match(/<title>([^<]*)/)[1]; const desc = html.match(/name="description" content="([^"]*)/)[1].replace(/&#?\w+;/g, '-');
  if (!html.includes('max-image-preview:large')) say('no permission for large photos in results'); if (desc.length > 172) say(`description ${desc.length} characters`);
  if ((html.match(/<h1/g) || []).length !== 1) say('needs exactly one h1'); if (seen[title]) say('same title as ' + seen[title]); seen[title] = rel;
  const og = html.match(/og:image" content="https:\/\/safari-traveller\.com(\/[^"]*)/)?.[1]; if (og && !exists(og)) say('share picture missing ' + og);
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) try { JSON.parse(m[1]); } catch { say('structured data does not parse'); }
  if (/^\/countries\/./.test(rel.replace('/index.html', '/').slice(0, -1)) && !html.includes('/share/')) say('guide without a share picture'); }
const pg = JSON.parse(fs.readFileSync(new URL('../settings/park-guides.json', import.meta.url))); for (const [c, parks] of Object.entries(pg)) if (c !== 'note') for (const [r, gs] of Object.entries(parks)) for (const g of gs) { const word = r.split(' ')[0].replace('Hluhluwe-iMfolozi', 'Hluhluwe'); if (!guideText(c, g).includes(word)) { console.log(`FAIL park-guides: ${g} never mentions ${r}`); fail++; } }
if (!fs.existsSync(path.join(dist, '_headers')) || !fs.readFileSync(path.join(dist, '_headers'), 'utf8').includes('pages.dev/*')) { console.log('FAIL the staging address is not kept out of search engines'); fail++; }
console.log(`search rules: ${open} pages open to search checked`);
console.log(`photos: ${shots} uses on country pages checked for the right country and a credit`);
console.log(`indexing: ${idx} listing pages open to search engines, ${hid} hidden`);
console.log(`${pages.length} pages checked, ${fail} problem(s)`); process.exit(fail ? 1 : 0);
