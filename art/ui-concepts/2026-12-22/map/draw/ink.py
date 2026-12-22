"""Ink and wash: the pens the Hearthrise region maps are drawn with. One art px a chart unit (src/data/hunt-chart.js), shown at whole
scales only. Every random choice comes from a named seed, so a redraw is the same sheet."""
import math, random
import numpy as np
from PIL import Image

PAD, W, H = 24, 568, 478       # the sheet being drawn, and where its chart begins: regions.py sets them for each size
hx = lambda c: tuple(int(c[i:i + 2], 16) for i in (1, 3, 5))
# ink and bone are the game's own ramps (art/world/palette.json earth, bone); the washes are those ramps let down on parchment (hea: cloth, cob: water)
C = {k: hx(v) for k, v in dict(
    ink0='#2a1c14', ink1='#3d2a1d', ink2='#553a26', ink3='#6e4c30', ink4='#8a6440', ink5='#a88457',
    pap0='#b39c70', pap1='#c0aa7e', pap2='#c9b488', pap3='#d0bc92', pap4='#d7c59c', pap5='#e0d0aa', bone='#e9dfc2',
    leaf0='#2f3a22', leaf1='#46532c', leaf2='#5f6c38', leaf3='#7c8648', leaf4='#9a9f5e',
    pine0='#27352a', pine1='#3a4d38', pine2='#52674a', pine3='#6f8260',
    wat0='#3b5866', wat1='#567682', wat2='#75929a', wat3='#94aaa6', wat4='#b4c0b0',
    sto0='#5b5045', sto1='#7a6d5b', sto2='#998b72', sto3='#b8a987', sto4='#d9cba6',
    red0='#5e1a1f', red1='#8a2a1e', red2='#ab4a30', och0='#8f6a30', och1='#b98f48', och2='#d6b468',
    ash0='#4a433c', ash1='#6d6457', ash2='#958a76', cop0='#7d4a2a', cop1='#a4683c', cop2='#c48d58',
    ice1='#8fb3bd', ice2='#b9d2d2', ice3='#dfeae2', hea0='#6b4a55', hea1='#8f6a70', hea2='#ab8a86', dun='#ba9d66', fen='#aaa56e', moor='#b59d85', cold='#bfc0a8', soot='#a08f72', snow='#f3efdf', cob0='#3f6274', cob1='#6d93a0', fire1='#d4702c', fire2='#f0b04a').items()}


class Sheet:
    """An RGBA drawing. px() is the only way ink reaches it."""
    def __init__(s):
        s.w, s.h, s.off = W, H, PAD
        s.a = np.zeros((H, W, 4), np.uint8)

    def px(s, x, y, c, over=True):
        x, y = int(math.floor(x)) + s.off, int(math.floor(y)) + s.off
        if 0 <= x < s.w and 0 <= y < s.h and (over or not s.a[y, x, 3]): s.a[y, x] = (*C[c], 255)

    def rect(s, x, y, w, h, c):
        for j in range(h):
            for i in range(w): s.px(x + i, y + j, c)

    def line(s, x0, y0, x1, y1, c, dash=None):
        n = int(max(abs(x1 - x0), abs(y1 - y0), 1))
        for i in range(n + 1):
            if dash and (i % sum(dash)) >= dash[0]: continue
            s.px(round(x0 + (x1 - x0) * i / n), round(y0 + (y1 - y0) * i / n), c)

    def poly(s, pts, c):
        ys = [p[1] for p in pts]
        for y in range(int(min(ys)), int(max(ys)) + 1):
            xs = []
            for (ax, ay), (bx, by) in zip(pts, pts[1:] + pts[:1]):
                if (ay <= y + .5) != (by <= y + .5): xs.append(ax + (y + .5 - ay) * (bx - ax) / (by - ay))
            xs.sort()
            for a, b in zip(xs[::2], xs[1::2]):
                for x in range(math.ceil(a - .5), math.floor(b - .5) + 1): s.px(x, y, c)

    def rows(s, x, y, art, key):
        """Hand-set pixels: one string a row, '.' is bare paper."""
        for j, r in enumerate(art):
            for i, ch in enumerate(r):
                if ch in key: s.px(x + i, y + j, key[ch])

    def image(s): return Image.fromarray(s.a, 'RGBA')


def spline(pts, step=1.0):
    """Catmull-Rom through pts, resampled to about `step` units. Rows of x, y, arc length."""
    P = [np.array(p[:2], float) for p in pts]; P = [2 * P[0] - P[1]] + P + [2 * P[-1] - P[-2]]
    out = []
    for i in range(1, len(P) - 2):
        n = max(2, int(np.linalg.norm(P[i + 1] - P[i]) / step))
        for k in range(n):
            t = k / n
            out.append(.5 * (2 * P[i] + (P[i + 1] - P[i - 1]) * t + (2 * P[i - 1] - 5 * P[i] + 4 * P[i + 1] - P[i + 2]) * t * t
                             + (3 * P[i] - P[i - 1] - 3 * P[i + 1] + P[i + 2]) * t ** 3))
    out.append(P[-2]); q = np.array(out)
    return np.column_stack([q, np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]])


def wander(pts, amp, seed, every=16):
    """The same course with a hand's wobble: small sideways bends every few units, none at the ends."""
    r = random.Random(seed); q = spline(pts); n = max(2, int(q[-1, 2] / every)); out = []
    for i in range(n + 1):
        k = min(len(q) - 1, int(i * (len(q) - 1) / n)); a, b = q[max(0, k - 2)], q[min(len(q) - 1, k + 2)]
        dx, dy = b[0] - a[0], b[1] - a[1]; L = math.hypot(dx, dy) or 1; o = 0 if i in (0, n) else r.uniform(-amp, amp)
        out.append((q[k, 0] - dy / L * o, q[k, 1] + dx / L * o))
    return out


def field(q):
    """Distance of every px to the course q, its arc length there and the side it lies on."""
    yy, xx = np.mgrid[0:H, 0:W]; xx = xx + .5 - PAD; yy = yy + .5 - PAD
    best = np.full((H, W), 1e9, np.float32); idx = np.zeros((H, W), np.int32)
    for i in range(0, len(q)):
        x0, x1 = int(max(0, q[i, 0] + PAD - 16)), int(min(W, q[i, 0] + PAD + 17)); y0, y1 = int(max(0, q[i, 1] + PAD - 16)), int(min(H, q[i, 1] + PAD + 17))
        if x0 >= x1 or y0 >= y1: continue
        d = (xx[y0:y1, x0:x1] - q[i, 0]) ** 2 + (yy[y0:y1, x0:x1] - q[i, 1]) ** 2
        m = d < best[y0:y1, x0:x1]; best[y0:y1, x0:x1][m] = d[m]; idx[y0:y1, x0:x1][m] = i
    t = np.gradient(q[:, :2], axis=0)[idx]
    side = np.sign(t[..., 0] * (yy - q[idx, 1]) - t[..., 1] * (xx - q[idx, 0]))
    return np.sqrt(best), q[idx, 2], side


def put(s, mask, c): s.a[mask] = (*C[c], 255)


def noise(w, h, cell, seed):
    """Smooth value noise, 0 to 1."""
    r = np.random.default_rng(seed); gw, gh = w // cell + 3, h // cell + 3; g = r.random((gh, gw))
    y, x = np.mgrid[0:h, 0:w] / cell; i, j = y.astype(int), x.astype(int); fy, fx = y - i, x - j
    fy, fx = fy * fy * (3 - 2 * fy), fx * fx * (3 - 2 * fx)
    return (g[i, j] * (1 - fx) + g[i, j + 1] * fx) * (1 - fy) + (g[i + 1, j] * (1 - fx) + g[i + 1, j + 1] * fx) * fy


BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16


# ---------------------------------------------------------------- water and roads
def river(s, pts, w0, w1, seed, amp=2.2):
    """A river from half-width w0 at its rise to w1: ink on both banks (heavier on the shaded one), a pale middle, broken current lines."""
    q = spline(wander(pts, amp, seed)); d, L, side = field(q); T = L / q[-1, 2]
    n = noise(W, H, 9, seed); w = w0 + (w1 - w0) * np.clip(T * 1.15, 0, 1) + (n - .5) * 1.3 * np.clip(w1, 0, 1.6)
    lo, r = side > 0, np.random.default_rng(seed)
    bank = (d >= w) & (d < w + 1.05)
    put(s, bank, 'wat0'); put(s, (d >= w + 1.05) & (d < w + 2.3) & ((L.astype(int) // 3 + side.astype(int)) % 4 == 0), 'pap1')
    put(s, d < w, 'wat2'); put(s, (d < w) & (d > w - 1.1) & lo, 'wat1'); put(s, (d < w - 1.3) & ~lo, 'wat3')
    put(s, (d < w - 1.2) & (d > w - 2.2) & (((L + n * 14).astype(int) % 13) < 6), 'wat4')
    return q


def pool(s, x, y, rx, ry, seed, shore='wat0'):
    n = noise(W, H, 7, seed); yy, xx = np.mgrid[0:H, 0:W]
    d = np.sqrt(((xx - PAD - x) / rx) ** 2 + ((yy - PAD - y) / ry) ** 2) + (n - .5) * .42; e = 1.2 / min(rx, ry)
    put(s, (d < 1 + e) & (d >= 1), shore); put(s, d < 1, 'wat2'); put(s, (d < 1) & (d > 1 - 1.6 * e) & (yy - PAD < y), 'wat1')
    put(s, (d < .8) & ((yy + 0) % 4 == 0) & (((xx + yy * 5) % 17) < 8), 'wat4')
    return np.array([(x + rx * f * math.cos(a / 8), y + ry * f * math.sin(a / 8)) for a in range(50) for f in (.2, .6, 1)])


def road(s, pts, seed, half=1.7, amp=1.6):
    """A made road: a trodden pale way between two broken ink edges."""
    q = spline(wander(pts, amp, seed)); d, L, side = field(q); n = noise(W, H, 5, seed)
    put(s, d < half, 'pap5'); put(s, (d < half) & (n > .62), 'pap4')
    e = (d >= half) & (d < half + 1); gap = ((L + n * 9).astype(int) + (side > 0) * 5) % 11
    put(s, e & (gap < 8), 'ink4'); put(s, e & (gap < 7) & (side > 0), 'ink3')
    return q


def path(s, pts, seed, amp=1.8, c='ink3'):
    """A footpath: short uneven strokes of the pen."""
    q = spline(wander(pts, amp, seed), .5); r = random.Random(seed); L = 0
    while L < q[-1, 2]:
        n = r.choice((2, 3, 3, 4)); seg = q[(q[:, 2] >= L) & (q[:, 2] < L + n)]
        for p in seg: s.px(p[0], p[1], c)
        L += n + r.choice((2, 2, 3))
    return q


# ---------------------------------------------------------------- trees: a crown is a few blobs lit from the upper left
def crown(s, blobs, ramp, seed, ink='ink1'):
    r = random.Random(seed); x0 = int(min(b[0] - b[2] for b in blobs)) - 1; x1 = int(max(b[0] + b[2] for b in blobs)) + 2
    y0 = int(min(b[1] - b[2] for b in blobs)) - 1; y1 = int(max(b[1] + b[2] for b in blobs)) + 2
    inn = lambda x, y: any((x - bx) ** 2 + (y - by) ** 2 <= br * br + .4 for bx, by, br in blobs)
    for y in range(y0, y1):
        for x in range(x0, x1):
            if not inn(x, y): continue
            if not (inn(x + 1, y) and inn(x, y + 1)): s.px(x, y, ink); continue
            if not (inn(x - 1, y) and inn(x, y - 1)): s.px(x, y, ramp[0]); continue
            v = max((br - math.hypot(x - bx + br * .42, y - by + br * .5)) / br for bx, by, br in blobs) + r.uniform(-.1, .1)
            s.px(x, y, ramp[3] if v > .55 else ramp[2] if v > .2 else ramp[1])


LEAF, OLIVE, PINE = ('leaf0', 'leaf1', 'leaf2', 'leaf3'), ('leaf1', 'leaf2', 'leaf3', 'leaf4'), ('pine0', 'pine1', 'pine2', 'pine3')
RUST = ('ink3', 'och0', 'och1', 'och2')


def shade(s, x, y, w):
    for i in range(-w, w + 1): s.px(x + i + 1, y, 'pap0' if abs(i) < w else 'pap1')


def oak(s, x, y, seed, k=1.0, ramp=LEAF):
    r = random.Random(seed); R = r.uniform(2.7, 3.5) * k; shade(s, x, y, int(R)); base = y - 3
    for j in range(4): s.px(x, y - j, 'ink1'); s.px(x + 1, y - j, 'ink2')
    s.px(x - 1, y, 'ink2'); b = [(x + r.uniform(-.6, .6), base - R * 1.15, R)]
    for a in (-1, 1): b.append((x + .5 + a * R * r.uniform(.55, .85), base - R * r.uniform(.62, 1.0), R * r.uniform(.6, .74)))
    if r.random() < .7: b.append((x + r.uniform(-1.4, 1.4) * k, base - R * 1.75, R * r.uniform(.6, .72)))
    crown(s, b, ramp, seed)


def poplar(s, x, y, seed, k=1.0, ramp=OLIVE):
    r = random.Random(seed); h = r.randint(9, 12) * k; shade(s, x, y, 1); s.px(x, y, 'ink1'); s.px(x, y - 1, 'ink1')
    crown(s, [(x, y - 2 - h * t, w * k ** .5) for t, w in ((.12, 1.5), (.28, 2.2), (.45, 2.3), (.62, 1.8), (.78, 1.3), (.92, .7))], ramp, seed)


def pine(s, x, y, seed, k=1.0, ramp=PINE):
    r = random.Random(seed); h = int(r.randint(8, 12) * k); shade(s, x, y, 2); s.px(x, y, 'ink1'); s.px(x, y - 1, 'ink1')
    for j in range(h):
        t = 1 - j / h; w = t * h * .36; w = w * (.62 + .38 * ((h - j) % 3) / 2) if j < h - 2 else 0; w = int(round(w)); yy = y - 2 - j
        for i in range(-w, w + 1): s.px(x + i, yy, 'ink1' if abs(i) == w and w else ramp[3] if i < -w * .25 and (i + j) % 2 else ramp[2] if i <= 0 else ramp[1])
        if not w: s.px(x, yy, 'ink1')


def dead(s, x, y, seed, k=1.0, c='ink1'):
    r = random.Random(seed); h = int(r.randint(6, 9) * k); lean = r.choice((-1, 0, 1))
    for j in range(h): s.px(x + lean * (j // 4), y - j, c)
    for a in (-1, 1):
        j0 = r.randint(2, max(2, h - 3))
        for i in range(1, r.randint(3, 4)): s.px(x + lean * (j0 // 4) + a * i, y - j0 - i // (1 if r.random() < .6 else 2), c)


def bush(s, x, y, seed, ramp=OLIVE):
    r = random.Random(seed); crown(s, [(x - 1.4, y - 1.2, 1.7), (x + 1.2, y - 1.5, r.uniform(1.6, 2.1))], ramp, seed)


def tuft(s, x, y, c='leaf2'):
    s.px(x - 1, y - 1, c); s.px(x, y, c); s.px(x + 1, y - 2, c); s.px(x + 1, y - 1, c)


def reed(s, x, y, seed):
    r = random.Random(seed)
    for i in (-2, 0, 2, 3):
        h = r.randint(2, 5)
        for j in range(h): s.px(x + i, y - j, 'leaf1')
        if r.random() < .5: s.px(x + i, y - h, 'cop0')


# ---------------------------------------------------------------- high ground
def peak(s, x, y, w, h, seed, snow=False, ramp=('sto1', 'sto2', 'sto3', 'sto4')):
    """A mountain in the old manner: one to three summits on a broken outline, west faces lit, east faces laid in with hatching down the slope."""
    r = random.Random(seed); lean = r.uniform(-.2, .2) * w; S = [(x + lean, h)]
    if w > 34:
        for a in r.sample((-1, 1), r.choice((1, 1, 2))): S.append((x + lean + a * w * r.uniform(.16, .27), h * r.uniform(.52, .8)))
    x0, x1 = round(x - w / 2), round(x + w / 2); jig = [0]
    for _ in range(x1 - x0 + 1): jig.append(max(-1.6, min(1.6, jig[-1] + r.choice((-.8, -.4, 0, .4, .8)))))
    def top(xx, sx, sh):
        reach = (sx - x0 + 1) if xx < sx else (x1 - sx + 1); reach *= sh / h if sh < h else 1; t = abs(xx - sx) / max(1, reach); return sh * max(0, 1 - t) ** 1.18
    prof = {}
    for xx in range(x0, x1 + 1):
        e, own = max((top(xx, sx, sh), i) for i, (sx, sh) in enumerate(S)); prof[xx] = (max(0, e + jig[xx - x0] * min(1, e / 5)), own)
    ribs = {i: [sx, 0] for i, (sx, sh) in enumerate(S)}
    for yy in range(int(y - h) - 2, int(y) + 1):
        for i, (sx, sh) in enumerate(S):
            if yy > y - sh: ribs[i][1] = max(-3, min(5, ribs[i][1] + r.choice((-1, 0, 0, 1, 1)) * .8)); ribs[i][0] = sx + ribs[i][1] + (yy - y + sh) * .1
        for xx in range(x0, x1 + 1):
            e, own = prof[xx]; ty = y - e
            if yy < ty: continue
            f = (yy - (y - S[own][1])) / S[own][1]; low = (y - yy) / h
            if low < .2 and BAYER[yy % 4, xx % 4] < (.2 - low) * 4.6: continue
            lit = xx < ribs[own][0]
            if lit: c = ramp[3] if ribs[own][0] - xx > 2 + f * 4 else ramp[2]
            else: c = ramp[1] if round(xx - yy * .5) % 3 == 0 else ramp[2] if f < .72 else ramp[3]
            if snow and own == 0 and f < .34 + .1 * ((xx * 5 + seed) % 3): c = 'snow' if lit else 'ice2' if (xx + yy) % 3 else 'ice1'
            s.px(xx, yy, c)
            if abs(xx - ribs[own][0]) < .6 and f < .74: s.px(xx, yy, 'ink2' if f < .45 else 'ink3')
    last = None
    for xx in range(x0, x1 + 1):
        ty = round(y - prof[xx][0]); a = ty if last is None else last
        for yy in range(min(a, ty), max(a, ty) + 1):
            s.px(xx if ty <= a else xx - 1, yy, 'ink4' if y - yy < 3 else 'ink1' if ty > a else 'ink2')
        last = ty
    for _ in range(int(w / 9)):  # gullies on the lit side
        gx = r.uniform(x0 + w * .15, x + lean - 2); e = prof.get(round(gx), (0, 0))[0]
        for j in range(r.randint(3, 6)):
            if e > 9: s.px(gx - j * .35, y - e * r.uniform(.42, .5) + j, 'sto2')


def hill(s, x, y, w, h, seed, ramp=('sto2', 'sto3', 'sto4'), ink='ink3'):
    """A round hill: one arc of the pen and short strokes round its shoulder."""
    r = random.Random(seed)
    for xx in range(int(-w / 2), int(w / 2) + 1):
        t = xx / (w / 2); e = h * max(0, 1 - abs(t) ** 2.2) ** .75; top = round(y - e)
        for yy in range(top, round(y - e * .12) + 1):
            f = (yy - top) / (e + .01)
            if f > .5 and BAYER[yy % 4, (x + xx) % 4 if isinstance(x, int) else xx % 4] < (f - .5) * 2.2: continue
            s.px(x + xx, yy, ramp[2] if t < .1 else ramp[1] if t < .5 else ramp[0] if (xx + yy) % 2 else ramp[1])
        s.px(x + xx, top, ink)
    for i in range(int(w / 5)):
        t = r.uniform(.05, .8); xx = t * w / 2; e = h * (1 - t ** 2.2) ** .75
        for j in range(r.randint(2, 4)): s.px(x + xx + j * .5, y - e + 2 + j, ink)


def fell(s, x, y, w, h, seed, ramp=('sto2', 'sto3', 'pap3'), cap=('hea1', 'moor')):
    """A moorland fell: a long uneven back, steep on one side, heather along the top, a broken crag under the brow, strokes running down the slope."""
    r = random.Random(seed); lean = r.choice((-1, 1)) * r.uniform(.12, .42); x0, x1 = round(x - w / 2), round(x + w / 2); jig = 0; prof = {}; knoll = lean + r.choice((-1, 1)) * r.uniform(.45, .7); a0 = r.uniform(0, 6)
    def side(t, c, p): return max(0, 1 - ((c - t) / (1 + c) if t < c else (t - c) / (1 - c))) ** p
    for xx in range(x0, x1 + 1):
        t = (xx - x) / (w / 2); jig = max(-1.6, min(1.6, jig + r.choice((-.6, 0, 0, .6)))); e = max(side(t, lean, .8), .62 * side(t, max(-.8, min(.8, knoll)), .6)); prof[xx] = max(0, h * e + jig * min(1, e * 3))
    for xx in range(x0, x1 + 1):
        e = prof[xx]; top = round(y - e); t = (xx - x) / (w / 2); lit = t < lean + .06
        for yy in range(top, round(y) + 1):
            up = (y - yy) / h; d = yy - top
            if up < .42 and BAYER[yy % 4, xx % 4] < (.42 - up) * 2.6: continue
            c = ramp[2] if lit else ramp[0] if round(xx - yy * .8) % 4 == 0 else ramp[1]
            if d < h * .4 and BAYER[yy % 4, xx % 4] < .85 - d / h * 2.2: c = cap[1] if lit else cap[0]
            s.px(xx, yy, c)
        s.px(xx, top, 'ink2' if e > 4 else 'ink4')
        yy = round(y - e * .62 + math.sin(xx / 7 + a0) * 1.5)
        if e > h * .5 and math.sin(xx / 9 + a0 * 2) > .1:
            s.px(xx, yy, 'ink3'); n = 2 + (xx * 7 + seed) % 3
            for k in range(1, n): s.px(xx, yy + k, 'ink4' if (xx * 3 + seed) % 5 == 0 else 'sto4')
    for _ in range(int(w / 9)):
        xx = r.randint(x0 + 3, x1 - 3); e = prof[xx]; n = r.randint(3, 6)
        if e > 7: [s.px(xx + (k // 3 if xx > x else -(k // 3)), y - e * .5 + k, 'ink4') for k in range(n)]


def crag(s, x, y, w, h, seed):
    """Bare rock standing up out of the ground: broken steps to a split top, lit from the west."""
    r = random.Random(seed); n = max(3, round(w / 6)); cols = []; m = r.randint(max(1, n // 2 - 1), n // 2)
    for i in range(n): cols.append(h * (1 if i == m else max(.22, 1 - abs(i - m) / (n * .62)) * r.uniform(.7, .98)))
    for i in sorted(range(n), key=lambda i: -cols[i]):
        a, b, e = round(x - w / 2 + i * w / n), round(x - w / 2 + (i + 1) * w / n), cols[i]; apex = r.uniform(.25, .6); foot = abs(i - m) * 1.2 + r.uniform(0, 2)
        for xx in range(a, b + 1):
            top = round(y - e + abs((xx - a) / max(1, b - a) - apex) * w / n * 1.5 + r.choice((0, 0, 1)))
            for yy in range(top, round(y + foot) + 1):
                f = (xx - a) / max(1, b - a); f += .12 * math.sin(yy / 3 + i); c = 'pap5' if f < .35 and i <= m else 'sto4' if f < .5 and i <= m else 'sto3' if i <= m else 'sto2' if (xx * 2 + yy) % 5 > 1 else 'sto1'
                if yy > y + foot - 4 and BAYER[yy % 4, xx % 4] < (yy - y - foot + 4) * .22: continue
                s.px(xx, yy, c)
            s.px(xx, top, 'ink1'); s.px(xx, top + 1, 'bone' if i <= m else 'sto3')
        for k in range(int(e * .8)): s.px(b, y - e + 1 + k, 'ink2' if k % 5 else 'ink4')
        for k in range(int(e * .9)): s.px(a, y - e + 1 + k, 'ink1') if i == 0 or cols[i - 1] < e - k else None
        for k in range(int(e / 9)): yy = y - e + 5 + k * 8 + r.randint(0, 3); [s.px(a + 1 + q, yy + q // 3, 'ink4') for q in range(r.randint(2, 4))]


def gorge(s, q, i0, i1, half, seed):
    """Steep banks either side of a river's course q, from its point i0 to i1: a lip and strokes down to the water."""
    r = random.Random(seed)
    for sg in (-1, 1):
        for i in range(i0, i1):
            t = (i - i0) / (i1 - i0); w = half * min(1, 5 * t, 5 * (1 - t)) + math.sin(i / 6 + sg) * 1.5; x, y = q[i][0] + sg * (w + 4), q[i][1]
            s.px(x, y, 'ink2'); s.px(x + sg, y, 'ink3' if i % 3 else 'ink2')
            if i % 2 == 0: n = int(w * r.uniform(.4, .9)); [s.px(x - sg * k, y + k * .4, ('ink4' if sg < 0 else 'ink3') if k < n - 1 else 'sto2') for k in range(1, n)]
            else: [s.px(x - sg * k, y + k * .4, 'sto4' if sg > 0 else 'sto3') for k in range(1, int(w))]


def fall(s, x, y, h, w=5):
    """A waterfall over a lip: pale strands and the spray at its foot."""
    for i in range(w):
        for j in range(h): s.px(x + i, y + j, 'bone' if (i * 3 + j) % 5 < 2 else 'wat4' if i % 2 else 'wat3')
    for j in range(h): s.px(x - 1, y + j, 'ink2'); s.px(x + w, y + j, 'ink1')
    for i in range(-3, w + 3): s.px(x + i, y + h + (i % 2), 'bone' if i % 3 else 'wat4')


def wash(s, spots, c, seed, k=.5, cell=26):
    """A thin color over open ground, thinning at its edge: spots are (x, y, rx, ry) in px. Laid before anything is drawn on it."""
    n = noise(W, H, cell, seed) * .7 + noise(W, H, 9, seed + 1) * .3; yy, xx = np.mgrid[0:H, 0:W]; v = np.full((H, W), -9.)
    for x, y, rx, ry in spots: v = np.maximum(v, 1 - np.hypot((xx - PAD - x) / rx, (yy - PAD - y) / ry))
    put(s, BAYER[yy % 4, xx % 4] < np.clip(v * 1.6 + (n - .5) * 1.3, 0, 1) * k, c)


def cliff(s, pts, h, seed):
    """A scarp: a hard lip and strokes falling from it."""
    q = spline(wander(pts, 1.4, seed)); r = random.Random(seed)
    for p in q:
        s.px(p[0], p[1], 'ink2'); n = r.randint(h // 2, h)
        for j in range(1, n): s.px(p[0], p[1] + j, 'sto4' if int(p[0]) % 3 else ('ink4' if j < n - 2 else 'sto2'))


def scree(s, x, y, w, h, n, seed):
    r = random.Random(seed)
    for _ in range(n):
        a, b = x + r.gauss(0, w / 2), y + r.gauss(0, h / 2)
        if r.random() < .35: s.rows(a, b, [".o.", "olo", "ooo"], {'o': 'ink3', 'l': 'sto4'})
        elif r.random() < .5: s.px(a, b, 'ink3'); s.px(a + 1, b, 'sto2')
        else: s.px(a, b, 'ink4')


# ---------------------------------------------------------------- what people built
def cottage(s, x, y, seed, roof=('red1', 'red2', 'red0')):
    r = random.Random(seed); w = r.choice((5, 6, 7)); f = r.random() < .5
    for j in range(3):
        for i in range(w): s.px(x + i, y - j, 'bone' if i < w - 2 else 'pap3')
    for j in range(3):
        for i in range(-1 + j, w + 1 - (j if f else j // 2)): s.px(x + i, y - 3 - j, roof[1] if (i + j) % 3 else roof[0])
    for j in range(3): s.px(x - 1, y - j, 'ink2'); s.px(x + w, y - j, 'ink1')
    for i in range(-1, w + 1): s.px(x + i, y + 1, 'ink2')
    s.px(x - 2, y - 3, 'ink1'); s.px(x + w + 1, y - 3, 'ink1')
    for i in range(1, w): s.px(x + i, y - 6, 'ink1')
    s.px(x + w // 2, y, 'ink1'); s.px(x + w // 2, y - 1, 'ink1'); s.px(x + w - 2, y - 6, 'ink1'); s.px(x + w - 2, y - 7, 'ink1')
    return w


def crops(s, x, y, w, h, seed, kind=0):
    """A strip field: furrows leaning with the hand, a hedge of dots round it."""
    r = random.Random(seed); lean = r.choice((-.5, .5, .35)); a, b = [('och1', 'och2'), ('leaf3', 'pap2'), ('leaf2', 'leaf4'), ('ink5', 'pap2')][kind % 4]
    for j in range(h):
        x0 = x + (h - j) * lean + r.choice((0, 0, 1))
        for i in range(w): s.px(x0 + i, y + j, a if (j % 3 == 0 if kind % 2 else (i + j) % 3 == 0) else b if r.random() < .8 else 'pap3')
        s.px(x0 - 1, y + j, 'ink4' if j % 3 else 'ink3'); s.px(x0 + w, y + j, 'ink3' if j % 3 else 'ink4')
    for i in range(w):
        if i % 4: s.px(x + h * lean + i, y - 1, 'ink4'); s.px(x + i, y + h, 'ink3')


def bridge(s, x, y, w, seed=0, stone=True, rise=2):
    """A bridge seen from the south, x and y its middle: stone arches or trestles, over whatever runs under it."""
    x0 = x - w // 2
    for i in range(w):
        t = (i - w / 2 + .5) / (w / 2); e = round(rise * (1 - t * t)); yy = y - e
        s.px(x0 + i, yy - 2, 'ink1'); s.px(x0 + i, yy - 1, 'sto4' if stone else 'cop2'); s.px(x0 + i, yy, 'sto3' if stone else 'cop1')
        s.px(x0 + i, yy + 1, ('sto2' if i % 3 else 'ink3') if stone else 'cop0'); s.px(x0 + i, yy + 2, 'ink1')
        if stone and (i % 6 < 2): s.px(x0 + i, yy + 3, 'sto1'); s.px(x0 + i, yy + 4, 'ink1')
        if not stone and i % 5 == 1: [s.px(x0 + i, yy + k, 'ink1') for k in (3, 4, -3)]


def compass(s, x, y, R=21):
    """A plain rose: four long points, four short, a ring of ticks. North carries a flame."""
    for a in range(0, 360, 6):
        t = math.radians(a); s.px(round(x + R * .72 * math.sin(t)), round(y - R * .72 * math.cos(t)), 'ink4' if a % 30 else 'ink2')
    def pt(a, L, w, c0, c1):
        t = math.radians(a); ux, uy, vx, vy = math.sin(t), -math.cos(t), math.cos(t), math.sin(t)
        for k in range(int(L * 3) + 1):
            f = k / (L * 3); d = f * L; m = w * (1 - f) if f > .18 else w * f / .18
            for j in range(int(-m * 3), int(m * 3) + 1): e = j / 3; s.px(round(x + ux * d + vx * e), round(y + uy * d + vy * e), c0 if e < 0 else c1)
    for a in (45, 135, 225, 315): pt(a, R * .6, 2.2, 'pap5', 'ink4')
    for a in (0, 90, 180, 270): pt(a, R * .92, 2.8, 'bone', 'ink2')
    s.rows(x - 2, y - 2, [".ooo.", "obbbo", "obrbo", "obbbo", ".ooo."], {'o': 'ink1', 'b': 'bone', 'r': 'red1'})
    s.rows(x - 2, y - int(R * .92) - 8, ["..r..", ".rr..", ".rrr.", "rrfrr", "rfffr", ".rrr."], {'r': 'red1', 'f': 'och2'})


def smoke(s, x, y, h, seed, c=('pap0', 'ash2')):
    r = random.Random(seed); a = r.uniform(0, 6)
    for j in range(h):
        w = 1 + j / h * 2.4; cx = x + math.sin(a + j / 3.4) * (1 + j / h * 2) + j * .28
        for i in range(-int(w), int(w) + 1):
            if r.random() < 1 - j / h * .75: s.px(cx + i, y - j, c[1] if i > 0 and j < h * .6 else c[0], over=True)


# ---------------------------------------------------------------- the paper
def parchment(seed, w, h):
    """The skin the chart is drawn on: slow stains, a grain, old folds. The map cuts it to the window and wears its edges (world-map.js)."""
    n = noise(w, h, 90, seed) * .55 + noise(w, h, 34, seed + 1) * .3 + noise(w, h, 11, seed + 2) * .15; yy, xx = np.mgrid[0:h, 0:w]; v = 2.6 + (n - .5) * 3.6
    for at, ax in ((w // 3, xx), (2 * w // 3, xx), (h // 2, yy)): v -= (np.abs(ax - at) < 1) * .55; v += (ax - at == 1) * .5
    v = np.floor(v + BAYER[yy % 4, xx % 4] * .9).astype(int).clip(0, 4); ramp = np.array([C[k] for k in ('pap0', 'pap1', 'pap2', 'pap3', 'pap4')], np.uint8); a = ramp[v]; r = random.Random(seed)
    for _ in range(w * h // 520): a[r.randrange(h), r.randrange(w)] = C[r.choice(('pap1', 'pap0', 'pap4'))]
    return Image.fromarray(a, 'RGB')
