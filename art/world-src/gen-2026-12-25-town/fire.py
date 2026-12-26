"""The old Hearth's own fire, made wide enough for the new arch: its flames only (the old firebox's side bricks dropped), burned as one big
tongue between two lower ones, each a different beat of the same 8 frames, joined by the brighter pixel. python3 fire.py <base id> <out.png>"""
import sys
import numpy as np
from PIL import Image
FW, FH, W, H = 64, 62, 92, 84
def flames(f):   # one frame's fire body: what hangs together with the core, so loose bricks and stray marks go
    a = f[..., 3] > 0; a[:, :9] = a[:, 55:] = False; keep = np.zeros_like(a); keep[40:, 26:38] = a[40:, 26:38]
    while True:
        k = keep.copy()
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (-1, -1), (1, -1), (-1, 1)): k |= np.roll(np.roll(keep, dy, 0), dx, 1)
        k &= a
        if (k == keep).all(): return np.where(k[..., None], f, 0)
        keep = k
def join(base):
    s = np.array(Image.open(base).convert('RGBA')).astype(int); fr = [flames(s[:, i * FW:(i + 1) * FW].copy()) for i in range(s.shape[1] // FW)]; n = len(fr); out = []
    for i in range(n):
        o = np.zeros((H, W, 4), int)
        for f, x, y, flip in ((fr[(i + 3) % n], -7, 22, True), (fr[(i + 5) % n], 35, 22, False), (fr[i], 14, 4, False), (fr[(i + 2) % n], 14, 22, True)):
            if flip: f = f[:, ::-1]
            x0, x1, y1 = max(x, 0), min(x + FW, W), min(y + FH, H); g = f[:y1 - y, x0 - x:x1 - x]; t = o[y:y1, x0:x1]
            lum = lambda p: (p[..., :3] @ [3, 6, 1]) * (p[..., 3] > 0); m = lum(g) > lum(t); t[m] = g[m]
        out.append(o)
    return Image.fromarray(np.concatenate(out, 1).astype(np.uint8))
if __name__ == '__main__': join(f'../../world/hearth/{sys.argv[1]}.png').save(sys.argv[2])
