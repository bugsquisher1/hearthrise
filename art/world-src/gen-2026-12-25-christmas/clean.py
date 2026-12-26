# clean.py <who> : the picked weapon versions, snapped to the look's colors and touched up by hand where the old axe's handle or a face needs it, as south/<who>-<version>.png
import json, os, sys
from PIL import Image
from seat import near, H
SEED = {'santa': 21, 'krampus': 21, 'snowman': 21}; EXTRA = {'staff': ['#a8e4ff', '#4fa8e8'], 'steel': ['#c4ccd2', '#969aa1', '#6e727a'], 'wood': ['#6e4c30', '#4a2e18', '#a8743a']}
rgb = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))
pals = json.load(open(os.path.join(H, 'palettes.json'))); who = sys.argv[1]
pal = pals[who] + [c for g in EXTRA.values() for c in g if c not in pals[who]]; pals[who] = pal; json.dump(pals, open(os.path.join(H, 'palettes.json'), 'w'), indent=1)
P = [rgb(h) for h in pal]; INK = (11, 10, 12, 255)
def load(f):
    im = Image.open(os.path.join(H, f)).convert('RGBA'); q = im.load()
    for y in range(64):
        for x in range(64): q[x, y] = near(q[x, y], P) + (255,) if q[x, y][3] > 127 else (0, 0, 0, 0)
    return im
brown = lambda p: p[3] and p[0] - p[2] > 18 and p[0] < 140 and p[0] - p[1] < 45
pale = lambda p: p[3] and min(p[:3]) > 120
out = {}
if who == 'krampus' and '--face' in sys.argv:
    im = load('raw/krampus/face-31/0.png'); q = im.load(); Y = rgb('#ffd36a') + (255,)
    for x, y in ((33, 24), (36, 24)): q[x, y] = Y
    for x, y in ((32, 23), (33, 23), (36, 23), (37, 23), (32, 24), (37, 24)): q[x, y] = INK
    im.save(os.path.join(H, 'south/krampus.png')); sys.exit()
for v in ('sword', 'bow', 'staff', 'scythe', 'javelin', 'grimoire'): out[v] = load(f'raw/{who}/south-{v}-{SEED[who]}/0.png')
if who == 'santa':
    s = out['sword'].load()
    for y in range(37, 56):
        for x in range(22, 25):
            if brown(s[x, y]) and y < 54: s[x, y] = INK if s[x + 1, y][3] and s[x + 1, y] != INK else (0, 0, 0, 0)
    for v, x0, y0, chain in (('bow', 22, 30, 0), ('scythe', 21, 43, 1), ('javelin', 20, 38, 0), ('grimoire', 18, 40, 0)):
        q = out[v].load()
        for y in range(y0, 58):
            for x in range(x0, 27):
                if not (chain and pale(q[x, y]) and y < 50): q[x, y] = s[x, y]
if who == 'krampus': # the old axe's handle under the sword hand goes; the bow gets its whole string
    q = out['sword'].load()
    for y in range(42, 58):
        for x in range(20, 26 if y > 44 else 25): q[x, y] = INK if y == 42 and x < 25 else (0, 0, 0, 0)
    q = out['bow'].load(); S = rgb('#c9bfa0') + (255,)
    for x in range(20, 26):
        for y in range(48, 57):
            if x > 22: q[x, y] = (0, 0, 0, 0)
    for y in range(13, 57): q[21 if y < 35 else 22, y] = S
for v, im in out.items(): im.save(os.path.join(H, f'south/{who}-{v}.png'))
