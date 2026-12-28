# THE FIFTEEN ABILITY TILES OF 2026-12-23 (each weapon type its own moves) AND THE LATE ONES, drawn by hand on the family frame and the game item sprites. No PixelLab.
# python3 tools/world-art/weapon-ability-tiles.py <repo assets/icons-bundle/pixel> <out dir> [name...]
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
# ── THE LATE EIGHT (the bow's four and the wand's four, 2026-12-23) ──
WOOD = ('c48a54', '9a6236', '6e4422')
def shaft(l, x0, y0, x1, y1): line(l, x0, y0 - 1, x1, y1 - 1, WOOD[0]); line(l, x0, y0, x1, y1, WOOD[1]); line(l, x0, y0 + 1, x1, y1 + 1, WOOD[2])
def sparks(im, pts, c):
    s = layer()
    for x, y in pts: dot(s, x, y, c)
    put(im, s)
ICE = {'l': 'bfeaff', 'L': '7fc4f4', 'b': '2f7fd0', 'd': '1f4f94', 'w': 'ffffff'}
@icon
def barbed_arrow(im):
    l = layer()
    for i in range(14): dot(l, 5 + i, 26 - i, WOOD[1]); dot(l, 6 + i, 26 - i, WOOD[2]); dot(l, 5 + i, 25 - i, WOOD[0])
    for i in range(3): dot(l, 4 + i, 23 - i, '3f9a3c'); dot(l, 8 + i, 27 - i, '3f9a3c'); dot(l, 5 + i, 23 - i, '8fdc6a')
    from PIL import ImageDraw
    h = layer(); p = ImageDraw.Draw(h); p.polygon([(27, 4), (17, 6), (11, 13), (12, 13), (19, 9), (22, 12), (18, 19), (18, 20), (25, 14)], fill=hx('a8b4be'))
    for x in range(32):
        for y in range(32):
            if h.getpixel((x, y))[3]: dot(l, x, y, 'eef3f6' if x + y < 30 else 'a8b4be' if x + y < 33 else '6c7a86')
    dot(l, 27, 4, 'ffffff')
    put(im, outline(l)); d = layer()
    for x, y in ((25, 18), (20, 21), (26, 24)): art(d, [".r.", ".r.", "rRr", "rrr"], x - 1, y, {'r': 'b3122a', 'R': 'ff6a78'})
    put(im, outline(d))
@icon
def arrowfall(im):
    g = layer()
    for x in range(3, 29): dot(g, x, 27, '7a5c3a'); dot(g, x, 28, '5e4428')
    put(im, g)
    for x, y in ((5, 3), (12, 8), (19, 4), (24, 10)):
        l = layer(); line(l, x, y, x, y + 11, WOOD[0]); line(l, x + 1, y, x + 1, y + 11, WOOD[2])
        art(l, ["mmmM", ".mM."], x - 1, y + 12, {'m': 'eef3f6', 'M': '8a9aa8'}); dot(l, x, y + 14, 'dbe6ee')
        for k in range(3): dot(l, x - 1, y + k, 'e8344a'); dot(l, x + 2, y + k, 'b3122a')
        put(im, outline(l))
    s = layer()
    for x in (5, 12, 19, 25): line(s, x - 2, 26, x - 3, 24, 'b89a68'); line(s, x + 3, 26, x + 4, 24, 'b89a68')
    put(im, s)
@icon
def rime_volley(im):
    for x, y in ((5, 17), (9, 25), (16, 26)):
        l = layer(); n = 10 if y != 26 else 7
        for i in range(n): dot(l, x + i, y - i, WOOD[1]); dot(l, x + i, y - i - 1, WOOD[0])
        art(l, ["...lw", "..lLl", "llLLb", ".LLb.", ".bb.."], x + n - 2, y - n - 3, ICE)
        put(im, outline(l))
    sparks(im, ((6, 8), (8, 11), (22, 5), (26, 14), (24, 19), (12, 27), (5, 22), (27, 24)), 'eafcff')
    sparks(im, ((7, 9), (25, 15), (23, 18), (26, 9)), '7fc4f4')
@icon
def slip_away(im):
    H = ["....cc....", "...cCCc...", "..cCCCCc..", "..cCkkCc..", "..cCkkCc..", "..cCCCCc..", ".cCCCCCCc.", ".cCCdCCCc.", "cCCCdCCCCc", "cCCCdCCCCc", "cCCddCCCCc", "cCCdCCCdCc", "cCCdCCCdCc", ".cCdCCCdc.", ".cddccddc."]
    for x, pal in ((3, {'c': '4c5d74', 'C': '465670'}), (8, {'c': '6c86a0', 'C': '587090'})):
        g = layer(); art(g, H, x, 9, {**pal, 'd': pal['c'], 'k': pal['c']}); put(im, g)
    l = layer(); art(l, H, 16, 8, {'c': '5a9a4a', 'C': '3a6e34', 'd': '234a22', 'k': '0e1a10'}); dot(l, 20, 11, 'ffd75a'); dot(l, 21, 11, 'ffd75a'); put(im, outline(l))
    g = layer()
    for x, a in ((5, 4), (12, 5), (19, 7)): line(g, x, 26, x + a, 26, 'c4d6e2')
    put(im, g)
@icon
def ember_dart(im):
    l = layer()
    for i in range(15):
        w = 1 + i // 4
        for k in range(-w, w + 1): dot(l, 5 + i + k // 2, 26 - i + (k + 1) // 2, 'c43a10' if abs(k) == w else 'f07a18' if abs(k) == w - 1 else 'ffc83c')
    put(im, l); h = layer()
    art(h, [".......yw", ".....yywy", "...ooyyy.", "..ooyyyo.", ".rooyyo..", ".roooo...", "rrrr....."], 18, 4, FL); put(im, outline(h))
    sparks(im, ((6, 18), (9, 15), (13, 11), (12, 25), (17, 23), (21, 19), (5, 22), (25, 16)), 'ffc83c')
    sparks(im, ((7, 16), (15, 26), (20, 22), (11, 9)), 'f07a18')
@icon
def hailfall(im):
    for x0, y0, x1, y1 in ((4, 4, 9, 10), (14, 3, 18, 8), (20, 5, 25, 12), (8, 11, 13, 18)): t = layer(); line(t, x0, y0, x1, y1, '8fb4d0'); line(t, x0 + 2, y0, x1 + 1, y1 - 1, '5c7f9c'); put(im, t)
    B = [".lww.", "lwLLb", "lLLLb", "LLLbd", ".bdd."]
    for x, y in ((7, 9), (16, 7), (23, 12), (12, 17)): l = layer(); art(l, B, x, y, ICE); put(im, outline(l))
    g = layer()
    for x in range(3, 29): dot(g, x, 28, '7fc4f4' if x % 4 else 'eafcff')
    art(g, ["..w....l.....w...l..w....", ".wl.l.lL..l.wL..lL.wl..l.", "wlLlLlLLblLwlLblLLblLblLb"], 4, 25, ICE); put(im, g)
@icon
def ember_bed(im):
    g = layer()
    for x in range(3, 29):
        h = 5 + round(3 * math.sin(math.pi * (x - 3) / 25))
        for y in range(29 - h, 29): dot(g, x, y, '3a1a10')
    for x, y in ((4, 25), (8, 23), (12, 22), (17, 22), (21, 23), (25, 25), (6, 27), (10, 26), (15, 25), (20, 26), (24, 27)): art(g, [".oo.", "oyyo", "royr"], x - 1, y - 1, FL)
    put(im, g)
    F2 = ["..o..", ".oo..", ".oyo.", "oyyo.", "oywyo", "oywyo", ".oyo."]
    for x, y in ((5, 15), (22, 15), (9, 17)): l = layer(); art(l, F2, x, y, FL); put(im, outline(l))
    l = layer(); art(l, ["....o....", "...oo.o..", "...oyoo..", "..ooyyo.o", ".ooyyyoo.", ".oyywyyo.", "ooyywwyoo", "oyywwwyyo", ".oywwwyo.", "..oyyyo.."], 12, 11, FL); put(im, outline(l))
    sparks(im, ((8, 9), (14, 6), (21, 8), (24, 11), (18, 5)), 'ffc83c')
@icon
def hush(im):
    r = layer()
    for a, c in ((13, '3c6ea8'), (12, '7fc4f4')): arc(r, 15.5, 15.5, a, 0, 360, c)
    put(im, r); l = layer()
    art(l, ["...wwwwwww...", ".wwWWWWWWWww.", ".wWWWWWWWWWg.", "wWWWWWWWWWWWg", "wWkkkWWWkkkWg", "wWkkkWWWkkkWg", "wWWkkWWWkkWWg", ".wWWWWkWWWWg.", ".gWWWkkkWWWg.", "..wWWWWWWWg..", "..wWWWWWWWg..", "..wWkWkWkWg..", "...gkgkgkg..."], 9, 8, {'w': 'eee6d2', 'W': 'cdbd96', 'g': '8a7a56', 'k': '1a0f08'})
    put(im, outline(l)); b = layer()
    for x in range(9, 23):
        y = 17 + (1 if 11 < x < 20 else 0)
        dot(b, x, y, '4fb0f0'); dot(b, x, y + 1, '2f7fd0')
    line(b, 22, 18, 25, 21, '2f7fd0'); line(b, 22, 19, 24, 22, '1f4f94')
    for x in (11, 15, 19): dot(b, x, 18, 'eafcff')
    put(im, outline(b))
# ── THE SWORD'S LATE FOUR AND THE AXES' LATE THREE (2026-12-23) ──
STEEL = ('ffffff', 'dbe6ee', '9fb4c2')
@icon
def press_on(im):
    for x, c, d in ((3, '8a5a1a', '6b4414'), (8, 'c88a2a', '8a5a1a'), (13, 'ffc83c', 'c88a2a')):
        l = layer()
        for i in range(8): line(l, x + i, 8 + i, x + i + 2, 8 + i, c); line(l, x + i, 24 - i, x + i + 2, 24 - i, d)
        put(im, outline(l) if x == 13 else l)
    l = layer(); line(l, 14, 15, 26, 15, STEEL[0]); line(l, 14, 16, 28, 16, STEEL[1]); line(l, 14, 17, 26, 17, STEEL[2])
    line(l, 13, 12, 13, 20, 'e8c547'); line(l, 12, 12, 12, 20, 'a8762a'); line(l, 8, 15, 11, 15, WOOD[1]); line(l, 8, 16, 11, 16, WOOD[2]); line(l, 8, 17, 11, 17, WOOD[2]); put(im, outline(l))
@icon
def rimed_edge(im):
    put(im, sprite('barrow_knights_blade', 0, 0)); l = layer()
    for x, y in ((8, 12), (12, 8), (17, 4), (4, 17)): art(l, ["..w..", ".wLl.", ".lLb.", "wLLb.", ".Lbd.", "..d.."], x - 1, y - 2, ICE)
    put(im, outline(l)); sparks(im, ((23, 20), (25, 15), (21, 25), (26, 24), (18, 22), (24, 27)), 'eafcff'); sparks(im, ((24, 20), (26, 16), (20, 24)), '7fc4f4')
@icon
def half_moon(im):
    l = layer(); crescent(l, 14, 17, 14, 185, 355, ['ffffff', 'eef3f6', 'c4d6e2', '9fb4c2', '6c8296'], 8); put(im, outline(l))
    g = layer(); crescent(g, 14, 20, 9, 205, 335, ['7f98aa', '5c7488'], 2); put(im, g)
    l = layer(); line(l, 14, 26, 14, 28, WOOD[1], 3); line(l, 10, 25, 19, 25, 'e8c547'); line(l, 10, 26, 19, 26, 'a8762a'); line(l, 13, 18, 13, 24, STEEL[1]); line(l, 14, 16, 14, 24, STEEL[0]); line(l, 15, 18, 15, 24, STEEL[2]); put(im, outline(l))
    sparks(im, ((4, 25), (26, 24), (7, 27), (24, 27)), 'c4d6e2')
@icon
def measured_guard(im):
    l = layer()
    for i in range(18):
        dot(l, 6 + i, 22 - i, STEEL[0]); dot(l, 7 + i, 22 - i, STEEL[1]); dot(l, 7 + i, 23 - i, STEEL[2])
    for k in range(-3, 4): dot(l, 8 + k, 21 + k, 'e8c547'); dot(l, 8 + k, 22 + k, 'a8762a')
    for i in range(3): dot(l, 5 - i, 24 + i, WOOD[1]); dot(l, 6 - i, 25 + i, WOOD[2]); dot(l, 5 - i, 25 + i, WOOD[1])
    put(im, outline(l))
    for x, y in ((14, 21), (20, 17), (22, 24)):
        b = layer(); art(b, ["ggggg", "gYyyd", "gyyyd", ".gyd.", "..d.."], x, y - 1, {'g': 'e8c547', 'Y': 'fff3b0', 'y': 'd8a534', 'd': '8a5a1a'}); put(im, outline(b))
    sparks(im, ((5, 8), (8, 5), (4, 12), (12, 4)), 'ffd75a')
@icon
def butchers_cut(im):
    w = layer(); crescent(w, 25, 4, 21, 95, 175, ['ff8a7a', 'e8344a', 'b3122a', '7a0a1e'], 6); put(im, outline(w)); d = layer()
    for x, y, n in ((8, 20, 3), (13, 24, 3), (19, 26, 1)): line(d, x, y, x, y + n, 'e8344a'); line(d, x + 1, y, x + 1, y + n, '9a1026')
    put(im, d); a = layer()
    art(a, ["......bb", ".....bkb", "....bkb.", "wwwwwb..", "wggggggd", "wgggggdd", "wggggggd", "wgggggdd", "wwggggd.", "..wwww.."], 17, 4, {'w': 'eef3f6', 'g': 'a8b4be', 'd': '6c7a86', 'k': '5a3a1e', 'b': '8a5a2e'}); put(im, outline(a))
@icon
def windrow(im):
    for x, y in ((3, 13), (9, 12), (15, 11), (21, 10)):
        l = layer(); art(l, ["..y..", ".yYy.", "yYYyo", ".yYo.", "..o..", "..o..", "..o..", "..o..", "..o..", "..o.."], x, y, {'y': 'e8c547', 'Y': 'fff3b0', 'o': '9a6e24'}); put(im, outline(l))
    l = layer()
    for i in range(25):
        w = max(1, round(4 * math.sin(math.pi * i / 24)))
        for k in range(w): dot(l, 3 + i, 24 - i // 4 + k - w // 2, ['ffffff', 'dbe6ee', '9fb4c2', '6c8296'][min(k, 3)])
    put(im, outline(l)); d = layer()
    for x, y in ((6, 27), (13, 26), (20, 25), (25, 23)): dot(d, x, y - 1, 'ff8a7a'); line(d, x, y, x, y + 1, 'e8344a')
    put(im, d)
@icon
def red_wager(im):
    c = layer()
    for y in range(32):
        for x in range(32):
            q = math.hypot(x - 15.5, y - 17)
            if q <= 10.4: dot(c, x, y, 'fff3b0' if q > 9.2 and x + y < 30 else '9a6e24' if q > 9.2 else 'c88a2a' if q > 7.6 else 'e8b83c' if x + y < 33 else 'd09a2e')
    put(im, outline(c)); l = layer()
    art(l, ["....r....", "....r....", "...rRr...", "...rRr...", "..rRRrr..", ".rRpRRrr.", ".rRpRRRr.", "rRppRRRrd", "rRpRRRRrd", "rRRRRRrrd", ".rRRRrrd.", "..rrrrd.."], 11, 8, {'r': 'b3122a', 'R': 'e8344a', 'p': 'ffb0b0', 'd': '7a0a1e'}); put(im, outline(l))
    sparks(im, ((5, 6), (26, 7), (24, 27), (6, 27), (27, 12), (4, 12)), 'ffd75a')
# ── THE HAMMER'S AND THE CROSSBOW'S LATE THREE EACH (2026-12-23) ──
@icon
def anvil_drop(im):
    g = layer()
    for x in range(3, 29): dot(g, x, 26, '9a7a4e'); dot(g, x, 27, '7a5c3a'); dot(g, x, 28, '5e4428')
    for a, b in (((15, 26), (10, 28)), ((16, 26), (22, 28)), ((9, 26), (6, 27)), ((22, 26), (26, 27))): line(g, *a, *b, '1a0f08')
    put(im, g); v = layer()
    for x, y, n in ((8, 4, 5), (12, 3, 4), (19, 3, 4), (23, 4, 5)): line(v, x, y, x, y + n, '9fb4c2')
    put(im, v); l = layer()
    art(l, ["..wwwwwwwwwwwwww..", "wggggggggggggggggd", ".wgggggggggggggdd.", "...wgggggggggdd...", ".....wgggggdd.....", "......wgggdd......", "......wgggdd......", ".....wgggggdd.....", "...wggggggggddd...", "...wgggggggdddd...", "...dddddddddddd..."], 7, 11, {'w': 'dbe6ee', 'g': '7c8a96', 'd': '4a5662'})
    put(im, outline(l)); sparks(im, ((5, 24), (3, 21), (6, 20), (26, 24), (28, 21), (25, 19), (8, 23), (23, 23)), 'ffd75a'); sparks(im, ((4, 23), (27, 23), (7, 21), (24, 21)), 'f07a18')
@icon
def quake_line(im):
    g = layer()
    for x in range(3, 29):
        for y in range(24, 29): dot(g, x, y, '9a7a4e' if y == 24 else '7a5c3a' if y < 27 else '5e4428')
    line(g, 3, 26, 28, 26, '1a0f08'); line(g, 5, 27, 26, 27, 'ffb340')
    put(im, g)
    for x, h, w in ((3, 6, 5), (9, 10, 6), (15, 14, 6), (21, 19, 7)):
        l = layer()
        for i in range(h):
            half = (i + 1) * w / (2 * h)
            for k in range(-round(half), round(half) + 1): dot(l, x + w // 2 + k, 25 - h + i, 'd8c49a' if k < -half / 3 else 'a8875a' if k < half / 2 else '6e5232')
        put(im, outline(l))
    sparks(im, ((6, 14), (12, 10), (18, 6), (8, 17), (14, 12), (20, 4), (4, 17)), 'd8c49a')
@icon
def grudge(im):
    h = layer(); arc(h, 15.5, 16, 12, 0, 360, '7a0a1e', 2); arc(h, 15.5, 16, 10, 0, 360, 'b3122a'); put(im, h); l = layer()
    art(l, ["..wwww.wwww....", ".wgggdwgggdww..", ".wgggdwgggdgdw.", ".wgggdwgggdgdgd", ".wggddwggddgdgd", "wwwwwwwwwdddddd", "wggggggggdggggd", "wgggggggddggggd", ".wgggggddgggdd.", "..wggggggggdd..", "...yyyyyyyy....", "...YyyyyyYo....", "...wgggggdd....", "...wgggggdd...."], 8, 9, {'w': 'eef3f6', 'g': '9fb0bc', 'd': '5c6c7a', 'y': 'e8c547', 'Y': 'fff3b0', 'o': 'a8762a'})
    put(im, outline(l)); c = layer()
    for x, y in ((5, 6), (9, 4), (22, 4), (26, 6)): line(c, x, y, x + 1, y + 2, 'ff8a7a', 1)
    line(c, 15, 3, 15, 5, 'ff8a7a'); put(im, c)
@icon
def give_it_back(im):
    # the shield in front, and every blow it took going back out: eight wedges of light, long and short, on a dull red ring
    h = layer(); arc(h, 15.5, 15.5, 12, 0, 360, '7a0a1e', 2); put(im, h); w = layer()
    for i in range(8):
        a = math.radians(i * 45 + 22.5); far = 13 if i % 2 else 12
        for r in range(7, far + 1):
            t = (r - 7) / (far - 7); wide = 2.2 * (1 - t)
            for k in range(-2, 3):
                if abs(k) <= wide: dot(w, round(15.5 + r * math.cos(a) - k * math.sin(a)), round(15.5 + r * math.sin(a) + k * math.cos(a)), 'fff3b0' if abs(k) < 0.6 and t < 0.6 else 'ffc83c' if t < 0.7 else 'f07a18')
    put(im, outline(w)); l = layer(); art(l, HEATER, 11, 10, PLATE)
    dot(l, 16, 14, 'ffd75a'); dot(l, 16, 15, 'ffd75a'); dot(l, 15, 15, 'e0a030'); dot(l, 17, 15, 'e0a030'); put(im, outline(l))
@icon
def topple(im):
    # a maul coming down on a brute's horned helm, already tipped over, and stars round it
    g = layer()
    for x in range(3, 29): dot(g, x, 26, '9a7a4e'); dot(g, x, 27, '7a5c3a'); dot(g, x, 28, '5e4428')
    put(im, g); m = layer(); line(m, 4, 4, 11, 9, '9a6236', 2); line(m, 4, 6, 10, 10, '5a3418'); put(im, outline(m)); m = layer()
    for i in range(10):
        for j in range(7): dot(m, round(10 + i * 0.62 + j * 0.62), round(12 - i * 0.62 + j * 0.62), 'eef3f6' if j == 0 else 'c4ccd2' if j < 3 else '8a9aa8' if j < 5 else '5c6c7a')
    for i in range(10): dot(m, round(10.6 + i * 0.62 + 3), round(12 - i * 0.62 + 3), '8a9aa8')
    put(im, outline(m)); l = layer()
    art(l, ["bb...........bb", "bBb.........bBb", ".bBb.hhhhh.bBb.", "..bBhhggggdBb..", "...hhgggggddd..", "...hggggggggd..", "...hkkkggkkkd..", "...hgkkggkkgd..", "...hggggggggd..", "...hggdkkdggd..", "....hgdkkdgd..."][::-1], 11, 15,
        {'b': 'f0e2c0', 'B': 'b89a68', 'h': 'aeb9c2', 'g': '6c7a86', 'd': '465362', 'k': '1a0f08'}); put(im, outline(l)); s = layer()
    for x, y in ((24, 6), (27, 11), (6, 20)): dot(s, x, y, 'fff3b0'); [dot(s, x + a, y + b, 'ffc83c') for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))]
    put(im, outline(s))
@icon
def all_together(im):
    # an arrow, a sword, a spear and a spell from the four corners, met on one point
    def shaft(x0, y0, x1, y1, a, b):
        l = layer(); line(l, x0, y0, x1, y1, a); line(l, x0 + 1, y0, x1 + 1, y1, b); return l
    l = shaft(4, 5, 11, 12, WOOD[0], WOOD[2])
    for k in range(3): dot(l, 4 + k, 3 + k, 'e8344a'); dot(l, 3 + k, 6 + k, 'b3122a')
    put(im, outline(l)); l = shaft(4, 27, 12, 19, 'ffffff', '9fb4c2'); line(l, 5, 27, 12, 20, 'dbe6ee'); line(l, 5, 22, 9, 26, 'e8c547'); put(im, outline(l))
    l = shaft(27, 4, 21, 10, WOOD[0], WOOD[2]); art(l, ["..mM", ".mMd", "mMd.", "Md.."], 18, 10, {'m': 'eef3f6', 'M': '9fb0bc', 'd': '5c6c7a'}); put(im, outline(l)); l = layer()
    for i in range(7):
        r = 0.8 + i * 0.35
        for x in range(32):
            for y in range(32):
                if math.hypot(x - (27 - i), y - (27 - i)) <= r: dot(l, x, y, 'dff6ff' if i > 4 and math.hypot(x - 21, y - 21) < 1.6 else '8fdcff' if i > 2 else '3f8fd0')
    put(im, outline(l)); b = layer()
    for r, c in ((7, 'f07a18'), (5, 'ffc83c'), (3, 'fff3b0')):
        for x in range(32):
            for y in range(32):
                dx, dy = x - 15.5, y - 15.5; q = math.hypot(dx, dy)
                if q <= r * (0.5 + 0.5 * abs(math.cos(2 * math.atan2(dy, dx)))): dot(b, x, y, c)
    put(im, outline(b))
@icon
def caltrops(im):
    g = layer()
    for x in range(3, 29):
        for y in range(23, 29): dot(g, x, y, '6b7a4a' if y == 23 and x % 3 else '566a3a' if y < 26 else '3f5030')
    put(im, g)
    C = ["....ww....", "....wg....", "....wg....", "...wggd...", "...wggd...", "..wgggdd..", ".wggddggd.", "wgdd..ddgd", "wd......dd"]
    for x, y in ((11, 5), (4, 16), (18, 16)):
        l = layer(); art(l, C, x, y, {'w': 'ffffff', 'g': '9fb0bc', 'd': '5c6c7a'}); put(im, outline(l))
    v = layer()
    for x, y, n in ((9, 5, 3), (22, 5, 3), (15, 3, 1)): line(v, x, y, x, y + n, '9fb4c2')
    put(im, v); sparks(im, ((8, 15), (22, 15), (15, 15)), 'ffd75a'); sparks(im, ((15, 27), (16, 25), (3, 27), (28, 27)), 'e8344a')
@icon
def limepot(im):
    f = layer()
    for x, y, r in ((9, 9, 5), (17, 7, 5), (23, 11, 4), (14, 12, 4), (6, 14, 3)):
        for a in range(32):
            for b in range(32):
                q = math.hypot(a - x, b - y)
                if q <= r: dot(f, a, b, 'f4ffd8' if q < r - 3 else 'c8f07a' if q < r - 1.2 else '7fb83c')
    put(im, outline(f)); l = layer(); art(l, [".kkkkkkkk.", "kCCCCCCCCk", ".kkkkkkkk."], 11, 13, {'k': '4a5a2a', 'C': 'a8c86a'})
    art(l, ["..cccccccc..", ".cCCCCCCCCd.", "cCCCCCCCCCCd", "cCHCCwwCCCCd", "cCHCwwwwCCCd", "cCCCCwwCCCdd", ".cCCCCCCCdd.", "..dddddddd.."], 10, 16, {'c': '9a9a86', 'C': '7a7a68', 'd': '44443a', 'H': 'd0d0bc', 'w': 'c8f07a'}); put(im, outline(l))
    d = layer()
    for x in (5, 7, 24, 26): line(d, x, 24, x, 26, 'c8f07a'); dot(d, x, 27, '7fb83c')
    for x in range(3, 29): dot(d, x, 28, '7fb83c' if x % 4 else 'c8f07a')
    put(im, d)
@icon
def dug_in(im):
    put(im, sprite('banded_crossbow', 1, -5)); l = layer()
    B = ["..ssssss..", ".sSSSSSSd.", "sSSSSSSSSd", "sSSSSSSSdd", ".dddddddd."]
    for x, y in ((3, 24), (12, 24), (21, 24), (-1, 20), (8, 20), (17, 20)):
        b = layer(); art(b, B, x, y, {'s': 'd8c49a', 'S': 'b89a68', 'd': '7a5c3a'}); put(im, outline(b))
    s = layer(); line(s, 4, 6, 7, 6, 'ffd75a'); line(s, 4, 9, 8, 9, 'ffd75a'); line(s, 4, 12, 7, 12, 'ffd75a'); put(im, s)
# ── THE SWORD AND SHIELD'S AND THE STAFF'S LATE FOUR EACH (2026-12-23) ──
HEATER = ["sssssssssss", "sLllllgggds", "sLlllgggdds", "sLlllgggdds", "sLlllgggdds", "sLlllgggdds", ".sLllgggds.", ".sLllgggds.", "..sLlggds..", "...sLgds...", "....sss...."]
def tri(im, a, b, c, light, dark):
    # a spike from the base a-b to the point c, its near side light
    side = lambda p, q, r: (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])
    m = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
    for x in range(32):
        for y in range(32):
            r = (x, y); d = [side(a, b, r), side(b, c, r), side(c, a, r)]
            if all(v >= -0.6 for v in d) or all(v <= 0.6 for v in d): dot(im, x, y, light if side(m, c, r) <= 0 else dark)
PLATE = {'s': '8a5a2c', 'L': 'eef3f6', 'l': 'a9b6c0', 'g': '7c8a96', 'd': '4a5662'}
@icon
def shield_bash(im):
    b = layer()
    for r, c in ((9, 'f07a18'), (6.5, 'ffc83c'), (3.5, 'fff3b0')):
        for x in range(32):
            for y in range(32):
                dx, dy = x - 20, y - 15; q = math.hypot(dx, dy) * 1.12
                if q <= r * (0.72 + 0.28 * abs(math.cos(4 * math.atan2(dy, dx)))): dot(b, x, y, c)
    put(im, outline(b)); l = layer(); art(l, HEATER, 6, 11, PLATE)
    dot(l, 11, 15, 'ffd75a'); dot(l, 11, 16, 'ffd75a'); dot(l, 10, 16, 'e0a030'); dot(l, 12, 16, 'e0a030'); put(im, outline(l))
    v = layer()
    for y, n in ((13, 2), (17, 2), (21, 3)): line(v, 3, y, 3 + n - 1, y, 'dbe6ee')
    put(im, v); sparks(im, ((27, 7), (28, 21), (22, 25), (14, 6)), 'ffd75a')
@icon
def iron_wall(im):
    T = ["wllllllll", "lLgggggdk", "lLgyygggd", "lLgggggdd", "lLgggggdd", "lLgdddgdd", "lLgdkdgdd", "lLgdddgdd", "lLgggggdd", "lLgggggdd", "lLgggggdd", "lLgyygggd", "lLgggggdk", "ddddddddk"]
    C = {'w': 'ffffff', 'l': 'b8c4cd', 'L': 'dbe6ee', 'g': '7c8a96', 'd': '4a5662', 'k': '2c353e', 'y': 'e0a030'}
    for x, y in ((3, 6), (20, 6), (11, 9)):
        l = layer(); art(l, T, x, y, C); art(l, T[1:], x, y + 5, C); put(im, outline(l))
    g = layer(); line(g, 3, 28, 28, 28, '5e4428'); put(im, g)
@icon
def shield_throw(im):
    # a round shield in flight, tilted, the streaks of its flight behind it
    s = layer()
    for y0, x0, n, c in ((22, 3, 12, 'eef3f6'), (25, 5, 11, 'aeb9c2'), (19, 3, 9, 'aeb9c2'), (27, 9, 8, '7c8a96')): line(s, x0, y0, x0 + n, y0 - round(n * 0.45), c)
    put(im, s); d = layer()
    for x in range(32):
        for y in range(32):
            u, v = (x - 18) * 0.88 + (y - 13) * -0.47, (x - 18) * 0.47 + (y - 13) * 0.88; q = math.hypot(u / 9.4, v / 6.6)
            if q <= 1: dot(d, x, y, ('eef3f6' if v < 0 else '7c8a96') if q > 0.72 else ('ffd75a' if v < 0 else 'e0a030') if q < 0.3 else 'b8433a' if u + v < 0 else '8a2c2a')
    for x, y in ((12, 11), (24, 15), (17, 18), (19, 8)): dot(d, x, y, 'fff3b0')
    put(im, outline(d))
@icon
def bristle(im):
    s = layer()
    for a in range(0, 360, 45):
        at = lambda r, off: (15.5 + r * math.cos(math.radians(a + off)), 15.5 + r * math.sin(math.radians(a + off)))
        tri(s, at(7.5, -17), at(7.5, 17), at(12.8, 0), 'eef3f6', '7c8a96')
    put(im, outline(s)); d = layer()
    for x in range(32):
        for y in range(32):
            q = math.hypot(x - 15.5, y - 15.5)
            if q <= 8.3: dot(d, x, y, '8a5a2c' if q > 6.9 else 'e0a030' if q < 2.2 else 'b3122a' if (x < 16) == (y < 16) else '7a0a1e')
    dot(d, 14, 14, 'fff3b0'); dot(d, 11, 11, 'ff8a7a'); dot(d, 12, 10, 'ff8a7a'); put(im, outline(d))
@icon
def rime_strike(im):
    c = layer()
    for x, y, h, w in ((22, 3, 12, 4), (16, 5, 10, 3), (26, 10, 9, 3), (11, 9, 7, 2)):
        for i in range(h):
            half = w * min(i + 1, h - i) / h
            for k in range(-round(half), round(half) + 1): dot(c, x + k, y + i, 'e9fbff' if k < 0 else 'a6e4ff' if k == 0 else '4fa8e0')
    put(im, outline(c)); b = layer()
    for k, c in enumerate(('dff3ff', 'ffffff', 'a9b6c0', '7c8a96')): line(b, 11 + k, 19 + k // 2, 22 + k, 8 + k // 2, c, 2)
    line(b, 8, 17, 15, 24, 'e0a030', 2); line(b, 5, 26, 10, 21, '6b3f1c', 2); dot(b, 4, 27, 'ffd75a'); dot(b, 5, 27, 'e0a030'); dot(b, 4, 26, 'e0a030')
    put(im, outline(b)); sparks(im, ((6, 7), (8, 12), (19, 25), (24, 22), (28, 25), (15, 27)), 'dff3ff')
@icon
def slow_water(im):
    l = layer(); line(l, 8, 4, 23, 4, 'ffd75a'); line(l, 8, 5, 23, 5, 'c47a22'); line(l, 8, 26, 23, 26, 'ffd75a'); line(l, 8, 27, 23, 27, 'c47a22')
    for i in range(10):
        w = 6 - max(0, i - 2) * 0.8
        for k in range(-round(w), round(w) + 1):
            e = abs(k) >= round(w) - 0.5
            dot(l, 15.5 + k, 6 + i, 'dbe6ee' if e else '2f7fd0' if i > 4 else 'dff3ff' if i == 4 else '56687a'); dot(l, 15.5 + k, 25 - i, 'dbe6ee' if e else '2f7fd0' if i < 5 else 'dff3ff' if i == 5 else '56687a')
    line(l, 15, 15, 15, 20, '6cc0ff'); line(l, 12, 23, 17, 23, '6cc0ff'); line(l, 13, 12, 14, 12, '6cc0ff')
    put(im, outline(l)); plus(im, 25, 20); plus(im, 6, 11)
@icon
def thorn_ward(im):
    l = layer(); art(l, ["yyyyyyyyyyyy", "yLlllgggggdo", "yLllllggggdo", "yLlllgggggdo", "yLllgggggddo", "yLllgggggddo", ".yLlggggddo.", ".yLlggggddo.", "..yLlggddo..", "...yLgddo...", "....yddo....", ".....yo....."], 10, 10, {'y': 'ffd75a', 'o': 'c47a22', 'L': '8fe07a', 'l': '4fb83c', 'g': '2f8a30', 'd': '1c5a24'}); put(im, outline(l))
    v = layer()
    for t in range(0, 361, 4):
        r = 11.5 + 0.9 * math.sin(math.radians(6 * t)); x, y = 15.5 + r * math.cos(math.radians(t)), 15.5 + r * math.sin(math.radians(t)); dot(v, round(x), round(y), '6b4a2a')
        dot(v, round(15.5 + (r - 1) * math.cos(math.radians(t))), round(15.5 + (r - 1) * math.sin(math.radians(t))), '9a6c3c')
    for t in range(15, 360, 36):
        for r in (13, 14): dot(v, round(15.5 + r * math.cos(math.radians(t))), round(15.5 + r * math.sin(math.radians(t))), 'f3e2c0')
    put(im, outline(v))
@icon
def nettle_field(im):
    g = layer()
    for x in range(3, 29): dot(g, x, 26, '566a3a'); dot(g, x, 27, '3f5030'); dot(g, x, 28, '2c3a22')
    put(im, g)
    # three toothed leaves standing out of the ground, the middle one in front, each with a pale vein and its stinging hairs
    N = {'l': '8fe07a', 'g': '4fb83c', 'd': '1f7a34', 'v': 'c8f0a0'}
    LEAF = ["......v......", ".....lvg.....", "....llvgg....", "...llgvggd...", "..l.lgvgd.d..", "...llgvggd...", "..llggvggdd..", ".lllggvgggdd.", "ll.lggvggd.dd", "..lllgvggddd.",
        ".llllgvgggdd.", "lllgggvggggdd", "ll.lggvggd.dd", "..llggvggdd..", "...lggvggd...", "....lgvgd....", ".....gvd.....", "......v......"]
    SMALL = ["....v....", "...lvg...", "..llvgd..", ".l.lvg.d.", "..lgvgd..", ".llgvggd.", "ll.gvg.dd", ".llgvggd.", "..lgvgd..", "...gvd...", "....v...."]
    for a, x, y in ((SMALL, 2, 12), (SMALL, 21, 12), (LEAF, 9, 5)):
        l = layer(); c = x + len(a[0]) // 2; line(l, c, y + len(a) - 1, c, 26, '2f8a30'); art(l, a, x, y, N)
        for q in range(5, len(a) - 2, 4):
            for h in (-1, 1): line(l, c + h, y + q, c + 3 * h, y + q - 2, 'a8e88c')
        put(im, outline(l))
    sparks(im, ((7, 8), (24, 8), (5, 10), (26, 10), (9, 5), (22, 5), (4, 24), (27, 24)), 'f4ffd8')
@icon
def held_breath(im):
    h = layer(); arc(h, 15.5, 15.5, 12, 0, 360, '6cc0ff'); arc(h, 15.5, 15.5, 11, 200, 290, 'ffffff'); arc(h, 15.5, 15.5, 11, 20, 110, '2f7fd0'); put(im, h); l = layer()
    art(l, ["....hhhhhh....", "..hhhhhhhhhh..", ".hhhhhhhhhhhh.", ".hhfffffffohh.", ".hffffffffooh.", ".fbbbffffbbbo.", ".ffffffffffoo.", "fkkkffoffkkkoo", "ffffffoofffooo", "fRRffffffoRRoo", "fRRRffkkfRRRoo", ".fRRffffffRoo.", "..ffffffoooo..", "....oooooo...."], 9, 8,
        {'h': '6b3f1c', 'f': 'f0c090', 'o': 'c88a5a', 'k': '3a2010', 'b': '4a2a12', 'R': 'e88a70'})
    put(im, outline(l)); sparks(im, ((5, 5), (26, 6), (27, 25), (4, 25)), 'dff3ff')
# THE NEXT FIVE ULTIMATE ABILITIES (2026-12-27)
def blob(im, rows, x, y, pal, s=1):
    for j, r in enumerate(rows):
        for i, ch in enumerate(r):
            if ch in pal:
                for a in range(s):
                    for b in range(s): dot(im, x + i * s + a, y + j * s + b, pal[ch])
def flame(im, cx, by, h, w):
    for v in range(h):
        k = v / h; half = w * (1 - k) ** 0.8 * (0.75 + 0.45 * math.sin(k * 3.0)); sw = math.sin(k * 5) * w * 0.22
        for u in range(-round(half), round(half) + 1):
            e = abs(u) / max(1, half); dot(im, round(cx + sw + u), by - v, 'fff3c4' if e < 0.35 and k < 0.45 else 'ffd36a' if e < 0.6 and k < 0.65 else 'f08a2c' if e < 0.9 else 'b8401c')
@icon
def living_flame(im):
    for args in ((11, 27, 21, 6.5), (24, 27, 11, 3.6)): l = layer(); flame(l, *args); put(im, outline(l))
    a = layer(); arc(a, 18, 15, 9, 235, 345, 'ffd36a', 1); put(im, a)
    l = layer(); flame(l, 25, 14, 6, 2); put(im, outline(l)); sparks(im, ((5, 6), (17, 5), (20, 10), (28, 19)), 'ffd36a')
@icon
def get_behind_me(im):
    h = layer()
    blob(h, ["..hhhh..", ".hhhhhh.", ".ffffff.", ".fkffkf.", ".ffffff.", "bbbbbbbb", "bbbbbbbb", "bbbbbbbb", "bbbbbbbb", "bbbbbbbb"], 18, 6, {'h': '6b3f1c', 'f': 'f0c090', 'k': '3a2010', 'b': '3f7a4a'}); put(im, outline(h))
    s = layer()
    for v in range(20):
        w = 8 if v < 11 else 8 * (1 - ((v - 10) / 10) ** 1.6)
        for u in range(-round(w), round(w) + 1):
            e = abs(u) >= round(w) - 0.5 or v == 0; c = 'e0a030' if e else 'a02c24' if (u < 0) == (v < 9) else 'dfe6ea'
            dot(s, 12 + u, 7 + v, 'ffd75a' if e and u < 0 else c)
    for q in range(-2, 3):
        for r in range(-2, 3):
            if abs(q) + abs(r) < 4: dot(s, 12 + q, 16 + r, 'ffd75a' if q + r < 0 else 'c47a22')
    put(im, outline(s))
@icon
def bleed_them_dry(im):
    d = layer()
    for v in range(20):
        w = 0.2 + (v / 13) ** 1.5 * 6.4 if v < 13 else 6.6 * math.sqrt(max(0, 1 - ((v - 13) / 6.6) ** 2))
        for u in range(-round(w), round(w) + 1): dot(d, 15.5 + u, 7 + v, 'ff8a7a' if -4 <= u <= -3 and 12 <= v <= 15 else 'e0402e' if u < 1 else 'b02020' if u < 4 else '7a1414')
    put(im, outline(d))
    for f in (0, 1):
        a = layer(); X = lambda x: 31 - x if f else x
        for k, c in enumerate(('ffffff', 'c4ccd2', '8a9aa8')):
            for t in range(-7 + k, 8 - k): dot(a, X(5 + k + round(abs(t) * 0.25)), 13 + t, c)
        line(a, X(8), 8, X(8), 27, '6b3f1c', 1); line(a, X(9), 8, X(9), 27, '9a6c3c', 1); put(im, outline(a))
@icon
def white_out(im):
    b = layer()
    for y in range(3, 29):
        for x in range(3, 29): dot(b, x, y, ('5f7f98', '7fa3bb', 'a8c8dc', 'cfe4ee')[min(3, max(0, (y + int(3 * math.sin(x * 0.5))) // 8))])
    put(im, b); e = layer()
    for u in range(-9, 10):
        h = 5.4 * math.sqrt(1 - (u / 9.6) ** 2)
        for v in range(-round(h), round(h) + 1): dot(e, 15.5 + u, 14 + v, 'ffffff' if math.hypot(u, v) > 5 else '4fa8e0' if math.hypot(u, v) > 3.4 else 'a6e4ff' if math.hypot(u, v) > 1.5 else 'ffffff')
    put(im, outline(e)); s = layer()
    for x, y, n in ((3, 7, 11), (16, 5, 12), (4, 12, 9), (19, 13, 10), (3, 17, 14), (14, 19, 13), (5, 23, 12), (17, 25, 11)): line(s, x, y + 2, x + n, y, 'ffffff', 1); line(s, x + 2, y + 3, x + n, y + 1, 'dff3ff', 1)
    put(im, s)
@icon
def nothing_wasted(im):
    c = layer()
    blob(c, ["yyyyyyyyyyyy", "yYYYYYYYYYYo", ".yYYYYYYYYo.", ".yYYYYYYYYo.", "..yYYYYYYo..", "...yYYYYo...", ".....yo.....", ".....yo.....", "....yYYo....", "..yYYYYYYo.."], 10, 18, {'y': 'ffd75a', 'Y': 'e0a030', 'o': 'a8641c'}); put(im, outline(c))
    g = layer()
    for v in range(14):
        w = 5.5 - 0.35 * v + 1.2 * math.sin(v * 0.9)
        for u in range(-round(w), round(w) + 1): dot(g, 15.5 + u, 17 - v, 'f4ffd8' if abs(u) < w * 0.35 else '9fe86a' if abs(u) < w * 0.7 else '4fb83c')
    for x, y in ((8, 19), (8, 22), (23, 19), (23, 21), (23, 24)): dot(g, x, y, '9fe86a'); dot(g, x, y + 1, '4fb83c')
    put(im, outline(g)); plus(im, 7, 10); plus(im, 25, 9); sparks(im, ((5, 15), (27, 15), (10, 5), (21, 5)), 'f4ffd8')
# THE LAST TREES' ULTIMATE ABILITIES (2026-12-27)
def fill(im, x0, y0, x1, y1, c):
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1): dot(im, x, y, c)
@icon
def turned_to_a_toad(im):
    t = layer()
    for v in range(-8, 9):
        w = 11.5 * math.sqrt(max(0, 1 - (v / 8.4) ** 2))
        for u in range(-round(w), round(w) + 1): dot(t, 15.5 + u, 19 + v, '9fd45a' if v < -4 else '73944c' if v < 2 else 'e6dcbc' if abs(u) < w - 2 else '557a3e')
    for cx in (9, 22):
        for u in range(-4, 5):
            for v in range(-4, 5):
                r = math.hypot(u, v)
                if r <= 4.2: dot(t, cx + u, 10 + v, '73944c' if r > 3.1 else 'ffd36a')
        fill(t, cx - 2, 10, cx + 2, 10, '1a120a'); dot(t, cx - 1, 8, 'fff3c4')
    for u in range(-8, 9): dot(t, 15.5 + u, 19 + round(1.4 * (1 - (u / 8) ** 2)), '2c4a2c')
    for x, y in ((12, 15), (18, 14), (15, 16), (7, 17), (25, 17)): dot(t, x, y, '3d6234'); dot(t, x + 1, y, '3d6234')
    put(im, outline(t)); sparks(im, ((4, 5), (27, 5), (15, 5), (5, 26), (27, 26)), 'c8f08a')
@icon
def twice_the_size(im):
    g = layer(); line(g, 3, 27, 28, 27, '6b5236', 2); put(im, g)
    def body(x, y, s, c, d):
        l = layer(); fill(l, x - s, y - 9 * s, x + s, y - 7 * s, 'f0c090'); fill(l, x - s, y - 10 * s, x + s, y - 9 * s, '6b3f1c')
        fill(l, x - 2 * s, y - 6 * s, x + 2 * s, y - 3 * s, c); fill(l, x - 2 * s, y - 6 * s, x - 2 * s + s - 1, y - 3 * s, d)
        fill(l, x - 2 * s, y - 2 * s, x - s, y, '4a3524'); fill(l, x + s, y - 2 * s, x + 2 * s, y, '4a3524'); return l
    b = body(18, 26, 2, 'a02c24', 'c8483a'); line(b, 25, 4, 25, 22, '6b3f1c', 2); fill(b, 21, 3, 28, 8, '8a9aa8'); fill(b, 21, 3, 28, 4, 'dfe6ea'); put(im, outline(b))
    put(im, outline(body(7, 26, 1, 'a02c24', 'c8483a')))
    a = layer(); line(a, 7, 6, 7, 12, 'ffd75a', 2); line(a, 5, 8, 7, 6, 'ffd75a'); line(a, 10, 8, 8, 6, 'ffd75a'); put(im, outline(a))
@icon
def reflection(im):
    def mage(l, x, hat, robe, lit, face, gem):
        for v in range(7):
            for u in range(-(v // 2) - 1, v // 2 + 2): dot(l, x + u, 6 + v, hat if u > -1 else lit)
        fill(l, x - 5, 12, x + 5, 12, hat); fill(l, x - 2, 13, x + 2, 15, face)
        for v in range(11):
            w = 3 + v // 3
            for u in range(-w, w + 1): dot(l, x + u, 16 + v, lit if u < -w + 2 else robe)
        dot(l, x - 1, 14, '1a120a'); dot(l, x + 1, 14, '1a120a'); fill(l, x - 1, 19, x + 1, 20, gem)
    r = layer(); mage(r, 22, '6fa8c8', '86c4e0', 'c8ecff', 'dff6ff', 'ffffff'); put(im, outline(r))
    for y in range(4, 28, 4): 
        q = layer(); line(q, 17, y, 27, y, 'dff3ff', 1); put(im, q)
    m = layer(); mage(m, 9, '2e3f8a', '3a4fa8', '5f7ad0', 'f0c090', 'ffd36a'); put(im, outline(m))
    g = layer(); line(g, 15, 4, 15, 27, 'ffffff', 1); line(g, 16, 4, 16, 27, 'a8e4ff', 1); put(im, g)
@icon
def dead_weight(im):
    c = layer()
    for i, t in enumerate(range(150, 381, 15)):
        x, y = 15.5 + 10 * math.cos(math.radians(t)), 17 + 9 * math.sin(math.radians(t))
        fill(c, round(x) - 1, round(y) - 1, round(x) + 1, round(y) + 1, 'c4ccd2' if i % 2 else '8a9aa8'); dot(c, round(x), round(y), '2a2f36')
    put(im, outline(c)); b = layer()
    for u in range(-6, 7):
        for v in range(-6, 7):
            if math.hypot(u, v) <= 6.2: dot(b, 21 + u, 21 + v, '7a8a5a' if v < -2 else '5f6f45' if v < 3 else '43502f')
    fill(b, 17, 19, 19, 20, 'ffd36a'); fill(b, 23, 19, 25, 20, 'ffd36a'); dot(b, 18, 20, '1a120a'); dot(b, 24, 20, '1a120a'); fill(b, 18, 24, 24, 24, '2a1a12'); dot(b, 18, 23, 'fff3c4'); dot(b, 24, 23, 'fff3c4')
    put(im, outline(b)); h = layer(); fill(h, 4, 19, 8, 23, 'f0c090'); fill(h, 3, 24, 8, 28, '6b3f1c'); put(im, outline(h))
    a = layer(); arc(a, 15, 16, 13, 200, 250, 'ffffff', 1); arc(a, 15, 16, 11, 205, 240, 'c4ccd2', 1); put(im, a)
@icon
def battering_ram(im):
    r = layer()
    for y, w in ((8, 9), (13, 12), (18, 12), (23, 9)): line(r, 3, y, 3 + w, y, 'ffd75a' if y in (13, 18) else 'c47a22', 1)
    put(im, r); s = layer()
    for v in range(-10, 11):
        w = 6.5 * math.sqrt(1 - (v / 10.6) ** 2)
        for u in range(-round(w), round(w) + 1): e = abs(u) >= round(w) - 1 or abs(v) == 10; dot(s, 17 + u, 16 + v, ('dfe6ea' if u < 0 else '5c6c7a') if e else 'a02c24' if u < 1 else '7a1f1a')
    for u in range(-3, 4):
        for v in range(-3, 4):
            if abs(u) + abs(v) < 5: dot(s, 17 + u, 16 + v, 'ffd75a' if u + v < 0 else 'c47a22')
    put(im, outline(s)); b = layer()
    for x, y in ((26, 7), (27, 12), (28, 16), (27, 20), (26, 25)): line(b, x - 1, y, x + 1, round(y + (y - 16) * 0.25), 'fff3c4', 2)
    put(im, outline(b))
@icon
def straight_through(im):
    for i, x in enumerate((9, 16, 23)):
        f = layer(); c = ('8e1f1f', '6e2430', '4d2a38')[i]
        for v in range(-9, 10):
            w = 3.2 * math.sqrt(1 - (v / 9.6) ** 2)
            for u in range(-round(w), round(w) + 1): dot(f, x + u, 16 + v, 'e6dcbc' if abs(v) < 2 else c if u < 1 else '3a1820')
        put(im, outline(f))
    a = layer(); line(a, 3, 15, 24, 15, 'ffd36a', 1); line(a, 3, 16, 24, 16, 'f08a2c', 1)
    for k in range(5): line(a, 24 + k, 12 + k - (k > 3), 24 + k, 19 - k + (k > 3), 'ffffff' if k < 2 else 'c4ccd2', 1)
    for y in (13, 18): line(a, 3, y, 6, y, 'fff3c4', 1)
    put(im, outline(a)); sparks(im, ((12, 8), (19, 23), (26, 8), (13, 24)), 'ffd36a')
@icon
def sentry_turret(im):
    g = layer(); line(g, 3, 27, 28, 27, '6b5236', 2); put(im, g)
    l = layer()
    for x in (7, 15, 23): line(l, 15, 17, x, 26, '6b3f1c' if x != 15 else '9a6c3c', 2)
    put(im, outline(l)); b = layer(); fill(b, 5, 13, 22, 16, '9a6c3c'); fill(b, 5, 13, 22, 13, 'c49a5c'); fill(b, 5, 16, 22, 16, '6b3f1c'); fill(b, 8, 17, 9, 19, '5c6c7a')
    for t in range(-9, 10):
        x = 23 - round((abs(t) / 9) ** 2 * 5); fill(b, x, 14 + t, x + 1, 14 + t, 'dfe6ea' if t < 0 else '8a9aa8')
    line(b, 18, 5, 12, 14, 'e6dcbc', 1); line(b, 12, 14, 18, 23, 'e6dcbc', 1); line(b, 12, 12, 27, 12, 'ffd36a', 1); fill(b, 26, 11, 28, 13, 'dfe6ea')
    put(im, outline(b))
@icon
def not_yet(im):
    b = layer()
    for u in range(-9, 10):
        for v in range(-9, 10):
            x, y = u / 9.0, -(v - 1) / 9.0
            if (x * x + y * y - 0.62) ** 3 - x * x * y ** 3 * 1.5 <= 0: dot(b, 15.5 + u, 14 + v, 'ff7a5a' if u < -3 and v < -2 else 'd8321e' if u < 2 else '9c1c18')
    put(im, outline(b)); c = layer()
    for x, y in ((16, 6), (15, 8), (17, 10), (14, 12), (16, 14), (15, 16), (17, 18), (15, 20)): dot(c, x, y, '1a0a0a'); dot(c, x, y + 1, '1a0a0a')
    put(im, c)
    for y in (12,):
        s = layer(); line(s, 9, y, 22, y + 1, 'dfe6ea', 2); line(s, 9, y + 2, 22, y + 3, '8a9aa8', 1)
        for x in (10, 21): dot(s, x, y + 1, '2a2f36')
        put(im, outline(s))
    for args in ((6, 28, 9, 2.4), (25, 28, 9, 2.4), (11, 28, 5, 2), (20, 28, 5, 2)): l = layer(); flame(l, *args); put(im, outline(l))
@icon
def dont_let_go(im):
    a = layer(); line(a, 3, 22, 12, 17, '5c6c7a', 1); line(a, 3, 26, 11, 22, '5c6c7a', 1); line(a, 5, 18, 12, 13, '5c6c7a', 1); put(im, a)
    j = layer(); line(j, 4, 27, 23, 9, '9a6c3c', 2)
    for k in range(6): line(j, 22 + k, 10 - k - (3 - k // 2), 22 + k, 10 - k + (3 - k // 2), 'dfe6ea' if k % 2 else 'c4ccd2', 1)
    put(im, outline(j)); h = layer()
    blob(h, ["..hh......", ".hhhh.....", ".fffk.....", "..ff......", ".gggaaa...", ".ggggaaf..", ".gGgg.....", "..gGbb....", "...bbbbb..", "....bb.bbb", ".......bkk"], 9, 5, {'h': '8e1f1f', 'f': 'f0c090', 'k': '3a2010', 'g': '557a3e', 'G': '3d6234', 'a': '73944c', 'b': '6b3f1c'})
    put(im, outline(h))
@icon
def scarecrow(im):
    f = layer()
    for args in ((7, 28, 8, 2.4), (25, 28, 8, 2.4), (12, 28, 5, 2), (20, 28, 5, 2)): flame(f, *args)
    put(im, outline(f)); p = layer(); fill(p, 15, 12, 16, 28, '6b3f1c'); fill(p, 6, 15, 25, 16, '9a6c3c'); put(im, outline(p)); s = layer()
    fill(s, 9, 14, 22, 17, 'a02c24'); fill(s, 12, 17, 19, 22, '8e1f1f'); fill(s, 14, 18, 15, 19, 'c49a5c')
    for x, y in ((6, 13), (5, 15), (6, 18), (25, 13), (26, 15), (25, 18), (12, 24), (14, 25), (17, 25), (19, 24)): line(s, x, y, x, y + 1, 'ffd36a', 1)
    fill(s, 12, 8, 19, 13, 'e6dcbc'); fill(s, 13, 9, 14, 10, '1a0a0a'); fill(s, 17, 9, 18, 10, '1a0a0a'); line(s, 13, 12, 18, 12, '1a0a0a', 1)
    fill(s, 9, 7, 22, 7, 'c49a5c'); fill(s, 13, 4, 18, 6, '9a6c3c'); fill(s, 13, 6, 18, 6, 'a02c24'); put(im, outline(s))
@icon
def powder_keg(im):
    b = layer()
    for y in range(9, 28):
        w = 8 + round(2 * math.sin((y - 9) / 18 * math.pi))
        for x in range(-w, w + 1): dot(b, 14 + x, y, ('8a9aa8' if x < 0 else '5c6c7a') if y in (11, 12, 24, 25) else '6b3f1c' if (x + 12) % 5 == 0 else 'c49a5c' if x < -4 else '9a6c3c' if x < 4 else '7a4f26')
    for u in range(-3, 4):
        for v in range(-3, 4):
            if abs(u) + abs(v) < 5: dot(b, 14 + u, 18 + v, 'a02c24' if u + v < 1 else '7a1f1a')
    put(im, outline(b)); l = layer(); line(l, 15, 9, 19, 5, 'e6dcbc', 1); line(l, 19, 5, 24, 7, 'e6dcbc', 1); put(im, outline(l))
    s = layer()
    for r, c in ((3, 'f08a2c'), (2, 'ffd36a'), (1, 'ffffff')):
        for u in range(-r, r + 1): dot(s, 25 + u, 8, c); dot(s, 25, 8 + u, c)
        for u in range(-r + 1, r): dot(s, 25 + u, 8 + u, c); dot(s, 25 + u, 8 - u, c)
    put(im, s); sparks(im, ((28, 4), (21, 11), (28, 13), (22, 3)), 'ffd36a')
@icon
def crossed_out(im):
    g = layer(); fill(g, 6, 4, 25, 27, 'e6dcbc'); fill(g, 6, 25, 25, 27, 'c9bfa0'); fill(g, 24, 4, 25, 27, 'c9bfa0')
    for y in (7, 23): line(g, 9, y, 21, y, '8a7a5c', 1)
    put(im, outline(g)); h = layer()
    blob(h, ["..kkkkkk..", ".kkkkkkkk.", "kkkkkkkkkk", "kk..kk..kk", "kk..kk..kk", "kkkkkkkkkk", ".kkk..kkk.", "..kkkkkk..", "..k.kk.k.."], 11, 10, {'k': '3a3038'})
    put(im, h); c = layer()
    line(c, 5, 6, 26, 25, 'd8321e', 3); line(c, 26, 6, 5, 25, 'b02418', 3); line(c, 8, 25, 8, 28, 'b02418', 1); line(c, 23, 24, 23, 27, 'd8321e', 1); put(im, outline(c))
@icon
def back_from_the_page(im):
    b = layer()
    for x in range(-12, 13):
        y = 21 + round(1.5 * math.cos(x / 12 * math.pi)); line(b, 16 + x, y, 16 + x, y + 5, 'e6dcbc' if x else '8a7a5c', 1); dot(b, 16 + x, y + 6, '8e1f1f')
    put(im, outline(b)); h = layer()
    blob(h, [".r......r.", ".rr....rr.", ".rrrrrrrr.", "rrRrrrrRrr", "rrwRrrRwrr", "rrrrrrrrrr", ".rrkkkkrr.", "..rrrrrr..", "rrrrrrrrrr", "rr.rrrr.rr", "rr.rrrr.rr", "k..rrrr..k", "...rrrr...", "....rr...."], 11, 6, {'r': 'a02c24', 'R': '5e1a1f', 'w': 'fff3c4', 'k': '3e1216'})
    put(im, outline(h)); sparks(im, ((6, 9), (25, 11), (7, 16), (26, 17), (24, 5)), 'c23a2a')
@icon
def thrown_back(im):
    a = layer(); arc(a, 13, 16, 9, 270, 450, 'ffd36a', 2); line(a, 13, 7, 4, 7, 'f08a2c', 2); put(im, outline(a))
    j = layer(); line(j, 23, 4, 23, 27, '9a6c3c', 2)
    for k in range(5): line(j, 23 - (k // 2), 3 + k, 24 + (k // 2), 3 + k, 'dfe6ea', 1)
    fill(j, 22, 9, 25, 10, 'a02c24'); put(im, outline(j)); r = layer(); line(r, 13, 25, 7, 25, 'ffd36a', 2)
    for k in range(5): line(r, 4 + k, 25 - k + (k == 4), 4 + k, 26 + k - (k == 4), 'fff3c4', 1)
    put(im, outline(r)); sparks(im, ((20, 13), (19, 19), (21, 16)), 'ffffff')
@icon
def harvest_supper(im):
    t = layer(); fill(t, 3, 23, 28, 25, '9a6c3c'); fill(t, 3, 26, 28, 28, '6b3f1c'); put(im, outline(t)); b = layer()
    for x in range(-8, 9):
        h = round(7 * math.sqrt(1 - (x / 8.6) ** 2)); line(b, 13 + x, 22 - h, 13 + x, 22, 'c47a22' if x < 4 else '9a5418', 1); dot(b, 13 + x, 22 - h, 'ffd36a')
    for x in (8, 12, 16): line(b, x, 18, x + 2, 16, 'fff3c4', 1)
    put(im, outline(b)); m = layer(); fill(m, 21, 14, 26, 22, '9a6c3c'); fill(m, 21, 16, 26, 16, '8a9aa8'); fill(m, 21, 20, 26, 20, '8a9aa8'); fill(m, 27, 16, 27, 20, '6b3f1c'); fill(m, 20, 12, 26, 14, 'ffffff'); put(im, outline(m))
    s = layer()
    for x, h in ((8, 5), (13, 4), (18, 5)): line(s, x, 12 - h, x + 1, 10 - h // 2, 'fff3c4', 1)
    put(im, s)
# FOUR NEW EFFECTS (2026-12-28)
@icon
def hammerfall(im):
    c = layer()
    for x0, y0, x1, y1 in ((15, 24, 3, 28), (15, 24, 9, 28), (15, 24, 21, 28), (16, 24, 28, 27), (6, 26, 3, 23), (25, 26, 28, 22)): line(c, x0, y0, x1, y1, 'f08a2c', 1)
    fill(c, 11, 23, 20, 24, 'ffd36a'); put(im, outline(c)); h = layer()
    line(h, 20, 11, 27, 3, '9a6c3c', 2); line(h, 21, 12, 28, 4, '6b3f1c', 1)
    fill(h, 8, 10, 21, 21, '8a9aa8'); fill(h, 8, 10, 21, 11, 'dfe6ea'); fill(h, 8, 10, 9, 21, 'c4ccd2'); fill(h, 20, 12, 21, 21, '5c6c7a'); fill(h, 8, 20, 21, 21, '5c6c7a'); fill(h, 13, 10, 16, 21, 'c47a22'); fill(h, 13, 10, 14, 21, 'ffd75a')
    put(im, outline(h)); a = layer(); arc(a, 17, 19, 15, 182, 222, 'ffffff', 1); arc(a, 17, 19, 13, 188, 216, 'c4ccd2', 1); put(im, a); sparks(im, ((5, 19), (25, 17), (27, 20), (4, 15)), 'ffd36a')
@icon
def let_fly(im):
    r = layer()
    for q, c in ((13, 'c23a2a'), (12, 'ff8a7a'), (11, 'c23a2a')): arc(r, 15.5, 15.5, q, 265, 345, c, 1); arc(r, 15.5, 15.5, q, 85, 165, c, 1)
    put(im, outline(r))
    for f in (0, 1):
        a = layer(); X = lambda x: 31 - x if f else x; Y = lambda y: 31 - y if f else y
        line(a, X(12), Y(4), X(12), Y(19), '6b3f1c' if f else '9a6c3c', 1); line(a, X(13), Y(4), X(13), Y(19), '9a6c3c' if f else '6b3f1c', 1)
        for k, c in enumerate(('ffffff', 'dfe6ea', 'c4ccd2', 'a7b3bc', '8a9aa8', '5c6c7a')):
            for t in range(-5 + k // 2, 6 - k // 2): dot(a, X(5 + k + round(abs(t) * 0.2)), Y(10 + t), c)
        put(im, outline(a))
@icon
def short_fuse(im):
    b = layer()
    for r, c in ((9, 'b8401c'), (7, 'f08a2c'), (5, 'ffd36a'), (3, 'fff3c4')):
        for t in range(0, 360, 4):
            q = r + (2 if (t // 15) % 3 == 0 and r > 4 else 0); line(b, 19, 18, 19 + q * math.cos(math.radians(t)), 18 + q * math.sin(math.radians(t)), c, 1)
    put(im, outline(b)); a = layer(); line(a, 4, 5, 17, 16, '9a6c3c', 2)
    for k in range(3): line(a, 3 + k * 2, 4 + k * 2 + 3, 5 + k * 2, 3 + k * 2, 'a02c24', 1)
    put(im, outline(a)); f = layer(); arc(f, 12, 9, 6, 250, 360, 'e6dcbc', 1); put(im, outline(f)); g = layer()
    for u, v, c in ((0, 0, 'ffffff'), (1, 0, 'ffd36a'), (-1, 0, 'ffd36a'), (0, 1, 'ffd36a'), (0, -1, 'ffd36a')): dot(g, 11 + u, 4 + v, c)
    put(im, g); sparks(im, ((27, 6), (6, 24), (28, 26), (22, 5), (10, 27)), 'ffd36a')
@icon
def breaking_wave(im):
    w = layer()
    for x in range(3, 29):
        top = 25 - round(17 * max(0, 1 - ((x - 11) / 13.0) ** 2) ** 0.7) if x > 3 else 21
        for y in range(top, 29): dot(w, x, y, 'c8f6ff' if y < top + 2 else '6cc0ff' if y < top + 6 else '3f97dd' if y < top + 12 else '2a63b0')
    for t in range(-100, 150, 4):
        for k, c in ((8, 'ffffff'), (7, 'c8f6ff'), (6, '6cc0ff')): dot(w, 18 + k * math.cos(math.radians(t)), 13 + k * math.sin(math.radians(t)), c)
    put(im, outline(w)); d = layer()
    for x, y in ((26, 6), (28, 12), (24, 4), (27, 17), (7, 6), (5, 11)): fill(d, x, y, x, y + 1, 'ffffff')
    put(im, d); plus(im, 9, 21)
@icon
def bowled_over(im):
    g = layer(); fill(g, 8, 27, 23, 28, '1c232c'); fill(g, 11, 26, 20, 26, '1c232c'); put(im, g)
    h = layer()
    blob(h, ["..bb.......bb...", "..bbb.....bbb...", "...gbb...bbg....", "....ggg.ggg.....", ".a..gggggggg....", ".aa.ggGgggggaa..", "..aagGGggggggaa.", "...aggGgggg...aa", "....ggggggg.....", "...ffffffff.....", "eeffffffffffee..", ".efwkffffwkfe...", "...ffffffff.....", "...fwkkkkwf.....", "....ffffff......"], 8, 6, {'g': 'a02c24', 'G': '5e1a1f', 'b': '6b3f1c', 'a': '73944c', 'f': '8fb05c', 'e': '557a3e', 'w': 'fff3c4', 'k': '1a0a0a'})
    put(im, outline(h)); o = layer(); crescent(o, 14, 13, 13, -20, 85, ('ffffff', 'dfe6ea', '9fb4c0'), 4); crescent(o, 17, 14, 13, 160, 262, ('ffffff', 'dfe6ea', '9fb4c0'), 4); put(im, o)
    for x, y in ((5, 24), (25, 5)): l = layer(); fill(l, x, y, x + 1, y + 1, 'c49a5c'); put(im, outline(l))
@icon
def tear_loose(im):
    g = layer(); fill(g, 3, 24, 28, 28, '6b5236'); fill(g, 3, 24, 28, 24, '8a6c48'); put(im, g)
    for x in (6, 26):
        j = layer(); line(j, x, 11, x, 23, '9a6c3c', 1)
        for k in range(5): line(j, x - (k + 1) // 2, 20 + k, x + (k + 1) // 2, 20 + k, 'c4ccd2', 1)
        fill(j, x, 9, x, 11, 'a02c24'); d = layer(); fill(d, x - 3, 24, x + 3, 25, '4a3826'); put(im, outline(j)); put(im, d)
    c = layer(); fill(c, 11, 24, 21, 26, '3a2a1c'); put(im, c)
    a = layer(); fill(a, 13, 18, 19, 27, 'f08a2c'); fill(a, 14, 16, 18, 27, 'ffd36a'); fill(a, 15, 20, 17, 27, 'fff3c4'); put(im, a)
    j = layer(); fill(j, 15, 8, 17, 19, 'c49a5c'); fill(j, 17, 8, 17, 19, '7a4f26')
    for k in range(9):
        w = k if k < 4 else 7 - k if k < 7 else 0; line(j, 16 - w, 3 + k, 16 + w, 3 + k, 'ffffff' if k < 3 else 'dfe6ea', 1); fill(j, 17, 3 + k, 16 + max(w, 1), 3 + k, '8a9aa8')
    fill(j, 14, 17, 18, 18, 'a02c24'); put(im, outline(j))
    for x, y in ((10, 20), (22, 19), (11, 14), (22, 13)): l = layer(); fill(l, x, y, x + 1, y + 1, '8a6c48'); put(im, outline(l))
    sparks(im, ((12, 17), (20, 16), (21, 22), (11, 23)), 'ffd36a')
@icon
def loose_binding(im):
    b = layer()
    for x in range(-12, 13):
        y = 21 + round(1.5 * math.cos(x / 12 * math.pi)); line(b, 16 + x, y, 16 + x, y + 5, 'e6dcbc' if x else '8a7a5c', 1); dot(b, 16 + x, y + 6, '4a2c6a')
    put(im, outline(b)); a = layer(); arc(a, 16, 20, 11, 200, 250, 'b07ae0', 1); arc(a, 16, 20, 11, 290, 340, 'b07ae0', 1); line(a, 16, 20, 16, 13, 'b07ae0', 1); put(im, a)
    for x, y, t in ((4, 9, 1), (13, 3, 0), (22, 9, -1)):
        l = layer()
        for r in range(8): fill(l, x + (t * r) // 4, y + r, x + 6 + (t * r) // 4, y + r, 'f4ecd0' if r < 6 else 'c9bfa0')
        m = x + 1 + (t * 2) // 4; fill(l, m, y + 1, m + 4, y + 4, '7a3cb0'); dot(l, m + 1, y + 2, 'f4ecd0'); dot(l, m + 3, y + 2, 'f4ecd0'); dot(l, m, y + 4, 'f4ecd0'); dot(l, m + 4, y + 4, 'f4ecd0'); put(im, outline(l))
    sparks(im, ((11, 16), (21, 17), (6, 5), (26, 5)), 'd8b0ff')
names = sys.argv[3:] or list(S)
for n in names:
    im = frame(); S[n](im); im.save(f'{OUT}/{n}.png')
Z = 4; W = 8
sh = Image.new('RGBA', (W * 34 * Z, ((len(names) + W - 1) // W) * 34 * Z), (22, 22, 24, 255))
for i, n in enumerate(names):
    j = Image.open(f'{OUT}/{n}.png').resize((32 * Z, 32 * Z), 0); sh.paste(j, ((i % W) * 34 * Z + Z, (i // W) * 34 * Z + Z), j)
sh.save(f'{OUT}/_sheet.png'); print(len(names), names)
