#!/usr/bin/env python3
"""Flatten the Call Out and Boss Hall prototype into a self-contained folder for upload as an artifact.
Usage: python3 build-dist.py <out dir>
It runs the approved Hunts window's own packager first (../../2026-12-21/build-dist.py hunts-refined), then adds this page's files, figures and icons, and packs every picture into pack.js."""
import sys, os, re, json, shutil, subprocess, base64
from PIL import Image
out = os.path.abspath(sys.argv[1])
here = os.path.dirname(os.path.abspath(__file__)); repo = os.path.abspath(os.path.join(here, '../../../..')); base = os.path.join(here, '../../2026-12-21')
subprocess.run([sys.executable, os.path.join(base, 'build-dist.py'), 'hunts-refined', out], check=True)
read = lambda p: open(p, encoding='utf8').read()
def write(p, t): open(p, 'w', encoding='utf8').write(t)
def put(rel):
    dst = os.path.join(out, 'r', rel); os.makedirs(os.path.dirname(dst), exist_ok=True); shutil.copy(os.path.join(repo, rel), dst)
meta = json.loads(re.search(r'window\.HK_META=(\{.*?\})</script>', read(out + '/index.html'), re.S).group(1))
own = {f: read(os.path.join(here, f)) for f in ('boss-data.js', 'room.js', 'boss.js', 'boss.css')}
for f, t in own.items(): write(os.path.join(out, f), t)
data = json.loads(re.search(r'window\.BOSSES=(\{.*\});', own['boss-data.js'], re.S).group(1))
# the figures: standing still, facing south, east and west; the other rows of each sheet are emptied
for s in sorted(set(re.findall(r'"art":"(art/[\w/-]+)"', own['boss-data.js']))):
    m = meta[s] = json.loads(read(os.path.join(repo, s + '.json'))); im = Image.open(os.path.join(repo, s + '.png')).convert('RGBA'); h = m['anchor_px'][0] * 2; r = 0; keep = Image.new('RGBA', im.size)
    for a in m['anims']:
        for d in ('s', 'e', 'n', 'w', 'se', 'sw', 'ne', 'nw'):
            if a['dirs'].get(d) is None: continue
            if a['name'] == 'idle' and d in ('s', 'e', 'w'): box = (0, r * h, im.width, r * h + h); keep.paste(im.crop(box), box)
            r += 1
    os.makedirs(os.path.dirname(os.path.join(out, 'r', s)), exist_ok=True); keep.save(os.path.join(out, 'r', s + '.png'))
# the icons its data and its sample parties name
for ic in set(re.findall(r'"ic":"([\w/-]+)"', own['boss-data.js'])): put('assets/icons-bundle/' + ic + '.png')
for k, b in data.items():
    if k[0] != '_': put('assets/icons-bundle/pixel/heads/' + b['art'].split('/')[-1] + '.png')
for s in set(re.findall(r"'([\w/-]+)'", own['boss.js'])):
    for pre in ('assets/icons-bundle/', 'assets/icons-bundle/pixel/items/', 'assets/icons-bundle/pixel/supplies/'):
        if os.path.exists(os.path.join(repo, pre + s + '.png')): put(pre + s + '.png')
# the page: every path beside it
html = re.sub(r'<base [^>]*>\n', '', read(os.path.join(here, 'index.html')))
for a, b in (('../../2026-12-23/boss-fights/', ''), ('../../2026-12-22/map/', 'map/'), ('../depth/', ''), ('../kit/', 'kit/')): html = html.replace(a, b)
html = html.replace('<script src="kit/hearth-kit.js"></script>', '<script src="pack.js"></script>\n<script>window.HK_META=' + json.dumps(meta, separators=(',', ':')) + '</script>\n<script src="kit/hearth-kit.js"></script>', 1)
left = re.findall(r'(?:src|href)="(\.\./[^"]*)"', html); assert not left, left
write(out + '/index.html', html)
packed = {}
for d, _, fs in os.walk(out):
    for f in fs:
        p = os.path.join(d, f)
        if f.endswith('.png'): packed[os.path.relpath(p, out)] = 'data:image/png;base64,' + base64.b64encode(open(p, 'rb').read()).decode(); os.remove(p)
write(out + '/pack.js', 'window.HK_PACK=' + json.dumps(packed, separators=(',', ':')) + ';')
k = read(out + '/kit/hearth-kit.js'); assert 'i.src=src}' in k; write(out + '/kit/hearth-kit.js', k.replace('i.src=src}', 'i.src=(window.HK_PACK&&HK_PACK[src])||src}', 1))
for d, _, fs in os.walk(out):
    for f in sorted(fs): print(os.path.relpath(os.path.join(d, f), out), os.path.getsize(os.path.join(d, f)))
