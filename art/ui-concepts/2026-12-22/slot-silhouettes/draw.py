#!/usr/bin/env python3
"""The empty equipment sockets' silhouettes, drawn by hand on the item icons' own 32 px grid.
Each is the plainest shape of what goes there (a ring has a hole, a belt has a buckle), in the kit's cold steel tones.
  python3 art/ui-concepts/2026-12-22/slot-silhouettes/draw.py [out dir]     default: assets/ui/iron/kit
A shape is painted in four tones (L lit, M metal, D shade, K cut), then outlined. No randomness: the same bytes every run."""

import sys
from pathlib import Path
from PIL import Image, ImageDraw

N = 32
TONE = {1: (112, 121, 131), 2: (78, 86, 96), 3: (52, 58, 66), 4: (14, 17, 21)}  # L M D K
L, M, D, K = 1, 2, 3, 4


class Pen:
    def __init__(self):
        self.im = Image.new('L', (N, N), 0)
        self.d = ImageDraw.Draw(self.im)

    def poly(self, pts, t): self.d.polygon(pts, fill=t, outline=t)
    def rect(self, x0, y0, x1, y1, t): self.d.rectangle((x0, y0, x1, y1), fill=t)
    def line(self, pts, t, w=1): self.d.line(pts, fill=t, width=w)
    def oval(self, x0, y0, x1, y1, t): self.d.ellipse((x0, y0, x1, y1), fill=t)
    def dots(self, pts, t):
        for p in pts: self.im.putpixel(p, t)

    def mirror(self):
        """The left half (0..15) onto the right."""
        half = self.im.crop((0, 0, 16, N))
        self.im.paste(half.transpose(Image.FLIP_LEFT_RIGHT), (16, 0))

    def png(self):
        out = Image.new('RGBA', (N, N), (0, 0, 0, 0))
        at = lambda x, y: self.im.getpixel((x, y)) if 0 <= x < N and 0 <= y < N else 0
        for y in range(N):
            for x in range(N):
                t = at(x, y)
                if t: out.putpixel((x, y), TONE[t] + (255,))
                elif any(at(x + a, y + b) for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))): out.putpixel((x, y), (5, 6, 7, 255))
        return out


def helmet(p):
    p.poly([(15, 3), (11, 4), (8, 7), (6, 11), (6, 24), (9, 27), (15, 28)], M)
    p.line([(11, 5), (8, 8), (7, 12), (7, 23)], L)
    p.rect(14, 3, 15, 13, L)
    p.rect(9, 14, 15, 16, K); p.rect(14, 14, 15, 25, K)
    p.line([(8, 12), (15, 12)], D)
    p.dots([(10, 20), (12, 20), (10, 23), (12, 23)], K)
    p.mirror()
    p.rect(24, 9, 25, 24, D); p.line([(20, 4), (23, 7)], D)


def cape(p):
    p.poly([(11, 5), (20, 5), (25, 8), (27, 13), (29, 26), (25, 25), (21, 28), (16, 26), (10, 28), (6, 25), (2, 26), (4, 13), (6, 8)], M)
    p.line([(7, 9), (5, 14), (4, 24)], L); p.line([(13, 13), (12, 20), (12, 26)], L); p.line([(20, 13), (21, 20), (22, 26)], L)
    p.line([(9, 13), (8, 19), (8, 25)], D, 2); p.line([(16, 14), (17, 20), (17, 25)], D, 2); p.line([(24, 12), (25, 18), (26, 24)], D, 2)
    p.poly([(10, 3), (21, 3), (24, 8), (18, 11), (13, 11), (7, 8)], L)
    p.poly([(12, 3), (19, 3), (18, 7), (13, 7)], K)
    p.line([(9, 9), (13, 12), (18, 12), (22, 9)], K)
    p.rect(14, 9, 17, 12, K); p.rect(15, 10, 16, 11, L)


def body(p):
    p.poly([(11, 4), (6, 5), (3, 8), (3, 13), (8, 14), (8, 19), (9, 22), (8, 27), (15, 28), (15, 8), (13, 7)], M)
    p.poly([(9, 5), (6, 6), (4, 8), (4, 12), (7, 13), (9, 9)], L)
    p.line([(9, 9), (8, 13)], K)
    p.line([(10, 10), (10, 15), (12, 17)], L)
    p.line([(10, 18), (15, 19)], D)
    p.line([(9, 22), (15, 23)], K)
    p.mirror()
    p.line([(15, 9), (15, 21)], L); p.line([(16, 9), (16, 21)], D)
    p.line([(21, 11), (21, 16), (19, 18)], D); p.rect(26, 8, 28, 12, M)


def belt(p):
    p.poly([(1, 10), (9, 11), (22, 11), (30, 10), (30, 20), (22, 21), (9, 21), (1, 20)], M)
    p.line([(1, 10), (9, 11), (22, 11), (30, 10)], L); p.line([(1, 20), (9, 21), (22, 21), (30, 20)], D)
    p.rect(3, 15, 4, 16, K); p.rect(6, 15, 7, 16, K); p.rect(24, 15, 25, 16, K); p.rect(27, 15, 28, 16, K)
    p.rect(9, 7, 22, 24, K)
    p.rect(10, 8, 21, 23, L); p.rect(12, 10, 19, 21, K); p.rect(12, 12, 19, 19, D)
    p.rect(20, 9, 21, 23, D); p.rect(11, 22, 21, 23, D)
    p.rect(12, 15, 18, 16, L); p.line([(12, 17), (18, 17)], K); p.line([(12, 14), (18, 14)], K)


def pants(p):
    p.poly([(8, 4), (15, 4), (15, 13), (14, 14), (13, 28), (6, 28), (6, 14), (7, 8)], M)
    p.rect(8, 4, 15, 6, L); p.line([(8, 7), (15, 7)], K)
    p.line([(8, 9), (7, 15), (7, 27)], L)
    p.line([(12, 15), (12, 27)], D)
    p.line([(6, 18), (13, 18)], K); p.line([(8, 20), (11, 20)], L)
    p.mirror()
    p.line([(15, 8), (15, 12)], D); p.rect(14, 4, 17, 6, D)
    p.line([(24, 15), (24, 27)], D); p.line([(19, 15), (19, 27)], M)


def boots(p):
    def one(x, y, lit):
        p.poly([(x, y), (x + 8, y), (x + 8, y + 12), (x + 14, y + 15), (x + 15, y + 18), (x + 15, y + 20), (x, y + 20)], M if lit else D)
        if lit:
            p.line([(x + 1, y + 4), (x + 1, y + 17)], L); p.line([(x + 9, y + 13), (x + 13, y + 15)], L)
            p.line([(x + 7, y + 4), (x + 7, y + 12)], D)
        p.rect(x - 1, y, x + 9, y + 2, L if lit else M)
        p.line([(x - 1, y + 3), (x + 9, y + 3)], K)
        p.line([(x, y + 19), (x + 15, y + 19)], K)
        p.rect(x, y + 20, x + 15, y + 21, D)
    one(14, 3, False)
    p.poly([(4, 6), (15, 6), (15, 18), (21, 21), (22, 28), (4, 28)], K)
    one(5, 7, True)


def necklace(p):
    pts = [(5, 4), (5, 9), (7, 14), (11, 18), (15, 20)]
    p.line(pts, M, 2)
    for i, (x, y) in enumerate([(5, 4), (5, 8), (6, 12), (9, 16), (13, 19)]): p.rect(x, y, x + 1, y + 1, L)
    p.mirror()
    p.poly([(15, 19), (16, 19), (20, 23), (16, 29), (15, 29), (11, 23)], M)
    p.poly([(15, 20), (12, 23), (15, 23)], L); p.poly([(16, 24), (19, 24), (16, 28)], D)


def earrings(p):
    p.oval(5, 3, 12, 10, L); p.oval(7, 5, 10, 8, 0); p.rect(4, 6, 6, 11, 0)
    p.rect(8, 10, 9, 13, M)
    p.poly([(8, 13), (9, 13), (13, 21), (12, 26), (9, 28), (8, 28), (5, 26), (4, 21)], M)
    p.line([(7, 17), (6, 21), (6, 24)], L, 2); p.line([(11, 20), (11, 25)], D)
    left = p.im.crop((3, 0, 16, N))
    p.im.paste(left.transpose(Image.FLIP_LEFT_RIGHT), (16, 0))
    p.im.paste(0, (0, 0, 3, N))
    p.line([(26 - 1, 18), (26 - 1, 24)], D)


def gloves(p):
    for x, y in ((9, 6), (13, 3), (17, 4), (21, 7)):
        p.rect(x, y, x + 2, 16, M); p.line([(x, y), (x, 15)], L); p.line([(x + 3, y + 1), (x + 3, 13)], K)
        p.line([(x, 10), (x + 2, 10)], D)
    p.rect(9, 14, 23, 20, M)
    p.poly([(8, 19), (3, 13), (3, 11), (5, 10), (9, 14)], M); p.line([(4, 11), (8, 16)], L)
    p.line([(10, 15), (22, 15)], L); p.line([(23, 14), (23, 20)], D)
    p.rect(10, 20, 22, 21, D)
    p.poly([(9, 22), (23, 22), (25, 28), (7, 28)], M)
    p.line([(9, 22), (23, 22)], K); p.line([(9, 23), (8, 27)], L); p.line([(7, 28), (25, 28)], L); p.line([(23, 24), (24, 27)], D)


def ring(p):
    p.oval(6, 11, 25, 29, M); p.oval(10, 15, 21, 25, 0)
    p.d.arc((6, 11, 25, 29), 120, 230, fill=L); p.d.arc((7, 12, 24, 28), 120, 230, fill=L)
    p.d.arc((6, 11, 25, 29), -40, 80, fill=D); p.d.arc((7, 12, 24, 28), -40, 80, fill=D)
    p.poly([(9, 7), (12, 3), (19, 3), (22, 7), (17, 14), (14, 14)], K)
    p.poly([(10, 7), (13, 4), (18, 4), (21, 7), (16, 13), (15, 13)], M)
    p.poly([(12, 7), (13, 5), (15, 5), (14, 7)], L); p.poly([(17, 9), (19, 9), (16, 12)], D); p.line([(11, 8), (20, 8)], L)


def ammo(p):
    for x, y in ((8, 7), (22, 7), (15, 3)):
        p.rect(x, y + 5, x + 1, y + 20, M); p.line([(x, y + 5), (x, y + 20)], L)
        p.poly([(x, y), (x + 1, y), (x + 4, y + 6), (x - 3, y + 6)], L); p.line([(x + 1, y + 2), (x + 3, y + 5)], D); p.line([(x + 1, y + 1), (x + 1, y + 6)], M)
        p.poly([(x - 3, y + 17), (x - 1, y + 15), (x - 1, y + 21), (x - 3, y + 23)], M)
        p.poly([(x + 4, y + 17), (x + 2, y + 15), (x + 2, y + 21), (x + 4, y + 23)], D)


def weapon(p):
    p.poly([(27, 3), (28, 4), (27, 9), (14, 22), (9, 17), (22, 4)], M)
    p.line([(26, 4), (22, 5), (10, 17)], L); p.line([(25, 6), (12, 19)], K); p.line([(27, 9), (14, 22)], D)
    p.line([(6, 15), (16, 25)], K, 5); p.line([(6, 15), (16, 25)], L, 2)
    p.line([(9, 22), (6, 25)], M, 3)
    p.oval(3, 24, 7, 28, L); p.dots([(6, 27), (5, 27), (6, 26)], D)


def shield(p):
    p.poly([(15, 3), (11, 5), (5, 6), (5, 15), (7, 21), (11, 26), (15, 29)], L)
    p.poly([(15, 5), (11, 7), (7, 8), (7, 15), (9, 20), (12, 24), (15, 27)], K)
    p.poly([(15, 6), (12, 8), (8, 9), (8, 15), (10, 20), (12, 23), (15, 26)], M)
    p.mirror()
    p.poly([(16, 6), (19, 8), (23, 9), (23, 15), (21, 20), (19, 23), (16, 26)], D)
    p.line([(26, 7), (26, 15), (24, 21), (20, 26)], M)
    p.oval(12, 12, 19, 19, K); p.oval(13, 13, 18, 18, L); p.dots([(17, 17), (16, 17), (17, 16)], D)


GLYPHS = dict(helmet=helmet, cape=cape, body=body, belt=belt, pants=pants, boots=boots, necklace=necklace, earrings=earrings,
              gloves=gloves, ring=ring, ammo=ammo, weapon=weapon, shield=shield)

if __name__ == '__main__':
    out = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parents[4] / 'assets/ui/iron/kit'
    out.mkdir(parents=True, exist_ok=True)
    for name, fn in GLYPHS.items():
        p = Pen(); fn(p); p.png().save(out / f'sil-{name}.png', optimize=True)
    print(len(GLYPHS), 'silhouettes ->', out)
