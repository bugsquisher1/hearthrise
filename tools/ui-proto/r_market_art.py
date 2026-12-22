# The Weighhouse's own objects for R-market (fix round 2, Dec 21). python3 tools/ui-proto/r_market_art.py
# Every opaque pixel is a palette colour (art/world/palette.json), alpha 0 or 255. 1 image px = 1 art px (--ap), whole scales only.
# One light from the top left. Output: docs/design/ui-overhaul/img/r-market-*.png
#   r-market-counter.png   32x12 tile, repeat-x: Aldous Pell's oak counter top, lit front edge, plank face with grain, shadowed lip
#   r-market-balance.png   60x40: the weighmaster's brass balance, standing on the counter (pillar, beam, chains, two pans, foot)
#   r-market-slate.png     24x24, 9-slice 6: a slate board in an oak frame, pegged at the corners (fill: flat slate)
#   r-market-haze.png      64x64 tile: rubbed chalk haze on the slate, a one-in-eight screen in broad patches, never a line
#   r-market-tally-1..5.png chalk tally marks: 1 to 4 upright strokes, 5 is four struck through (9 px tall)
#   r-market-yard.png      8x7 tile, repeat-x: the steelyard's brass bar, a notch every 8 px
#   r-market-poise.png     15x21: the steelyard's sliding brass weight on its hook (marks your ask)
#   r-market-hanger.png    9x12: the yard's iron hanger, where the steelyard hangs from the beam
import json, random
from PIL import Image
ROOT = '/home/user/hearthrise/'
P = json.load(open(ROOT + 'art/world/palette.json'))['ramps']
OUT = ROOT + 'docs/design/ui-overhaul/img/'
def c(h): h = h.lstrip('#'); return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), 255)
R = {k: [c(x) for x in v] for k, v in P.items()}
OK = {col for v in R.values() for col in v}
T = (0, 0, 0, 0)
E, B, S, I, ST, BO = R['earth'], R['bronze'], R['shadow'], R['iron'], R['stone'], R['bone']
def save(im, name):
    for p in im.getdata():
        assert p[3] in (0, 255) and (p[3] == 0 or p in OK), name + ' bad px ' + str(p)
    im.save(OUT + name)
def rect(im, x0, y0, x1, y1, col):
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            if 0 <= x < im.width and 0 <= y < im.height: im.putpixel((x, y), col)

# ---------------------------------------------------------------- the counter top (repeat-x)
ct = Image.new('RGBA', (32, 12), T)
for x in range(32):
    ct.putpixel((x, 0), S[0]); ct.putpixel((x, 1), E[6]); ct.putpixel((x, 2), E[5])
    for y in range(3, 9): ct.putpixel((x, y), E[3] if y < 6 else E[2])
    ct.putpixel((x, 9), E[1]); ct.putpixel((x, 10), S[0]); ct.putpixel((x, 11), S[1])
for x, y, L in ((2, 4, 7), (13, 5, 5), (21, 3, 8), (6, 7, 6), (17, 7, 4), (26, 6, 5)):   # grain runs, one tone down
    for i in range(L): ct.putpixel(((x + i) % 32, y), E[2] if y < 6 else E[1])
for x in (0, 16):                                                                     # plank joints
    for y in range(3, 9): ct.putpixel((x, y), E[1])
    ct.putpixel((x + 1, 3), E[4])
save(ct, 'r-market-counter.png')

# ---------------------------------------------------------------- the balance (56x40)
bal = Image.new('RGBA', (60, 40), T)
cx = 29
# foot on the counter: a stepped brass plinth
rect(bal, cx - 9, 36, cx + 10, 39, B[1]); rect(bal, cx - 9, 36, cx + 10, 36, B[3]); rect(bal, cx - 9, 37, cx - 9, 38, B[2]); rect(bal, cx - 9, 39, cx + 10, 39, S[0])
rect(bal, cx - 5, 33, cx + 6, 35, B[2]); rect(bal, cx - 5, 33, cx + 6, 33, B[3]); rect(bal, cx + 5, 34, cx + 6, 35, B[1])
# the pillar: lit left face, shaded right
rect(bal, cx - 1, 7, cx + 2, 32, B[2]); rect(bal, cx - 1, 7, cx - 1, 32, B[3]); rect(bal, cx + 2, 7, cx + 2, 32, B[1])
for y in (14, 24): rect(bal, cx - 2, y, cx + 3, y + 1, B[2]); bal.putpixel((cx - 2, y), B[3]); bal.putpixel((cx + 3, y + 1), B[0])
# the finial and pivot
rect(bal, cx - 1, 1, cx + 2, 4, B[2]); bal.putpixel((cx - 1, 1), B[3]); bal.putpixel((cx, 1), B[3]); bal.putpixel((cx + 2, 4), B[1])
rect(bal, cx - 2, 5, cx + 3, 7, B[1]); rect(bal, cx - 2, 5, cx + 3, 5, B[3])
# the beam: 2 px brass, lit top row, a dark underside
rect(bal, 6, 6, 53, 6, B[3]); rect(bal, 6, 7, 53, 7, B[2]); rect(bal, 6, 8, 53, 8, B[0])
for x in (5, 54): rect(bal, x, 5, x, 9, B[1]); bal.putpixel((x, 5), B[3])
# chains: dotted iron links down to the pans
for px_ in (8, 51):
    for y in range(10, 23):
        bal.putpixel((px_, y), I[3] if y % 2 else I[1])
    for y in range(10, 23, 3):
        bal.putpixel((px_ - 3 + (y - 10) // 6, y), I[2]); bal.putpixel((px_ + 3 - (y - 10) // 6, y), I[2])
    # chain fans out: three strands meet the pan rim
    for i in range(1, 6):
        bal.putpixel((px_ - i, 22 + i // 2), I[2]); bal.putpixel((px_ + i, 22 + i // 2), I[1])
# the pans: shallow brass bowls, lit rim, shaded belly
for px_ in (8, 51):
    rect(bal, px_ - 7, 25, px_ + 7, 25, B[3])
    rect(bal, px_ - 6, 26, px_ + 6, 26, B[2]); rect(bal, px_ - 5, 27, px_ + 5, 27, B[1]); rect(bal, px_ - 3, 28, px_ + 3, 28, B[0])
    bal.putpixel((px_ - 7, 25), S[0]); bal.putpixel((px_ + 7, 25), S[0]); bal.putpixel((px_ - 6, 26), B[3]); bal.putpixel((px_ + 6, 26), B[0])
# outline: shadow black around every opaque pixel's outside edge on the shaded side (right and below)
px = bal.load(); add = []
for y in range(40):
    for x in range(60):
        if px[x, y][3] == 0 and ((x > 0 and px[x - 1, y][3] and px[x - 1, y] not in (I[1], I[2], I[3])) or (y > 0 and px[x, y - 1][3] and px[x, y - 1] not in (I[1], I[2], I[3]))):
            add.append((x, y))
for x, y in add: px[x, y] = S[0]
save(bal, 'r-market-balance.png')

# ---------------------------------------------------------------- the slate board: oak frame, flat slate inside
sl = Image.new('RGBA', (24, 24), R['stone'][0])
for i in range(24):
    for j in range(6):
        col = [S[0], E[5], E[4], E[3], E[2], S[0]][j]
        sl.putpixel((i, j), col if i >= j and i <= 23 - j else sl.getpixel((i, j)))          # top: lit
        sl.putpixel((j, i), [S[0], E[4], E[3], E[3], E[2], S[0]][j] if i >= j and i <= 23 - j else sl.getpixel((j, i)))   # left
        sl.putpixel((i, 23 - j), [S[0], E[1], E[2], E[2], E[1], S[1]][j] if i >= j and i <= 23 - j else sl.getpixel((i, 23 - j)))  # bottom: shaded
        sl.putpixel((23 - j, i), [S[0], E[1], E[2], E[2], E[1], S[1]][j] if i >= j and i <= 23 - j else sl.getpixel((23 - j, i)))  # right
for x, y in ((2, 2), (20, 2), (2, 20), (20, 20)):    # iron pegs at the corners
    rect(sl, x, y, x + 1, y + 1, I[2]); sl.putpixel((x, y), I[3]); sl.putpixel((x + 1, y + 1), I[0])
for x in range(6, 18): sl.putpixel((x, 6), S[2])     # the slate's inner shadow under the frame (top and left)
for y in range(6, 18): sl.putpixel((6, y), S[2])
save(sl, 'r-market-slate.png')

# rubbed chalk haze: broad patches of a one-in-eight screen of stone1 over the slate (no strokes, nothing that reads as a mark)
hz = Image.new('RGBA', (64, 64), T); rr = random.Random(7)
blobs = [(rr.randint(0, 63), rr.randint(0, 63), rr.randint(10, 18)) for _ in range(5)]
d2 = lambda a, b: min(abs(a - b), 64 - abs(a - b))
for y in range(64):   # rubbed patches: a one-in-eight ordered screen of stone1, read as tone, never a mark
    for x in range(64):
        if any(d2(x, bx) ** 2 + d2(y, by) ** 2 < r * r for bx, by, r in blobs) and x % 4 == (0 if y % 4 == 0 else 2) and y % 2 == 0:
            hz.putpixel((x, y), R['stone'][1])
save(hz, 'r-market-haze.png')

# ---------------------------------------------------------------- chalk tallies (9 px tall), each stroke a little uneven
CH, CH2 = BO[0], R['stone'][4]
for n in range(1, 6):
    w = 3 * 4 + 2 if n == 5 else 3 * n
    t = Image.new('RGBA', (w + 1, 9), T)
    for i in range(min(n, 4)):
        x = 1 + i * 3; lean = (i % 2)
        for y in range(9):
            if (i == 1 and y == 0) or (i == 3 and y == 8): continue
            t.putpixel((x + (lean if y < 3 else 0), y), CH if y % 4 else CH2)
    if n == 5:   # the gate: one stroke struck through, low left to high right
        for k in range(w + 1):
            y = 7 - (k * 6) // w
            t.putpixel((k, y), CH)
    save(t, f'r-market-tally-{n}.png')

# ---------------------------------------------------------------- the steelyard (Sell): bar tile, poise, hanger
yd = Image.new('RGBA', (8, 7), T)
for x in range(8):
    yd.putpixel((x, 0), S[0]); yd.putpixel((x, 1), B[3]); yd.putpixel((x, 2), B[2]); yd.putpixel((x, 3), B[2]); yd.putpixel((x, 4), B[1]); yd.putpixel((x, 5), S[0])
yd.putpixel((0, 1), B[1]); yd.putpixel((0, 2), B[0]); yd.putpixel((0, 6), S[1])          # graduation notch, cut into the top face
save(yd, 'r-market-yard.png')
po = Image.new('RGBA', (15, 21), T)
for y, row in enumerate([
    ".....ooooo.....",
    "....o.....o....",
    "....o.ooo.o....",
    ".....o...o.....",
    "......oho......",
    "......oio......",
    "......oho......",
    "......oio......",
    ".....oHHBo.....",
    "....oHHBBbo....",
    "...oHHBBBBbo...",
    "..oHHBBBBBBbo..",
    "..oHBBBBBBBbo..",
    ".oHBBBBBBBBbbo.",
    ".oHBBBBBBBBbbo.",
    "oHBBBBBBBBBBbbo",
    "oHBBBBBBBBBbbbo",
    "oBBBBBBBBBbbbbo",
    "obbbbbbbbbbbbbo",
    ".ooooooooooooo.",
    "..............."]):
    for x, ch in enumerate(row):
        col = {'o': S[0], 'H': B[3], 'B': B[2], 'b': B[1], 'h': I[3], 'i': I[1]}.get(ch)
        if col: po.putpixel((x, y), col)
save(po, 'r-market-poise.png')
hg = Image.new('RGBA', (9, 12), T)
for y, row in enumerate([
    "..ooooo..",
    ".oLLLIIo.",
    ".oLo.oIo.",
    "..o...o..",
    "...oLo...",
    "...oIo...",
    "...oIo...",
    "..oLIIo..",
    ".oL...Io.",
    "oL.....Io",
    "oI.....io",
    ".o.....o."]):
    for x, ch in enumerate(row):
        col = {'o': S[0], 'L': I[3], 'I': I[2], 'i': I[1]}.get(ch)
        if col: hg.putpixel((x, y), col)
save(hg, 'r-market-hanger.png')
print('ok')
