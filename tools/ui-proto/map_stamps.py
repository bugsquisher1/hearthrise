# Map stamps for H-map.html: ink-on-vellum pixel art, palette colors only (art/world/palette.json).
from PIL import Image
import json, random
P = json.load(open('/home/user/hearthrise/art/world/palette.json'))['ramps']
C = {
 'o': P['earth'][1],   # ink outline
 'O': P['earth'][0],   # deep ink
 'h': P['earth'][2],   # hatching
 'g': P['leaf'][4],    # leaf wash
 'l': P['leaf'][5],    # leaf light
 'd': P['leaf'][2],    # leaf shade
 'm': P['moss'][1],
 'M': P['moss'][0],
 'f': P['earth'][4],   # furrow
 'F': P['earth'][3],
 'r': P['cloth'][1],   # roof
 'R': P['cloth'][0],
 'w': P['bone'][1],    # wall
 'W': P['bone'][0],
 's': P['stone'][3],   # stone light
 'S': P['stone'][2],   # stone mid
 'x': P['stone'][1],
 'b': P['earth'][5],   # planks
 'B': P['earth'][3],
 'q': P['water'][1],
 'k': P['blood'][0],
}
def img(rows):
    h = len(rows); w = max(len(r) for r in rows)
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            if ch in C:
                v = C[ch]; im.putpixel((x, y), (int(v[1:3], 16), int(v[3:5], 16), int(v[5:7], 16), 255))
    return im

TREES = [
 [ # broadleaf
  "...ooo...",
  ".oogggoo.",
  ".ogllggdo",
  "oglggdgdo",
  "ogggdgddo",
  "oggdgdgdo",
  ".odgdddo.",
  "..oodoo..",
  "....o....",
  "....o....",
  "...ooo...",
 ],
 [ # tall round, shade hatched
  "...ooo...",
  "..ogggo..",
  ".oglggdo.",
  ".ogggdgo.",
  "oglgdgddo",
  "ogggdgdgo",
  "oggdgdgdo",
  ".odgdgdo.",
  "..ooooo..",
  "....o....",
  "...ooo...",
 ],
 [ # pine
  "....o....",
  "...ogo...",
  "...oldo..",
  "..oggdo..",
  "..olgdgo.",
  ".oggdgdo.",
  ".olggdgdo",
  "oggggdgdo",
  "ooooooooo",
  "....o....",
  "...ooo...",
 ],
]
HILLS = [
 [
  ".......oo.......",
  ".....oo..oo.....",
  "....o....hhoo...",
  "...o....hh.hho..",
  "..o....h.hh.hho.",
  ".o....hh.h.hh.ho",
  "o....h.h.hh.h.ho",
  "................",
 ],
 [
  "......ooo.......",
  "....oo...hoo....",
  "...o....h.hho...",
  "..o....hh.h.hoo.",
  ".o....h.hh.hh.ho",
  "o....hh.h.hh.h.o",
  ".....h.h.h.h.h..",
  "................",
 ],
 [
  "..........oooo..........",
  "........oo....hoo.......",
  "......oo.....h.hhoo.....",
  ".....o......hh.h.hho....",
  "....o......h.hh.hh.ho...",
  "...o......hh.h.hh.hhho..",
  "..o......h.hh.hh.h.hh.o.",
  ".o......hh.h.hh.hh.hh.ho",
  "o......h.hh.h.hh.h.hh.ho",
  "......h.h.hh.h.h.hh.h.h.",
  "........................",
 ],
]
FIELDS = [
 [
  "....ffffffffffffffff",
  "....................",
  "...ffffffffffffffff.",
  "....................",
  "..ffffffffffffffff..",
  "....................",
  ".ffffffffffffffff...",
  "....................",
  "ffffffffffffffff....",
 ],
 [
  "mMmMmMmMmMmMmMmM",
  "................",
  "MmMmMmMmMmMmMmMm",
  "................",
  "mMmMmMmMmMmMmMmM",
  "................",
  "MmMmMmMmMmMmMmMm",
 ],
 [
  "F...F...F...F...F.",
  ".F...F...F...F...F",
  "..F...F...F...F...",
  "...F...F...F...F..",
  "F...F...F...F...F.",
  ".F...F...F...F...F",
  "..F...F...F...F...",
 ],
]
FARM = [
 "....o..........",
 "...oro.........",
 "..orrro........",
 ".orrrrro..oo...",
 "orrrrrrro.oro..",
 ".owwwwwo.orrro.",
 ".owoowWo.owwwo.",
 ".owoowWo.owowo.",
 ".ooooooo.ooooo.",
 "o.o.o.o.o.o.o.o",
 "ooooooooooooooo",
]
MILL = [
 "...o...........",
 "..oro.....o....",
 ".orrro..o.o.o..",
 "orrrrro..ooo...",
 ".owwwo.oooOooo.",
 ".owowo...ooo...",
 ".owwWo..o.o.o..",
 ".owoowo...o....",
 ".owoowo........",
 ".ooooooqqqqqqqq",
 "qqqqqqqqqqqqqqq",
]
BRIDGE = [
 "o..........o",
 "oooooooooooo",
 "obbbbbbbbbbo",
 "oBoooooooBBo",
 "oo........oo",
 "o..........o",
]
KEEP = [
 "..........ok..........",
 "..........okk.........",
 "..........o...........",
 "........o.o.o.........",
 "........ooooo.........",
 ".o.o....owwSo....o.o..",
 ".ooo....owowo....ooo..",
 ".owo....owwSo....owo..",
 ".owoo.o.owwSo.o.oowo..",
 ".owoooooooooooooowSo..",
 ".owowwwwhwwwhwwwowSo..",
 ".owowhwwwwhwwwhwowSo..",
 ".owowwwwoOOOowwwowSo..",
 ".owowwhwoOOOowhwowSo..",
 ".owowwwwoOOOowwwowSo..",
 ".oooooooooOoooooooooo.",
 "..........O...........",
 ".........OOO..........",
]
OUT = '/home/user/hearthrise/docs/design/ui-overhaul/img/'
for i, t in enumerate(TREES): img(t).save(OUT + f'map-tree{i}.png')
def filled(rows):
    # vellum fill between the outline ends of each row, so a front hill hides the one behind it
    out = []
    for r in rows:
        idx = [i for i, ch in enumerate(r) if ch in 'oh']
        if len(idx) >= 2:
            a, b = idx[0], idx[-1]
            r = r[:a] + ''.join('W' if ch == '.' else ch for ch in r[a:b + 1]) + r[b + 1:]
        out.append(r)
    return out
for i, t in enumerate(HILLS): img(filled(t)).save(OUT + f'map-hill{i}.png')
for i, t in enumerate(FIELDS): img(t).save(OUT + f'map-field{i}.png')
img(FARM).save(OUT + 'map-farm.png'); img(MILL).save(OUT + 'map-mill.png')
img(BRIDGE).save(OUT + 'map-bridge.png'); img(KEEP).save(OUT + 'map-keep.png')

# wood masses: overlapping trees inside an ellipse, drawn back to front
def wood(name, w, h, n, seed, holes=()):
    random.seed(seed)
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    pts = []
    tries = 0
    while len(pts) < n and tries < 20000:
        tries += 1
        x = random.randint(0, w - 9); y = random.randint(0, h - 11)
        cx, cy = (x + 4.5 - w / 2) / (w / 2), (y + 5.5 - h / 2) / (h / 2)
        if cx * cx + cy * cy > 0.92: continue
        if any(hx0 <= x + 4 <= hx1 and hy0 <= y + 6 <= hy1 for hx0, hy0, hx1, hy1 in holes): continue
        if any(abs(x - a) < 5 and abs(y - b) < 5 for a, b in pts): continue
        pts.append((x, y))
    trees = [img(t) for t in TREES]
    for x, y in sorted(pts, key=lambda p: (p[1], p[0])):
        t = trees[0 if random.random() < .55 else (1 if random.random() < .6 else 2)]
        im.alpha_composite(t, (x, y))
    im.save(OUT + f'map-wood-{name}.png')
    return pts
if __name__ == '__main__':
    import sys
    # sizes chosen by genmap.py; this module only defines stamps when imported
