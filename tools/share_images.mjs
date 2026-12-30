// Makes the 1200 by 630 JPG that WhatsApp, Facebook, X and LinkedIn show when a page is shared.
// One for each photo used at the top of a guide or country page, cropped around the subject (the photo's own "focus").
// Run it after adding a guide:  node tools/share_images.mjs
import fs from 'node:fs'; import sharp from 'sharp';
const root = new URL('../', import.meta.url); const at = (p) => new URL(p, root);
const site = JSON.parse(fs.readFileSync(at('src/data/site.json'))); const photos = JSON.parse(fs.readFileSync(at('src/data/photos.json')));
const focus = Object.fromEntries([...site.media, ...photos].map((m) => [m.slug, m.focus ?? 50])); const need = new Set(['lion-male']);
for (const c of fs.readdirSync(at('src/guides/spokes/'))) for (const f of fs.readdirSync(at(`src/guides/spokes/${c}/`))) need.add(JSON.parse(fs.readFileSync(at(`src/guides/spokes/${c}/${f}`))).hero);
for (const m of fs.readFileSync(at('src/data/index.js'), 'utf8').match(/countryImage = \{([^}]*)\}/)[1].matchAll(/: '([^']+)'/g)) need.add(m[1]);
fs.mkdirSync(at('public/share/'), { recursive: true }); let made = 0;
for (const s of need) { const out = at(`public/share/${s}.jpg`); if (fs.existsSync(out)) continue;
  const src = fs.readFileSync(at(`public/media/${s}-1920.webp`)); const { width, height } = await sharp(src).metadata(); const h = Math.min(height, Math.round(width * 630 / 1200)); const top = Math.round((height - h) * (focus[s] ?? 50) / 100);
  await sharp(src).extract({ left: 0, top, width, height: h }).resize(1200, 630, { fit: 'cover' }).jpeg({ quality: 76, mozjpeg: true }).toFile(out.pathname.replace(/^\/([A-Z]:)/i, '$1')); made++; }
console.log(`${need.size} photos need a share picture, ${made} made now`);
