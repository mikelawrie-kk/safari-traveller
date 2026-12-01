// Post-build checks: every internal link resolves, featured counts are right, key pages exist.
import fs from 'node:fs'; import path from 'node:path';
const dist = new URL('../dist/', import.meta.url).pathname;
const site = JSON.parse(fs.readFileSync(new URL('../src/data/site.json', import.meta.url)));
const pages = []; (function walk(d) { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); f.isDirectory() ? walk(p) : p.endsWith('.html') && pages.push(p); } })(dist);
let fail = 0; const bad = new Set();
const exists = (href) => { const clean = href.split(/[?#]/)[0]; if (!clean.startsWith('/') || clean.includes("'")) return true; const p = path.join(dist, clean); return fs.existsSync(p) && (fs.statSync(p).isFile() || fs.existsSync(path.join(p, 'index.html'))); };
for (const p of pages) { const html = fs.readFileSync(p, 'utf8'); for (const m of html.matchAll(/(?:href|src|poster)="(\/[^"]*)"/g)) if (!exists(m[1])) bad.add(`${m[1]}  (in ${p.replace(dist, '/')})`); if (!/<title>[^<]{10,}<\/title>/.test(html) || !/name="description" content="[^"]{30,}/.test(html)) { console.log('Missing title/description:', p.replace(dist, '/')); fail++; } }
if (bad.size) { console.log('Broken internal links:\n ' + [...bad].slice(0, 20).join('\n ')); fail += bad.size; }
for (const c of site.countries) { if (c.lodges.length !== site.settings.featuredPerCountry) { console.log(`FAIL ${c.name}: ${c.lodges.length} featured lodges`); fail++; } if (c.guides.length < site.settings.featuredPerCountry) console.log(`note  ${c.name}: ${c.guides.length} of ${site.settings.featuredPerCountry} featured guides chosen`); }
for (const need of ['index.html', 'search/index.html', 'map/index.html', 'enquire/index.html', 'guides/index.html', '404.html', 'sitemap-index.xml', 'robots.txt', 'favicon.ico', 'search-index.json']) if (!fs.existsSync(path.join(dist, need))) { console.log('Missing', need); fail++; }
console.log(`${pages.length} pages checked, ${fail} problem(s)`); process.exit(fail ? 1 : 0);
