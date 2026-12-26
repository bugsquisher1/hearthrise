"""THE GROUND'S TEXTURES: a drawn 512 px picture -> a square that repeats without a seam, on the game's palette, one byte a pixel.

  python3 textures.py <out dir>      grass, dirt, cobble, gravel and water, from PICKS

The picture's far edge is laid over its near edge along the cheapest crooked line (each stone's dark joint is cheapest), so no stone is cut.
"""
import json, pathlib, sys
import numpy as np
from PIL import Image

HERE = pathlib.Path(__file__).parent
PICKS = {k: f'town3/{k}-a.png' for k in ('grass', 'dirt', 'cobble', 'gravel', 'water')}
LAP = 72
# A drawn picture has patches a player's eye finds again at every repeat. EVEN: (how much of the slow light and color goes, how wide a patch is,
# how much of the fine contrast stays, the color it settles on, the palette ramps it may use). Patches come back in the painter, from noise.
EVEN = {
    'grass': (.92, 13, .8, (56, 84, 46), ('leaf', 'moss')),
    'dirt': (.8, 22, .8, (104, 74, 50), ('earth', 'shadow', 'stone', 'bronze')),
}
HALF = {'gravel'}   # drawn with stones as big as a hero's shield: every second pixel, laid 2 x 2
names = [k for k, r in json.loads((HERE.parents[1] / 'world/palette.json').read_text())['ramps'].items() for _ in r]
pal = [tuple(int(c[i:i + 2], 16) for i in (1, 3, 5)) for r in json.loads((HERE.parents[1] / 'world/palette.json').read_text())['ramps'].values() for c in r]


def index(im):
    a = np.asarray(im.convert('RGB')).astype(int)
    p = np.array(pal)
    return np.argmin(((a[:, :, None, :] - p) ** 2).sum(3), 2).astype(np.uint8)


def soften(a):
    """A joint is packed earth and moss, not ink: the two blackest shades go up a step."""
    to = {0: names.index('shadow') + 2, 1: names.index('shadow') + 3}
    out = a.copy()
    for k, v in to.items():
        out[a == k] = v
    return out


def even(im, much, wide, fine, mid, ramps):
    from scipy.ndimage import gaussian_filter
    a = np.asarray(im.convert('RGB')).astype(float)
    slow = np.dstack([gaussian_filter(a[:, :, c], wide, mode='reflect') for c in range(3)])
    a = np.array(mid) * much + slow * (1 - much) + (a - slow) * fine
    keep = [i for i, r in enumerate(names) if r in ramps]
    d = ((a[:, :, None, :] - np.array(pal)[keep]) ** 2).sum(3)
    return np.array(keep, np.uint8)[np.argmin(d, 2)]


def lap(a):
    """Join the right edge onto the left along the cheapest path."""
    w = a.shape[1] - LAP
    near, far = a[:, :LAP], a[:, w:]
    p = np.array(pal).astype(float)
    cost = np.abs(p[near] - p[far]).sum(2) + p[near].sum(2) * .6 + p[far].sum(2) * .6
    best = cost.copy()
    for y in range(1, len(cost)):
        up = np.pad(best[y - 1], 1, constant_values=1e9)
        best[y] += np.minimum(np.minimum(up[:-2], up[1:-1]), up[2:])
    out, x = a[:, :w].copy(), int(np.argmin(best[-1]))
    for y in range(len(cost) - 1, -1, -1):
        out[y, :x] = far[y, :x]
        if y:
            lo = max(0, x - 1)
            x = lo + int(np.argmin(best[y - 1][lo:x + 2]))
    return out


if __name__ == '__main__':
    out = pathlib.Path(sys.argv[1])
    out.mkdir(parents=True, exist_ok=True)
    strip = []
    for name, pick in PICKS.items():
        im = Image.open(HERE / pick)
        a = lap(lap(even(im, *EVEN[name]) if name in EVEN else index(im)).T).T
        if name in ('cobble', 'gravel'):
            a = soften(a)
        if name in HALF:
            a = np.tile(a[::2, ::2], (2, 2))
        (out / f'{name}.idx').write_bytes(a.tobytes())
        im = Image.fromarray(a, 'P'); im.putpalette([v for c in pal for v in c]); im.save(out / f'{name}.png')
        strip.append(a)
        print(name, a.shape, (out / f'{name}.png').stat().st_size)
    im = Image.fromarray(np.hstack(strip), 'P'); im.putpalette([v for c in pal for v in c]); im.save(out / 'ground.png', optimize=True)
    print('ground.png', (out / 'ground.png').stat().st_size)
