# Art for R-work, R-market and R-bestiary (refinement pass, Dec 20).
# Every opaque pixel is a colour of art/world/palette.json. 1 image px = 1 art px, shown at whole scales only.
# Output: docs/design/ui-overhaul/img/r-work-*.png, r-market-*.png, r-bestiary-*.png
#   r-work-woodcutting.png, r-work-artificing.png  16x16 trade emblems, same hand as work_emblems.py (the two trades it lacked)
#   r-work-rail.png      16x12 tile, repeat-x: the oak tool rail the trade emblems hang from, a peg every 16 px
#   r-market-beam.png    40x20: the weighmaster's brass balance, the Weighhouse's mark
#   r-market-tick-*.png  5x9 brass/iron/ink markers for the price beam on the Sell form
#   r-bestiary-<id>.png  the creature as the world draws it: first idle frame facing south-west, cropped from its world atlas
#   r-bestiary-<id>-ink.png  the same frame drawn in ink on paper: a page for a creature the company has not slain yet
#   r-bestiary-gutter.png  12x8 tile, repeat-y: the book's gutter between the two pages (stepped ink bands, no gradient)
import json
from PIL import Image
P = json.load(open('/home/user/hearthrise/art/world/palette.json'))['ramps']
def c(h): h = h.lstrip('#'); return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), 255)
ALLOWED = {c(h) for r in P.values() for h in r}
OUT = '/home/user/hearthrise/docs/design/ui-overhaul/img/'
W = '/home/user/hearthrise/assets/world/'
T = (0, 0, 0, 0)

def save(im, name):
    for px in im.getdata():
        assert px[3] in (0, 255), name + ' has partial alpha'
        assert px[3] == 0 or px in ALLOWED, name + ' off-palette ' + str(px)
    im.save(OUT + name)

C = {'o': P['shadow'][0], 'i': P['iron'][1], 'I': P['iron'][2], 'L': P['iron'][3], 'b': P['bronze'][1], 'B': P['bronze'][2], 'H': P['bronze'][3],
     'e': P['earth'][2], 'E': P['earth'][4], 'F': P['earth'][5], 'n': P['earth'][3], 'g': P['leaf'][3], 'G': P['leaf'][5],
     's': P['steel'][1], 'S': P['steel'][2], 'Z': P['steel'][3], 'm': P['mithril'][2], 'M': P['mithril'][3], 'k': P['bone'][1], 'f': P['frost'][0]}
def draw(rows):
    im = Image.new('RGBA', (len(rows[0]), len(rows)), T)
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            if ch in C: im.putpixel((x, y), c(C[ch]))
    return im

# ---------------------------------------------------------------- trade emblems the H-work set lacked
save(draw([
 "................",
 "..........oo....",
 ".........oLSo...",
 "........oLSSso..",
 ".......oLSSsoo..",
 "......ooSsoo....",
 ".....oEoooo.....",
 "....oFEo........",
 "...oFEo.........",
 "..oFEo..oooooo..",
 ".oFEo..onFFFFno.",
 ".oEo..onFeeeeFno",
 "..o...oneeeeeeno",
 "......onFeeeeFno",
 ".......onnnnnno.",
 "................"]), 'r-work-woodcutting.png')
save(draw([
 "................",
 "......oooo......",
 ".....oHHBBo.....",
 "....oHBbbBBo....",
 "....oBbmMbBo....",
 "....oBbmmbBo....",
 ".....oBbbBo.....",
 "......oBBo......",
 ".......oo.......",
 "..........ooo...",
 ".........oLSo...",
 "........oLSo....",
 ".......oLSo.....",
 "......oEEo......",
 ".....oEno.......",
 "......o........."]), 'r-work-artificing.png')

# ---------------------------------------------------------------- the oak tool rail (repeat-x), peg every 16 px
rail = Image.new('RGBA', (16, 12), T)
E = [c(x) for x in P['earth']]; SH = [c(x) for x in P['shadow']]; BR = [c(x) for x in P['bronze']]; IR = [c(x) for x in P['iron']]
for x in range(16):
    rail.putpixel((x, 2), SH[0]); rail.putpixel((x, 3), E[5]); rail.putpixel((x, 4), E[4])
    for y in (5, 6, 7): rail.putpixel((x, y), E[3] if (x * 7 + y * 3) % 11 else E[2])
    rail.putpixel((x, 8), E[2]); rail.putpixel((x, 9), SH[0]); rail.putpixel((x, 10), SH[1])
# grain strokes
for x in (3, 4, 5, 11, 12): rail.putpixel((x, 6), E[2])
# the peg: an iron pin driven through the rail, lit top-left
for (x, y, col) in [(7, 0, SH[0]), (8, 0, SH[0]), (6, 1, SH[0]), (7, 1, IR[3]), (8, 1, IR[2]), (9, 1, SH[0]),
                    (7, 2, IR[2]), (8, 2, IR[1]), (7, 3, IR[1]), (8, 3, IR[0])]:
    rail.putpixel((x, y), col)
save(rail, 'r-work-rail.png')

# ---------------------------------------------------------------- the Weighhouse balance (40x20)
beam = draw([
 "........................................",
 "...................oo...................",
 "..................oHHo..................",
 "..................oHBo..................",
 ".oooooooooooooooooHHBBooooooooooooooooo.",
 "oHHHHHHHHHHHHHHHHHHBBBBBBBBBBBBBBBBBBBbo",
 ".ooooooooooooooooooBBoooooooooooooooooo.",
 "..o.....o.........oBbo.........o.....o..",
 "...o...o..........oBbo..........o...o...",
 "....o.o...........oBbo...........o.o....",
 "....o.o...........oBbo...........o.o....",
 "..oooooooo........oBbo........oooooooo..",
 ".oHHHHHHHbo.......oBbo.......oHHHHHHHbo.",
 "..oBBBBBbo........oBbo........oBBBBBbo..",
 "...oooooo.........oBbo.........oooooo...",
 "..................oBbo..................",
 "................ooBBbboo................",
 "...............oHBBBBbbo................",
 "..............oooooooooooo..............",
 "........................................"])
save(beam, 'r-market-beam.png')
# price beam ticks: brass (your ask), iron (lowest now), ink (the shop's bid)
for name, ramp in (('brass', BR), ('iron', IR), ('bone', [c(P['earth'][2]), c(P['bone'][0]), c(P['bone'][1]), c(P['bone'][1])])):
    t = Image.new('RGBA', (5, 9), T)
    pts = ["ooooo", "o312o", ".o1o.", "..o..", "..o..", "..o..", "..o..", "..o..", "..o.."]
    for y, row in enumerate(pts):
        for x, ch in enumerate(row):
            if ch == 'o': t.putpixel((x, y), SH[0])
            elif ch in '123': t.putpixel((x, y), ramp[int(ch)])
    save(t, 'r-market-tick-' + name + '.png')

# ---------------------------------------------------------------- the book's gutter (repeat-y), stepped bands
g = Image.new('RGBA', (12, 8), T)
bands = [E[5], E[5], E[4], E[4], E[3], E[1], E[1], E[3], E[4], E[4], E[5], E[5]]
for x, col in enumerate(bands):
    for y in range(8): g.putpixel((x, y), col)
for y in (1, 5): g.putpixel((5, y), E[0]); g.putpixel((6, y), E[0])   # the binding thread
save(g, 'r-bestiary-gutter.png')

# ---------------------------------------------------------------- creatures from the world atlases
ATLAS = {'gray_whelp': 'forest', 'gray_wolf': 'forest', 'briarcoat_wolf': 'forest', 'dire_gray': 'forest', 'grayjaw': 'forest',
         'barrow_pikeman': 'muster', 'cairn_wight': 'muster', 'barrow_knight': 'muster', 'drain_rat': 'sewer', 'rat_king': 'hunt'}
INK = [c(P['earth'][0]), c(P['earth'][1]), c(P['earth'][2]), c(P['earth'][3])]
def lum(p): return 0.3 * p[0] + 0.59 * p[1] + 0.11 * p[2]
for mid, aset in ATLAS.items():
    d = json.load(open(W + 'atlas-' + aset + '.json'))
    s = d['sprites'][mid]; fw, fh = s['frame']
    dirs = s['anims']['idle']['dirs']
    x, y = (dirs.get('sw') or dirs['s'])[0][:2]
    sheet = Image.open(W + d['image']).convert('RGBA')
    fr = sheet.crop((x, y, x + fw, y + fh))
    fr = Image.eval(fr, lambda v: v)  # copy
    px = fr.load()
    for yy in range(fh):
        for xx in range(fw):
            if px[xx, yy][3] < 128: px[xx, yy] = T
            else: px[xx, yy] = px[xx, yy][:3] + (255,)
    bb = fr.getbbox(); fr = fr.crop(bb)
    ok = all(p[3] == 0 or p in ALLOWED for p in fr.getdata())
    if not ok:  # snap to the nearest palette colour (world art should already be on it)
        al = list(ALLOWED)
        fr.putdata([p if p[3] == 0 else min(al, key=lambda q: sum((q[i] - p[i]) ** 2 for i in range(3))) for p in fr.getdata()])
    save(fr, 'r-bestiary-' + mid + '.png')
    # ink: four tones by luminance, outline kept darkest, a hatch every other row in the mid tone
    ink = Image.new('RGBA', fr.size, T); ip = ink.load(); fp = fr.load()
    for yy in range(fr.height):
        for xx in range(fr.width):
            p = fp[xx, yy]
            if p[3] == 0: continue
            edge = any(not (0 <= xx + dx < fr.width and 0 <= yy + dy < fr.height) or fp[xx + dx, yy + dy][3] == 0 for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))
            L = lum(p)
            if edge or L < 50: ip[xx, yy] = INK[0]
            elif L < 95: ip[xx, yy] = INK[1] if (xx + yy) % 2 else INK[2]
            elif L < 150: ip[xx, yy] = INK[2] if yy % 2 else T
            else: ip[xx, yy] = T
    save(ink, 'r-bestiary-' + mid + '-ink.png')
print('ok')

# ---------------------------------------------------------------- heroes, cropped to their figure (shown at 2x in the Work stations)
for hero, f in (('aldric', 'berserker'), ('brannoc', 'knight'), ('maela', 'druid'), ('tamsin', 'ranger')):
    im = Image.open(OUT + 'hero-' + f + '.png').convert('RGBA')
    im = im.crop(im.getbbox())
    save(im, 'r-work-hero-' + hero + '.png')
    print(hero, im.size)

# ---------------------------------------------------------------- monster heads in ink, for the index rows of creatures not slain yet
import glob, os
for fpath in glob.glob('/home/user/hearthrise/assets/icons-bundle/pixel/heads/*.png'):
    hid = os.path.basename(fpath)[:-4]
    if hid not in ('grayjaw', 'rat_king', 'drain_rat', 'sump_slime', 'kobold_tosher', 'culvert_bat', 'cistern_spider', 'granary_rat', 'barn_spider',
                   'barn_wasp', 'orchard_boar', 'turncoat', 'captain_hask', 'muster_knight', 'barrow_knight', 'coldwell', 'color_sergeant', 'bannerman',
                   'charred_pikeman', 'stoker', 'lurcher', 'pyre_wraith', 'provost', 'bargeman', 'sleet_sprite'):
        continue
    fr = Image.open(fpath).convert('RGBA'); fp = fr.load()
    ink = Image.new('RGBA', fr.size, T); ip = ink.load()
    for yy in range(fr.height):
        for xx in range(fr.width):
            p = fp[xx, yy]
            if p[3] < 128: continue
            edge = any(not (0 <= xx + dx < fr.width and 0 <= yy + dy < fr.height) or fp[xx + dx, yy + dy][3] < 128 for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))
            L = lum(p)
            if edge or L < 50: ip[xx, yy] = INK[0]
            elif L < 95: ip[xx, yy] = INK[1] if (xx + yy) % 2 else INK[2]
            elif L < 150: ip[xx, yy] = INK[2] if yy % 2 else T
    save(ink, 'r-bestiary-head-' + hid + '-ink.png')
print('ok2')
