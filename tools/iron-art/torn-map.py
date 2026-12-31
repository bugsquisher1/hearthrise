#!/usr/bin/env python3
"""tools/iron-art/torn-map.py: the Torn Map's scraps (src/shell/windows/clan-map-pane.js), cut from the game's own drawn map.

  python3 tools/iron-art/torn-map.py        writes assets/ui/iron/social/torn-4.png, torn-5.png and torn-6.png, and a lower set (torn-4-low.png on) for a short screen

One sheet a count of scraps: the map in that many pieces side by side, a cell each, every cell wider than its piece by the tear's reach on both
sides, so neighbors laid with the same overlap meet edge to edge. Drawn at one image pixel to one screen pixel, like the map window's own sheets."""
import random
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
ART = ROOT / 'assets/ui/iron'
W, REACH = 756, 12   # REACH: how far a tear wanders
FORMS = (('', 176, 104, 92), ('-low', 118, 50, 122))   # a form: its height, the drawing's height (the clue is under it on bare paper), and where the drawing starts
LIGHT, FIBER, BURN, EDGE = (236, 224, 190), (214, 190, 142), (138, 98, 58), (58, 40, 28)


def sheet_of_paper(H, INK, at):
    paper = Image.open(ART / 'map/paper.png').convert('RGB').crop((60, 420, 60 + W, 420 + H))
    land = Image.open(ART / 'map/greenhaven-m.png').convert('RGBA').crop((40, at, 40 + W, at + INK))
    dice = random.Random(11)
    px, base = land.load(), paper.load()
    for y in range(INK):
        keep = 1.0 if y < INK - 26 else (INK - y) / 26      # the drawing wears off toward the clue
        for x in range(W):
            r, g, b, a = px[x, y]
            if not a or dice.random() > keep:
                continue
            gray = (r * 3 + g * 5 + b * 2) // 10            # old ink: brown, a little of the color left
            ink = (gray * 112 // 128 + 14, gray * 92 // 128 + 8, gray * 66 // 128 + 4)
            mix = [(ink[i] * 5 + (r, g, b)[i] * 3) // 8 for i in range(3)]
            base[x, y] = tuple((mix[i] * 3 + base[x, y][i]) // 4 for i in range(3))
    return paper


def walk(dice, length, reach, step=2):
    """a ragged line: an offset for each of `length` pixels, in blocks of `step`"""
    at, out = 0, []
    for i in range(0, length, step):
        if dice.random() < .72:
            at += dice.choice((-2, -2, 2, 2, -4, 4)) if dice.random() < .5 else dice.choice((-2, 2))
        at = max(-reach + 2, min(reach - 2, at - (2 if at > reach // 2 else -2 if at < -reach // 2 else 0)))
        out += [at] * step
    return out[:length]


def cut(paper, k, form, H):
    dice = random.Random(40 + k)
    wide = W / k
    tears = [[0] * H] + [walk(dice, H, REACH) for _ in range(k - 1)] + [[0] * H]
    left = [abs(v) // 2 for v in walk(dice, H, 8)]
    right = [-(abs(v) // 2) for v in walk(dice, H, 8)]
    top = [abs(v) // 2 for v in walk(dice, W, 8)]
    foot = [H - 1 - abs(v) // 2 for v in walk(dice, W, 8)]
    cell = round(wide) + 2 * REACH
    out = Image.new('RGBA', (cell * k, H), (0, 0, 0, 0))
    src, dst = paper.load(), out.load()
    for i in range(k):
        x0 = round(i * wide)
        x1 = round((i + 1) * wide)

        def inside(x, y):
            if not (0 <= x < W and 0 <= y < H) or not top[x] <= y <= foot[x]:
                return False
            lo = left[y] if i == 0 else x0 + tears[i][y] + 2      # two pixels of dark between two scraps
            hi = W - 1 + right[y] if i == k - 1 else x1 + tears[i + 1][y] - 2
            return lo <= x <= hi

        for y in range(H):
            for x in range(max(0, x0 - REACH), min(W, x1 + REACH)):
                if not inside(x, y):
                    continue
                near = min((abs(dx) + abs(dy) for dx in range(-4, 5) for dy in range(-4, 5) if abs(dx) + abs(dy) < 5 and not inside(x + dx, y + dy)), default=9)
                torn = not inside(x - 4, y) and i > 0 or not inside(x + 4, y) and i < k - 1
                c = src[x, y]
                if near == 1:
                    c = LIGHT if torn and (y // 2 + x // 2) % 3 else EDGE if not torn else FIBER
                elif near <= 3:
                    c = FIBER if torn else BURN if (x + y) % 2 else tuple((c[j] + BURN[j]) // 2 for j in range(3))
                elif near == 4 and (x + y) % 2:
                    c = tuple((c[j] * 2 + BURN[j]) // 3 for j in range(3))
                dst[i * cell + x - x0 + REACH, y] = (*c, 255)
    # the owner's palette rule: few colors, no soft alpha
    flat = out.convert('RGB').quantize(40, dither=Image.Dither.NONE).convert('RGBA')
    flat.putalpha(out.getchannel('A'))
    # saved with those colors as its palette: the same pixels at about 40% of the size
    shades = [c for _, c in flat.getcolors(1 << 20)]
    small = Image.new('P', flat.size)
    small.putdata([shades.index(c) for c in flat.getdata()])
    small.putpalette([v for c in shades for v in c[:3]])
    small.save(ART / f'social/torn-{k}{form}.png', optimize=True, transparency=bytes(c[3] for c in shades))
    print(f'torn-{k}{form}.png', flat.size)


for form, tall, ink, at in FORMS:
    paper = sheet_of_paper(tall, ink, at)
    for count in (4, 5, 6):
        cut(paper, count, form, tall)
