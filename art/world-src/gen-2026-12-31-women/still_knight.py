# python3 still_knight.py : the picked standing picture (round/knight_a.png) cleaned by hand into knight.png, before it is turned and moved, so every later picture has the fix.
# The face and the braid are painted again, the stray red and green on the shield's rim go, and five plain rows come out so she stands 41 px, as tall as the knight without his crest.
from PIL import Image
P = {'a': '#0b0a0c', 'b': '#8e1f1f', 'c': '#5e1a1f', 'k': '#c23a2a', 'g': '#e6dcbc', 'i': '#dcae86', 'S': '#a8743a', 'm': '#231d1f', 'd': '#4a2e18', 'v': '#e8c547', 'x': '#a8743a', 'u': '#2b4a6a',
     'z': '#1a2c44', 'p': '#c4ccd2', 'n': '#6e727a', 'o': '#4a4d54', 'r': '#3a3a3e', 't': '#969aa1'}
rgb = lambda h: tuple(int(h[k:k + 2], 16) for k in (1, 3, 5)) + (255,)
P = {k: rgb(v) for k, v in P.items()}
im = Image.open('round/knight_a.png').convert('RGBA'); px = im.load()
is_ = lambda x, y, h: px[x, y][3] > 127 and px[x, y][:3] == rgb(h)[:3]
def row(y, x, s):
    for k, c in enumerate(s):
        if c == '.': px[x + k, y] = (0, 0, 0, 0)
        elif c != ' ': px[x + k, y] = P[c]
# mint glints on the steel are plain steel
for y in range(48):
    for x in range(48):
        if is_(x, y, '#c8e6e0'): px[x, y] = P['p']
# the head: red hair drawn back, a stern face, light from the upper left
HEAD = ['...aaaaa..',
        '..abkkbba.',
        '.abkbbbcba',
        '.abbiiiica',
        '.acigggSca',
        '.aciagaSca',
        '.abigiiSa.',
        '.abciSiSa.',
        'aakbaiSaaa']
for k, s in enumerate(HEAD): row(1 + k, 19, s)
# the braid, two px wide over the shoulder, its tie and its end
for k, s in enumerate(['akba', 'abka', 'akba', 'acka', 'akba', 'abka', 'akca', 'abka', 'akba', 'axva', 'abca', ' aa ']): row(10 + k, 19, s)
# belt and buckle
row(23, 20, 'ddda'); row(24, 21, 'dda'); row(23, 24, 'vx'); row(24, 24, 'xx')
for x in range(12, 19):
    if is_(x, 27, '#5e1a1f'): px[x, 27] = P['m']
# the shield: gold rim lit from the left, blue field, one gold flame
for y in range(17, 41):
    f = [x for x in range(29, 44) if px[x, y][3] > 127 and px[x, y][:3] != P['a'][:3]]
    if not f: continue
    for x in f:
        c = px[x, y][:3]
        if c in [rgb(h)[:3] for h in ('#f2a03a', '#c23a2a', '#4a5a2a', '#ffd36a', '#e8c547', '#a8743a', '#7a4f26', '#5e1a1f')]:
            edge = x in f[:2] or x in f[-2:] or y < 19
            if edge: px[x, y] = P['u'] if c == rgb('#4a5a2a')[:3] and x not in (f[0], f[-1]) else P['v'] if x <= f[0] + 1 or (y < 19 and x < 37) else P['x']
            else: px[x, y] = P['u'] if c == rgb('#4a5a2a')[:3] or c == rgb('#7a4f26')[:3] else P['v'] if x <= 36 else P['x']
# the cloth: one dark fold
for y in range(28, 38):
    run = [x for x in range(23, 29) if is_(x, y, '#2b4a6a')]
    if len(run) > 3: px[run[-1], y] = P['z']; px[run[1], y] = P['z'] if y % 3 else P['u']
# the plate one step brighter, the new knight's polished steel
UP = {'#4a4d54': 'n', '#6e727a': 't', '#969aa1': 'p', '#8a867d': 't'}
for y in range(9, 48):
    for x in range(48):
        for h, c in UP.items():
            if is_(x, y, h) and not (x > 28 and y > 16 and y < 41): px[x, y] = P[c]; break
# five plain rows out
OUT = [42, 36, 33, 26, 16]
keep = [y for y in range(48) if y not in OUT]
o = Image.new('RGBA', (48, 48))
for k, y in enumerate(keep): o.paste(im.crop((0, y, 48, y + 1)), (0, k + 48 - len(keep)))
px = o.load()
# the flame on the shield, the new knight's
for y in range(24, 37):
    for x in range(32, 41):
        if px[x, y][:3] in (P['v'][:3], P['x'][:3]) and 32 < x < 40: px[x, y] = P['u']
FLAME = ['....v....', '...vv....', '..vvv....', '..vvvx.x.', '.vvvvxxx.', '.vvuvxxx.', '..vuuxx..', '...vxx...', '....x....']
for k, s in enumerate(FLAME):
    for j, c in enumerate(s):
        if c != '.': px[32 + j, 25 + k] = P[c]
o.save('knight.png'); b = o.getbbox(); print('knight.png', b, 'tall', b[3] - b[1])
