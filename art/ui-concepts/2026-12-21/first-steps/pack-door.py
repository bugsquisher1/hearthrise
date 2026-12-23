# Packs assets/ui/iron/door/*.png (bake-door.mjs) to exact palette PNGs. A picture with more than 256 colors gives each of its rarest ones the
# nearest color it keeps. Run from the repo root after the bake: python3 art/ui-concepts/2026-12-21/first-steps/pack-door.py
import glob
import numpy as np
from PIL import Image

for path in sorted(glob.glob('assets/ui/iron/door/*.png')):
    px = np.asarray(Image.open(path).convert('RGBA')).copy()
    px[px[..., 3] == 0] = 0
    cols, inv, n = np.unique(px.reshape(-1, 4), axis=0, return_inverse=True, return_counts=True)
    keep = np.argsort(-n)[:256]
    near = np.array([i if i in set(keep) else keep[np.argmin(((cols[keep].astype(int) - cols[i]) ** 2).sum(1))] for i in range(len(cols))])
    used = sorted(set(near), key=lambda i: (cols[i][3] == 255, i))          # see-through colors first: a short tRNS
    at = {c: k for k, c in enumerate(used)}
    im = Image.fromarray(np.array([at[c] for c in near], np.uint8)[inv.reshape(-1)].reshape(px.shape[:2]), 'P')
    im.putpalette(cols[used][:, :3].astype(np.uint8).tobytes())
    clear = [int(cols[i][3]) for i in used if cols[i][3] < 255]
    im.save(path, optimize=True, **({'transparency': bytes(clear)} if clear else {}))
    print(path, len(cols), 'colors, moved', int(n[[i for i in range(len(cols)) if near[i] != i]].sum()), 'px')
