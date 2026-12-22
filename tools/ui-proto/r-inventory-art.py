# Art for the R-inventory, R-character and R-heroes prototypes (refinement pass, Dec 20).
# Every opaque pixel is a colour of art/world/palette.json. 1 image px = 1 art px. One light, top-left.
# Output: docs/design/ui-overhaul/img/r-inventory-*.png, r-character-*.png.
import json, math
from PIL import Image

R = json.load(open('/home/user/hearthrise/art/world/palette.json'))['ramps']
def c(h): h = h.lstrip('#'); return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), 255)
SH = [c(x) for x in R['shadow']]; IR = [c(x) for x in R['iron']]; STL = [c(x) for x in R['steel']]
BR = [c(x) for x in R['bronze']]; EA = [c(x) for x in R['earth']]; BO = [c(x) for x in R['bone']]
ST = [c(x) for x in R['stone']]; GO = c(R['gold'][0]); TO = [c(x) for x in R['torch']]
LF = [c(x) for x in R['leaf']]; BL = [c(x) for x in R['blood']]; FR = [c(x) for x in R['frost']]
K = SH[0]; T = (0, 0, 0, 0)
OUT = '/home/user/hearthrise/docs/design/ui-overhaul/img/'
ALLOWED = {c(h) for r in R.values() for h in r}

def save(im, name):
    for px in im.get_flattened_data() if hasattr(im,'get_flattened_data') else im.getdata():
        assert px[3] in (0, 255), name + ' partial alpha'
        assert px[3] == 0 or px in ALLOWED, name + ' off-palette ' + str(px)
    im.save(OUT + name)

def shade(p, mask, ramp):
    """ramp = (dark, face, lit, hi). Top-left light, the same rule on every shape."""
    inm = lambda x, y: (x, y) in mask
    for (x, y) in mask:
        lit1 = not inm(x - 1, y) or not inm(x, y - 1)
        dk = not inm(x + 1, y) or not inm(x, y + 1)
        col = ramp[1]
        if lit1: col = ramp[3] if not dk else ramp[2]
        elif dk: col = ramp[0]
        p[x, y] = col

def outline(p, mask, w, h):
    for (x, y) in list(mask):
        for (a, b) in ((x+1, y), (x-1, y), (x, y+1), (x, y-1)):
            if 0 <= a < w and 0 <= b < h and (a, b) not in mask and p[a, b][3] == 0:
                p[a, b] = K

def from_rows(rows, pal):
    h = len(rows); w = len(rows[0])
    im = Image.new('RGBA', (w, h), T); p = im.load()
    for y, r in enumerate(rows):
        for x, ch in enumerate(r):
            if ch in pal: p[x, y] = pal[ch]
    return im

# ---------------------------------------------------------------- pocket marks (8 art px, sit on a socket's corner)
# lock: a steel padlock, shackle lit top-left
lock = from_rows([
    '..kkkk..',
    '.kSssSk.',
    '.ks..dk.',
    'kkkkkkkk',
    'kHbbbbdk',
    'kbbkkbdk',
    'kbbbbddk',
    'kkkkkkkk'], {'k': K, 'S': STL[3], 's': STL[2], 'd': STL[0], 'H': BO[1], 'b': BR[2]})
save(lock, 'r-inventory-mark-lock.png')
# new: a small torch-lit spark (warm light rule: this is not a chased number, so it uses bone, not torch)
new = from_rows([
    '..k..',
    '.kBk.',
    'kBbBk',
    '.kBk.',
    '..k..'], {'k': K, 'B': BO[1], 'b': BO[0]})
save(new, 'r-inventory-mark-new.png')
# deposit: a small chest (Storage)
dep = from_rows([
    '.kkkkkk.',
    'kHlllllk',
    'kleeeeek',
    'kkkGkkkk',
    'kleeGeek',
    'kleeeedk',
    'kdddddd k'.replace(' ', ''),
    'kkkkkkkk'], {'k': K, 'H': EA[6], 'l': EA[5], 'e': EA[4], 'd': EA[2], 'G': BR[3]})
save(dep, 'r-inventory-mark-deposit.png')
# sell: a coin with a struck rim
sell = from_rows([
    '.kkkkk.',
    'kHGGGbk',
    'kGGbGbk',
    'kGbGGbk',
    'kGGbGbk',
    'kbbbbbk',
    '.kkkkk.'], {'k': K, 'H': BO[1], 'G': GO, 'b': BR[2]})
save(sell, 'r-inventory-mark-sell.png')
# don't pick up: a struck-through ring in loss red (shape cue first, colour second)
ign = from_rows([
    '..kkkkk..',
    '.kRRRRRk.',
    'kRRvvvRRk',
    'kRvvvRRRk',
    'kRvvRRvRk',
    'kRRRvvvRk',
    'kRRvvvRRk',
    '.kRRRRRk.',
    '..kkkkk..'], {'k': K, 'R': BL[1], 'v': SH[1]})
save(ign, 'r-inventory-mark-ignore.png')
# trait: a brass lozenge, marks a Rare piece that carries Traits
trait = from_rows([
    '...k...',
    '..kHk..',
    '.kHGbk.',
    'kHGGGbk',
    '.kGGbk.',
    '..kbk..',
    '...k...'], {'k': K, 'H': BO[1], 'G': BR[3], 'b': BR[1]})
save(trait, 'r-inventory-mark-trait.png')

# ---------------------------------------------------------------- the hero's portrait niche (R-character): an arched recess cut
# into the charcoal wall, lit from the top left, 9-slice with the arch in the top slice. 64 x 96, slice top 28, sides 8, bottom 10.
W, H = 64, 96
RA = W / 2
cx = W / 2 - .5
def inside(x, y, inset):
    # a round arch the width of the niche, straight sides, flat bottom
    if x < inset or x > W - 1 - inset or y > H - 1 - inset or y < inset: return False
    if y < RA:
        dx = x - cx; dy = y - RA + .5
        return dx * dx + dy * dy <= (RA - inset) ** 2
    return True
niche = Image.new('RGBA', (W, H), T); p = niche.load()
for y in range(H):
    for x in range(W):
        if not inside(x, y, 0): continue
        if not inside(x, y, 4):
            o1 = not inside(x - 1, y, 0) or not inside(x, y - 1, 0)
            o2 = not inside(x + 1, y, 0) or not inside(x, y + 1, 0)
            i1 = not inside(x + 1, y, 4) and inside(x + 1, y, 0) or not inside(x, y + 1, 4) and inside(x, y + 1, 0)
            if o1: col = IR[3]
            elif o2: col = K
            else:
                # the cut's inner wall: the wall nearest the light is in its own shadow, the far wall catches the light
                far = x > cx and y >= RA * .5
                col = IR[2] if far else IR[0]
                if not inside(x, y, 2): col = IR[1]
            p[x, y] = col
        else:
            sh = (not inside(x - 2, y, 4)) or (not inside(x, y - 2, 4))
            p[x, y] = SH[0] if sh else SH[1]
            if y >= H - 12 and not sh: p[x, y] = SH[2]
            if y == H - 13 and inside(x, y, 6): p[x, y] = SH[3]
save(niche, 'r-character-niche.png')

# ---------------------------------------------------------------- the trophy mount (R-character): an oak shield board a head is
# hung on, 40 x 44, with a brass pin at the top.
TW, TH = 40, 44
mt = Image.new('RGBA', (TW, TH), T); p = mt.load()
mask = set()
for y in range(2, TH - 1):
    for x in range(2, TW - 2):
        # a heater-shield board: straight top, curved point at the bottom
        if y < 26: mask.add((x, y))
        else:
            half = (TW - 4) / 2 * math.sqrt(max(0, 1 - ((y - 26) / (TH - 27)) ** 2))
            if abs(x - (TW - 1) / 2) <= half: mask.add((x, y))
shade(p, mask, (EA[1], EA[3], EA[4], EA[5]))
# grain: two quiet lines, shaded by the same light
for (x, y) in mask:
    if y in (12, 27) and p[x, y] == EA[3] and x % 7: p[x, y] = EA[2]
outline(p, mask, TW, TH)
# brass pin
for (x, y, col) in [(19, 4, BR[3]), (20, 4, BR[2]), (19, 5, BR[2]), (20, 5, BR[1])]: p[x, y] = col
save(mt, 'r-character-mount.png')
# an empty mount (not yet earned): the same board, unlit iron, no pin
mt2 = Image.new('RGBA', (TW, TH), T); p = mt2.load()
shade(p, mask, (SH[1], SH[2], SH[3], IR[1]))
outline(p, mask, TW, TH)
save(mt2, 'r-character-mount-empty.png')

# ---------------------------------------------------------------- the brass nameplate (R-character): 9-slice 24 x 12, slice 4.
NW, NH = 24, 12
nm = Image.new('RGBA', (NW, NH), T); p = nm.load()
mask = {(x, y) for x in range(NW) for y in range(NH) if not ((x in (0, NW-1)) and (y in (0, NH-1)))}
shade(p, mask, (BR[0], BR[1], BR[2], BR[3]))
# inner field one step down, so the plate reads as a cast frame around a face
for x in range(3, NW - 3):
    for y in range(3, NH - 3): p[x, y] = BR[1]
for x in range(3, NW - 3): p[x, 3] = BR[0]
for y in range(3, NH - 3): p[3, y] = BR[0]
# two brass screw heads
for (x, y) in [(1, NH // 2 - 1)]: pass
save(nm, 'r-character-nameplate.png')

# ---------------------------------------------------------------- the berth's ground tag (R-heroes): a small steel tab pinned to the
# card that says where a hero is. 9-slice 16 x 10, slice 3. Steel for hunting, iron for town.
for name, ramp in [('hunt', (STL[0], STL[1], STL[2], STL[3])), ('town', (IR[0], IR[1], IR[2], IR[3])), ('work', (EA[2], EA[3], EA[4], EA[5]))]:
    tg = Image.new('RGBA', (16, 10), T); p = tg.load()
    mask = {(x, y) for x in range(16) for y in range(10)}
    shade(p, mask, ramp)
    for x in range(2, 14):
        for y in range(2, 8): p[x, y] = SH[1]
    for x in range(2, 14): p[x, 2] = K
    for y in range(2, 8): p[2, y] = K
    save(tg, 'r-heroes-tag-' + name + '.png')
print('ok')

# ---------------------------------------------------------------- in-flight lanes (Dec 21): use glyphs for the hover's use banner
# lane/item-tip-uses: a material's main use is a banner on its card and a band on its pocket. The glyph keeps the use readable without
# its colour. 9 art px, outlined, lit top-left. Mithril, earth, leaf, venom and blood stand in for the lane's off-palette colours.
MI = [c(x) for x in R['mithril']]; SK = [c(x) for x in R['skin']]; VE = c(R['venom'][0])
glyphs = {
  # Great Hearth: a flame on a log
  'hearth': (['....k....', '...kHk...', '..kHEk...', '..kHEEk..', '.kHEEEk..', '.kEEEdk..', 'kkkkkkkkk', 'kbbbbbbdk', 'kkkkkkkkk'],
             {'k': K, 'H': EA[6], 'E': EA[5], 'd': EA[3], 'b': EA[2]}),
  # House: a gabled house
  'house': (['....k....', '...kHk...', '..kHlek..', '.kHlleek.', 'kkkkkkkkk', '.kllkkek.', '.kllkdek.', '.kddkddk.', '.kkkkkkk.'],
            {'k': K, 'H': EA[5], 'l': EA[4], 'e': EA[3], 'd': EA[2]}),
  # Carry over: a four-point spark
  'carry': (['....k....', '...kHk...', '...kHk...', '.kkHHmkk.', 'kHHHHmmmk', '.kkmmmkk.', '...kmk...', '...kmk...', '....k....'],
            {'k': K, 'H': MI[3], 'm': MI[2]}),
  # a trade's job: a hammer
  'craft': (['.kkkkkk..', 'kHsssssk.', 'kssssdsk.', '.kkkkkdk.', '....kbk..', '....kbk..', '....kbk..', '....kbk..', '....kkk..'],
            {'k': K, 'H': STL[3], 's': STL[2], 'd': STL[0], 'b': EA[4]}),
  # Cooking: a pot over a flame
  'cook': (['.........', 'kkkkkkkkk', 'kHsssssdk', '.kssssdk.', '.kssssdk.', '..kkkkk..', '..kEkEk..', '...kEk...', '...kkk...'],
           {'k': K, 'H': IR[3], 's': IR[2], 'd': IR[0], 'E': BL[1]}),
  # Sealed cache: a wax seal on a strap
  'cache': (['...kkk...', '..kHRRk..', '.kHRRRrk.', 'kkRRvRrkk', 'kbkRRRkbk', 'kbkrrrkbk', '.k.kkk.k.', '.........', '.........'],
            {'k': K, 'H': SK[1], 'R': BL[1], 'r': BL[0], 'v': SH[1], 'b': EA[4]}),
  # Sell: a coin stack
  'sell': (['..kkkkk..', '.kHGGGbk.', '..kkkkk..', '.kHGGGbk.', '..kkkkk..', '.kHGGGbk.', '..kkkkk..', '.kGGGbbk.', '..kkkkk..'],
           {'k': K, 'H': BO[1], 'G': GO, 'b': BR[2]}),
}
for name, (rows, pal) in glyphs.items():
    save(from_rows(rows, pal), 'r-inventory-use-' + name + '.png')
# a "Give to" hand-off: two hands passing a bundle (the item menu's Give to <hero>, an Introduced verb, GAMEPLAY-LEDGER M-items-1)
give = from_rows([
    '.....k...', '.....kk..', 'kkkkkkHk.', 'kHHHHHbbk', 'kbbbbbbk.', 'kkkkkkbk.', '.....kk..', '.....k...'],
    {'k': K, 'H': BO[1], 'b': BO[0]})
save(give, 'r-inventory-mark-give.png')
# a cache's gold find (lane/cache-picks: the coin offer), a 32 px pile of struck coins on the item grid, lit top-left
im = Image.new('RGBA', (32, 32), T); p = im.load()
def coin(cx, cy, rx=6, ry=3, h=2):
    face = {(x, y) for x in range(cx - rx, cx + rx + 1) for y in range(cy - ry, cy + ry + 1)
            if ((x - cx) / (rx + .5)) ** 2 + ((y - cy) / (ry + .5)) ** 2 <= 1}
    side = {(x, y + d) for (x, y) in face for d in range(1, h + 1)} - face
    for (x, y) in side: p[x, y] = BR[2] if x < cx else BR[1]
    shade(p, face, (BR[2], GO, BO[1], BO[1]))
    for (x, y) in face:
        if (x - cx) ** 2 / 9 + (y - cy) ** 2 <= 1 and (x, y) != (cx, cy): p[x, y] = BR[3] if x <= cx else GO
for (cx, cy) in ((9, 22), (22, 22), (15, 25), (9, 18), (22, 18), (15, 21), (12, 14), (19, 14), (15, 16), (15, 10), (17, 6)):
    coin(cx, cy)
outline(p, {(x, y) for x in range(32) for y in range(32) if p[x, y][3]}, 32, 32)
save(im, 'r-inventory-coin-pile.png')
