"""Hearth Square's curved benches and standing brazier, cut from plaza3/ into art/world/hearth. The brazier's flames, drawn once, are made to
sway: each row leans with its height, the loose sparks climb, six frames. python3 props.py (from this folder)."""
import math
import numpy as np
from PIL import Image
OUT = '../../world/hearth/'
cut = lambda name, x, y, w, h: np.array(Image.open(f'plaza3/{name}.png').convert('RGBA').crop((x, y, x + w, y + h)))
save = lambda name, a: Image.fromarray(a).save(OUT + name + '.png')
save('hearth_bench', cut('bench_s', 15, 11, 98, 44))
side = cut('bench_w', 10, 17, 75, 100)
save('hearth_bench_side', side)
b = cut('brazier', 14, 4, 38, 87); H, W = b.shape[:2]; N, RIM = 6, 24   # above row RIM all is flame and spark
r, bl = b[..., 0].astype(int), b[..., 2].astype(int); fire = (b[..., 3] > 0) & (r > 130) & (r - bl > 60); fire[RIM + 4:] = False
seen = np.zeros_like(fire); todo = [(y, x) for y in range(RIM, RIM + 4) for x in range(W) if fire[y, x]]
while todo:
    y, x = todo.pop()
    if 0 <= y < H and 0 <= x < W and fire[y, x] and not seen[y, x]: seen[y, x] = True; todo += [(y + a, x + c) for a in (-1, 0, 1) for c in (-1, 0, 1)]
frames = []
for n in range(N):
    o = b.copy(); o[:RIM] = 0; turn = 2 * math.pi * n / N
    rows = lambda y: (RIM - y) / RIM
    keep = (b[:RIM, :, 3] > 0) & ~fire[:RIM]; o[:RIM][keep] = b[:RIM][keep]
    tall = 1 + .13 * math.sin(turn)
    for y in range(RIM):
        s = RIM - 1 - round((RIM - 1 - y) / tall)   # the tongue a little taller, a little lower
        if not 0 <= s < RIM: continue
        lean = round(2.4 * rows(y) ** 1.2 * math.sin(turn + 2.2 * rows(y)))
        for x in np.flatnonzero(seen[s]):
            if 0 <= x + lean < W: o[y, x + lean] = b[s, x]
    for y, x in np.argwhere(fire & ~seen):
        up = (y - n * 2) % RIM
        if not o[up, x, 3]: o[up, x] = b[y, x]
    frames.append(o)
save('hearth_brazier_tall', np.concatenate(frames, 1))
