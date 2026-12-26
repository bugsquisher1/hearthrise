"""THE WEIGHHOUSE'S PLOT ON THE PAINTED GROUND: its three open stages keep every rope, stone and timber, and their trodden earth becomes the
streets' own dirt, in step with the ground round it (the plot stands at plan 94, 55), so no edge shows. Run once; weighhouse-art.mjs earthPatch says the same.
"""
import json, pathlib
from collections import Counter, defaultdict
import numpy as np
from PIL import Image

W = pathlib.Path(__file__).parents[2] / 'world'
T, F, TOP, AX, AY = 32, 256, 64, 118 * 32, 61 * 32 - 256
sc = json.loads((W / 'common/havora_grass_earth.json').read_text()); sheet = np.array(Image.open(W / 'common/havora_grass_earth.png').convert('RGBA'))
dirt = np.array(Image.open(W / 'townside/townside_dirt.png').convert('RGBA'))


def patch(islands=(), door=False):
    v = lambda x, y: '1' if ((1 <= x <= 7 and 1 <= y <= 5) or (door and y == 6 and 3 <= x <= 5)) and (x, y) not in islands else '0'
    out = np.zeros((F, F, 4), np.uint8)
    for ty in range(6):
        for tx in range(8):
            c, r = sc['tiles'][v(tx, ty) + v(tx + 1, ty) + v(tx, ty + 1) + v(tx + 1, ty + 1)][0]
            out[TOP + ty * T:TOP + ty * T + T, tx * T:tx * T + T] = sheet[r * T:r * T + T, c * T:c * T + T]
    return out


plots = {'staked': patch({(1, 1), (5, 1), (7, 5), (1, 5)}), 'footings': patch(door=True), 'framed': patch(door=True)}
now = {k: np.array(Image.open(W / f'havora/havora_weighhouse_{k}.png').convert('RGBA')) for k in plots}
seen = defaultdict(Counter)
for y, x in np.ndindex(F, F):
    seen[tuple(plots['staked'][y, x])][tuple(now['staked'][y, x])] += 1
to = {k: c.most_common(1)[0][0] for k, c in seen.items()}   # the tile's color -> the color the palette lock gave it
ys, xs = np.mgrid[0:F, 0:F]
for k, p in plots.items():
    a = now[k]; ground = np.array([[a[y, x, 3] > 0 and tuple(a[y, x]) == to.get(tuple(p[y, x])) for x in range(F)] for y in range(F)])
    a[ground] = dirt[(AY + ys[ground]) % len(dirt), (AX + xs[ground]) % len(dirt)]
    Image.fromarray(a).save(W / f'havora/havora_weighhouse_{k}.png'); print(k, int(ground.sum()))
