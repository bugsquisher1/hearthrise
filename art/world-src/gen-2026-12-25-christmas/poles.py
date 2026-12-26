# poles.py : after still.py laid the scythe turns: the blade set right on the side view, and the scythe's bare pole (turn/<who>-scythe-pole/) the chain pull is drawn from.
# CUT: who -> facing -> boxes (x0, y0, x1, y1) that are the blade alone, taken out whole. Safe to run again.
import os
from PIL import Image
from still import snap, specks, H
F = {'s': 'south', 'se': 'south-east', 'e': 'east', 'ne': 'north-east', 'n': 'north', 'nw': 'north-west', 'sw': 'south-west'}
CUT = {
    'santa': {'s': [(17, 0, 64, 16)], 'se': [(23, 0, 64, 15)], 'e': [(35, 0, 64, 17), (0, 0, 30, 17), (44, 0, 64, 26)], 'ne': [(0, 0, 43, 15)], 'n': [(0, 0, 46, 15)], 'nw': [(0, 0, 41, 16)], 'sw': [(21, 0, 64, 16)]},
    'krampus': {'s': [(15, 0, 64, 12), (43, 0, 64, 15)], 'se': [(18, 0, 64, 12)], 'e': [(0, 0, 24, 22)], 'ne': [(0, 0, 46, 11), (0, 0, 18, 15)], 'n': [(0, 0, 48, 11), (0, 0, 21, 17)], 'nw': [(0, 0, 44, 10), (0, 0, 28, 14)], 'sw': [(19, 0, 64, 8), (31, 0, 64, 11), (41, 0, 64, 16)]},
    'snowman': {'s': [(20, 0, 64, 14), (44, 0, 64, 18)], 'se': [(23, 0, 64, 14), (38, 0, 64, 17)], 'e': [(35, 0, 64, 14), (45, 0, 64, 22), (0, 0, 29, 11)], 'ne': [(0, 0, 44, 14), (0, 0, 22, 19)], 'n': [(0, 0, 47, 14), (0, 0, 21, 19)], 'nw': [(0, 0, 43, 14), (0, 0, 23, 20)], 'sw': [(20, 0, 64, 14), (45, 0, 64, 18)]},
}
clear = lambda im, box: im.paste((0, 0, 0, 0), box)
at = lambda who, d, f: os.path.join(H, 'turn', f'{who}-{d}', F[f] + '.png')
for who, cuts in CUT.items():
    os.makedirs(os.path.join(H, 'turn', who + '-scythe-pole'), exist_ok=True)
    if who == 'krampus':  # his side view held the blade behind him: it leads, taken from his front view
        im = snap(os.path.join(H, 'raw/krampus/rot-scythe-41/east.png'), who); clear(im, (0, 0, 24, 22)); bare = im.copy()
        blade = Image.open(at(who, 'scythe', 's')).crop((9, 0, 46, 14)); im.alpha_composite(blade, (24, 4)); specks(im, 14).save(at(who, 'scythe', 'e'))
    if who == 'santa':  # the drawn blade ran both ways from the pole: only the leading half stays
        im = snap(os.path.join(H, 'raw/santa/scythe-east-61/0.png'), who); clear(im, (0, 0, 30, 14)); im.save(at(who, 'scythe', 'e'))
    for f, boxes in cuts.items():
        im = bare if who == 'krampus' and f == 'e' else Image.open(at(who, 'scythe', f)).convert('RGBA')
        for b in boxes: clear(im, b)
        if who == 'krampus' and f == 'nw':
            q = im.load()
            for y in range(18):
                for x in range(43):
                    if q[x, y][3] and q[x, y][2] >= q[x, y][0] and max(q[x, y][:3]) > 60: q[x, y] = (0, 0, 0, 0)
        specks(im, 14).save(at(who, 'scythe-pole', f))
