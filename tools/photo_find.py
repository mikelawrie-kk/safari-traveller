"""Find openly licensed photos of the real place, for guide pages.

  python tools/photo_find.py <searches.json> <output folder> [name name ...]

searches.json is {"slot name": ["search words", ...], ...}. For each slot this asks Wikimedia Commons,
keeps landscape photos at least 1600 px wide under a licence that allows commercial use, and saves
  <slot>.json  every candidate with its file name, photographer, licence, description and position
  <slot>.jpg   a numbered contact sheet to choose from
Choose by looking at the sheet AND reading the description: the place must be stated by the photographer.
Then add the choice to src/data/photo_picks.json and run tools/photo_get.py.
"""
import concurrent.futures as cf, html, io, json, os, re, sys, time, urllib.parse, urllib.request
from PIL import Image, ImageDraw
UA = {'User-Agent': 'SafariTravellerPhotoFinder/1.0 (https://safari-traveller.com; mike@safariweb.online)'}
OK = re.compile(r'^(cc0|public domain|pd|cc by(-sa)? \d)', re.I)
API = 'https://commons.wikimedia.org/w/api.php?'

def get(url, tries=4):
    for n in range(tries):
        try:
            return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=40).read()
        except Exception as e:
            err = e; time.sleep(2 + 3 * n)
    raise err

def clean(s): return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', s or ''))).strip()

def info(page):
    i = page['imageinfo'][0]; m = {k: clean(str(v.get('value', ''))) for k, v in i.get('extmetadata', {}).items()}
    return {'file': page['title'][5:], 'w': i['width'], 'h': i['height'], 'thumb': i.get('thumburl'), 'page': i['descriptionurl'], 'artist': m.get('Artist', ''), 'credit': m.get('Attribution', ''),
            'licence': m.get('LicenseShortName', ''), 'licenceUrl': m.get('LicenseUrl', ''), 'description': m.get('ImageDescription', '')[:400], 'date': m.get('DateTimeOriginal', '')[:40],
            'lat': m.get('GPSLatitude', ''), 'lon': m.get('GPSLongitude', ''), 'categories': m.get('Categories', '')[:400], 'restrictions': m.get('Restrictions', ''), 'assess': m.get('Assessments', '')}

def search(q, n=40):
    p = {'action': 'query', 'format': 'json', 'generator': 'search', 'gsrnamespace': 6, 'gsrlimit': n, 'gsrsearch': 'filetype:bitmap filew:>1599 ' + q, 'prop': 'imageinfo', 'iiprop': 'url|size|extmetadata', 'iiurlwidth': 500}
    pages, more = {}, {}
    for _ in range(8):  # Commons sends the details in parts; keep asking until it says there is no more
        for wait in (4, 8, 15, 30, 60, 0):  # "too busy" is common and passes quickly
            r = json.loads(get(API + urllib.parse.urlencode({**p, **more})))
            if 'error' not in r: break
            if not wait: raise RuntimeError(r['error'])
            time.sleep(wait)
        for k, v in r.get('query', {}).get('pages', {}).items(): pages.setdefault(k, {}).update(v)
        more = r.get('continue')
        if not more or 'iicontinue' not in more and 'iistart' not in more: break
    return [info(x) for x in sorted(pages.values(), key=lambda x: x['index']) if x.get('imageinfo')]

def crawl(q, limit=900):
    """cat:Name>2?word|word  every photo in a Commons category and its sub-categories (2 levels), keeping
    those whose name, description or categories contain one of the words. Photos Commons users have voted
    "featured" or "quality" come first."""
    m = re.match(r'cat:([^>?]+)(?:>(\d))?(?:\?(.+))?$', q); name, depth, words = m[1].strip(), int(m[2] or 1), m[3]
    todo, done, pages = [(name, depth)], set(), {}
    while todo and len(pages) < limit:
        cat, left = todo.pop(0)
        if cat in done: continue
        done.add(cat); p = {'action': 'query', 'format': 'json', 'generator': 'categorymembers', 'gcmtitle': 'Category:' + cat, 'gcmtype': 'file', 'gcmlimit': 50, 'prop': 'imageinfo', 'iiprop': 'url|size|extmetadata', 'iiurlwidth': 500}; more = {}
        for _ in range(24):
            r = json.loads(get(API + urllib.parse.urlencode({**p, **more})))
            for k, v in r.get('query', {}).get('pages', {}).items(): pages.setdefault(k, {}).update(v)
            more = r.get('continue')
            if not more: break
        if left:
            r = json.loads(get(API + urllib.parse.urlencode({'action': 'query', 'format': 'json', 'list': 'categorymembers', 'cmtype': 'subcat', 'cmlimit': 80, 'cmtitle': 'Category:' + cat})))
            todo += [(c['title'][9:], left - 1) for c in r.get('query', {}).get('categorymembers', []) if not re.search(r'video|map|satellite|historical|in art|signs|audio|people|visit', c['title'], re.I)]
    out = [info(x) for x in pages.values() if x.get('imageinfo') and x['imageinfo'][0].get('width', 0) >= 1600]
    if words: out = [c for c in out if re.search(words, c['file'] + ' ' + c['description'] + ' ' + c['categories'], re.I)]
    rank = lambda c: (0 if 'featured' in c['assess'] else 1 if 'quality' in c['assess'] else 2 if c['assess'] else 3, -min(c['w'], 6000))
    return sorted(out, key=rank)

def main():
    slots = json.load(open(sys.argv[1], encoding='utf8')); out = sys.argv[2]; os.makedirs(out, exist_ok=True)
    for slot in sys.argv[3:] or slots:
        seen, cands = set(), []
        for q in slots[slot]:
            if '|' in q and q.startswith('cat:') is False: raise SystemExit('use OR, not |, in searches')
            got = [c for c in (crawl(q) if q.startswith('cat:') else search(q)) if c['file'] not in seen and OK.match(c['licence']) and 1.2 <= c['w'] / c['h'] <= 2.4]
            for c in got[:max(6, 20 // len(slots[slot]))]: seen.add(c['file']); cands.append({**c, 'query': q})
        cands = cands[:20]
        def pic(c):
            try: return Image.open(io.BytesIO(get(c['thumb']))).convert('RGB')
            except Exception: return None
        with cf.ThreadPoolExecutor(3) as ex: ims = list(ex.map(pic, cands))
        W, H = 380, 255; rows = max(1, (len(cands) + 3) // 4); sheet = Image.new('RGB', (W * 4, H * rows), '#222'); d = ImageDraw.Draw(sheet)
        for k, im in enumerate(ims):
            x, y = (k % 4) * W, (k // 4) * H
            if im: im.thumbnail((W - 6, H - 6)); sheet.paste(im, (x, y))
            d.rectangle((x, y, x + 34, y + 20), fill='black'); d.text((x + 6, y + 4), str(k), fill='yellow')
        sheet.save(os.path.join(out, slot + '.jpg'), quality=72)
        json.dump(cands, open(os.path.join(out, slot + '.json'), 'w', encoding='utf8'), indent=1, ensure_ascii=False)
        print(slot, len(cands), flush=True)
if __name__ == '__main__': main()
