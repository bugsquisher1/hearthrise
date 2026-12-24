#!/usr/bin/env python3
"""Adds a new ground's four props to the end of the Bestiary's habitat strip, leaving every ground already on it where it stands.
gen-book.py and gen-game-art.py draw the whole Book again; this draws only the grounds gen-book.py's HAB names and the strip lacks.
Usage: python3 add-habitat.py
  habitat.png, index.html (this prototype's) · assets/ui/iron/book/habitat.png · src/data/book-habitat.js"""
import json, os, re
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__)); repo = os.path.abspath(os.path.join(here, '../../../..')); world = os.path.join(repo, 'art/world')
src = open(os.path.join(here, 'gen-book.py')).read(); HAB = eval(re.search(r'(?ms)^HAB = (\{.*?\})$', src).group(1))
page = os.path.join(here, 'index.html'); h = open(page).read(); atlas = json.loads(re.search(r'(?m)^const ATLAS=(.*);$', h).group(1))
new = [g for g in HAB if g not in atlas['h']]
if not new: raise SystemExit('nothing to add')
own, game = os.path.join(here, 'habitat.png'), os.path.join(repo, 'assets/ui/iron/book/habitat.png')
strip, gray = Image.open(own).convert('RGBA'), Image.open(game); hx, parts = strip.width, []
assert gray.size == strip.size and gray.mode == 'P', 'the two strips are not the same drawing'
for g in new:
    kit, names = HAB[g].split(':'); atlas['h'][g] = []
    for n in names.split(','):
        meta = os.path.join(world, kit, n + '.json'); im = Image.open(os.path.join(world, kit, n + '.png')).convert('RGBA'); a = json.load(open(meta)) if os.path.exists(meta) else {}
        fr = max([v for an in (a.get('anims') or []) for v in an['dirs'].values() if isinstance(v, int)] or [1]); im = im.crop((0, 0, im.width // fr, im.height)); im = im.crop(im.getbbox())
        parts.append((im, hx)); atlas['h'][g].append([hx, im.width, im.height]); hx += im.width + 1
H = max([strip.height] + [i.height for i, _ in parts])
sh = Image.new('RGBA', (hx, H)); sh.paste(strip, (0, 0)); o = Image.new('P', (hx, H), 4); o.putpalette(gray.getpalette()); o.paste(gray, (0, 0))
for im, X in parts:
    sh.paste(im, (X, 0)); px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, al = px[x, y]
            if al >= 90: l = .3 * r + .59 * g + .11 * b; o.putpixel((X + x, y), 0 if l < 45 else 1 if l < 80 else 2 if l < 130 else 3)   # gen-game-art.py's four grays
sh.save(own); o.save(game, transparency=4, optimize=True, bits=3)
open(page, 'w').write(re.sub(r'(?m)^const ATLAS=.*$', lambda _: 'const ATLAS=' + json.dumps(atlas, separators=(',', ':'), ensure_ascii=False) + ';', h))
data = os.path.join(repo, 'src/data/book-habitat.js'); s = open(data).read(); rows = ''.join(f"  {g}: [{', '.join(str(p) for p in atlas['h'][g])}],\n" for g in new)
open(data, 'w').write(s.replace('\n});\n', '\n' + rows + '});\n', 1)); print(', '.join(new), 'added, strip', o.size)
