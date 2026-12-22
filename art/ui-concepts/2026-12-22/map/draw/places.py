#!/usr/bin/env python3
"""Turns the drawn destinations (gen/raw/<hunt>.png) into the map's atlas: cut out, inked in the map's own colors, and a second copy in the
pen alone for grounds above the party's Level. Writes art/places.png and art/places.js. PICKS names the take used for a ground."""
import os, json, sys
import numpy as np
from PIL import Image
from ink import C
HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
PICKS = json.load(open(os.path.join(HERE, 'gen', 'picks.json'))) if os.path.exists(os.path.join(HERE, 'gen', 'picks.json')) else {}
KEYS = list(C); PAL = np.array([C[k] for k in KEYS], float)
TINTED = [i for i, k in enumerate(KEYS) if k[:3] in ('lea', 'pin', 'wat', 'ice', 'red', 'fir', 'cop')]
PEN = np.array([C[k] for k in ('ink2', 'ink3', 'ink5', 'pap2', 'pap4', 'pap5')], np.uint8); STEP = (62, 88, 118, 146, 184)


def near(rgb):
    """The closest map color, judged as the eye does (red-mean distance)."""
    d = rgb[:, None] - PAL[None]; m = (rgb[:, None, 0] + PAL[None, :, 0]) / 2
    d2 = ((2 + m / 256) * d[..., 0] ** 2 + 4 * d[..., 1] ** 2 + (2 + (255 - m) / 256) * d[..., 2] ** 2)
    gray = (rgb.max(1) - rgb.min(1) < 26) & (rgb[:, 2] < rgb[:, 0] + 7); d2[np.ix_(gray, TINTED)] = 1e9  # gray stone stays stone, never green or blue
    return d2.argmin(1)


def hand(n, a):
    """Corrections made by hand on the drawn picture: edges that ran off its canvas, and what the map already draws."""
    def rough(y, k): return [0, 1, 1, 0, -1, 0, 1, 2, 1, 0, -1, -1][(y * k // 2) % 12]
    ink = (*C['ink0'], 255); H, W = a.shape[:2]
    if n == 'hasks_ford':  # the map's own river runs under the bridge, and the span is down
        a[(a[..., 2].astype(int) > a[..., 0].astype(int) + 12) & (a[..., 3] > 0)] = 0
        a[:18, 36:] = 0; a[18:26, 49:] = 0; a[18:21, 43:] = 0; a[41:, :26] = 0; a[36:41, :10] = 0; a[46:, :30] = 0  # its banks
        for y in range(16, 47):
            l, r = 27 + (y - 16) // 6 + rough(y, 2), 32 + (y - 16) // 6 + rough(y, 3)
            for x in (l - 1, r + 1):
                if a[y, x, 3]: a[y, x] = ink
            a[y, l:r + 1] = 0
        for x, y in ((33, 38), (36, 41), (31, 42)): a[y:y + 3, x:x + 4] = ink; a[y, x:x + 3] = (*C['sto4'], 255); a[y + 1, x:x + 3] = (*C['sto2'], 255)
    if n == 'cobalt_delvings':
        for y in range(H):
            m = 35 + int((max(0, y - 1)) ** .75 * .95) + rough(y, 1)
            if m < W and a[y, m, 3]: a[y, m] = ink
            a[y, m + 1:] = 0
        a[1, 27:36][a[1, 27:36, 3] > 0] = ink
    if n == 'lime_kilns':
        for y in range(7, 46):
            m = max(0, 5 - (y - 7) // 8 + rough(y, 1))
            if a[y, m, 3]: a[y, m] = ink
            a[y, :m] = 0
    if n in ('gallowgate', 'muster_barrows'): a[:, :2] = 0
    return a


def mushrooms(a):
    """Mosslight Glade: caps that glow. The generator left pale specks."""
    cap = ('.ooo.', 'oiwio', 'oIiIo', '.obo.', '..b..'); ink = dict(o='wat0', i='ice2', w='ice3', I='ice1', b='bone')
    pale = (a[..., 3] > 0) & (a[..., :3].min(2) > 150); pale[:30] = False; a[pale] = (*C['leaf4'], 255)
    for x, y in ((1, 36), (8, 41), (44, 39), (37, 44), (15, 46), (28, 47)):
        for v, row in enumerate(cap):
            for u, ch in enumerate(row):
                if ch != '.' and y + v < a.shape[0]: a[y + v, x + u] = (*C[ink[ch]], 255)


def clean(n, im):
    a = hand(n, np.array(im.convert('RGBA'))); on = a[..., 3] > 127; seen = np.zeros_like(on); keep = np.zeros_like(on)
    for y, x in zip(*np.nonzero(on)):  # specks of fewer than 4 px are dust off the brush
        if seen[y, x]: continue
        st, g = [(y, x)], []; seen[y, x] = True
        while st:
            v, u = st.pop(); g.append((v, u))
            for dv in (-1, 0, 1):
                for du in (-1, 0, 1):
                    q, w = v + dv, u + du
                    if 0 <= q < on.shape[0] and 0 <= w < on.shape[1] and on[q, w] and not seen[q, w]: seen[q, w] = True; st.append((q, w))
        if len(g) >= 4:
            for v, u in g: keep[v, u] = True
    ys, xs = np.nonzero(keep); y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    out = np.zeros((y1 - y0, x1 - x0, 4), np.uint8); k = keep[y0:y1, x0:x1]; rgb = a[y0:y1, x0:x1, :3][k].astype(float)
    out[k] = np.column_stack([PAL[near(rgb)].astype(np.uint8), np.full(len(rgb), 255)]); pen = out.copy()
    lum = rgb @ [.3, .59, .11]; pen[k] = np.column_stack([PEN[np.digitize(lum, STEP)], np.full(len(rgb), 255)])
    if n == 'mosslight_glade': mushrooms(out)
    return out, pen


def main():
    raw = os.path.join(HERE, 'gen', 'raw'); names = sorted({f[:-4].split('-')[0] for f in os.listdir(raw) if f.endswith('.png') and not f.startswith('sheet')})
    D = {n: clean(n, Image.open(os.path.join(raw, PICKS.get(n, n) + '.png'))) for n in names}; cols = 7; cw = max(d[0].shape[1] for d in D.values()) + 1; rh = max(d[0].shape[0] for d in D.values()) + 1
    rows = -(-len(D) // cols); at = np.zeros((rows * rh * 2, cols * cw, 4), np.uint8); index = {'_ink': rows * rh}
    for i, (n, (full, pen)) in enumerate(D.items()):
        x, y = i % cols * cw, i // cols * rh; h, w = full.shape[:2]; index[n] = {'x': x, 'y': y, 'w': w, 'h': h}; at[y:y + h, x:x + w] = full; at[y + rows * rh:y + rows * rh + h, x:x + w] = pen
    p = os.path.join(HERE, 'art', 'places.png'); im = Image.fromarray(at, 'RGBA'); im.quantize(256, dither=0).save(p, optimize=True)
    open(os.path.join(HERE, 'art', 'places.js'), 'w').write('/* GENERATED by draw/places.py. Do not edit. */\nwindow.WM_PLACES=' + json.dumps(index, separators=(',', ':')) + ';\n'); print(len(D), 'places', im.size, os.path.getsize(p) // 1024, 'KB', {n: d[0].shape[:2] for n, d in D.items()})


if __name__ == '__main__': main()
