"""THE REDRAWN BUILDINGS: a chosen drawing -> art/world/<set>/<id>.png + .json, on the footprint the building already has.

  python3 art/world-src/gen-2026-12-25-town/halls.py [id ...]      then: node tools/world-art/build.mjs --set common (and havora)

The drawing's own foot goes on the footprint's south edge and its middle on the footprint's middle, so no door, wall or standing
spot moves. PICKS names the drawing; `dx` slides a drawing whose door is off its middle.
"""
import json, pathlib, sys
from PIL import Image

HERE = pathlib.Path(__file__).parent
WORLD = HERE.parents[1] / 'world'
PICKS = {
    'square_general_store': ('town1/square_general_store-a', 0),
    'square_bank': ('town1/square_bank-a', 0),
    'havora_tavern': ('town1/havora_tavern-a', 0),
}


def install(ident, pick, dx):
    path = next(WORLD.glob(f'*/{ident}.json'))
    row = json.loads(path.read_text())
    im = Image.open(HERE / f'{pick}.png').convert('RGBA')
    im = im.crop(im.getbbox())
    half = max(im.width // 2 + abs(dx), 1)
    frame = Image.new('RGBA', (half * 2, im.height))
    frame.paste(im, (half - im.width // 2 + dx, 0))
    frame.save(path.with_suffix('.png'))
    name = pick.split('/')[1]
    note = json.loads((HERE / pick.split('/')[0] / 'note.json').read_text())[name]
    row['frame'], row['anchor_px'] = list(frame.size), [half, frame.height - 1]
    row['material'] = 'native'   # drawn on the palette already
    row['pixellab'] = {'tool': 'generate-image-v2', 'job': note['job'], 'seed': note['seed'], 'references': ['hearth3'], 'source': f'gen-2026-12-25-town/{pick}.png'}
    path.write_text(json.dumps(row, indent=2, ensure_ascii=False) + '\n')
    print(ident, frame.size, 'footprint', row['footprint'][0] * 32)


for ident, (pick, dx) in PICKS.items():
    if len(sys.argv) < 2 or ident in sys.argv[1:]:
        install(ident, pick, dx)
