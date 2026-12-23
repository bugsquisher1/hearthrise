#!/usr/bin/env python3
"""Cuts the few frames this prototype draws out of the game's own atlases into art/heroes.png, art/fx.png and art/sprites.json,
and takes the still fire out of art/square.png so the page can burn it live. Run after make-scene.mjs."""
import json, os
import numpy as np
from PIL import Image
H = os.path.dirname(os.path.abspath(__file__)); A = os.path.join(H, '../../../../assets/world/')
def atlas(n): return Image.open(A + f'atlas-{n}.png').convert('RGBA'), json.load(open(A + f'atlas-{n}.json'))['sprites']
SETS = {n: atlas(n) for n in ['heroes', 'farheroes', 'hunt-masks', 'farheroes-masks']}
WHO = ['knight', 'berserker', 'ranger', 'sorcerer', 'druid', 'dawnward', 'sweeps_coat']
CLIPS = [('idle', 's'), ('idle', 'n'), ('attack', 's'), ('walk', 's'), ('idle', 'se'), ('idle', 'sw')]
def find(k):
    for im, s in SETS.values():
        if k in s: return im, s[k]
    return None, None
cols = sum(6 if a in ('attack', 'walk') else 4 for a, _ in CLIPS)
out = Image.new('RGBA', (cols * 64, len(WHO) * 128)); meta = {'who': WHO, 'clips': {}}
x = 0
for a, d in CLIPS:
    n = 6 if a in ('attack', 'walk') else 4
    meta['clips'][a + ':' + d] = {'x': x, 'n': n, 'fps': {'attack': 10, 'walk': 8}.get(a, 5)}
    for r, w in enumerate(WHO):
        for m in (0, 1):
            im, s = find('outfit_' + w + ('_mask' if m else ''))
            if not s: continue
            fr = s['anims'][a]['dirs'].get(d) or s['anims'][a]['dirs']['s']
            for i in range(n):
                X, Y = fr[i % len(fr)]; out.paste(im.crop((X, Y, X + 64, Y + 64)), ((x + i) * 64, r * 128 + m * 64))
    x += n
out.save(os.path.join(H, 'art/heroes.png'))
im, s = atlas('hearth'); fx = Image.new('RGBA', (8 * 76, 66 * 3)); meta['fx'] = {}
for r, k in enumerate(['hearth_fire', 'hearth_flare', 'hearth_burn_sparks']):
    c = list(s[k]['anims'].values())[0]; fr = c['dirs']['s']; w, h = s[k]['frame']
    meta['fx'][k] = {'y': r * 66, 'w': w, 'h': h, 'n': len(fr), 'fps': c['fps'], 'anchor': s[k]['anchor']}
    for i, (X, Y) in enumerate(fr): fx.paste(im.crop((X, Y, X + w, Y + h)), (i * 76, r * 66))
fx.save(os.path.join(H, 'art/fx.png'))
sq = Image.open(os.path.join(H, 'art/square.png')).convert('RGBA'); S = np.asarray(sq).astype(int)[..., :3]
# where the fire stands: the frame that matches best near the mouth
best = (1e9,)
for i in range(8):
    f = np.asarray(fx.crop((i * 76, 0, i * 76 + 64, 62))).astype(int); m = f[..., 3] > 200
    for y in range(535, 580):
        for x0 in range(760, 778):
            e = np.abs(S[y:y + 62, x0:x0 + 64][m] - f[..., :3][m]).mean()
            if e < best[0]: best = (e, x0, y, i)
print('fire at', best)
gh = s['great_hearth']; g = im.crop((0, 0, 352, 448)); G = np.asarray(g).astype(int); gm = G[..., 3] > 200
b2 = (1e9,)
for y in range(290, 330):
    for x0 in range(800 - 176 - 6, 800 - 176 + 7):
        d = np.abs(S[y:y + 448:6, x0:x0 + 352:6] - G[::6, ::6, :3])[gm[::6, ::6]].mean()
        if d < b2[0]: b2 = (d, x0, y)
print('hearth at', b2)
_, fx0, fy0, _ = best; _, gx, gy = b2
box = (fx0 - 6, fy0 - 8, fx0 + 72, fy0 + 66)
sq.paste(g.crop((box[0] - gx, box[1] - gy, box[2] - gx, box[3] - gy)), box[:2]); sq.convert('RGB').quantize(256, dither=0).save(os.path.join(H, 'art/square.png'))
meta['fire'] = [int(fx0), int(fy0)]
json.dump(meta, open(os.path.join(H, 'art/sprites.json'), 'w'))
z = Image.new('RGB', (1400, 1000), (70, 70, 74)); z.paste(sq.crop((740, 500, 860, 700)).resize((480, 800), 0), (0, 0)); h = out.crop((0, 0, 14 * 64, 640)); z.paste(h, (490, 0), h); z.paste(fx, (490, 700), fx); z.save('/tmp/z.png')
