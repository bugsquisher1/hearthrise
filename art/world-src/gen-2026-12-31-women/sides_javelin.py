# python3 sides_javelin.py : the eight sides of the woman with javelins, the second of three turns (moves/javelin/rot.old2), into moves/javelin/rot, before her movements are
# drawn from them. Her skin is as dark on every side as from the front; from the east the javelin stands at arm's length instead of before her face, over the inside of her
# shield; from the north-west it stands behind her shoulder instead of growing out of her head.
from PIL import Image
import os
P = {'a': '#0b0a0c', 'H': '#17141a', 'J': '#4a4d54', 'v': '#4f4e52', 'd': '#b5835f', 's': '#8a6440', 'S': '#6e4c30', 'B': '#cfa25c', 'w': '#8a6440', 'W': '#6e4c30', 'l': '#e6dcbc', 'i': '#aaa49a', 'k': '#6e727a',
     'u': '#4f7a80', 'U': '#2e4a52', 'x': '#4a2e18', 'y': '#553a26', 'N': '#969aa1'}
rgb = lambda h: tuple(int(h[k:k + 2], 16) for k in (1, 3, 5)) + (255,)
Q = {k: rgb(v) for k, v in P.items()}; GONE = (0, 0, 0, 0)
def row(px, y, x, t, under=False):
    for k, c in enumerate(t):
        if c != ' ' and not (under and px[x + k, y][3] > 127): px[x + k, y] = GONE if c == '.' else Q[c]
def skin(px, x0, x1, y0, y1):
    """A face one tone darker, the first px of each row left lit."""
    for y in range(y0, y1):
        lit = False
        for x in range(x0, x1):
            c = px[x, y]
            if c == Q['d']: px[x, y] = Q['s'] if lit else c; lit = True
            elif c in (Q['s'], rgb('#a88457')): px[x, y] = Q['S'] if lit else Q['s']
def javelin(px, x, y0, y1, under=False):
    """The javelin, 4 px wide from x on, its point at y0."""
    for y, t in enumerate(['  aa  ', ' alia ', ' alia ', 'alliNa', 'alliNa', 'alliNa', ' aiNa ']): row(px, y0 + y, x - 1, t, under)
    for y in range(y0 + 7, y1): row(px, y, x, 'aBwa' if y < y0 + 9 else 'awWa', under)
    row(px, y1, x, 'aaaa', under)
def east(px, west):
    for y in range(2, 47):
        for x in range(25, 32): px[x, y] = GONE   # the javelin and the thin line of shield behind it
    for y in range(5, 12):                        # her head is the west's, seen from the other side
        for x in range(16, 30): px[x, y] = GONE
        for x in range(20 if y < 7 else 19, 30 if y < 11 else 28):
            if west[x, y][3] > 127: px[45 - x, y] = west[x, y]
    for y, t in ((5, 'aaaaaa.'), (6, '      a')): row(px, y, 19, t)
    for y in range(13, 17): row(px, y, 24, 'a')
    for y, t in ((17, ' aaaa'), (18, 'auuuua'), (19, 'axyyua'), (20, 'axyyyua'), (21, 'axyyyua'), (22, 'axyyyyua'), (23, 'axyyyyua'), (24, 'axyyyyua'), (25, 'axyyyyua'), (26, 'axyyyyua'), (27, 'axyyyyua'),
                 (28, 'axyyyua'), (29, 'axyyyua'), (30, 'axyyua'), (31, 'auuuua'), (32, ' aaaa')): row(px, y, 25, t)
    for y in range(33, 46): row(px, y, 24, 'a') if px[23, y][3] > 127 else None
    javelin(px, 31, 2, 45)
    for y, t in ((20, 'aaaaaaaaaaa'), (21, 'aUUayyadddda'), (22, 'aUUayyasssSa'), (23, 'aaaaaaaaaaaa')): row(px, y, 23, t)
def north_west(px):
    for y in range(2, 13):
        for x in range(26 if y < 5 else 27 if y == 5 else 28 if y == 6 else 29 if y < 10 else 30, 32): px[x, y] = GONE
    javelin(px, 32, 2, 45, True)
D = 'moves/javelin/'
if not os.path.isdir(D + 'rot.old3'): os.rename(D + 'rot', D + 'rot.old3')
os.makedirs(D + 'rot', exist_ok=True)
S = {f: Image.open(f'{D}rot.old2/{f}.png').convert('RGBA') for f in ('south', 'south-east', 'east', 'north-east', 'north', 'north-west', 'west', 'south-west')}
X = {f: im.load() for f, im in S.items()}
skin(X['south-east'], 23, 29, 8, 15); skin(X['west'], 20, 28, 8, 13); skin(X['south-west'], 14, 28, 8, 14)
east(X['east'], X['west']); north_west(X['north-west'])
for f, im in S.items(): im.save(f'{D}rot/{f}.png')
