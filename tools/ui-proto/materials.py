# Hearth Ironwork material set (refinement pass, Dec 20).
# Every opaque pixel is a colour of art/world/palette.json (hr-world-56-v2). 1 image px = 1 art px.
# One light: top-left. Every shape is shaded by the same rule (shade()), so steel, iron, brass and
# parchment all agree on where the light comes from.
# Output: docs/design/ui-overhaul/img/m-*.png. Slice values are documented in MATERIALS.md.
import json, math
from PIL import Image

R = json.load(open('/home/user/hearthrise/art/world/palette.json'))['ramps']
def c(h): h = h.lstrip('#'); return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), 255)
SH = [c(x) for x in R['shadow']]; IR = [c(x) for x in R['iron']]; STL = [c(x) for x in R['steel']]
BR = [c(x) for x in R['bronze']]; EA = [c(x) for x in R['earth']]; BO = [c(x) for x in R['bone']]
ST = [c(x) for x in R['stone']]; GO = c(R['gold'][0]); TO = [c(x) for x in R['torch']]
LF = [c(x) for x in R['leaf']]; FR = [c(x) for x in R['frost']]; BL = [c(x) for x in R['blood']]
WA = [c(x) for x in R['water']]
K = SH[0]; T = (0, 0, 0, 0)
OUT = '/home/user/hearthrise/docs/design/ui-overhaul/img/'
ALLOWED = {c(h) for r in R.values() for h in r}

def save(im, name):
    for px in im.getdata():
        assert px[3] in (0, 255), name + ' has partial alpha'
        assert px[3] == 0 or px in ALLOWED, name + ' off-palette ' + str(px)
    im.save(OUT + name)

# ---------------------------------------------------------------- helpers
def bayer(x, y):
    m = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]
    return (m[y % 4][x % 4] + .5) / 16

def lowfreq(x, y, n, waves):
    # tileable low-frequency field in 0..1 (integer wave counts over the tile)
    v = 0
    for (kx, ky, ph, a) in waves:
        v += a * math.cos(2 * math.pi * (kx * x / n + ky * y / n) + ph)
    s = sum(w[3] for w in waves)
    return (v / s + 1) / 2

def shade(p, mask, ramp, wear=None, outline=True, cast=False, w=None, h=None):
    """Shade a set of pixels with the one top-left light.
    ramp = (dark, face, lit, hi): first lit ring hi, second lit ring lit, last dark ring dark, rest face.
    wear: list of (x,y) that get the worn highlight (gold) when they are on the lit edge."""
    inm = lambda x, y: (x, y) in mask
    for (x, y) in mask:
        lit1 = not inm(x - 1, y) or not inm(x, y - 1)
        lit2 = not inm(x - 2, y) or not inm(x, y - 2)
        dk = not inm(x + 1, y) or not inm(x, y + 1)
        col = ramp[1]
        if lit2: col = ramp[2]
        if lit1: col = ramp[3]
        if dk and not lit1: col = ramp[0]
        p[x, y] = col
    if wear:
        for (x, y) in wear:
            if (x, y) in mask: p[x, y] = GO
    if cast:
        for (x, y) in mask:
            for (a, b) in [(x + 1, y + 1)]:
                if not inm(a, b) and 0 <= a < w and 0 <= b < h: p[a, b] = K
    if outline:
        edge = set()
        for (x, y) in mask:
            for (a, b) in [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)]:
                if not inm(a, b): edge.add((a, b))
        for (a, b) in edge:
            if 0 <= a < w and 0 <= b < h: p[a, b] = K

def rivet(p, x, y, ramp):
    # 2x2 dome, lit top-left, its own dark rim at bottom-right (ramp: dark, face, lit, hi)
    p[x, y] = ramp[3]; p[x + 1, y] = ramp[2]; p[x, y + 1] = ramp[2]; p[x + 1, y + 1] = ramp[0]
    for (a, b) in [(x + 2, y), (x + 2, y + 1), (x, y + 2), (x + 1, y + 2), (x + 2, y + 2), (x - 1, y), (x, y - 1), (x - 1, y + 1), (x + 1, y - 1)]:
        p[a, b] = K

def band_frame(n, rows_tl, rows_br, fill=None, m=None):
    """rows_tl[d]/rows_br[d]: colour of ring d on the top+left / bottom+right sides."""
    m = m or n; im = Image.new('RGBA', (n, m), T); p = im.load(); t = len(rows_tl)
    for x in range(n):
        for y in range(m):
            dt, dl, db, dr = y, x, m - 1 - y, n - 1 - x
            d = min(dt, dl, db, dr)
            if d < t:
                S = {k for k, v in (('t', dt), ('l', dl), ('b', db), ('r', dr)) if v == d}
                tl = S <= {'t', 'l'}   # diagonals of the top-right and bottom-left corners take the dark side
                p[x, y] = rows_tl[d] if tl else rows_br[d]
            elif fill is not None:
                p[x, y] = fill
    return im, p

# ---------------------------------------------------------------- 1. forged steel window frame
# 48x48, slice 8, edges repeat. Ring order outside in: outline, outer chamfer, broad lit row, 3 face rows
# (hammered), inner chamfer, inner outline. Corners are mitred with a forge weld along the diagonal.
N = 80; B = 8
tl = [K, STL[2], STL[1], STL[0], STL[0], STL[0], IR[0], K]
br = [K, IR[0], STL[0], STL[0], STL[0], STL[0], STL[1], K]
im, p = band_frame(N, tl, br)
def dent(x, y, size, horiz):
    # a hammer mark: the cut's top/left wall in shadow, its bottom/right lip catching the light.
    # size 1: a pick, 2: a blow, 3: a long peen stroke
    for i in range(size):
        a, b = (x + i, y) if horiz else (x, y + i)
        p[a, b] = IR[0]
        p[a + 1 if not horiz else a, b + 1 if horiz else b] = STL[1]
    if size > 1:
        a, b = (x + size, y + 1) if horiz else (x + 1, y + size)
        p[a, b] = STL[1]
# placed by hand along each 64 px edge (x/y 8..71), uneven spacing and depth, never mirrored between edges
TOP = [(11, 3, 2), (19, 5, 1), (30, 4, 3), (44, 3, 1), (52, 4, 2), (63, 5, 1), (68, 3, 2)]
BOT = [(9, 72, 1), (17, 73, 3), (33, 74, 1), (40, 72, 2), (55, 73, 1), (60, 74, 2)]
LEF = [(3, 13, 2), (5, 22, 1), (4, 34, 3), (3, 49, 1), (5, 56, 2), (4, 66, 1)]
RIG = [(74, 10, 1), (73, 18, 2), (75, 31, 1), (72, 41, 3), (74, 58, 2), (73, 69, 1)]
for (x, y, z) in TOP + BOT: dent(x, y, z, True)
for (x, y, z) in LEF + RIG: dent(x, y, z, False)
# a single bright catch on the outer chamfer of the top-left corner only (where the light lands)
p[2, 1] = STL[3]; p[3, 1] = STL[3]; p[1, 2] = STL[3]
# forge welds on the four mitres: bead pixels along the diagonal through the face rows
for (cx, cy, sx, sy) in [(0, 0, 1, 1), (N - 1, 0, -1, 1), (0, N - 1, 1, -1), (N - 1, N - 1, -1, -1)]:
    for d in range(2, 7):
        x, y = cx + sx * d, cy + sy * d
        p[x, y] = IR[0] if d % 2 == 0 else STL[1]
save(im, 'm-steel-frame.png')

# HUD plate: the same steel, a 5 px band, bolted at the corners (screen-edge plates hang from rivets). 24x24 slice 5
N = 24
tl = [K, STL[2], STL[0], IR[0], K]
br = [K, IR[0], STL[0], STL[1], K]
im, p = band_frame(N, tl, br)
for (x, y) in [(1, 1), (N - 4, 1), (1, N - 4), (N - 4, N - 4)]:
    for a in range(x, x + 3):
        for b in range(y, y + 3): p[a, b] = STL[0]
    rivet(p, x, y, (IR[0], STL[1], STL[2], STL[3]))
p[9, 2] = IR[0]; p[10, 3] = STL[1]
save(im, 'm-steel-plate.png')

# ---------------------------------------------------------------- 2. charcoal body tile
# 96x96 tile. Base shadow[1]. Large soft clouds of shadow[2] and a few of shadow[0], ordered-dithered
# (a hand pixel technique, no gradient), plus sparse long horizontal grain like soot-blackened board.
N = 128
im = Image.new('RGBA', (N, N), SH[1]); p = im.load()
import random
rng = random.Random(7)
# Charred board. Grain runs the long way in slow bands (the board's growth rings), a groove is a dark
# stroke with its lit lower lip one row below (the same top-left light as every other material).
# Sparse on purpose: at 2 px a stroke every few rows reads as a surface, more reads as noise.
band = lambda y: (math.sin(2 * math.pi * y / N * 2 + .6) + math.sin(2 * math.pi * y / N * 5 + 2.1) * .5) / 3 + .5
taken = set()
for y in range(0, N, 1):
    if rng.random() > .10 + band(y) * .32: continue
    x = rng.randrange(N)
    L = rng.choice([10, 14, 18, 24, 30, 38])
    cells = [((x + i) % N, y) for i in range(L)]
    if any(((a + dx) % N, (y + dy) % N) in taken for (a, _) in cells for dx in (-2, 0, 2) for dy in (-2, -1, 0, 1, 2)): continue
    for i, q in enumerate(cells):
        taken.add(q)
        if i == 0 or i == L - 1: continue                 # strokes taper: ends left as base
        p[q] = SH[0]
        if rng.random() < .35: p[(q[0], (y + 1) % N)] = SH[2]   # lit lip under part of the groove
# a few lighter rubbed spots where hands rest, 3-5 px, never a dot screen
for (x, y) in [(18, 40), (77, 12), (101, 87), (44, 110), (60, 64)]:
    for i in range(rng.choice([3, 4, 5])): p[((x + i) % N, y)] = SH[2]
save(im, 'm-charcoal.png')

# ---------------------------------------------------------------- 3. recessed iron
# well: 12x12 slice 4, stretch, fill. Cut into the surface: top/left wall in deep shadow (2 rows),
# bottom/right lip lit, floor iron[0].
im, p = band_frame(12, [K, K, SH[0], SH[1]], [IR[2], IR[1], IR[0], IR[0]], fill=IR[0])
p[0, 11] = SH[1]; p[11, 0] = SH[1]
save(im, 'm-iron-well.png')
# input field: the same cut with a darker floor so typed text reads at full contrast
im, p = band_frame(12, [K, K, SH[0], SH[0]], [IR[2], IR[1], SH[1], SH[1]], fill=SH[1])
save(im, 'm-input.png')
# bar track: 3 px cut, floor shadow[0]. 10x9 slice 3
im, p = band_frame(10, [K, K, SH[0]], [IR[1], SH[0], SH[0]], fill=SH[0], m=9)
save(im, 'm-bar-track.png')

# sockets 40x40 (32 art px item + 4 px wall), slice 4, fill. Rarity is an inlaid ring with a shape cue,
# so colour is never the only signal: uncommon ring; rare ring + corner notches; legendary double ring;
# mythic double ring + notches; unique brass ring with caps.
def socket(name, ring=None, double=False, notches=False, brass=False, sel=False):
    im, p = band_frame(16, [K, K, SH[0], SH[0]], [IR[2], IR[1], IR[0], IR[0]], fill=IR[0])
    if brass:
        for d in (2, 3):
            for i in range(d, 16 - d):
                for (a, b) in [(i, d), (d, i)]: p[a, b] = BR[3] if d == 2 else BR[1]
                for (a, b) in [(i, 15 - d), (15 - d, i)]: p[a, b] = BR[1] if d == 2 else BR[0]
        p[2, 2] = GO
    elif ring:
        lo, hi = ring
        for i in range(2, 14):
            p[i, 2] = lo; p[2, i] = lo; p[i, 13] = hi; p[13, i] = hi   # inlay in the cut: lit at bottom-right
        if double:
            for i in range(3, 13):
                p[i, 3] = lo; p[3, i] = lo; p[i, 12] = hi; p[12, i] = hi
        if notches:
            for (a, b) in [(2, 2), (13, 2), (2, 13), (13, 13)]: p[a, b] = K
    if sel:
        # selected: the one warm hearth-light accent in a grid, a brass rim lit by the fire
        for i in range(1, 15):
            p[i, 1] = TO[1]; p[1, i] = TO[1]; p[i, 14] = BR[2]; p[14, i] = BR[2]
    save(im, name)
socket('m-socket.png')
socket('m-socket-uncommon.png', (LF[4], LF[5]))
socket('m-socket-rare.png', (FR[0], FR[1]), notches=True)
socket('m-socket-legendary.png', (TO[0], TO[1]), double=True)
socket('m-socket-mythic.png', (BL[0], BL[1]), double=True, notches=True)
socket('m-socket-unique.png', brass=True)
socket('m-socket-selected.png', sel=True)

# ---------------------------------------------------------------- 4. aged brass
BRASS = (BR[0], BR[1], BR[2], BR[3])
def cap(name, flipx, flipy):
    # corner plate over a steel mitre: 18 px arms, 10 px wide (band 8 + 1 overhang each side),
    # the inner corner chamfered, the arm ends cut square, one rivet where it is bolted through.
    n = 20
    im = Image.new('RGBA', (n, n), T); p = im.load()
    mask = set()
    for x in range(0, 18):
        for y in range(0, 18):
            if (x <= 9 or y <= 9) and not (x > 9 and y > 9) and not (x + y < 2):
                mask.add((x, y))
    mask = {(x, y) for (x, y) in mask if not (x >= 10 and y == 9 and x > 15) and not (y >= 10 and x == 9 and y > 15)}
    mask |= {(10, 10), (11, 10), (10, 11)}                      # chamfer fillet at the inner corner
    def f(x, y): return ((n - 1 - x) if flipx else x, (n - 1 - y) if flipy else y)
    m2 = {(a + 1, b + 1) for (a, b) in mask}
    m2 = {f(x, y) for (x, y) in m2}
    wear = [f(3, 1), f(4, 1), f(1, 3), f(14, 1), f(1, 14)]
    shade(p, m2, BRASS, wear=wear, cast=True, w=n, h=n)
    a, b = f(5, 5)
    a = a - 1 if flipx else a; b = b - 1 if flipy else b
    rivet(p, a, b, (BR[0], BR[1], BR[2], BR[3]))
    save(im, name)
cap('m-cap-tl.png', False, False); cap('m-cap-tr.png', True, False)
cap('m-cap-bl.png', False, True); cap('m-cap-br.png', True, True)

def clip(name, flipx, flipy):
    # parchment clip: a brass triangle over the sheet's corner with one rivet. 12x12
    n = 12
    im = Image.new('RGBA', (n, n), T); p = im.load()
    mask = {(x, y) for x in range(1, 11) for y in range(1, 11) if x + y <= 11}
    def f(x, y): return ((n - 1 - x) if flipx else x, (n - 1 - y) if flipy else y)
    m2 = {f(x, y) for (x, y) in mask}
    shade(p, m2, BRASS, wear=[f(1, 2), f(2, 1)], cast=True, w=n, h=n)
    a, b = f(3, 3)
    rivet(p, a - (1 if flipx else 0), b - (1 if flipy else 0), (BR[0], BR[1], BR[2], BR[3]))
    save(im, name)
clip('m-clip-tl.png', False, False); clip('m-clip-tr.png', True, False)
clip('m-clip-bl.png', False, True); clip('m-clip-br.png', True, True)

# level medallion: a brass ring 22x22 around a recessed charcoal well (number goes on top in Cinzel)
n = 24
im = Image.new('RGBA', (n, n), T); p = im.load()
cx = cy = 11.5
ring = {(x, y) for x in range(n) for y in range(n) if 6.6 < math.hypot(x - cx, y - cy) <= 10.6}
well = {(x, y) for x in range(n) for y in range(n) if math.hypot(x - cx, y - cy) <= 6.6}
shade(p, ring, BRASS, wear=[(6, 3), (7, 2), (3, 7)], cast=True, w=n, h=n)
for (x, y) in well:
    # recessed: inner wall dark at top-left, lit at bottom-right
    d = math.hypot(x - cx, y - cy); ang = (x - cx) + (y - cy)
    p[x, y] = SH[1]
    if d > 5.4: p[x, y] = K if ang < 0 else BR[1]
    elif d > 4.4 and ang < -2: p[x, y] = SH[0]
save(im, 'm-medallion.png')

# rivets as loose parts (4x4): steel and brass
for name, rmp in [('m-rivet-steel.png', (IR[0], STL[1], STL[2], STL[3])), ('m-rivet-brass.png', BRASS)]:
    im = Image.new('RGBA', (4, 4), T); p = im.load(); rivet(p, 1, 1, rmp); p[0, 1] = T; p[1, 0] = T; p[0, 2] = T; p[2, 0] = T
    save(im, name)

# ---------------------------------------------------------------- 5. buttons
# primary: brass frame, gold face; the face's top row is torch light (the one hearth accent). 16x16 slice 4
im, p = band_frame(16, [K, BR[3], BR[2], TO[1]], [K, BR[0], BR[1], BR[3]], fill=GO)
for y in range(3, 13): p[3, y] = GO                 # left face edge stays gold, only the top row is lit
p[3, 3] = TO[1]; p[1, 1] = GO                       # a worn bright corner on the frame
save(im, 'm-btn-primary.png')
# hover: the face takes the torch light (the hand brings it nearer the fire)
im, p = band_frame(16, [K, BR[3], BR[2], TO[1]], [K, BR[0], BR[1], BR[3]], fill=TO[1])
for y in range(3, 13): p[3, y] = TO[1]
save(im, 'm-btn-primary-hover.png')
im, p = band_frame(16, [K, BR[0], BR[1], BR[2]], [K, BR[2], BR[3], BR[3]], fill=BR[3])
save(im, 'm-btn-primary-down.png')
im, p = band_frame(16, [K, IR[1], IR[0], SH[3]], [K, SH[0], IR[0], SH[3]], fill=SH[3])
save(im, 'm-btn-primary-off.png')
# secondary: a raised iron plate. 12x12 slice 3
im, p = band_frame(12, [K, IR[3], IR[2]], [K, SH[0], IR[0]], fill=IR[1])
save(im, 'm-btn-iron.png')
im, p = band_frame(12, [K, BO[0], IR[2]], [K, SH[0], IR[0]], fill=IR[1])
save(im, 'm-btn-iron-hover.png')
im, p = band_frame(12, [K, K, SH[0]], [K, IR[1], IR[0]], fill=IR[0])
save(im, 'm-btn-iron-down.png')
im, p = band_frame(12, [K, IR[0], IR[0]], [K, SH[0], SH[0]], fill=SH[2])
save(im, 'm-btn-iron-off.png')

# ---------------------------------------------------------------- 6. parchment
# Deckled edge (hand-made paper), not charred: these are records the household keeps with care, and a
# burnt edge would say damage or danger on every log. The edge is tanned by handling (earth ramp),
# the body has short fibres. 48x48 slice 10, edges repeat; the body tile is separate (m-parchment-tile).
N = 48; S = 10
prof = [0, 0, 0, 1, 1, 1, 1, 0, 0, 0, 0, 0, 2, 1, 1, 1, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 1, 2, 2, 1, 0, 0]  # 32-long, tiles
def depth_of(x, y):
    # inset of the deckle at this pixel, per edge
    e = []
    if y < S: e.append(('t', prof[(x - S) % 32] + 1))
    if y >= N - S: e.append(('b', prof[(x - S + 11) % 32] + 1))
    if x < S: e.append(('l', prof[(y - S + 5) % 32] + 1))
    if x >= N - S: e.append(('r', prof[(y - S + 19) % 32] + 1))
    return e
im = Image.new('RGBA', (N, N), T); p = im.load()
mask = set()
for x in range(N):
    for y in range(N):
        ok = True
        for (s, d) in depth_of(x, y):
            dist = {'t': y, 'b': N - 1 - y, 'l': x, 'r': N - 1 - x}[s]
            if dist < d: ok = False
        # rounded corners: cut a 2 px bevel
        for (ax, ay) in [(0, 0), (N - 1, 0), (0, N - 1), (N - 1, N - 1)]:
            if abs(x - ax) + abs(y - ay) < 5: ok = False
        if ok: mask.add((x, y))
for (x, y) in mask:
    inm = lambda a, b: (a, b) in mask
    # distance to the sheet edge (Chebyshev, capped)
    d = 9
    for r in range(1, 9):
        if any(not inm(x + dx, y + dy) for dx in range(-r, r + 1) for dy in (-r, r)) or \
           any(not inm(x + dx, y + dy) for dy in range(-r, r + 1) for dx in (-r, r)):
            d = r; break
    col = BO[0]
    tan = (math.sin((x + y * 1.7) * 2 * math.pi / 32) + math.sin((x * 2 - y) * 2 * math.pi / 48 + 1)) / 4 + .5  # 0..1, tiles
    if d == 1: col = EA[5] if tan > .45 else EA[6]             # the handled edge
    elif d == 2: col = EA[6] if bayer(x, y) < .35 + tan * .5 else BO[0]
    elif d == 3: col = EA[6] if bayer(x, y) < tan * .35 else BO[0]
    p[x, y] = col
# a hard drop shadow (bottom-right, 1 px), from the same light
for (x, y) in list(mask):
    for (a, b) in [(x + 1, y + 1)]:
        if (a, b) not in mask and 0 <= a < N and 0 <= b < N: p[a, b] = K
save(im, 'm-parchment.png')

# body tile 64x64: bone[0] base, faint lighter patches (dithered), hand-placed fibres
N = 64
im = Image.new('RGBA', (N, N), BO[0]); p = im.load()
W = [(1, 0, 1.1, 1), (0, 1, 2.2, .8), (1, 1, .4, .5), (2, 1, 3.0, .3)]
fib = [(3, 5, 4, 0), (17, 9, 3, 1), (40, 4, 5, 0), (55, 14, 3, 0), (9, 22, 3, 1), (29, 19, 4, 0), (47, 27, 4, 1),
       (6, 36, 5, 0), (22, 41, 3, 0), (37, 35, 3, 1), (58, 40, 4, 0), (13, 52, 4, 0), (31, 57, 5, 1), (49, 50, 3, 0),
       (61, 60, 3, 0)]
for i, (x, y, l, slope) in enumerate(fib):
    col = (BO[1], EA[6], BO[1], ST[4])[i % 4]
    for k in range(l):
        q = ((x + k) % N, (y + (k // 2 if slope else 0)) % N)
        p[q] = col
for (x, y) in [(12, 13), (34, 47), (52, 23), (20, 62)]: p[x, y] = BO[1]; p[(x + 1) % N, y] = BO[1]
save(im, 'm-parchment-tile.png')

# ---------------------------------------------------------------- 7. engraved rule (a groove in charcoal), 4x2 tile
im = Image.new('RGBA', (4, 2), K); p = im.load()
for x in range(4): p[x, 1] = SH[3]
save(im, 'm-rule.png')
print('materials ok')
