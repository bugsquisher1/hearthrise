# python3 still_javelin.py : the picked standing picture of the woman with javelins (round3/javelin_b) cleaned by hand into javelin.png before it is turned and moved. Her face and
# hair are painted again (dark skin, long black braids with bronze beads, which stand out on the pale fur), the javelin is one whole shaft of wood, the shield is plain wood in its
# teal rim, the skirt is one teal wool a dye can take, and two plain rows come out so she stands as tall as the other women.
from PIL import Image
P = {'a': '#0b0a0c', 'H': '#17141a', 'J': '#4a4d54', 's': '#8a6440', 'S': '#6e4c30', 'g': '#b5835f', 'B': '#cfa25c', 'w': '#8a6440', 'W': '#6e4c30', 'n': '#4a4d54', 'N': '#6e727a', 'f': '#c9bfa0', 'F': '#e6dcbc', 'd': '#aaa49a'}
rgb = lambda h: tuple(int(h[k:k + 2], 16) for k in (1, 3, 5)) + (255,)
Q = {k: rgb(v) for k, v in P.items()}
im = Image.open('round3/javelin_b.png').convert('RGBA'); px = im.load()
on = lambda x, y: 0 <= x < 48 and 0 <= y < 48 and px[x, y][3] > 127
at = lambda x, y: '#%02x%02x%02x' % px[x, y][:3]
def put(x, y, c): px[x, y] = (0, 0, 0, 0) if c == '.' else Q[c]
def row(y, x, t):
    for k, c in enumerate(t):
        if c != ' ': put(x + k, y, c)
def swap(box, m):
    for y in range(box[1], box[3]):
        for x in range(box[0], box[2]):
            if on(x, y) and at(x, y) in m: px[x, y] = rgb(m[at(x, y)])
TEAL = {'#2b4a6a': '#4f7a80', '#2c2e33': '#2e4a52', '#3a4652': '#2e4a52', '#231d1f': '#2e4a52', '#1a2c44': '#2e4a52'}
WOODS = {'#5e1a1f': '#553a26', '#8e1f1f': '#7a4f26', '#3e1216': '#3d2a1d', '#a8743a': '#8a6440'}
swap((15, 27, 29, 39), TEAL); swap((27, 18, 42, 38), WOODS); swap((0, 22, 27, 27), {'#5e1a1f': '#553a26'}); swap((0, 36, 48, 48), WOODS)
swap((28, 28, 42, 37), {'#2b4a6a': '#4f7a80'})
swap((6, 18, 15, 24), {'#f2a03a': '#b5835f', '#7a4f26': '#8a6440'})
swap((13, 11, 20, 17), {'#6a6865': '#8a867d', '#8a867d': '#c9bfa0', '#aaa49a': '#e6dcbc', '#6e727a': '#aaa49a', '#5c6c7a': '#8a867d'})
# the head
for y in range(3, 11):
    for x in range(17, 31): put(x, y, '.')
for y, t in enumerate(['    aaaaa    ',
                       '   aHJJHHa   ',
                       '  aHJJHHJHa  ',
                       '  aJgsssSHa  ',
                       '  aJgsssSHa  ',
                       ' aHJsasaSJHa ',
                       ' aJJgsssSJHa ',
                       ' aJHassSaJHa ',
                       'faHJaaSSaHJaf',
                       'faJJanSSnJJaf',
                       'faJHanNnnJHaf',
                       'daHJanNNnHJaf',
                       'daJJaNnNaJJad',
                       ' aJHa   aJHa ',
                       ' aHJa   aHJa ',
                       ' aBwa   aBwa ',
                       ' aJHa   aJHa ',
                       '  aa     aa  ']): row(3 + y, 17, t)
# one javelin
for y in range(9, 46):
    if 19 <= y <= 22: continue
    for k, c in enumerate('awWa'): put(8 + k, y, c)
for y in range(0, 9): row(y, 5, '.......')
for y, t in enumerate(['   aa  ', '  aFda ', '  aFda ', ' aFFdNa', ' aFFdNa', ' aFFdNa', '  aFNa ', '  aBwa ', '  aBwa ']): row(y, 6, t)
row(45, 8, 'aaaa')
drop = (34, 25)
keep = [y for y in range(48) if y not in drop]; o = Image.new('RGBA', (48, 48))
for j, y in enumerate(keep): o.paste(im.crop((0, y, 48, y + 1)), (0, len(drop) + j))
o.save('javelin.png'); print('javelin', o.getbbox())
