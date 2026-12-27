"""THE GROUND'S TEXTURES: a drawn 512 px picture -> a square that repeats without a seam, on the game's palette, one byte a pixel.

  python3 textures.py <out dir>      grass, dirt, cobble, gravel and water, from PICKS

The picture's far edge is laid over its near edge along the cheapest crooked line (each stone's dark joint is cheapest), so no stone is cut.
"""
import json, pathlib, sys
import numpy as np
from PIL import Image
import laid

HERE = pathlib.Path(__file__).parent
PICKS = {k: f'town3/{k}-a.png' for k in ('grass', 'dirt', 'cobble', 'gravel', 'water')} | {k: f'town5/{k}-a.png' for k in ('sand', 'rock', 'field')}
# LAP (lap): so a side is a whole number of tiles: 448, or 224 where HALF halves the drawing (then its lap is 32)
# A drawn picture has patches a player's eye finds again at every repeat. EVEN: (how much of the slow light and color goes, how wide a patch is,
# how much of the fine contrast stays, the color it settles on, the palette ramps it may use). Patches come back in the painter, from noise.
EVEN = {
    'grass': (.92, 13, .8, (56, 84, 46), ('leaf', 'moss')),
    'dirt': (.95, 20, .85, (104, 74, 50), ('earth', 'shadow', 'stone', 'bronze')),
    'sand': (.96, 20, .35, (150, 120, 82), ('earth', 'bronze', 'bone', 'skin')),
    'rock': (.96, 20, .5, (76, 77, 80), ('stone', 'iron', 'steel', 'shadow')),
    'field': (.97, 20, .8, (74, 51, 34), ('earth', 'shadow', 'bronze')),
}
# CALM: (how much of a drawing's contrast stays, how much of its color goes), where the drawing would crowd whoever stands on it.
CALM = {'field': (.6, 0), 'rock': (.7, .4)}
HALF = {'sand', 'field'}   # drawn with stones as big as a hero: laid at half size
LAID = {'cobble': laid.stones, 'water': laid.water, 'gravel': laid.gravel}   # made by script, their drawings (town3) no longer used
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
    LAP = 64 if max(a.shape) > 300 else 32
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


def made():
    """Every texture as palette numbers, square, its side a whole number of tiles."""
    for name, pick in PICKS.items():
        if name in LAID:
            yield name, LAID[name](['#%02x%02x%02x' % c for c in pal]); continue
        im = Image.open(HERE / pick)
        if name in HALF:
            im = im.convert('RGB').resize((im.width // 2, im.height // 2), Image.BOX)
        if name in CALM:
            much, gray = CALM[name]
            c = np.asarray(im.convert('RGB')).astype(float); m = c.mean((0, 1)); c = m * .97 + (c - m) * much
            c += (c @ [.3, .59, .11])[:, :, None] * gray - c * gray
            im = Image.fromarray(c.clip(0, 255).astype(np.uint8))
        a = lap(lap(even(im, *EVEN[name]) if name in EVEN else index(im)).T).T
        if name == 'gravel':
            a = soften(a)
        yield name, a


if __name__ == '__main__':
    out = pathlib.Path(sys.argv[1])
    out.mkdir(parents=True, exist_ok=True)
    for name, a in made():
        (out / f'{name}.idx').write_bytes(a.tobytes())
        im = Image.fromarray(a, 'P'); im.putpalette([v for c in pal for v in c]); im.save(out / f'{name}.png')
        print(name, a.shape, (out / f'{name}.png').stat().st_size)
