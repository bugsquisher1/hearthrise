#!/usr/bin/env python3
"""Draws the region sheets: python3 regions.py [greenhaven|barrow_march|morrow_hills]. Writes ../art/<region>-<size>.png and paper.png.
A sheet is terrain on clear ground, drawn afresh for each size of map so that a larger one has more country in it, never bigger pixels.
Distances stretch with the size, except close to a hunting ground or the town, whose drawings do not (warp; world-map.js has the same).
A ground's place is its pin in src/data/hunt-chart.js, never moved. Grounds with no pin there yet have a proposed one in PINS (new=True)."""
import sys, os, math, random
import numpy as np
from PIL import Image
import ink
from ink import *
SIZES = {'s': (564, 456), 't': (564, 590), 'm': (692, 593), 'n': (752, 688), 'l': (976, 968)}  # the map's box at 1366 x 768, 1440 x 900, 1600 x 900, 1920 x 1080 and 2560 x 1440
EDGE, BLEED = 24, 64  # chart to paper's edge; terrain drawn past that edge, for a box a little larger than its sheet
K = [1, 1]; FIXED = []


def set_size(reg, size):
    w, h = SIZES[size]; K[:] = [(w - 2 * EDGE) / 520, (h - 2 * EDGE) / 430]; ink.PAD, ink.W, ink.H = EDGE + BLEED, w + 2 * BLEED, h + 2 * BLEED
    FIXED[:] = list(PINS[reg].values()) + ([(172, 250)] if reg == 'greenhaven' else [])


def warp(x, y):
    """Chart units to this sheet's px."""
    X, Y = x * K[0], y * K[1]; a, b = min(FIXED, key=lambda p: math.hypot(x - p[0], y - p[1])); t = min(1, max(0, (46 - math.hypot(x - a, y - b)) / 24)); t = t * t * (3 - 2 * t)
    return X + (1 - K[0]) * (x - a) * t, Y + (1 - K[1]) * (y - b) * t


def grow(): return 1 + (math.sqrt(K[0] * K[1]) - 1) * .5
def at(f): return lambda s, x, y, *a, **k: f(s, *map(round, warp(x, y)), *a, **k)
def along(f): return lambda s, pts, *a, **k: f(s, [warp(*p) for p in pts], *a, **k)


gorge = ink.gorge
river, road, path, cliff = map(along, (ink.river, ink.road, ink.path, ink.cliff))
hill, cottage, crops, bridge, compass, smoke, reed = map(at, (ink.hill, ink.cottage, ink.crops, ink.bridge, ink.compass, ink.smoke, ink.reed))
pool = lambda s, x, y, rx, ry, *a: ink.pool(s, *warp(x, y), rx * grow(), ry * grow(), *a)
scree = lambda s, x, y, w, h, n, seed: ink.scree(s, *warp(x, y), w * K[0], h * K[1], int(n * K[0]), seed)
wash = lambda s, spots, c, seed, k=.5: ink.wash(s, [(*warp(x, y), rx * K[0], ry * K[1]) for x, y, rx, ry in spots], c, seed, k)
fell = lambda s, x, y, w, h, seed: ink.fell(s, *map(round, warp(x, y)), round(w * K[0]), round(h * grow()), seed)
crag = lambda s, x, y, w, h, seed: ink.crag(s, *map(round, warp(x, y)), round(w * grow()), round(h * grow()), seed)
fall = at(ink.fall)
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'art')
# hunt: (x, y, name's side). The label takes the ground under, right of or left of the drawing.
PINS = {
 'greenhaven': {'mill_cellar': (110, 318), 'millrace_sewer': (226, 330), 'meadowbrook_thicket': (300, 158), 'wickstead': (372, 294),
                'mosslight_glade': (452, 92), 'coppercap_warrens': (474, 34), 'bellstone_cut': (86, 118), 'gallowgate': (200, 170), 'unmarked_catacombs': (284, 338)},
 'barrow_march': {'hasks_ford': (196, 110), 'the_icehouse': (292, 80), 'the_slake': (372, 256), 'muster_barrows': (128, 242), 'pyre_field': (236, 316),
                  'krells_hold': (402, 140), 'ash_gardens': (496, 222), 'the_tanyards': (294, 176), 'lime_kilns': (470, 330), 'sallow_moss': (440, 380),
                  'hobbs_fell': (48, 196), 'the_saltings': (420, 198)},
 'morrow_hills': {'carters_rest': (92, 326), 'ox_road': (232, 296), 'wyvern_roost': (330, 170), 'cobalt_delvings': (176, 170), 'charwood': (438, 268)}}


def keep_out(reg, *more):
    """Where no tree may stand: every ground's drawing and its name, and any other box (x0, y0, x1, y1)."""
    b = [(x * K[0] - 25, y * K[1] - 17, x * K[0] + 25, y * K[1] + 31) for x, y in PINS[reg].values()] + [(*warp(a, t), *warp(c, d)) for a, t, c, d in more]
    return lambda x, y: any(((x - (a + c) / 2) / (c - a) * 1.86) ** 2 + ((y - (t + d) / 2) / (d - t) * 1.8) ** 2 < 1 for a, t, c, d in b)


def near(qs, x, y, r):
    return any(np.min((q[:, 0] - x) ** 2 + (q[:, 1] - y) ** 2) < r * r for q in qs)


def wood(s, spots, n, seed, mix, clear, water=(), gap=4.6, size=(1, 1)):
    """A wood of irregular edge: spots are (x, y, rx, ry). Close in the middle, thinning out to single trees and bushes."""
    spots = [(*warp(x, y), a * K[0], b * K[1]) for x, y, a, b in spots]; n = int(n * K[0] * K[1]); r = random.Random(seed); T = []; tries = 0; A = [a * b for *_, a, b in spots]
    while len(T) < n and tries < n * 40:
        tries += 1; cx, cy, rx, ry = r.choices(spots, A)[0]; a, d = r.uniform(0, 2 * math.pi), abs(r.gauss(0, .52))
        x, y = cx + rx * d * math.cos(a), cy + ry * d * math.sin(a); g = gap * (.8 + d * 1.1)
        if clear(x, y) or near(water, x, y - 1, 5.5) or any((x - u) ** 2 + 2.6 * (y - v) ** 2 < g * g for u, v, _ in T): continue
        T.append((x, y, d))
    for i, (x, y, d) in enumerate(sorted(T, key=lambda t: t[1])):
        k = r.uniform(.85, 1.15) * (size[0] if d < .5 else size[1]); f = r.choices([m[0] for m in mix], [m[1] for m in mix])[0]
        if d > .95 and r.random() < .4: ink.bush(s, int(x), int(y), seed + i); continue
        f(s, int(x), int(y), seed * 97 + i, k)


rust = lambda s, x, y, sd, k=1: oak(s, x, y, sd, k, RUST)
olive = lambda s, x, y, sd, k=1: oak(s, x, y, sd, k, OLIVE)
snag = lambda s, x, y, sd, k=1: dead(s, x, y, sd, k)
char = lambda s, x, y, sd, k=1: dead(s, x, y, sd, k * 1.25, 'ash0')


def meadow(s, n, seed, clear, qs, kinds=('leaf2', 'leaf3', 'ink5')):
    r = random.Random(seed)
    for _ in range(int(n * K[0] * K[1] * 1.25)):
        x, y = r.randint(-BLEED, int(520 * K[0]) + BLEED), r.randint(-BLEED, int(430 * K[1]) + BLEED)
        if clear(x, y) or near(qs, x, y, 6): continue
        for i in range(r.randint(1, 3)): tuft(s, x + r.randint(-6, 6), y + r.randint(-3, 3), r.choice(kinds))


def chain(line, n, seed, w=(26, 60), h=(16, 44), dip=5):
    """Mountains strung along a line: tall ones in no order, foothills before them."""
    r = random.Random(seed); q = spline(line); L = []; n = round(n * K[0] / grow())
    for i in range(n):
        p = q[int((i + r.uniform(.15, .85)) / n * (len(q) - 1))]; t = r.random() ** 1.3
        L.append((int(p[0]), int(p[1] + r.uniform(-dip, dip)), int(w[0] + (w[1] - w[0]) * t), int(h[0] + (h[1] - h[0]) * t)))
    return L


def ranges(s, L, seed, snow=0):
    """Mountains, far ones first: (x, base y, w, h)."""
    for i, (x, y, w, h) in enumerate(sorted(L, key=lambda m: m[1])): x, y = map(round, warp(x, y)); w, h = round(w * grow()), round(h * grow()); peak(s, x, y, w, h, seed + i * 7, snow=h > snow > 0)


TOWN = [  # Havora: a walled town on the river, the Great Hearth's smoke over it
 ".......................o......................",
 ".......................orr....................",
 ".......................orrr...................",
 "......................ooo.....................",
 ".....................oRRro....................",
 "....................oRRRrro...................",
 "....................oRRRrro...................",
 "...........o........obbbppo.........o.........",
 "..........oRo.......obobpoo........oRo........",
 ".........oRRro...o..obbbppo...o...oRRro.......",
 "........oRRRrro.oRo.obobpoo..oRo.oRRRrro......",
 "........obbbppooRRroobbbppo.oRRroobbbppo......",
 "...o.o.oobobpooRRRrroobobpooRRRrroobobpoo.o.o.",
 "..ooooooobbbpobbbpppobbbpppobbbpppobbbpooooooo",
 "..osbbpoooooooooooooooooooooooooooooooooosbbpo",
 "..osobpobsbsbsbsbsboosbbbpoobsbsbsbsbsbsosobpo",
 "..osbbposssssssssssosbbbbbpossssssssssssosbbpo",
 "..osbbpotsststssststosboooobosststsstststosbbpo",
 "..osobposssstsssssssobookkoobsssssstsssssosobpo",
 "..osbbpotsssssststssobokkkkobststssssssstosbbpo",
 "..oooooooooooooooooooookkkkoooooooooooooooooooo",
]
KEY = {'o': 'ink1', 'r': 'red0', 'R': 'red2', 'b': 'bone', 'p': 'sto3', 's': 'sto4', 't': 'sto2', 'k': 'ink0'}


def standing_stones(s, x, y):
    for dx, dy, h in ((-9, 0, 5), (-5, -3, 6), (0, -4, 5), (5, -3, 7), (9, 0, 5), (4, 3, 4), (-4, 3, 6)):
        for j in range(h): s.px(x + dx - 1, y + dy - j, 'ink2'); s.px(x + dx, y + dy - j, 'sto4'); s.px(x + dx + 1, y + dy - j, 'sto2'); s.px(x + dx + 2, y + dy - j, 'ink1')
        s.px(x + dx, y + dy - h, 'ink2'); s.px(x + dx + 1, y + dy - h, 'ink1')


def ruin(s, x, y):
    """A watchtower with its top gone."""
    s.rows(x - 7, y - 15, ["......o.........", "....oobo........", "...obbpo..o.....", "...obbppooo.....", "...obobppo......", "...obbbppo......", "...obbpppo......", "...obobppo......",
                           "...obbbppo......", "...obbppto......", "..oobkkppoo.....", "..obbkktppoo.oo.", ".obbbkkpptpoobpo", "oooooooooooooooo"], KEY)


def windmill(s, x, y):
    s.rows(x - 8, y - 17, ["..oo........oo..", "..oho......oho..", "...oho....oho...", "....oho..oho....", ".....ohoohRo....", "......oooRRro...", ".....ohooorrro..", "....oho.obohooo.",
                           "...oho..obbpoho.", "..oho...obbppoho", "..oo...obobpo.oo", ".......obbbppo..", ".......obbbppo..", "......obbokppo..", "......obbokpppo.", "......ooooooooo."], {**KEY, 'h': 'pap5'})


def shrine(s, x, y):
    s.rows(x - 3, y - 8, ["...o...", "..oRo..", ".oRRro.", "ooooooo", ".obfpo.", ".obfpo.", ".obbpo.", "ooooooo"], {**KEY, 'f': 'fire1'})


def wall(s, pts, seed):
    """A drystone wall over open ground."""
    q = spline(wander([warp(*p) for p in pts], 1.2, seed)); r = random.Random(seed)
    for i, p in enumerate(q):
        if r.random() < .05: continue
        s.px(p[0], p[1] - 1, 'sto4' if i % 3 else 'ink4'); s.px(p[0], p[1], 'sto2' if i % 3 else 'ink3')


def sheep(s, x, y, seed):
    r = random.Random(seed)
    for _ in range(5): a, b = x + r.randint(-11, 11), y + r.randint(-5, 5); s.rows(a, b, ["bbo", "o.o"], KEY)


def art(rows, dx, dy, **more):
    """A small hand-set thing, standing on (x, y)."""
    return at(lambda s, x, y: s.rows(x - dx, y - dy, rows, {**KEY, **more}))


standing_stones, ruin, windmill, shrine, sheep = map(at, (standing_stones, ruin, windmill, shrine, sheep))
wagon = art(["..oooooo...", ".obbbpppo..", ".obbppppo..", ".oooooooooo", ".oWwwwwwo..", "..ooo.ooo..", "..oko.oko..", "...o...o..."], 5, 7, W='cop1', w='cop0')
wreck = art(["....oo.....", "..oobpo....", ".obbppo..o.", ".ooooooooo.", "oWwwwwwo...", "oko.ooo....", ".o...o....."], 5, 6, W='cop1', w='cop0')
pikes = art(["....o....o", "o...o.oooo", "oo..o.oRro", ".o..o.oRo.", ".oo.o.o...", "..o.o.o...", "..oooo...."], 4, 6)
stump = art([".ooo.", "oWWwo", "owwwo", "oo.oo"], 2, 3, W='pap4', w='cop1')
logs = art(["...ooo...", "..oWwo...", ".ooooooo.", "oWwooWwo.", "ooooooooo", "oWwoWwoWo"], 4, 5, W='pap4', w='cop1')
bird = art(["oo.....oo", "ohho.ohho", "..ohohho.", "....oo...", "....oo...", ".....o..."], 4, 3, h='hea0')
adit = art([".ooooo.", "oWWWWWo", "oWkkkwo", "oWkkkwo", "oWkkkwo"], 3, 4, W='cop1', w='cop0')
windlass = art(["o.......o", ".o.ooo.o.", "..oWwwo..", ".o.ooo.o.", ".o..o..o.", "o...o...o", "o..oko..o"], 4, 6, W='cop2', w='cop0')
spoil = art(["....oo.....", "...oBco....", "..oBBcco...", ".oBbBcccoo.", "oBBBbcccbco"], 5, 4, B='cob1', c='cob0')


def rampart(s, pts, seed, breaks=.1):
    """A curtain wall with towers, seen from the south: Krell's, parts of it down."""
    q = spline([warp(*p) for p in pts]); r = random.Random(seed); gap = 0; at_ = {round(len(q) * (i + .5) / max(1, len(q) // 40)) for i in range(max(1, len(q) // 40))}
    for i, p in enumerate(q):
        x, y = round(p[0]), round(p[1])
        if gap > 0: gap -= 1; h = [3, 2, 1, 0, 1, 2][gap % 6]; [s.px(x, y - j, 'sto3') for j in range(h)]; s.px(x, y - h, 'ink3'); s.px(x, y + 1, 'ink3'); continue
        if r.random() < breaks / 6: gap = r.randint(6, 11)
        h = 7 + (1 if i % 4 < 2 else 0)
        for j in range(h): s.px(x, y - j, 'sto4' if (i + j // 2 * 3) % 6 and j % 3 else 'sto2' if j % 3 else 'sto3')
        s.px(x, y - h, 'ink1'); s.px(x, y + 1, 'ink1')
    for i in at_: x, y = round(q[i][0]), round(q[i][1]); s.rows(x - 5, y - 13, ["oo.ooo.oo", "obobbopbo", "obbbbpppo", ".obbbppo.", ".obobppo.", ".obbbppo.", ".obbbpto.", ".obbbppo.", ".obbpppo.", ".obobppo.", ".obbbpto.", ".obbpppo.", ".obbbppo.", "oobbbppoo", "ooooooooo"], KEY)


def greenhaven():
    R = 'greenhaven'; s = Sheet()
    clear = keep_out(R, (144, 206, 198, 252), (12, 384, 66, 440), (214, 62, 306, 80), (238, 170, 362, 194))
    wash(s, [(200, 270, 210, 70), (400, 300, 120, 60), (300, 160, 130, 80), (460, 110, 70, 60)], 'fen', 421, .6); wash(s, [(480, 30, 90, 44)], 'cop2', 422, .3)
    # water: the Meadowbrook rises at the Glade on copper water off Copper Hill, and runs west under Havora
    a = river(s, [(451, 50), (440, 62), (424, 74), (421, 92), (424, 106)], .5, 1.0, 3, 1.2)
    b = river(s, [(262, 58), (270, 78), (252, 96), (238, 112), (234, 140), (240, 166), (228, 188), (236, 210), (226, 234), (228, 262)], .4, 1.0, 4, 2)  # a beck off the Ridge
    c = river(s, [(70, 134), (48, 152), (50, 178), (30, 204), (26, 236), (36, 266), (30, 300)], .5, 1.5, 5, 2.4)
    m = river(s, [(440, 108), (424, 108), (410, 122), (404, 142), (388, 154), (384, 172), (366, 186), (350, 204), (346, 222), (322, 232), (304, 246), (286, 260), (262, 258), (240, 266),
                  (212, 262), (186, 266), (158, 264), (136, 274), (112, 278), (86, 286), (58, 292), (34, 302), (4, 304), (-30, 312)], .9, 3.3, 7, 2.6)
    m1 = pool(s, 74, 288, 13, 7, 8)
    lt = river(s, [(84, 291), (94, 300), (92, 310)], 1.0, 1.0, 9, .5); river(s, [(92, 330), (80, 334), (62, 322), (52, 298)], 1.0, 1.0, 10, 1)  # the mill leat
    sw = river(s, [(222, 314), (228, 298), (218, 284), (222, 268)], .9, 1.1, 12, 1.4)                                                          # the Sewer's outfall
    m2 = pool(s, 474, 384, 15, 7, 13); W_ = [a, b, c, m, lt, sw, m1, m2]
    # roads
    q = [road(s, [(172, 250), (172, 268), (168, 296), (178, 328), (174, 356), (190, 384), (184, 412), (192, 460)], 21),
         road(s, [(196, 238), (212, 246), (232, 250), (246, 262), (252, 280), (280, 288), (308, 302), (334, 298), (352, 314), (392, 316), (416, 296), (436, 272), (470, 270), (500, 260), (552, 262)], 22),
         path(s, [(170, 214), (164, 196), (146, 186), (138, 166), (116, 158), (104, 142)], 23), path(s, [(178, 212), (186, 202), (192, 192)], 24),
         path(s, [(194, 226), (218, 214), (236, 196), (262, 190), (278, 178)], 25), path(s, [(324, 162), (346, 150), (366, 134), (384, 116), (404, 90), (428, 84)], 26),
         path(s, [(470, 74), (478, 66), (474, 56)], 27), path(s, [(170, 300), (150, 310), (134, 318)], 28), path(s, [(174, 330), (194, 336), (204, 336)], 29), path(s, [(400, 314), (424, 326), (440, 344)], 30)]
    # Bellstone Ridge and Copper Hill
    ranges(s, chain([(-14, 50), (90, 46), (200, 54), (330, 46)], 13, 40, (34, 64), (20, 42)) + chain([(0, 78), (60, 84), (130, 70), (200, 78), (286, 66), (366, 58)], 9, 41, (20, 34), (10, 18), 4), 40, 0)
    for i, (x, y, w, h) in enumerate([(412, 20, 44, 14), (520, 22, 46, 16), (446, 16, 50, 17), (504, 48, 40, 15), (440, 40, 34, 12), (528, 66, 34, 12)]): hill(s, x, y, w, h, 60 + i, ('cop2', 'pap1', 'pap5'), 'cop0')
    for i, (x, y, w, h) in enumerate([(12, 122, 34, 9), (150, 104, 38, 10), (126, 130, 30, 8), (330, 72, 40, 10), (372, 60, 34, 9), (290, 420, 44, 10), (336, 428, 52, 13), (250, 428, 36, 8)]): hill(s, x, y, w, h, 80 + i, ('leaf4', 'pap2', 'pap5'))
    scree(s, 70, 98, 60, 8, 30, 90); scree(s, 220, 84, 90, 8, 24, 91); scree(s, 488, 62, 30, 8, 12, 92)
    # farmland round the town and at Wickstead
    for i, (x, y, w, h, k) in enumerate([(94, 184, 20, 9, 0), (118, 186, 17, 8, 1), (100, 198, 20, 8, 2), (204, 216, 16, 8, 1), (246, 214, 17, 8, 1), (244, 228, 17, 9, 0), (252, 202, 16, 8, 3), (196, 286, 17, 9, 0), (128, 288, 20, 8, 1), (134, 340, 20, 9, 3),
                                         (196, 302, 13, 8, 2), (392, 322, 20, 9, 0), (404, 336, 20, 9, 2), (376, 340, 18, 9, 3), (330, 318, 17, 9, 1), (322, 336, 18, 9, 0), (346, 346, 18, 8, 2), (424, 292, 18, 8, 1)]): crops(s, x, y, w, h, 100 + i, k)
    for i, (x, y) in enumerate([(116, 176), (126, 180), (202, 208), (268, 214), (66, 252), (56, 256), (74, 258), (438, 350), (450, 352), (444, 358), (258, 300)]): cottage(s, x, y, 120 + i)
    windmill(s, 272, 244)
    # woods
    mix = [(oak, 6), (olive, 2), (poplar, 1.4), (pine, .8)]; old = [(oak, 5), (pine, 3), (olive, 1)]
    wood(s, [(300, 150, 62, 44), (262, 156, 34, 34), (350, 168, 34, 32), (300, 206, 40, 16), (318, 116, 40, 18)], 250, 201, mix, clear, W_ + q)
    wood(s, [(400, 78, 24, 26), (420, 130, 34, 16), (480, 128, 34, 16), (500, 98, 18, 24), (430, 62, 16, 10)], 120, 202, old, clear, W_ + q, size=(1.12, 1))
    wood(s, [(12, 184, 22, 34), (62, 198, 16, 22), (56, 226, 18, 12)], 62, 203, [(pine, 4), (oak, 3), (poplar, 1)], clear, W_ + q)
    wood(s, [(104, 380, 32, 26), (134, 402, 26, 16)], 58, 204, mix + [(rust, 1.4)], clear, W_ + q); wood(s, [(438, 402, 40, 20), (506, 372, 22, 30), (500, 414, 26, 12)], 84, 205, mix + [(rust, 1.2)], clear, W_ + q)
    wood(s, [(490, 196, 34, 26), (450, 226, 30, 14)], 40, 206, [(olive, 3), (poplar, 2), (oak, 2)], clear, W_ + q, gap=5)
    wood(s, [(228, 372, 24, 24), (264, 340, 12, 16)], 26, 207, [(olive, 2), (oak, 2)], clear, W_ + q, gap=6)
    meadow(s, 150, 300, clear, W_ + q)
    standing_stones(s, 326, 386); ruin(s, 402, 252); shrine(s, 200, 398); sheep(s, 380, 394, 5); sheep(s, 306, 400, 6)
    for i, (x, y) in enumerate([(60, 302), (90, 296), (462, 392), (486, 390), (340, 230), (128, 284), (8, 298)]): reed(s, x, y, 400 + i)
    x, y = map(round, warp(172, 250)); s.rows(x - 23, y - 21, TOWN, KEY); smoke(s, 178, 228, 24, 3)
    bridge(s, 172, 263, 17, rise=2); bridge(s, 246, 263, 15, rise=2); bridge(s, 397, 104, 0); compass(s, 40, 408); return s


def barrow_march():
    """A borderland that lost its war: a cold river in its marshes, barrow fields, a forest cut for pyres, burned ground, Krell's broken wall."""
    R = 'barrow_march'; s = Sheet(); clear = keep_out(R, (12, 384, 66, 440), (142, 42, 196, 56), (376, 120, 428, 172), (398, 236, 436, 262)); r = random.Random(9)
    wash(s, [(150, 270, 200, 130), (330, 350, 160, 80)], 'dun', 401, .9); wash(s, [(300, 40, 330, 60)], 'cold', 402, .7); wash(s, [(258, 180, 110, 70), (390, 288, 110, 36)], 'fen', 403, .9)
    wash(s, [(236, 326, 78, 42)], 'soot', 404, 1.1); wash(s, [(236, 324, 48, 25)], 'ash2', 405, .9); wash(s, [(446, 398, 100, 40)], 'fen', 406, 1); wash(s, [(446, 398, 70, 26)], 'leaf4', 409, .7); wash(s, [(420, 202, 40, 22)], 'bone', 407, .8); wash(s, [(486, 226, 56, 36)], 'soot', 408, .8)
    m = river(s, [(250, -28), (240, -4), (246, 18), (232, 40), (230, 62), (214, 82), (198, 96), (194, 112), (204, 132), (226, 146), (240, 168), (246, 192), (268, 212), (294, 212), (318, 218), (334, 234), (334, 256),
                  (346, 276), (372, 286), (400, 290), (424, 300), (450, 292), (480, 294), (506, 288), (548, 294)], 2.0, 4.0, 31, 2.4)
    t = river(s, [(352, 26), (338, 42), (334, 60), (322, 78), (326, 100), (306, 118), (274, 122), (250, 138), (228, 146)], .5, 1.5, 32, 2.2)
    u = river(s, [(-30, 92), (8, 88), (40, 96), (66, 86), (100, 98), (130, 90), (154, 78), (182, 72), (214, 80)], .7, 1.4, 33, 2.6)
    k = river(s, [(420, 212), (408, 222), (400, 240), (404, 262), (392, 288)], .4, .8, 34, 1.4)
    z = river(s, [(456, 292), (452, 310), (430, 330), (420, 352), (414, 372)], .8, 1.2, 35, 2)
    P = [pool(s, 326, 92, 9, 5, 36, 'ink3'), pool(s, 366, 287, 29, 8, 37)]
    for i, a in enumerate([(402, 384, 12, 5), (480, 398, 13, 5), (424, 412, 16, 5), (398, 402, 8, 3.5), (458, 418, 10, 4), (502, 388, 9, 4), (222, 164, 7, 3), (266, 192, 8, 3), (284, 228, 8, 3), (318, 238, 7, 3), (228, 200, 7, 3), (314, 284, 9, 3.5), (430, 284, 8, 3)]): P.append(pool(s, *a, 38 + i))
    W_ = [m, t, u, k, z] + P
    q = [road(s, [(-30, 142), (6, 146), (40, 136), (78, 142), (116, 132), (148, 132), (162, 114), (177, 104)], 41), road(s, [(220, 112), (236, 104), (256, 114), (262, 132), (272, 148), (306, 152), (340, 146), (376, 156)], 42),
         road(s, [(424, 158), (446, 162), (458, 182), (468, 204), (476, 214)], 43), road(s, [(500, 248), (508, 264), (496, 284), (494, 300), (484, 312)], 44), path(s, [(462, 352), (452, 358), (446, 364)], 45),
         path(s, [(118, 134), (132, 156), (124, 184), (134, 206), (130, 222)], 46), path(s, [(144, 264), (160, 284), (186, 294), (200, 310), (212, 318)], 47), path(s, [(260, 312), (286, 300), (300, 276), (322, 262), (334, 246), (356, 224), (380, 208), (396, 202)], 48),
         path(s, [(104, 246), (84, 238), (70, 222), (58, 212)], 49), path(s, [(262, 134), (268, 150), (276, 160)], 50), path(s, [(400, 160), (404, 172), (410, 180)], 51), path(s, [(236, 104), (252, 92), (268, 86)], 52)]
    ranges(s, chain([(-14, 46), (80, 40), (166, 44)], 8, 142, (34, 60), (22, 42)) + chain([(6, 68), (70, 66), (130, 62)], 5, 143, (20, 32), (10, 18), 3) + chain([(286, 34), (400, 34), (540, 42)], 14, 144, (38, 68), (28, 52)) + chain([(350, 60), (430, 62), (530, 72)], 9, 145, (24, 40), (14, 24), 4), 140, 22)
    rampart(s, [(332, 126), (352, 130), (376, 138)], 12, .2); rampart(s, [(428, 142), (456, 138), (492, 146), (520, 142), (565, 148)], 13, .16)
    for i, (x, y, w, h) in enumerate([(18, 176, 44, 13), (80, 168, 46, 12), (12, 216, 40, 11), (98, 212, 30, 8), (310, 134, 40, 9)]): hill(s, x, y, w, h, 160 + i)
    cliff(s, [(384, 162), (404, 166), (424, 162), (440, 154)], 7, 170); cliff(s, [(414, 316), (436, 320), (456, 346), (486, 350), (516, 340), (548, 346)], 9, 171)
    # the barrows: long low mounds in rows, a dead army's worth
    for i, (x, y, k) in enumerate(sorted([(86, 262, 1), (106, 276, 1), (152, 270, 1), (74, 286, 1), (128, 292, 1.7), (98, 302, 1), (168, 252, 1), (62, 306, 1), (150, 312, 1), (112, 324, 1), (44, 276, 1), (30, 298, 1), (46, 326, 1.3), (80, 330, 1), (20, 262, 1), (170, 290, 1), (178, 230, 1), (18, 326, 1), (138, 334, 1), (64, 350, 1), (96, 352, 1), (28, 356, 1)], key=lambda b: b[1])):
        w, h = round((19 - i % 3 * 2) * k), round((8 - i % 2) * k); hill(s, x, y, w, h, 180 + i, ('leaf3', 'och1', 'pap4'), 'ink2'); X, Y = map(round, warp(x, y)); s.rows(X - 1, Y - 3, ["ooo", "kkk", "kkk"], {'o': 'ink2', 'k': 'ink0'})
    # the burned ground round the Pyre Field
    for x, y in [(196, 338), (278, 330), (266, 344), (214, 350), (246, 352), (184, 322), (292, 316)]:
        X, Y = map(round, warp(x, y)); s.rows(X - 5, Y - 6, ["....f......", "...fF.f....", "...FF.F....", ".ooooooooo.", "okcokcokcko", ".ooooooooo.", "okcokcokcko"], {'o': 'ink1', 'k': 'ink0', 'c': 'cop0', 'f': 'fire2', 'F': 'fire1'}); ink.smoke(s, X, Y - 7, 16, x)
    for i in range(44): x, y = warp(236 + r.gauss(0, 44), 330 + r.gauss(0, 20)); ink.dead(s, int(x), int(y), 500 + i, .8, 'ash0') if i % 2 == 0 and clear(x, y) == 0 else None
    # what the armies left: pikes and colors standing in the mud
    for x, y in [(166, 146), (182, 150), (150, 158), (236, 128), (218, 96), (172, 88), (268, 164), (346, 164), (330, 170), (190, 272), (222, 272)]: pikes(s, x, y)
    # Pine Slope, half of it felled for the pyres
    for i in range(34):
        x, y = 78 + r.gauss(0, 34), 206 + r.gauss(0, 12)
        if not clear(*warp(x, y)) and not near(q, *warp(x, y), 6): stump(s, x, y)
    for x, y in [(98, 196), (112, 222), (26, 208)]: logs(s, x, y)
    wood(s, [(36, 172, 34, 14), (86, 180, 30, 10), (10, 232, 20, 20), (18, 196, 24, 14)], 120, 211, [(pine, 1)], clear, W_ + q, gap=4.2, size=(1.15, .95))
    wood(s, [(34, 116, 26, 10), (150, 74, 26, 9)], 30, 212, [(pine, 1)], clear, W_ + q, gap=4.5)
    wood(s, [(184, 206, 30, 22), (206, 246, 26, 16)], 46, 213, [(snag, 3), (olive, 1), (rust, 3)], clear, W_ + q, gap=5.2)
    wood(s, [(330, 340, 46, 22), (300, 390, 46, 26), (190, 398, 52, 20), (110, 390, 30, 14)], 130, 214, [(olive, .7), (rust, 4), (snag, 2)], clear, W_ + q, gap=4.6)
    wood(s, [(480, 110, 34, 14), (506, 136, 20, 12)], 34, 215, [(pine, 3), (snag, 1)], clear, W_ + q, gap=4.6)
    wood(s, [(440, 408, 72, 22), (400, 372, 24, 10), (500, 372, 20, 12)], 48, 216, [(snag, 5), (olive, 1)], clear, P, gap=6)
    for i in range(110):
        x, y = (446 + r.gauss(0, 38), 396 + r.gauss(0, 15)) if i < 50 else (256 + r.gauss(0, 34), 190 + r.gauss(0, 24)) if i < 90 else (380 + r.gauss(0, 40), 296 + r.gauss(0, 5))
        if not clear(*warp(x, y)) and not near(q, *warp(x, y), 5): reed(s, x, y, 600 + i)
    meadow(s, 110, 301, clear, W_ + q, ('och0', 'ink5', 'ink4')); scree(s, 330, 120, 50, 14, 20, 172); scree(s, 480, 362, 70, 6, 26, 173); scree(s, 404, 174, 34, 4, 14, 174)
    ruin(s, 96, 120); ruin(s, 344, 200); standing_stones(s, 210, 424)
    for i, (x, y, w, h, k) in enumerate([(150, 182, 17, 8, 3), (160, 160, 18, 8, 3)]): crops(s, x, y, w, h, 130 + i, k)
    bridge(s, 334, 247, 17, stone=False, rise=1); bridge(s, 501, 290, 15, rise=2); compass(s, 40, 408); return s


def morrow_hills():
    """High moor: fells that climb in steps under a snow range, heather, tarns and peat, walled sheep pasture, a river in its gorge, the crags of the
    pass, and the south's one wood, burned down to charcoal."""
    R = 'morrow_hills'; s = Sheet(); clear = keep_out(R, (12, 384, 66, 440), (306, 140, 354, 202)); r = random.Random(19)
    wash(s, [(120, 200, 190, 90), (420, 190, 170, 60), (300, 340, 170, 60), (180, 400, 190, 60)], 'fen', 411, .7); wash(s, [(90, 200, 150, 74), (430, 180, 130, 50), (190, 392, 130, 40), (330, 384, 100, 40)], 'moor', 412, 1); wash(s, [(270, 40, 330, 70)], 'cold', 414, .8)
    wash(s, [(438, 278, 84, 46)], 'soot', 415, 1.1); wash(s, [(438, 272, 46, 24)], 'ash2', 416, .9)
    m = river(s, [(262, 72), (252, 96), (262, 122), (244, 146), (240, 174), (224, 198), (236, 224), (226, 250), (232, 274), (230, 298), (238, 322), (228, 348), (246, 374), (240, 400), (258, 424), (262, 460)], .8, 3.4, 51, 2.6)
    t = river(s, [(120, 196), (112, 216), (130, 236), (152, 246), (170, 262), (200, 266), (226, 262)], .5, 1.3, 52, 2.2); u = river(s, [(470, 330), (448, 344), (420, 340), (392, 356), (352, 352), (318, 368), (280, 364), (250, 378)], .5, 1.5, 53, 2.4)
    v = river(s, [(478, 214), (456, 220), (430, 212), (404, 224), (380, 218), (356, 228), (330, 250), (290, 256), (262, 246), (232, 246)], .5, 1.2, 56, 2)
    W_ = [m, t, u, v, pool(s, 484, 324, 17, 7, 54), pool(s, 56, 240, 13, 5, 55), pool(s, 120, 194, 11, 4.5, 57), pool(s, 482, 212, 12, 5, 58), pool(s, 396, 384, 10, 4, 59), pool(s, 20, 196, 9, 3.5, 60)]
    q = [road(s, [(-30, 350), (4, 346), (32, 352), (62, 344), (92, 348), (126, 342), (150, 326), (180, 322), (208, 306)], 61), road(s, [(256, 300), (276, 286), (300, 280), (306, 258), (296, 236), (306, 214), (326, 204)], 62),
         road(s, [(352, 176), (366, 156), (360, 134), (378, 114), (392, 92), (384, 66), (400, 42), (398, 14), (408, -30)], 63), path(s, [(302, 270), (330, 262), (356, 270), (384, 262), (412, 270)], 64), path(s, [(296, 232), (270, 216), (252, 204), (226, 190), (202, 180)], 65),
         path(s, [(112, 346), (128, 370), (120, 396), (136, 424), (134, 458)], 66)]
    free = lambda x, y, w, h: not any(abs(x - a) < w / 2 + 26 and y - h - 18 < b < y + 20 for a, b in PINS[R].values()) and not any(np.min(np.hypot((p[:, 0] - warp(x, y)[0]) / (w * K[0] / 2 + 3), (p[:, 1] - warp(x, y - h / 2)[1]) / (h / 2 + 5))) < 1 for p in W_ + q)
    ranges(s, chain([(-10, 66), (110, 60), (250, 56), (360, 60)], 17, 241, (40, 72), (32, 56)) + chain([(430, 56), (530, 58)], 6, 242, (42, 68), (32, 54)) + chain([(-6, 92), (90, 94), (200, 96), (336, 98)], 12, 243, (26, 44), (16, 30)) + chain([(424, 94), (530, 98)], 6, 244, (26, 42), (18, 30)), 240, 24)
    # the fells, back to front, wherever the water, the roads and the grounds leave room
    for i, (x, y, w, h) in enumerate(sorted([(26, 132, 96, 25), (92, 128, 84, 21), (140, 138, 60, 17), (206, 126, 66, 19), (6, 162, 60, 18), (62, 168, 96, 25), (112, 164, 40, 13), (22, 192, 70, 17), (74, 208, 80, 19), (6, 226, 46, 14), (92, 266, 78, 18), (48, 280, 70, 17), (12, 286, 56, 16), (166, 230, 58, 15), (190, 244, 40, 11), (174, 296, 48, 12), (150, 282, 56, 13), (196, 372, 58, 17), (160, 396, 78, 20), (206, 416, 66, 18), (178, 432, 80, 18), (90, 430, 60, 15), (34, 372, 56, 11),
                                              (292, 408, 80, 21), (340, 420, 90, 24), (396, 410, 78, 21), (442, 424, 96, 25), (500, 404, 74, 21), (524, 426, 70, 20), (446, 388, 70, 16), (330, 332, 78, 18), (288, 338, 50, 13), (448, 132, 84, 23), (506, 140, 80, 22), (474, 160, 70, 18), (436, 176, 70, 19), (512, 184, 70, 19), (478, 196, 54, 14), (274, 210, 44, 13), (366, 248, 60, 14), (400, 236, 44, 11), (264, 232, 34, 10), (520, 236, 50, 14), (346, 392, 64, 15)], key=lambda f: f[1])):
        if free(x, y, w, h): fell(s, x, y, w, h, 260 + i)
    # the pass: rock towers either side of the road, wyverns over them
    for i, (x, y, w, h) in enumerate([(284, 138, 34, 34), (312, 134, 26, 26), (270, 152, 26, 22), (292, 160, 30, 22), (404, 136, 36, 38), (430, 146, 28, 24), (388, 158, 30, 27), (410, 168, 30, 20), (384, 184, 26, 17), (278, 178, 22, 13), (300, 190, 20, 11)]): crag(s, x, y, w, h, 300 + i)
    for x, y in [(318, 112), (346, 126), (420, 114), (288, 104), (366, 200)]: bird(s, x, y)
    scree(s, 330, 200, 56, 6, 26, 90); scree(s, 390, 196, 34, 8, 18, 92); scree(s, 250, 120, 20, 10, 12, 94)
    # the river's gorge and its fall
    gorge(s, m, 128, 210, 9, 95); gorge(s, m, 290, 350, 7, 97); cliff(s, [(206, 142), (222, 146), (238, 145)], 11, 96); cliff(s, [(250, 145), (262, 147), (276, 142)], 11, 98); fall(s, 241, 144, 14, 7)
    # Cobalt Delvings: old workings, their spoil still blue
    for x, y in [(140, 186), (150, 194), (206, 194), (214, 160), (142, 160), (196, 202)]: spoil(s, x, y)
    for x, y in [(148, 176), (208, 176)]: windlass(s, x, y)
    for x, y in [(132, 172), (220, 172)]: adit(s, x, y)
    # the ore train that never got down the Ox Road
    for i, (x, y) in enumerate([(176, 320), (194, 312), (268, 290), (286, 282), (304, 262), (298, 240)]): (wreck if i % 3 == 1 else wagon)(s, x, y)
    # the Charwood: standing char round a floor of stumps and Gault's burning clamps
    wood(s, [(438, 246, 62, 18), (486, 286, 30, 26), (392, 290, 28, 22), (498, 250, 24, 22), (440, 316, 50, 12)], 190, 221, [(char, 6), (pine, 2), (rust, .8), (snag, 1)], clear, W_ + q, gap=4.6)
    for i in range(26):
        x, y = 438 + r.gauss(0, 34), 288 + r.gauss(0, 13)
        if not clear(*warp(x, y)): stump(s, x, y)
    for i, (x, y) in enumerate([(394, 268), (482, 272), (462, 312), (412, 308), (500, 294), (404, 246), (474, 244)]):
        if clear(*warp(x, y)): continue
        hill(s, x, y, 17, 9, 280 + i, ('ash0', 'ash1', 'ash2'), 'ink0'); X, Y = map(round, warp(x, y)); s.rows(X - 3, Y - 3, ["f..F.f", ".F.f.."], {'f': 'fire2', 'F': 'fire1'}); smoke(s, x, y - 9, 26, i + 4)
    wood(s, [(38, 262, 26, 8), (194, 344, 16, 10), (130, 372, 22, 12), (280, 396, 20, 14), (350, 372, 24, 8), (470, 364, 34, 8), (330, 226, 14, 10)], 70, 222, [(pine, 6), (snag, 1)], clear, W_ + q, gap=4.4)
    # sheep pasture walled off the moor, and the peat cuttings
    for i, w in enumerate([[(-8, 330), (28, 328), (56, 316), (66, 296)], [(-8, 304), (20, 306), (56, 316)], [(24, 306), (30, 328)], [(120, 366), (150, 362), (186, 354), (210, 350)], [(20, 366), (58, 366), (92, 370), (112, 384)], [(60, 366), (66, 392)], [(120, 316), (134, 302), (156, 306), (160, 318)], [(316, 306), (340, 308), (366, 300), (376, 316)], [(334, 432), (360, 426), (400, 430)]]): wall(s, w, 71 + i)
    for x, y, i in ((12, 318, 1), (44, 322, 2), (166, 346, 2), (346, 298, 3), (40, 376, 5), (90, 384, 6), (146, 314, 7), (310, 320, 8), (420, 394, 9)): sheep(s, x, y, i)
    for i in range(60):
        x, y = (84 + r.gauss(0, 50), 236 + r.gauss(0, 14)) if i < 34 else (330 + r.gauss(0, 60), 372 + r.gauss(0, 10)); X, Y = map(round, warp(x, y))
        if clear(X, Y) or near(W_ + q, X, Y, 7): continue
        for j in range(r.randint(3, 7)): s.px(X + j, Y, 'ink3'); s.px(X + j, Y + 1, 'ink5')
    meadow(s, 170, 302, clear, W_ + q, ('hea1', 'och0', 'ink5', 'hea0')); standing_stones(s, 92, 226); ruin(s, 372, 334); ruin(s, 146, 150); shrine(s, 288, 270)
    cottage(s, 150, 416, 4, ('ink3', 'ink4', 'ink2')); cottage(s, 142, 422, 5, ('ink3', 'ink4', 'ink2'))
    for i, (x, y) in enumerate([(470, 330), (498, 330), (46, 244), (68, 243), (250, 392), (236, 336), (112, 198), (474, 216)]): reed(s, x, y, 800 + i)
    compass(s, 40, 408); return s


def exact(im):
    """The same pixels with a palette of just the inks used (Pillow's own quantize merges close ones)."""
    a = np.asarray(im); u, i = np.unique(a.reshape(-1, 4), axis=0, return_inverse=True); o = Image.fromarray(i.reshape(a.shape[:2]).astype(np.uint8), 'P')
    o.putpalette(u[:, :3].tobytes()); o.info['transparency'] = u[:, 3].tobytes(); return o


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); save = lambda im, n: (im.save(os.path.join(OUT, n + '.png'), optimize=True), print(n, im.size, os.path.getsize(os.path.join(OUT, n + '.png')) // 1024, 'KB'))
    for f in (greenhaven, barrow_march, morrow_hills):
        if len(sys.argv) > 1 and f.__name__ not in sys.argv[1:]: continue
        for z in os.environ.get('SIZE', ' '.join(SIZES)).split(): set_size(f.__name__, z); save(exact(f().image()), f.__name__ + '-' + z)
    save(parchment(11, 1200, 1080).quantize(16, dither=0), 'paper')
