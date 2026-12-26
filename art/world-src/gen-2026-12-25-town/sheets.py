"""THE SHEETS OF PLANTS, RIVER AND STREET THINGS, CUT APART: each drawn thing by itself, trimmed.

  python3 sheets.py <out dir>     every sheet in SHEETS -> <out>/<id>.png, and names.png to look at

Things are found as islands of drawn pixels (a few px of air joins an island's own loose leaves) and named left to right, top to bottom.
"""
import pathlib, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

HERE = pathlib.Path(__file__).parent
SHEETS = {
    'town3/trees-a': ('oak', 'birch', 'willow', 'maple'),
    'town3/trees-b': ('spruce', 'fir', 'bent_pine', 'spruce_young', 'crab_apple', 'dead_oak'),
    'town3/green-a': tuple('shrub shrub_low berries fern tallgrass bluebells daisies poppies stump stump_axe log mushrooms boulder stones rock ivy_wall'.split()),
    'town3/river-a': tuple('cattails reeds lilies river_stones river_rock driftwood roots dock rowboat fish_rack fish_trap mooring'.split()),
    'town3/street-a': tuple('lamp handcart well barrels planter signpost bench wall_low hitching firewood barrow milestone'.split()),
    'town3/loads-a': ('load_logs', 'load_ore', 'load_fish', 'load_crops', 'load_sack', 'load_crate'),
}


def islands(im, air=5, least=60):
    a = np.asarray(im)[:, :, 3] > 127
    lab, n = nd.label(nd.binary_dilation(a, iterations=air))
    out = []
    for i, box in enumerate(nd.find_objects(lab), 1):
        m = a[box] & (lab[box] == i)
        if m.sum() < least: continue
        px = np.asarray(im)[box].copy(); px[~m] = 0
        y, x = np.nonzero(m)
        out.append((box[1].start + x.min(), box[0].start + y.min(), Image.fromarray(px).crop((x.min(), y.min(), x.max() + 1, y.max() + 1))))
    rows, last = [], None
    for it in sorted(out, key=lambda t: t[1] + t[2].height / 2):
        c = it[1] + it[2].height / 2
        if last is None or c - last > 45: rows.append([])
        rows[-1].append(it); last = c
    return [im for r in rows for _, _, im in sorted(r, key=lambda t: t[0] + t[2].width / 2)]


if __name__ == '__main__':
    out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    look = Image.new('RGB', (1500, 1500), (78, 96, 58)); d = ImageDraw.Draw(look); x = y = high = 0
    for sheet, names in SHEETS.items():
        f = HERE / f'{sheet}.png'
        if not f.exists(): print('no', sheet); continue
        got = islands(Image.open(f).convert('RGBA'), least=60 if 'loads' not in sheet else 30, air=5 if 'loads' not in sheet else 2)
        print(sheet, len(got), 'of', len(names))
        for k, im in enumerate(got):
            n = names[k] if k < len(names) else f'{sheet[6:]}_{k}'
            im.save(out / f'{n}.png')
            if x + im.width > 1500: x, y, high = 0, y + high + 14, 0
            look.paste(im, (x, y + 10), im); d.text((x, y), n, fill='white'); x += im.width + 12; high = max(high, im.height)
    look.save(out / 'names.png')
