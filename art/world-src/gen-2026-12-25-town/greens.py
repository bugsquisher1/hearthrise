"""THE TOWN'S TREES, PLANTS, RIVER AND STREET THINGS, AND ITS GROUND TEXTURES -> art/world/townside/

  python3 greens.py        then node tools/world-art/build.mjs --set townside

SIZE: a drawn thing goes in at its own size (trees) or at half (a drawing 100 px wide of a bench a hero sits on at 50): each 2 x 2 block becomes
the palette's nearest color to its mean, its darkest pixel kept where the block holds the drawing's own outline.
"""
import json, pathlib, sys
import numpy as np
from PIL import Image
import sheets, textures

HERE = pathlib.Path(__file__).parent
OUT = HERE.parents[1] / 'world/townside'
WHOLE = ('oak', 'birch', 'willow', 'maple', 'spruce', 'fir', 'bent_pine', 'spruce_young', 'crab_apple', 'dead_oak')
FLAT = ('lilies',)
SMALL = 0.5
SIZE = {'rowboat': .75, 'dock': .75, 'well': .75, 'lamp': .67, 'boulder': .67, 'river_rock': .67}
pal = np.array(textures.pal)
TONE = {n: i for i, n in reversed(list(enumerate(textures.names)))}



def sheet_of(texture):
    return next(f'{d}/{texture}-a' for d in ('town3', 'town5') if (HERE / d / f'{texture}-a.png').exists())


def lab(sheet):
    folder, name = sheet.split('/')
    note = json.loads((HERE / folder / 'note.json').read_text())[name]
    return {'tool': 'generate-image-v2', 'name': sheet, 'image': note['job'], 'seed': note['seed']}


def palette(a, near=None):
    d = ((a[:, :, None, :].astype(float) - pal) ** 2).sum(3)
    return pal[np.argmin(d, 2)]


def shrink(im, k):
    w, h = max(1, round(im.width * k)), max(1, round(im.height * k))
    a = np.asarray(im).astype(float)
    al = a[:, :, 3:] / 255
    pre = np.dstack([a[:, :, :3] * al, al * 255])
    s = np.dstack([np.asarray(Image.fromarray(pre[:, :, c].astype(np.float32), 'F').resize((w, h), Image.BOX)) for c in range(4)])
    cover = s[:, :, 3] / 255
    on = cover > .45
    rgb = s[:, :, :3] / np.maximum(cover, .01)[:, :, None]
    # a little of the contrast averaging took away
    lum = rgb @ [.3, .59, .11]
    m = lum[on].mean() if on.any() else 0
    rgb = np.clip(rgb + (rgb - m) * .16, 0, 255)
    return Image.fromarray(np.dstack([palette(rgb), on * 255]).astype(np.uint8), 'RGBA')


def green_again(im):
    """The spruce came back near black: its own steps, on the leaf ramp."""
    a = np.array(im); l = a[:, :, :3] @ [.3, .59, .11]
    m = (a[:, :, 3] > 127) & (a[:, :, 0].astype(int) - a[:, :, 1] < 16)
    leaf = TONE['leaf']
    for lo, hi, c in ((0, 14, TONE['shadow']), (14, 26, leaf), (26, 34, leaf + 1), (34, 44, leaf + 2), (44, 60, leaf + 3), (60, 90, leaf + 4)):
        a[m & (l >= lo) & (l < hi), :3] = pal[c]
    return Image.fromarray(a)


def snap(im):
    a = np.asarray(im)
    return Image.fromarray(np.dstack([palette(a[:, :, :3]), (a[:, :, 3] > 127) * 255]).astype(np.uint8), 'RGBA')


def write(name, k, im, tree, loads, sheet):
    im = im.crop(im.getbbox())
    if name == 'bent_pine': im = im.crop((0, 0, im.width, im.height - 2))   # one root tip hung under the ones it stands on
    w, h = im.size
    foot = np.asarray(im)[h - 3:, :, 3].max(0).nonzero()[0]
    ax = int(round((foot.min() + foot.max()) / 2)) if tree else w // 2
    # the foot in the middle of its frame: a tree stands on its trunk, wherever its crown leans
    half = max(ax, w - ax)
    frame = Image.new('RGBA', (2 * half + 2, h + 1)); frame.paste(im, (half - ax + 1, 0))
    flat = name in FLAT
    id_ = name if loads else 'town_' + name
    cls = 'part' if loads else 'crown' if tree else 'decal' if flat else 'green'
    frame.save(OUT / f'{id_}.png')
    (OUT / f'{id_}.json').write_text(json.dumps({
        'id': id_, 'class': cls, 'style': 's1', 'material': 'native', 'source': f'{id_}.png', 'frame': list(frame.size),
        'anchor_px': [half + 1, h - 1], 'footprint': [1, 1],
        'anims': [{'name': 'idle', 'fps': 0, 'loop': False, 'dirs': {'s': 1}}],
        'pixellab': lab(sheet),
        'notes': 'Cut from ' + sheet + '.png by art/world-src/gen-2026-12-25-town/greens.py' + ('' if k == 1 else f', at {k} of its drawn size') + '.',
    }, indent=1) + '\n')


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    for sheet, names in sheets.SHEETS.items():
        loads = 'loads' in sheet
        got = sheets.islands(Image.open(HERE / f'{sheet}.png').convert('RGBA'), least=30 if loads else 60, air=2 if loads else 5)
        assert len(got) == len(names), (sheet, len(got))
        for name, im in zip(names, got):
            if name == 'spruce': im = green_again(im)
            tree = name in WHOLE
            raw = im
            k = 1 if tree or loads else SIZE.get(name, SMALL)
            im = snap(im) if k == 1 else shrink(im, k)
            write(name, k, im, tree, loads, sheet)
            if name == 'crab_apple': write('crab_apple_young', SMALL, shrink(raw, SMALL), tree, loads, sheet)   # low enough for a hero to stand right behind
    for name, a in textures.made():
        n = a.shape[0] // 32
        id_ = 'townside_' + name
        im = Image.fromarray(pal[a].astype(np.uint8), 'RGB').convert('RGBA'); im.save(OUT / f'{id_}.png')
        (OUT / f'{id_}.json').write_text(json.dumps({
            'id': id_, 'class': 'terrain', 'kind': 'fill', 'painted': True, 'style': 's1', 'material': 'native', 'source': f'{id_}.png', 'lower': 'painted', 'upper': 'painted',
            'cycle': [n, n], 'tiles': {'1111': [[x, y] for y in range(n) for x in range(n)]},
            'pixellab': lab(sheet_of(name)),
            'notes': f'{sheet_of(name)}.png made to repeat by textures.py; laid by src/world/core/ground-paint.js.',
        }) + '\n')
    print(len(list(OUT.glob('*.json'))), 'pieces')
