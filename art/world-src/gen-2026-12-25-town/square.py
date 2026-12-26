"""The new Hearth Square paving, 24 x 24 tiles (768 px), laid by script on the game's palette: big flat flagstones, a pale worn cross where
people walk, and rings of warm stone round the Hearth's front step. Seeded: a run is always the same picture. python3 square.py [out.png]"""
import sys
import numpy as np
from PIL import Image
S, CX, CY = 768, 372, 402
rng = np.random.default_rng(1225)
hexs = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))
INK = hexs('#231d1f')
# five shades a stone, light to dark: its lit edge, a fleck, its body, a worn patch, its shaded edge
STONE = {'dark': ('#8a867d', '#6a6865', '#4f4e52', '#3a3a3e', '#3a3a3e'), 'mid': ('#aaa49a', '#8a867d', '#6a6865', '#4f4e52', '#4f4e52'),
         'pale': ('#c9bfa0', '#aaa49a', '#8a867d', '#6a6865', '#4f4e52'), 'warm': ('#8a867d', '#8a867d', '#6a6865', '#553a26', '#4f4e52'),
         'tan': ('#c49a5c', '#c49a5c', '#a88457', '#8a6440', '#6e4c30'), 'brown': ('#a88457', '#a88457', '#8a6440', '#6e4c30', '#553a26'),
         'slate': ('#6a6865', '#4f4e52', '#3a3a3e', '#2f2723', '#231d1f')}
ident = np.zeros((S, S), int); kinds = [None]; n = 0
def stone(mask, kind):
    global n
    n += 1; ident[mask] = n; kinds.append(kind)
gy, gx = np.mgrid[0:S, 0:S]
def wander(step, amp):   # a slow random drift, so no joint is a ruler line
    k = S // step + 2; g = rng.uniform(-amp, amp, (k, k)).astype(np.float32)
    return np.asarray(Image.fromarray(g).resize((S, S), Image.BICUBIC))
xx, yy = gx + wander(24, 3.2) + wander(9, 1.1), gy + wander(24, 3.2) + wander(9, 1.1)
# courses of flags, each course its own height, no two joints in line
y, prev = 0, []
while y < S:
    h = int(rng.choice([32, 40, 48, 56])); h = S - y if S - y - h < 24 else h
    x, joints = -int(rng.integers(0, 40)), []
    while x < S:
        for _ in range(8):
            w = int(rng.integers(44, 104))
            if all(abs(x + w - j) > 10 for j in prev): break
        cx, cy = x + w / 2, y + h / 2
        lane = abs(cx - CX) < 62 or abs(cy - CY) < 44
        kind = 'pale' if lane and rng.random() < .72 else 'mid' if lane or rng.random() < .55 else 'dark'
        cell = (xx >= x) & (xx < x + w) & (yy >= y) & (yy < y + h)
        if w > 78 and h >= 48 and rng.random() < .5:
            stone(cell & (yy < y + h // 2), kind); stone(cell & (yy >= y + h // 2), 'mid' if kind == 'dark' else kind)
        elif rng.random() < .13:   # a flag lost and patched with small setts
            c, d = max(2, w // 24), max(2, h // 20)
            for i in range(c):
                for j in range(d):
                    ox = (w / c) * (.5 if j % 2 else 0)
                    stone(cell & (xx >= x + i * w / c + ox) & (xx < x + (i + 1) * w / c + ox) & (yy >= y + j * h / d) & (yy < y + (j + 1) * h / d), str(rng.choice(['dark', 'mid', 'warm'])))
            left = cell & (ident == 0)
            if left.any(): stone(left, 'mid')
        else: stone(cell, 'warm' if kind != 'pale' and rng.random() < .05 else kind)
        x += w; joints.append(x)
    prev = joints; y += h
r, a = np.hypot(xx - CX, yy - CY), np.degrees(np.arctan2(yy - CY, xx - CX)) % 360
# rings from the Hearth outward: (inner, outer, stones, kinds)
for i, (r0, r1, k, tones) in enumerate([(0, 60, 6, ['brown']), (60, 100, 10, ['tan', 'brown']), (100, 142, 14, ['brown']), (142, 186, 18, ['tan']), (186, 204, 24, ['slate']), (204, 250, 22, ['brown', 'tan', 'brown'])]):
    cuts = (np.arange(k) + rng.uniform(-.14, .14, k)) * 360 / k + i * 11
    for j in range(k):
        lo, hi = cuts[j], cuts[(j + 1) % k] + (360 if j == k - 1 else 0)
        stone((r >= r0) & (r < r1) & (((a - lo) % 360) < (hi - lo)), tones[j % len(tones)])
def field(step):   # a soft random height, 0 to 1 by rank, so a threshold is a share of the ground
    k = S // step + 2; f = np.asarray(Image.fromarray(rng.random((k, k)).astype(np.float32)).resize((S, S), Image.BICUBIC))
    return f.ravel().argsort().argsort().reshape(S, S) / (S * S)
kid = np.array([list(STONE).index(k) if k else 0 for k in kinds])[ident]
sh = lambda m, dx, dy: np.pad(m, 6, mode='edge')[6 + dy:6 + dy + S, 6 + dx:6 + dx + S]
joint = (ident != sh(ident, 1, 0)) | (ident != sh(ident, 0, 1))
near = np.stack([sh(ident, dx, dy) for dx in (-2, 0, 2) for dy in (-2, 0, 2)])
joint |= (np.diff(np.sort(near, 0), axis=0) > 0).sum(0) >= 2          # corners worn round
def grow(m, n):
    for _ in range(n): m = m | sh(m, 1, 0) | sh(m, -1, 0) | sh(m, 0, 1) | sh(m, 0, -1)
    return m
chip = field(5) > .86; joint |= grow(joint, 1) & chip; joint |= grow(joint, 1) & chip & (field(3) > .45)   # bites out of the edges
lit = (sh(joint, -1, 0) | sh(joint, 0, -1) | ((sh(joint, -2, 0) | sh(joint, 0, -2)) & (field(6) > .5)))
low = sh(joint, 1, 0) | sh(joint, 0, 1) | sh(joint, 2, 0) | sh(joint, 0, 2)
low |= (sh(joint, 3, 0) | sh(joint, 0, 3) | sh(joint, 4, 0) | sh(joint, 0, 4)) & (field(7) > .62)        # the deeper shade by a joint, uneven
own = rng.uniform(-.09, .09, n + 1)[ident]                             # each stone wears its own way
worn = (field(11) * .55 + field(4) * .45 + own) > .72; fleck = (field(3) * .6 + field(8) * .4 + own) < .24; pit = field(2) > .988
shade = np.full((S, S), 2); shade[worn] = 3; shade[fleck] = 1; shade[pit] = 4; shade[lit] = 0; shade[low] = 4
# soot and ash trodden out from the fire: heavy at the step, gone by the third ring
soot = np.clip(1.25 - np.hypot((xx - CX) / 1.25, yy - CY + 10) / 118, 0, 1); shade[(field(3) * .5 + field(9) * .5) < soot * .62] += 1
lut = np.array([[hexs(c) for c in t] + [hexs(t[4])] for t in STONE.values()], np.uint8)
def crack(x, y, dx, dy, k):
    home = ident[y, x]
    for _ in range(k):
        if not (1 < x < S - 2 and 1 < y < S - 2) or ident[y, x] != home: return
        shade[y, x] = 4; dark[y, x] = True
        if shade[y + 1, x + 1] < 3 and ident[y + 1, x + 1] == home: shade[y + 1, x + 1] = 1
        if rng.random() < .07: crack(x, y, -dy or 1, dx or 1, k // 3)
        if rng.random() < .75: x += dx
        if rng.random() < .75: y += dy
dark = np.zeros((S, S), bool)
for _ in range(74): crack(int(rng.integers(12, S - 12)), int(rng.integers(12, S - 12)), int(rng.choice([-1, 1])), int(rng.choice([-1, 0, 1])), int(rng.integers(10, 46)))
img = lut[kid, np.clip(shade, 0, 5)]; img[dark] = hexs('#2f2723'); img[joint] = hexs('#231d1f'); img[grow(~joint, 1) == 0] = hexs('#0b0a0c')
joint_near = grow(joint, 3); js = np.argwhere(joint & (r > 254)); GREEN = ['#1f3322', '#2c4a2c', '#2c4a2c', '#3d6234', '#557a3e']
for y, x in js[rng.choice(len(js), 88)]:
    for _ in range(int(rng.integers(10, 44))):
        px, py = int(np.clip(x + rng.normal(0, 5), 0, S - 2)), int(np.clip(y + rng.normal(0, 2.4), 0, S - 2))
        if joint_near[py, px]: img[py, px:px + 2] = hexs(GREEN[int(rng.integers(0, 5))])
for _ in range(26):   # an ember or a flake of ash that blew out
    t, q = rng.uniform(0, np.pi), rng.uniform(70, 150); px, py = int(CX + q * np.cos(t) * 1.2), int(CY + q * np.sin(t)); img[py, px] = hexs(str(rng.choice(['#8a867d', '#aaa49a', '#c23a2a', '#f2a03a'])))
# the square's rim: the lanes' own setts carried in a tile deep (cut from the paving before this one), then one dark kerb course
old = np.array(Image.open('square-rim.png').convert('RGB')); e = np.minimum(np.minimum(gx, S - 1 - gx), np.minimum(gy, S - 1 - gy)) + (wander(40, 2.2)).astype(int)
along = np.where(np.minimum(gx, S - 1 - gx) < np.minimum(gy, S - 1 - gy), gy, gx) + wander(30, 5)
rim = e < 27; kerb = (e >= 27) & (e < 40); img[rim] = old[rim]
img[kerb] = hexs('#4f4e52'); img[kerb & worn] = hexs('#3a3a3e'); img[kerb & fleck] = hexs('#6a6865')
img[(e == 28) & ((along % 34) > 2)] = hexs('#8a867d'); img[(e == 38) | (kerb & ((along % 34).astype(int) == 0))] = hexs('#3a3a3e'); img[(e == 27) | (e == 39) | (kerb & ((along % 34).astype(int) == 1))] = hexs('#231d1f')
Image.fromarray(img).save(sys.argv[1] if len(sys.argv) > 1 else 'square.png')
