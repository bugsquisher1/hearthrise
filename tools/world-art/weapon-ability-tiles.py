# THE FIFTEEN ABILITY TILES OF 2026-12-23 (each weapon type its own moves), drawn by hand on the family frame and the game item sprites. No PixelLab.
# python3 tools/world-art/weapon-ability-tiles.py <repo assets/icons-bundle/pixel> <out dir>
import sys, math
from PIL import Image
P, OUT = sys.argv[1], sys.argv[2]
hx = lambda s: tuple(int(s[i:i+2], 16) for i in (0, 2, 4)) + (255,)
K = hx('000000')
def frame():
    src = Image.open(P + '/abilities/parry.png').convert('RGBA'); im = src.copy()
    for y in range(3, 29):
        col = src.getpixel((28, y)) if y > 2 else src.getpixel((4, y))
        lef = {True: hx('4a6571')}.get(y < 13)
        for x in range(3, 29):
            a = hx('4a6571') if y < 9 else hx('405262') if y < 13 else hx('3e4e5f') if y < 15 else hx('3d495c') if y < 17 else hx('394256')
            im.putpixel((x, y), a)
    return im
def px(im, x, y, c):
    if 3 <= x <= 28 and 3 <= y <= 28: im.putpixel((x, y), hx(c) if isinstance(c, str) else c)
def layer(): return Image.new('RGBA', (32, 32), (0, 0, 0, 0))
def dot(im, x, y, c):
    if 0 <= x < 32 and 0 <= y < 32: im.putpixel((int(x), int(y)), hx(c))
def line(im, x0, y0, x1, y1, c, w=1):
    n = int(max(abs(x1 - x0), abs(y1 - y0))) or 1
    for i in range(n + 1):
        x, y = x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n
        for k in range(w):
            if abs(x1 - x0) >= abs(y1 - y0): dot(im, round(x), round(y) + k, c)
            else: dot(im, round(x) + k, round(y), c)
def art(im, rows, x, y, pal):
    for j, r in enumerate(rows):
        for i, ch in enumerate(r):
            if ch in pal: dot(im, x + i, y + j, pal[ch])
def arc(im, cx, cy, r, a0, a1, c, w=1):
    for t in range(int(a0), int(a1) + 1, 3):
        for k in range(w): dot(im, round(cx + (r - k) * math.cos(math.radians(t))), round(cy + (r - k) * math.sin(math.radians(t))), c)
def crescent(im, cx, cy, r, a0, a1, cols, fat=4):
    mid = (a0 + a1) / 2; half = (a1 - a0) / 2
    for t in range(int(a0), int(a1) + 1, 2):
        w = max(1, round(fat * (1 - abs(t - mid) / half)))
        for k in range(w): dot(im, round(cx + (r - k) * math.cos(math.radians(t))), round(cy + (r - k) * math.sin(math.radians(t))), cols[min(k, len(cols) - 1)])
def outline(im):
    o = im.copy()
    for y in range(32):
        for x in range(32):
            if im.getpixel((x, y))[3]: continue
            if any(0 <= x + a < 32 and 0 <= y + b < 32 and im.getpixel((x + a, y + b))[3] for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))): o.putpixel((x, y), K)
    return o
def sprite(name, dx=0, dy=0, flip=None, rot=None, box=None):
    s = Image.open(P + '/items/' + name + '.png').convert('RGBA')
    if box: s = s.crop(box)
    if flip == 'h': s = s.transpose(Image.FLIP_LEFT_RIGHT)
    if flip == 'v': s = s.transpose(Image.FLIP_TOP_BOTTOM)
    if rot: s = s.transpose({90: Image.ROTATE_90, 180: Image.ROTATE_180, 270: Image.ROTATE_270}[rot])
    l = layer(); l.paste(s, (dx, dy), s); return l
def put(im, l):
    for y in range(3, 29):
        for x in range(3, 29):
            p = l.getpixel((x, y))
            if p[3] > 100: im.putpixel((x, y), p[:3] + (255,))
def plus(im, x, y):
    l = layer()
    for a, b in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)): dot(l, x + a, y + b, '8ff08a')
    dot(l, x, y, 'e6ffe0'); put(im, outline(l))
FL = {'r': 'c43a10', 'o': 'f07a18', 'y': 'ffc83c', 'w': 'fff3b0'}
FLAME = ["...o...", "..oo.o.", "..oyoo.", ".oyyyo.", ".oywyor", "royywyo", "roywyor", ".rooor."]
SMALLF = ["..o.", ".oo.", ".oyo", "oywo", ".oyo"]
S = {}
def icon(f): S[f.__name__] = f; return f
@icon
def stand_fast(im):
    g = layer(); line(g, 4, 26, 27, 26, '6b5236', 2)
    for x in (6, 11, 20, 25): dot(g, x, 25, '8a6c46')
    put(im, g); put(im, sprite('coppercap_shield', 0, -1))
    r = layer()
    for x, y in ((5, 9), (5, 15), (5, 21)): line(r, x, y, x + 1, y, 'ffd75a')
    for x, y in ((25, 9), (25, 15), (25, 21)): line(r, x, y, x + 1, y, 'ffd75a')
    put(im, r); plus(im, 24, 6)
@icon
def lunge(im):
    m = layer()
    for y, a, b in ((9, 5, 14), (12, 4, 9), (20, 4, 10), (23, 6, 15)): line(m, a, y, b, y, 'c4d6e2')
    put(im, m); l = layer()
    line(l, 10, 14, 22, 14, 'ffffff'); line(l, 10, 15, 24, 15, 'dbe6ee'); line(l, 10, 16, 26, 16, 'c4ccd2'); line(l, 10, 17, 24, 17, '8a9aa8'); line(l, 10, 18, 22, 18, '6c7a86')
    line(l, 9, 11, 9, 21, 'e8c547'); line(l, 8, 11, 8, 21, 'a8762a'); line(l, 4, 15, 7, 15, '9a6236'); line(l, 4, 16, 7, 16, '7a4a26'); line(l, 4, 17, 7, 17, '5a3418')
    put(im, outline(l)); s = layer()
    for a, b in ((1, -4), (1, 4), (-1, -5), (-1, 5), (2, -2), (2, 2), (-2, -3), (-2, 3)): dot(s, 26 + a, 16 + b, 'ffd75a')
    put(im, s)
@icon
def cross_cut(im):
    def slash(l, x0, y0, x1, y1, bow, cols):
        n = 40
        for i in range(n + 1):
            t = i / n; w = max(1, round(4 * math.sin(math.pi * t)))
            x = x0 + (x1 - x0) * t; y = y0 + (y1 - y0) * t; dx, dy = -(y1 - y0), (x1 - x0); q = math.hypot(dx, dy); b = bow * math.sin(math.pi * t)
            for k in range(w): dot(l, round(x + dx / q * (b + k)), round(y + dy / q * (b + k)), cols[min(k, len(cols) - 1)])
    l = layer(); slash(l, 5, 5, 26, 26, -3, ['ffffff', 'dbe6ee', '9fb4c2']); put(im, outline(l))
    l = layer(); slash(l, 26, 5, 5, 26, -3, ['fff3b0', 'ffc83c', 'f07a18']); put(im, outline(l))
    s = layer()
    for x, y in ((15, 5), (6, 15), (25, 16), (16, 27)):
        for a, b in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)): dot(s, x + a, y + b, 'ffffff')
    put(im, s)
@icon
def kindled_edge(im):
    put(im, sprite('barrow_knights_blade', 0, 0)); l = layer()
    for x, y in ((9, 13), (13, 9), (17, 5), (5, 17)): art(l, SMALLF, x - 1, y - 2, FL)
    put(im, outline(l)); e = layer()
    for x, y in ((23, 20), (25, 15), (21, 25), (26, 24), (18, 22)): dot(e, x, y, 'ffc83c')
    put(im, e)
@icon
def reprisal(im):
    put(im, sprite('steel_sword', -2, 0)); d = layer()
    D = ["..r..", ".rr..", ".rRr.", "rRpRr", ".rrr."]
    pal = {'r': 'b3122a', 'R': 'e8344a', 'p': 'ffc0c0'}
    art(d, D, 21, 14, pal); art(d, D, 16, 21, pal); put(im, outline(d)); plus(im, 25, 25)
@icon
def crack_plate(im):
    put(im, sprite('steel_platebody', 0, 0)); c = layer()
    pts = [(12, 5), (15, 9), (13, 13), (18, 16), (15, 20), (18, 26)]
    for a, b in zip(pts, pts[1:]): line(c, *a, *b, '1a0f08', 2)
    put(im, c); g = layer()
    for a, b in zip(pts, pts[1:]): line(g, a[0] + 2, a[1], b[0] + 2, b[1], 'ffb340')
    for x, y in ((8, 7), (6, 12), (24, 7), (25, 13), (22, 24), (8, 24)): dot(g, x, y, 'ffd75a')
    put(im, g)
@icon
def dig_in(im):
    put(im, sprite('quarry_maul', 0, -3, 'v')); g = layer()
    for x in range(3, 29):
        h = round(5 * math.exp(-((x - 21) / 6) ** 2)) + 5
        for y in range(29 - h, 29): dot(g, x, y, '9a7a4e' if y == 29 - h else '7a5c3a' if y < 26 else '5e4428')
    for x, y in ((8, 26), (13, 25), (18, 24), (24, 25), (21, 26)): dot(g, x, y, 'b89a68')
    put(im, g); plus(im, 7, 9); plus(im, 25, 7)
@icon
def harrow(im):
    l = layer()
    for a in (20, 110, 200, 290): crescent(l, 15.5, 15.5, 12, a, a + 70, ['ffffff', 'dbe6ee', '9fb4c2'], 3)
    put(im, outline(l)); put(im, sprite('steel_hatchets', 0, 0, box=None)); 
@icon
def red_harvest(im):
    l = layer(); crescent(l, 13, 17, 13, 200, 400, ['ff8a7a', 'e8344a', '9a1026'], 6); put(im, outline(l))
    d = layer()
    for x, y in ((9, 24), (13, 26), (6, 20)): line(d, x, y, x, y + 1, 'e8344a')
    put(im, d); a = layer(); art(a, ["..ww.", ".wggd", "wgggd", ".wgkk", "..kbk", "...bk", "...bk", "...kb", "....b"], 9, 11, {'w': 'eef3f6', 'g': 'a8b4be', 'd': '6c7a86', 'k': '5a3a1e', 'b': '8a5a2e'}); put(im, outline(a)); plus(im, 6, 7)
@icon
def bind_wounds(im):
    l = layer()
    for y in range(9, 22):
        w = 6 if 10 < y < 20 else 5 if y in (10, 20) else 3
        for x in range(12 - w, 12 + w): dot(l, x, y, 'efe4c8' if x < 13 else 'cdbd96')
    for r, c in ((4, 'b8a678'), (2, 'b8a678')): arc(l, 11.5, 15, r, 0, 360, c)
    dot(l, 11, 15, '6b5a38')
    for i in range(12):
        for k in range(4): dot(l, 15 + i, 18 + k + i // 3, 'efe4c8' if k < 3 else 'cdbd96')
    put(im, outline(l)); g = layer(); art(g, [".ll.", "lLLl", "lLll", ".ll."], 21, 7, {'l': '3f9a3c', 'L': '8fdc6a'}); put(im, outline(g)); plus(im, 25, 13)
@icon
def siege_bolt(im):
    l = layer()
    for i in range(16):
        dot(l, 6 + i, 25 - i, '9a6236'); dot(l, 7 + i, 25 - i, '6e4422'); dot(l, 6 + i, 24 - i, 'c48a54')
    art(l, ["....mm", "..mmmm", "mmmMMm", ".mMMd.", ".mMd..", "..md.."], 19, 5, {'m': 'dbe6ee', 'M': '9fb0bc', 'd': '5c6c7a'})
    for i in range(4): dot(l, 4 + i, 22 - i, 'b3122a'); dot(l, 9 + i, 27 - i, 'b3122a'); dot(l, 5 + i, 22 - i, 'e8344a'); dot(l, 9 + i, 26 - i, 'e8344a')
    put(im, outline(l)); s = layer()
    for x, y in ((26, 13), (28, 11), (24, 15), (17, 4), (15, 6), (19, 3), (27, 16), (13, 5)): dot(s, x, y, 'ffd75a')
    for x, y in ((10, 12), (8, 14), (17, 20), (19, 22)): dot(s, x, y, 'c4d6e2')
    put(im, s)
@icon
def skewer(im):
    for x, y, c in ((5, 15, ('7a9a4a', 'a8c86a', '4a6428')), (12, 12, ('9a6a3a', 'c8945a', '5e3c1c')), (19, 9, ('6a7a9a', '96a8c8', '3c4a64'))):
        l = layer(); art(l, ["..ggg..", ".gGGGg.", "gGGGGGd", "gGwGwGd", "gGGGGGd", ".gGGGd.", "..ddd.."], x, y, {'g': c[0], 'G': c[1], 'd': c[2], 'w': '1a0f08'}); put(im, outline(l))
    l = layer(); line(l, 4, 24, 25, 11, 'c48a54'); line(l, 4, 25, 25, 12, '6e4422')
    art(l, [".mmm", "mmmm", ".mmd", "..d."], 24, 8, {'m': 'ffffff', 'd': '9fb0bc'}); line(l, 4, 21, 7, 21, 'e8344a'); line(l, 6, 26, 9, 24, 'e8344a'); put(im, outline(l))
@icon
def firepot(im):
    g = layer()
    for x in range(3, 29): dot(g, x, 27, 'f07a18' if x % 3 else 'ffc83c'); dot(g, x, 28, 'c43a10')
    for x in (5, 8, 23, 26): dot(g, x, 26, 'f07a18'); dot(g, x, 25, 'ffc83c')
    put(im, g); f = layer(); art(f, ["....o.....", "...oo.o...", "...oyoo.o.", "..ooyyo.oo", ".ooyyyyoo.", ".oyywyyyo.", "ooyywwyyoo", "oyywwwwyyo", "oyywwwwyyo"], 11, 4, FL); put(im, outline(f))
    l = layer(); art(l, [".kkkkkkkk.", "kCCCCCCCCk", ".kkkkkkkk."], 11, 13, {'k': '7a3c1a', 'C': 'e08a50'})
    art(l, ["..cccccccc..", ".cCCCCCCCCd.", "cCCCCCCCCCCd", "cCHCCCCCCCCd", "cCHCCCCCCCdd", "cCCCCCCCCCdd", ".cCCCCCCCdd.", "..dddddddd.."], 10, 16, {'c': 'd07a40', 'C': 'a8522a', 'd': '5e2a10', 'H': 'f0a870'}); put(im, outline(l))
@icon
def take_cover(im):
    put(im, sprite('ironbound_shield', 0, 1)); l = layer()
    for x, y in ((17, 5), (22, 11), (11, 8)):
        for i in range(6): dot(l, x + i, y + 5 - i, 'c48a54' if i < 4 else 'e8344a')
        dot(l, x - 1, y + 6, 'eef3f6')
    put(im, outline(l))
@icon
def clear_spring(im):
    w = layer()
    for x in range(5, 27):
        for y in range(22, 27):
            if ((x - 15.5) / 11) ** 2 + ((y - 24) / 2.8) ** 2 <= 1: dot(w, x, y, '2f7fd0' if y > 23 else '7fc4f4')
    line(w, 9, 23, 14, 23, 'dff4ff'); put(im, outline(w)); l = layer()
    rows = ["....l....", "....L....", "...lL....", "...lLb...", "..lLLb...", "..lLLLb..", ".lwLLLbb.", ".lwLLLLb.", ".lwLLLbb.", "..lLLLb..", "...bbb..."]
    art(l, rows, 11, 6, {'l': 'bfeaff', 'L': '4fb0f0', 'b': '1f62b4', 'w': 'ffffff'}); put(im, outline(l))
    s = layer()
    for x, y in ((7, 12), (24, 10), (22, 17), (8, 18)):
        for a, b in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)): dot(s, x + a, y + b, 'eafcff')
    put(im, s)
names = list(S)
for n in names:
    im = frame(); S[n](im); im.save(f'{OUT}/{n}.png')
Z = 4; W = 8
sh = Image.new('RGBA', (W * 34 * Z, ((len(names) + W - 1) // W) * 34 * Z), (22, 22, 24, 255))
for i, n in enumerate(names):
    j = Image.open(f'{OUT}/{n}.png').resize((32 * Z, 32 * Z), 0); sh.paste(j, ((i % W) * 34 * Z + Z, (i // W) * 34 * Z + Z), j)
sh.save(f'{OUT}/_sheet.png'); print(len(names), names)
