"""Packs the art the rough Mill Cellar borrows from the game's own sheets: sheet.png + sheet.json, and the cellar's painted floor. Throwaway."""
import json, sys
from PIL import Image
R = '../../assets/world/'
OUT = sys.argv[1]
WANT = {
 'atlas-heroes': ['outfit_knight'], 'atlas-hunt': ['rat', 'rat_king', 'cistern_spider'], 'atlas-stead': ['granary_rat', 'barn_spider'],
 'atlas-delvefolk': ['cobalt_beetle'], 'atlas-wardrobe': ['outfit_harvest_reeve'],
 'atlas-vfx': ['fx_level_up', 'fx_heal_rise', 'fx_power_strike', 'fx_hold_ground', 'fx_shield_brace', 'fx_hit_physical', 'fx_melee_slash',
               'fx_loot_sparkle', 'fx_monster_death_poof', 'fx_boss_impact', 'fx_fire_rune_burst'],
 'atlas-sewer': ['barrels', 'crates', 'brazier', 'floor_grate', 'wall_torch', 'rat_nest', 'sw_rat_bones'],
 'atlas-mill': ['ladder', 'web', 'sack_stack', 'sack_pile', 'mc_flour_bin', 'mc_chewed_crate', 'mc_rat_nest', 'mc_flour_trail', 'mc_burst_sack', 'mc_spare_gear',
                'mc_sack_hook', 'mc_millers_lantern', 'mc_broken_lamp', 'grain_spill', 'straw', 'hay_bale', 'millstone', 'bone_pile', 'skull', 'support_post', 'barrel_broken', 'candle'],
}
ALLDIRS = ('fx_',)
rects, meta, imgs = [], {}, {}
def runs(rs, w):
    out = []
    for r in rs:
        x, y, n, st = r[0], r[1], (r[2] if len(r) > 2 else 1), (r[3] if len(r) > 3 else 0)
        out += [(x + i * st, y) for i in range(n)]
    return out
for a, names in WANT.items():
    j = json.load(open(R + a + '.json')); im = Image.open(R + a + '.png').convert('RGBA')
    for n in names:
        s = j['sprites'].get(n)
        if not s: print('missing', a, n); continue
        # the monsters are drawn on several sheets now and then: "sheet" says which
        fw, fh = s['frame']; m = meta[n] = {'f': [fw, fh], 'a': s['anchor'], 'an': {}}
        for an, v in s['anims'].items():
            m['an'][an] = {'fps': v['fps'], 'd': {}}
            for d, rs in v['dirs'].items():
                ids = []
                for (x, y) in runs(rs, fw):
                    k = (a, x, y, fw, fh)
                    if k not in imgs:
                        imgs[k] = len(rects); rects.append(im.crop((x, y, x + fw, y + fh)))
                    ids.append(imgs[k])
                m['an'][an]['d'][d] = ids
order = sorted(range(len(rects)), key=lambda i: -rects[i].height)
W = 1024; x = y = h = 0; pos = [None] * len(rects)
for i in order:
    r = rects[i]
    if x + r.width > W: x, y, h = 0, y + h, 0
    pos[i] = [x, y]; x += r.width; h = max(h, r.height)
sh = Image.new('RGBA', (W, y + h))
for i, r in enumerate(rects): sh.paste(r, tuple(pos[i]))
sh.quantize(255, method=Image.Quantize.FASTOCTREE).save(OUT + '/sheet.png')
json.dump({'p': pos, 's': meta}, open(OUT + '/sheet.json', 'w'), separators=(',', ':'))
j = json.load(open(R + 'atlas-mill.json')); im = Image.open(R + 'atlas-mill.png').convert('RGBA')
t = runs(j['terrain']['cellar_ground']['tiles']['1111'], 32); print(len(t), 'tiles')
v = runs(j['terrain']['cellar_floor_variety']['tiles']['1111'], 32)
g = Image.new('RGB', (24 * 32, 14 * 32))
import random; random.seed(13)
for i, (x, y) in enumerate(t[:336]): g.paste(im.crop((x, y, x + 32, y + 32)).convert('RGB'), (i % 24 * 32, i // 24 * 32))
for ty in range(4, 11):
    for tx in range(4, 20):
        x, y = random.choice(v); g.paste(im.crop((x, y, x + 32, y + 32)).convert('RGB'), (tx * 32, ty * 32))
g.save(OUT + '/floor.png'); print(sh.size, len(rects))
