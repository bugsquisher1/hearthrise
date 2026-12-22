#!/usr/bin/env python3
"""Color masks the live art does not have yet, drawn from the hero sprites' own pixels (no generation): the Staff's hood, robe and boots,
the Bow's boots and the Sword and Shield's shield. Writes into the mask rows of art/heroes.png; pixels the live masks already hold are kept."""
from PIL import Image
import os
P = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'art/heroes.png')
im = Image.open(P).convert('RGBA'); px = im.load()
WHO = ['knight', 'berserker', 'ranger', 'sorcerer', 'druid']; KEY = {0: (255, 0, 0, 255), 1: (0, 255, 0, 255), 2: (0, 0, 255, 255), 3: (255, 255, 0, 255)}
hexof = lambda p: '%02x%02x%02x' % p[:3]
def comps(cells):
    left = set(cells)
    while left:
        q = [left.pop()]; out = []
        while q:
            x, y = q.pop(); out.append((x, y))
            for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                if (x + a, y + b) in left: left.remove((x + a, y + b)); q.append((x + a, y + b))
        yield out
def frame(who, n): return n * 64, WHO.index(who) * 128
def cells(X, Y, cols, y0=0, y1=64): return [(x, y) for y in range(y0, y1) for x in range(64) if px[X + x, Y + y][3] > 127 and hexof(px[X + x, Y + y]) in cols]
def put(X, Y, cs, k):
    for x, y in cs:
        if px[X + x, Y + 64 + y][3] < 128: px[X + x, Y + 64 + y] = KEY[k]
GREEN = {'3d6234', '2c4a2c', '6b7a38', '4a5a2a', '73944c', '557a3e', '1f3322', '16241a'}
BROWN = {'6e4c30', '3d2a1d', '553a26', '8a6440', 'a88457', '2a1c14', 'a8743a'}
for n in range(28):
    if not any(px[n * 64 + x, 4 * 128 + y][3] for x in range(64) for y in range(64)): continue
    X, Y = frame('druid', n); im.paste((0, 0, 0, 0), (X, Y + 64, X + 64, Y + 128))
    foot = max(y for y in range(64) for x in range(64) if px[X + x, Y + y][3] > 127)
    G = list(comps(cells(X, Y, GREEN))); big = max(G, key=len); cx = sum(x for x, _ in big) / len(big); neck = foot - 19  # hood above, robe below: the pieces are not always joined
    for c in G:
        mx = sum(x for x, _ in c) / len(c); my = sum(y for _, y in c) / len(c)
        if c is not big and len(c) <= 7 and (abs(mx - cx) > 8 or my < 26): continue      # leaves on the staff
        put(X, Y, [p for p in c if p[1] <= neck], 0); put(X, Y, [p for p in c if p[1] > neck], 1)
    put(X, Y, [p for p in cells(X, Y, BROWN, foot - 4, 64) if abs(p[0] - cx) < 7], 3)
    X, Y = frame('ranger', n); foot = max(y for y in range(64) for x in range(64) if px[X + x, Y + y][3] > 127)
    put(X, Y, cells(X, Y, BROWN, foot - 5, 64), 3)
    X, Y = frame('knight', n)
    for c in comps(cells(X, Y, {'2b4a6a', '1f3550', '1d3450', '4f7a80', '3f6a8a', '24405c', '1f344a', '3b6286', '3b5f86', '1e3247'})):
        put(X, Y, c, 2)
im.save(P)
