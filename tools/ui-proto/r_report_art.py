# R-report art: the quartermaster's tally board (fix round 2, critique fix 11).
# Every opaque pixel is a colour of art/world/palette.json (hr-world-56-v2). 1 image px = 1 art px. One top-left light.
# Output (docs/design/ui-overhaul/img/):
#   r-report-board.png  96x96 tile: dark oak boards set upright, 32 art px wide, seams cut between them. Grain runs
#                       along the boards as long soft bands (never a short stroke, so nothing reads as a letter mark).
#   r-report-plaque.png 16x16, slice 5, fill: a brass-rimmed plate screwed to the board, for the two big figures.
#   r-report-tag.png    12x12, slice 4, fill: an iron tag on a nail, the slot number on the bar page.
import json, math, random
from PIL import Image
R = json.load(open('/home/user/hearthrise/art/world/palette.json'))['ramps']
def c(h): h = h.lstrip('#'); return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), 255)
SH = [c(x) for x in R['shadow']]; EA = [c(x) for x in R['earth']]; BR = [c(x) for x in R['bronze']]
IR = [c(x) for x in R['iron']]; K = SH[0]; T = (0, 0, 0, 0)
OUT = '/home/user/hearthrise/docs/design/ui-overhaul/img/'
ALLOWED = {c(h) for r in R.values() for h in r}
def save(im, name):
    for px in im.getdata():
        assert px[3] in (0, 255), name; assert px[3] == 0 or px in ALLOWED, name + str(px)
    im.save(OUT + name)
def bayer(x, y):
    m = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]
    return (m[y % 4][x % 4] + .5) / 16

# ---------------------------------------------------------------- board
N = 96; W = 32
im = Image.new('RGBA', (N, N), T); p = im.load()
rng = random.Random(11)
for b in range(N // W):
    x0 = b * W
    # each board its own tone and its own slow grain waves (whole wave counts over the tile height, so it tiles)
    tone = [0.0, 0.18, -0.12][b]
    waves = [(rng.randrange(1, 3), rng.random() * 6.28, rng.uniform(3, 7)) for _ in range(3)]
    for x in range(x0, x0 + W):
        for y in range(N):
            u = x - x0
            if u == 0: p[x, y] = K; continue                 # the cut between boards
            if u == 1: p[x, y] = EA[2] if y % 24 not in (0, 1) else EA[1]; continue   # lit lip on the board's left edge
            if u == W - 1: p[x, y] = SH[1]; continue          # shaded right edge
            # grain: soft bands running the board's length, bent gently (whole wave counts over the tile height)
            v = tone
            for (k, ph, a) in waves:
                v += 0.2 * math.sin(2 * math.pi * (u / W) * (k + 1) + ph + 0.9 * math.sin(2 * math.pi * y / N * k + ph))
            col = EA[0]
            if v > 0.28 and bayer(x, y) < min(1, (v - 0.28) * 2.2): col = EA[1]
            elif v < -0.25 and bayer(x, y) < min(1, (-0.25 - v) * 2.2): col = SH[2]
            p[x, y] = col
    # no nail heads in the tile: a bright 2 px dot repeats like a stray period beside text (critique, speckle)
save(im, 'r-report-board.png')

# ---------------------------------------------------------------- brass plaque 16x16 slice 5
n = 16; im = Image.new('RGBA', (n, n), T); p = im.load()
for x in range(n):
    for y in range(n):
        d = min(x, y, n - 1 - x, n - 1 - y)
        tl = (x <= y and x < n - 1 - y) or (y < x and y < n - 1 - x)   # top or left side of this ring
        tl = min(x, y) <= min(n - 1 - x, n - 1 - y)
        if d == 0: col = K
        elif d == 1: col = BR[3] if tl else BR[1]
        elif d == 2: col = BR[2] if tl else BR[1]
        elif d == 3: col = BR[1] if tl else BR[2]
        elif d == 4: col = K if tl else BR[0]
        else: col = SH[1]
        p[x, y] = col
for (sx, sy) in [(2, 2), (n - 4, 2), (2, n - 4), (n - 4, n - 4)]:   # screws in the corners of the rim
    p[sx, sy] = BR[3]; p[sx + 1, sy] = BR[0]; p[sx, sy + 1] = BR[0]; p[sx + 1, sy + 1] = BR[1]
save(im, 'r-report-plaque.png')

# ---------------------------------------------------------------- iron tag 12x12 slice 4
n = 12; im = Image.new('RGBA', (n, n), T); p = im.load()
for x in range(n):
    for y in range(n):
        d = min(x, y, n - 1 - x, n - 1 - y); tl = min(x, y) <= min(n - 1 - x, n - 1 - y)
        if d == 0: col = K
        elif d == 1: col = IR[3] if tl else IR[0]
        elif d == 2: col = IR[2] if tl else IR[1]
        else: col = IR[1]
        p[x, y] = col
p[5, 2] = K; p[6, 2] = K; p[5, 3] = IR[3]; p[6, 3] = SH[1]   # the nail hole
save(im, 'r-report-tag.png')
print('ok')
