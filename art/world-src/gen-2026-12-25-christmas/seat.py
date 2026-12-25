# seat.py : the picked first pictures (raw/<who>/still-*) onto the 64 px hero frame, feet on row 57, as south/<who>.png. A picture taller than a hero gives up whole rows, the
# ones most like the row above them and none in the face, so no pixel is blurred. Colors snap to the world palette (art/world/palette.json) and a look keeps the few it uses most.
import json, os, sys
from PIL import Image
H = os.path.dirname(os.path.abspath(__file__)); R = os.path.join(H, '..', '..', '..')
PAL = [tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)) for r in json.load(open(os.path.join(R, 'art/world/palette.json')))['ramps'].values() for h in r]
#        picture, flipped, height, rows (from the top of the figure) never taken, colors kept, and the small bright ones a count would lose
PICK = {'santa': ('still-a12', False, 43, (0, 19), 18, []), 'krampus': ('still-a13', True, 45, (9, 21), 16, ['#c23a2a', '#8e1f1f', '#ffd36a']), 'snowman': ('still-a11', False, 43, (0, 16), 20, ['#f2a03a', '#d9702a'])}
def near(c, pal):
    L = .3 * c[0] + .59 * c[1] + .11 * c[2]; W = c[0] - c[2]; G = c[1] - (c[0] + c[2]) / 2
    return min(pal, key=lambda p: (.3 * p[0] + .59 * p[1] + .11 * p[2] - L) ** 2 + 1.2 * (p[0] - p[2] - W) ** 2 + 1.5 * (p[1] - (p[0] + p[2]) / 2 - G) ** 2)
pals = {}
if __name__ != "__main__": PICK = {}
for who, (pic, flip, tall, keep, n, also) in PICK.items():
    im = Image.open(os.path.join(H, 'raw', who, pic, '0.png')).convert('RGBA')
    if flip: im = im.transpose(Image.FLIP_LEFT_RIGHT)
    x0, y0, x1, y1 = im.getbbox(); im = im.crop((x0, y0, x1, y1)); px = im.load(); w, h = im.size
    row = lambda y: [px[x, y] if px[x, y][3] > 127 else None for x in range(w)]
    dist = lambda a, b: sum(0 if p is None and q is None else 300 if p is None or q is None else sum(abs(i - j) for i, j in zip(p[:3], q[:3])) for p, q in zip(a, b))
    gone = []
    for d, y in sorted((dist(row(y), row(y - 1)), y) for y in range(1, h) if not keep[0] <= y <= keep[1]):
        if len(gone) < h - tall and all(abs(y - g) > 3 for g in gone): gone.append(y)
    rows = [row(y) for y in range(h) if y not in gone]
    count = {}
    for r in rows:
        for p in r:
            if p: c = near(p, PAL); count[c] = count.get(c, 0) + 1
    pal = sorted(count, key=lambda c: -count[c])[:n]; pal += [c for c in (tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)) for h in also) if c in PAL and c not in pal]; pals[who] = ['#%02x%02x%02x' % c for c in pal]
    out = Image.new('RGBA', (64, 64)); q = out.load(); ox, oy = 32 - w // 2, 58 - len(rows)
    for y, r in enumerate(rows):
        for x, p in enumerate(r):
            if p: q[ox + x, oy + y] = near(p, pal) + (255,)
    os.makedirs(os.path.join(H, 'south'), exist_ok=True); out.save(os.path.join(H, 'south', who + '.png')); print(who, h, '->', len(rows), 'rows gone', sorted(gone))
if PICK: json.dump(pals, open(os.path.join(H, 'palettes.json'), 'w'), indent=1)
