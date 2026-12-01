"""Builds the Safari Traveller logo pack: outlined SVG logos, PNG exports, favicons, social image, tokens."""
import os, io, json, zipfile
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
import cairosvg
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'public', 'brand'); KIT = os.path.join(ROOT, 'brand-kit')
C = {'bush': '#1E3A2B', 'olive': '#5C6B3C', 'khaki': '#C9B88D', 'canvas': '#F3ECDB', 'bone': '#FBF7EC', 'ochre': '#D4872A', 'soil': '#8A3F22', 'ink': '#1A1D17'}
font = TTFont(os.path.join(ROOT, 'node_modules/@fontsource/zilla-slab/files/zilla-slab-latin-700-normal.woff'))
gs, cmap, upm = font.getGlyphSet(), font.getBestCmap(), font['head'].unitsPerEm
def text_path(text, size, x=0, y=0, tracking=0):
    """Outline text so the logo never depends on an installed font. Returns (path d, width)."""
    s = size / upm; pen = SVGPathPen(gs); cx = x
    for ch in text:
        g = cmap.get(ord(ch))
        if g is None: cx += size * .3; continue
        gs[g].draw(TransformPen(pen, (s, 0, 0, -s, cx, y)))
        cx += gs[g].width * s + tracking
    return pen.getCommands(), cx - x - tracking

def mark(bg, ring, sun, tree, size=100):
    """The mark: an umbrella-thorn acacia against a low sun, inside a compass ring."""
    ticks = ''.join(f'<rect x="49" y="{y}" width="2" height="6" fill="{ring}" transform="rotate({a} 50 50)"/>' for a, y in [(0, 3.5), (90, 3.5), (180, 3.5), (270, 3.5)])
    return f'''<g>
<circle cx="50" cy="50" r="46" fill="{bg}"/>
<circle cx="50" cy="50" r="42.5" fill="none" stroke="{ring}" stroke-width="1.6"/>
{ticks}
<clipPath id="c"><circle cx="50" cy="50" r="38"/></clipPath>
<g clip-path="url(#c)">
<circle cx="61" cy="62" r="17" fill="{sun}"/>
<rect x="0" y="68" width="100" height="40" fill="{bg}"/>
<path d="M12 69.5h76" stroke="{ring}" stroke-width="1.4" stroke-linecap="round"/>
<path fill="{tree}" d="M17 45c2-8 14-13 27-12 7-4 20-4 28 1 7 1 12 5 13 10-5-2-10-2-15-1-4-2-9-2-13 0-5-2-11-2-16 0-5-2-11-1-14 2-3-1-7-1-10 0z"/>
<path fill="{tree}" d="M44.2 69.5c1.600-8 1.800-16 1.100-24l-9-6.500 1.200-1.500 9 5.500 1.500-6h2.200l.8 6.500 10-6 1.200 1.600-10.500 7.400c-.5 8 0 15.500 1.800 23z"/>
</g></g>'''

def svg(w, h, body, bg=None):
    r = f'<rect width="{w}" height="{h}" fill="{bg}"/>' if bg else ''
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" role="img" aria-label="Safari Traveller">{r}{body}</svg>'

SCHEMES = {  # name: (page bg, badge bg, ring, sun, tree, word)
    'colour': (None, C['bush'], C['khaki'], C['ochre'], C['bone'], C['bush']),
    'reversed': (None, C['bone'], C['bush'], C['ochre'], C['bush'], C['bone']),
    'black': (None, '#000000', '#FFFFFF', '#FFFFFF', '#FFFFFF', '#000000'),
    'white': (None, '#FFFFFF', '#000000', '#000000', '#000000', '#FFFFFF'),
}
files = {}
for name, (_, badge, ring, sun, tree, word) in SCHEMES.items():
    if name in ('black', 'white'): sun_fill = 'none'
    m = mark(badge, ring, sun, tree)
    if name in ('black', 'white'): m = m.replace(f'<circle cx="61" cy="62" r="17" fill="{sun}"/>', f'<circle cx="61" cy="62" r="16" fill="none" stroke="{sun}" stroke-width="1.6"/>')
    files[f'mark-{name}.svg'] = svg(100, 100, m)
    d1, w1 = text_path('Safari', 46, 0, 0); d2, w2 = text_path('Traveller', 46, 0, 0)
    gap = 12
    files[f'logo-horizontal-{name}.svg'] = svg(int(118 + w1 + gap + w2 + 8), 100, m + f'<path transform="translate(116 66)" fill="{word}" d="{d1}"/><path transform="translate({116 + w1 + gap} 66)" fill="{C["ochre"] if name in ("colour", "reversed") else word}" d="{d2}"/>')
    ds, ws = text_path('Safari Traveller', 30, 0, 0)
    wtot = max(200, ws + 20)
    files[f'logo-stacked-{name}.svg'] = svg(int(wtot), 150, f'<g transform="translate({(wtot - 100) / 2} 0)">{m}</g><path transform="translate({(wtot - ws) / 2} 138)" fill="{word}" d="{ds}"/>')
    dw, ww = text_path('Safari Traveller', 46, 0, 0)
    files[f'wordmark-{name}.svg'] = svg(int(ww + 8), 60, f'<path transform="translate(4 44)" fill="{word}" d="{dw}"/>')

for d in (OUT, KIT, os.path.join(KIT, 'logos', 'svg'), os.path.join(KIT, 'logos', 'png'), os.path.join(KIT, 'favicons'), os.path.join(KIT, 'social')):
    os.makedirs(d, exist_ok=True)
for fn, content in files.items():
    open(os.path.join(KIT, 'logos', 'svg', fn), 'w').write(content)
    for px in (512, 2048):
        cairosvg.svg2png(bytestring=content.encode(), write_to=os.path.join(KIT, 'logos', 'png', fn.replace('.svg', f'-{px}.png')), output_width=px)
for fn in ('mark-colour.svg', 'mark-reversed.svg', 'logo-horizontal-colour.svg', 'logo-horizontal-reversed.svg', 'logo-stacked-colour.svg'):
    open(os.path.join(OUT, fn), 'w').write(files[fn])
# favicons
fav = files['mark-colour.svg']
open(os.path.join(ROOT, 'public', 'favicon.svg'), 'w').write(fav); open(os.path.join(KIT, 'favicons', 'favicon.svg'), 'w').write(fav)
pngs = {}
for px, fn in ((16, 'favicon-16.png'), (32, 'favicon-32.png'), (48, 'favicon-48.png'), (180, 'apple-touch-icon.png'), (192, 'icon-192.png'), (512, 'icon-512.png')):
    b = cairosvg.svg2png(bytestring=fav.encode(), output_width=px); pngs[px] = b
    for base in (os.path.join(ROOT, 'public'), os.path.join(KIT, 'favicons')): open(os.path.join(base, fn), 'wb').write(b)
ico = Image.open(io.BytesIO(pngs[48])).convert('RGBA')
for base in (os.path.join(ROOT, 'public'), os.path.join(KIT, 'favicons')): ico.save(os.path.join(base, 'favicon.ico'), sizes=[(16, 16), (32, 32), (48, 48)])
json.dump({'name': 'Safari Traveller', 'short_name': 'Safari Traveller', 'icons': [{'src': '/icon-192.png', 'sizes': '192x192', 'type': 'image/png'}, {'src': '/icon-512.png', 'sizes': '512x512', 'type': 'image/png'}], 'theme_color': C['bush'], 'background_color': C['canvas'], 'display': 'standalone', 'start_url': '/'}, open(os.path.join(ROOT, 'public', 'site.webmanifest'), 'w'), indent=1)
# social share image 1200x630 and profile picture 1080
dt, wt = text_path('Find your safari lodge or guide', 54, 0, 0)
lock = files['logo-horizontal-reversed.svg'].split('>', 1)[1].rsplit('</svg>', 1)[0]
og = svg(1200, 630, f'<g transform="translate(90 150) scale(2.1)">{lock}</g><path transform="translate(92 470)" fill="{C["khaki"]}" d="{dt}"/><rect x="92" y="510" width="140" height="6" fill="{C["ochre"]}"/>', C['bush'])
cairosvg.svg2png(bytestring=og.encode(), write_to=os.path.join(ROOT, 'public', 'og-default.png'), output_width=1200)
cairosvg.svg2png(bytestring=og.encode(), write_to=os.path.join(KIT, 'social', 'share-image-1200x630.png'), output_width=1200)
prof = svg(1080, 1080, f'<g transform="translate(190 190) scale(7)">{mark(C["bone"], C["bush"], C["ochre"], C["bush"])}</g>', C['bush'])
cairosvg.svg2png(bytestring=prof.encode(), write_to=os.path.join(KIT, 'social', 'profile-picture-1080.png'), output_width=1080)
# tokens
css = ':root{\n' + ''.join(f'  --st-{k}: {v};\n' for k, v in C.items()) + "  --st-font-display: 'Zilla Slab', Georgia, serif;\n  --st-font-body: 'Work Sans Variable', 'Work Sans', system-ui, sans-serif;\n}\n"
open(os.path.join(KIT, 'tokens.css'), 'w').write(css); json.dump({'colours': C, 'fonts': {'display': 'Zilla Slab 600/700', 'body': 'Work Sans 400/500/600'}}, open(os.path.join(KIT, 'tokens.json'), 'w'), indent=1)
print(len(files), 'svg logos;', len(os.listdir(os.path.join(KIT, 'logos', 'png'))), 'png')
