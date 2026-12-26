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
    'havora_gatehouse': ('town2/havora_gatehouse-b', 0),
    'havora_guild_hall': ('town2/havora_guild_hall-b', 0),
    'havora_harbor_office': ('town2/havora_harbor_office-b', 0),
    'havora_home_p01': ('town2/havora_home_p01-b', 0),
    'havora_home_p02': ('town2/havora_home_p02-b', 0),
    'havora_home_p03': ('town2/havora_home_p03-b', 0),
    'havora_home_p04': ('town2/havora_home_p04-b', 0),
    'havora_home_p05': ('town2/havora_home_p05-b', 0),
    'havora_home_p06': ('town2/havora_home_p06-b', 0),
    'havora_home_p09': ('town2/havora_home_p09-b', 0),
    'havora_home_p10': ('town2/havora_home_p10-b', 0),
    'havora_home_p11': ('town2/havora_home_p11-b', 0),
    'havora_home_p12': ('town2/havora_home_p12-b', 0),
    'havora_home_p13': ('town2/havora_home_p13-b', 0),
    'havora_home_p14': ('town2/havora_home_p14-b', 0),
    'havora_home_p15': ('town2/havora_home_p15-b', 0),
    'havora_fisher_guild': ('town4/havora_fisher_guild-c', 0),
    'havora_sewer_works': ('town2/havora_sewer_works-b', 0),
    'mill': ('town2/mill-b', 0),
    'smithy': ('town2/smithy-b', 0),
    'square_barracks': ('town2/square_barracks-b', 0),
    'square_depot': ('town2/square_depot-b', 0),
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
    row['pixellab'] = {'tool': 'generate-image-v2', 'image': note['job'], 'seed': note['seed'], 'references': ['hearth3'], 'source': f'gen-2026-12-25-town/{pick}.png'}
    if row.get('notes', '').startswith('Ported from PixelLab object'): row['notes'] = f'Redrawn on 2026-12-25 from gen-2026-12-25-town/{pick}.png by halls.py.'
    path.write_text(json.dumps(row, indent=2, ensure_ascii=False) + '\n')
    print(ident, frame.size, 'footprint', row['footprint'][0] * 32)


for ident, (pick, dx) in PICKS.items():
    if len(sys.argv) < 2 or ident in sys.argv[1:]:
        install(ident, pick, dx)
