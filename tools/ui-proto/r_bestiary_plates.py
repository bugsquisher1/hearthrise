# Field-guide plates for R-bestiary (fix round 2, Dec 21). node-free: python3 tools/ui-proto/r_bestiary_plates.py
# A plate is a 128x100 art px picture, shown at whole scales only (1 art px = --ap). It is drawn FROM the creature's world sprite
# (its profile frame, or three-quarter for upright creatures), never a blown-up sprite:
#   1. crop the idle frame from the world atlas, snap to the palette
#   2. Scale2x (EPX) to double it: diagonals stay clean, no blur, no doubled stair steps
#   3. clean the tones: an isolated speck takes its neighbours' tone, and each ramp keeps at most four tones
#   4. light it from the top left: one tone up on the lit rim, one tone down on the shaded bottom-right band
#   5. a selective outline: darkest tone of the fill on the lit side, shadow black on the shaded side
#   6. set it on plate paper over a dithered ground shadow and a few engraved ground strokes, inside a double ink rule
# The ink plate (a creature not slain yet) is the same drawing hatched in four earth inks on the paper.
# This is a procedural stand-in that follows hand rules. A real illustrator pass is still needed for production.
import json
from PIL import Image
ROOT = '/home/user/hearthrise/'
P = json.load(open(ROOT + 'art/world/palette.json'))['ramps']
OUT = ROOT + 'docs/design/ui-overhaul/img/'
W = ROOT + 'assets/world/'
def c(h): h = h.lstrip('#'); return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), 255)
RAMPS = {k: [c(x) for x in v] for k, v in P.items()}
WHERE = {}
for k, v in RAMPS.items():
    for i, col in enumerate(v): WHERE.setdefault(col, (k, i))
ALL = list(WHERE)
T = (0, 0, 0, 0)
def snap(p): return min(ALL, key=lambda q: sum((q[i] - p[i]) ** 2 for i in range(3)))

def frame(mid, atlas, d):
    a = json.load(open(W + 'atlas-' + atlas + '.json')); s = a['sprites'][mid]; fw, fh = s['frame']
    x, y = s['anims']['idle']['dirs'][d][0][:2]
    im = Image.open(W + a['image']).convert('RGBA').crop((x, y, x + fw, y + fh))
    im.putdata([T if p[3] < 128 else snap(p) for p in im.getdata()])
    return im.crop(im.getbbox())

def epx(im):
    w, h = im.size; s = im.load(); o = Image.new('RGBA', (w * 2, h * 2), T); d = o.load()
    g = lambda x, y: s[x, y] if 0 <= x < w and 0 <= y < h else T
    for y in range(h):
        for x in range(w):
            P_ = s[x, y]; A, B, C, D = g(x, y - 1), g(x + 1, y), g(x - 1, y), g(x, y + 1)
            e = [P_] * 4
            if C == A and C != D and A != B: e[0] = A
            if A == B and A != C and B != D: e[1] = B
            if D == C and D != B and C != A: e[2] = C
            if B == D and B != A and D != C: e[3] = D
            d[2 * x, 2 * y], d[2 * x + 1, 2 * y], d[2 * x, 2 * y + 1], d[2 * x + 1, 2 * y + 1] = e
    return o

N4 = ((1, 0), (-1, 0), (0, 1), (0, -1)); N8 = N4 + ((1, 1), (-1, -1), (1, -1), (-1, 1))
def clean(im):
    w, h = im.size; s = im.load(); o = im.copy(); d = o.load()
    for y in range(h):
        for x in range(w):
            p = s[x, y]
            if p[3] == 0: continue
            nb = [s[x + dx, y + dy] for dx, dy in N8 if 0 <= x + dx < w and 0 <= y + dy < h and s[x + dx, y + dy][3]]
            if p not in nb and nb:
                same = [q for q in nb if WHERE[q][0] == WHERE[p][0]] or nb
                d[x, y] = max(set(same), key=same.count)
    # at most four tones a ramp: merge the rarest tone into its nearest used neighbour
    while True:
        cnt = {}
        for p in o.getdata():
            if p[3]: cnt[p] = cnt.get(p, 0) + 1
        byr = {}
        for p in cnt: byr.setdefault(WHERE[p][0], []).append(p)
        over = [r for r, ps in byr.items() if len(ps) > 4]
        if not over: return o
        r = over[0]; ps = byr[r]; rare = min(ps, key=lambda p: cnt[p])
        near = min((p for p in ps if p != rare), key=lambda p: abs(WHERE[p][1] - WHERE[rare][1]))
        o.putdata([near if p == rare else p for p in o.getdata()])

def light(im):
    w, h = im.size; s = im.load(); o = im.copy(); d = o.load()
    ins = lambda x, y: 0 <= x < w and 0 <= y < h and s[x, y][3] > 0
    step = lambda p, k: (lambda r, i: RAMPS[r][max(0, min(len(RAMPS[r]) - 1, i + k))])(*WHERE[p])
    for y in range(h):
        for x in range(w):
            p = s[x, y]
            if not p[3]: continue
            out = [not ins(x + dx, y + dy) for dx, dy in N4]   # right, left, down, up
            if any(out):
                # selective outline: lit side (up/left) in the fill's darkest tone, shaded side in shadow black
                d[x, y] = RAMPS['shadow'][0] if (out[0] or out[2]) else step(p, -9)
                if d[x, y] == RAMPS[WHERE[p][0]][0] and WHERE[p][0] in ('shadow',): d[x, y] = RAMPS['shadow'][0]
                continue
            if not ins(x - 2, y) or not ins(x, y - 2) or not ins(x - 1, y - 1): d[x, y] = step(p, +1)      # lit rim
            elif not ins(x + 3, y) or not ins(x, y + 3) or not ins(x + 2, y + 2): d[x, y] = step(p, -1)   # core shadow, bottom right
    return o

PAPER, PAPER2 = RAMPS['bone'][1], RAMPS['bone'][0]
E = RAMPS['earth']
def plate(fig, ground, size=(128, 100)):
    Wp, Hp = size; pl = Image.new('RGBA', size, PAPER); q = pl.load()
    # double ink rule: earth1 outer, a paper gap, earth3 inner; tanned corners
    for x in range(Wp):
        for y in (0, Hp - 1): q[x, y] = E[1]
        for y in (2, Hp - 3): q[x, y] = E[3]
    for y in range(Hp):
        for x in (0, Wp - 1): q[x, y] = E[1]
        for x in (2, Wp - 3): q[x, y] = E[3]
    for x in range(3, Wp - 3):
        for y in range(3, Hp - 3):
            if (x * 7 + y * 13) % 29 == 0 and (x + y) % 3 == 0: q[x, y] = PAPER2   # a sparse tooth, never a line
    fw, fh = fig.size
    gy = Hp - 14                                   # the ground line the feet stand on
    fx = (Wp - fw) // 2; fy = gy - fh + 2
    # ground shadow: a flat ellipse, solid core, dithered rim, offset right (light from the top left)
    cx, rx, ry = Wp // 2 + 4, int(fw * .46), 4
    for y in range(gy - ry, gy + ry + 1):
        for x in range(cx - rx, cx + rx + 1):
            v = ((x - cx) / rx) ** 2 + ((y - gy) / (ry + .5)) ** 2
            if v <= .55: q[x, y] = E[4]
            elif v <= 1 and (x + y) % 2 == 0: q[x, y] = E[5]
    # engraved ground strokes either side, and the scene's own bits
    for x0, L in ((cx - rx - 16, 9), (cx - rx - 5, 3), (cx + rx + 3, 4), (cx + rx + 9, 10)):
        for x in range(x0, x0 + L):
            if 4 <= x < Wp - 4: q[x, gy + 2] = E[3]
    for kind, x, y in ground:
        if kind == 'tuft':
            for dx, dy in ((0, 0), (1, -1), (2, 0), (3, -2), (4, 0), (2, -1)): q[x + dx, y + dy] = RAMPS['leaf'][3] if dy > -2 else RAMPS['leaf'][4]
            q[x + 1, y + 1] = RAMPS['leaf'][2]; q[x + 3, y + 1] = RAMPS['leaf'][2]
        if kind == 'stone':
            for dx in range(5):
                for dy in range(3): q[x + dx, y + dy] = RAMPS['stone'][3 if dy == 0 and dx < 3 else 2 if dy < 2 else 1]
            q[x, y] = PAPER; q[x + 4, y] = PAPER
    pl.alpha_composite(fig, (fx, fy))
    return pl

def ink(pl, fig_box):
    """The same plate drawn in ink: outline kept, light tones left as paper, mid tones hatched, darks cross-hatched."""
    o = pl.copy(); s = pl.load(); d = o.load(); x0, y0, x1, y1 = fig_box
    lum = lambda p: .3 * p[0] + .59 * p[1] + .11 * p[2]
    for y in range(pl.height):
        for x in range(pl.width):
            p = s[x, y]
            if p in (PAPER, PAPER2): continue
            if p in (E[1], E[3]) and (x <= 2 or y <= 2 or x >= pl.width - 3 or y >= pl.height - 3): continue
            if not (x0 <= x < x1 and y0 <= y < y1) or p in (E[3], E[4], E[5]) or WHERE[p][0] == 'leaf' or WHERE[p][0] == 'stone' and y > y1 - 6:
                # ground: shadow becomes horizontal ink lines, tufts and strokes become plain ink
                d[x, y] = E[2] if (p == E[4] and y % 2 == 0) or p in (E[3],) or WHERE[p][0] in ('leaf', 'stone') else PAPER
                continue
            edge = any(s[x + dx, y + dy] in (PAPER, PAPER2) for dx, dy in N4)
            L = lum(p)
            if edge or L < 45: d[x, y] = E[0]
            elif L < 90: d[x, y] = E[1] if (x + y) % 2 == 0 else (E[2] if (x - y) % 4 == 0 else PAPER)
            elif L < 140: d[x, y] = E[2] if (x + y) % 3 == 0 else PAPER
            else: d[x, y] = PAPER
    return o

def check(im, name):
    for p in im.getdata():
        assert p[3] in (0, 255), name + ' partial alpha'
        assert p[3] == 0 or p in WHERE, name + ' off-palette ' + str(p)

JOBS = [  # id, atlas, direction, ground bits (plate coords), also ink
    ('gray_wolf', 'forest', 'e', [('tuft', 12, 84), ('tuft', 108, 85)]),
    ('grayjaw', 'forest', 'e', [('tuft', 6, 84), ('tuft', 114, 84)]),
    ('cairn_wight', 'muster', 'se', [('stone', 30, 83), ('stone', 92, 84)]),
]
for mid, atlas, d, ground in JOBS:
    fr = frame(mid, atlas, d)
    fig = light(clean(clean(epx(fr))))
    if fig.width > 116: fig = light(clean(fr))   # too big to double: redrawn at its own size
    pl = plate(fig, ground)
    check(pl, mid); pl.save(OUT + 'r-bestiary-plate-' + mid + '.png')
    fx = (pl.width - fig.width) // 2; fy = pl.height - 14 - fig.height + 2
    ik = ink(pl, (fx, fy, fx + fig.width, fy + fig.height)); check(ik, mid + ' ink'); ik.save(OUT + 'r-bestiary-plate-' + mid + '-ink.png')
    print(mid, fr.size, '->', fig.size)

# the kill-mark trail's dotted rule beyond the company's place: 4x1 tile, two ink px then two clear (repeat-x)
dash = Image.new('RGBA', (4, 1), T)
for x in (0, 1): dash.putpixel((x, 0), E[2])
check(dash, 'dash'); dash.save(OUT + 'r-bestiary-dash.png')
