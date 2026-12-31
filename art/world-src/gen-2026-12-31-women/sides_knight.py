# python3 sides_knight.py : her eight sides, each the best of the three turns (moves/knight/rot.old1..3), into moves/knight/rot, before the movements are drawn from them.
# The mint blades go back to steel, every side stands 41 px with its feet on one line, and the south-east sword, lost against her leg, is painted in by hand.
from PIL import Image
import os
D = 'moves/knight/'
PICK = {'south': 'old1', 'south-east': 'old2', 'east': 'old1', 'north-east': 'old2', 'north': 'old2', 'north-west': 'old2', 'west': 'old1', 'south-west': 'old3'}
# rows taken out where a side came out taller, top down
OUT = {'south-east': [21, 36, 41], 'east': [29, 38], 'north-east': [38], 'north-west': [38], 'west': [23, 37], 'south-west': [43]}
rgb = lambda h: tuple(int(h[k:k + 2], 16) for k in (1, 3, 5)) + (255,)
P = {'a': '#0b0a0c', 'b': '#8e1f1f', 'c': '#5e1a1f', 'k': '#c23a2a', 'g': '#e6dcbc', 'i': '#dcae86', 'S': '#a8743a', 'p': '#c4ccd2', 't': '#969aa1', 'n': '#6e727a', 'o': '#4a4d54', 'v': '#e8c547', 'r': '#3a3a3e', 'x': '#a8743a'}
# by hand, in the turned picture's own pixels, [x, y, what stands from x on, '.' nothing]: a face with two eyes, one braid, blades of plain steel, no brown boots
HAND = {
    'south-east': [(22, 7, 'iggggi'), (22, 8, 'igagai'), (22, 9, 'iiggii'), (22, 10, 'iiigiS'), (23, 11, 'iSiS'),
                   (15, 32, ' axa'), (14, 33, ' axxxa'), (15, 34, 'appta')] + [(15, y, 'appta') for y in range(35, 44)] + [(15, 44, 'aapta'), (15, 45, '.apa'), (15, 46, '..a')],
    'east': [(17, 21, 'a'), (17, 22, 'a')],
    'north-east': [(30, 14, 'ta'), (30, 15, 'pta'), (30, 16, 'pta'), (30, 17, 'tna'), (30, 18, 'tna'), (30, 19, 'noa'), (30, 20, 'na'), (16, 43, 'nto')],
    'north-west': [(33, 32, 'pa'), (33, 33, 'ppa'), (34, 34, 'tpa'), (35, 35, 'tpa'), (36, 36, 'tpa'), (37, 37, 'tpa'), (38, 38, 'tp'), (28, 43, 'nto')],
}
# the north blade is drawn in dots: its dark dots become the shaded edge
DOTS = {'north': (37, 32, 46, 46)}
os.makedirs(D + 'rot', exist_ok=True)
for f, t in PICK.items():
    im = Image.open(f'{D}rot.{t}/{f}.png').convert('RGBA'); px = im.load()
    for y in range(48):
        for x in range(48):
            c = px[x, y]
            if c[3] > 127 and c[1] > 200 and c[1] - c[0] >= 14: px[x, y] = rgb('#c4ccd2')
    for x, y, w in HAND.get(f, []):
        for k, c in enumerate(w):
            if c != ' ': px[x + k, y] = (0, 0, 0, 0) if c == '.' else rgb(P[c])
    if f in DOTS:
        x0, y0, x1, y1 = DOTS[f]
        for y in range(y0, y1):
            for x in range(x0, x1):
                if px[x, y][3] > 127 and px[x, y] != rgb(P['a']) and sum(px[x, y][:3]) < 560: px[x, y] = rgb(P['t'])
    b = im.getbbox(); keep = [y for y in range(b[1], b[3]) if y not in OUT.get(f, [])]
    o = Image.new('RGBA', (48, 48))
    for k, y in enumerate(keep): o.paste(im.crop((0, y, 48, y + 1)), (0, 47 - len(keep) + k))
    o.save(f'{D}rot/{f}.png'); print(f, 'was', b[3] - b[1], 'now', len(keep), 'x', b[0], b[2])
