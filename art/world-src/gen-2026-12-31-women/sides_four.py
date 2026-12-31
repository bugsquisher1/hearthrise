# python3 sides_four.py : the eight sides of the berserker, ranger, sorceress and druid, each the best of three turns (moves/<who>/rot.old1..3), into moves/<who>/rot, before the
# movements are drawn from them. Mint and white glints go back to steel, every side stands as tall as the front, and what a turn lost is painted in by hand: the ranger's bow and
# the sorceress's staff seen from the east.
from PIL import Image
import math, os
PICK = {
    'berserker': dict(south='old3', east='old2', west='old2', **{'south-east': 'old1', 'north-east': 'old1', 'north': 'old1', 'north-west': 'old1', 'south-west': 'old1'}),
    'ranger': dict(south='old3', east='old3', west='old1', north='old3', **{'south-east': 'old2', 'north-east': 'old3', 'north-west': 'old3', 'south-west': 'old3'}),
    'sorcerer': dict(south='old3', east='old1', west='old3', north='old3', **{'south-east': 'old1', 'north-east': 'old1', 'north-west': 'old3', 'south-west': 'old3'}),
    'druid': dict(south='old3', east='old2', west='old2', north='old2', **{'south-east': 'old1', 'north-east': 'old2', 'north-west': 'old2', 'south-west': 'old2'}),
}
TALL = {'berserker': 42, 'ranger': 41, 'sorcerer': 43, 'druid': 41}
HEAD = {'berserker': ['#e6dcbc', '#c9bfa0'], 'ranger': ['#ffd36a', '#cfa25c'], 'sorcerer': ['#3a4652'], 'druid': ['#7a4f26', '#553a26', '#a8743a']}
# the druid's staff is her hair's brown: where her head starts, read by eye
TOP = {('druid', 'east'): 5, ('druid', 'south-east'): 5, ('druid', 'north-west'): 4, ('druid', 'west'): 4}
P = {'a': '#0b0a0c', 'k': '#553a26', 'm': '#6e4c30', 'M': '#a8743a', 'i': '#dcae86', 'S': '#b5835f', 'b': '#4fa8e8', 'B': '#a8e4ff', 'c': '#3a4652', 'C': '#2c2e33', 'w': '#969aa1', 'n': '#2c2e33'}
rgb = lambda h: tuple(int(h[k:k + 2], 16) for k in (1, 3, 5)) + (255,)
def row(px, y, x, t, under=False):
    for k, c in enumerate(t):
        if c != ' ' and not (under and px[x + k, y][3] > 127): px[x + k, y] = (0, 0, 0, 0) if c == '.' else rgb(P[c])
def ranger_east(px):
    for y in range(0, 5):
        for x in range(48): px[x, y] = (0, 0, 0, 0)
    row(px, 5, 17, '....'); row(px, 5, 22, 'aaaaa')
    for y in range(4, 44):   # behind her: the bow in her far hand, held out before her
        x = round(30 + 4.6 * math.sin(math.pi * (y - 4) / 39) ** 0.8); row(px, y, x - 1, 'amMa', True)
        if not px[30, y][3]: px[30, y] = rgb(P['n'])
    row(px, 3, 30, 'aa'); row(px, 44, 30, 'aa')
    for y, t in ((20, 'aaaaaa'), (21, 'kmmkkiia'), (22, 'mkkmkiSa'), (23, 'aaaaaaa')): row(px, y, 27, t)
def sorcerer_east(px):
    for y in range(8, 47): row(px, y, 30, 'akma', True)
    row(px, 47, 31, 'aa', True)
    for y, t in enumerate([' aa ', 'aBBa', 'aBbba', 'aBbba', 'abba']): row(px, 3 + y, 30, t)
    for y, t in ((20, 'aaaaa'), (21, 'cCwiiia'), (22, 'CCwiiSa'), (23, 'aaaaaa')): row(px, y, 26, t)
# in the finished side's own pixels, [y, x, what stands from x on, '.' nothing, ' ' as drawn]: no lock of hair hangs under a chin, where it reads as a beard
P.update({'h': '#c9bfa0', 'l': '#e6dcbc', 'd': '#a88457', 't': '#3e1216', 'r': '#5e1a1f', 'W': '#c4ccd2'})
AFTER = {
    ('berserker', 'west'): [(13, 18, '..a'), (14, 18, '..a'), (15, 18, '..a'), (16, 17, '...a'), (17, 17, '...a')] + [(y, 17, '..a') for y in range(18, 22)],
    ('berserker', 'east'): [(13, 23, 'adlSa..'), (14, 23, 'ahlaa..'), (15, 23, 'ahlaa..')] + [(y, 23, 'a' + ('dl' if y % 2 else 'hl') + 'atta..'[0:6] + '.') for y in range(16, 20)] + [(20, 23, 'addatta..'), (21, 24, 'aarrra')],
    ('berserker', 'south-east'): [(16, 21, 'hla'), (17, 21, 'hlat'), (18, 21, 'dlat'), (19, 21, 'hlat'), (20, 21, 'dhat')],
    ('berserker', 'south-west'): [(16, 24, 'ahla'), (17, 23, 'tahla'), (18, 23, 'tadla'), (19, 23, 'tahda'), (20, 23, 'radha'), (21, 25, 'aa')],
    ('sorcerer', 'south'): [(20, 22, 'aSSa'), (21, 22, 'caac'), (22, 22, 'cCCc'), (23, 22, 'cCcC'), (24, 22, 'cCcC'), (25, 22, 'cCcC')],
    ('sorcerer', 'south-east'): [(y, 23, 'W') for y in range(14, 23)] + [(23, 23, 'a'), (20, 24, 'CaSa'), (21, 24, 'CCcC'), (22, 24, 'Ccc'), (23, 25, 'cC'), (24, 26, 'C')],
    ('sorcerer', 'south-west'): [(19, 19, 'C'), (20, 19, 'CaSaC'), (21, 19, 'cCcC'), (22, 21, 'cc')],
}
HAND = {('ranger', 'east'): ranger_east, ('sorcerer', 'east'): sorcerer_east}
for who, pick in PICK.items():
    D = f'moves/{who}/'
    if not os.path.isdir(D + 'rot.old3'): os.rename(D + 'rot', D + 'rot.old3')
    os.makedirs(D + 'rot', exist_ok=True)
    for f, t in pick.items():
        im = Image.open(f'{D}rot.{t}/{f}.png').convert('RGBA'); px = im.load()
        for y in range(48):
            for x in range(48):
                c = px[x, y]
                if c[3] > 127 and c[1] > 200 and c[1] - c[0] >= 14 and who != 'sorcerer' and c[2] > 180: px[x, y] = rgb('#c4ccd2')
        if (who, f) in HAND: HAND[who, f](px)
        hs = [rgb(h) for h in HEAD[who]]
        top = TOP.get((who, f)) or next(y for y in range(48) if sum(px[x, y] in hs for x in range(16, 34)) >= 2) - 1
        b = im.getbbox(); feet = b[3]
        while sum(px[x, feet - 1][3] > 127 for x in range(48)) < 6: feet -= 1
        over = feet - top - TALL[who]
        drop = [feet - k for k in (8, 14, 11, 20, 17, 23)][:max(0, over)]
        keep = [y for y in range(b[1], b[3]) if y not in drop]
        o = Image.new('RGBA', (48, 48)); base = 47 + (b[3] - feet if b[3] - feet < 2 else 1)
        for k, y in enumerate(keep): o.paste(im.crop((0, y, 48, y + 1)), (0, base - len(keep) + k))
        for y, x, t in AFTER.get((who, f), []): row(o.load(), y, x, t)
        o.save(f'{D}rot/{f}.png'); print(who, f, 'body', feet - top, 'out', len(drop), 'top', base - len(keep))
