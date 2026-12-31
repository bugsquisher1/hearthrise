# tools/world-art/spirit-blade-icons.py — SPIRIT BLADES' ICONS (2026-12-27; by script, no generation): the nine metals', the tower's and the Banded Company's, the two Signatures', and
# the twelve abilities' tiles. The metals are the hunt's own (src/render/spirit-blade-marks.js LOOKS): the same shape, guard and colors, drawn larger. Palette colors only.
#   python3 tools/world-art/spirit-blade-icons.py [out dir]     default assets/icons-bundle/pixel; then node tools/world-art/cut-icons.mjs and tests/pixel-icons.mjs --looked
import sys, math, os
from PIL import Image
HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'icons-bundle', 'pixel')
OUT = sys.argv[1] if len(sys.argv) > 1 else HERE
hx = lambda s: tuple(int(s[i:i + 2], 16) for i in (0, 2, 4)) + (255,)
INK = '0b0a0c'

# half a blade's width along it, from the guard (0) to the point (1)
SHAPE = {
    'stub': lambda k: 2.0 if k < 0.88 else 1.3,
    'straight': lambda k: 2.0 if k < 0.78 else 2.2 * (1 - k) / 0.22,
    'leaf': lambda k: 1.5 + 1.5 * k / 0.62 if k < 0.62 else 3.0 * (1 - k) / 0.38,
    'broad': lambda k: 3.0 if k < 0.8 else 3.2 * (1 - k) / 0.2,
    'wave': lambda k: (2.1 + 0.9 * math.sin(k * 15)) if k < 0.82 else 2.4 * (1 - k) / 0.18,
    'spear': lambda k: 1.5 if k < 0.42 else 3.5 * (1 - k) / 0.58,
    'hook': lambda k: 1.8 + 0.8 * k if k < 0.7 else 2.4 * (1 - k) / 0.3,
    'needle': lambda k: 1.3 if k < 0.6 else 1.4 * (1 - k) / 0.4,
}
# shade, face, light, middle; guard, hilt; shape, length, guard's half width, more
LOOK = {
    'practice': ('553a26', '8a6440', 'a88457', 'a88457', '6e4c30', '3d2a1d', 'stub', 18, 2.2, {}),
    'iron': ('4a4d54', '6e727a', '969aa1', 'aaa49a', '4a4d54', '3d2a1d', 'straight', 20, 2.6, {}),
    'steel': ('5c6c7a', '8a9aa8', 'c4ccd2', 'a8e4ff', '3a4652', '553a26', 'straight', 22, 3.6, {}),
    'cobalt': ('2b4a6a', '4fa8e8', 'a8e4ff', '4fa8e8', '5c6c7a', '1a2c44', 'leaf', 22, 3.2, {}),
    'mithril': ('4f7a80', '86b4b4', 'c8e6e0', 'c8e6e0', 'e8c547', '2e4a52', 'leaf', 23, 3.4, {}),
    'wolfram': ('231d1f', '3a3a3e', '6a6865', 'a8e4ff', '4a4d54', '231d1f', 'broad', 23, 3.8, {}),
    'rune': ('4fa8e8', 'a8e4ff', 'c8e6e0', 'e8c547', 'e8c547', '7a4f26', 'straight', 23, 3.8, {'runes': True}),
    'ember': ('8e1f1f', 'f2a03a', 'ffd36a', 'c23a2a', '3a3a3e', '231d1f', 'wave', 23, 3.4, {}),
    'dawn': ('cfa25c', 'e8c547', 'ffd36a', 'e6dcbc', 'e8c547', '7a4f26', 'spear', 25, 4.4, {}),
    'banded': ('4a4d54', '6e727a', '969aa1', '969aa1', 'cfa25c', '3d2a1d', 'straight', 21, 3.2, {'bands': 'cfa25c'}),
    # the tower's
    'knife_grinders': ('5c6c7a', '969aa1', 'c4ccd2', 'e6dcbc', 'a8743a', '7a4f26', 'hook', 21, 2.0, {}),
    'ford_lantern': ('2b4a6a', '4f7a80', 'c8e6e0', 'ffd36a', '4a4d54', '3a3a3e', 'leaf', 21, 3.0, {}),
    'candle_bearers': ('a88457', 'c9bfa0', 'e6dcbc', 'e6dcbc', 'e8c547', '7a4f26', 'needle', 20, 3.0, {'flame': True}),
    'first_spark': ('c23a2a', 'ffd36a', 'e6dcbc', 'e6dcbc', '231d1f', '17141a', 'leaf', 24, 3.0, {'cracks': True}),
    'ghost': ('4f7a80', '86b4b4', 'c8e6e0', 'c8e6e0', '4f7a80', '2e4a52', 'straight', 24, 3.8, {}),
}
TINT = {'fire': ('c23a2a', 'f2a03a', 'ffd36a', 'e6dcbc'), 'ice': ('4fa8e8', 'a8e4ff', 'c8e6e0', 'e6dcbc')}

def blade(look, x, y, deg, length=None, fat=1.0, tint=None):
    """One blade centered on (x, y), its point `deg` clockwise from straight up: {(px, py): hex}."""
    shade, face, light, mid, guard, hilt, shape, full, wide, more = LOOK[look]
    if tint: shade, face, light, mid = TINT[tint]
    n = length or full; a = math.radians(deg); ux, uy = math.sin(a), -math.cos(a); vx, vy = -uy, ux
    out = {}
    for py in range(-4, 36):
        for px in range(-4, 36):
            dx, dy = px - x, py - y; f = dx * ux + dy * uy + n / 2; w = dx * vx + dy * vy; k = (f - 4.5) / (n - 4.5); c = None
            if 0 <= k <= 1.02:
                h = max(0.55, SHAPE[shape](min(k, 1)) * fat)
                if abs(w) <= h:
                    side = w * (1 if vx * 0.8 + vy * 0.6 > 0 else -1)      # the light is up and to the left
                    c = light if side < -0.55 else shade if side > 0.75 else face
                    if abs(w) <= 0.55 and 0.06 < k < 0.84: c = mid
                    if more.get('runes') and not tint: c = 'e8c547' if abs(w) <= 0.6 and int(k * 13) % 3 != 2 and k < 0.8 else c if abs(w) > 0.6 else '4fa8e8'
                    if more.get('bands') and (0.2 < k < 0.29 or 0.52 < k < 0.61): c = more['bands']
                    if more.get('flame') and k > 0.72: c = 'f2a03a' if k < 0.86 else 'ffd36a'
                    if more.get('cracks') and not tint and int(k * 23 + w * 2) % 6 == 0: c = 'f2a03a'
            if c is None and more.get('flame') and k > 0.7 and k < 1.02 and abs(w) <= 2.4 * math.sin((k - 0.7) / 0.32 * math.pi): c = 'c23a2a'
            if abs(f - 4.2) <= 0.75 and abs(w) <= wide * (fat if fat < 1 else 1): c = guard
            elif -0.4 <= f < 3.5 and abs(w) <= 0.8: c = more['cord'] if more.get('cord') and int(f + 8) % 2 else hilt
            if c: out[(px, py)] = c
    return out

def canvas(): return Image.new('RGBA', (32, 32), (0, 0, 0, 0))
def lay(im, px, ink=INK, lo=0, hi=31, half=False):
    if half: px = {p: c for p, c in px.items() if (p[0] + p[1]) % 2}
    if ink:
        for (x, y) in px:
            for u, v in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                q = (x + u, y + v)
                if q not in px and lo <= q[0] <= hi and lo <= q[1] <= hi: im.putpixel(q, hx(ink))
    for (x, y), c in px.items():
        if lo <= x <= hi and lo <= y <= hi: im.putpixel((x, y), hx(c))

FAN = ((7.5, 17.5, -24), (24.5, 17.5, 24), (16, 15.5, 0))
def three(look, at=FAN):
    im = canvas()
    for x, y, d in at: lay(im, blade(look, x, y, d))
    return im

def frame():
    """The ability family's tile, empty: Parry's frame round the family's slate."""
    im = Image.open(os.path.join(HERE, 'abilities', 'parry.png')).convert('RGBA')
    for y in range(3, 29):
        for x in range(3, 29): im.putpixel((x, y), hx('4a6571' if y < 9 else '405262' if y < 13 else '3e4e5f' if y < 15 else '3d495c' if y < 17 else '394256'))
    return im
T = dict(lo=3, hi=28)
def dots(im, pts, c):
    for x, y in pts:
        x, y = round(x), round(y)
        if 3 <= x <= 28 and 3 <= y <= 28: im.putpixel((x, y), hx(c))
def arc(cx, cy, rx, ry, a0, a1, step=3): return [(cx + rx * math.cos(math.radians(t)), cy + ry * math.sin(math.radians(t))) for t in range(a0, a1 + 1, step)]
LIT = {'2b4a6a': '4fa8e8', '3d6234': '73944c', '5e1a1f': 'c23a2a', '6e4c30': 'a88457'}
def hero(im, x, y, c='2b4a6a'):
    """A hooded figure, its feet at y: the hood round a dark face, the shoulders, the coat open over the legs."""
    rows = ['...++...', '..+###..', '..+oo#..', '..+oo#..', '.++####.', '+++#####', '+#+##.##', '+.+###.#', '..+###..', '.++####.', '..k..k..']
    lay(im, {(x - 4 + i, y - 10 + j): {'o': '17141a', '+': LIT[c], 'k': '6e727a', '#': c}[ch] for j, r in enumerate(rows) for i, ch in enumerate(r) if ch != '.'}, **T)
def b(im, x, y, d, n=14, fat=0.7, tint=None, look='steel', half=False): lay(im, blade(look, x, y, d, n, fat, tint), half=half, ink=None if half else INK, **T)

def tiles():
    out = {}
    im = out['there_and_back'] = frame()
    dots(im, arc(15.5, 14.5, 10, 6.5, 180, 360), 'a8e4ff'); dots(im, arc(15.5, 15.5, 9, 5.5, 180, 360), '4fa8e8'); dots(im, arc(15.5, 17.5, 10, 6.5, 10, 160), '4fa8e8')
    dots(im, [(4, 12), (4, 13), (5, 13), (6, 14), (7, 13), (8, 12)], 'a8e4ff')
    b(im, 17, 16, 90, 21, 1.0)
    im = out['burning_blades'] = frame()
    for x, y, d in ((9, 17, -20), (23, 17, 20), (16, 15.5, 0)): b(im, x, y, d, 21, 0.95, 'fire')
    dots(im, [(5, 8), (12, 5), (20, 5), (27, 9), (26, 5), (6, 5), (19, 26), (12, 26)], 'f2a03a'); dots(im, [(5, 7), (27, 8), (12, 4), (20, 4)], 'ffd36a')
    im = out['frozen_blades'] = frame()
    for x, y, d in ((9, 17, -20), (23, 17, 20), (16, 15.5, 0)): b(im, x, y, d, 21, 0.95, 'ice')
    for x, y in ((6, 6), (26, 6), (16, 27)): dots(im, [(x, y), (x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)], 'c8e6e0')
    im = out['called_home'] = frame()
    hero(im, 16, 20)
    for x, y, d, a in ((7.5, 8, 135, (4, 4)), (24.5, 8, 225, (27, 4)), (16, 25, 0, None)): b(im, x, y, d, 11, 0.6)
    dots(im, [(4, 14), (5, 15), (27, 14), (26, 15), (6, 24), (25, 24), (7, 23), (24, 23), (5, 25), (26, 25)], '7ccf4a')
    im = out['wide_orbit'] = frame()
    dots(im, arc(15.5, 15.5, 11, 10.5, 0, 360), '4fa8e8'); dots(im, arc(15.5, 15.5, 10, 9.5, 0, 360, 5), 'a8e4ff'); hero(im, 16, 20)
    for t in (-100, 20, 140): r = math.radians(t); b(im, 15.5 + 10.5 * math.cos(r), 15.5 + 10 * math.sin(r), t + 180, 12, 0.65)
    im = out['crossed_blades'] = frame()
    b(im, 16, 24, 90, 21, 0.85); b(im, 15.5, 14, 45, 23, 0.95); b(im, 16.5, 14, -45, 23, 0.95)
    dots(im, [(16, 10), (16, 9), (15, 7), (17, 7), (11, 12), (21, 12), (16, 5)], 'ffd36a')
    im = out['stuck_fast'] = frame()
    slime = Image.open(os.path.join(HERE, 'heads', 'slime.png')).convert('RGBA')
    for y in range(3, 29):
        for x in range(3, 29):
            p = slime.getpixel((x, y - 2)) if y > 2 else (0, 0, 0, 0)
            if p[3]: im.putpixel((x, y), p)
    b(im, 19, 10.5, 200, 19, 0.95); dots(im, [(14, 18), (15, 19), (17, 19), (18, 18), (13, 17), (19, 17)], '3d6234')
    im = out['three_ways'] = frame()
    for d in (-52, 0, 52):
        r = math.radians(d); dots(im, [(16 + math.sin(r) * k, 26 - math.cos(r) * k) for k in range(1, 9)], '4fa8e8'); b(im, 16 + math.sin(r) * 13.5, 25 - math.cos(r) * 13.5, d, 15, 0.8)
    im = out['closed_circle'] = frame()
    dots(im, arc(15.5, 23, 11, 3.6, 0, 360), 'a8e4ff'); b(im, 16, 12, 0, 16, 0.75); hero(im, 16, 23)
    b(im, 7, 16, 0, 19, 0.85); b(im, 25, 16, 0, 19, 0.85)
    im = out['every_blade'] = frame()
    for i in range(9): r = math.radians(i * 40); b(im, 15.5 + 8.6 * math.sin(r), 15.5 - 8.6 * math.cos(r), i * 40, 10, 0.62, look='dawn')
    dots(im, [(15, 15), (16, 15), (15, 16), (16, 16)], 'ffd36a'); dots(im, [(14, 15), (17, 16), (15, 14), (16, 17)], 'e8c547')
    im = out['dead_center'] = frame()
    dots(im, arc(15.5, 23.5, 10.5, 4, 0, 360), 'c23a2a'); dots(im, arc(15.5, 23.5, 6, 2.2, 0, 360), 'f2a03a')
    b(im, 9.5, 13, 156, 20, 0.85); b(im, 21.5, 13, 204, 20, 0.85); b(im, 15.5, 12.5, 180, 21, 0.95)
    dots(im, [(15, 24), (16, 24), (14, 25), (17, 25), (15, 25), (16, 25), (12, 26), (19, 26)], 'ffd36a')
    im = out['one_for_each'] = frame()
    for x, y, c in ((8, 26, '3d6234'), (24, 26, '5e1a1f'), (16, 22, '6e4c30')): hero(im, x, y, c)
    b(im, 8, 10, 0, 12, 0.7); b(im, 24, 10, 0, 12, 0.7); b(im, 16, 6.5, 90, 13, 0.7)
    return out

def items():
    out = {k + '_spirit_blades': three(k) for k in ('practice', 'iron', 'steel', 'cobalt', 'mithril', 'wolfram', 'rune', 'ember', 'dawn', 'banded')}
    # the tower's four, each laid its own way
    out['knife_grinders_blades'] = im = three('knife_grinders', ((9, 20, -62), (12, 12, -20), (22, 16, 22)))
    lay(im, {p: 'ffd36a' for p in ((27, 5), (29, 8), (25, 3))} | {p: 'f2a03a' for p in ((28, 4), (30, 6))}, None)      # sparks off the wheel
    out['ford_lantern_blades'] = im = three('ford_lantern', ((6.5, 15, -16), (25.5, 15, 16), (16, 11, 0)))
    lay(im, {(x, y): ('4a4d54' if y in (20, 29) or x in (12, 19) else 'ffd36a' if 14 <= x <= 17 and 22 <= y <= 27 else 'f2a03a') for x in range(12, 20) for y in range(20, 30)})
    out['candle_bearers_blades'] = three('candle_bearers', ((7, 18, -9), (25, 18, 9), (16, 15, 0)))
    out['first_spark_blades'] = im = three('first_spark')
    lay(im, {p: 'f2a03a' for p in ((3, 4), (28, 4), (10, 2), (22, 2))}, None)
    # the Signatures: three of steel and the one that isn't there; two moths in a lantern's light
    out['the_fourth_blade'] = im = canvas()
    for x, y, d in ((6, 18.5, -26), (20, 18.5, 14), (12.5, 17, -6)): lay(im, blade('steel', x, y, d, 21, 0.9))
    lay(im, blade('ghost', 26, 13.5, 24, 22, 0.95), None, half=True)
    edge = blade('ghost', 26, 13.5, 24, 22, 0.95)
    lay(im, {p: 'c8e6e0' for p in edge if any((p[0] + u, p[1] + v) not in edge for u, v in ((1, 0), (-1, 0), (0, 1), (0, -1)))}, None)
    out['lantern_moths'] = im = canvas()
    glass = {(x, y): ('ffd36a' if abs(x - 15.5) < 2 and 13 < y < 20 else 'f2a03a') for x in range(11, 21) for y in range(11, 23)}
    lay(im, glass)
    lay(im, {(x, y): '4a4d54' for x in range(9, 23) for y in (9, 10, 23, 24)}); lay(im, {(x, y): '6e727a' for x in range(9, 23) for y in (9, 23)}, None)
    lay(im, {(x, y): '4a4d54' for x in (11, 20) for y in range(11, 23)}, None)
    lay(im, {(round(15.5 + 4 * math.cos(math.radians(t))), round(7 + 4 * math.sin(math.radians(t)))): '969aa1' for t in range(180, 361, 6)})
    moth = ['##...##', '###.###', '#o#m#o#', '.##m##.', '.##m##.', '..#m#..']
    for mx, my in ((1, 3), (23, 13), (4, 24)):
        lay(im, {(mx + i, my + j): {'#': 'c8e6e0', 'o': '4fa8e8', 'm': '4f7a80'}[ch] for j, r in enumerate(moth) for i, ch in enumerate(r) if ch != '.'})
    return out

if __name__ == '__main__':
    for d, pics in (('items', items()), ('abilities', tiles())):
        os.makedirs(os.path.join(OUT, d), exist_ok=True)
        for k, im in pics.items(): im.save(os.path.join(OUT, d, k + '.png'), optimize=True)
        print(d, len(pics))
