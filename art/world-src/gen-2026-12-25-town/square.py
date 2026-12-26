"""The new Hearth Square paving, 24 x 24 tiles (768 px), laid by script on the game's palette: big flat flagstones, a pale worn cross where
people walk, and rings of warm stone round the Hearth's front step. Seeded: a run is always the same picture. python3 square.py [out.png]"""
import sys
import numpy as np
from PIL import Image
S, CX, CY = 768, 372, 402
rng = np.random.default_rng(1225)
hexs = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))
INK = hexs('#231d1f')
STONE = {'dark': ('#6a6865', '#4f4e52', '#3a3a3e'), 'mid': ('#8a867d', '#6a6865', '#4f4e52'), 'pale': ('#aaa49a', '#8a867d', '#6a6865'),
         'tan': ('#c49a5c', '#a88457', '#8a6440'), 'brown': ('#a88457', '#8a6440', '#6e4c30'), 'slate': ('#6a6865', '#3a3a3e', '#2f2723')}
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
        else: stone(cell, kind)
        x += w; joints.append(x)
    prev = joints; y += h
r, a = np.hypot(xx - CX, yy - CY), np.degrees(np.arctan2(yy - CY, xx - CX)) % 360
# rings from the Hearth outward: (inner, outer, stones, kinds)
for i, (r0, r1, k, tones) in enumerate([(0, 60, 6, ['brown']), (60, 100, 10, ['tan', 'brown']), (100, 142, 14, ['brown']), (142, 186, 18, ['tan']), (186, 204, 24, ['slate']), (204, 250, 22, ['brown', 'tan', 'brown'])]):
    cuts = (np.arange(k) + rng.uniform(-.14, .14, k)) * 360 / k + i * 11
    for j in range(k):
        lo, hi = cuts[j], cuts[(j + 1) % k] + (360 if j == k - 1 else 0)
        stone((r >= r0) & (r < r1) & (((a - lo) % 360) < (hi - lo)), tones[j % len(tones)])
img = np.zeros((S, S, 3), np.uint8)
kid = np.array([list(STONE).index(k) if k else 0 for k in kinds])[ident]
for i, tones in enumerate(STONE.values()): img[kid == i] = hexs(tones[1])
sh = lambda m, dx, dy: np.pad(m, 4, mode='edge')[4 + dy:4 + dy + S, 4 + dx:4 + dx + S]
# corners are worn round: a joint pixel where three stones meet grows a little
joint = (ident != sh(ident, 1, 0)) | (ident != sh(ident, 0, 1)) | (ident != sh(ident, -1, 0)) & (ident != sh(ident, 0, -1))
near = np.stack([sh(ident, dx, dy) for dx in (-2, 0, 2) for dy in (-2, 0, 2)])
srt = np.sort(near, 0); joint |= ((np.diff(srt, axis=0) > 0).sum(0) >= 2)
lit = np.zeros((S, S), bool); low = lit.copy()
for d in (1, 2): lit |= sh(joint, -d, 0) | sh(joint, 0, -d); low |= sh(joint, d, 0) | sh(joint, 0, d)
for i, tones in enumerate(STONE.values()):
    img[(kid == i) & low] = hexs(tones[2]); img[(kid == i) & lit] = hexs(tones[0])
img[joint] = INK
# a corner knocked off, a crack or moss: few, each a clear shape
for _ in range(34):
    x, y = rng.integers(20, S - 20, 2); px, py = int(x), int(y); d = rng.choice([-1, 1])
    for s in range(int(rng.integers(10, 24))):
        if ident[py, px] != ident[y, x] or joint[py, px]: break
        img[py, px] = hexs(list(STONE.values())[kid[py, px]][2]); py += 1; px += int(d * rng.integers(0, 2)); px, py = min(max(px, 0), S - 1), min(py, S - 1)
js = np.argwhere(joint & (r > 254))
for y, x in js[rng.choice(len(js), 46)]:
    for _ in range(int(rng.integers(8, 20))):
        px, py = int(np.clip(x + rng.normal(0, 4), 0, S - 1)), int(np.clip(y + rng.normal(0, 2), 0, S - 1))
        img[py:py + 2, px:px + 2] = hexs(str(rng.choice(['#3d6234', '#2c4a2c', '#557a3e'])))
Image.fromarray(img).save(sys.argv[1] if len(sys.argv) > 1 else 'square.png')
