import json, os, subprocess
from PIL import Image, ImageOps
here = os.path.dirname(__file__)
picks = json.load(open(os.path.join(here, '..', 'data', 'raw', 'picks.json')))
chosen = {0:'lion-male',2:'lionesses',5:'leopard-portrait',6:'leopard-dusk',8:'elephant-bull',9:'elephant-close',15:'giraffe-road',19:'zebra-golden',21:'buffalo',24:'cheetah-lookout',29:'hippo-yawn',32:'lilac-breasted-roller',37:'kudu-bull',44:'bushveld-sunset',50:'bush-dinner',52:'boma-fire',55:'dam-at-dusk',67:'guest-lookout',68:'sundowner-game-drive',69:'lantern-dinner'}
out = os.path.join(here, '..', 'public', 'media'); os.makedirs(out, exist_ok=True)
manifest = []
for i, slug in chosen.items():
    p = picks[i]
    im = ImageOps.exif_transpose(Image.open(p['abs'])).convert('RGB')
    for w in (1920, 900):
        r = im.copy(); r.thumbnail((w, w))
        r.save(os.path.join(out, f'{slug}-{w}.webp'), 'WEBP', quality=78, method=6)
    manifest.append({'slug': slug, 'alt': p['alt'] or p['title'], 'title': p['title'], 'w': im.width, 'h': im.height, 'source': p['lib_path']})
json.dump(manifest, open(os.path.join(here, '..', 'data', 'media.json'), 'w'), indent=1)
print(len(manifest), 'images', sum(os.path.getsize(os.path.join(out, f)) for f in os.listdir(out)) // 1024, 'KB')
# video frames for review
vids = ['Afternoon Drive Thornybush.mp4', 'Elephants on Africa Safari .mp4', 'Lazy Lions.MOV', 'Elephants at Game Lodge.mp4', 'Lioness getting ready to hunt - Thornybush Game Reserve.mp4', 'Leopard visits The River Lodge at Thornybush.mp4']
raw = os.path.join(here, '..', 'data', 'raw')
for n, v in enumerate(vids):
    src = os.path.join('M:/Media/Wildlife-Videos', v)
    pr = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height,duration', '-of', 'csv=p=0', src], capture_output=True, text=True)
    print(n, v, pr.stdout.strip())
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-ss', '6', '-i', src, '-frames:v', '1', '-vf', 'scale=480:-1', os.path.join(raw, f'vf{n}.jpg')])
ims = [Image.open(os.path.join(raw, f'vf{n}.jpg')) for n in range(len(vids)) if os.path.exists(os.path.join(raw, f'vf{n}.jpg'))]
sheet = Image.new('RGB', (480 * 3, 290 * 2))
for k, im in enumerate(ims):
    im.thumbnail((480, 290)); sheet.paste(im, ((k % 3) * 480, (k // 3) * 290))
sheet.save(os.path.join(raw, 'vframes.jpg'), quality=70)
