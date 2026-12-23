#!/usr/bin/env python3
"""Draws the Burning Tower's flue and the two Catacomb wings into art/shaft-*.png, and the Keepers into art/keepers.png and art/shaft.json.
The walls, ledges and light are drawn here. Every object, creature and key is the game's own sprite (assets/world, assets/icons-bundle). 0 PixelLab.
1 floor = 6 px, 1 band = 60 px. The Keeper of each landing is the one the game's rules pick (src/core/hunt/tower.js towerRoom, v0.3.39)."""
import glob, json, os, random
import numpy as np
from PIL import Image
H = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(H, '../../../../'); A = ROOT + 'assets/world/'; IT = ROOT + 'assets/icons-bundle/pixel/items/'
W, P, BAND, FOOT, TOP, LEDGE = 177, 6, 60, 62, 12, 11
BAY = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16.
idx = {}
for f in glob.glob(A + 'atlas-*.json'):
    if 'mask' in f: continue
    for k, s in json.load(open(f))['sprites'].items(): idx.setdefault(k, (f, s))
_im = {}
def frames(k, anim='idle', d='s'):
    f, s = idx[k]; w, h = s['frame']; c = s['anims'].get(anim) or list(s['anims'].values())[0]; out = []
    for fr in c['dirs'].get(d) or list(c['dirs'].values())[0]:
        p = f[:-5] + ('.png' if len(fr) < 3 or not fr[2] else f'.{fr[2] + 1}.png')
        if p not in _im: _im[p] = Image.open(p).convert('RGBA')
        out.append(_im[p].crop((fr[0], fr[1], fr[0] + w, fr[1] + h)))
    return out
def trim(i): return i.crop(i.getbbox())
def spr(k, shade=1., tint=None):
    i = trim(frames(k)[0]); return shaded(i, shade, tint)
def shaded(i, shade=1., tint=None):
    a = np.asarray(i).astype(float).copy(); a[..., :3] *= shade
    if tint: a[..., :3] = a[..., :3] * (1 - tint[3]) + np.array(tint[:3]) * a[..., :3].mean(-1, keepdims=True) / 110 * tint[3]
    return Image.fromarray(a.clip(0, 255).astype('uint8'))
C = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))
# back wall ramp dark to light, mortar, ledge ramp (shadow, base, light), side wall ramp, light colour
TIER = dict(
  soot=dict(w=['#1d1512', '#261a15', '#2f2019', '#3a271d'], m='#0d0908', l=['#17181b', '#34383f', '#5a616b'], bw=(7, 13), bh=6, cracks=1),
  bronze=dict(w=['#2d251c', '#382e22', '#443828', '#514330'], m='#17120d', l=['#33200f', '#7a4b22', '#c98a48'], bw=(10, 17), bh=8, beams=1),
  silver=dict(w=['#23282f', '#2c323a', '#363e47', '#424b55'], m='#11151a', l=['#262d36', '#6f7d8c', '#cfdbe4'], bw=(12, 19), bh=10, niches=1),
  gold=dict(w=['#221c26', '#2b2330', '#362b3a', '#423546'], m='#110d14', l=['#4b3208', '#b98a26', '#ffe08a'], bw=(14, 22), bh=12, windows=1),
  platinum=dict(w=['#283339', '#334149', '#40515a', '#50646d'], m='#121a1e', l=['#284147', '#8fbdc0', '#eafffb'], bw=(12, 20), bh=10, broken=1),
  flooded=dict(w=['#17231f', '#1e2d27', '#263830', '#30463b'], m='#0a120f', l=['#141d1b', '#40514b', '#7d9385'], bw=(11, 18), bh=8, moss=1),
  bone=dict(w=['#241f1b', '#2d2721', '#383028', '#443a30'], m='#120f0c', l=['#2a221a', '#75654e', '#c2b08c'], bw=(11, 18), bh=8))
class Shaft:
    def __init__(s, h, seed): s.h = h; s.a = np.zeros((h, W, 3), float); s.lit = np.zeros((h, W, 3), float); s.r = random.Random(seed)
    def rect(s, x, y, w, h, c):
        x0, y0 = max(0, x), max(0, y); s.a[y0:max(0, y + h), x0:max(0, x + w)] = C(c) if isinstance(c, str) else c
    def paste(s, i, x, y):
        b = Image.fromarray(s.a.clip(0, 255).astype('uint8')); b.paste(i, (int(x), int(y)), i); s.a = np.asarray(b).astype(float).copy()
    def stand(s, k, cx, foot, **o): i = spr(k, **o) if isinstance(k, str) else k; s.paste(i, cx - i.width // 2, foot - i.height)
    def hang(s, k, cx, top, **o): i = spr(k, **o) if isinstance(k, str) else k; s.paste(i, cx - i.width // 2, top)
    def light(s, x, y, r, c, k=.7):
        yy, xx = np.mgrid[0:s.h, 0:W]; d = np.sqrt((xx - x) ** 2 + (yy - y) ** 2) / r; v = np.clip(1 - d, 0, 1) ** 1.3 * k
        s.lit = np.maximum(s.lit, v[..., None] * np.array(C(c)) / 255.)
    def wall(s, y0, y1, t, x0=8, x1=169, dark=1.):
        T, R = TIER[t], s.r; s.rect(x0, y0, x1 - x0, y1 - y0, T['m']); y, row = y0, 0
        while y < y1:
            x = x0 - R.randrange(0, T['bw'][0])
            while x < x1:
                w = R.randint(*T['bw']); c = np.array(C(T['w'][min(3, int(R.random() ** 1.5 * 4))])) * dark; a, b, h = max(x, x0), min(x + w - 1, x1), min(y + T['bh'] - 1, y1) - y
                if b > a and h > 0:
                    s.a[y:y + h, a:b] = c; s.a[y:y + 1, a:b] = c * 1.28
                    if h > 2: s.a[y + h - 1:y + h, a:b] = c * .72
                    for _ in range(w * h // 11): X, Y = R.randrange(a, b), R.randrange(y, y + h); s.a[Y, X] = c * R.choice((.76, .86, 1.16))
                    if R.random() < .05 and b - a > 5: s.a[y:y + h, a:b] = np.array(C(T['m'])) * 1.15
                x += w
            y += T['bh']; row += 1
    def recess(s, y0, y1, t):
        """The flue itself: a deep channel behind the landings, arched under the ledge above."""
        T = TIER[t]; s.wall(y0, y1, t, 63, 114, .5)
        for i in range(9): s.a[y0:y0 + 9 - i, 63 + (i * i) // 5:64 + (i * i) // 5 + 1] = np.array(C(T['m'])); s.a[y0:y0 + 9 - i, 112 - (i * i) // 5:113 - (i * i) // 5] = np.array(C(T['m']))
        for x in (60, 114):
            y = y0
            while y < y1:
                h = min(9, y1 - y); c = np.array(C(T['w'][3])) * s.r.uniform(1.05, 1.3); s.a[y:y + h - 1, x:x + 4] = c; s.a[y:y + 1, x:x + 4] = c * 1.25; s.a[y:y + h - 1, x + 3:x + 4] = c * .7; s.a[y + h - 1:y + h, x:x + 4] = C(T['m']); y += 9
        s.a[y0:y1, 64:68] *= .55; s.a[y0:y1, 68:71] *= .78
    def sides(s, y0, y1, t):
        T = TIER[t]
        for x, w in ((0, 9), (168, 9)):
            y = y0; k = 0
            while y < y1:
                h = min(12, y1 - y); q = w if k % 2 else w - 3; X = x if x == 0 else W - q; c = np.array(C(T['w'][3])) * s.r.uniform(.95, 1.2); s.rect(x, y, w, h, T['m']); s.a[y:y + h - 1, X:X + q] = c; s.a[y:y + 1, X:X + q] = c * 1.3; s.a[y + h - 2:y + h - 1, X:X + q] = c * .7; y += 12; k += 1
        s.a[y0:y1, 9:12] *= .6; s.a[y0:y1, 165:168] *= .6
    def ledge(s, y, t, big=False):
        d, b, l = [np.array(C(c), float) for c in TIER[t]['l']]; x0, x1 = (3, W - 3) if big else (6, W - 6); s.a[y - 1:y + LEDGE + 1, x0 - 1:x1 + 1] = 8
        s.a[y:y + LEDGE, x0:x1] = b * .5; s.a[y:y + 2, x0:x1] = l if big else b * 1.15; s.a[y + 2:y + 3, x0:x1] = b * (.9 if big else .7); s.a[y + LEDGE - 2:y + LEDGE, x0:x1] = d
        for x in range(x0 + 3, x1 - 2, 19): s.a[y + 5:y + 7, x:x + 2] = (l if big else b) * .8; s.a[y + 7:y + 8, x:x + 2] = d * .6
        for x in range(x0, x1): 
            if s.r.random() < .2: s.a[y + 3 + s.r.randrange(LEDGE - 6), x] *= s.r.choice((.75, 1.2))
        n = s.a[y + LEDGE + 1:y + LEDGE + 8, 9:168]; n *= np.linspace(.42, .92, len(n))[:, None, None]
        if big:   # the metal's own edge: studs, and brackets into the wall
            for x in range(x0 + 6, x1 - 6, 12): s.a[y + LEDGE - 2:y + LEDGE, x:x + 6] = b
            for x in (12, 158): 
                for i in range(7): s.a[y + LEDGE + i:y + LEDGE + i + 1, x + (i if x < 80 else 0):x + 7 - (0 if x < 80 else i)] = b * .8
    def done(s, out):
        yy, xx = np.mgrid[0:s.h, 0:W]; b = BAY[yy % 4, xx % 4][..., None]; q = np.floor(s.lit * 7 + b * .9) / 7
        L = s.a.mean(-1, keepdims=True); a = s.a * (.74 + q * 1.15 * np.clip(1.25 - L / 170, .12, 1)) + q * np.array([26, 17, 12]); a[:, :8] *= .9
        i = Image.fromarray(a.clip(0, 255).astype('uint8')); i.quantize(192, dither=0).save(os.path.join(H, 'art', out)); return i
def key(m, fam='tower_key_'): return Image.open(IT + fam + m + '.png').convert('RGBA')
def item(n): return Image.open(IT + n + '.png').convert('RGBA')
def glow(i, c):   # a one pixel halo so a hung key reads against stone
    a = np.asarray(i)[..., 3] > 40; o = Image.new('RGBA', (i.width + 4, i.height + 4)); p = np.asarray(o).copy(); h, w = a.shape
    for dx, dy, al in ((2, 0, 150), (2, 4, 150), (0, 2, 150), (4, 2, 150), (1, 1, 90), (3, 1, 90), (1, 3, 90), (3, 3, 90)): r = p[dy:dy + h, dx:dx + w]; r[a] = np.maximum(r[a], (*C(c), al))
    o = Image.fromarray(p); o.paste(i, (2, 2), i); return o
MET = dict(bronze='#e08a3e', silver='#dbe8f2', gold='#ffd35e', platinum='#a8fff0')
FIRE, COLD = '#ffa04a', '#bfeaff'
def banner(s, m, cx, top):
    i = spr('kh_banner_hung'); a = np.asarray(i).astype(float).copy(); red = (a[..., 0] > a[..., 1] * 1.6) & (a[..., 3] > 0); L = a[..., 0:1] / 170.; a[..., :3] = np.where(red[..., None], np.array(C(TIER[m]['l'][1])) * L, a[..., :3]); s.hang(Image.fromarray(a.clip(0, 255).astype('uint8')), cx, top)
def chain(s, x, y0, y1):
    for y in range(y0, y1): s.a[y, x:x + 2] = (C('#8b919a') if y % 4 < 2 else C('#3a3f47'))
def window(s, x, y):   # a tall gothic window on a night that should not be there
    r = s.r
    for Y in range(34):
        q = 9 if Y > 9 else int((Y + 1) ** .5 * 2.9); s.a[y + Y, x - q - 2:x + q + 2] = C('#5a4520'); s.a[y + Y, x - q - 1:x + q + 1] = C('#c79a3c') if Y < 1 else C('#8a6a2a'); c = np.array((16, 20, 46)) + np.array((26, 22, 40)) * Y / 34; s.a[y + Y, x - q:x + q] = c
        for X in range(x - q, x + q):
            if r.random() < .035: s.a[y + Y, X] = r.choice(((255, 246, 214), (170, 186, 232)))
    s.a[y + 2:y + 34, x - 1:x + 1] = C('#8a6a2a'); s.a[y + 15:y + 17, x - 9:x + 9] = C('#8a6a2a'); s.a[y + 34:y + 36, x - 12:x + 12] = C('#c79a3c'); s.a[y + 36:y + 37, x - 11:x + 11] = C('#5a4520')
def niche(s, x, y, what):
    s.rect(x - 15, y, 30, 20, '#0e1115'); s.rect(x - 16, y - 2, 32, 2, '#5b6671'); s.rect(x - 17, y + 20, 34, 3, '#6f7d8c'); s.rect(x - 17, y + 22, 34, 1, '#262d36'); i = spr(what, .85); i = i if i.width < 30 else i.crop((i.width // 2 - 14, 0, i.width // 2 + 14, i.height)); s.stand(i, x, y + 20)
def hole(s, cx, cy, rx, ry):   # the wall broken open on the sky
    for y in range(max(0, cy - ry), min(s.h, cy + ry)):
        for x in range(max(9, cx - rx), min(168, cx + rx)):
            d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + (BAY[y // 3 % 4, x // 4 % 4] - .5) * .5
            if d < .8:
                v = (y - cy + ry) / (2 * ry); s.a[y, x] = np.array((14, 26, 48)) * (1 - v) + np.array((44, 92, 108)) * v
                if s.r.random() < .03: s.a[y, x] = s.r.choice(((234, 255, 251), (160, 214, 226)))
            elif d < .95: s.a[y, x] = np.array(C('#8fb0b6')) * s.r.uniform(.6, 1)
# ── the Tower: hi 150 at the top, the hearth at the foot ──
HI = 150; h = TOP + HI * P + LEDGE + FOOT; Y = lambda f: TOP + (HI - f) * P
s = Shaft(h, 7); tier = lambda f: 'soot' if f < 40 else 'bronze' if f < 80 else 'silver' if f < 120 else 'gold' if f < 140 else 'platinum'
s.wall(0, Y(HI), 'platinum'); s.sides(0, Y(HI), 'platinum'); s.recess(0, Y(HI), 'platinum')
for f in range(0, HI, 10):
    t = tier(f); a, b = Y(f + 10), Y(f); s.wall(a, b, t); s.recess(a + LEDGE, b, t); s.sides(a, b, t)
b0 = Y(0) + LEDGE; s.wall(b0, h, 'soot'); s.recess(b0, h, 'soot'); s.sides(b0, h, 'soot')
s.light(88, h, 210, FIRE, .95)
DECO = {0: ('tower_coal_buckets', 'ma_ash_barrow'), 10: ('tower_soot_sacks', 'tower_sweep_ladder'), 20: ('tower_water_barrel', 'tower_sweep_bag'), 30: ('tower_sweep_brush', 'tower_ash_heap'),
        50: ('tower_bellows', 'barrel_stack'), 60: ('tower_brick_hod', 'swords_wall'), 70: ('shield_wall', 'tower_coal_scuttle'),
        90: ('uc_incense_bowl', 'uc_candle_stubs'), 100: ('hf_ferry_bell', 'uc_bone_basket'), 110: ('statue', 'uc_candle_stubs'), 130: ('statue', None)}
for f in range(0, HI + 1, 10):   # a landing's own things stand on it
    y, t = Y(f), tier(f); m = {40: 'bronze', 80: 'silver', 120: 'gold', 140: 'platinum'}.get(f)
    if TIER[t].get('beams'):
        for x in (13, 52, 122, 160): s.a[max(0, y - 49):y, x:x + 4] = C('#4a3018'); s.a[max(0, y - 49):y, x:x + 1] = C('#7a5733'); s.a[max(0, y - 49):y, x + 3:x + 4] = C('#22150b')
    if t == 'silver' and f in (90, 110): niche(s, 36, y - 44, 'uc_skull_shelf') if f == 90 else None; niche(s, 142, y - 44, 'uc_skull_shelf')
    if t == 'silver' and f == 100: niche(s, 36, y - 0 - 72 + 28, 'skull'); niche(s, 142, y - 44, 'uc_grave_goods')
    if t == 'gold' and not m: window(s, 142, y - 43); s.light(142, y - 26, 26, '#8aa0ff', .4)
    if t == 'platinum' and not m: hole(s, 34, y - 34, 26, 15); hole(s, 148, y - 26, 22, 20)
    if t == 'soot':   # fire behind the bricks
        for _ in range(9):
            x, yy = s.r.choice((s.r.randrange(14, 56), s.r.randrange(118, 162))), y - s.r.randrange(6, 47)
            for k in range(s.r.randrange(5, 12)):
                if 0 < yy < h: s.a[yy, x:x + 1] = C(s.r.choice(('#ff8a2e', '#e0551a', '#ffc05a'))); s.lit[yy - 1:yy + 2, x - 1:x + 2] = np.maximum(s.lit[yy - 1:yy + 2, x - 1:x + 2], (.55, .26, .1))
                x += s.r.choice((-1, 0, 1, 1)); yy += s.r.choice((0, 1, 1))
    if m:   # a first key: banners in its metal, the key itself on chains, two fires
        lt = MET[m]
        if m == 'gold': window(s, 142, y - 43)
        if m == 'platinum': hole(s, 146, y - 28, 24, 20)
        banner(s, m, 20, y - 48); banner(s, m, 52, y - 48); chain(s, 30, y - 49, y - 38); chain(s, 41, y - 49, y - 38); k = glow(key(m), lt); s.hang(k, 36, y - 42); s.light(36, y - 26, 38, lt, .85)
        br = shaded(spr('kh_brazier'), 1, None if m in ('bronze', 'gold') else (*C(lt), .85)); s.stand(br, 128, y); s.stand(br, 158, y) if m != 'platinum' else None; s.light(128, y - 26, 40, FIRE if m in ('bronze', 'gold') else lt, .9)
        if m != 'platinum': s.light(158, y - 26, 34, FIRE if m == 'bronze' or m == 'gold' else lt, .8)
        w = {'bronze': 'palisade_sword', 'silver': 'tollkeepers_sword', 'gold': 'bierguard_sword'}.get(m); s.hang(item(w), 143, y - 44) if w and m != 'gold' else None
    elif f in DECO:
        l, r = DECO[f]; s.stand(l, 36, y); s.stand(r, 142, y) if r else None
        if t == 'bronze': s.hang('sw_lantern_hook' if f % 20 else 'tower_hooks_rack', 142 if f != 60 else 33, y - 48); s.light(142 if f != 60 else 33, y - 28, 34, FIRE, .75)
        if t in ('silver', 'gold') and r in ('uc_candle_stubs', 'uc_wood_book', 'kh_candle_stand'): s.light(142, y - 18, 34, '#ffd08a', .7)
    elif f == 150: s.stand('statue', 40, y, tint=(*C('#cfeef0'), .5)); s.stand('corner_rubble', 140, y, tint=(*C('#cfeef0'), .5))
    if t == 'platinum': s.light(88, y - 30, 90, COLD, .5)
    if t == 'gold': s.light(88, y - 30, 80, '#ffcf6a', .42)
    s.light(88, y - 14, 42, COLD if t == 'platinum' else '#ffcf6a' if t == 'gold' else FIRE, .5)
for f in range(0, HI + 1, 10): s.ledge(Y(f), tier(f), f in (40, 80, 120, 140))
s.done('shaft-tower.png')
# ── the wings: the entrance at the top, 60 rooms down ──
def wing(name, seed):
    N = 60; TOPW = 52; h = TOPW + N * P + LEDGE + 14; y_ = lambda r: TOPW + r * P; s = Shaft(h, seed); s.wall(0, h, name)
    if name == 'bone':
        o = [spr('uc_ossuary_wall' + x) for x in ('', '_b', '_c')]
        for r in range(0, N, 10):   # each band down is walled in more bone than the last
            y0, y1 = y_(r) + LEDGE, y_(r + 10); n = 1 + r // 20
            for side in (12, 118):
                for c in range(3):
                    for q in range(3): 
                        if q < n or (q == n and s.r.random() < .5): i = shaded(s.r.choice(o), .5 + .08 * n); s.paste(i.crop((0, 0, min(i.width, 48 - c * 0), i.height)).crop((0, 0, 16, 16)), side + c * 16, y1 - 16 * (q + 1))
            s.a[y0:y1, 8:62] *= .92
    for r in range(-10, N, 10): s.recess(max(0, y_(r) + LEDGE), y_(r + 10), name)
    s.recess(y_(N) + LEDGE, h, name); s.sides(0, h, name)
    if name == 'flooded':
        D = {0: ('uc_carters_barrow', 'mh_lantern_post'), 10: ('sack_pile', 'pipe_outflow'), 20: ('sw_rotten_barrel', 'hanging_chains'), 30: ('drowned_lantern', 'uc_broken_coffin'), 40: (None, 'sl_waterlogged_chest'), 50: ('hf_barrel_raft', 'drowned_lantern'), 60: ('sl_drowned_banner', 'sw_rotten_barrel')}
        for x in range(9, 168):   # moss runs from every ledge, longer further down
            for r in range(0, N + 1, 10):
                L = int(s.r.random() ** 2 * (5 + r * .28)); y0 = y_(r) + LEDGE
                if s.r.random() < .5: 
                    for k in range(L): 
                        if y0 + k < h: s.a[y0 + k, x] = np.array(C(s.r.choice(('#2f5236', '#24432d', '#41683f')))) * (1 - k / (L + 6))
    else:
        D = {0: ('uc_keepers_stool', 'uc_candle_stubs'), 10: ('uc_bone_basket', 'skull'), 20: ('uc_skull_shelf', 'uc_candle_stubs'), 30: ('uc_pauper_shroud', 'cw_candle_skull'), 40: (None, 'kh_candle_stand'), 50: ('uc_broken_coffin', 'sw_candle_shrine'), 60: ('statue', 'uc_wood_book')}
    for r, (l, rr) in D.items():
        y = y_(r); 
        if r == 40:
            lt = MET['bronze']; banner(s, 'bronze', 20, y - 48); banner(s, 'bronze', 52, y - 48); chain(s, 30, y - 49, y - 38); chain(s, 41, y - 49, y - 38); s.hang(glow(key('bronze', 'waterlogged_key_' if name == 'flooded' else 'bone_key_'), lt), 36, y - 42); s.light(36, y - 26, 38, lt, .85)
        elif l: s.stand(l, 36, y)
        if rr == 'pipe_outflow': s.hang(rr, 142, y - 46); s.a[y - 14:y, 137:147] = np.array(C('#4f7f52')) * .9
        elif rr == 'hanging_chains': s.hang(rr, 142, y - 49)
        else: s.stand(rr, 142, y)
        if name == 'bone' and rr not in ('skull',): s.light(142, y - 16, 44, '#ffc983', .9)
        if name == 'bone' and l == 'uc_skull_shelf': s.light(36, y - 10, 24, '#ffc983', .4)
        if name == 'flooded': s.light(142 if r != 20 else 36, y - 18, 36, '#ffb865' if r == 0 else '#7fd6b4', .8 if r in (0, 30, 50) else .45)
        s.light(88, y - 18, 40, '#ffc983' if name == 'bone' else '#8fd8b8', .5)
    if name == 'flooded':   # the water: none at the entrance, a film by Room 20, over the Keeper's knees by Room 50
        for r in range(10, N + 1, 10):
            y = y_(r); d = [0, 2, 4, 8, 12, 17, 22][r // 10]; band = s.a[y - d:y, 9:168]; m = band.mean(-1, keepdims=True); band[:] = band * .42 + np.array((24, 74, 70)) * .62 + m * .06; s.a[y - d:y - d + 1, 9:168] = C('#8fd0bf')
            for x in range(9, 166, 3):
                if s.r.random() < .5: s.a[y - d + 1 + s.r.randrange(max(1, d - 1)), x:x + 3] = C('#3f8f82')
    for r in range(0, N + 1, 10): s.ledge(y_(r), name if r != 40 else 'bronze', r == 40)
    s.done(f'shaft-{name}.png'); return dict(top=TOPW, n=N, h=h)
meta = dict(P=P, ledge=LEDGE, tower=dict(top=TOP, hi=HI, h=h), flooded=wing('flooded', 3), bone=wing('bone', 5), water=[0, 2, 4, 8, 12, 17, 22])
# ── the Keepers: charred, with the fire still in them, as the Tower draws them (src/hunt-view/tower-look.js). Two frames a Keeper ──
KEEP = ['granary_rat', 'brook_bear', 'sergeant_brill', 'goblin_scavenger', 'banded_pikeman', 'barrow_pikeman', 'stoker', 'charred_pikeman', 'ash_carrier', 'gatekeeper', 'chalk_golem', 'old_sallow', 'bog_soldier', 'dead_collier', 'gaffer_nibb']
def burn(i, n):
    a = np.asarray(i).astype(float).copy(); on = a[..., 3] > 60; L = a[..., :3].mean(-1); v = np.zeros_like(L); v[on] = (L[on].argsort().argsort() / max(1, on.sum() - 1)); r = np.array([C(c) for c in ('#120c0a', '#1f1512', '#2e201a', '#40291c', '#6b341a', '#b1501c', '#f08a34', '#ffd27a')], float)
    y, x = np.mgrid[0:64, 0:64]; w = v + .06 * np.sin(y * .7 + x * .4 + n * 3); k = np.digitize(w, [.2, .42, .6, .74, .84, .92, .975]); a[..., :3] = r[k]; a[..., 3] = np.where(on, 255, 0); o = np.zeros_like(on); o[1:] |= on[:-1]; o[:-1] |= on[1:]; o[:, 1:] |= on[:, :-1]; o[:, :-1] |= on[:, 1:]; o &= ~on; a[o] = (*C('#ff7a26'), 255) if False else (*C('#d2521a'), 170); return Image.fromarray(a.astype('uint8'))
def cell(i): b = i.getbbox(); o = Image.new('RGBA', (64, 64)); c = i.crop(b); o.paste(c, (32 - c.width // 2, 63 - c.height)); return o
sheet = Image.new('RGBA', (256, 64 * (len(KEEP) + 5)))
for r, k in enumerate(KEEP):
    fr = frames(k)
    for n in range(4): sheet.paste(burn(cell(fr[n % len(fr)]), n), (n * 64, r * 64))
for r, k in enumerate(['keeper_dunn', 'vault_leech', 'night_carter', 'shrouded_pauper', 'bone_wall']):
    fr = frames(k)
    for n in range(4): sheet.paste(cell(fr[n % len(fr)]), (n * 64, (len(KEEP) + r) * 64))
sheet.save(os.path.join(H, 'art/keepers.png')); meta['keep'] = KEEP + ['keeper_dunn', 'vault_leech', 'night_carter', 'shrouded_pauper', 'bone_wall']
json.dump(meta, open(os.path.join(H, 'art/shaft.json'), 'w')); print(meta['tower'], os.path.getsize(os.path.join(H, 'art/shaft-tower.png')))
