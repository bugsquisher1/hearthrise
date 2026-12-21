#!/usr/bin/env python3
"""Rebuild the Book prototype's data line and its two picture sheets from the game's data and world art.
Usage: python3 gen-book.py   (writes creatures.png, items.png and the BOOK / ATLAS lines of index.html)
creatures.png holds, per creature, its idle frames facing front and four studies (side, back, attack, fallen), cropped to the body."""
import os, json, re, subprocess
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__)); repo = os.path.abspath(os.path.join(here, '../../../..'))
data = json.loads(subprocess.check_output(['node', os.path.join(here, 'gen-book.mjs')]))
DIRS = ['s', 'e', 'n', 'w', 'se', 'sw', 'ne', 'nw']; world = os.path.join(repo, 'art/world')
def find(a):
    for s in sorted(os.listdir(world)):
        p = os.path.join(world, s, a + '.json')
        if os.path.exists(p) and os.path.exists(p[:-5] + '.png'): return p[:-5]
def frames(a):
    p = find(a); m = json.load(open(p + '.json')); im = Image.open(p + '.png').convert('RGBA'); rows = {}; r = 0
    for an in m['anims']:
        for d in DIRS:
            if an['dirs'].get(d) is not None: rows[an['name'] + ':' + d] = (r, an['dirs'][d]); r += 1
    fh = im.height // r; fw = im.width // max(n for _, n in rows.values())
    cut = lambda k, i: im.crop((i * fw, rows[k][0] * fh, (i + 1) * fw, (rows[k][0] + 1) * fh))
    pick = lambda *ks: next((k for k in ks if k in rows), None)
    s = pick('idle:s', 'idle:se', 'idle:e'); out = {'s': [cut(s, i) for i in range(rows[s][1])]}
    for name, ks, at in [('e', ('idle:e', 'idle:se'), 0), ('n', ('idle:n', 'idle:ne'), 0), ('a', ('attack:e', 'attack:se', 'attack:s'), .5), ('c', ('corpse:e', 'corpse:s', 'corpse:se'), 0)]:
        k = pick(*ks)
        if k: out[name] = [cut(k, int(rows[k][1] * at))]
    return out, m['anchor_px'][1]
cells, atlas = [], {}
for a in sorted({c['art'] for c in data['creatures'].values()}):
    fr, foot = frames(a); atlas[a] = {}
    for k, ims in fr.items():
        bb = [i.getbbox() for i in ims if i.getbbox()]
        if not bb: continue
        x0, y0, x1, y1 = min(b[0] for b in bb), min(b[1] for b in bb), max(b[2] for b in bb), max(b[3] for b in bb)
        strip = Image.new('RGBA', ((x1 - x0) * len(ims), y1 - y0))
        for i, im in enumerate(ims): strip.paste(im.crop((x0, y0, x1, y1)), (i * (x1 - x0), 0))
        cells.append((a, k, strip, len(ims), y1 - foot))   # last: px of the body below the feet line
W, x, y, rh = 1024, 0, 0, 0; place = []
for a, k, st, n, sink in sorted(cells, key=lambda c: -c[2].height):
    if x + st.width > W: x, y, rh = 0, y + rh + 1, 0
    place.append((st, x, y)); atlas[a][k] = [x, y, st.width // n, st.height, n, sink]; x += st.width + 1; rh = max(rh, st.height)
sheet = Image.new('RGBA', (W, y + rh))
for st, X, Y in place: sheet.paste(st, (X, Y))
sheet.save(os.path.join(here, 'creatures.png'))
icons = os.path.join(repo, 'assets/icons-bundle/pixel'); names = ['i:' + i for i in sorted(data['items'])] + ['h:' + a for a in sorted(atlas)] + ['i:bronze_sword', 'i:shortbow', 'i:apprentice_staff', 'i:bronze_rimmed_shield']
names = list(dict.fromkeys(names)); cols = 24; pic = Image.new('RGBA', (cols * 32, -(-len(names) // cols) * 32)); ico = {}
for i, n in enumerate(names):
    p = os.path.join(icons, 'items' if n[0] == 'i' else 'heads', n[2:] + '.png')
    if not os.path.exists(p): print('no icon', n); continue
    im = Image.open(p).convert('RGBA')
    if im.size != (32, 32): print('size', n, im.size); im = im.resize((32, 32), Image.NEAREST)
    pic.paste(im, (i % cols * 32, i // cols * 32)); ico[n] = i
pic.save(os.path.join(here, 'items.png'))
f = os.path.join(here, 'index.html'); h = open(f).read(); j = lambda o: json.dumps(o, separators=(',', ':'), ensure_ascii=False)
h = re.sub(r'(?m)^const BOOK=.*$', lambda _: 'const BOOK=' + j(data) + ';', h); h = re.sub(r'(?m)^const ATLAS=.*$', lambda _: 'const ATLAS=' + j({'c': atlas, 'i': ico, 'cols': cols}) + ';', h)
open(f, 'w').write(h); print(len(atlas), 'creatures', sheet.size, len(ico), 'icons', len(j(data)) // 1024, 'KB')
