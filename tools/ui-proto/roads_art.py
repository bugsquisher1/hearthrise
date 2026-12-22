# tools/ui-proto/roads_art.py -- the Roads talent map's pixel art (R-roads, refinement pass, Dec 20).
#
# Every opaque pixel is a colour of art/world/palette.json (hr-world-56-v2), checked on save. 1 image px = 1 art px; the page
# shows them at --ap (2 css px at 1920, 3 at 2560). One light, top left.
#
# What it draws:
#   img/r-roads-mark-<country>.png        16x16 heraldic mark of each country (the map's country names, the locator, the hero switch)
#   img/r-roads-plaque-<move>.png         16x16 painted road sign of each move (the move's 32 px icon cut to the map grid)
#   img/r-roads-key-<kind>-<state>.png    one landmark in one state, for the map's key and the side ledger
#   img/r-roads-wm.png                    the planned road's numbered waymark (a bronze pennant; the number is page type)
#   img/r-roads-map-<state>.png           the ink layer of the whole map for one hero state (roads, terrain, landmarks), transparent:
#                                         the page lays it on the parchment tile, so the paper texture is materials.css's own
#   img/r-roads-locator.png               the whole-map locator (every country, the Great Hearth), for the map's corner
# and /tmp/rroads/geo-<state>.json: every node's place in art px, for the page's labels and hit areas.
# Data: /tmp/rroads/state-<state>.json from tools/ui-proto/roads_data.mjs (run it first).
import json, math, random
from PIL import Image

ROOT = '/home/user/hearthrise/'
OUT = ROOT + 'docs/design/ui-overhaul/img/'
R = json.load(open(ROOT + 'art/world/palette.json'))['ramps']
def c(h): h = h.lstrip('#'); return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), 255)
P = {k: [c(x) for x in v] for k, v in R.items()}
ALLOWED = {c(h) for r in R.values() for h in r}
T = (0, 0, 0, 0)
SH, ST, EA, LF, BO, WA, CL, TO, BL, FR, GO, BR, IR, STL, MI, MO = (P['shadow'], P['stone'], P['earth'], P['leaf'], P['bone'], P['water'],
    P['cloth'], P['torch'], P['blood'], P['frost'], P['gold'][0], P['bronze'], P['iron'], P['steel'], P['mithril'], P['moss'])

def save(im, name):
    for px in im.getdata():
        assert px[3] in (0, 255), name + ' has partial alpha'
        assert px[3] == 0 or px in ALLOWED, name + ' off-palette ' + str(px)
    im.save(OUT + name)

# ------------------------------------------------------------------ the countries: ink, terrain, mark
# ink: the line colour of owned roads and landmarks; mid: fills; lite: highlights; acc: the one accent.
COUNTRY = {
    'hearth':      dict(ink=EA[0], mid=EA[2], lite=EA[4], acc=TO[0], name='The Great Hearth'),
    'restoration': dict(ink=LF[2], mid=LF[4], lite=LF[5], acc=WA[1], name='Restoration'),
    'shield':      dict(ink=STL[0], mid=STL[1], lite=STL[2], acc=STL[3], name='Shield'),
    'sword':       dict(ink=CL[0], mid=CL[1], lite=BL[0], acc=BL[1], name='Sword'),
    'club':        dict(ink=EA[1], mid=EA[3], lite=EA[5], acc=IR[2], name='Club'),
    'dual_axe':    dict(ink=BR[0], mid=BR[1], lite=BR[2], acc=BL[1], name='Dual Axe'),
    'ranged':      dict(ink=MO[0], mid=MO[1], lite=LF[5], acc=EA[5], name='Ranged'),
    'destruction': dict(ink=MI[0], mid=MI[1], lite=MI[2], acc=FR[0], name='Destruction'),
}
# the ring round the Great Hearth (screen angles, degrees, y down). Shield north with Restoration and Sword on either side, so a
# guard's two countries and a healer's one each read as one region. Every border in src/data/talents.js BORDERS joins two
# countries; seven are neighbours on this ring, two (Destruction and Shield, Restoration and Sword) cross it.
DIR = {'shield': -98, 'restoration': -18, 'destruction': 38, 'ranged': 88, 'dual_axe': 128, 'club': 166, 'sword': -158}
BEND = {'shield': 16, 'restoration': 14, 'sword': -14, 'destruction': 10, 'ranged': 8, 'dual_axe': -8, 'club': 10}

# ------------------------------------------------------------------ sprites, drawn as character grids
# K outline  F fill  D shade  H light  A accent  G second country (hybrid)  S cast shadow on the paper
# W water  w light water  T flame  Y flame core  P wood  p lit wood  B brass  b lit brass  O stone  o lit stone
SPR = {}
SPR['rank'] = """
..KKKK..
.KHHFFK.
KHHFFFDK
KHFFFFDK
KFFFFDDK
.KFDDDK.
..KKKK..
...SSS..
"""
SPR['crossroads'] = """
.......KK.......
..KKKKKpPKKKK...
.KHHHHHpPHHHFK..
..KKKKKpPKKKK...
......KpPK......
......KKKKKKKKK.
......KHHHHHHFFK
......KKKKKKKKK.
..KKKKKpPK......
.KHHHHHpPK......
..KKKKKpPK......
......KpPK......
......KpPK......
....SSKpPKSS....
...SOOoOOOOOS...
....SSSSSSSS....
"""
SPR['hybrid'] = """
.......KK.......
..KKKKKpPKKKK...
.KHHHHHpPHHHFK..
..KKKKKpPKKKK...
......KpPK......
......KKKKKKKKK.
......KGGGGGGGGK
......KKKKKKKKK.
..KKKKKpPK......
.KHHHHHpPK......
..KKKKKpPK......
......KpPK......
......KpPK......
....SSKpPKSS....
...SOOoOOOOOS...
....SSSSSSSS....
"""
SPR['waystone'] = """
................
.......KK.......
......KooK......
.....KooODK.....
.....KoOODK.....
....KoOOOODK....
....KoAAAADK....
....KoOOOODK....
....KoOOAODK....
...KoOOOAOODK...
...KoAAAAAADK...
...KoOOOOODDK...
..SKoOOOODDDKS..
..SSKKKKKKKKSS..
...SSSSSSSSSS...
................
"""
SPR['open'] = """
....KKKK....
...KooODK...
...KoOODK...
..KKKKKKKK..
.KooOKoOODK.
.KoODKoODDK.
KKKKKKKKKKKK
KoOOKoOOKoDK
KoODKoODKODK
KKKKKKKKKKKK
.SSSSSSSSSS.
............
"""
# a vow: a pole, its banner raised (owned) in the country's colour with the country's light as its charge
SPR['vow_up'] = """
.........bB.............
.........BB.............
.........KKKKKKKKKKKKK..
.........KpHHHHHHHHHHFK.
.........KpHHFFFFFFFFFK.
.........KpHFFFAAFFFFFK.
.........KpHFFAAAAFFFFK.
.........KpHFFFAAFFFFDK.
.........KpHFFFAAFFFFDK.
.........KpHFFFFFFFFDDK.
.........KpFFFFFFFFDDDK.
.........KpFFFFDKFFFDDK.
.........KpFFFDK.KFFDDK.
.........KpFFDK...KFDDK.
.........KpKKK.....KKKK.
.........KpK............
.........KpK............
.........KpK............
.........KpK............
.........KpK............
.......SSKpKSS..........
......SOOoOOOOS.........
.......SSSSSSS..........
........................
"""
# a vow not yet sworn: the same pole, its banner furled round it
SPR['vow_down'] = """
.........bB.............
.........BB.............
........KKKK............
........KHFDK...........
........KHFDK...........
.......KHHFDK...........
.......KHFFDDK..........
.......KHFFDK...........
........KHFDDK..........
........KHFDK...........
........KHDK............
.........KpK............
.........KpK............
.........KpK............
.........KpK............
.........KpK............
.........KpK............
.........KpK............
.........KpK............
.........KpK............
.......SSKpKSS..........
......SOOoOOOOS.........
.......SSSSSSS..........
........................
"""
SPR['border'] = """
........................
...K.K.K........K.K.K...
...KKKKK........KKKKK...
...KoOOK........KoOOK...
...KoOOKKKKKKKKKKoOOK...
...KoOOKHHHHHHHHKoOOK...
...KoAOKHFFFFFFDKoAOK...
...KoOOKFFFFFFFDKoOOK...
...KoOOKKKKKKKKKKoOOK...
..KKoOOKoOOOOOODKoOOKK..
..KooOOKoOKKKKODKoOODK..
..KoOOOKoKPPPPKDKoOODK..
..KoOAOKoKPpPPKDKoAODK..
..KoOOOKoKPpPPKDKoOODK..
..KoOOOKoKPpPPKDKoOODK..
..KoOOOKoKPPPPKDKoOODK..
..KKKKKKKKKKKKKKKKKKKK..
.SSSSSSSSSSSSSSSSSSSSSS.
........................
........................
........................
........................
........................
........................
"""
# the Havora crossing: a stone bridge over the river
SPR['crossing'] = """
........................
........................
........................
........................
....KKKKKKKKKKKKKKKK....
...KooooooooooooooOOK...
..KoOOOOOOOOOOOOOOOODK..
..KKKKKKKKKKKKKKKKKKKK..
..KoOOKwwwwwwwwwwKOODK..
..KoOKwwWWWWWWWWwwKODK..
..KoOKwWWWWWWWWWWwKODK..
..KoKwWWWWWWWWWWWWwKDK..
wwKKwWWWwwWWWWwwWWWwKKww
WWWWWWWwWWWWWwWWWWWWWWWW
wwWWWWWWWWwwWWWWWWWWwwWW
WWWWwWWWWWWWWWWWwWWWWWWW
........................
........................
........................
........................
........................
........................
........................
........................
"""
# the Great Hearth: a ring of hearth stones round a fire
SPR['start'] = """
........................
..........Y.............
.........YT..Y..........
........TYT.TY..........
.......TYYTTYT..........
.......TYYYYYT..........
......TTYYYYYTT.........
.....KKTTYYYTTKK........
...KKoOKTTTTTKoOKK......
..KoOOOKKKKKKKoOOOK.....
..KoOODKDDDDDKoOODK.....
.KKKKKKKKKKKKKKKKKKKK...
KoOOKoOOOKoOOOKoOOOODK..
KoODKoOODKoOODKoOOODDK..
KKKKKKKKKKKKKKKKKKKKKK..
.SSSSSSSSSSSSSSSSSSSS...
........................
"""
# a road head: a signboard on a post that carries the move's painted sign (the 16 px plaque goes in the board's window)
SPR['head'] = """
KKKKKKKKKKKKKKKKKKKK
KppppppppppppppppPPK
KpKKKKKKKKKKKKKKKKPK
KpK..............KPK
KpK..............KPK
KpK..............KPK
KpK..............KPK
KpK..............KPK
KpK..............KPK
KpK..............KPK
KpK..............KPK
KpK..............KPK
KpK..............KPK
KpK..............KPK
KpK..............KPK
KpK..............KPK
KpK..............KPK
KpKKKKKKKKKKKKKKKKPK
KPPPPPPPPPPPPPPPPPPK
KKKKKKKKKpPKKKKKKKKK
.........KpK........
.........KpK........
.......SSKpKSS......
......SOOoOOOOS.....
.......SSSSSSS......
"""
WAYMARK = """
.KKKKKKKKKK.
.KbbbbbbbBK.
.KbBBBBBBBK.
.KbBBBBBBBK.
.KbBBBBBBBK.
.KbBBBBBBBK.
.KbBBBBBBBK.
.KbBBBBBBDK.
.KbBBBBBDDK.
.KKKBBBDKKK.
...KKBDKK...
....KKKK....
"""

def grid(s):
    rows = [r for r in s.strip('\n').split('\n')]
    w = max(len(r) for r in rows)
    return [r.ljust(w, '.') for r in rows]

STATES = ['owned', 'open', 'plan', 'locked']
def colors(state, cc, c2=None):
    """symbol -> colour for a landmark of country palette cc in a state."""
    if state == 'owned':
        m = dict(K=cc['ink'], F=cc['mid'], D=cc['ink'], H=cc['lite'], A=cc['acc'], G=(c2 or cc)['mid'], S=EA[4],
                 W=WA[1], w=WA[0], T=TO[0], Y=TO[1], P=EA[2], p=EA[4], B=BR[2], b=BR[3], O=ST[3], o=ST[4])
        if cc is COUNTRY['hearth']: m.update(O=EA[4], o=EA[5], D=EA[1])
    elif state == 'open':   # reachable: a white edge (the live key's "White edge: you can take it next")
        m = dict(K=EA[0], F=BO[1], D=EA[5], H=BO[1], A=EA[3], G=BO[1], S=EA[5], W=WA[1], w=WA[0], T=EA[3], Y=EA[3],
                 P=EA[3], p=EA[5], B=EA[4], b=EA[5], O=BO[1], o=BO[1])
    elif state == 'plan':   # on the plan: dark gold
        m = dict(K=BR[0], F=BR[3], D=BR[1], H=BR[3], A=BR[0], G=BR[2], S=EA[5], W=WA[1], w=WA[0], T=BR[1], Y=BR[2],
                 P=BR[1], p=BR[2], B=BR[1], b=BR[2], O=BR[3], o=BR[3])
    else:                   # locked: faint ink, the paper shows through
        m = dict(K=EA[5], F=None, D=None, H=None, A=EA[5], G=None, S=None, W=EA[5], w=None, T=EA[5], Y=None,
                 P=None, p=None, B=EA[5], b=None, O=None, o=None)
    return m

def render(rows, cmap):
    h, w = len(rows), len(rows[0])
    im = Image.new('RGBA', (w, h), T); p = im.load()
    for y, r in enumerate(rows):
        for x, ch in enumerate(r):
            if ch == '.': continue
            col = cmap.get(ch)
            if col: p[x, y] = col
    return im

def halo(im, col):
    """a 1 px ring round every opaque pixel (the reachable white edge, the plan's gold edge)."""
    w, h = im.size
    out = Image.new('RGBA', (w + 2, h + 2), T); out.alpha_composite(im, (1, 1))
    p = out.load(); src = [[p[x, y][3] for y in range(h + 2)] for x in range(w + 2)]
    for x in range(w + 2):
        for y in range(h + 2):
            if src[x][y]: continue
            if any(0 <= x + dx < w + 2 and 0 <= y + dy < h + 2 and src[x + dx][y + dy] for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                p[x, y] = col
    return out

def sprite(kind, state, country='hearth', c2=None, move=None):
    if kind in ('vow', 'border'): return big_sprite(kind, state, country, c2)
    cc = COUNTRY[country]
    if kind == 'vow':
        rows = grid(SPR['vow_up'] if state == 'owned' else SPR['vow_down'])
    else:
        rows = grid(SPR[kind])
    im = render(rows, colors(state, cc, COUNTRY[c2] if c2 else None))
    if kind == 'head' and move:
        pl = plaque(move, dim=(state == 'locked'))
        im.alpha_composite(pl, (2, 2))
    # S pixels are cast on the paper: drop them from the shape before the halo, put them back after
    if state == 'open': im = halo_no_shadow(im, rows, BO[1])
    elif state == 'plan': im = halo_no_shadow(im, rows, BR[2])
    else: im = pad1(im)
    return im

def pad1(im):
    out = Image.new('RGBA', (im.width + 2, im.height + 2), T); out.alpha_composite(im, (1, 1)); return out

def halo_no_shadow(im, rows, col):
    shape = im.copy(); p = shape.load()
    for y, r in enumerate(rows):
        for x, ch in enumerate(r):
            if ch == 'S': p[x, y] = T
    out = halo(shape, col); q = out.load(); s = im.load()
    for y, r in enumerate(rows):
        for x, ch in enumerate(r):
            if ch == 'S' and s[x, y][3] and q[x + 1, y + 1][3] == 0: q[x + 1, y + 1] = s[x, y]
    return out

# ------------------------------------------------------------------ plaques: each move's 32 px icon, cut to the 16 px map grid
ICONS = ROOT + 'assets/icons-bundle/pixel/abilities/'
def near(col):
    return min(ALLOWED, key=lambda p: (p[0] - col[0]) ** 2 * 3 + (p[1] - col[1]) ** 2 * 4 + (p[2] - col[2]) ** 2 * 2)
_PL = {}
def plaque(move, dim=False):
    key = (move, dim)
    if key in _PL: return _PL[key]
    src = Image.open(ICONS + move + '.png').convert('RGBA').crop((2, 2, 30, 30)).resize((14, 14), Image.NEAREST)
    p = src.load(); out = Image.new('RGBA', (16, 16), SH[0]); q = out.load()
    for y in range(14):
        for x in range(14):
            a = p[x, y]
            if a[3] < 128: continue
            col = near(a[:3])
            if dim:  # locked: the sign is weathered to two inks
                lum = col[0] * .3 + col[1] * .59 + col[2] * .11
                col = EA[5] if lum > 120 else EA[4] if lum > 60 else EA[3]
            q[x + 1, y + 1] = col
    _PL[key] = out
    return out

# ------------------------------------------------------------------ heraldic marks, 16x16, in the country's inks
MARKS = {
'hearth': """
.......Y........
......YT........
.....TYT..Y.....
.....TYYTTY.....
....TYYYYYT.....
....TTYYYYTT....
...KKTTYYTTKK...
..KoOKTTTTKoOK..
.KoOOKKKKKKoOOK.
.KKKKKKKKKKKKKK.
KoOOKoOOKoOOKoOK
KoODKoODKoODKoDK
KKKKKKKKKKKKKKKK
................
................
................
""",
'shield': """
.KKKKKKKKKKKKKK.
.KHHHHHHFFFFFFK.
.KHHHHHHFFFFFDK.
.KHHHHHHFFFFFDK.
.KAHHHHHFFFFFAK.
.KHAHHHHFFFFADK.
.KHHAHHHFFFADDK.
.KHHHAHHFFADFDK.
.KHHHHAHFAFFDDK.
..KHHHHAAFFFDK..
..KHHHHHFFFDDK..
...KHHHHFFFDK...
....KHHHFFDK....
.....KHHFDK.....
......KKKK......
................
""",
'restoration': """
.......KK.......
......KwwK......
......KwWK......
.....KwwWWK.....
.....KwWWWK.....
....KwwWWWWK....
....KwWWWWWK....
...KwwWWHHWWK...
...KwWWHFFHWK...
...KwWWHFFDWK...
...KwWWWFDWWK...
....KwWWDWWK....
....KKwWWWKK....
......KKKK......
................
................
""",
'sword': """
.......KK.......
......KHFK......
......KHFK......
......KHFK......
......KHFK......
......KHFK......
......KHFK......
......KHFK......
......KHFK......
...KKKKBBKKKK...
...KbBBBBBBBK...
...KKKKPPKKKK...
......KpPK......
......KpPK......
......KbBK......
.......KK.......
""",
'club': """
.....KKKKKK.....
....KHHHFFFK....
...KHHAHFAFDK...
...KHHHHFFFDK...
...KHAHHFFADK...
....KHHFFFDK....
.....KKPPKK.....
......KpPK......
......KpPK......
......KpPK......
......KpPK......
......KpPK......
......KpPK......
......KbBK......
.......KK.......
................
""",
'dual_axe': """
.KKK........KKK.
KHHFK......KHFFK
KHFFDKK..KKDFFDK
KHFFDDpK.KpDFFDK
.KFDDKKpKpKKDDK.
..KKK..KpK..KKK.
......KpKpK.....
.....KpK.KpK....
....KpK...KpK...
...KpK.....KpK..
..KpK.......KpK.
.KbK.........KbK
.KK...........KK
................
................
................
""",
'ranged': """
....KK..........
....KpK.....K...
.....KpK...KHK..
......KpK.KHK...
.......KpKHK....
.......KpHK.....
......KKHKpK....
.....KHKKKpK....
....KHK...KpK...
...KHK....KpK...
..KAK.....KpK...
..KK......KpK...
.........KpK....
........KpK.....
.......KpK......
.......KK.......
""",
'destruction': """
.......KK.......
.......KwK......
...KK..KwK..KK..
...KwK.KwK.KwK..
....KwKKwKKwK...
.....KwwwwwK....
..KKKKwYYTwKKKK.
.KwwwwwYTTwwwwK.
..KKKKwTTTwKKKK.
.....KwwwwwK....
....KwKKwKKwK...
...KwK.KwK.KwK..
...KK..KwK..KK..
.......KwK......
.......KK.......
................
""",
}
def mark(country):
    cc = COUNTRY[country]
    m = dict(K=cc['ink'], F=cc['mid'], D=cc['ink'], H=cc['lite'], A=cc['ink'], W=cc['mid'], w=cc['lite'],
             T=TO[0], Y=TO[1], P=EA[2], p=EA[4], B=BR[2], b=BR[3], O=EA[4], o=EA[5])
    if country == 'restoration': m.update(W=WA[1], w=FR[0], H=LF[5], F=LF[4], D=LF[2])
    if country == 'destruction': m.update(W=MI[1], w=FR[1], T=TO[0], Y=TO[1])
    if country == 'shield': m.update(A=BO[1])
    if country == 'club': m.update(A=IR[3], H=IR[2], F=IR[1], D=IR[0], K=EA[0])
    if country == 'dual_axe': m.update(H=STL[3], F=STL[2], D=STL[1], K=EA[0])
    if country == 'ranged': m.update(H=STL[2], A=STL[3])
    return render(grid(MARKS[country]), m)

if __name__ == '__main__' and False:
    pass


# ------------------------------------------------------------------ the milestones: 32x32 landmarks (fix round 2, Dec 21)
# A vow is a raised banner on a cairn, the banner in its country's heraldry (the country's mark on a bone field, a bordure in
# the country's colours). A border town is a small walled town with a gate, each tower flying one of its two countries.
# Drawn in symbols, then coloured per state, one light from the top left.
#   K outline (country ink)  k map ink  F bordure  H bordure light  Z field  z field light  E field shade
#   O stone  o stone light  Q stone shade  q stone dark  X gate dark  I iron  R roof  r roof light  P wood  p wood light
#   B brass  b brass light  G second country  g second country light  S cast shadow on the paper
def _blank(w=32, h=32): return [['.'] * w for _ in range(h)]
def _rect(g, x0, y0, x1, y1, ch):
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            if 0 <= y < len(g) and 0 <= x < len(g[0]): g[y][x] = ch
def _stone(g, x0, y0, x1, y1):
    """one lit stone: dark outline, light top-left, shade bottom-right, rounded corners."""
    _rect(g, x0, y0, x1, y1, 'k')
    _rect(g, x0 + 1, y0 + 1, x1 - 1, y1 - 1, 'O')
    for x in range(x0 + 1, x1): g[y0 + 1][x] = 'o'
    for y in range(y0 + 1, y1): g[y][x0 + 1] = 'o'
    for x in range(x0 + 2, x1): g[y1 - 1][x] = 'Q'
    for y in range(y0 + 2, y1): g[y][x1 - 1] = 'Q'
    for (x, y) in ((x0, y0), (x1, y0), (x0, y1), (x1, y1)): g[y][x] = '.'

def vow_grid(raised=True):
    g = _blank()
    # the cairn: six stones, stacked, under the pole
    for s in ((0, 26, 6, 30), (6, 26, 12, 30), (12, 27, 17, 30), (2, 22, 8, 26), (8, 22, 13, 26), (4, 18, 10, 22)):
        _stone(g, *s)
    for x in range(3, 20): g[31][x] = 'S'
    for y in range(27, 31): g[y][18] = 'S'
    # the pole, wood lit on its left, a brass knob
    for y in range(2, 19): g[y][6] = 'k'; g[y][7] = 'p'; g[y][8] = 'P'; g[y][9] = 'k'
    _rect(g, 6, 0, 9, 1, 'k'); g[0][7] = 'b'; g[0][8] = 'B'; g[1][7] = 'B'; g[1][8] = 'B'; g[0][6] = '.'; g[0][9] = '.'
    if not raised:
        # furled: the cloth wound round the pole's upper half
        for y in range(3, 16):
            w = 2 if y < 6 or y > 12 else 3
            for x in range(10, 10 + w): g[y][x] = 'F'
            g[y][10 + w] = 'K'
            g[y][10] = 'H' if y % 3 else 'F'
        g[2][10] = 'K'; g[2][11] = 'K'; g[16][10] = 'K'; g[16][11] = 'K'
        return g
    # the banner, hung from a brass rod, a swallowtail foot
    for x in range(9, 31): g[2][x] = 'k'
    g[2][30] = 'B'
    def inside(x, y):
        if not (10 <= x <= 29 and 3 <= y <= 26): return False
        if y >= 22 and abs(x - 19.5) < (y - 21) * 1.6: return False
        return True
    for y in range(3, 27):
        for x in range(10, 30):
            if not inside(x, y): continue
            edge = any(not inside(x + dx, y + dy) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))
            if edge: g[y][x] = 'K'; continue
            bord = any(not inside(x + dx, y + dy) for dx, dy in ((2, 0), (-2, 0), (0, 2), (0, -2)))
            if bord: g[y][x] = 'H' if (y <= 4 or x <= 11) else 'F'
            else: g[y][x] = 'z' if (y == 5 or x == 12) else ('E' if (x == 27 or y >= 21) else 'Z')
    return g

def town_grid():
    g = _blank()
    # houses behind the wall: a gabled roof and a chimney over the curtain
    for y in range(5, 13):
        half = y - 5
        for x in range(15 - half, 17 + half):
            if 9 <= x <= 22: g[y][x] = 'K' if (x == 15 - half or x == 16 + half) else ('r' if x < 16 else 'R')
    _rect(g, 19, 5, 20, 8, 'k'); g[5][19] = 'k'
    # the two towers
    for (x0, x1) in ((1, 8), (23, 30)):
        _rect(g, x0, 7, x1, 28, 'k')
        _rect(g, x0 + 1, 8, x1 - 1, 27, 'O')
        for y in range(8, 28): g[y][x0 + 1] = 'o'; g[y][x1 - 1] = 'Q'
        for x in range(x0 + 1, x1): g[8][x] = 'o'
        for k_ in range(0, 4):   # merlons
            mx = x0 + k_ * 2 + (0 if k_ < 3 else 1)
        for mx in (x0, x0 + 3, x0 + 6):
            _rect(g, mx, 4, mx + 1, 7, 'k'); g[5][mx] = 'o'; g[6][mx] = 'o'
            if mx + 1 <= x1: g[5][mx + 1] = 'O'; g[6][mx + 1] = 'O'
        sx = (x0 + x1) // 2
        for y in range(14, 18): g[y][sx] = 'X'
        for y in range(21, 24): g[y][sx] = 'X'
        # a course line across the stone
        for x in range(x0 + 2, x1 - 1): g[19][x] = 'Q'
    # the curtain wall
    _rect(g, 8, 13, 23, 28, 'k'); _rect(g, 9, 14, 22, 27, 'O')
    for x in range(9, 23): g[14][x] = 'o'
    for y in range(14, 28): g[y][9] = 'o'
    for mx in (10, 13, 16, 19):
        _rect(g, mx, 11, mx + 1, 13, 'k'); g[12][mx] = 'o'; g[12][mx + 1] = 'O'
    for x in range(10, 22, 4):
        for y in (18, 24): g[y][x] = 'Q'; g[y][x + 1] = 'Q'
    # the gate: a round-topped arch, a raised portcullis
    def arch(x, y): return 12 <= x <= 19 and 19 <= y <= 27 and not (y == 19 and x in (12, 13, 18, 19)) and not (y == 20 and x in (12, 19))
    for y in range(18, 29):
        for x in range(11, 21):
            if arch(x, y): g[y][x] = 'X'
            elif any(arch(x + dx, y + dy) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))) and g[y][x] != '.': g[y][x] = 'q'
    for x in (13, 15, 16, 18):
        for y in range(20, 24): g[y][x] = 'I'
    for x in range(12, 20): g[20][x] = 'I' if arch(x, 20) else g[20][x]
    for x in range(12, 20): g[23][x] = 'I' if arch(x, 23) else g[23][x]
    # a flag on each tower: the first country left, the second right
    for (px, ch, chl, dirx) in ((4, 'F', 'H', 1), (26, 'G', 'g', 1)):
        for y in range(0, 5): g[y][px] = 'k'
        for y in range(0, 3):
            for x in range(px + 1, px + 5):
                g[y][x] = 'K' if (y == 2 or x == px + 4) else (chl if y == 0 else ch)
    for x in range(3, 32): g[29][x] = 'S'
    for y in range(9, 29): g[y][31] = 'S'
    return g

def big_colors(state, cc, c2):
    c2 = c2 or cc
    if state == 'owned':
        return dict(K=cc['ink'], k=EA[0], F=cc['mid'], H=cc['lite'], Z=BO[0], z=BO[1], E=EA[5], O=ST[3], o=ST[4], Q=ST[2], q=ST[1],
                    X=SH[1], I=IR[2], R=CL[1], r=BL[0], P=EA[2], p=EA[4], B=BR[2], b=BR[3], G=c2['mid'], g=c2['lite'], S=EA[4])
    if state == 'open':
        return dict(K=EA[0], k=EA[0], F=BO[1], H=BO[1], Z=BO[1], z=BO[1], E=BO[1], O=BO[1], o=BO[1], Q=EA[5], q=EA[4],
                    X=EA[3], I=EA[4], R=EA[5], r=BO[1], P=EA[4], p=EA[5], B=EA[3], b=EA[4], G=BO[1], g=BO[1], S=EA[5])
    if state == 'plan':
        return dict(K=BR[0], k=BR[0], F=BR[2], H=BR[3], Z=BR[3], z=BR[3], E=BR[2], O=BR[3], o=BR[3], Q=BR[2], q=BR[1],
                    X=BR[1], I=BR[2], R=BR[2], r=BR[3], P=BR[1], p=BR[2], B=BR[1], b=BR[2], G=BR[2], g=BR[3], S=EA[5])
    return dict(K=EA[5], k=EA[5], X=EA[5], I=None, S=None)

def big_sprite(kind, state, country, c2=None):
    """a 32x32 milestone (+1 px halo ring): kind vow | border."""
    cc = COUNTRY[country]; cb = COUNTRY[c2] if c2 else None
    g = vow_grid(raised=(state != 'locked')) if kind == 'vow' else town_grid()
    rows = [''.join(r) for r in g]
    im = render(rows, big_colors(state, cc, cb))
    if kind == 'vow' and state in ('owned', 'open', 'plan'):
        # the country's mark on the field: in its own inks when sworn, a ghost of it when not
        mk = mark(country); m = mk.load(); p = im.load()
        ghost = {'open': EA[5], 'plan': BR[1]}.get(state)
        for y in range(16):
            for x in range(16):
                if m[x, y][3] and rows[5 + y][12 + x] in 'ZzE':
                    p[12 + x, 5 + y] = m[x, y] if state == 'owned' else ghost
        if cb and state == 'owned':   # a vow for two weapons: the field split, the second country's bordure on the right
            for y in range(3, 27):
                for x in range(20, 30):
                    if rows[y][x] in 'FH': p[x, y] = cb['mid'] if rows[y][x] == 'F' else cb['lite']
    if state == 'open': im = halo_no_shadow(im, rows, BO[1])
    elif state == 'plan': im = halo_no_shadow(im, rows, BR[2])
    else: im = pad1(im)
    return im
BIG_ANCHOR = {'vow': (9, 30), 'border': (17, 25)}   # where the node stands in the sprite (after the 1 px pad)

# ------------------------------------------------------------------ the layout: every node's place, art px, the Great Hearth at (0, 0)
S = 24                      # one road step
RING_R = 40                 # Mend's ring road round the hearth
TRUNK0 = 62                 # a country's first stone, out from the hearth
COUNTRY_ROADS = {}
def rot(dx, dy, deg):
    a = math.radians(deg); return (dx * math.cos(a) - dy * math.sin(a), dx * math.sin(a) + dy * math.cos(a))
def unit(deg): a = math.radians(deg); return (math.cos(a), math.sin(a))

def layout(nodes):
    idx = {n['id']: n for n in nodes}
    pos = {'hearth': (0.0, 0.0)}
    roads = {}
    for n in nodes:
        if n['kind'] == 'rank' and n['id'].endswith('.r1'):
            roads.setdefault(n['country'], []).append(n['move'])
    # Mend's ring road round the hearth: its stones in the gaps between the country trunks
    ring = {'mend.r1': -72, 'mend.r2': -45, 'mend.r3': 10, 'mend.x1': 63, 'mend.r4': 108, 'mend.r5': 147, 'mend.x2': 184, 'mend.open': -128}
    for k, a in ring.items(): pos[k] = (RING_R * unit(a)[0], RING_R * unit(a)[1])
    pos['mend.w1'] = tuple(v * 62 for v in unit(70)); pos['mend.w2'] = tuple(v * 62 for v in unit(196))
    pos['havora'] = tuple(v * 70 for v in unit(118))
    spine = {}
    for ctry, moves in roads.items():
        if ctry == 'hearth': continue
        a0 = DIR[ctry]; bend = BEND[ctry]
        n_trunk = 4 * len(moves)
        L = TRUNK0 + S * n_trunk
        def at(s):
            # integrate a gently bending spine
            x = y = 0.0; ds = 2.0; t = 0.0
            while t < s:
                a = a0 + bend * (t / L)
                x += math.cos(math.radians(a)) * ds; y += math.sin(math.radians(a)) * ds; t += ds
            return (x, y), a0 + bend * (s / L)
        side0 = 1 if ctry not in ('shield',) else -1
        for k, m in enumerate(moves):
            base = TRUNK0 + 4 * S * k
            for i, sfx in enumerate(['r1', 'r2', 'r3', 'x1']):
                p, a = at(base + S * i); pos[m + '.' + sfx] = p
            x1, a = pos[m + '.x1'], at(base + 3 * S)[1]
            side = side0 if k % 2 == 0 else -side0
            td = a + side * 72
            for i, sfx in enumerate(['r4', 'r5', 'x2', 'open']):
                bend_t = td + side * (-10 * i)   # the tail curls back toward the spine's way
                u = unit(bend_t); prev = pos[m + '.' + (['x1', 'r4', 'r5', 'x2'][i])]
                pos[m + '.' + sfx] = (prev[0] + u[0] * S, prev[1] + u[1] * S)
            # waystones beside their crossroads
            u = unit(a + side * 118); pos[m + '.w1'] = (x1[0] + u[0] * S * 1.45, x1[1] + u[1] * S * 1.45)
            x2 = pos[m + '.x2']; u = unit(td - side * 10 - side * 90 * -1)
            u = unit(a); pos[m + '.w2'] = (x2[0] + u[0] * S * 0.95, x2[1] + u[1] * S * 0.95)
            if m + '.w3' in idx: u = unit(a + side * 150 + side * 40); pos[m + '.w3'] = (x1[0] + u[0] * S * 1.6, x1[1] + u[1] * S * 1.6)
            if m + '.w4' in idx: u = unit(td + 90 * side); pos[m + '.w4'] = (x2[0] + u[0] * S * 0.95, x2[1] + u[1] * S * 0.95)
            spine[ctry] = (side0, a0)
        # the country's vows round its first crossroads, on the side its first tail leaves free
        first = moves[0] + '.x1'; a = at(TRUNK0 + 3 * S)[1]
        vows = [n['id'] for n in nodes if n['kind'] == 'vow' and n['country'] == ctry and not n['countries']]
        for j, v in enumerate(vows):
            u = unit(a - side0 * (30 + 40 * j)); rr = S * (2.3 if j % 2 == 0 else 3.4); pos[v] = (pos[first][0] + u[0] * rr, pos[first][1] + u[1] * rr)
    # borders: a town between its two countries' first crossroads, its hybrid crossroads and hybrid vow beyond it
    for n in nodes:
        if n['kind'] != 'border': continue
        a_, b_ = n['countries']; base = n['id'][:-len('.town')]
        p1 = pos[n['after'][0]]; p2 = pos[n['after'][1]]
        mx, my = (p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2
        r = math.hypot(mx, my) or 1; ux, uy = mx / r, my / r
        rr = max(r + S * 1.4, 180)
        if base in CHORD: ux, uy = unit(CHORD[base][0]); rr = CHORD[base][1]
        pos[n['id']] = (ux * rr, uy * rr)
        pos[base + '.x'] = (ux * (rr + S * 1.3), uy * (rr + S * 1.3))
        pos[base + '.vow'] = (ux * (rr + S * 2.6), uy * (rr + S * 2.6))
    # the vows are 32 px milestones: each stands round its country's first crossroads where its banner meets the least
    # (every other stone, the road signs beside each road's second step, the vows already raised)
    others = [q for k, q in pos.items() if not (k.startswith('vow.'))]
    for k, q in list(pos.items()):
        if k.endswith('.r2'):
            others.append((q[0] + 10, q[1] - 12)); others.append((q[0] - 10, q[1] - 12)); others.append((q[0], q[1] + 12))
    segs = [(pos[a], pos[n['id']]) for n in nodes for a in n['after'] if a in pos and n['id'] in pos and not n['id'].startswith('vow.')]
    placed = []
    for ctry in roads:
        if ctry == 'hearth': continue
        first = roads[ctry][0] + '.x1'; hub = pos[first]
        for v in [n['id'] for n in nodes if n['kind'] == 'vow' and n['country'] == ctry and not n['countries']]:
            best = None
            for deg in range(0, 360, 8):
                for rr in (S * 2.2, S * 2.8, S * 3.4):
                    u = unit(deg); x, y = hub[0] + u[0] * rr, hub[1] + u[1] * rr
                    pts = [(x + dx, y + dy) for dx in (-8, 2, 12, 20) for dy in (-26, -14, -2)]   # the banner and cairn's footprint
                    d1 = min(math.hypot(px - q[0], py - q[1]) for px, py in pts for q in others + placed)
                    d2 = min(seg_dist((px, py), a_, b_) for px, py in pts for a_, b_ in segs if abs(a_[0] - x) < 140 and abs(a_[1] - y) < 140) if segs else 99
                    sc = min(d1, d2 + 2) - rr * 0.08
                    if best is None or sc > best[0]: best = (sc, (x, y))
            pos[v] = best[1]; placed += [(best[1][0] + dx, best[1][1] + dy) for dx in (-6, 6, 16) for dy in (-24, -10, 2)]
    return pos
# the two borders that cross the ring (their countries are not neighbours): where their towns stand
CHORD = {'border.restoration_sword': (-70, 360), 'border.destruction_shield': (-40, 456)}

# ------------------------------------------------------------------ terrain stamps: each country's own ground, in its own mid inks
STAMP = {
'hill': """
.....K.....
....KHK....
...KHHDK...
..KHHDKDK..
.KHHDKDKDK.
KHHHHDKDKDK
""",
'hill2': """
....K....
...KHK...
..KHHDK..
.KHHDKDK.
KHHHDKDKK
""",
'tower': """
.K.K.K.
.KKKKK.
.KHHDK.
.KHKDK.
.KHHDK.
.KHHDK.
KKHHDKK
KHHHDDK
KKKKKKK
""",
'wall': """
K.K.K.K.K.K.K
KKKKKKKKKKKKK
KHHHHHHHHHHDK
KKKKKKKKKKKKK
""",
'willow': """
...KKK...
..KHHFK..
.KHHFFFK.
KHHFFFFDK
KHFKFKFDK
.KF.K.KK.
.K..K..K.
....K....
""",
'tree': """
..KKK..
.KHHFK.
KHHFFDK
KHFFFDK
.KFFDK.
..KPK..
...K...
""",
'reeds': """
K...K
K.K.K
K.K.K
.KKK.
""",
'ripple': """
.KK...KK.
K..K.K..K
""",
'spring': """
..KKK..
.KwwwK.
KwWWWwK
.KwwwK.
..KKK..
""",
'field': """
....KKKKKKKKK
...K.D.D.D.DK
..K.D.D.D.DK.
.K.D.D.D.DK..
KKKKKKKKKKK..
""",
'pennant': """
KKKK.
KAAAK
KAAK.
KK...
K....
K....
K....
K....
""",
'palisade': """
K.K.K.K.K.K
KKKKKKKKKKK
K.K.K.K.K.K
""",
'house': """
...K...
..KHK..
.KHHDK.
KHHHDDK
.KOOOK.
.KOKOK.
.KKKKK.
""",
'crystal': """
..K..
.KwK.
.KwK.
KwWwK
KWwWK
.KKK.
""",
'scorch': """
.K.K.K.
K.KKK.K
.KKDKK.
K.KKK.K
.K.K.K.
""",
}
TERRAIN = {   # country -> [(stamp, weight)], and the stamp colours
    'shield': ([('hill', 5), ('hill2', 5), ('tower', 1), ('wall', 1)], dict(K=STL[1], H=BO[1], D=STL[1], F=STL[2], A=CL[1])),
    'restoration': ([('willow', 4), ('reeds', 4), ('ripple', 3), ('spring', 1), ('tree', 2)], dict(K=LF[3], H=LF[5], F=LF[4], D=LF[3], W=MI[2], w=MI[3], P=EA[3])),
    'sword': ([('field', 4), ('pennant', 2), ('palisade', 2), ('tree', 1)], dict(K=EA[3], D=EA[4], A=CL[1], H=LF[5], F=LF[4], P=EA[3])),
    'destruction': ([('crystal', 3), ('scorch', 3), ('hill2', 1)], dict(K=MI[1], W=MI[2], w=MI[3], D=EA[3], H=BO[1])),
    'club': ([('hill2', 2), ('tree', 3)], dict(K=EA[3], H=BO[1], D=EA[4], F=EA[5], P=EA[3])),
    'dual_axe': ([('tree', 5)], dict(K=BR[1], H=LF[5], F=LF[4], D=BR[1], P=EA[3])),
    'ranged': ([('tree', 4), ('willow', 1)], dict(K=MO[0], H=LF[5], F=MO[1], D=MO[0], P=EA[3])),
}
def lighter(col):
    for r in P.values():
        if col in r: return r[min(len(r) - 1, r.index(col) + 1)]
    return col
def stamp(name, cmap):
    # the ground recedes behind the roads (fix round 2): every terrain ink one step lighter along its own ramp
    return render(grid(STAMP[name]), {k: lighter(v) for k, v in cmap.items()})

def line_pts(a, b):
    x0, y0 = int(round(a[0])), int(round(a[1])); x1, y1 = int(round(b[0])), int(round(b[1]))
    dx, dy = abs(x1 - x0), -abs(y1 - y0); sx = 1 if x0 < x1 else -1; sy = 1 if y0 < y1 else -1; err = dx + dy; out = []
    while True:
        out.append((x0, y0))
        if x0 == x1 and y0 == y1: break
        e2 = 2 * err
        if e2 >= dy: err += dy; x0 += sx
        if e2 <= dx: err += dx; y0 += sy
    return out

class Ink:
    def __init__(self, w, h, ox, oy):
        self.im = Image.new('RGBA', (w, h), T); self.p = self.im.load(); self.w, self.h, self.ox, self.oy = w, h, ox, oy
    def put(self, x, y, col):
        x += self.ox; y += self.oy
        if 0 <= x < self.w and 0 <= y < self.h: self.p[x, y] = col
    def get(self, x, y):
        x += self.ox; y += self.oy
        return self.p[x, y] if 0 <= x < self.w and 0 <= y < self.h else T
    def line(self, a, b, col, width=1, dash=None, skip=0):
        pts = line_pts(a, b); steep = abs(b[1] - a[1]) > abs(b[0] - a[0])
        for i, (x, y) in enumerate(pts):
            if i < skip or i > len(pts) - 1 - skip: continue
            if dash and (i % sum(dash)) >= dash[0]: continue
            self.put(x, y, col)
            if width >= 2: self.put(x + (1 if steep else 0), y + (0 if steep else 1), col)
            if width >= 3: self.put(x - (1 if steep else 0), y - (0 if steep else 1), col)
    def paste(self, im, x, y):
        self.im.alpha_composite(im, (int(x) + self.ox, int(y) + self.oy))
    def clear_disc(self, cx, cy, r):
        for x in range(int(cx - r), int(cx + r) + 1):
            for y in range(int(cy - r), int(cy + r) + 1):
                if (x - cx) ** 2 + (y - cy) ** 2 <= r * r: self.put(x, y, T)

def seg_dist(p, a, b):
    ax, ay = a; bx, by = b; px, py = p; dx, dy = bx - ax, by - ay
    L = dx * dx + dy * dy
    t = 0 if L == 0 else max(0, min(1, ((px - ax) * dx + (py - ay) * dy) / L))
    return math.hypot(px - ax - t * dx, py - ay - t * dy)

def ang_of(p): return math.degrees(math.atan2(p[1], p[0]))
def angdiff(a, b): return (a - b + 180) % 360 - 180
SECT = sorted(DIR.items(), key=lambda kv: kv[1])
def country_at(p):
    if math.hypot(*p) < 62: return 'hearth'
    a = ang_of(p)
    # the spine bends, so a point belongs to the country whose bent direction is nearest
    r = math.hypot(*p)
    best = min(DIR, key=lambda c: abs(angdiff(a, DIR[c] + BEND[c] * min(1, r / 360))))
    return best

# the river: from Restoration's springs down past the Great Hearth to the Havora crossing and away west
RIVER = [(740, -62), (672, -44), (624, -22), (580, 2), (528, -2), (480, 10), (428, 14), (384, 24), (336, 22), (288, 34), (240, 38),
         (200, 50), (150, 50), (100, 56), (52, 60), (10, 60), (-33, 62), (-70, 76), (-120, 96), (-190, 104), (-264, 128), (-360, 138), (-580, 160)]

ANCHOR_BASE = ('crossroads', 'hybrid', 'waystone', 'vow', 'head')
def landmark_kind(n):
    k = n['kind']
    return {'rank': 'rank', 'crossroads': 'crossroads', 'waystone': 'waystone', 'open': 'open', 'vow': 'vow', 'border': 'border',
            'hybrid': 'hybrid', 'crossing': 'crossing', 'start': 'start'}.get(k, 'rank')

# ------------------------------------------------------------------ the map's ink layer for one hero state
WORLD = (-560, -470, 720, 190)   # x0, y0, x1, y1 in art px
def visual_states(d):
    mine = set(d['mine'])
    for n in d['nodes']:
        if n['kind'] in ('border', 'hybrid') or (n['kind'] == 'vow' and n['countries']):
            if d['disc'] in (n['countries'] or []): mine.add(n['id'])
    planned = [p['id'] for p in d['plan']]
    vis = {}
    for n in d['nodes']:
        i = n['id']
        if i == 'hearth' or n['owned'] not in (None, False): vis[i] = 'owned'
        elif i in planned: vis[i] = 'plan'
        elif n['state'] == 'open' and i in mine: vis[i] = 'open'
        else: vis[i] = 'locked' if i in mine else 'dim'
    return vis, mine, planned

HEAD_AT = {'mend': (-22, -44)}
# the side of the spine a country's road signs stand on: the side its vows leave free
HEAD_SIDE = {'restoration': 1, 'shield': 1, 'sword': -1, 'destruction': 1, 'club': 1, 'dual_axe': 1, 'ranged': 1}   # hand placed where the ring road leaves no room beside its first stone
def head_places(d, pos, vis):
    out = {}
    for n in d['nodes']:
        if n['kind'] != 'rank' or not n['id'].endswith('.r1') or not n['move']: continue
        m = n['move']; st = vis[n['id']]
        if st == 'dim': continue
        if m in HEAD_AT: out[m] = HEAD_AT[m] + (st,); continue
        nx, ny = head_offset(pos, m, None)
        side = HEAD_SIDE.get(n['country'], 1)
        r2 = pos[m + '.r2']
        out[m] = (r2[0] + nx * 15 * side, r2[1] + ny * 15 * side + (10 if side * ny > 0 else 0), st)
    return out

def head_offset(pos, m, nodes_by):
    r1 = pos[m + '.r1']; r2 = pos[m + '.r2']
    dx, dy = r2[0] - r1[0], r2[1] - r1[1]; L = math.hypot(dx, dy) or 1
    nx, ny = -dy / L, dx / L
    return nx, ny

HEADS_LAST = {}
def compose(d, pos, extra_clear=()):
    HEADS_LAST.clear()
    x0, y0, x1, y1 = WORLD
    ink = Ink(x1 - x0, y1 - y0, -x0, -y0)
    vis, mine, planned = visual_states(d)
    nodes = d['nodes']; by = {n['id']: n for n in nodes}
    rnd = random.Random(7)
    # 1. the river (pale water between two inked banks)
    pts = []
    for a, b in zip(RIVER, RIVER[1:]):
        pts += line_pts(a, b)
    for (x, y) in pts:
        for dy in (-1, 0, 1):
            ink.put(x, y + dy, MI[2])
    for (x, y) in pts:
        for dy in (-2, 2):
            if ink.get(x, y + dy)[3] == 0: ink.put(x, y + dy, WA[1])
    for i, (x, y) in enumerate(pts[::9]):
        if i % 2: ink.put(x, y, MI[3]); ink.put(x + 1, y, MI[3])
    # 2. country borders: a dotted line wherever the ground changes hands, past the hearth's yard
    owner = {}
    for x in range(x0, x1, 2):
        for y in range(y0, y1, 2):
            owner[(x, y)] = country_at((x, y))
    for (x, y), c in owner.items():
        if math.hypot(x, y) < 76: continue
        for (dx, dy) in ((2, 0), (0, 2)):
            o = owner.get((x + dx, y + dy))
            if o and o != c and o != 'hearth' and c != 'hearth' and (x // 2 + y // 2) % 3 == 0:
                ink.put(x, y, EA[4]); ink.put(x + 1, y, EA[4])
    # the hearth's yard: a fenced ring
    for k in range(0, 360, 6):
        u = unit(k); ink.put(int(u[0] * 60), int(u[1] * 60), EA[4])
    # 3. terrain stamps, kept clear of stones, roads, the river and each other
    segs = [(pos[a], pos[n['id']]) for n in nodes for a in n['after'] if a in pos and n['id'] in pos]
    placed = []
    def try_put(p, c, name):
        if any(math.hypot(p[0] - q[0], p[1] - q[1]) < 20 for q in pos.values()): return False
        if any(seg_dist(p, a, b) < 11 for a, b in segs if abs(a[0] - p[0]) < 120 and abs(a[1] - p[1]) < 120): return False
        if any(math.hypot(p[0] - q[0], p[1] - q[1]) < 11 for q in placed): return False
        if any(seg_dist(p, a, b) < 8 for a, b in zip(RIVER, RIVER[1:])): return False
        if any(x0e - 7 <= p[0] <= x1e + 7 and y0e - 6 <= p[1] <= y1e + 6 for (x0e, y0e, x1e, y1e) in extra_clear): return False
        im = stamp(name, TERRAIN[c][1]); ink.paste(im, p[0] - im.width // 2, p[1] - im.height // 2); placed.append(p); return True
    rdist = lambda p: min(seg_dist(p, a, b) for a, b in zip(RIVER, RIVER[1:]))
    for _ in range(620):
        p = (rnd.uniform(x0 + 10, x1 - 10), rnd.uniform(y0 + 10, y1 - 10))
        c = country_at(p)
        if c not in TERRAIN: continue
        kinds = TERRAIN[c][0]
        name = rnd.choices([k for k, _ in kinds], [w for _, w in kinds])[0]
        if c == 'restoration' and name in ('reeds', 'ripple') and rdist(p) > 22: continue
        if c == 'restoration' and name == 'ripple' and rdist(p) > 14: continue
        # a clump: copses, hill ranges, patchwork fields
        n_ = {'willow': 4, 'tree': 5, 'hill': 4, 'hill2': 3, 'field': 3, 'reeds': 3, 'crystal': 3, 'scorch': 1}.get(name, 1)
        if not try_put(p, c, name): continue
        for k in range(n_ - 1):
            q = (p[0] + rnd.uniform(-16, 16), p[1] + rnd.uniform(-10, 10))
            if country_at(q) == c: try_put(q, c, name if rnd.random() < .8 else kinds[0][0])
    # the hearth's houses inside the yard's fence
    for a in (-20, 30, 82, 128, 160, 220, 250):
        u = unit(a); hx, hy = u[0] * 52, u[1] * 52
        if any(math.hypot(hx - q[0], hy - q[1]) < 12 for q in pos.values()): continue
        if any(seg_dist((hx, hy), a_, b_) < 7 for a_, b_ in segs if abs(a_[0]) < 120 and abs(a_[1]) < 120): continue
        im = stamp('house', dict(K=EA[2], H=CL[1], D=CL[0], O=BO[1])); ink.paste(im, hx - 3, hy - 3)
    # 4. roads, by state
    def road_state(a, b):
        va, vb = vis.get(a), vis.get(b)
        if va == 'owned' and vb == 'owned': return 'owned'
        if vb == 'plan' and va in ('owned', 'plan'): return 'plan'
        if vb == 'open' and va == 'owned': return 'open'
        return 'dim' if 'dim' in (va, vb) else 'locked'
    order = {'dim': 0, 'locked': 0, 'open': 1, 'owned': 2, 'plan': 3}
    edges = sorted([(a, n['id']) for n in nodes for a in n['after'] if a in pos], key=lambda e: order[road_state(*e)])
    ribbon = []
    for a, b in edges:
        st = road_state(a, b); nb = by[b]
        ctry = nb['country'] or 'hearth'
        if nb['countries']: ctry = nb['countries'][0]
        cc = COUNTRY[ctry]
        if st == 'owned': ribbon.append((pos[a], pos[b], cc, b == d.get('justTaken')))
        elif st == 'plan': ink.line(pos[a], pos[b], BR[1], width=2, dash=(4, 2))
        elif st == 'open': ink.line(pos[a], pos[b], EA[4], width=1)
        elif st == 'locked': ink.line(pos[a], pos[b], EA[5], width=1, dash=(2, 2))
        else: ink.line(pos[a], pos[b], EA[5], width=1, dash=(1, 4))
    # the owned ribbon: a cast shadow down-right, a 3 px band in the country's ink, a lit core (the just-taken road in torch light)
    pts_of = [(line_pts(a, b), cc, fresh) for a, b, cc, fresh in ribbon]
    for pts, cc, fresh in pts_of:
        for x, y in pts:
            for dx, dy in ((2, 1), (1, 2), (2, 2)):
                if ink.get(x + dx, y + dy) not in [c_ for c_ in (cc['ink'], cc['mid'], cc['lite'])]: ink.put(x + dx, y + dy, EA[4])
    for pts, cc, fresh in pts_of:
        for x, y in pts:
            for dx in (-1, 0, 1):
                for dy in (-1, 0, 1): ink.put(x + dx, y + dy, cc['ink'])
    for pts, cc, fresh in pts_of:
        for x, y in pts:
            ink.put(x, y - 1, TO[1] if fresh else cc['lite']); ink.put(x - 1, y, TO[1] if fresh else cc['lite'])
    for pts, cc, fresh in pts_of:
        for x, y in pts: ink.put(x, y, TO[0] if fresh else cc['mid'])
    # 5. landmarks
    heads = []
    for n in nodes:
        i = n['id']
        if i not in pos: continue
        st = vis[i]; kind = landmark_kind(n)
        if st == 'dim':
            if kind not in ('border', 'start', 'crossing'):
                x, y = pos[i]; ink.clear_disc(x, y, 2)
                pts_ = ((0, -1), (-1, 0), (1, 0), (0, 1)) if kind in ('rank', 'open') else ((0, -2), (-1, -1), (1, -1), (-2, 0), (2, 0), (-1, 1), (1, 1), (0, 2))
                for dx, dy in pts_: ink.put(int(x) + dx, int(y) + dy, EA[5])
                continue
            st = 'locked'
        ctry = n['country'] or 'hearth'
        c2 = None
        if n['countries']: ctry, c2 = n['countries'][0], n['countries'][1]
        if kind == 'hybrid' and not c2: kind = 'crossroads'
        im = sprite(kind, st, ctry, c2=c2)
        x, y = pos[i]
        if kind in BIG_ANCHOR: ax, ay = BIG_ANCHOR[kind]
        elif kind in ANCHOR_BASE: ax, ay = im.width // 2, im.height - 4
        else: ax, ay = im.width // 2, im.height // 2
        if st != 'owned': ink.clear_disc(x, y, 3 if kind in ('rank', 'open') else 5)
        if st == 'owned' and kind in ('crossroads', 'hybrid', 'waystone'):
            # an owned choice or bonus stands on a paved yard: it reads as a place on the road, not a dot
            for yy in range(-3, 4):
                for xx in range(-11, 12):
                    e = (xx / 11.5) ** 2 + (yy / 3.6) ** 2
                    if e > 1: continue
                    col = EA[2] if e > .62 else (EA[4] if (xx + 2 * yy) % 5 == 0 or yy >= 2 else (BO[1] if yy == -2 else EA[5]))
                    ink.put(int(x) + xx, int(y) + yy, col)
        if i == d.get('justTaken'):
            # the moment of taking: torch-lit rays round the stone, drawn on the paper
            for k in range(8):
                u = unit(k * 45 - 90)
                for r in (12, 13, 14, 15, 16, 17, 18, 19):
                    if k % 2 and r > 16: continue
                    px_, py_ = int(round(x + u[0] * r)), int(round(y - 6 + u[1] * r))
                    ink.put(px_, py_, TO[1] if r < 15 else TO[0]); ink.put(px_ + 1, py_ + 1, BR[1])
        ink.paste(im, x - ax, y - ay)
    for m, (hx, hy, st) in head_places(d, pos, vis).items():
        im = sprite('head', st if st != 'plan' else 'open', by[m + '.r1']['country'], move=m)
        ink.paste(im, hx - im.width // 2, hy - im.height + 4)
        HEADS_LAST[m] = (hx, hy, st)
    return ink.im, vis


# ------------------------------------------------------------------ the locator: the whole map, every country, small
def locator(pos, nodes):
    W, H = 72, 60; sc = 0.06
    im = Image.new('RGBA', (W, H), T); p = im.load()
    cx, cy = W // 2 - 4, H // 2 + 6
    for x in range(W):
        for y in range(H):
            wx, wy = (x - cx) / sc, (y - cy) / sc
            r = math.hypot(wx, wy)
            if r < 500 and r > 30:
                c = country_at((wx, wy))
                if (x + y) % 2 == 0 and c in COUNTRY: p[x, y] = COUNTRY[c]['lite'] if c != 'shield' else STL[2]
    for n in nodes:
        if n['id'] not in pos: continue
        x, y = int(cx + pos[n['id']][0] * sc), int(cy + pos[n['id']][1] * sc)
        c = n['country'] or (n['countries'] or ['hearth'])[0]
        if 0 <= x < W and 0 <= y < H: p[x, y] = COUNTRY[c]['ink']
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1): p[cx + dx, cy + dy] = TO[0] if dx == dy == 0 else EA[0]
    return im, (cx, cy, sc)


# ------------------------------------------------------------------ the chart's words: where each label stands, and the ground kept clear for it
MOVES = {'mend': 'Mend', 'greater_mend': 'Greater Mend', 'circle_of_renewal': 'Circle of Renewal', 'spring_tide': 'Spring Tide',
         'green_sickness': 'Green Sickness', 'protective_ward': 'Protective Ward', 'challenge': 'Challenge', 'frost_slam': 'Frost Slam',
         'shelter': 'Shelter', 'power_strike': 'Power Strike', 'flame_strike': 'Flame Strike', 'parry': 'Parry', 'turning_cut': 'Turning Blow',
         'precision_shot': 'Precision Shot', 'frost_lance': 'Frost Lance', 'rend': 'Rend', 'stagger': 'Stagger', 'gash': 'Gash'}
# art px a character takes at 1920 (the widest case: at 2560 type grows 1.33x while the art grows 1.5x)
CHW = {'mv': 5.2, 'pk': 4.7, 'ws': 3.9, 'vw': 4.9, 'pl': 5.6, 'ctry': 11.5}
def pick_of(n):
    for o in n.get('options') or []:
        if o['id'] == n['owned']: return o
    return None
def label_for(n, d, v):
    k = n['kind']
    if v == 'dim': return None
    if k in ('crossroads', 'hybrid'):
        o = pick_of(n)
        if o: return (o['n'], None, 'pk')
        pl = [p for p in d['plan'] if p['id'] == n['id']]
        if pl:
            on = [x for x in n['options'] if x['id'] == pl[0]['pick']][0]
            return (on['n'], 'planned', 'pk')
        if v == 'locked': return None
        if k == 'hybrid': return ('Choice for two weapons', None, 'pk')
        return ('Choice ' + ('2' if n['id'].endswith('x2') else '1'), 'pick 1 of 3', 'pk')
    if k == 'waystone':
        return (n['n'], None, 'ws ghost') if v in ('open', 'plan') else None
    if k == 'vow':
        if n['countries'] and v == 'locked': return None
        return (n['n'], None, 'vw' if v == 'owned' else 'vw ghost')
    if k == 'open':
        if isinstance(n['owned'], int) and n['owned'] > 0: return ('Spare points +%d' % n['owned'], None, 'ws')
        return ('Spare points', None, 'ws ghost') if v in ('open', 'plan') else None
    if k == 'border':
        if v == 'locked': return None
        o = pick_of(n)
        return ('Border town', o['n'] if o else 'borrow a skill', 'vw' if v == 'owned' else 'vw ghost')
    return None
DEFAULT_AT = {'crossroads': (9, -8, 'l'), 'hybrid': (9, -8, 'l'), 'waystone': (8, -7, 'l'), 'vow': (0, -25, 'cb'), 'open': (8, 0, 'l'), 'border': (0, 10, 'ct')}
def node_box(n, p):
    k = n['kind']; x, y = p
    if k in ('rank',): return (x - 4, y - 4, x + 4, y + 4)
    if k == 'open': return (x - 6, y - 6, x + 6, y + 6)
    if k in ('crossroads', 'hybrid', 'waystone'): return (x - 8, y - 14, x + 8, y + 4)
    if k == 'vow': return (x - 9, y - 30, x + 23, y + 2)
    if k == 'border': return (x - 17, y - 25, x + 16, y + 7)
    if k in ('start', 'crossing'): return (x - 12, y - 10, x + 12, y + 10)
    return (x - 4, y - 4, x + 4, y + 4)
def overlap(a, b): return not (a[2] <= b[0] or b[2] <= a[0] or a[3] <= b[1] or b[3] <= a[1])
def labels_for(d, pos, vis, view):
    out = []
    taken = []
    for m, (hx, hy, st) in head_places(d, pos, vis).items():
        taken.append((hx - 10, hy - 21, hx + 10, hy + 4))
    for n in d['nodes']:
        if n['id'] in pos and vis[n['id']] != 'dim': taken.append(node_box(n, pos[n['id']]))
    for m, (hx, hy, st) in head_places(d, pos, vis).items():
        if m in view.get('hide_heads', ()): continue
        c = d['by'][m + '.r1']['country']
        below = HEAD_SIDE.get(c, 1) == 1 and m not in HEAD_AT and c in ('restoration',)
        L = dict(id='head:' + m, x=hx, y=(hy + 6) if below else (hy - 23), an='ct' if below else 'cb', text=MOVES[m], sub=None, cls='mv', country=c, st=st)
        out.append(L); taken.append(label_box(L))
    pri = {'crossroads': 0, 'hybrid': 0, 'vow': 1, 'border': 1, 'open': 2, 'waystone': 3}
    for n in sorted(d['nodes'], key=lambda n: pri.get(n['kind'], 9)):
        i = n['id']
        if i not in pos: continue
        lab = label_for(n, d, vis[i])
        if not lab: continue
        o = view.get('at', {}).get(i, 'x')
        if o is None: continue
        x, y = pos[i]
        if o != 'x': cands = [o]
        elif n['kind'] == 'vow':
            hub = pos[n['after'][0]]; right = x >= hub[0] - 4
            cands = [(26, -14, 'l'), (-11, -14, 'r'), (7, -32, 'cb'), (7, 4, 'ct')] if right else [(-11, -14, 'r'), (26, -14, 'l'), (7, -32, 'cb'), (7, 4, 'ct')]
        elif n['kind'] in ('crossroads', 'hybrid', 'waystone'):
            cands = [(10, -6, 'l'), (-10, -6, 'r'), (0, -16, 'cb'), (0, 6, 'ct'), (10, 6, 'l'), (-10, 6, 'r')]
        elif n['kind'] == 'border':
            cands = [(0, 9, 'ct'), (0, -27, 'cb'), (19, -9, 'l'), (-19, -9, 'r')]
        else:
            cands = [(8, 0, 'l'), (-8, 0, 'r'), (0, -7, 'cb'), (0, 7, 'ct')]
        best = None
        for (dx, dy, an) in cands:
            L = dict(id=i, x=x + dx, y=y + dy, an=an, text=lab[0], sub=lab[1], cls=lab[2])
            b = label_box(L)
            hits = sum(1 for t in taken if overlap(b, t))
            if best is None or hits < best[0]: best = (hits, L, b)
            if hits == 0: break
        if best[0] > 0 and n['kind'] in ('waystone', 'open') and o == 'x': continue   # a minor label that cannot stand clear is left to the card
        out.append(best[1]); taken.append(best[2])
    return out
def label_box(L):
    w = len(L['text']) * CHW.get(L['cls'].split()[0], 4.4); h = 9
    if L.get('sub'): w = max(w, len(L['sub']) * 3.9); h = 17
    x, y, an = L['x'], L['y'], L['an']
    if an == 'l': return (x - 2, y - h / 2 - 1, x + w + 2, y + h / 2 + 1)
    if an == 'r': return (x - w - 2, y - h / 2 - 1, x + 2, y + h / 2 + 1)
    if an == 'cb': return (x - w / 2 - 2, y - h - 1, x + w / 2 + 2, y + 1)
    if an == 'ct': return (x - w / 2 - 2, y - 1, x + w / 2 + 2, y + h + 1)
    return (x - w / 2 - 2, y - h / 2 - 1, x + w / 2 + 2, y + h / 2 + 1)

# each state's view: where the pane is centred, where the country names and places stand, label moves, the card's place
COUNTRY_AT_MAELA = {'restoration': (372, -222), 'shield': (60, -262), 'destruction': (330, 128), 'sword': (-236, -156)}
VIEW = {
    'early': dict(center=(40, -84), countries=dict(restoration=(236, -236), shield=(-60, -250), destruction=(200, 128), sword=(-236, -136)), places=[(0, 16, 'ct', 'The Great Hearth'), (-16, 72, 'l', 'The Havora crossing')],
                  at={'greater_mend.x1': (-6, -26, 'cb'), 'greater_mend.w1': (8, 2, 'l')}),
    'advanced': dict(center=(440, -84), countries=COUNTRY_AT_MAELA, places=[(0, 16, 'ct', 'The Great Hearth'), (-16, 72, 'l', 'The Havora crossing')], at={}),
    'taken': dict(center=(440, -84), countries=COUNTRY_AT_MAELA, places=[(0, 16, 'ct', 'The Great Hearth'), (-16, 72, 'l', 'The Havora crossing')], at={}),
    'brannoc': dict(center=(-190, -170), countries={'shield': (-220, -262), 'sword': (-330, -70), 'restoration': (140, 10)},
                    places=[], at={'power_strike.open': None, 'power_strike.x2': (-10, 0, 'r'), 'border.sword_shield.vow': (7, -32, 'cb')}),
}
def view_clear(view, labels):
    boxes = [label_box(L) for L in labels]
    for c, (x, y) in view['countries'].items():
        w = len(COUNTRY[c]['name']) * CHW['ctry'] + 24; boxes.append((x - w / 2, y - 14, x + w / 2, y + 14))
    for (x, y, an, t) in view['places']:
        w = len(t) * CHW['pl']; boxes.append((x - w / 2, y - 1, x + w / 2, y + 11))
    return boxes

def main():
    import os
    states = ['early', 'advanced', 'taken', 'brannoc']
    for c in COUNTRY: save(mark(c), 'r-roads-mark-' + c + '.png')
    moves = ['mend', 'greater_mend', 'circle_of_renewal', 'spring_tide', 'green_sickness', 'protective_ward', 'challenge', 'frost_slam',
             'shelter', 'power_strike', 'flame_strike', 'parry', 'turning_cut']
    for m in moves: save(plaque(m), 'r-roads-plaque-' + m + '.png')
    keys = [('rank', 'restoration'), ('crossroads', 'restoration'), ('waystone', 'restoration'), ('open', 'restoration'), ('vow', 'restoration'),
            ('border', 'shield'), ('crossing', 'hearth'), ('start', 'hearth'), ('hybrid', 'sword')]
    for k, c in keys:
        for st in STATES:
            if k == 'hybrid': im = sprite(k, st, 'sword', c2='shield')
            else: im = sprite(k, st, c)
            save(im, 'r-roads-key-' + k + '-' + st + '.png')
    for k, c in (('crossroads', 'shield'), ('crossroads', 'sword'), ('waystone', 'shield'), ('vow', 'shield'), ('vow', 'sword'), ('rank', 'shield'), ('rank', 'sword')):
        save(sprite(k, 'owned', c), 'r-roads-key-' + k + '-owned-' + c + '.png')
    save(render(grid(WAYMARK), dict(K=BR[0], B=BR[2], b=BR[3], D=BR[1])), 'r-roads-wm.png')
    fb = Image.new('RGBA', (26, 26), T); q = fb.load()
    for (cx, cy, sx, sy) in ((0, 0, 1, 1), (25, 0, -1, 1), (0, 25, 1, -1), (25, 25, -1, -1)):
        for k in range(6):
            q[cx + sx * k, cy] = EA[0]; q[cx, cy + sy * k] = EA[0]
            if k < 5: q[cx + sx * (k + 1), cy + sy] = BO[1]; q[cx + sx, cy + sy * (k + 1)] = BO[1]
    save(fb, 'r-roads-focus.png')
    fb = Image.new('RGBA', (40, 40), T); q = fb.load()   # the same corner ticks round a 32 px milestone
    for (cx, cy, sx, sy) in ((0, 0, 1, 1), (39, 0, -1, 1), (0, 39, 1, -1), (39, 39, -1, -1)):
        for k in range(8):
            q[cx + sx * k, cy] = EA[0]; q[cx, cy + sy * k] = EA[0]
            if k < 7: q[cx + sx * (k + 1), cy + sy] = BO[1]; q[cx + sx, cy + sy * (k + 1)] = BO[1]
    save(fb, 'r-roads-focus-big.png')
    for h, f in (('aldric', 'berserker'), ('brannoc', 'knight'), ('maela', 'druid'), ('tamsin', 'ranger')):
        # the heroes' own sprites (approved art, not redrawn): a 20 px bust for the window's hero switch
        Image.open(OUT + 'hero-' + f + '.png').convert('RGBA').crop((22, 20, 42, 40)).save(OUT + 'r-roads-face-' + h + '.png')
    for st in states:
        d = json.load(open('/tmp/rroads/state-' + st + '.json'))
        pos = layout(d['nodes'])
        d['by'] = {n['id']: n for n in d['nodes']}
        vis = visual_states(d)[0]
        labels = labels_for(d, pos, vis, VIEW[st])
        im, vis = compose(d, pos, extra_clear=view_clear(VIEW[st], labels))
        save(im, 'r-roads-map-' + st + '.png')
        heads = {}
        for n in d['nodes']:
            if '_head' in n: heads[n['move']] = n['_head']
        # the head places compose() set live on its own node copies
        loc, lc = locator(pos, d['nodes'])
        if st == 'early': save(loc, 'r-roads-locator.png')
        json.dump({'pos': pos, 'vis': vis, 'world': WORLD, 'locator': lc, 'heads': HEADS_LAST, 'labels': labels, 'boxes': view_clear(VIEW[st], labels)}, open('/tmp/rroads/geo-' + st + '.json', 'w'))
        print(st, im.size)

if __name__ == '__main__':
    main()
