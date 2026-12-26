"""THE ORE PILE BY THE GREAT HEARTH, where the miners tip their loads (src/data/world/town/trips.js; Tyler 2026-12-26: "ore should maybe go into
like a rock pile or something"): the quarry's own rocks (art/world/common) heaped back to front, with small lumps cut from the same rocks at its foot.

  python3 ore_pile.py   -> art/world/townside/town_ore_pile.png and .json; then tools/world-art/build.mjs --set townside
"""
import json, pathlib
from PIL import Image

ART = pathlib.Path(__file__).resolve().parents[2] / 'world'
rock = {k: Image.open(ART / 'common' / f'{k}.png').convert('RGBA') for k in ('rocks', 'ore_coal_rock', 'ore_copper_rock')}
rock = {k: im.crop(im.getbbox()) for k, im in rock.items()}
W, H = 64, 52
# rock, its middle, its foot, mirrored: the top of the heap first, each row in front of the one over it
HEAP = [('ore_coal_rock', 31, 27, 0), ('rocks', 20, 35, 1), ('ore_copper_rock', 41, 36, 0), ('ore_copper_rock', 30, 42, 1),
        ('rocks', 14, 46, 0), ('ore_coal_rock', 49, 47, 1), ('rocks', 37, 49, 1), ('ore_copper_rock', 24, 50, 0)]

out = Image.new('RGBA', (W, H))
for k, x, foot, turn in HEAP:
    im = rock[k].transpose(Image.FLIP_LEFT_RIGHT) if turn else rock[k]
    out.alpha_composite(im, (max(1, min(W - 1 - im.width, x - im.width // 2)), max(1, foot - im.height)))
box = out.getbbox(); im = out.crop(box); w = im.width + 2 + im.width % 2
frame = Image.new('RGBA', (w, im.height + 2)); frame.paste(im, (1, 1))
frame.save(ART / 'townside' / 'town_ore_pile.png')
src = json.loads((ART / 'common' / 'ore_copper_rock.json').read_text())
d = {'id': 'town_ore_pile', 'class': 'fixture', 'style': 's1', 'material': 'native', 'source': 'town_ore_pile.png', 'frame': list(frame.size),
     'anchor_px': [frame.width // 2, frame.height - 2], 'footprint': [2, 1], 'anims': [{'name': 'idle', 'fps': 0, 'loop': False, 'dirs': {'s': 1}}],
     **({'pixellab': src['pixellab']} if 'pixellab' in src else {}),
     'notes': "The quarry's rocks (common/rocks, ore_coal_rock, ore_copper_rock) heaped by art/world-src/gen-2026-12-25-town/ore_pile.py."}
(ART / 'townside' / 'town_ore_pile.json').write_text(json.dumps(d, indent=1) + '\n')
print(frame.size)
