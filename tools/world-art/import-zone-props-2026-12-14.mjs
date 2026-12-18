#!/usr/bin/env node
// ═════════════════════════════════════════════════════════════════
// tools/world-art/import-zone-props-2026-12-14.mjs — HOBB'S FELL'S AND THE SALTINGS' PROPS (art/world-src/gen-2026-12-14/{fell,salt}-final/props,
// the picks of lane/art-gen-2026-12-14, import-list.json) → art/world/fell and art/world/saltings. The pattern of
// import-ground-props-2026-12-06.mjs: each pick cut to its opaque box (width padded even so the anchor centres), anchored bottom-centre,
// pixels unscaled, palette-locked picks declared `native` (lock.mjs importMaterial). Repeatable: every file it writes is a function of
// the picks. Then: build.mjs --set fell / saltings.
//
//   node tools/world-art/import-zone-props-2026-12-14.mjs [--set fell|saltings|tanyards|kilns|moss|delving|gallows|char|icehouse|gardens]
//
// Until now both grounds showed Hask's Ford's cart wheels, pikes and standing stones (their grids are copies of the Ford's walk).
//   DECALS   what lies on the ground (logs, stumps, sacks, buckets, a pan, a rake): open, never block a step, never move a mask hash,
//            laid by each ground's dressing rows (src/data/world/dressing/hobbs_fell.js, the_saltings.js)
//   STANDING what stands up (the bunk tent, the carts, the log stack, the salt cone, the rack, the posts): solid on one tile, the class
//            the art budget measures it in (wreck, wagon, stall, fixture), placed by hand in each map row's objects, its tile written
//            into the grid by tools/grid-blocks.mjs and the maskHash re-pinned
// ═════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { decodePNG, encodePNG, createImage, blit } from './png.mjs';
import { ROOT, ART_DIR } from './build.mjs';
import { importMaterial } from './lock.mjs';
import { isMain } from '../../tests/_is-main.mjs';

const SRC = 'art/world-src/gen-2026-12-14';

/* set → id → [pick (under SRC), class, material if not palette-locked]. Ids are unique across sets (tests/world-assets.mjs). */
export const ZONE_PROPS = Object.freeze({
  fell: Object.freeze({
    fell_log_single: ['fell-final/props/fell_log_single.png', 'decal', 'wood'],
    fell_stump: ['fell-final/props/fell_stump.png', 'decal', 'wood'],
    fell_stump_old: ['fell-final/props/fell_stump_old.png', 'decal', 'wood'],
    fell_wedge_maul: ['fell-final/props/fell_wedge_maul.png', 'decal', 'wood'],
    fell_pitch_pot: ['fell-final/props/fell_pitch_pot.png', 'decal', 'wood'],
    fell_salt_sacks: ['fell-final/props/fell_salt_sacks.png', 'decal', 'cloth'],
    fell_log_stack: ['fell-final/props/fell_log_stack.png', 'wreck', 'wood'],
    fell_wood_cart: ['fell-final/props/fell_wood_cart.png', 'wreck', 'wood'],
    fell_bunk_tent: ['fell-final/props/fell_bunk_tent.png', 'wagon', 'cloth'],
  }),
  saltings: Object.freeze({
    salt_pan_cracked: ['salt-final/props/iron_pan_cracked.png', 'decal', 'iron'],
    salt_rake: ['salt-final/props/salt_rake.png', 'decal', 'wood'],
    salt_brine_buckets: ['salt-final/props/brine_bucket_pair.png', 'decal', 'wood'],
    salt_sacks: ['salt-final/props/salt_sacks.png', 'decal', 'cloth'],
    salt_cone: ['salt-final/props/salt_cone.png', 'wreck', 'stone'],
    salt_cart: ['salt-final/props/salt_cart.png', 'wreck', 'wood'],
    salt_coal_barrow: ['salt-final/props/coal_barrow.png', 'wreck', 'wood'],
    salt_drying_rack: ['salt-final/props/drying_rack_baskets.png', 'wagon', 'wood'],
    salt_gull_post: ['salt-final/props/gull_post.png', 'fixture', 'wood'],
    salt_lectern: ['salt-final/props/chapel_lectern.png', 'fixture', 'wood'],
  }),
  /* THE TANYARDS (lane/art-gen-2026-12-14 dc33893, the_tanyards/import-list.json; classes by the cut box): the hide stack, casks, tubs,
     pots, barrow, beam and rack wrecks (28-38 px, resting on their touch points); the bark, horns and wet skins decals. The two signature pieces are
     the lane's pick 0 of each (the drying frames with four hides, the bark mill with its sweep), class building on a 4x2 footprint */
  tanyards: Object.freeze({
    ty_wet_skins: ['the_tanyards/picks/props/ty_wet_skins.png', 'decal', 'cloth'],
    ty_bark_heap: ['the_tanyards/picks/props/ty_bark_heap.png', 'decal', 'wood'],
    ty_horn_pile: ['the_tanyards/picks/props/ty_horn_pile.png', 'decal', 'bone'],
    ty_hide_stack: ['the_tanyards/picks/props/ty_hide_stack.png', 'wreck', 'cloth'],
    ty_tallow_cask: ['the_tanyards/picks/props/ty_tallow_cask.png', 'wreck', 'wood'],
    ty_glue_pot: ['the_tanyards/picks/props/ty_glue_pot.png', 'wreck', 'iron'],
    ty_dye_tub: ['the_tanyards/picks/props/ty_dye_tub.png', 'wreck', 'wood'],
    ty_lime_barrow: ['the_tanyards/picks/props/ty_lime_barrow.png', 'wreck', 'wood'],
    ty_fleshing_beam: ['the_tanyards/picks/props/ty_fleshing_beam.png', 'wreck', 'wood'],
    ty_scraper_rack: ['the_tanyards/picks/props/ty_scraper_rack.png', 'wreck', 'wood'],
    ty_drying_frames: ['the_tanyards/picks/pieces/ty_drying_frames.png', 'building', 'wood', [4, 2]],
    ty_bark_mill: ['the_tanyards/picks/pieces/ty_bark_mill.png', 'building', 'stone', [4, 2]],
  }),
  /* LIME KILNS (lane/art-gen-2026-12-14 a7aac9c): the coal heap, the broken kiln door and the chalky prints decals; the hut, cart, stack, sacks,
     barrel, tools and tub wrecks (30-41 px); the draw kiln and the chalk crane (pick 0 of each) its signature pieces */
  kilns: Object.freeze({
    lk_coal_heap: ['lime_kilns/picks/props/lk_coal_heap.png', 'decal', 'stone'],
    lk_broken_kiln_door: ['lime_kilns/picks/props/lk_broken_kiln_door.png', 'decal', 'iron'],
    lk_white_footprints: ['lime_kilns/picks/props/lk_white_footprints.png', 'decal', 'stone'],
    lk_burners_hut: ['lime_kilns/picks/props/lk_burners_hut.png', 'wreck', 'wood'],
    lk_cart_of_chalk: ['lime_kilns/picks/props/lk_cart_of_chalk.png', 'wreck', 'wood'],
    lk_chalk_stack: ['lime_kilns/picks/props/lk_chalk_stack.png', 'wreck', 'stone'],
    lk_lime_sacks: ['lime_kilns/picks/props/lk_lime_sacks.png', 'wreck', 'cloth'],
    lk_quench_barrel: ['lime_kilns/picks/props/lk_quench_barrel.png', 'wreck', 'wood'],
    lk_rake_and_shovel: ['lime_kilns/picks/props/lk_rake_and_shovel.png', 'wreck', 'wood'],
    lk_slaked_tub: ['lime_kilns/picks/props/lk_slaked_tub.png', 'wreck', 'wood'],
    lk_draw_kiln: ['lime_kilns/picks/pieces/lk_draw_kiln.png', 'building', 'stone', [4, 2]],
    lk_chalk_crane: ['lime_kilns/picks/pieces/lk_chalk_crane.png', 'building', 'wood', [4, 2]],
  }),
  /* SALLOW MOSS (lane/art-gen-2026-12-14 88b4d50): the cotton tufts and the dumped dead's leavings (helmet, boots, pike, red cloth) decals; the
     bog oak, cart, cutting steps, barrow, basket and myrtle wrecks (31-41 px); the rushlight post and the upright spade fixtures; the drowned
     stone (pick 0, building) and the turf stacks (pick 0, a long low rank 49 px tall: stall) its signature pieces */
  moss: Object.freeze({
    sm_cotton_tufts: ['sallow_moss/picks/props/sm_cotton_tufts.png', 'decal', 'leaf'],
    sm_sunk_helmet: ['sallow_moss/picks/props/sm_sunk_helmet.png', 'decal', 'iron'],
    sm_sunk_boots: ['sallow_moss/picks/props/sm_sunk_boots.png', 'decal', 'cloth'],
    sm_broken_pike: ['sallow_moss/picks/props/sm_broken_pike.png', 'decal', 'wood'],
    sm_red_cloth: ['sallow_moss/picks/props/sm_red_cloth.png', 'decal', 'cloth'],
    sm_bog_oak: ['sallow_moss/picks/props/sm_bog_oak.png', 'wreck', 'wood'],
    sm_cutters_cart: ['sallow_moss/picks/props/sm_cutters_cart.png', 'wreck', 'wood'],
    sm_cutting_steps: ['sallow_moss/picks/props/sm_cutting_steps.png', 'wreck', 'earth'],
    sm_peat_barrow: ['sallow_moss/picks/props/sm_peat_barrow.png', 'wreck', 'wood'],
    sm_willow_basket: ['sallow_moss/picks/props/sm_willow_basket.png', 'wreck', 'wood'],
    sm_bog_myrtle: ['sallow_moss/picks/props/sm_bog_myrtle.png', 'wreck', 'leaf'],
    sm_rushlight_post: ['sallow_moss/picks/props/sm_rushlight_post.png', 'fixture', 'wood'],
    sm_turf_spade: ['sallow_moss/picks/props/sm_turf_spade.png', 'fixture', 'wood'],
    sm_drowned_stone: ['sallow_moss/picks/pieces/sm_drowned_stone.png', 'building', 'stone', [4, 2]],
    sm_turf_stacks: ['sallow_moss/picks/pieces/sm_turf_stacks.png', 'stall', 'earth', [4, 2]],
  }),
  /* COBALT DELVINGS (lane/art-gen-2026-12-14 3df0f4b): ten props and its two pieces, the ore tram (a stall-like run of tubs on rails) and
     Nibb's kobold shrine (a building) */
  delving: Object.freeze({
    cd_spill_decal: ['cobalt_delvings/picks/props/cd_spill_decal.png', 'decal', 'stone'],
    cd_rope_ladder: ['cobalt_delvings/picks/props/cd_rope_ladder.png', 'decal', 'wood'],
    cd_ore_sacks: ['cobalt_delvings/picks/props/cd_ore_sacks.png', 'wreck', 'cloth'],
    cd_ore_tub: ['cobalt_delvings/picks/props/cd_ore_tub.png', 'wreck', 'wood'],
    cd_rail_end: ['cobalt_delvings/picks/props/cd_rail_end.png', 'wreck', 'iron'],
    cd_blue_caps: ['cobalt_delvings/picks/props/cd_blue_caps.png', 'fixture', 'leaf'],
    cd_lamp_hook: ['cobalt_delvings/picks/props/cd_lamp_hook.png', 'fixture', 'iron'],
    cd_pick_rack: ['cobalt_delvings/picks/props/cd_pick_rack.png', 'fixture', 'wood'],
    cd_pit_prop: ['cobalt_delvings/picks/props/cd_pit_prop.png', 'fixture', 'wood'],
    cd_powder_keg: ['cobalt_delvings/picks/props/cd_powder_keg.png', 'fixture', 'wood'],
    cd_kobold_shrine: ['cobalt_delvings/picks/pieces/cd_kobold_shrine.png', 'building', 'stone', [4, 2]],
    cd_ore_tram: ['cobalt_delvings/picks/pieces/cd_ore_tram.png', 'stall', 'iron', [4, 2]],
  }),
  /* GALLOWGATE (lane/art-gen-2026-12-14 8577fac): ten props and its two pieces, the gibbet row on its mound (a building, empty chains and cages)
     and the body cart (redrawn smaller in the polish, still 84 px tall, so a building) */
  gallows: Object.freeze({
    gg_footprints: ['gallowgate/picks/props/gg_footprints.png', 'decal', 'earth'],
    gg_rope_coil: ['gallowgate/picks/props/gg_rope_coil.png', 'decal', 'cloth'],
    gg_sack_shroud: ['gallowgate/picks/props/gg_sack_shroud.png', 'wreck', 'cloth'],
    gg_broken_coffin: ['gallowgate/picks/props/gg_broken_coffin.png', 'wreck', 'wood'],
    gg_open_grave: ['gallowgate/picks/props/gg_open_grave.png', 'wreck', 'earth'],
    gg_spade_pair: ['gallowgate/picks/props/gg_spade_pair.png', 'wreck', 'wood'],
    gg_crossroads_stone: ['gallowgate/picks/props/gg_crossroads_stone.png', 'fixture', 'stone'],
    gg_crow_perch: ['gallowgate/picks/props/gg_crow_perch.png', 'fixture', 'wood'],
    gg_lantern_post: ['gallowgate/picks/props/gg_lantern_post.png', 'fixture', 'iron'],
    gg_watch_brazier: ['gallowgate/picks/props/gg_watch_brazier.png', 'fixture', 'iron'],
    gg_gibbet_row: ['gallowgate/picks/pieces/gg_gibbet_row.png', 'building', 'wood', [4, 2]],
    gg_body_cart: ['gallowgate/picks/pieces/gg_body_cart.png', 'building', 'wood', [4, 2]],
  }),
  /* THE CHARWOOD (lane/art-gen-2026-12-14 3200944): ten props and its two pieces, the great clamp (a turf dome with vents and a ladder) and
     the cordwood stack, both buildings (92-96 px); the stack's log ends dulled in the lane's value pass */
  char: Object.freeze({
    cw_ash_drift: ['charwood/picks/props/cw_ash_drift.png', 'decal', 'stone'],
    cw_burned_log: ['charwood/picks/props/cw_burned_log.png', 'decal', 'wood'],
    cw_ash_sieve: ['charwood/picks/props/cw_ash_sieve.png', 'wreck', 'wood'],
    cw_coal_sacks: ['charwood/picks/props/cw_coal_sacks.png', 'wreck', 'cloth'],
    cw_turf_pile: ['charwood/picks/props/cw_turf_pile.png', 'wreck', 'earth'],
    cw_small_clamp: ['charwood/picks/props/cw_small_clamp.png', 'wreck', 'earth'],
    cw_black_stump: ['charwood/picks/props/cw_black_stump.png', 'fixture', 'wood'],
    cw_coal_tin: ['charwood/picks/props/cw_coal_tin.png', 'fixture', 'iron'],
    cw_collier_hut: ['charwood/picks/props/cw_collier_hut.png', 'fixture', 'wood'],
    cw_collier_rake: ['charwood/picks/props/cw_collier_rake.png', 'fixture', 'iron'],
    cw_great_clamp: ['charwood/picks/pieces/cw_great_clamp.png', 'building', 'earth', [4, 2]],
    cw_cord_stack: ['charwood/picks/pieces/cw_cord_stack.png', 'building', 'wood', [4, 2]],
  }),
  /* THE ICEHOUSE (lane/art-gen-2026-12-14 053ff88): ten props and its two pieces, the stone ice house (turf dome, frosted door) and the ice
     plough on its scored pond, both buildings */
  icehouse: Object.freeze({
    ih_cut_hole: ['the_icehouse/picks/props/ih_cut_hole.png', 'decal', 'water'],
    ih_rope_coil: ['the_icehouse/picks/props/ih_rope_coil.png', 'decal', 'cloth'],
    ih_ice_blocks: ['the_icehouse/picks/props/ih_ice_blocks.png', 'wreck', 'frost'],
    ih_ice_saw: ['the_icehouse/picks/props/ih_ice_saw.png', 'wreck', 'iron'],
    ih_sawdust_heap: ['the_icehouse/picks/props/ih_sawdust_heap.png', 'wreck', 'wood'],
    ih_straw_bales: ['the_icehouse/picks/props/ih_straw_bales.png', 'wreck', 'cloth'],
    ih_sledge: ['the_icehouse/picks/props/ih_sledge.png', 'fixture', 'wood'],
    ih_tongs: ['the_icehouse/picks/props/ih_tongs.png', 'fixture', 'iron'],
    ih_frozen_barrel: ['the_icehouse/picks/props/ih_frozen_barrel.png', 'fixture', 'wood'],
    ih_pike_in_ice: ['the_icehouse/picks/props/ih_pike_in_ice.png', 'fixture', 'iron'],
    ih_ice_house: ['the_icehouse/picks/pieces/ih_ice_house.png', 'building', 'stone', [4, 2]],
    ih_ice_plough: ['the_icehouse/picks/pieces/ih_ice_plough.png', 'building', 'iron', [4, 2]],
  }),
  /* THE ASH GARDENS (lane/art-gen-2026-12-14 28fef99): ten props and its two pieces, the great ash heap (ladder and sieves) and the sowing
     chapel with the roots pouring out of its door, both buildings */
  gardens: Object.freeze({
    ag_ash_spill: ['ash_gardens/picks/props/ag_ash_spill.png', 'decal', 'stone'],
    ag_stepping_stones: ['ash_gardens/picks/props/ag_stepping_stones.png', 'decal', 'stone'],
    ag_broken_urn: ['ash_gardens/picks/props/ag_broken_urn.png', 'wreck', 'stone'],
    ag_seed_sacks: ['ash_gardens/picks/props/ag_seed_sacks.png', 'wreck', 'cloth'],
    ag_thorn_clump: ['ash_gardens/picks/props/ag_thorn_clump.png', 'wreck', 'leaf'],
    ag_ash_basket: ['ash_gardens/picks/props/ag_ash_basket.png', 'fixture', 'wood'],
    ag_cold_frame: ['ash_gardens/picks/props/ag_cold_frame.png', 'fixture', 'wood'],
    ag_rake_and_hoe: ['ash_gardens/picks/props/ag_rake_and_hoe.png', 'fixture', 'wood'],
    ag_trellis: ['ash_gardens/picks/props/ag_trellis.png', 'fixture', 'wood'],
    ag_watering_can: ['ash_gardens/picks/props/ag_watering_can.png', 'fixture', 'iron'],
    ag_ash_heap: ['ash_gardens/picks/pieces/ag_ash_heap.png', 'building', 'stone', [4, 2]],
    ag_sowing_chapel: ['ash_gardens/picks/pieces/ag_sowing_chapel.png', 'building', 'stone', [4, 2]],
  }),
});

/** The pick's opaque box as a padded-even frame, or null when blank. */
function cut(img) {
  let x0 = img.width, y0 = img.height, x1 = -1, y1 = -1;
  for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) if (img.data[(y * img.width + x) * 4 + 3] >= 128) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (x1 < 0) return null;
  let w = x1 - x0 + 1; const h = y1 - y0 + 1;
  const pad = w % 2;
  w += pad;
  const out = createImage(w, h);
  blit(out, img, x0, y0, w - pad, h, 0, 0);
  return out;
}

export function importZoneProps(only) {
  for (const [set, ids] of Object.entries(ZONE_PROPS)) {
    if (only && only !== set) continue;
    const dir = join(ROOT, ART_DIR, set);
    mkdirSync(dir, { recursive: true });
    for (const [id, [pick, klass, material, footprint]] of Object.entries(ids)) {
      const img = cut(decodePNG(readFileSync(join(ROOT, SRC, pick))));
      if (!img) throw new Error(id + ': ' + pick + ' is blank');
      writeFileSync(join(dir, id + '.png'), encodePNG(img));
      const standing = klass !== 'decal';
      const sc = {
        id, class: klass, style: 's1', material: importMaterial(img, material), source: id + '.png',
        frame: [img.width, img.height], anchor_px: [img.width / 2, img.height - 1], footprint: footprint || [1, 1],
        anims: [{ name: 'idle', fps: 0, loop: false, dirs: { s: 1 } }],
        pixellab: { tool: klass === 'building' ? 'generate-image-v2' : 'create_1_direction_object', image: 'gen-2026-12-14/' + pick.replace(/.png$/, '') },
        notes: 'A ground prop (art/world-src/gen-2026-12-14/' + pick + ', import-list.json), ' + (klass === 'building' ? 'the ground\'s signature piece, solid on its footprint' : standing ? 'standing, solid on its one tile' : 'flat, a decal, never solid') +
          ', cut to its opaque box by tools/world-art/import-zone-props-2026-12-14.mjs; pixels unscaled.',
      };
      writeFileSync(join(dir, id + '.json'), JSON.stringify(sc, null, 2) + '\n');
      console.log('  ✓ ' + set + '/' + id + ' (' + klass + ', ' + img.width + 'x' + img.height + ')');
    }
  }
}

if (isMain(import.meta.url)) {
  const i = process.argv.indexOf('--set');
  try { importZoneProps(i > 0 ? process.argv[i + 1] : null); } catch (e) { console.error('import-zone-props: ' + (e && e.stack || e)); process.exit(2); }
}
