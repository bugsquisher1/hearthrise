#!/usr/bin/env python3
"""Draws the region sheets: python3 regions.py [greenhaven|barrow_march|morrow_hills]. Writes ../art/<region>-<size>.png and paper.png.
A sheet is terrain on clear ground, drawn afresh for each size of map so that a larger one has more country in it, never bigger pixels.
Distances stretch with the size, except close to a hunting ground or the town, whose drawings do not (warp; world-map.js has the same).
A ground's place is its pin in src/data/hunt-chart.js, never moved. Grounds with no pin there yet have a proposed one in PINS (new=True)."""
import sys, os, math, random
import numpy as np
import ink
from ink import *
SIZES = {'s': (564, 456), 't': (564, 590), 'm': (692, 593), 'l': (836, 753)}  # the map's box at 1366 x 768, 1440 x 900, 1920 x 1080 and 2560 x 1440
EDGE, BLEED = 24, 40  # chart to paper's edge; terrain drawn past that edge, for a box a little larger than its sheet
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


river, road, path, cliff = map(along, (ink.river, ink.road, ink.path, ink.cliff))
hill, cottage, crops, bridge, compass, smoke, reed = map(at, (ink.hill, ink.cottage, ink.crops, ink.bridge, ink.compass, ink.smoke, ink.reed))
pool = lambda s, x, y, rx, ry, *a: ink.pool(s, *warp(x, y), rx * grow(), ry * grow(), *a)
scree = lambda s, x, y, w, h, n, seed: ink.scree(s, *warp(x, y), w * K[0], h * K[1], int(n * K[0]), seed)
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


standing_stones, ruin, windmill, shrine, sheep = map(at, (standing_stones, ruin, windmill, shrine, sheep))


def greenhaven():
    R = 'greenhaven'; s = Sheet()
    clear = keep_out(R, (144, 206, 198, 252), (12, 384, 66, 440), (214, 62, 306, 80), (238, 170, 362, 194))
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
    R = 'barrow_march'; s = Sheet(); clear = keep_out(R, (12, 384, 66, 440), (142, 42, 196, 56), (376, 120, 428, 172), (398, 236, 436, 262))
    m = river(s, [(250, -28), (240, -4), (246, 18), (232, 40), (230, 62), (214, 82), (198, 96), (194, 112), (204, 132), (226, 146), (240, 168), (246, 192), (268, 212), (294, 212), (318, 218), (334, 234), (334, 256),
                  (346, 276), (372, 286), (400, 290), (424, 300), (450, 292), (480, 294), (506, 288), (548, 294)], 2.0, 3.6, 31, 2.4)
    t = river(s, [(352, 26), (338, 42), (334, 60), (322, 78), (326, 100), (306, 118), (274, 122), (250, 138), (228, 146)], .5, 1.5, 32, 2.2)
    u = river(s, [(-30, 92), (8, 88), (40, 96), (66, 86), (100, 98), (130, 90), (154, 78), (182, 72), (214, 80)], .7, 1.4, 33, 2.6)
    k = river(s, [(420, 212), (408, 222), (400, 240), (404, 262), (392, 288)], .4, .8, 34, 1.4)
    z = river(s, [(456, 292), (452, 310), (430, 330), (420, 352), (414, 372)], .8, 1.2, 35, 2)
    P = [pool(s, 326, 92, 9, 5, 36, 'ink3'), pool(s, 366, 287, 29, 8, 37)]
    for i, a in enumerate([(402, 384, 12, 5), (480, 398, 13, 5), (424, 412, 16, 5), (398, 402, 8, 3.5), (458, 418, 10, 4), (502, 388, 9, 4)]): P.append(pool(s, *a, 38 + i))
    W_ = [m, t, u, k, z] + P
    q = [road(s, [(-30, 142), (6, 146), (40, 136), (78, 142), (116, 132), (148, 132), (162, 114), (177, 104)], 41), road(s, [(220, 112), (236, 104), (256, 114), (262, 132), (272, 148), (306, 152), (340, 146), (376, 156)], 42),
         road(s, [(424, 158), (446, 162), (458, 182), (468, 204), (476, 214)], 43), road(s, [(500, 248), (508, 264), (496, 284), (494, 300), (484, 312)], 44), path(s, [(462, 352), (452, 358), (446, 364)], 45),
         path(s, [(118, 134), (132, 156), (124, 184), (134, 206), (130, 222)], 46), path(s, [(144, 264), (160, 284), (186, 294), (200, 310), (212, 318)], 47), path(s, [(260, 312), (286, 300), (300, 276), (322, 262), (334, 246), (356, 224), (380, 208), (396, 202)], 48),
         path(s, [(104, 246), (84, 238), (70, 222), (58, 212)], 49), path(s, [(262, 134), (268, 150), (276, 160)], 50), path(s, [(400, 160), (404, 172), (410, 180)], 51), path(s, [(236, 104), (252, 92), (268, 86)], 52)]
    ranges(s, chain([(-14, 46), (80, 40), (166, 44)], 7, 142, (34, 58), (20, 38)) + chain([(6, 68), (70, 66), (130, 62)], 4, 143, (20, 32), (10, 16), 3) + chain([(286, 34), (400, 34), (540, 42)], 12, 144, (36, 66), (24, 46)) + chain([(350, 60), (430, 62), (530, 72)], 7, 145, (22, 38), (12, 20), 4), 140, 38)
    for i, (x, y, w, h) in enumerate([(364, 126, 32, 10), (436, 124, 36, 12), (446, 146, 30, 10), (360, 168, 30, 8), (18, 176, 44, 13), (80, 168, 46, 12), (12, 216, 40, 11), (98, 212, 30, 8)]): hill(s, x, y, w, h, 160 + i)
    cliff(s, [(384, 162), (404, 166), (424, 162), (440, 154)], 7, 170); cliff(s, [(414, 316), (436, 320), (456, 346), (486, 350), (516, 340), (548, 346)], 9, 171)
    # the barrows: long low mounds, a dead army's worth
    for i, (x, y) in enumerate([(86, 262), (106, 276), (152, 270), (74, 286), (128, 292), (98, 302), (168, 252), (62, 306), (144, 312), (112, 318)]):
        hill(s, x, y, 19 - i % 3 * 2, 7 - i % 2, 180 + i, ('leaf3', 'leaf4', 'pap5'), 'ink2'); X, Y = map(round, warp(x, y)); s.rows(X - 1, Y - 3, ["ooo", "kkk", "kkk"], {'o': 'ink2', 'k': 'ink0'})
    # the burned ground round the Pyre Field
    r = random.Random(9); n = noise(ink.W, ink.H, 8, 77); yy, xx = np.mgrid[0:ink.H, 0:ink.W]; xx0, yy0 = warp(236, 322); d = np.hypot((xx - ink.PAD - xx0) / 50 / grow(), (yy - ink.PAD - yy0) / 25 / grow()) + (n - .5) * .7
    put(s, (d < 1) & (BAYER[yy % 4, xx % 4] < (1 - d) * 1.1), 'ash2'); put(s, (d < .7) & (BAYER[yy % 4, xx % 4] < (.7 - d) * .8), 'ash1')
    for x, y in [(196, 338), (278, 330), (266, 344), (214, 350), (246, 352)]:
        X, Y = map(round, warp(x, y)); s.rows(X - 5, Y - 6, ["....f......", "...fF.f....", "...FF.F....", ".ooooooooo.", "okcokcokcko", ".ooooooooo.", "okcokcokcko"], {'o': 'ink1', 'k': 'ink0', 'c': 'cop0', 'f': 'fire2', 'F': 'fire1'}); ink.smoke(s, X, Y - 7, 13, x)
    for i in range(22): ink.dead(s, *map(int, warp(236 + r.gauss(0, 34), 330 + r.gauss(0, 16))), 500 + i, .7, 'ash0') if i % 3 == 0 else None
    # mud flats, moss
    for (x, y, rx, ry, c, e) in [(366, 280, 36, 14, 'pap0', 'pap1'), (446, 398, 74, 28, 'leaf4', 'leaf3')]:
        x, y = warp(x, y); d = np.hypot((xx - ink.PAD - x) / rx / K[0], (yy - ink.PAD - y) / ry / K[1]) + (n - .5) * .7; mask = (d < 1) & (BAYER[yy % 4, xx % 4] < (1 - d) * 1.6) & (s.a[..., 3] == 0); put(s, mask, c)
    wood(s, [(36, 172, 34, 14), (92, 188, 30, 22), (18, 232, 24, 20), (70, 240, 18, 10)], 110, 211, [(pine, 1)], clear, W_ + q, gap=4.2, size=(1.1, .95))
    wood(s, [(34, 116, 26, 10), (150, 74, 26, 9)], 26, 212, [(pine, 3), (olive, 1)], clear, W_ + q, gap=4.5)
    wood(s, [(184, 206, 34, 26), (200, 250, 26, 16)], 40, 213, [(snag, 2), (olive, 2), (oak, 1), (rust, 2)], clear, W_ + q, gap=5.2)
    wood(s, [(330, 340, 46, 22), (300, 390, 46, 26), (190, 398, 48, 20)], 90, 214, [(olive, 2), (oak, 2), (rust, 2), (snag, 1)], clear, W_ + q, gap=4.6)
    wood(s, [(470, 110, 34, 14), (506, 140, 20, 22)], 32, 215, [(pine, 3), (snag, 1)], clear, W_ + q, gap=4.6)
    wood(s, [(440, 408, 72, 22), (400, 372, 24, 10), (500, 372, 20, 12)], 40, 216, [(snag, 4), (olive, 1)], clear, P, gap=6)
    for i in range(46):
        x, y = int(446 + r.gauss(0, 38)), int(396 + r.gauss(0, 15))
        if not clear(*warp(x, y)): reed(s, x, y, 600 + i)
    for i, (x, y) in enumerate([(336, 292), (346, 298), (392, 294), (384, 298), (398, 278), (250, 204), (300, 220), (336, 98)]): reed(s, x, y, 700 + i)
    meadow(s, 110, 301, clear, W_ + q, ('leaf3', 'ink5', 'ink4')); scree(s, 330, 120, 50, 14, 20, 172); scree(s, 480, 362, 70, 6, 26, 173); scree(s, 404, 174, 34, 4, 14, 174)
    ruin(s, 96, 120); ruin(s, 338, 196); standing_stones(s, 210, 424)
    for i, (x, y, w, h, k) in enumerate([(286, 246, 18, 9, 3), (266, 254, 17, 8, 1), (150, 182, 17, 8, 3), (160, 160, 18, 8, 1)]): crops(s, x, y, w, h, 130 + i, k)
    cottage(s, 262, 242, 1, ('ink3', 'ink4', 'ink2')); cottage(s, 182, 176, 2, ('ink3', 'ink4', 'ink2'))
    bridge(s, 334, 247, 17, stone=False, rise=1); bridge(s, 501, 290, 15, rise=2); compass(s, 40, 408); return s


def morrow_hills():
    R = 'morrow_hills'; s = Sheet(); clear = keep_out(R, (12, 384, 66, 440), (306, 140, 354, 202))
    m = river(s, [(262, 72), (252, 96), (262, 122), (244, 146), (240, 174), (224, 198), (236, 224), (226, 250), (232, 274), (230, 298), (238, 322), (228, 348), (246, 374), (240, 400), (258, 424), (262, 460)], .6, 3.0, 51, 2.6)
    t = river(s, [(120, 196), (112, 216), (130, 236), (152, 246), (170, 262), (200, 266), (226, 262)], .5, 1.3, 52, 2.2); u = river(s, [(470, 330), (448, 344), (420, 340), (392, 356), (352, 352), (318, 368), (280, 364), (250, 378)], .5, 1.5, 53, 2.4)
    W_ = [m, t, u, pool(s, 484, 324, 17, 7, 54), pool(s, 62, 238, 10, 4.5, 55)]
    q = [road(s, [(-30, 350), (4, 346), (32, 352), (62, 344), (92, 348), (126, 342), (150, 326), (180, 322), (208, 306)], 61), road(s, [(256, 300), (276, 286), (300, 280), (306, 258), (296, 236), (306, 214), (326, 204)], 62),
         road(s, [(352, 176), (366, 156), (360, 134), (378, 114), (392, 92), (384, 66), (400, 42), (398, 14), (408, -30)], 63), path(s, [(302, 270), (330, 262), (356, 270), (384, 262), (412, 270)], 64), path(s, [(296, 232), (270, 216), (252, 204), (226, 190), (202, 180)], 65),
         path(s, [(112, 346), (128, 370), (120, 396), (136, 424), (134, 458)], 66)]
    ranges(s, chain([(-10, 66), (110, 60), (250, 56), (360, 60)], 15, 241, (38, 68), (26, 48)) + chain([(430, 56), (530, 58)], 5, 242, (40, 64), (28, 48)) + chain([(-6, 92), (90, 98), (200, 98), (336, 100)], 11, 243, (26, 44), (14, 28)) + chain([(424, 94), (530, 98)], 5, 244, (26, 42), (16, 28)) + [(140, 130, 32, 18), (212, 130, 34, 18), (288, 136, 40, 28), (304, 160, 28, 18), (420, 122, 38, 23), (398, 150, 42, 29), (390, 184, 34, 22), (456, 130, 30, 16)], 240, 40)
    for i, (x, y, w, h) in enumerate([(30, 128, 50, 14), (86, 140, 48, 13), (12, 168, 46, 13), (70, 190, 52, 13), (24, 214, 44, 11), (112, 262, 46, 12), (40, 288, 52, 13), (170, 236, 44, 11), (156, 292, 40, 9), (10, 312, 40, 10), (172, 380, 58, 14), (190, 414, 50, 12), (92, 404, 44, 11), (306, 420, 58, 14),
                                      (366, 404, 54, 12), (432, 396, 56, 14), (500, 412, 50, 13), (330, 322, 46, 10), (270, 340, 36, 9), (494, 176, 48, 13), (464, 200, 40, 9), (380, 226, 40, 9)]): hill(s, x, y, w, h, 260 + i, ('leaf4', 'pap2', 'pap5'), 'ink3')
    scree(s, 330, 196, 56, 6, 26, 90); scree(s, 170, 146, 60, 6, 26, 91); scree(s, 390, 200, 30, 10, 14, 92); cliff(s, [(300, 194), (316, 200), (344, 200), (364, 192)], 8, 93)
    wood(s, [(436, 256, 56, 28), (476, 296, 32, 20), (396, 296, 28, 18), (490, 240, 26, 22), (400, 236, 20, 10)], 170, 221, [(char, 4), (oak, 3), (pine, 3), (rust, 1)], clear, W_ + q, gap=4.8)
    wood(s, [(38, 262, 30, 10), (194, 344, 20, 14)], 30, 222, [(pine, 3), (olive, 1)], clear, W_ + q, gap=4.6); wood(s, [(280, 400, 20, 14), (350, 386, 28, 8), (470, 370, 30, 9)], 40, 223, [(pine, 2), (rust, 1), (olive, 1)], clear, W_ + q, gap=4.8)
    for i, (x, y) in enumerate([(400, 262), (478, 268), (462, 316), (418, 306), (500, 290)]):  # Gault's charcoal clamps
        if clear(*warp(x, y)): continue
        hill(s, x, y, 15, 7, 280 + i, ('ash0', 'ash1', 'ash2'), 'ink0'); smoke(s, x, y - 7, 20, i + 4)
    wall(s, [(8, 330), (36, 326), (60, 304), (72, 282)], 71); wall(s, [(120, 366), (150, 362), (186, 364), (210, 356)], 72); wall(s, [(20, 368), (58, 372), (92, 376), (112, 390)], 73); wall(s, [(286, 304), (330, 308), (366, 300), (376, 316)], 74); wall(s, [(334, 420), (360, 416), (400, 418)], 75)
    for x, y, i in ((40, 338, 1), (166, 350, 2), (340, 298, 3), (330, 402, 4), (70, 360, 5), (430, 408, 6)): sheep(s, x, y, i)
    meadow(s, 170, 302, clear, W_ + q, ('leaf3', 'och0', 'ink5')); standing_stones(s, 62, 206); ruin(s, 372, 330); ruin(s, 24, 160); shrine(s, 288, 276)
    cottage(s, 150, 412, 4, ('ink3', 'ink4', 'ink2')); cottage(s, 142, 418, 5, ('ink3', 'ink4', 'ink2'))
    for i, (x, y) in enumerate([(470, 330), (498, 330), (54, 242), (250, 392), (236, 336)]): reed(s, x, y, 800 + i)
    compass(s, 40, 408); return s


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); save = lambda im, n: (im.save(os.path.join(OUT, n + '.png'), optimize=True), print(n, im.size, os.path.getsize(os.path.join(OUT, n + '.png')) // 1024, 'KB'))
    for f in (greenhaven, barrow_march, morrow_hills):
        if len(sys.argv) > 1 and f.__name__ not in sys.argv[1:]: continue
        for z in SIZES: set_size(f.__name__, z); save(f().image().quantize(256, dither=0), f.__name__ + '-' + z)
    save(parchment(11, 960, 860).quantize(16, dither=0), 'paper')
