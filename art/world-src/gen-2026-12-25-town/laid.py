"""THE STREETS' COBBLE, THE WATER AND THE QUARRY'S FLOOR, made by script. The cobble is laid (as square.py lays the Hearth's flags): flat, uneven stones fitted close, no two alike.

Owner, 2026-12-25, of the drawn cobble before it: "almost resemble coffee beans... 15-20% smaller stones, slightly flatter, more irregular shapes,
less pronounced dark outlines, more variation in wear and coloration."

stones() -> palette numbers, 320 x 320, repeating without a seam. A joint is one pixel of packed earth just under the painter's joint
(ground-chunks.js HOW); every shade of a stone is over it.
"""
import numpy as np

S = 320
# a stone's shades, dark to light: slate, warm gray, tan, brown, moss-grown. How many of a hundred are each
KINDS = [(35, ('#3a3a3e', '#4f4e52', '#4f4e52', '#6a6865')), (18, ('#3a3a3e', '#4a4d54', '#4f4e52', '#6e727a')), (26, ('#4f4e52', '#6a6865', '#6a6865', '#8a867d')),
         (13, ('#4a2e18', '#553a26', '#4f4e52', '#6a6865')), (7, ('#4a2e18', '#553a26', '#6e4c30', '#8a6440')), (1, ('#3a3a3e', '#4a5a2a', '#4f4e52', '#6b7a38'))]
JOINT, DEEP, MOSS = '#3d2a1d', '#2f2723', '#1f3322'


def soft(rng, step):
    """A slow random height that repeats with the texture, 0 to 1 by rank."""
    n = S // step; g = rng.random((n, n)); at = np.arange(S) / step; i = at.astype(int); f = at - i; f = f * f * (3 - 2 * f)
    a = g[np.ix_(i, i)] * (1 - f) + g[np.ix_(i, (i + 1) % n)] * f; b = g[np.ix_((i + 1) % n, i)] * (1 - f) + g[np.ix_((i + 1) % n, (i + 1) % n)] * f
    h = a * (1 - f[:, None]) + b * f[:, None]
    return h.ravel().argsort().argsort().reshape(S, S) / S ** 2


def stones(pal):
    rng = np.random.default_rng(2512); no = {c: i for i, c in reversed(list(enumerate(pal)))}
    H = 36   # courses; a stone is about 12 x 9 px
    seeds = []
    for r in range(H):
        n = int(rng.integers(24, 29)); xs = (np.arange(n) + rng.uniform(-.24, .24, n)) * S / n + rng.uniform(0, S)
        for x in xs:
            if rng.random() < .05: continue   # its neighbors are bigger, or fitted in from the course beside it
            seeds.append((x % S, (r + .5) * S / H + rng.normal(0, 1.1)))
    P = np.array(seeds); N = len(P)
    yy, xx = np.mgrid[0:S, 0:S].astype(float)
    bend = (soft(rng, 16) - .5) * 5, (soft(rng, 16) - .5) * 5; chip = (soft(rng, 4) - .5) * 1.6, (soft(rng, 4) - .5) * 1.6
    xx += bend[0] + chip[0]; yy += bend[1] + chip[1]
    best, second, who = np.full((S, S), 1e9), np.full((S, S), 1e9), np.zeros((S, S), int); fat = rng.uniform(-1.3, 1.3, N)
    for k, (x, y) in enumerate(P):
        dx = np.abs((xx - x + S / 2) % S - S / 2); dy = np.abs((yy - y + S / 2) % S - S / 2)
        d = (((dx / 1.25) ** 2.4 + dy ** 2.4) ** (1 / 2.4)) - fat[k]
        near = d < best
        second = np.where(near, best, np.minimum(second, d)); who = np.where(near, k, who); best = np.where(near, d, best)
    gap = second - best; joint = gap < .95 + (soft(rng, 8) > .8) * .7
    # a joint one pixel wide where stones meet flat, wider at corners
    sh = lambda m, y, x: np.roll(m, (y, x), (0, 1))
    joint |= (who != sh(who, 1, 0)) | (who != sh(who, 0, 1))
    kind = rng.choice(len(KINDS), N, p=np.array([k[0] for k in KINDS]) / 100)
    # like lies by like here and there: a cartload of one stone
    zone = soft(rng, 80); low = zone[P[:, 1].astype(int) % S, P[:, 0].astype(int) % S]
    kind = np.where((low > .74) & (rng.random(N) < .3), 3, kind); kind = np.where((low < .2) & (rng.random(N) < .55), 1, kind)
    ramp = np.array([[no[c] for c in k[1]] for k in KINDS]); base = np.where(rng.random(N) < .35, 2, 1)   # its flat face
    sunk = rng.random(N) < .1
    shade = base[who].copy()
    lit = (sh(joint, 1, 0) | sh(joint, 0, 1)) & ~joint; dim = (sh(joint, -1, 0) | sh(joint, 0, -1)) & ~joint
    wear = soft(rng, 5); shade[lit & (wear > .42)] += 1; shade[dim & (wear < .74)] -= 1
    shade[(wear > .94) & ~dim] += 1; shade[(wear < .05)] -= 1                               # rubbed bright, or pitted
    shade[sunk[who]] -= 1
    out = ramp[kind[who], np.clip(shade, 0, 3)]
    for k in np.flatnonzero(rng.random(N) < .07):                                          # a cracked stone
        x, y = P[k]; dx = rng.choice([-1, 1])
        for q in range(-7, 8):
            i, j = int(y + q) % S, int(x + dx * q * .7 + (q % 3 == 0)) % S
            if who[i, j] == k and not joint[i, j]: out[i, j] = ramp[kind[k], 0]
    out[joint] = no[JOINT]; out[joint & (soft(rng, 10) < .3)] = no[DEEP]; out[joint & (soft(rng, 20) > .88)] = no[MOSS]
    return out.astype(np.uint8)


def water(pal):
    """448 x 448, repeating. Owner, 2026-12-25: "a much better color palette, but the long vertical bands look a little artificial... broken
    reflections". The river's own three blues, laid as short broken lenses across the picture, as light lies on slow water seen from above."""
    global S
    was, S = S, 448
    rng = np.random.default_rng(77); no = {c: i for i, c in reversed(list(enumerate(pal)))}
    def lenses(w, h):   # a slow height, stretched across
        ny, nx = S // h, S // w; g = rng.random((ny, nx)); y, x = np.arange(S) / h, np.arange(S) / w
        iy, ix = y.astype(int), x.astype(int); fy, fx = y - iy, x - ix; fy = (fy * fy * (3 - 2 * fy))[:, None]; fx = fx * fx * (3 - 2 * fx)
        r = lambda j, i: g[np.ix_(j % ny, i % nx)]
        return (r(iy, ix) * (1 - fx) + r(iy, ix + 1) * fx) * (1 - fy) + (r(iy + 1, ix) * (1 - fx) + r(iy + 1, ix + 1) * fx) * fy
    rank = lambda a: a.ravel().argsort().argsort().reshape(S, S) / S ** 2
    deep = rank(lenses(112, 64) * .55 + lenses(56, 16) * .75 + lenses(28, 7) * .7 + lenses(14, 4) * .2)
    out = np.full((S, S), no['#2e4a52'], np.uint8)
    out[deep < .4] = no['#2b4a6a']; out[deep < .13] = no['#1a2c44']
    crest = rank(lenses(32, 4) + lenses(64, 28) * .8); out[(crest > .992)] = no['#4f7a80']   # a few thin crests
    S = was
    return out


def gravel(pal):
    """448 x 448, repeating. Tyler, 2026-12-26, of the drawn pebbles before it (some as big as a hero, orange among them, the same one every seven tiles):
    "kinda janky to walk through and see your character". Stone dust trodden flat, with chips no bigger than a boot.

    The floor itself is under the painter's joint (street-paint.js HOW), so it belongs to the chip nearest to it and the edge still frays out chip by chip.
    """
    global S
    was, S = S, 448
    rng = np.random.default_rng(1226); no = {c: i for i, c in reversed(list(enumerate(pal)))}
    sh = lambda m, y, x: np.roll(m, (y, x), (0, 1))
    from scipy.ndimage import gaussian_filter
    grain = lambda wide: gaussian_filter(rng.random((S, S)), wide, mode='wrap').ravel().argsort().argsort().reshape(S, S) / S ** 2
    mid, fine = grain((7, 10)), grain((1.1, 2))
    out = np.full((S, S), no['#3a3a3e'], np.uint8)                                              # stone dust, trodden flat
    out[(fine > .86) & (mid > .3)] = no['#3d2a1d']; out[fine < .07] = no['#2f2723']             # the earth under it; the wide patches of it are the painter's, so they never repeat
    yy, xx = np.mgrid[0:S, 0:S].astype(float)
    held = np.zeros((S, S), bool)
    # chips: many small, few large, thick where the dust lies and thin where feet wore the floor smooth
    sizes = np.sort(rng.gamma(2.2, .75, 3000))[::-1].clip(1, 4.4)
    for r in sizes:
        x, y = rng.uniform(0, S, 2)
        if rng.random() > .25 + mid[int(y), int(x)] * .9: continue
        a = rng.uniform(-.5, .5); dx = (xx - x + S / 2) % S - S / 2; dy = (yy - y + S / 2) % S - S / 2
        near = (np.abs(dx) < 9) & (np.abs(dy) < 9); u = dx[near] * np.cos(a) + dy[near] * np.sin(a); v = -dx[near] * np.sin(a) + dy[near] * np.cos(a)
        p = 1.6 + rng.random(); body = np.zeros((S, S), bool); body[near] = (np.abs(u / (r * 1.25)) ** p + np.abs(v / (r * .85)) ** p) < 1
        ring = body | sh(body, 1, 0) | sh(body, -1, 0) | sh(body, 0, 1) | sh(body, 0, -1)
        if (held & ring).any() or not body.any(): continue
        held |= ring
        base, top, foot = [('#4f4e52', '#6a6865', '#3a3a3e'), ('#4a4d54', '#6a6865', '#3a3a3e'), ('#553a26', '#6e4c30', '#3d2a1d')][rng.choice(3, p=(.6, .25, .15))]
        out[body] = no[base]
        if r > 1.7:
            out[body & ~sh(body, 1, 0)] = no[top]; out[body & ~sh(body, -1, 0)] = no[foot]
            out[sh(body, 1, 0) & ~body] = no['#231d1f']                                         # its shadow, below it
    S = was
    return out
