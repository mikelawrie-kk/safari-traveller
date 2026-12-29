"""Download the photos chosen in src/data/photo_picks.json and record who took them.

  python tools/photo_get.py            only photos not downloaded yet
  python tools/photo_get.py --all      download everything again

For each pick this reads the photographer and licence from Wikimedia Commons (never typed by hand), refuses
any licence that does not allow commercial use, saves <slug>-1920.webp and <slug>-900.webp in public/media,
and writes src/data/photos.json. The site prints the credit from that file, so a photo cannot appear uncredited.
A pick is: slug, file (the Commons file name), countries (slugs it may be used for,
where it was taken first), place, area (true if it may stand in, labelled, for a listing without a photo), alt, caption, by,
focus (how far down the photo the subject is, 0 top to 100 bottom, so wide headers do not cut it off).
"""
import io, json, os, re, sys, time, urllib.parse
from PIL import Image, ImageOps
sys.path.insert(0, os.path.dirname(__file__))
import photo_find as p
ROOT = os.path.join(os.path.dirname(__file__), '..')
path = lambda *a: os.path.join(ROOT, *a)

def main():
    picks = json.load(open(path('src', 'data', 'photo_picks.json'), encoding='utf8'))
    slugs = [k['slug'] for k in picks]; assert len(slugs) == len(set(slugs)), 'the same slug is used twice'
    old = {}
    if os.path.exists(path('src', 'data', 'photos.json')): old = {x['slug']: x for x in json.load(open(path('src', 'data', 'photos.json'), encoding='utf8'))}
    out, bad = [], []
    for k in picks:
        slug, have = k['slug'], old.get(k['slug'])
        files = [path('public', 'media', f'{slug}-{w}.webp') for w in (1920, 900)]
        own = {'slug': slug, 'countries': k['countries'], 'place': k['place'], 'area': k.get('area', False), **({'only': True} if k.get('only') else {}), 'focus': k.get('focus', 50), 'alt': k['alt'], 'caption': k['caption']}
        if have and have['file'] == k['file'] and all(map(os.path.exists, files)) and '--all' not in sys.argv:
            out.append({**have, **own}); continue
        q = {'action': 'query', 'format': 'json', 'titles': 'File:' + k['file'], 'prop': 'imageinfo', 'iiprop': 'url|size|extmetadata', 'iiurlwidth': 1920}
        page = list(json.loads(p.get(p.API + urllib.parse.urlencode(q)))['query']['pages'].values())[0]
        if 'imageinfo' not in page: bad.append(f'{slug}: file not found on Commons: {k["file"]}'); continue
        i = p.info(page)
        if not p.OK.match(i['licence']): bad.append(f'{slug}: licence "{i["licence"]}" is not allowed'); continue
        by = k.get('by') or re.sub(r'\s*\(talk\).*$', '', i['artist']).strip()
        if not by or len(by) > 70: bad.append(f'{slug}: set "by" by hand, Commons says "{by[:120]}"'); continue
        im = ImageOps.exif_transpose(Image.open(io.BytesIO(p.get(i['thumb'])))).convert('RGB')
        for w, f in zip((1920, 900), files):
            r = im.copy(); r.thumbnail((w, w)); r.save(f, 'WEBP', quality=76, method=6)
        out.append({**own, 'file': k['file'], 'by': by, 'licence': i['licence'], 'licenceUrl': i['licenceUrl'], 'page': i['page'], 'taken': i['date'], 'w': im.width, 'h': im.height})
        print('saved', slug, '|', by, '|', i['licence'], flush=True); time.sleep(1)
    json.dump(out, open(path('src', 'data', 'photos.json'), 'w', encoding='utf8'), indent=1, ensure_ascii=False)
    print(len(out), 'photos ready,', len(bad), 'problems'); [print('PROBLEM', b) for b in bad]
    sys.exit(1 if bad else 0)
if __name__ == '__main__': main()
