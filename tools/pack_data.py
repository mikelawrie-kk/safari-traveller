import json, os, glob, subprocess
here = os.path.dirname(__file__); raw = os.path.join(here, '..', 'data', 'raw'); out = os.path.join(here, '..', 'data')
def rows(name):
    return json.load(open(os.path.join(raw, name), encoding='utf-8')).get('rows', [])
def clean(r):
    r = dict(r); r.pop('email', None); return r
pub = []
for f in sorted(glob.glob(os.path.join(raw, 'published_*.json'))):
    pub += [clean(r) for r in json.load(open(f, encoding='utf-8')).get('rows', [])]
imgs = {}
for r in rows('images_published.json'):
    imgs.setdefault(str(r['property_id']), []).append(r['url'])
data = {'countries': rows('countries.json'), 'reserves': rows('reserves.json'), 'published': pub, 'images': imgs,
        'cand_lodges': [clean(r) for r in rows('cand_lodges.json')], 'cand_operators': [clean(r) for r in rows('cand_operators.json')]}
json.dump(data, open(os.path.join(out, 'db-export.json'), 'w', encoding='utf-8'), ensure_ascii=False)
print({k: len(v) for k, v in data.items()}, os.path.getsize(os.path.join(out, 'db-export.json')) // 1024, 'KB')
vid = os.path.join(here, '..', 'public', 'media')
jobs = [('Elephants at Game Lodge.mp4', 'hero-elephants', 4, 12), ('Elephants on Africa Safari .mp4', 'game-drive-elephant', 3, 10)]
for src, slug, ss, t in jobs:
    s = os.path.join('M:/Media/Wildlife-Videos', src)
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-ss', str(ss), '-t', str(t), '-i', s, '-an', '-vf', 'scale=1280:-2,fps=24', '-c:v', 'libx264', '-crf', '29', '-preset', 'slow', '-movflags', '+faststart', '-pix_fmt', 'yuv420p', os.path.join(vid, slug + '.mp4')])
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-ss', str(ss), '-i', s, '-frames:v', '1', '-vf', 'scale=1600:-2', '-q:v', '4', os.path.join(vid, slug + '-poster.jpg')])
    print(slug, os.path.getsize(os.path.join(vid, slug + '.mp4')) // 1024, 'KB')
