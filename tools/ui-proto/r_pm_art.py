# Small art for R-return: the ink hatch for the hours ribbon (4x4, earth ramp on transparent) and the event marks.
import json
from PIL import Image
ROOT = '/home/user/hearthrise/'
IMG = ROOT + 'docs/design/ui-overhaul/img/'
P = json.load(open(ROOT + 'art/world/palette.json'))['ramps']
hx = lambda c: tuple(int(c[i:i + 2], 16) for i in (1, 3, 5)) + (255,)
def grid(rows, cmap, name):
    h = len(rows); w = len(rows[0]); im = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    for y, r in enumerate(rows):
        for x, ch in enumerate(r):
            if ch in cmap: im.putpixel((x, y), hx(cmap[ch]))
    im.save(IMG + name)
ink = {'o': P['earth'][1], 'h': P['earth'][3], 'r': P['cloth'][1], 'b': P['blood'][0], 'g': P['leaf'][2], 'w': P['bone'][1]}
# hunting: a diagonal ink hatch, as a clerk shades a span of time
grid(["h...", ".h..", "..h.", "...h"], ink, 'r-return-hatch.png')
# walking home: a dotted span
grid(["h.", ".."], ink, 'r-return-dots.png')
# marks: a Level (a small open diamond), a find (a star), a death (a cross in red-brown), an end (a bar)
grid(["...o...", "..o.o..", ".o...o.", "o.....o", ".o...o.", "..o.o..", "...o..."], ink, 'r-return-mk-level.png')
grid(["...r...", "...r...", "rr.r.rr", "..rrr..", ".r.r.r.", "r..r..r", "...r..."], ink, 'r-return-mk-find.png')
grid(["r.....r", ".r...r.", "..r.r..", "...r...", "..r.r..", ".r...r.", "r.....r"], ink, 'r-return-mk-death.png')
grid(["ooooooo", "o.....o", "o.ooo.o", "o.ooo.o", "o.ooo.o", "o.....o", "ooooooo"], ink, 'r-return-mk-end.png')
print('ok')
