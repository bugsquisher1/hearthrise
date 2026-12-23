#!/usr/bin/env python3
"""Cuts what town.html draws (Settings, Training, the Burning Tower) out of the game's atlases into art/town.png and art/town.json, and clears
the renderer's own hero and crate off art/yard.png. Run after `node make-scene.mjs yard`."""
import json, os
from PIL import Image
H = os.path.dirname(os.path.abspath(__file__)); A = os.path.join(H, '../../../../assets/world/')
SETS = {n: (Image.open(A + f'atlas-{n}.png').convert('RGBA'), json.load(open(A + f'atlas-{n}.json'))['sprites']) for n in ['heroes', 'farheroes', 'hunt', 'vfx']}
def find(k): return next((im, s[k]) for im, s in SETS.values() if k in s)
WANT = [('outfit_' + w, a, d) for w in ('knight', 'berserker', 'dawnward', 'sweeps_coat') for a, d in (('idle', 'e'), ('attack', 'e'), ('idle', 's'), ('hit', 'e'))]
WANT += [(m, a, 'w') for m in ('rat', 'rat_king') for a in ('idle', 'attack', 'hit', 'death')]
WANT += [('fx_' + f, 'play', 's') for f in ('hit_physical', 'hit_fire', 'power_strike', 'fire_rune_burst', 'frost_lance_shatter', 'heal_rise', 'boss_impact', 'level_up',
         'loot_sparkle', 'arrow_bronze', 'hit_pierce', 'wand_bolt', 'wand_bolt_impact')]
rows, meta, y, wide = [], {}, 0, 0
for k, a, d in WANT:
    im, s = find(k); c = s['anims'][a]; fr = c['dirs'].get(d) or list(c['dirs'].values())[0]; w, h = s['frame']
    meta[f'{k}:{a}:{d}' if a != 'play' else k] = {'y': y, 'w': w, 'h': h, 'n': len(fr), 'fps': c['fps'] or 8, 'anchor': s['anchor']}
    rows += [(im.crop((X, Y, X + w, Y + h)), i * w, y) for i, (X, Y) in enumerate(fr)]; y += h; wide = max(wide, len(fr) * w)
out = Image.new('RGBA', (wide, y))
for f, X, Y in rows: out.paste(f, (X, Y))
out.save(os.path.join(H, 'art/town.png')); json.dump(meta, open(os.path.join(H, 'art/town.json'), 'w'))
p = os.path.join(H, 'art/yard.png'); yd = Image.open(p).convert('RGB')
if yd.getpixel((550, 340)) != yd.getpixel((598, 340)): yd.paste(yd.crop((576, 322, 624, 404)), (528, 322))
yd.quantize(256, dither=0).save(p); print(out.size, len(meta))
