#!/usr/bin/env python3
"""The Quickthorn Maze and the Greenfire Smelter on the Hunts map (assets/ui/iron/map/places.png): the same hand as the drawings beside them, their 37
colors and two greens for the smelter's fire. Drawn by rule, no generator. The pen row under the colored one is made from the colors, as theirs is.
    python3 two-places.py <places.png in> <places.png out> [preview.png]"""
import sys
import numpy as np
from PIL import Image

INK = 220
LINE = '#2a1c14'
PEN = {'#2a1c14': '#3d2a1d', '#2f3a22': '#6e4b2f', '#46532c': '#6e4b2f', '#5f6c38': '#a88456', '#7c8648': '#cfbb91', '#9a9f5e': '#e0d0aa', '#4a433c': '#6e4b2f', '#5b5045': '#6e4b2f',
       '#736858': '#a88456', '#968a74': '#cfbb91', '#b8a987': '#e0d0aa', '#cfbb91': '#e9dfc2', '#d9cba6': '#e9dfc2', '#e9dfc2': '#e9dfc2', '#c0aa7e': '#e0d0aa', '#a88456': '#cfbb91',
       '#8a6440': '#a88456', '#6e4b2f': '#6e4b2f', '#553a26': '#6e4b2f', '#c48d58': '#e0d0aa', '#a4683c': '#cfbb91', '#ab4a30': '#a88456', '#5e1a1f': '#3d2a1d', '#6fa83a': '#cfbb91', '#b4dc62': '#e9dfc2'}
rgb = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


class Sheet:
    def __init__(self, w, h):
        self.w, self.h, self.p = w, h, [[None] * w for _ in range(h)]

    def put(self, x, y, c):
        if 0 <= x < self.w and 0 <= y < self.h:
            self.p[y][x] = c

    def outline(self):
        """A dark line round what is drawn, on its own edge pixels' outside."""
        q = [r[:] for r in self.p]
        for y in range(self.h):
            for x in range(self.w):
                if self.p[y][x] is None and any(0 <= x + a < self.w and 0 <= y + b < self.h and self.p[y + b][x + a] not in (None, LINE) for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                    q[y][x] = LINE
        self.p = q


def noise(x, y, n):
    return (x * 7 + y * 13 + (x * y) % 5 + (x ^ y)) % n


def maze():
    plan = ['#############',
            '#...#.......#',
            '#.#.#.#####.#',
            '#.#...#...#.#',
            '#.#####.#.#.#',
            '#.....#.#...#',
            '#####.#.###.#',
            '#.....#.....#',
            '######.######']
    H, X, Y = 4, 1, 9
    s = Sheet(54, 52)
    # a hedge stands on an even row or column of the plan and is thin; the walk between is wide
    cols = [(X + (c + 1) // 2 * 3 + c // 2 * 5, 3 if c % 2 == 0 else 5) for c in range(13)]
    rows = [(Y + (r + 1) // 2 * 3 + r // 2 * 6, 3 if r % 2 == 0 else 6) for r in range(9)]
    hedge = lambda c, r: 0 <= r < 9 and 0 <= c < 13 and plan[r][c] == '#'
    for r, (y0, d) in enumerate(rows):
        for c, (x0, w) in enumerate(cols):
            for y in range(y0, y0 + d):
                for x in range(x0, x0 + w):
                    s.put(x, y, '#c0aa7e' if noise(x, y, 9) == 0 else '#d9cba6')
    for r, (y0, d) in enumerate(rows):
        for c, (x0, w) in enumerate(cols):
            if not hedge(c, r):
                continue
            for x in range(x0, x0 + w):
                for y in range(y0, y0 + d):
                    n = noise(x, y, 7)
                    s.put(x, y - H, '#9a9f5e' if n == 0 else '#5f6c38' if n == 4 else '#7c8648')
                if not hedge(c, r + 1):
                    for y in range(H):
                        n = noise(x, y0 + y, 5)
                        s.put(x, y0 + d - H + y, LINE if y == H - 1 and n < 2 else '#2f3a22' if n == 0 or y == H - 1 else '#46532c')
                if not hedge(c, r - 1) and noise(x, r, 4):
                    s.put(x, y0 - H, '#9a9f5e')
                if r == 0 and noise(x, 3, 5) == 1:
                    s.put(x, y0 - H - 1, '#7c8648')
    # the way in: a stone arch in the front hedge
    foot = rows[8][0] + rows[8][1]
    gx, gy = cols[6][0] - 3, foot - 13
    for y in range(13):
        for x in range(10):
            inside = 3 <= x <= 6 and y >= 5 and not (y == 5 and x in (3, 6))
            if y < 2 and (x < 1 + (1 - y) or x > 8 - (1 - y)):
                continue
            s.put(gx + x, gy + y, ('#d9cba6' if y > 8 else '#553a26') if inside else '#b8a987' if x < 2 or y < 1 else '#736858' if x > 7 or (3 <= x <= 6) else '#968a74')
    for y in range(5, 13):
        s.put(gx + 2, gy + y, LINE); s.put(gx + 7, gy + y, LINE)
    # two clipped trees beside it, the one that walked half out of the hedge
    for tx, lean in ((9, 0), (42, 2)):
        for y in range(13):
            half = 1 + y * 4 // 12
            if y < 11:
                for x in range(-half, half + 1):
                    s.put(X + tx + x + (lean if y < 5 else 0), foot - 10 + y, '#9a9f5e' if x == -half + 1 else '#7c8648' if x < 0 else '#5f6c38' if x < half - 1 else '#46532c')
                for x in (-half - 1, half + 1):
                    s.put(X + tx + x + (lean if y < 5 else 0), foot - 10 + y, LINE)
            else:
                s.put(X + tx, foot - 10 + y, '#6e4b2f'); s.put(X + tx - 1, foot - 10 + y, LINE); s.put(X + tx + 1, foot - 10 + y, LINE)
        for x in range(-1, 2):
            s.put(X + tx + lean + x, foot - 11, LINE)
        for x in range(-5, 6):
            if s.p[foot + 1][X + tx + x] != '#6e4b2f' and abs(x) > 1:
                s.put(X + tx + x, foot + 1, LINE)
    s.outline()
    return s


def smelter():
    s = Sheet(54, 52)
    # the ground: slag and clinker
    for y in range(36, 51):
        for x in range(54):
            if ((x - 27) / 26.0) ** 2 + ((y - 43) / 7.4) ** 2 < 1:
                n = noise(x, y, 11)
                s.put(x, y, '#736858' if n == 0 else '#a88456' if n in (3, 7) or y > 47 else '#c0aa7e')
    ramp = ['#cfbb91', '#b8a987', '#968a74', '#736858', '#5b5045', '#4a433c']

    def kiln(cx, base, height, wide, mouth):
        for i in range(height):
            y, t = base - i, i / (height - 1.0)
            half = wide * (1.0 if t < 0.12 else (1 - ((t - 0.12) / 0.88) ** 1.9 * 0.58))
            hw = int(round(half))
            for x in range(-hw, hw + 1):
                u = (x + hw) / (2.0 * hw)
                k = min(5, int(u * 5.2 + (0.6 if u > .12 else 0)))
                c = ramp[k]
                if i % 5 == 4 or ((x + (i // 5) * 3) % 6 == 0 and i % 5 < 4 and abs(x) < hw):
                    c = ramp[min(5, k + 1)]
                s.put(cx + x, y, c)
            s.put(cx - hw - 1, y, LINE); s.put(cx + hw + 1, y, LINE)
        top = base - height + 1
        hw = int(round(wide * 0.42))
        for x in range(-hw - 1, hw + 2):
            s.put(cx + x, top - 1, '#968a74' if x < 0 else '#5b5045'); s.put(cx + x, top - 2, LINE)
        for x in range(-hw + 1, hw):
            s.put(cx + x, top - 2, '#6fa83a'); s.put(cx + x, top - 3, '#b4dc62' if abs(x) < hw - 1 else '#6fa83a')
        s.put(cx - hw - 2, top - 1, LINE); s.put(cx + hw + 2, top - 1, LINE)
        mw, mh = mouth
        for y in range(mh + 2):
            for x in range(-mw - 1, mw + 2):
                d = (x / (mw + 1.0)) ** 2 + (max(0, y - mh * .45) / (mh * .62 + 1)) ** 2
                if d <= 1:
                    s.put(cx + x, base - y, LINE)
        for y in range(mh):
            for x in range(-mw + 1, mw):
                lick = mh - 2 - abs(x) - (noise(x + 9, 3, 3))
                if y < lick:
                    s.put(cx + x, base - y, '#b4dc62' if y < lick - 2 and abs(x) < mw - 1 else '#6fa83a')
        for x in range(-mw - 2, mw + 3):
            if s.p[base][cx + x] != LINE or abs(x) <= mw:
                s.put(cx + x, base + 1, '#6fa83a' if abs(x) < mw else LINE)

    kiln(19, 42, 30, 13, (5, 11))
    kiln(41, 40, 18, 8, (3, 7))
    # smoke off the tall one
    for x, y, r in ((20, 8, 1), (24, 3, 3), (30, 6, 1)):
        for a in range(-r, r + 1):
            for b in range(-r, r + 1):
                if a * a + b * b <= r * r:
                    s.put(x + a, y + b, '#e9dfc2' if a + b < 0 else '#b8a987')
    # slag that got up, and slag that has not
    for cx, cy, r in ((33, 45, 3), (46, 45, 2), (6, 46, 2)):
        for a in range(-r - 1, r + 2):
            for b in range(-r, r + 1):
                d = (a / (r + .6)) ** 2 + (b / (r + .3)) ** 2
                if d <= 1.0:
                    s.put(cx + a, cy + b, '#736858' if a + b < -1 else '#4a433c')
                elif d <= 1.75:
                    s.put(cx + a, cy + b, LINE)
        s.put(cx, cy, '#b4dc62'); s.put(cx + 1, cy - 1, '#6fa83a'); s.put(cx - 1, cy + 1, '#6fa83a')
    s.outline()
    return s


def main():
    src = Image.open(sys.argv[1]).convert('RGBA')
    a = np.array(src)
    boxes = {}
    for name, sheet, (ox, oy) in (('quickthorn_maze', maze(), (280, 165)), ('greenfire_smelter', smelter(), (336, 165))):
        ys = [y for y in range(sheet.h) for x in range(sheet.w) if sheet.p[y][x]]
        xs = [x for y in range(sheet.h) for x in range(sheet.w) if sheet.p[y][x]]
        x0, y0, w, h = min(xs), min(ys), max(xs) - min(xs) + 1, max(ys) - min(ys) + 1
        assert not a[oy:oy + h, ox:ox + w, 3].any() and not a[oy + INK:oy + INK + h, ox:ox + w, 3].any(), name + ' would stand on another drawing'
        for y in range(h):
            for x in range(w):
                c = sheet.p[y0 + y][x0 + x]
                if c:
                    a[oy + y, ox + x] = (*rgb(c), 255)
                    a[oy + INK + y, ox + x] = (*rgb(PEN[c]), 255)
        boxes[name] = [ox, oy, w, h]
    out = Image.fromarray(a)
    colors = sorted({tuple(c[:3]) for c in a.reshape(-1, 4).tolist() if c[3]})
    pal = Image.new('P', out.size, 0)
    index = {c: i + 1 for i, c in enumerate(colors)}
    flat = [0, 0, 0] + [v for c in colors for v in c]
    pal.putpalette(flat + [0] * (768 - len(flat)))
    pal.putdata([index[tuple(c[:3])] if c[3] else 0 for c in a.reshape(-1, 4).tolist()])
    pal.save(sys.argv[2], transparency=0, optimize=True)
    print(boxes, len(colors), 'colors')
    if len(sys.argv) > 3:
        out.crop((168, 110, 392, 220)).resize((224 * 5, 550), 0).save(sys.argv[3])
        ink = out.crop((168, 110 + INK, 392, 220 + INK)).resize((224 * 5, 550), 0)
        both = Image.new('RGBA', (1120, 1100), (233, 223, 194, 255)); both.alpha_composite(out.crop((168, 110, 392, 220)).resize((1120, 550), 0)); both.alpha_composite(ink, (0, 550)); both.save(sys.argv[3])


main()
