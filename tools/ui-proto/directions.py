#!/usr/bin/env python3
"""Three art directions for the UI prototype (owner brief 2026-12-21): A Forged Steel, B Hearth and Ember, C Hearthstone and Ledger.
   Draws every nine-slice piece 1:1 in art px (the CSS shows 1 art px as --ap) and writes docs/design/ui-overhaul/img/dir{a,b,c}-*.png
   plus dir-{a,b,c}.css. Concept quality: colours are exploration values, not yet snapped to hr-world-56-v2.
   python3 tools/ui-proto/directions.py"""
import os
from PIL import Image
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'docs', 'design', 'ui-overhaul')
OUT = os.path.join(ROOT, 'img')
T = (0, 0, 0, 0)
def c(h): h = h.lstrip('#'); return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), 255)
def hsh(x, y, s=0): n = (x * 374761393 + y * 668265263 + s * 2147483647) & 0xffffffff; n = ((n ^ (n >> 13)) * 1274126177) & 0xffffffff; return ((n ^ (n >> 16)) & 0xffff) / 65535.0
def new(n, m=None, fill=T): return Image.new('RGBA', (n, m or n), fill)
def save(im, name): im.save(os.path.join(OUT, name + '.png'))
def ring(n, layers, fill=None, m=None, tex=None):
    """layers: per depth, a colour, a (top-left, bottom-right) pair, or a function (x, y, side, n, m) -> colour. Top and left read as lit."""
    m = m or n; im = new(n, m); p = im.load()
    for y in range(m):
        for x in range(n):
            d = min(x, y, n - 1 - x, m - 1 - y)
            if d >= len(layers):
                if fill is not None: p[x, y] = tex(x, y) if tex else fill
                continue
            side = 'tl' if min(x, y) == d else 'br'
            L = layers[d]
            if callable(L): v = L(x, y, side, n, m)
            elif isinstance(L, tuple) and len(L) == 2 and isinstance(L[0], tuple): v = L[0] if side == 'tl' else L[1]
            else: v = L
            if v is not None: p[x, y] = v
    return im
def speck(base, lo, hi, s, pl=.10, ph=.07):
    def f(x, y, side=None, n=0, m=0):
        r = hsh(x, y, s); return lo if r < pl else hi if r > 1 - ph else base
    return f
def rect(p, x0, y0, w, h, col):
    for y in range(y0, y0 + h):
        for x in range(x0, x0 + w): p[x, y] = col
def corners(im, fn, size):
    """draw fn(p, ox, oy, fx, fy) at the four corners; fx, fy say whether the piece is mirrored"""
    n, m = im.size; p = im.load()
    for fx in (0, 1):
        for fy in (0, 1): fn(p, lambda x, fx=fx: n - 1 - x if fx else x, lambda y, fy=fy: m - 1 - y if fy else y, fx, fy)

# ---------------------------------------------------------------- shared parchment (all three): a clean sheet, no dither, darker edge
P0, P1, P2, P3, P4, PK = c('#8f7f5e'), c('#b5a682'), c('#c9bb98'), c('#d6c9a6'), c('#e2d9c5'), c('#5e4f34')
def blot(x, y):
    import math
    v = math.sin(x * .071 + 1.3) * math.cos(y * .053 + .4) + .6 * math.sin((x + y) * .037 + 2.1) + .35 * math.cos((x - 2 * y) * .029)
    return P3 if v > .95 else P1 if v < -1.05 else P2
def parchment(tag):
    t = new(128); p = t.load()
    for y in range(128):
        for x in range(128): p[x, y] = blot(x, y)
    for i in range(22):   # a crease and a few fibres, one art px, no pattern
        x = int(hsh(i, 3, 7) * 128); y = int(hsh(i, 5, 9) * 128); L = 3 + int(hsh(i, 1, 2) * 6)
        for k in range(L): p[(x + k) % 128, (y + (k // 3 if i % 2 else 0)) % 128] = P1
    save(t, tag + '-parch-tile')
    edge = lambda x, y, side, n, m: PK if hsh(x, y, 4) > .12 else P0
    f = ring(40, [edge, (P1, P0), speck(P1, P0, P2, 6, .2, .3), speck(P2, P1, P3, 8, .2, .1), P2, P2, P2, P2, P2, P2], fill=P2)
    save(f, tag + '-parch')

# ---------------------------------------------------------------- direction A: forged steel
def dir_a():
    K, s0, s1, s2, s3, s4, s5, s6 = [c(h) for h in ('#0b0c0c', '#171918', '#232625', '#303432', '#414643', '#515653', '#7b817d', '#a3a8a3')]
    z0, z1, z2, z3, z4 = [c(h) for h in ('#3f2e1a', '#5d4426', '#927044', '#c6a064', '#e0c690')]
    ham = speck(s3, s2, s4, 11, .13, .09)
    fr = ring(48, [K, (s5, s2), s3, ham, s3, (s2, s4), K, s1])
    def plate(p, X, Y, fx, fy):   # a square rivet plate over each corner
        for y in range(11):
            for x in range(11):
                e = x in (0, 10) or y in (0, 10)
                lit = (x == 1 or y == 1); sh = (x == 9 or y == 9)
                if fx: lit, sh = (x == 9 or y == 1) if not fy else (x == 9 or y == 9), (x == 1 or y == 9) if not fy else (x == 1 or y == 1)
                elif fy: lit, sh = (x == 1 or y == 9), (x == 9 or y == 1)
                p[X(x), Y(y)] = K if e else s6 if lit and not fx and not fy else s5 if lit else s2 if sh else s4
        for (a, b) in ((4, 4), (5, 4), (4, 5)): p[X(a), Y(b)] = s6
        p[X(5), Y(5)] = s5
        for (a, b) in ((6, 4), (6, 5), (6, 6), (4, 6), (5, 6)): p[X(a), Y(b)] = K
    corners(fr, plate, 11); save(fr, 'dira-frame')
    pl = ring(30, [K, (s5, s2), s3, (s2, s4), K])
    corners(pl, lambda p, X, Y, fx, fy: p.__setitem__((X(2), Y(2)), s6), 3); save(pl, 'dira-plate')
    t = new(64); p = t.load()
    for y in range(64):
        for x in range(64): r = hsh(x // 2, y // 2, 21); p[x, y] = c('#1b1d1c') if r > .93 else c('#141615') if r < .05 else s0
    save(t, 'dira-body')
    save(ring(24, [(K, s3), (K, s2), c('#0e0f0f')], fill=c('#111312')), 'dira-well')
    save(ring(24, [(K, s3), (K, s2), (c('#0d0e0e'), s1), c('#0e0f0f'), c('#101211'), c('#101211')], fill=c('#111312')), 'dira-listwell')
    def sock(name, a=None, b=None):
        L = [(K, s4), (c('#0b0c0c'), s3), c('#0e0f0f'), c('#121413')]
        if a: L = [a, b or K, c('#0e0f0f'), c('#121413')]
        save(ring(24, L, fill=c('#121413')), 'dira-socket' + name)
    sock(''); sock('-sel', z3, z1)
    for nm, a, b in (('-uncommon', '#5f8f4a', '#2f4a26'), ('-rare', '#4f8fc8', '#274863'), ('-legendary', '#d49a3a', '#6b4a18'), ('-mythic', '#b8433a', '#5a1f1b'), ('-unique', '#9a6fc0', '#49335e')): sock(nm, c(a), c(b))
    def btn(name, lit, sh, face, fill): save(ring(18, [K, (lit, sh), face], fill=fill), 'dira-btn' + name)
    btn('', s5, s1, s3, c('#363b38')); btn('-hover', s6, s1, s4, c('#454a47')); btn('-down', s1, s4, s2, s1); btn('-off', s2, s1, s1, s1)
    def pri(name, a, b, c1, c2, f): save(ring(20, [K, (a, b), (c1, c2), f], fill=f), 'dira-primary' + name)
    pri('', z4, z0, z3, z1, z2); pri('-hover', z4, z0, z4, z1, c('#a58250')); pri('-down', z0, z3, z1, z2, z1); pri('-off', s3, s1, s2, s1, s2)
    save(ring(16, [(K, s3), c('#0e0f0f')], fill=c('#111312')), 'dira-input')
    parchment('dira')

# ---------------------------------------------------------------- direction B: hearth and ember
def dir_b():
    K, c0, c1, c2, c3, c4, c5 = [c(h) for h in ('#0a0807', '#1c1815', '#28221d', '#3a332c', '#4d443b', '#6a5f53', '#8f8374')]
    b0, b1, b2, b3, b4 = [c(h) for h in ('#3d2a12', '#6b4a22', '#9c7438', '#cfa45a', '#ecd08e')]
    e0, e1, e2, e3, e4 = [c(h) for h in ('#5a2412', '#8a3a1a', '#d47836', '#f0a04a', '#ffd08a')]
    soot = speck(c2, c1, c3, 31, .16, .06)
    def coals(x, y, side, n, m):   # the ember seam: only along the bottom inner edge, like coals under a grate
        if y == m - 7 and 9 < x < n - 10: r = hsh(x, 0, 41); return e3 if r > .86 else e2 if r > .6 else e1
        return K
    fr = ring(48, [K, (c4, c1), c2, soot, K, (b3, b1), coals, c0])
    def bracket(p, X, Y, fx, fy):   # an aged brass corner bracket gripping the iron, one rivet
        for i in range(14):
            for d in (1, 2, 3):
                lit = (d == 1); col = b3 if lit and not (fx or fy) else b1 if d == 3 else b2
                p[X(i), Y(d)] = col; p[X(d), Y(i)] = col
        for d in (1, 2, 3): p[X(14), Y(d)] = K; p[X(d), Y(14)] = K
        p[X(4), Y(4)] = K; p[X(2), Y(2)] = b4; p[X(3), Y(3)] = b0
        p[X(11), Y(2)] = b4; p[X(2), Y(11)] = b4
    corners(fr, bracket, 15); save(fr, 'dirb-frame')
    pl = ring(30, [K, (c4, c1), c2, (b2, b1), K])
    corners(pl, lambda p, X, Y, fx, fy: p.__setitem__((X(2), Y(2)), b4), 3); save(pl, 'dirb-plate')
    t = new(64); p = t.load()
    for y in range(64):
        for x in range(64): r = hsh(x // 2, y // 3, 51); p[x, y] = c('#211c18') if r > .9 else c('#181411') if r < .08 else c0
    save(t, 'dirb-body')
    save(ring(24, [(K, c3), (K, c2), c('#110e0c')], fill=c('#14110e')), 'dirb-well')
    save(ring(24, [(K, c3), (K, c2), (c('#0c0a09'), c1), c('#110e0c'), c('#14110e'), c('#14110e')], fill=c('#14110e')), 'dirb-listwell')
    def sock(name, a=None, b=None):
        L = [(K, c3), (K, b1), c('#110e0c'), c('#15120f')]
        if a: L = [a, b or K, c('#110e0c'), c('#15120f')]
        save(ring(24, L, fill=c('#15120f')), 'dirb-socket' + name)
    sock(''); sock('-sel', e3, e1)
    for nm, a, b in (('-uncommon', '#6b9a4c', '#33491f'), ('-rare', '#5a96c4', '#2a465e'), ('-legendary', '#e0b060', '#6b4a22'), ('-mythic', '#c24a34', '#5a1f14'), ('-unique', '#a078c0', '#4a3460')): sock(nm, c(a), c(b))
    def btn(name, lit, sh, face, fill): save(ring(18, [K, (lit, sh), face], fill=fill), 'dirb-btn' + name)
    btn('', c4, c1, c2, c2); btn('-hover', b2, c1, c3, c3); btn('-down', c1, c3, c1, c1); btn('-off', c2, c1, c1, c1)
    def pri(name, a, b, c1_, c2_, f, hot):
        im = ring(20, [K, (a, b), (c1_, c2_), f], fill=f); p = im.load()
        for x in range(2, 18): p[x, 18] = hot   # heated lower edge
        save(im, 'dirb-primary' + name)
    pri('', b4, b0, b3, b1, b2, e2); pri('-hover', b4, b0, b4, b1, c('#b08646'), e3); pri('-down', b0, b3, b1, b2, b1, e4); pri('-off', c3, c1, c2, c1, c2, c1)
    save(ring(16, [(K, c3), c('#110e0c')], fill=c('#14110e')), 'dirb-input')
    # maker's mark: a hearth arch with one flame, 16 art px
    M = ['................', '....########....', '..############..', '.####......####.', '.###........###.', '###....e.....###', '###...eE.....###', '###...EEe....###', '###..eEHEe...###', '###..EHHHE...###', '###..EHYHE...###', '###...EHE....###', '###..........###', '################', '################', '................']
    mk = new(16); p = mk.load(); mp = {'#': b2, 'e': e1, 'E': e2, 'H': e3, 'Y': e4}
    for y, row in enumerate(M):
        for x, ch in enumerate(row):
            if ch in mp: p[x, y] = b3 if ch == '#' and (y == 1 or (x in (0, 1, 2) and y > 2 and row[max(0, x - 1)] == '.')) else mp[ch]
    save(mk, 'dirb-mark')
    parchment('dirb')

# ---------------------------------------------------------------- direction C: hearthstone and ledger
def dir_c():
    K, t0, t1, t2, t3, t4, t5, t6 = [c(h) for h in ('#0c0b0a', '#161412', '#2b2927', '#45423f', '#6a6865', '#8a867d', '#aaa49a', '#c8c2b6')]
    i0, i1, i2 = c('#1d1e1e'), c('#34373a'), c('#585c5f')
    b0, b1, b2, b3, b4 = [c(h) for h in ('#3d2a12', '#6b4a22', '#9c7438', '#cfa45a', '#ecd08e')]
    e1, e2, e3 = c('#8a3a1a'), c('#d47836'), c('#f0a04a')
    def stone(x, y, side, n, m):   # dressed blocks: a mortar joint every 16 art px along the run, chisel marks between
        run = x if (min(y, m - 1 - y) < min(x, n - 1 - x)) else y
        if run % 16 == 7 and 9 < run < max(n, m) - 10: return t2
        r = hsh(x, y, 61); return t3 if r < .12 else t5 if r > .9 else t4
    fr = ring(48, [K, (t6, t2), stone, stone, stone, stone, (t2, t5), K])
    def quoin(p, X, Y, fx, fy):   # a corner stone with an iron cramp across each joint
        for y in range(1, 10):
            for x in range(1, 10):
                r = hsh(x + 20 * fx, y + 20 * fy, 67); p[X(x), Y(y)] = t6 if (x == 1 or y == 1) and not (fx or fy) else t3 if (x == 9 or y == 9) else t4 if r < .15 else t5
        for i in range(1, 10): p[X(10), Y(i)] = t2; p[X(i), Y(10)] = t2
        for i in range(8, 13):
            p[X(i), Y(3)] = i2; p[X(i), Y(4)] = i1; p[X(i), Y(5)] = i0
            p[X(3), Y(i)] = i2; p[X(4), Y(i)] = i1; p[X(5), Y(i)] = i0
    corners(fr, quoin, 13); save(fr, 'dirc-frame')
    dk = speck(t2, t1, t3, 71, .14, .08)
    pl = ring(30, [K, (t4, t1), dk, dk, K]); corners(pl, lambda p, X, Y, fx, fy: p.__setitem__((X(2), Y(2)), i2), 3); save(pl, 'dirc-plate')
    t = new(64); p = t.load()   # the firebox: soot-dark brick courses, barely there
    for y in range(64):
        for x in range(64):
            joint = (y % 16 == 0) or ((x + (16 if (y // 16) % 2 else 0)) % 32 == 0)
            r = hsh(x // 2, y // 2, 73); p[x, y] = c('#1d1a18') if joint else c('#1a1715') if r > .93 else c('#131110') if r < .06 else t0
    save(t, 'dirc-body')
    lt = new(32, 16); p = lt.load()   # the lintel: a lighter dressed stone band the title is cut into
    for y in range(16):
        for x in range(32): r = hsh(x, y, 79); p[x, y] = t4 if r < .1 else t6 if r > .93 else t5
    save(lt, 'dirc-lintel')
    save(ring(24, [(K, t2), K, c('#100f0d')], fill=c('#100f0d')), 'dirc-well')
    save(ring(24, [(K, t2), (K, t1), K, c('#100f0d'), c('#100f0d'), c('#100f0d')], fill=c('#100f0d')), 'dirc-listwell')
    def sock(name, a=None, b=None):
        L = [(t1, t3), K, c('#0f0e0c'), c('#131110')]
        if a: L = [a, b or K, c('#0f0e0c'), c('#131110')]
        save(ring(24, L, fill=c('#131110')), 'dirc-socket' + name)
    sock(''); sock('-sel', e3, e1)
    for nm, a, b in (('-uncommon', '#6b9a4c', '#33491f'), ('-rare', '#5a96c4', '#2a465e'), ('-legendary', '#e0b060', '#6b4a22'), ('-mythic', '#c24a34', '#5a1f14'), ('-unique', '#a078c0', '#4a3460')): sock(nm, c(a), c(b))
    key = speck(t5, t4, t6, 83, .08, .06); keyh = speck(t6, t5, t6, 85, .08, .0); keyd = speck(t4, t3, t5, 87, .1, .05)
    def btn(name, lit, sh, tex, fill): save(ring(18, [K, (lit, sh), tex], fill=fill, tex=lambda x, y: tex(x, y)), 'dirc-btn' + name)
    btn('', t6, t2, key, t5); btn('-hover', t6, t3, keyh, t6); btn('-down', t2, t5, keyd, t4); btn('-off', t3, t1, speck(t2, t1, t2, 89), t2)
    def pri(name, a, b, c1_, c2_, f): save(ring(20, [K, (a, b), (c1_, c2_), f], fill=f), 'dirc-primary' + name)
    pri('', b4, b0, b3, b1, b2); pri('-hover', b4, b0, b4, b1, c('#b08646')); pri('-down', b0, b3, b1, b2, b1); pri('-off', t3, t1, t2, t1, t2)
    save(ring(16, [(K, t2), K], fill=c('#100f0d')), 'dirc-input')
    parchment('dirc')

CSS = {
'a': dict(name='Forged Steel', tok='--void:#0b0c0c;--body:#171918;--raised:#212423;--hover:#2c302e;--iron0:#232625;--iron1:#303432;--iron2:#515653;--iron3:#7b817d;--steel0:#303432;--steel1:#515653;--steel2:#7b817d;--steel3:#a3a8a3;--br0:#3f2e1a;--br1:#5d4426;--br2:#927044;--br3:#c6a064;--gold:#d2b072;--bone0:#c9bb98;--bone1:#e2d9c5;--stone2:#5c605c;--stone3:#7d817c;--stone4:#9c9f98;--torch0:#d47836;--torch1:#e8a45a;--head:\'Cinzel\',serif;--sc:\'Alegreya Sans\',sans-serif;',
          extra='.pw-head h2{font-weight:600;letter-spacing:.03em}.m-btn.primary{color:#1a140c}'),
'b': dict(name='Hearth and Ember', tok='--void:#0a0807;--body:#1c1815;--raised:#28221d;--hover:#332b24;--iron0:#28221d;--iron1:#3a332c;--iron2:#5e554b;--iron3:#8f8374;--steel0:#3a332c;--steel1:#5e554b;--steel2:#8f8374;--steel3:#b8ac9c;--br0:#3d2a12;--br1:#6b4a22;--br2:#d47836;--br3:#cfa45a;--gold:#e0b060;--bone0:#cdbf9f;--bone1:#ece3cf;--stone2:#62584d;--stone3:#84796c;--stone4:#a69b8c;--torch0:#f0a04a;--torch1:#ffd08a;--head:\'Marcellus SC\',serif;--sc:\'Marcellus\',serif;',
          extra='.pw-head h2{font-weight:400;letter-spacing:.05em;font-size:calc(var(--t-title) + 2px);padding-left:calc(20*var(--ap));background:url(img/dirb-mark.png) 0 45%/calc(16*var(--ap)) calc(16*var(--ap)) no-repeat;image-rendering:pixelated}.m-btn.primary{color:#1c1206}.r-tabs>.on,.r-seg>.on{box-shadow:inset 0 calc(-1*var(--ap)) 0 #8a3a1a,inset 0 calc(-2*var(--ap)) 0 #f0a04a}.m-bar>.xp{background:#d47836;box-shadow:inset 0 var(--ap) 0 #f0a04a,inset 0 calc(-2*var(--ap)) 0 #8a3a1a}.t-section,h4{letter-spacing:.04em!important}'),
'c': dict(name='Hearthstone and Ledger', tok='--void:#0c0b0a;--body:#161412;--raised:#221f1c;--hover:#2e2a26;--iron0:#2b2927;--iron1:#45423f;--iron2:#6a6865;--iron3:#8a867d;--steel0:#45423f;--steel1:#6a6865;--steel2:#8a867d;--steel3:#c8c2b6;--br0:#3d2a12;--br1:#6b4a22;--br2:#d47836;--br3:#d6c9a6;--gold:#e0b060;--bone0:#c9bb98;--bone1:#e9dfc6;--stone2:#6a6865;--stone3:#8a867d;--stone4:#aaa49a;--torch0:#f0a04a;--torch1:#ffd08a;--head:\'IM Fell English SC\',serif;--sc:\'IM Fell English SC\',serif;',
          extra='.pw-head{background:url(img/dirc-lintel.png) 0 0/calc(32*var(--ap)) calc(16*var(--ap));image-rendering:pixelated;box-shadow:inset 0 calc(-1*var(--ap)) 0 #0c0b0a,inset 0 calc(-2*var(--ap)) 0 #45423f,inset 0 var(--ap) 0 #c8c2b6}.pw-head h2{font-weight:400;font-size:calc(var(--t-title) + 4px);letter-spacing:.03em;color:#0c0b0a;text-shadow:0 var(--ap) 0 #dcd6ca}.pw-head .sub{color:#1d1b19}.pw-head .r-tabs>*{color:#2b2927}.pw-head .r-tabs>.on{color:#0c0b0a;box-shadow:inset 0 calc(-1*var(--ap)) 0 #8a3a1a,inset 0 calc(-2*var(--ap)) 0 #d47836}.pw-head .hb{color:#2b2927;box-shadow:inset 0 0 0 var(--ap) #45423f}.pw-head .hb:hover{background:#aaa49a;color:#0c0b0a}.m-btn{color:#0c0b0a;text-shadow:none}.m-btn[disabled],.m-btn.is-off{color:#6a6865;text-shadow:none}.m-btn.primary{color:#1c1206;text-shadow:none}.t-section,h4{letter-spacing:.03em!important}'),
}
# construction that differs per direction, not just surface: header build, socket shape, foot strip
CONSTRUCT = {'a': ".pw-head{position:relative;background:#303432;padding-left:calc(9*var(--ap));padding-right:calc(9*var(--ap));box-shadow:inset 0 var(--ap) 0 #7b817d,inset 0 calc(-1*var(--ap)) 0 #0b0c0c,inset 0 calc(-2*var(--ap)) 0 #515653}.pw-head::before,.pw-head::after{content:'';position:absolute;top:50%;width:calc(2*var(--ap));height:calc(2*var(--ap));margin-top:calc(-1*var(--ap));background:#9aa09b;box-shadow:var(--ap) var(--ap) 0 #0b0c0c}.pw-head::before{left:calc(3*var(--ap))}.pw-head::after{right:calc(3*var(--ap))}.pw-head .r-tabs{gap:var(--ap)}.pw-head .r-tabs>*{padding:calc(2*var(--ap)) calc(5*var(--ap));background:#232625;box-shadow:inset 0 0 0 var(--ap) #0b0c0c;color:#aeb3ae}.pw-head .r-tabs>.on{background:#171918;color:#e2d9c5;box-shadow:inset 0 calc(2*var(--ap)) 0 #c6a064,inset var(--ap) 0 0 #0b0c0c,inset calc(-1*var(--ap)) 0 0 #0b0c0c}.foot{padding:8px 10px;background:#232625;box-shadow:inset 0 2px 0 #515653,inset 0 0 0 2px #0b0c0c}", 'b': '.m-socket{clip-path:polygon(4px 0,calc(100% - 4px) 0,calc(100% - 4px) 4px,100% 4px,100% calc(100% - 4px),calc(100% - 4px) calc(100% - 4px),calc(100% - 4px) 100%,4px 100%,4px calc(100% - 4px),0 calc(100% - 4px),0 4px,4px 4px)}.foot{padding:8px 10px;background:#0a0807;box-shadow:inset 0 2px 0 #3a332c,inset 0 -2px 0 #d47836,inset 0 -4px 0 #8a3a1a}', 'c': '.m-socket{clip-path:polygon(0 100%,0 12px,4px 12px,4px 6px,8px 6px,8px 2px,14px 2px,14px 0,calc(100% - 14px) 0,calc(100% - 14px) 2px,calc(100% - 8px) 2px,calc(100% - 8px) 6px,calc(100% - 4px) 6px,calc(100% - 4px) 12px,100% 12px,100% 100%)}.hs.m-socket,.h-slip .m-socket,.h-tip .m-socket{clip-path:none}.foot{padding:8px 10px;background:#221f1c;box-shadow:inset 0 2px 0 #6a6865,inset 0 4px 0 #0c0b0a}'}
def css(k):
    d = 'dir' + k; o = CSS[k]
    fonts = "@font-face{font-family:'Marcellus';src:url(img/dir-font-marcellus.woff2) format('woff2')}@font-face{font-family:'Marcellus SC';src:url(img/dir-font-marcellussc.woff2) format('woff2')}@font-face{font-family:'IM Fell English SC';src:url(img/dir-font-imfellsc.woff2) format('woff2')}@font-face{font-family:'IM Fell English';src:url(img/dir-font-imfell.woff2) format('woff2')}\n"
    s = '/* Art direction ' + k.upper() + ': ' + o['name'] + '. Generated by tools/ui-proto/directions.py. Loaded after materials.css; concept values. */\n' + (fonts if k != 'a' else '')
    s += ':root,:host{' + o['tok'] + '}\n'
    s += '.m-steel-frame{border-image-source:url(img/%s-frame.png)}.m-steel-plate{border-image-source:url(img/%s-plate.png)}\n' % (d, d)
    s += '.m-charcoal,.m-window.m-steel-frame,.m-window.m-steel-plate{background-image:url(img/%s-body.png);background-size:calc(64*var(--ap)) calc(64*var(--ap));background-color:var(--body)}\n' % d
    s += '.m-iron-well,.m-mat{border-image-source:url(img/%s-well.png)}.m-list-well{border-image-source:url(img/%s-listwell.png)}.m-input,.r-seg{border-image-source:url(img/%s-input.png)}\n' % (d, d, d)
    s += '.m-socket{border-image-source:url(img/%s-socket.png)}.m-socket.is-sel{border-image-source:url(img/%s-socket-sel.png)}' % (d, d)
    for r in ('uncommon', 'rare', 'legendary', 'mythic', 'unique'): s += '.m-socket.r-%s{border-image-source:url(img/%s-socket-%s.png)}' % (r, d, r)
    s += '\n.m-btn{border-image-source:url(img/%s-btn.png)}.m-btn:hover,.m-btn.is-hover{border-image-source:url(img/%s-btn-hover.png)}.m-btn:active,.m-btn.is-down{border-image-source:url(img/%s-btn-down.png)}.m-btn[disabled],.m-btn.is-off{border-image-source:url(img/%s-btn-off.png)}\n' % (d, d, d, d)
    s += '.m-btn.primary{border-image-source:url(img/%s-primary.png)}.m-btn.primary:hover,.m-btn.primary.is-hover{border-image-source:url(img/%s-primary-hover.png)}.m-btn.primary:active,.m-btn.primary.is-down{border-image-source:url(img/%s-primary-down.png)}.m-btn.primary[disabled],.m-btn.primary.is-off{border-image-source:url(img/%s-primary-off.png)}\n' % (d, d, d, d)
    s += '.m-parchment{border-image-source:url(img/%s-parch.png);background-image:url(img/%s-parch-tile.png)}.m-cap,.m-clip{display:none}\n' % (d, d)
    s += o['extra'] + CONSTRUCT[k] + '\n'
    open(os.path.join(ROOT, 'dir-' + k + '.css'), 'w').write(s)

if __name__ == '__main__':
    dir_a(); dir_b(); dir_c()
    for k in 'abc': css(k)
    import shutil
    src = os.path.join(ROOT, 'P', 'themes', 'fonts')
    for f in ('marcellus', 'marcellussc', 'imfellsc', 'imfell'): shutil.copy(os.path.join(src, f + '.woff2'), os.path.join(OUT, 'dir-font-' + f + '.woff2'))
    print('ok')
