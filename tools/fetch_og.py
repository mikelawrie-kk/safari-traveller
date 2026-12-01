"""For featured listings: read each property's own website and record its share image (og:image) and description."""
import json, os, re, html, urllib.request, ssl
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urljoin
here = os.path.dirname(os.path.abspath(__file__))
rows = json.load(open(os.path.join(here, '..', 'data', 'featured-records.json'), encoding='utf-8'))['rows']
ctx = ssl.create_default_context()
def meta(doc, keys):
    for k in keys:
        for pat in (r'<meta[^>]+(?:property|name)=["\']%s["\'][^>]*content=["\']([^"\']+)' % k, r'<meta[^>]+content=["\']([^"\']+)["\'][^>]*(?:property|name)=["\']%s["\']' % k):
            m = re.search(pat, doc, re.I)
            if m: return html.unescape(m.group(1)).strip()
    return None
def grab(r):
    url = r.get('website')
    if not url: return r['id'], None
    try:
        req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126 Safari/537.36', 'Accept-Language': 'en'})
        with urllib.request.urlopen(req, timeout=25, context=ctx) as resp:
            final = resp.geturl(); doc = resp.read(600000).decode('utf-8', 'ignore')
        img = meta(doc, ['og:image:secure_url', 'og:image', 'twitter:image'])
        return r['id'], {'image': urljoin(final, img) if img else None, 'description': meta(doc, ['og:description', 'description']), 'final': final}
    except Exception as e:
        return r['id'], {'error': str(e)[:90]}
with ThreadPoolExecutor(12) as ex:
    out = dict(ex.map(grab, rows))
json.dump(out, open(os.path.join(here, '..', 'data', 'featured-og.json'), 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
ok = sum(1 for v in out.values() if v and v.get('image')); print(ok, 'of', len(out), 'with image;', sum(1 for v in out.values() if v and v.get('error')), 'errors')
