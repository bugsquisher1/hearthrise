# R-map charts: ink on vellum, one art px per chart unit (x2 at 1920, x3 at 2560, whole scales only).
# Reuses the H-map stamps (map_stamps.py) and adds the Barrow March's own stamps and an ink seal per ground
# (each ground's monster head, 32 px, box-averaged to 16 px and re-inked in four earth/bone tones). Palette colors only.
import sys, json, random
sys.path.insert(0, '/home/user/hearthrise/tools/ui-proto')
import map_stamps as MS                     # writes the shared map-*.png stamps on import (unchanged files)
from PIL import Image
ROOT = '/home/user/hearthrise/'
IMG = ROOT + 'docs/design/ui-overhaul/img/'
HEADS = ROOT + 'assets/icons-bundle/pixel/heads/'
P = json.load(open(ROOT + 'art/world/palette.json'))['ramps']
hx = lambda c: tuple(int(c[i:i + 2], 16) for i in (1, 3, 5))
C = dict(MS.C)
C.update({'i': P['frost'][1], 'I': P['water'][1], 'y': P['torch'][0], 'z': P['earth'][4]})

def img(rows):
    h = len(rows); w = max(len(r) for r in rows)
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            if ch in C:
                v = C[ch]; im.putpixel((x, y), hx(v) + (255,))
    return im

# ---------------------------------------------------------------- ink seals (16 px) from the 32 px heads
INK = [hx(P['earth'][0]), hx(P['earth'][2]), hx(P['earth'][4]), hx(P['bone'][0])]
def seal(head):
    im = Image.open(HEADS + head + '.png').convert('RGBA').resize((16, 16), Image.BOX)
    px = [(x, y, im.getpixel((x, y))) for y in range(16) for x in range(16)]
    ls = sorted((r * 3 + g * 6 + b) / 10 for x, y, (r, g, b, a) in px if a >= 110)
    q = lambda f: ls[int(f * (len(ls) - 1))]
    t1, t2, t3 = q(.3), q(.6), q(.88)
    out = Image.new('RGBA', (16, 16), (0, 0, 0, 0))
    for x, y, (r, g, b, a) in px:
        if a < 110: continue
        l = (r * 3 + g * 6 + b) / 10
        edge = any(not (0 <= x + dx < 16 and 0 <= y + dy < 16) or im.getpixel((x + dx, y + dy))[3] < 110 for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))
        c = INK[0] if edge or l < t1 else INK[1] if l < t2 else INK[2] if l < t3 else INK[3]
        out.putpixel((x, y), c + (255,))
    out.save(IMG + f'r-map-seal-{head}.png')

# ---------------------------------------------------------------- Barrow March stamps
def filled(rows, fill='W'):
    out = []
    for r in rows:
        idx = [i for i, ch in enumerate(r) if ch not in '.']
        if len(idx) >= 2:
            a, b = idx[0], idx[-1]
            r = r[:a] + ''.join(fill if ch == '.' else ch for ch in r[a:b + 1]) + r[b + 1:]
        out.append(r)
    return out
BARROW = filled([
 "......oooooo......",
 "....oo..h...oo....",
 "...o...h.h....o...",
 "..o...h.h.h....o..",
 ".o...h.oxxo.h...o.",
 "o...h.hoxxo.h....o",
 "oooooooooooooooooo",
])
BARROW_S = filled([
 "....oooo....",
 "..oo.h..oo..",
 ".o..h.h...o.",
 "o..h.oxo...o",
 "oooooooooooo",
])
PYRE = [
 "....k.......",
 "...kRk..k...",
 "..kRrRk.Rk..",
 "..kRrrRkRk..",
 ".oooooooooo.",
 "obbobbobbobo",
 ".oooooooooo.",
 "obbobbobbobo",
 "oooooooooooo",
]
KILN = filled([
 ".....oo.....",
 ".....oo.....",
 "...oooooo...",
 "..o.h.h..o..",
 ".o.h.h.h..o.",
 ".o..h.h.h.o.",
 "o..oOOOo...o",
 "o..oOyOo...o",
 "oooooooooooo",
])
CASTLE = filled([
 "...........ok...............",
 "...........okk..............",
 "...........o................",
 ".o.o.....o.o.o.o.......o.o..",
 ".ooo.....ooooooo.......ooo..",
 ".owo.....owwwwwo.......owo..",
 ".owo.....owowowo.......owo..",
 ".owo.o.o.owwwwwo.o.o.o.owo..",
 ".owoooooooowwwwwoooooooowSo.",
 ".owowwwhwwowowowwwhwwwowSo..",
 ".owowhwwwwowwwwwwhwwwhowSo..",
 ".owowwwwwwowoOOowwwwwwowSo..",
 ".owowwhwwwowoOOowwhwwwowSo..",
 ".oooooooooooooOooooooooooo..",
 "..............O.............",
 ".............OOO............",
])
MARSH = [
 "..o.....o...o..",
 "o.o..o..o.o.o.o",
 ".oo.o.o.oo..oo.",
 "...............",
 ".qqqq...qqqqq..",
 "..qqqqq....qq..",
]
ICE = [
 "oooooo.......",
 "oiiiiooooooo.",
 "oiiiioiiiiio.",
 "oiiiioiiiiio.",
 "ooooooiiiiio.",
 "oiiiiooooooo.",
 "oiiiioiiiio..",
 "oooooooooooo.",
]
VATS = [
 ".ooo...ooo...ooo.",
 "oqqqo.ozzzo.oqqqo",
 "oqqqo.ozzzo.oqqqo",
 ".ooo...ooo...ooo.",
]
GARDEN = [
 "ooooooooooooooooo",
 "o...............o",
 "o.d.d.d.d.d.d.d.o",
 "o...............o",
 "o.d.d.d.d.d.d.d.o",
 "o...............o",
 "o.d.d.d.d.d.d.d.o",
 "o...............o",
 "oooooooo.oooooooo",
]
GALLOWS = [
 "ooooooooo",
 "o......o.",
 "o......h.",
 "o......o.",
 "o.......",
 "o........",
 "o........",
 "ooo......",
]
MINE = [
 "....ooooo....",
 "...o.....o...",
 "..o.OOOOO.o..",
 ".o.OOOOOOO.o.",
 "oo.OOOOOOO.oo",
 "ooooooooooooo",
]
for name, rows in [('barrow', BARROW), ('barrow-s', BARROW_S), ('pyre', PYRE), ('kiln', KILN), ('castle', CASTLE), ('marsh', MARSH),
                   ('ice', ICE), ('vats', VATS), ('garden', GARDEN), ('gallows', GALLOWS), ('mine', MINE)]:
    img(rows).save(IMG + f'r-map-{name}.png')

# ---------------------------------------------------------------- svg helpers
def stepped(pts, step=4):
    d = []; x, y = pts[0]; d.append(f'M{x} {y}')
    for (tx, ty) in pts[1:]:
        while (x, y) != (tx, ty):
            dx = max(-step, min(step, tx - x)); dy = max(-step, min(step, ty - y))
            if dx: x += dx; d.append(f'H{x}')
            if dy: y += dy; d.append(f'V{y}')
    return ' '.join(d)

def stamp(name, x, y):
    w, h = Image.open(IMG + name + '.png').size
    return f'<image href="img/{name}.png" x="{x}" y="{y}" width="{w}" height="{h}"/>'

def pin(g):
    """A ground pin: an ink seal in a vellum plate, its name, its band, the party's last held Depth (20 ticks) and who hunts here now.
    state: pick (selected), ok (in range), far (above the party: dimmed ink), out (outgrown: struck through)"""
    x, y, st = g['x'], g['y'], g['state']
    s = [f'<g class="g-{st}">']
    if st == 'pick':
        s.append(f'<rect x="{x-15}" y="{y-15}" width="30" height="30" fill="var(--cloth1)"/>')
        s.append(f'<rect x="{x-13}" y="{y-13}" width="26" height="26" fill="var(--bone0)"/>')
    s.append(f'<rect x="{x-11}" y="{y-11}" width="22" height="22" fill="var(--bone1)" stroke="var(--earth1)" stroke-width="1"/>')
    s.append(f'<image href="img/r-map-seal-{g["head"]}.png" x="{x-8}" y="{y-8}" width="16" height="16"/>')
    if st == 'out':
        s.append(f'<path d="M{x-12} {y+12}L{x+12} {y-12}" stroke="var(--cloth1)" stroke-width="2"/>')
    # K is the lettering scale of this copy of the chart (1 at 1920, 4/3 at 2560): line steps grow with the type, the art does not
    k = K; nh = (9.5 if st == 'pick' else 8.5) * k
    names = g['name'].split('|')
    ty = round(y + (15 if st == 'pick' else 13) + nh, 1)
    anchor = g.get('anchor', 'middle')
    tx = x + (0 if anchor == 'middle' else (-14 if anchor == 'end' else 14))
    if anchor != 'middle': ty = round(y - 2 - (len(names) - 1) * nh / 2, 1)
    if st == 'pick' or g.get('plate'):
        # the picked ground's name sits on a vellum slip, so it reads cleanly over woods or water (a chart label plate)
        cw = max(len(n) for n in names) * nh * .74 + 8; lw = len(g['lv']) * 4.1 * k + 6; pw = max(cw, lw)
        px = tx - pw / 2 if anchor == 'middle' else (tx - pw + 3 if anchor == 'end' else tx - 3)
        ph = len(names) * nh + 9 * k + (7 if g.get('depth') else 3)
        s.append(f'<rect class="plate" x="{round(px)}" y="{round(ty - nh)}" width="{round(pw)}" height="{round(ph)}" fill="var(--bone1)" stroke="var(--earth3)" stroke-width="1"/>')
    for i, nm in enumerate(names):
        s.append(f'<text x="{tx}" y="{round(ty + i*nh, 1)}" class="t-name halo" text-anchor="{anchor}">{nm}</text>')
    ty = round(ty + (len(names) - 1) * nh, 1)
    s.append(f'<text x="{tx}" y="{round(ty+9*k, 1)}" class="t-lv halo" text-anchor="{anchor}">{g["lv"]}</text>')
    if g.get('depth'):
        bx = tx - 20 if anchor == 'middle' else (tx - 40 if anchor == 'end' else tx)
        by = round(ty + 9*k + 3)
        s.append(f'<rect x="{bx-1}" y="{by-1}" width="42" height="5" fill="var(--bone1)"/>')
        for i in range(20):
            c = 'var(--cloth1)' if i < g['depth'] else 'var(--earth5)'
            s.append(f'<rect x="{bx + i*2}" y="{by}" width="1" height="3" fill="{c}"/>')
    if g.get('here'):
        hx_ = x + 13; hy = y - 11
        an = g.get('anchor', 'middle')
        if an == 'start': hx_, hy = x - 13 - (8 + 5*len(str(g['here']))), y - 5
        elif an == 'end': hx_, hy = x + 13, y - 5
        if g.get('hxy'): hx_, hy = g['hxy']
        s.append(f'<rect x="{hx_}" y="{hy}" width="{round(8 + 5*k*len(str(g["here"])))}" height="{round(11*k)}" fill="var(--bone1)" stroke="var(--earth3)" stroke-width="1"/>')
        # a little standing figure in ink, then the count
        s.append(f'<rect x="{hx_+3}" y="{hy+2}" width="2" height="2" fill="var(--earth1)"/><rect x="{hx_+2}" y="{hy+5}" width="4" height="4" fill="var(--earth1)"/>')
        s.append(f'<text x="{hx_+8}" y="{round(hy+9*k)}" class="t-here">{g["here"]}</text>')
    s.append('</g>')
    return '\n'.join(s)

K = 1
def frame(W, H):
    return f'<svg class="chart {"k2" if K > 1 else "k1"}" width="{W}" height="{H}" viewBox="0 0 {W} {H}" shape-rendering="crispEdges">'

# ---------------------------------------------------------------- Greenhaven
def greenhaven(pick='thicket', out=None, hide=('gallow',), k=1):
    global K; K = k
    W, HH = 520, 430
    sv = [frame(W, HH)]
    rr = random.Random(5); ridge = []; x = 4
    while x < 200:
        big = rr.random() < .45 and x < 170
        ridge.append((x, 50 + rr.randint(0, 6) if big else 58 + rr.randint(0, 8), 2 if big else rr.randint(0, 1)))
        x += (18 if big else 11) + rr.randint(0, 6)
    ridge += [(30, 76, 0), (58, 80, 1), (140, 74, 0), (214, 70, 1)]
    copper = [(486, 4, 2), (504, 18, 0), (496, 30, 1)]
    low = [(262, 52, 1), (278, 46, 0), (294, 54, 1)]
    for x, y, v in sorted(ridge + copper + low, key=lambda h: h[1]):
        sv.append(stamp(f'map-hill{v}', x, y))
    sv.append('<text x="232" y="66" class="t-sm halo">the Bellstone ridge</text>')
    sv.append('<text x="516" y="61" class="t-sm halo" text-anchor="end">the copper hill</text>')
    fields = [(104,200,0),(126,200,2),(104,211,1),(122,210,0),(212,206,2),(232,206,1),(212,215,1),(230,216,0),
              (126,276,0),(148,276,1),(126,287,2),(146,286,0),(186,282,2),(206,282,0),(186,292,1),
              (398,338,0),(420,338,2),(398,349,1),(418,348,0),(330,340,1),(350,340,2)]
    for x, y, v in fields: sv.append(stamp(f'map-field{v}', x, y))
    sv.append('<rect x="72" y="276" width="26" height="12" fill="var(--water1)"/><rect x="76" y="272" width="18" height="20" fill="var(--water1)"/>')
    brook = [(500, 146), (474, 148), (452, 144), (436, 150), (420, 156), (398, 154), (380, 168), (372, 192), (352, 206), (338, 228), (318, 236), (300, 254),
             (282, 262), (258, 264), (236, 262), (214, 266), (190, 262), (170, 266), (140, 266), (110, 276), (96, 282)]
    sv.append(f'<path d="{stepped(brook, 2)}" fill="none" stroke="var(--water1)" stroke-width="3"/>')
    sv.append(f'<path d="{stepped([(72,284),(50,298),(20,300),(0,306)],2)}" fill="none" stroke="var(--water1)" stroke-width="3"/>')
    sv.append('<text x="404" y="196" class="t-it halo">the Meadowbrook</text>')
    woods = [('thicket', 236, 100, 168, 124, 140, 11, [(36, 46, 132, 100)]), ('upstream', 380, 64, 124, 76, 40, 12, [(24, 14, 124, 76)]),
             ('west', 6, 150, 64, 80, 26, 13, []), ('south', 404, 356, 108, 66, 34, 14, []), ('ditch', 14, 346, 74, 66, 18, 15, [])]
    for name, x, y, w, h, n, seed, holes in woods:
        MS.wood(name, w, h, n, seed, holes); sv.append(stamp(f'map-wood-{name}', x, y))
    roads = [[(164, 230), (164, 190), (110, 166), (92, 146)], [(196, 252), (260, 290), (340, 300)], [(326, 150), (360, 130), (376, 96), (436, 92)],
             [(150, 258), (124, 300)], [(190, 262), (218, 308)], [(394, 302), (450, 272), (520, 266)], [(170, 262), (170, 340), (190, 430)],
             [(444, 84), (470, 48)], [(172, 228), (172, 204)]]
    for r in roads: sv.append(f'<path d="{stepped(r, 4)}" fill="none" stroke="var(--earth2)" stroke-width="1.5" stroke-dasharray="3 2"/>')
    routes = {'thicket': [(190, 236), (224, 212), (252, 194), (272, 176), (286, 166)], 'cellar': [(158, 254), (130, 272), (112, 290)]}
    if pick in routes:
        sv.append(f'<path d="{stepped(routes[pick], 4)}" fill="none" stroke="var(--bone0)" stroke-width="5"/>')
        sv.append(f'<path d="{stepped(routes[pick], 4)}" fill="none" stroke="var(--cloth1)" stroke-width="2.5" stroke-dasharray="5 2"/>')
    sv.append('<text x="516" y="258" class="t-sm halo" text-anchor="end">to the Barrow March</text>')
    sv.append('<text x="196" y="424" class="t-sm halo">south road</text>')
    sv.append(stamp('map-mill', 94, 266)); sv.append(stamp('map-bridge', 164, 262)); sv.append(stamp('map-bridge', 226, 262)); sv.append(stamp('map-bridge', 414, 152))
    for x, y in [(146, 188), (234, 228), (322, 300), (430, 322), (52, 228)]: sv.append(stamp('map-farm', x, y))
    sv.append(stamp('r-map-gallows', 182, 196))
    sv.append(stamp('r-map-mine', 494, 42))
    hx_, hy = 170, 246
    sv.append(stamp('map-keep', hx_ - 11, hy - 16))
    sv.append(f'<text x="{hx_-14}" y="{hy-2}" class="t-town halo" text-anchor="end">Havora</text>')
    G = {
     'cellar':  dict(x=110, y=318, name='Mill Cellar', lv='Levels 1 to 4', head='rat', state='out', depth=9),
     'sewer':   dict(x=226, y=330, name='The Sewer', lv='Levels 5 to 19', head='drain_rat', state='ok', here=9),
     'thicket': dict(x=300, y=158, name='Meadowbrook|Thicket', plate=1, lv='Levels 5 to 15', head='gray_wolf', state='ok', depth=4, here=14),
     'wick':    dict(x=372, y=294, name='Wickstead', lv='Levels 10 to 18', head='granary_rat', state='ok', here=6),
     'moss':    dict(x=452, y=92, name='Mosslight|Glade', lv='Levels 16 to 31', head='carrion_crow', state='far', here=11),
     'copper':  dict(x=474, y=34, name='Coppercap Warrens', lv='Levels 32 to 50', head='goblin_scavenger', state='far', anchor='end'),
     'bell':    dict(x=86, y=118, name='Bellstone Cut', lv='Levels 24 to 35', head='banded_deserter', state='far', here=4),
     'gallow':  dict(x=200, y=170, name='Gallowgate', lv='Levels 157 to 168', head='body_taker', state='far', anchor='start'),
    }
    for k in G:
        if k == pick: G[k]['state'] = 'pick'
    if pick == 'cellar': G['cellar']['state'] = 'pick out'
    for k, g in G.items():
        if k in hide: continue
        g = dict(g); g['state'] = g['state'].split()[0] if g['state'] != 'pick out' else 'pick'
        sv.append(pin(g))
        if pick == 'cellar' and k == 'cellar':
            x, y = g['x'], g['y']
            sv.append(f'<path d="M{x-12} {y+12}L{x+12} {y-12}" stroke="var(--cloth1)" stroke-width="2"/>')
    sv.append('</svg>')
    return '\n'.join(sv)

# ---------------------------------------------------------------- the Barrow March
def barrow(pick='muster', k=1):
    global K; K = k
    W, HH = 520, 430
    sv = [frame(W, HH)]
    rr = random.Random(9)
    # the river: down from the north past the Ford, slowing into the Slake, out to the east
    river = [(250, 0), (246, 30), (232, 60), (222, 96), (218, 126), (226, 156), (250, 182), (282, 200), (318, 214), (338, 236), (350, 262),
             (366, 290), (396, 304), (430, 306), (470, 300), (520, 296)]
    sv.append(f'<path d="{stepped(river, 2)}" fill="none" stroke="var(--water1)" stroke-width="4"/>')
    # the Slake: mud flats where the river slows
    for x, y, w, h in [(338, 276, 40, 10), (352, 286, 50, 8), (372, 294, 30, 6)]:
        sv.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="var(--water1)" opacity="1"/>')
    sv.append('<text x="196" y="52" class="t-it halo" text-anchor="end">Hask\'s river</text>')
    # hills along the west edge and the north
    for x, y, v in sorted([(10, 30, 2), (40, 20, 1), (70, 34, 0), (100, 24, 1), (8, 70, 0), (36, 64, 1), (300, 18, 1), (330, 10, 2), (370, 24, 0),
                           (404, 14, 1), (440, 26, 0), (470, 12, 2), (500, 28, 1)], key=lambda h: h[1]):
        sv.append(stamp(f'map-hill{v}', x, y))
    # the pine slope above the barrows (Hobb's Fell is built but not open: drawn as country, never pinned)
    MS.wood('r-pines', 120, 60, 34, 21, [])
    import os; os.replace(IMG + 'map-wood-r-pines.png', IMG + 'r-map-pines.png')
    sv.append(stamp('r-map-pines', 24, 200))
    sv.append('<text x="84" y="196" class="t-sm halo" text-anchor="middle">the pine slope</text>')
    # roads: from Havora in the west to the Ford, the Ford to the Hold, down to the barrows and the Pyre Field
    roads = [[(0, 150), (60, 150), (120, 140), (200, 140), (222, 140)], [(230, 140), (290, 158), (380, 158), (392, 148)], [(412, 130), (430, 124)],
             [(140, 140), (132, 200), (132, 262)], [(150, 300), (196, 332), (240, 352)], [(430, 134), (430, 176), (410, 210)],
             [(430, 134), (472, 168), (500, 230), (488, 290)], [(470, 318), (476, 360), (462, 396)]]
    for r in roads: sv.append(f'<path d="{stepped(r, 4)}" fill="none" stroke="var(--earth2)" stroke-width="1.5" stroke-dasharray="3 2"/>')
    sv.append('<text x="4" y="146" class="t-sm halo">from Havora</text>')
    if pick == 'muster':
        route = [(10, 150), (60, 150), (120, 140), (136, 150), (132, 200), (132, 250)]
        sv.append(f'<path d="{stepped(route, 4)}" fill="none" stroke="var(--bone0)" stroke-width="5"/>')
        sv.append(f'<path d="{stepped(route, 4)}" fill="none" stroke="var(--cloth1)" stroke-width="2.5" stroke-dasharray="5 2"/>')
    # the ford's stepping stones
    for i in range(5): sv.append(f'<rect x="{214 + i*4}" y="{137 + (i%2)}" width="2" height="2" fill="var(--earth1)"/>')
    # ice cut from the river near the Ford
    sv.append(stamp('r-map-ice', 252, 78))
    # the Muster Barrows: a field of mounds
    for x, y, n in [(92, 262, 'barrow'), (118, 276, 'barrow-s'), (150, 266, 'barrow-s'), (80, 290, 'barrow-s'), (130, 296, 'barrow'), (166, 290, 'barrow-s'), (104, 318, 'barrow-s')]:
        sv.append(stamp(f'r-map-{n}', x, y))
    # the Pyre Field: pyres on scorched ground
    for x, y in [(222, 346), (246, 362), (204, 372), (262, 340)]: sv.append(stamp('r-map-pyre', x, y))
    # Krell's Hold on its rise, the Ash Gardens walled under it, the Tanyards' vats at the crossing
    sv.append(stamp('r-map-castle', 416, 104))
    sv.append(stamp('r-map-garden', 456, 184))
    sv.append(stamp('r-map-vats', 300, 222))
    sv.append(stamp('map-bridge', 312, 212))
    # the Lime Kilns, and Sallow Moss in the south east
    for x, y in [(488, 340), (500, 350)]: sv.append(stamp('r-map-kiln', x, y))
    for x, y in [(418, 392), (444, 402), (470, 388), (494, 404), (430, 414)]: sv.append(stamp('r-map-marsh', x, y))
    G = {
     'ford':    dict(x=196, y=110, name='Hask\'s Ford', lv='Levels 40 to 52', head='banded_pikeman', state='ok', depth=16, here=5, anchor='end', hxy=(185, 84)),
     'ice':     dict(x=292, y=80, name='The Icehouse', lv='Levels 45 to 54', head='ice_block', state='ok', depth=13, here=3, anchor='start'),
     'slake':   dict(x=372, y=256, name='The Slake', lv='Levels 50 to 65', head='greened_pikeman', state='ok', depth=12, here=12, anchor='start', hxy=(366, 230)),
     'muster':  dict(x=128, y=242, name='The Muster Barrows', lv='Levels 55 to 75', head='barrow_pikeman', state='ok', depth=11, here=21, anchor='start', hxy=(119, 259)),
     'pyre':    dict(x=236, y=316, name='The Pyre Field', lv='Levels 70 to 90', head='charred_pikeman', state='far', here=8, anchor='start'),
     'hold':    dict(x=402, y=140, name='Krell\'s Hold', lv='Levels 85 to 110', head='farmhand', state='far', anchor='end'),
     'ash':     dict(x=496, y=222, name='The Ash Gardens', lv='Levels 90 to 99', head='ash_briar', state='far', anchor='end'),
     'tan':     dict(x=294, y=176, name='The Tanyards', lv='Levels 95 to 104', head='pit_rat', state='far', anchor='start'),
     'kilns':   dict(x=470, y=330, name='Lime Kilns', lv='Levels 104 to 112', head='kiln_mote', state='far', anchor='end'),
     'moss':    dict(x=440, y=380, name='Sallow Moss', lv='Levels 118 to 127', head='turf_imp', state='far', anchor='end'),
    }
    for k, g in G.items():
        g = dict(g)
        if k == pick: g['state'] = 'pick'
        sv.append(pin(g))
    sv.append('</svg>')
    return '\n'.join(sv)

for h in ['rat', 'drain_rat', 'gray_wolf', 'granary_rat', 'carrion_crow', 'goblin_scavenger', 'banded_deserter', 'body_taker',
          'banded_pikeman', 'ice_block', 'greened_pikeman', 'barrow_pikeman', 'charred_pikeman', 'farmhand', 'ash_briar', 'pit_rat', 'kiln_mote', 'turf_imp']:
    seal(h)

# legend swatch: the Depth sounding, 7 ink ticks (r_map.py legend)
_lg = Image.new('RGBA', (14, 5), (0, 0, 0, 0))
for _i in range(0, 14, 2):
    for _y in range(1, 4): _lg.putpixel((_i, _y), (0x5e, 0x1a, 0x1f, 255))
_lg.save(IMG + 'r-map-legend-ticks.png')

_st = Image.new('RGBA', (14, 5), (0, 0, 0, 0))
for _i in range(14): _st.putpixel((_i, 4 - (_i * 5) // 14), (0x5e, 0x1a, 0x1f, 255))
_st.save(IMG + 'r-map-legend-strike.png')
