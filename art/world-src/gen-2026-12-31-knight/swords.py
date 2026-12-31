# swords.py: the two turns that came back without a sword get one by hand (no drawing). north-west: the blade of the north view, in the empty
# hand. west: the solid blade of the first try (rot.old1) over the faint one.   python3 swords.py   writes moves/knight/rot/{north-west,west}.png once
from PIL import Image
R = 'moves/knight/'
op = lambda d, f: Image.open(R + d + '/' + f + '.png').convert('RGBA')
n, nw, w, w1 = op('rot', 'north'), op('rot', 'north-west'), op('rot', 'west'), op('rot.old1', 'west')
P, Q = n.load(), nw.load()
for y in range(34, 51):   # the blade and its guard, off the north view's diagonal
    for x in range(35, 51):
        off = (x - 38) - (y - 35) * 0.8
        if P[x, y][3] > 127 and -3.4 < off < 3.4 and (y > 36 or P[x, y][0] > P[x, y][2] + 30):
            u, v = x - 3, y - 4
            if v < 52 and not (Q[u, v][3] > 127 and u < 35): Q[u, v] = P[x, y]
for (x, y), c in {(35, 34): '6e4c30', (36, 33): '8a6440', (37, 32): 'a8743a', (38, 31): '8a6440', (39, 30): '6e4c30', (35, 35): '0b0a0c', (34, 34): '0b0a0c', (39, 31): '0b0a0c', (40, 30): '0b0a0c', (39, 29): '0b0a0c', (36, 34): '0b0a0c', (38, 32): 'aaa49a', (37, 33): 'aaa49a', (38, 33): 'c4ccd2'}.items():   # its guard, across the fist
    Q[x, y] = tuple(int(c[k:k + 2], 16) for k in (0, 2, 4)) + (255,)
A, B = w.load(), w1.load()
for y in range(28, 50):
    for x in range(0, 21):
        edge = next((k for k in range(12, 30) if A[k, y][3] > 127 and A[k, y][2] > A[k, y][0] + 20 or A[k, y][:3] in ((0xe8, 0xc5, 0x47), (0xc4, 0x9a, 0x5c), (0xa8, 0x74, 0x3a))), 21)
        if x < edge - 1: A[x, y] = B[x, y] if B[x, y][3] > 127 else (0, 0, 0, 0)
nw.save(R + 'rot/north-west.png'); w.save(R + 'rot/west.png')
