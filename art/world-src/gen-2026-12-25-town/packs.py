"""THE LOADS AS A HERO CARRIES THEM (src/world/town-trips.js): town3/loads-a.png cut apart (sheets.py) and drawn at half size, its own colors, its outline closed.

  python3 packs.py     -> art/world/townside/load_*.png and their sidecars' frame and anchor; then tools/world-art/build.mjs --set townside

The sheet draws each load as big as a hero. On one it hid the whole hero (Tyler 2026-12-26, a miner under a basket of ore).
"""
import json, pathlib
from PIL import Image
from sheets import HERE, SHEETS, islands

OUT = HERE.parents[1] / 'world' / 'townside'
SHEET = 'town3/loads-a'


def half(im):
    w, h = im.size; px = im.load()
    inks = sorted({px[x, y][:3] for x in range(w) for y in range(h) if px[x, y][3]}, key=sum)
    dark = inks[0]; W, H = (w + 1) // 2, (h + 1) // 2
    out = Image.new('RGBA', (W, H)); o = out.load()
    for y in range(H):
        for x in range(W):
            block = [px[i, j][:3] for i in (2 * x, 2 * x + 1) for j in (2 * y, 2 * y + 1) if i < w and j < h and px[i, j][3]]
            if len(block) < 2: continue
            lit = [p for p in block if sum(p) > sum(dark) + 40]
            if len(lit) < 2: o[x, y] = (*dark, 255); continue
            mean = [sum(p[k] for p in lit) / len(lit) for k in range(3)]
            o[x, y] = (*min(inks[1:], key=lambda q: sum((q[k] - mean[k]) ** 2 for k in range(3))), 255)
    edge = [(x, y) for y in range(H) for x in range(W) if o[x, y][3]
            and any(not (0 <= x + a < W and 0 <= y + b < H) or not o[x + a, y + b][3] for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1)))]
    for p in edge: o[p] = (*dark, 255)
    return out


for name, im in zip(SHEETS[SHEET], islands(Image.open(HERE / f'{SHEET}.png').convert('RGBA'), least=30, air=2)):
    small = half(im.crop(im.getbbox())); w, h = small.size
    frame = Image.new('RGBA', (w + 2 + w % 2, h + 2)); frame.paste(small, (1, 1)); frame.save(OUT / f'{name}.png')
    f = OUT / f'{name}.json'; d = json.loads(f.read_text())
    d['frame'] = list(frame.size); d['anchor_px'] = [frame.width // 2, h]
    d['notes'] = 'Cut from town3/loads-a.png and drawn at half size by art/world-src/gen-2026-12-25-town/packs.py.'
    f.write_text(json.dumps(d, indent=1) + '\n')
    print(name, frame.size)
