#!/usr/bin/env python3
# finish.py : Tamsin's scene from scenes/scene_c.png, cut to 186 x 80 like Bess's stall, with small hand touches: a cream shirt (it was the color of the skin),
# gray in the hair and braid, one more line on the forehead, paper that is not skin-colored, and no red specks on the nose, brow and hand.   python3 finish.py  -> ../../../assets/ui/iron/shop/tally-table.png
from PIL import Image
import os
D = os.path.dirname(os.path.abspath(__file__)) + '/'
i = Image.open(D + 'scenes/scene_c.png').convert('RGB'); X0 = 106; px = i.load()
E, N, O, K, D_, B, Q = (220, 174, 134), (181, 131, 95), (168, 132, 87), (138, 100, 64), (110, 76, 48), (85, 58, 38), (201, 191, 160)
cloth = {E: (208, 197, 167), N: (160, 144, 116), O: (160, 144, 116), Q: (230, 220, 188), K: (122, 108, 86)}
edge = {48: 43, 49: 41, 50: 40, 51: 39, 52: 38, 53: 37, 54: 37, 55: 35}
for y in range(46, 70):
    for x in range(26, 41 if y >= 56 else 45):
        left = x <= 30 and y >= 46 and not (y > 66 and x < 28)
        right = x >= edge.get(y, 32 if y >= 56 else 99)
        c = px[X0 + x, y]
        if (left or right) and c in cloth: px[X0 + x, y] = cloth[c]
gray = {O: (178, 172, 160), K: (150, 143, 132), D_: (116, 107, 98)}
for y in range(12, 71):
    for x in list(range(20, 28)) + list(range(41, 54)):
        if x < 28 and not (14 <= y <= 40): continue
        if x >= 41 and y >= 41 and not ((44 if y < 53 else 40) <= x <= (52 if y < 53 else 46)): continue
        if x < 28 and (y < 18 or x >= 26) and y < 18: continue
        c = px[X0 + x, y]
        if c in (O, K) or (c == D_ and (x * 2 + y) % 5 < 3): px[X0 + x, y] = gray[c]
        elif c == B and (x * 2 + y) % 7 == 0: px[X0 + x, y] = (98, 90, 84)
for x, y, c in [(41, 19, N), (31, 31, K), (32, 33, K), (33, 33, B), (34, 33, K), (9, 67, K)] + [(x, 18, N) for x in range(32, 38)]: px[X0 + x, y] = c
paper = {E: (216, 200, 162), N: (184, 164, 126)}   # the slips, the ledger's pages and the quill: paper, not skin
for y in range(80):
    for x in range(188):
        if px[x, y] in paper and (x < X0 - 1 or y >= 71 or (y >= 69 and (x < X0 + 5 or x > X0 + 17)) or (x - X0 < 14 and y < 57)): px[x, y] = paper[px[x, y]]
i = i.crop((1, 0, 187, 80))
out = D + '../../../assets/ui/iron/shop/tally-table.png'
i.quantize(64, dither=Image.Dither.NONE).save(out, optimize=True); print(i.size, len(i.getcolors(9999)), os.path.getsize(out))
