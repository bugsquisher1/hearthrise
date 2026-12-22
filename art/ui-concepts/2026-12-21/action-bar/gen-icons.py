#!/usr/bin/env python3
"""Draws the proposed ability pictures (24x24, no frame) into icons/. Proposals only: the game's own tiles are untouched."""
import math, os
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__)); K = '#07080c'
def rgb(h): return tuple(int(h[i:i+2], 16) for i in (1, 3, 5)) + (255,)
def ground(top='#4d6672', bot='#30354a'):
    im = Image.new('RGBA', (24, 24)); a, b = rgb(top), rgb(bot)
    for y in range(24):
        t = round(y / 23 * 5) / 5
        for x in range(24): im.putpixel((x, y), tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3)) + (255,))
    return im
class L:
    """one layer: paint pixels, then stamp it with a one pixel dark outline"""
    def __init__(s): s.p = {}
    def r(s, x, y, w, h, c):
        for j in range(h):
            for i in range(w): s.p[(x + i, y + j)] = c
    def m(s, x, y, rows, pal):
        for j, row in enumerate(rows):
            for i, ch in enumerate(row):
                if ch in pal: s.p[(x + i, y + j)] = pal[ch]
    def stamp(s, im, line=K):
        if line:
            for (x, y) in list(s.p):
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    q = (x + dx, y + dy)
                    if q not in s.p and 0 <= q[0] < 24 and 0 <= q[1] < 24: im.putpixel(q, rgb(line))
        for (x, y), c in s.p.items():
            if 0 <= x < 24 and 0 <= y < 24: im.putpixel((x, y), rgb(c))
def sword(flip):
    l = L(); f = (lambda x: 23 - x) if flip else (lambda x: x)
    def d(x, y, c): l.p[(f(x), y)] = c
    for i in range(13):                       # blade, point up at the far corner
        x, y = 7 + i, 15 - i
        d(x, y, '#dfe6ec'); d(x + 1, y, '#aeb9c6'); d(x, y - 1, '#f6fafc') if i > 0 else None; d(x + 1, y + 1, '#717d8c') if i < 11 else None
    d(20, 2, '#f6fafc')
    for i in range(-3, 4): d(6 + i, 16 + i, '#e9b84c'); d(7 + i, 16 + i, '#a86d22') if i < 3 else None
    for i in range(1, 4): d(6 - i, 17 + i, '#8a5528'); d(5 - i, 17 + i, '#b9793c')
    d(2, 21, '#e9b84c'); d(1, 21, '#e9b84c'); d(2, 22, '#a86d22'); return l
def parry():
    im = ground(); sword(False).stamp(im); sword(True).stamp(im); s = L(); cx, cy = 11, 10
    for n, c in ((5, '#9fc4dc'), (3, '#e8f4fb')):
        for i in range(-n, n + 1): s.p[(cx + i, cy)] = c; s.p[(cx + 1 + i, cy)] = c; s.p[(cx, cy + i)] = c; s.p[(cx + 1, cy + i)] = c
    s.r(9, 9, 6, 3, '#e8f4fb'); s.r(10, 8, 4, 5, '#ffffff'); s.stamp(im, '#26384a')
    for x, y in ((4, 5), (19, 6), (7, 2), (17, 13), (5, 11)): im.putpixel((x, y), rgb('#ffffff'))
    return im
def greater_mend():
    im = Image.new('RGBA', (24, 24)); cx = cy = 11.5
    for y in range(24):
        for x in range(24):
            dx, dy = x - cx, y - cy; r = math.hypot(dx, dy); a = math.atan2(dy, dx); ray = math.cos(a * 8) > .25
            c = '#8a5a1c' if r < 8 else '#6b4218' if (ray and r < 14) else '#3b2616' if r < 13 else '#2a1c16'
            im.putpixel((x, y), rgb(c))
    l = L(); l.r(9, 3, 6, 18, '#e9b84c'); l.r(3, 9, 18, 6, '#e9b84c')
    l.r(9, 3, 2, 6, '#ffe9a8'); l.r(9, 3, 6, 1, '#ffe9a8'); l.r(3, 9, 6, 2, '#ffe9a8'); l.r(3, 9, 1, 6, '#ffe9a8'); l.r(15, 9, 6, 1, '#ffe9a8'); l.r(9, 15, 1, 6, '#ffe9a8')
    l.r(14, 15, 1, 6, '#b57a26'); l.r(9, 20, 6, 1, '#b57a26'); l.r(15, 14, 6, 1, '#b57a26'); l.r(3, 14, 6, 1, '#b57a26'); l.r(20, 9, 1, 6, '#b57a26')
    l.r(10, 9, 4, 6, '#fff6d6'); l.r(9, 10, 6, 4, '#fff6d6'); l.r(11, 11, 2, 2, '#ffffff'); l.stamp(im)
    for x, y in ((4, 4), (19, 4), (4, 19), (19, 19)): im.putpixel((x, y), rgb('#ffe9a8'))
    return im
def challenge():
    im = ground('#43525e', '#262a3a'); w = L()
    for x0, h, c in ((3, 4, '#f0563c'), (0, 7, '#c22d24')):     # two sound waves each side of the shout
        for y in range(-h, h + 1):
            b = 1 if abs(y) > h * .6 else 0
            for q in (x0 + b, x0 + b + 1): w.p[(q, 14 + y)] = c; w.p[(23 - q, 14 + y)] = c
    w.stamp(im, '#2a0d0e'); l = L()
    P = {'S': '#dfe6ec', 's': '#9aa6b4', 't': '#667282', 'g': '#e9b84c', 'f': '#e8a878', 'F': '#c07c50', 'e': '#ffffff', 'k': '#120c10', 'b': '#a4501f', 'B': '#cf7430', 'd': '#6e3214', 'm': '#4a0f12', 'r': '#a82a26', 'w': '#fff6e6'}
    l.m(6, 1, ['....SSss....', '..SSSsssst..', '.SSSssssstt.', '.SSsssssstt.', 'gggggggggggg', 'gfFFfssfFFFg', 'tfekfssfkeFt', 'tffffssffFFt', 'tBbbfssfbbdt', '.BbwwwwwwbB.', '.BbmmmmmmbB.', '.BbmmmmmmbB.', '.BbmrrrrmbB.', '.BBwrrrrwbd.', '..BbbbbbbB..', '..dBbBbbBd..', '...dBbbBd...', '....dBBd....', '.....dd.....'], P); l.stamp(im); return im
os.makedirs(here + '/icons', exist_ok=True)
for f in (challenge, parry, greater_mend): f().save(f'{here}/icons/{f.__name__}.png')
# the two bow pictures come from the Talents icon run of 2026-12-22 (character/gen-icons/picks on claude/project-thread-0syooh), set on the same ground
for n in ('precision_shot', 'hunters_mark'):
    src = f'{here}/icons/src/{n}.png'
    if os.path.exists(src):
        im = ground(); t = Image.open(src).convert('RGBA').crop((4, 4, 28, 28)); im.alpha_composite(t); im.save(f'{here}/icons/{n}.png')
