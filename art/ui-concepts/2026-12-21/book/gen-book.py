#!/usr/bin/env python3
"""Rebuild the Book prototype's data line and its two picture sheets from the game's data and world art.
Usage: [HR_SRC=<checkout of the release being built>] python3 gen-book.py   (writes creatures.png, items.png and the BOOK / ATLAS lines of index.html)
creatures.png holds, per creature, its idle frames facing front and four studies (side, back, attack, fallen), cropped to the body."""
import os, json, re, subprocess
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__)); repo = os.path.abspath(os.environ.get('HR_SRC') or os.path.join(here, '../../../..'))
data = json.loads(subprocess.check_output(['node', os.path.join(here, 'gen-book.mjs')]))
DIRS = ['s', 'e', 'n', 'w', 'se', 'sw', 'ne', 'nw']; world = os.path.join(repo, 'art/world')
def find(a):
    for s in sorted(os.listdir(world)):
        p = os.path.join(world, s, a + '.json')
        if os.path.exists(p) and os.path.exists(p[:-5] + '.png'): return p[:-5]
def frames(a):
    p = find(a); m = json.load(open(p + '.json')); im = Image.open(p + '.png').convert('RGBA'); rows = {}; r = 0
    for an in m['anims']:
        for d in DIRS:
            if an['dirs'].get(d) is not None: rows[an['name'] + ':' + d] = (r, an['dirs'][d]); r += 1
    fh = im.height // r; fw = im.width // max(n for _, n in rows.values())
    cut = lambda k, i: im.crop((i * fw, rows[k][0] * fh, (i + 1) * fw, (rows[k][0] + 1) * fh))
    pick = lambda *ks: next((k for k in ks if k in rows), None)
    s = pick('idle:s', 'idle:se', 'idle:e'); out = {'s': [cut(s, i) for i in range(rows[s][1])]}
    for name, ks, at in [('q', ('idle:se', 'idle:e', 'idle:s'), 0), ('e', ('idle:e', 'idle:se'), 0), ('n', ('idle:n', 'idle:ne'), 0), ('a', ('attack:e', 'attack:se', 'attack:s'), .5), ('c', ('corpse:e', 'corpse:s', 'corpse:se'), 0)]:
        k = pick(*ks)
        if k: out[name] = [cut(k, int(rows[k][1] * at))]
    return out, m['anchor_px'][1]
cells, atlas = [], {}
for a in sorted({c['art'] for c in data['creatures'].values()}):
    fr, foot = frames(a); atlas[a] = {}
    for k, ims in fr.items():
        bb = [i.getbbox() for i in ims if i.getbbox()]
        if not bb: continue
        x0, y0, x1, y1 = min(b[0] for b in bb), min(b[1] for b in bb), max(b[2] for b in bb), max(b[3] for b in bb)
        strip = Image.new('RGBA', ((x1 - x0) * len(ims), y1 - y0))
        for i, im in enumerate(ims): strip.paste(im.crop((x0, y0, x1, y1)), (i * (x1 - x0), 0))
        cells.append((a, k, strip, len(ims), y1 - foot))   # last: px of the body below the feet line
W, x, y, rh = 1024, 0, 0, 0; place = []
for a, k, st, n, sink in sorted(cells, key=lambda c: -c[2].height):
    if x + st.width > W: x, y, rh = 0, y + rh + 1, 0
    place.append((st, x, y)); atlas[a][k] = [x, y, st.width // n, st.height, n, sink]; x += st.width + 1; rh = max(rh, st.height)
sheet = Image.new('RGBA', (W, y + rh))
for st, X, Y in place: sheet.paste(st, (X, Y))
sheet.save(os.path.join(here, 'creatures.png'))
# habitat.png: four props from each ground's own map kit, drawn behind the creature as a pale sketch (back left, back right, front left, front right)
HAB = {'mill_cellar': 'mill:support_post,wasp_nest,sack_stack,barrel_broken', 'meadowbrook_thicket': 'forest:mb_hollow_oak,mb_wolf_den,mb_fern,mb_deer_bones', 'millrace_sewer': 'sewer:pipe_outflow,sw_cracked_wall,sw_broken_ladder,rat_nest',
  'wickstead': 'stead:*', 'mosslight_glade': 'glade:mg_standing_stones,mg_hunters_blind,mg_glow_mushrooms,mg_spring_pool_stones', 'bellstone_cut': 'quarry:*', 'coppercap_warrens': 'warren:cw_timber_prop,cw_helm_totem,cw_copper_pots,cw_cookfire',
  'hasks_ford': 'ford:hf_broken_cart,hf_ferry_bell,hf_barrel_raft,hf_driftwood_pile', 'the_icehouse': 'icehouse:ih_ice_house,ih_pike_in_ice,ih_ice_blocks,ih_straw_bales', 'the_slake': 'slake:sl_rotten_jetty,sl_drowned_banner,sl_reed_bundles,sl_upturned_skiff',
  'muster_barrows': 'muster:mu_barrow_mound_b,mu_pike_rack,mu_grave_marker_helm,mu_drum_fallen', 'pyre_field': 'pyre:pf_burnt_stakes,pf_scorched_banner,pf_urn_spilled,pf_ash_mound', 'krells_hold': 'hold:kh_armor_stand,kh_shield_stack,kh_kit_chest,kh_arrow_bundles',
  'ash_gardens': 'gardens:ag_sowing_chapel,ag_trellis,ag_thorn_clump,ag_broken_urn', 'the_tanyards': 'tanyards:*', 'lime_kilns': 'kilns:lk_draw_kiln,lk_quench_barrel,lk_chalk_stack,lk_lime_sacks', 'sallow_moss': 'moss:sm_drowned_stone,sm_bog_oak,sm_cotton_tufts,sm_sunk_helmet',
  'charwood': 'char:cw_great_clamp,cw_black_stump,cw_turf_pile,cw_burned_log', 'cobalt_delvings': 'delving:cd_kobold_shrine,cd_pit_prop,cd_blue_caps,cd_ore_tub', 'gallowgate': 'gallows:gg_gibbet_row,gg_lantern_post,gg_open_grave,gg_crow_perch',
  'quickthorn_maze': 'homes:hm_rose_arch,hm_topiary,hm_garden_urn,hm_stone_bench', 'greenfire_smelter': 'smelter:gs_furnace,gs_copper_crane,../warren/cw_copper_pots,../warren/cw_slag_heap',
  'hobbs_fell': 'fell:fell_sawpit,fell_log_flume,fell_log_stack,fell_wood_cart', 'the_saltings': 'saltings:salt_boiling_shed,salt_brine_well,salt_cone,salt_drying_rack',
  'carters_rest': 'morrow:cr_brew_copper,mh_inn_sign,mh_kegs,cr_horse_trough', 'ox_road': 'morrow:mh_yoked_dead,mh_ore_wagon_tipped,ox_spare_wheel,ox_mile_stone', 'wyvern_roost': 'roost:wr_ledge_nest,wr_dead_shrub,wr_bone_pile,wr_eggshells'}
hab, strip, hx = {}, [], 0
for gid, spec in HAB.items():
    kit, ns = spec.split(':'); ns = ns.split(',')
    if ns == ['*']:   # the four largest still props of the kit
        c = []
        for f in os.listdir(os.path.join(world, kit)):
            if not f.endswith('.png') or 'ground' in f or 'atlas' in f: continue
            j2 = os.path.join(world, kit, f[:-4] + '.json'); anims = json.load(open(j2)).get('anims') if os.path.exists(j2) else None
            z = Image.open(os.path.join(world, kit, f)).size
            if not (anims and len(anims) > 1) and 30 <= z[1] <= 100 and z[0] <= 110: c.append((-z[0] * z[1], f[:-4]))
        ns = [n for _, n in sorted(c)[:4]]
    hab[gid] = []
    for n in ns:
        j2 = os.path.join(world, kit, n + '.json'); im = Image.open(os.path.join(world, kit, n + '.png')).convert('RGBA'); a2 = json.load(open(j2)) if os.path.exists(j2) else {}
        fr = max([v for an in (a2.get('anims') or []) for v in an['dirs'].values() if isinstance(v, int)] or [1]); im = im.crop((0, 0, im.width // fr, im.height)); im = im.crop(im.getbbox())
        strip.append((im, hx)); hab[gid].append([hx, im.width, im.height]); hx += im.width + 1
sh = Image.new('RGBA', (hx, max(i.height for i, _ in strip)))
for im, X in strip: sh.paste(im, (X, 0))
sh.save(os.path.join(here, 'habitat.png'))
icons = os.path.join(repo, 'assets/icons-bundle/pixel'); names = ['i:' + i for i in sorted(data['items'])] + ['h:' + a for a in sorted(atlas)] + ['i:bronze_sword', 'i:shortbow', 'i:apprentice_staff', 'i:bronze_rimmed_shield']
names = list(dict.fromkeys(names)); cols = 24; pic = Image.new('RGBA', (cols * 32, -(-len(names) // cols) * 32)); ico = {}
for i, n in enumerate(names):
    p = os.path.join(icons, 'items' if n[0] == 'i' else 'heads', n[2:] + '.png')
    if not os.path.exists(p): print('no icon', n); continue
    im = Image.open(p).convert('RGBA')
    if im.size != (32, 32): print('size', n, im.size); im = im.resize((32, 32), Image.NEAREST)
    pic.paste(im, (i % cols * 32, i // cols * 32)); ico[n] = i
pic.save(os.path.join(here, 'items.png'))
f = os.path.join(here, 'index.html'); h = open(f).read(); j = lambda o: json.dumps(o, separators=(',', ':'), ensure_ascii=False)
h = re.sub(r'(?m)^const BOOK=.*$', lambda _: 'const BOOK=' + j(data) + ';', h); h = re.sub(r'(?m)^const ATLAS=.*$', lambda _: 'const ATLAS=' + j({'c': atlas, 'i': ico, 'cols': cols, 'h': hab}) + ';', h)
open(f, 'w').write(h); print(len(atlas), 'creatures', sheet.size, len(ico), 'icons', len(j(data)) // 1024, 'KB')
