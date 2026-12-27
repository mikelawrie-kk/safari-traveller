// Builds every Safari Traveller logo file, favicon and share image from ONE approved source file:
// brand-kit/source/logo-horizontal-colour.svg.txt (the horizontal logo Mike approved on 1 Dec 2026, copied
// byte for byte from the brand canvas). Nothing here redraws the elephant or the lettering; it only recolours
// the approved outlines using the colours named in the brand guide. Run: node scripts/build-brand.mjs
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const KIT = path.join(ROOT, 'brand-kit');
const PUB = path.join(ROOT, 'public');
const C = { lead: '#2B2420', ivory: '#F7F2E8', sand: '#E6DAC6', brass: '#C8A662', bronze: '#7A5D29', mopane: '#5C654B', soil: '#8E4A30', stone: '#6A6156', elephantOnLight: '#A07E3A' };
const FONTS = { label: 'Cinzel (the name and short capital labels, never sentences)', display: 'Newsreader (headings)', body: 'Jost (paragraphs, forms, buttons)' };

const src = fs.readFileSync(path.join(KIT, 'source', 'logo-horizontal-colour.svg.txt'), 'utf8').replace(/\r\n/g, '\n').trimEnd();
const APPROVED = '5c0302125d70ded2b23a1f4d66c9ffcd7456e5e9038cfadf70c317775adbe377';
if (crypto.createHash('sha256').update(src).digest('hex') !== APPROVED) throw new Error('The source logo file has been changed. Restore the approved file before building.');

const m = src.match(/^<svg[^>]*>(<g transform="translate\(0 2\.6\) scale\(0\.2591\)" fill="#A07E3A">)(.*?)<\/g>(<rect[^>]*><\/rect>)(<g transform="translate\(188 48\.8\)" fill="#2B2420">.*?<\/g>)(<g transform="translate\(190 77\.5\)" fill="#2B2420">.*?<\/g>)<\/svg>$/s);
if (!m) throw new Error('Could not read the parts of the source logo.');
const [, , elephant, rule, name, line] = m;

const horizontal = (ele, div, text) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 670.3 92" width="670.3" height="92"><g transform="translate(0 2.6) scale(0.2591)" fill="${ele}">${elephant}</g>${rule.replace('#7A5D29', div)}${name.replace('fill="#2B2420"', `fill="${text}"`)}${line.replace('fill="#2B2420"', `fill="${text}"`)}</svg>`;
const mark = (fill) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 548 335.2" width="548" height="335.2"><g fill="${fill}">${elephant}</g></svg>`;

const files = {
  'logo-horizontal-colour.svg': src,
  'logo-horizontal-reversed.svg': horizontal(C.brass, C.brass, C.ivory),
  'logo-horizontal-black.svg': horizontal('#000000', '#000000', '#000000'),
  'logo-horizontal-white.svg': horizontal('#FFFFFF', '#FFFFFF', '#FFFFFF'),
  'mark-colour.svg': mark(C.elephantOnLight),
  'mark-reversed.svg': mark(C.brass),
  'mark-black.svg': mark('#000000'),
  'mark-white.svg': mark('#FFFFFF'),
};
if (files['logo-horizontal-colour.svg'] !== horizontal(C.elephantOnLight, C.bronze, C.lead)) throw new Error('Rebuilt colour logo does not match the approved file.');

// Clear the old brand's files, then write the new ones
for (const d of ['logos', 'favicons', 'social']) fs.rmSync(path.join(KIT, d), { recursive: true, force: true });
fs.rmSync(path.join(PUB, 'brand'), { recursive: true, force: true });
for (const d of [path.join(KIT, 'logos', 'svg'), path.join(KIT, 'logos', 'png'), path.join(KIT, 'favicons'), path.join(KIT, 'social'), path.join(PUB, 'brand')]) fs.mkdirSync(d, { recursive: true });

const png = (svg, width) => sharp(Buffer.from(svg), { density: 600 }).resize({ width }).png().toBuffer();
for (const [fn, svg] of Object.entries(files)) {
  fs.writeFileSync(path.join(KIT, 'logos', 'svg', fn), svg);
  for (const px of [512, 2048]) fs.writeFileSync(path.join(KIT, 'logos', 'png', fn.replace('.svg', `-${px}.png`)), await png(svg, px));
}
for (const fn of ['logo-horizontal-colour.svg', 'logo-horizontal-reversed.svg', 'mark-colour.svg', 'mark-reversed.svg']) fs.writeFileSync(path.join(PUB, 'brand', fn), files[fn]);

// Icon: the elephant alone, brass on leadwood (brand guide rule for profile pictures and icons)
const tile = (size, radius, eleWidth) => { const s = eleWidth / 548, h = 335.2 * s; return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${radius}" fill="${C.lead}"/><g transform="translate(${((size - eleWidth) / 2).toFixed(2)} ${((size - h) / 2).toFixed(2)}) scale(${s.toFixed(5)})" fill="${C.brass}">${elephant}</g></svg>`; };
const fav = tile(64, 12, 50);
const pngs = {};
for (const [px, fn] of [[16, 'favicon-16.png'], [32, 'favicon-32.png'], [48, 'favicon-48.png'], [180, 'apple-touch-icon.png'], [192, 'icon-192.png'], [512, 'icon-512.png']]) {
  pngs[px] = await png(px >= 180 ? tile(64, 0, 46) : fav, px);
  for (const base of [PUB, path.join(KIT, 'favicons')]) fs.writeFileSync(path.join(base, fn), pngs[px]);
}
// .ico holding the 16, 32 and 48 px PNGs
const sizes = [16, 32, 48], head = Buffer.alloc(6 + 16 * sizes.length); head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(sizes.length, 4);
let off = head.length; sizes.forEach((s, i) => { const b = pngs[s], p = 6 + 16 * i; head.writeUInt8(s, p); head.writeUInt8(s, p + 1); head.writeUInt8(0, p + 2); head.writeUInt8(0, p + 3); head.writeUInt16LE(1, p + 4); head.writeUInt16LE(32, p + 6); head.writeUInt32LE(b.length, p + 8); head.writeUInt32LE(off, p + 12); off += b.length; });
const ico = Buffer.concat([head, ...sizes.map((s) => pngs[s])]);
for (const base of [PUB, path.join(KIT, 'favicons')]) { fs.writeFileSync(path.join(base, 'favicon.ico'), ico); fs.writeFileSync(path.join(base, 'favicon.svg'), fav); }
fs.writeFileSync(path.join(PUB, 'site.webmanifest'), JSON.stringify({ name: 'Safari Traveller', short_name: 'Safari Traveller', icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/icon-512.png', sizes: '512x512', type: 'image/png' }], theme_color: C.lead, background_color: C.ivory, display: 'standalone', start_url: '/' }, null, 1));

// Share image (1200 x 630) and profile picture (1080): approved logo on leadwood
const inner = files['logo-horizontal-reversed.svg'].replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
const og = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" width="1200" height="630"><rect width="1200" height="630" fill="${C.lead}"/><rect x="28" y="28" width="1144" height="574" fill="none" stroke="${C.brass}" stroke-width="1.5"/><g transform="translate(150 253.2) scale(1.3427)">${inner}</g></svg>`;
const ogPng = await sharp(Buffer.from(og), { density: 144 }).resize({ width: 1200 }).png().toBuffer();
fs.writeFileSync(path.join(PUB, 'og-default.png'), ogPng); fs.writeFileSync(path.join(KIT, 'social', 'share-image-1200x630.png'), ogPng);
fs.writeFileSync(path.join(KIT, 'social', 'profile-picture-1080.png'), await png(tile(1080, 0, 700), 1080));

// Tokens and the kit's read-me
fs.writeFileSync(path.join(KIT, 'tokens.css'), ':root{\n' + Object.entries(C).filter(([k]) => k !== 'elephantOnLight').map(([k, v]) => `  --st-${k}: ${v};\n`).join('') + "  --st-font-label: 'Cinzel', Georgia, serif;\n  --st-font-display: 'Newsreader', Georgia, serif;\n  --st-font-body: 'Jost', 'Century Gothic', sans-serif;\n}\n");
fs.writeFileSync(path.join(KIT, 'tokens.json'), JSON.stringify({ colours: C, fonts: FONTS }, null, 1));
fs.writeFileSync(path.join(KIT, 'README.md'), `# Safari Traveller brand kit

The brand Mike approved on 1 Dec 2026: a gold elephant on its own strip of ground, beside (or above) the name in wide capitals.
The full guide, including the stacked logo, the social kit and the rules, is on the brand canvas: https://claude.ai/artifact/LkV2hGEeQpnvVZ487PCqsj

| Colour | Hex | Use |
| --- | --- | --- |
| Leadwood | ${C.lead} | Reading text, dark backgrounds, main buttons |
| Ivory | ${C.ivory} | Page background |
| Sand | ${C.sand} | Tinted panels, borders |
| Brass | ${C.brass} | The elephant on dark, accents |
| Bronze | ${C.bronze} | Links and small capital labels on light backgrounds |
| Mopane | ${C.mopane} | Used sparingly |
| Red soil | ${C.soil} | Used sparingly |
| Stone | ${C.stone} | Quiet text |

On light backgrounds the elephant is ${C.elephantOnLight}, because brass is too faint on ivory.

**Fonts (all free on Google Fonts):** Cinzel for the name and short labels in capitals, never sentences. Newsreader for headings. Jost for paragraphs, forms and buttons.

**What is in this folder**
- \`source/logo-horizontal-colour.svg.txt\`: the one approved file everything else is made from. Do not edit it; the build checks it has not changed.
- \`logos/svg\` and \`logos/png\`: horizontal logo and elephant alone, each in colour, reversed (for dark backgrounds), black and white.
- \`favicons\`, \`social\` (share image, profile picture), \`tokens.css\`, \`tokens.json\`.
- The stacked logo (the main logo for print and large uses) is on the brand canvas and has not been exported here yet.

**How the files were made:** the colour horizontal logo is the approved file itself. The reversed, black and white versions and the elephant alone are the same outlines recoloured with the colours above. Rebuild with \`node scripts/build-brand.mjs\`.

**Rules:** never stretch, tilt, recolour or add effects. Keep clear space equal to the height of the S in SAFARI. Smallest sizes: horizontal 170 px wide, elephant 16 px high. Never put text on a photo without darkening the photo first. No thin or script typefaces. No stock wildlife pictures or computer-made animals.
`);
console.log(Object.keys(files).length, 'svg logos;', fs.readdirSync(path.join(KIT, 'logos', 'png')).length, 'png; favicons, share image and tokens written');
