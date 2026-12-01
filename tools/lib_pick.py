import sqlite3, json, os, sys
from PIL import Image, ImageDraw
db = sqlite3.connect('file:M:/WildlifeLibrary/index/library.sqlite?mode=ro', uri=True)
cur = db.cursor()
print('PIL ok')
print(cur.execute("select category, count(*) from vision group by 1 order by 2 desc limit 25").fetchall())
targets = ['lion','leopard','elephant','giraffe','zebra','buffalo','cheetah','wild dog','hippo','rhino','roller','kudu','impala']
picks = []
def add(rows, label):
    for r in rows:
        picks.append({'label': label, 'file_id': r[0], 'lib_path': r[1], 'title': r[2], 'alt': r[3], 'w': r[4], 'h': r[5]})
base = """select l.file_id, l.lib_path, l.title, l.alt_text, v.width, v.height from library l join vision v on v.file_id=l.file_id join files f on f.id=l.file_id
 where f.size>=900000 and v.width*1.0/v.height between 1.3 and 1.9 and coalesce(v.removed,0)=0 and coalesce(v.sensitive,0)=0 and coalesce(v.needs_review,0)=0 """
for t in targets:
    add(cur.execute(base + " and lower(v.common_name) like ? order by v.species_score*v.wildlife_score desc limit 4", (f'%{t}%',)).fetchall(), t)
add(cur.execute(base + " and v.category in ('sundowners','vehicles','landscapes','bush-dinner','lodge-views','guests') order by v.category_score desc limit 30").fetchall(), 'safari-life')
print(len(picks))
root = 'M:/WildlifeLibrary/library'
tw, th, cols = 360, 240, 6
rows_n = (len(picks) + cols - 1) // cols
sheet = Image.new('RGB', (cols * tw, rows_n * th), 'black')
d = ImageDraw.Draw(sheet)
ok = []
for i, p in enumerate(picks):
    path = p['lib_path'] if os.path.isabs(p['lib_path']) else os.path.join(root, p['lib_path'])
    if not os.path.exists(path):
        path = os.path.join('M:/WildlifeLibrary', p['lib_path'])
    p['abs'] = path
    try:
        im = Image.open(path); im.thumbnail((tw, th))
        sheet.paste(im, ((i % cols) * tw, (i // cols) * th))
    except Exception as e:
        p['err'] = str(e)[:80]
    d.rectangle([(i % cols) * tw, (i // cols) * th, (i % cols) * tw + 150, (i // cols) * th + 18], fill='black')
    d.text(((i % cols) * tw + 3, (i // cols) * th + 3), f"{i} {p['label']}", fill='yellow')
out = os.path.join(os.path.dirname(__file__), '..', 'data', 'raw')
sheet.save(os.path.join(out, 'contact.jpg'), quality=70)
json.dump(picks, open(os.path.join(out, 'picks.json'), 'w'), indent=1)
print([ (i,p.get('err')) for i,p in enumerate(picks) if p.get('err')][:5], picks[0]['abs'])
