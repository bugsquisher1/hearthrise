#!/usr/bin/env node
// tools/world-art/import-ground-pieces.mjs — THE REDRAWN GROUNDS' OWN PIECES (art/world-src/gen-2026-12-25-cellar, gen-2026-12-26-sewer, gen-2026-12-26-farm, -thicket, -glade, -noon) → art/world/<set>.
// Each pick cut to its opaque box (width padded even so the anchor centres), anchored bottom-centre, pixels unscaled, a palette-locked
// pick declared `native` (lock.mjs importMaterial). Repeatable. Then: build.mjs --set <set>.
//
//   node tools/world-art/import-ground-pieces.mjs [mill|sewer|stead|forest|glade|warren|smelter|ford]
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { decodePNG, encodePNG, createImage, blit } from './png.mjs';
import { ROOT, ART_DIR } from './build.mjs';
import { importMaterial } from './lock.mjs';
import { isMain } from '../../tests/_is-main.mjs';

const SRC = 'art/world-src/gen-2026-12-';
const MC = 'a7239316-1bd9-4861-905f-d0a9cd6c9ec7', SW = '12c5ba2e-ee29-40e8-b05b-b7fee197adac', FM = '4f7c7173-f1da-408c-9020-eeb5cf5c0c77', TH = 'df19f0f1-47c1-4153-8acb-702a3c570ad7', GL = '7304dfb8-58b5-45c1-a695-20b462279c49',
  CW = 'd833a8e3-1c76-4e85-80f6-cafc0c023ca1', GS = '54d1c587-4d45-47d1-9df4-10e7ea3ecb7a', HF = '4eb306b1-235b-49e8-8b9f-0357b65acbeb';   // the props sheets
/* one lump of ore drawn once, its metal poured again: copper as drawn, iron, gold */
const IRON = { '#f2a03a': '#8a9aa8', '#ffd36a': '#c4ccd2', '#b5835f': '#5c6c7a', '#a8743a': '#4a4d54', '#c49a5c': '#8a9aa8', '#dcae86': '#c4ccd2', '#7a4f26': '#3a4652', '#cfa25c': '#8a9aa8', '#8a6440': '#5c6c7a' };
const GOLD = { '#f2a03a': '#e8c547', '#b5835f': '#cfa25c', '#c49a5c': '#e8c547', '#dcae86': '#ffd36a', '#8a6440': '#a8743a' };

/* set → its source folder and pieces: id → [pick (under src), class, material if not palette-locked, PixelLab id (note.json beside the picks), footprint if not one tile, { to: colors poured again, off: boxes [x, y, w, h] of the cut pick wiped }] */
export const GROUND_PIECES = Object.freeze({
  mill: { of: 'The Mill Cellar', src: SRC + '25-cellar', pieces: {
  mc_grain_drift: ['sheet/props/c00.png', 'decal', 'cloth', MC],
  mc_flour_stack: ['sheet/props/c01.png', 'wreck', 'cloth', MC],
  mc_cask: ['sheet/props/c02.png', 'wagon', 'wood', MC],
  mc_grain_bin: ['sheet/props/c03.png', 'wagon', 'wood', MC],
  mc_bone_nest: ['sheet/props/c12.png', 'decal', 'wood', MC],
  mc_leaning_millstone: ['sheet/props/c05.png', 'wreck', 'stone', MC],
  mc_crock_rack: ['sheet/props/c06.png', 'wagon', 'wood', MC],
  mc_den: ['roundb/den.png', 'heap', 'wood', 'c9963865-23bd-4c3d-9482-b6630fd0675b', [2, 1]],
  mc_stair: ['redo/stair.png', 'hanging', 'wood', '2af75f65-5795-4477-8a29-e533ab078f39'],
  mc_chute: ['roundb/chute.png', 'hanging', 'wood', '46cec706-e3f5-48d2-a384-423b6874f725'],
  mc_wall_shelf: ['roundb/shelf.png', 'hanging', 'wood', '104f8359-03d0-4bdf-960c-f06dd63af7d8'],
  } },
  sewer: { of: 'The Sewer', src: SRC + '26-sewer', pieces: {
  sw_throne: ['round/throne.png', 'heap', 'wood', 'c4d9fa9d-a22f-45dc-b356-31f8cc8c4fe8'],
  sw_hoard: ['sheet/props/c00.png', 'decal', 'wood', SW],
  sw_grate_heap: ['sheet/props/c01.png', 'decal', 'stone', SW],
  sw_egg_sacs: ['sheet/props/c10.png', 'decal', 'wood', SW],
  sw_catcher_pack: ['sheet/props/c03.png', 'decal', 'wood', SW],
  sw_dig_spoil: ['sheet/props/c04.png', 'decal', 'wood', SW],
  sw_flood_wrack: ['sheet/props/c13.png', 'decal', 'wood', SW],
  sw_drain_cover: ['sheet/props/c06.png', 'decal', 'stone', SW],
  sw_slime_barrel: ['sheet/props/c15.png', 'wagon', 'wood', SW],
  sw_outfall: ['redo/outfall.png', 'hanging', 'stone', '30d5fa4b-7f37-4c19-bcef-b3d0d1adba43'],
  sw_sluice: ['redo/sluice.png', 'hanging', 'wood', '0dd51ac1-66ba-48b5-9ae3-499780cde69b'],
  sw_shaft: ['round/shaft.png', 'hanging', 'stone', '3d5fec35-23bd-4158-95ed-1129d2815829'],
  } },
  stead: { of: 'Wickstead', src: SRC + '26-farm', pieces: {
  wk_burned_house: ['round/ruin.png', 'building', 'stone', '1c680553-1ca3-4aad-b0a1-001bbb702b24', [4, 1]],
  wk_granary: ['round/granary.png', 'building', 'wood', '3e941003-f967-4e93-977c-cf539b5e4d7c', [3, 1]],
  wk_cart_shed: ['round/shed.png', 'building', 'wood', '3169f854-cb5d-4082-bef8-ab7425f2eafb', [4, 1]],
  wk_apple_tree: ['round/tree.png', 'tree', 'wood', '66b1baa8-4f80-45e8-a2c4-f399d1eaf921'],
  wk_stook: ['sheet/props/c00.png', 'wagon', 'wood', FM],
  wk_stook_fallen: ['sheet/props/c08.png', 'decal', 'wood', FM],
  wk_charred_beams: ['sheet/props/c01.png', 'decal', 'wood', FM],
  wk_charred_posts: ['sheet/props/c09.png', 'decal', 'wood', FM],
  wk_plow: ['sheet/props/c02.png', 'decal', 'wood', FM],
  wk_burned_door: ['sheet/props/c12.png', 'decal', 'wood', FM],
  wk_turncoat_kit: ['sheet/props/c05.png', 'wagon', 'wood', FM],
  wk_feed_barrel: ['sheet/props/c07.png', 'wagon', 'wood', FM],
  } },
  forest: { of: 'The Meadowbrook Thicket', src: SRC + '26-thicket', pieces: {
  th_den: ['round/den.png', 'building', 'stone', '608a91f3-eb89-4e30-b4c8-7762219e497d', [4, 2]],
  th_fallen_oak: ['round/fallen.png', 'building', 'wood', 'ca528aee-7ca5-4e44-861f-1a5062e44a6b', [5, 1]],
  th_briar_wall: ['round/briar.png', 'building', 'wood', 'ddf31d5f-59e5-43ef-9cce-1b16076c6d60', [3, 1]],
  th_crag: ['round/crag.png', 'building', 'stone', 'ff2b44f0-2537-4f84-bc84-ea7335a686cd', [3, 1]],
  th_bramble: ['sheet/props/c00.png', 'wagon', 'wood', TH],
  th_shelf_log: ['sheet/props/c01.png', 'decal', 'wood', TH],
  th_bracken: ['sheet/props/c02.png', 'decal', 'foliage', TH],
  th_clawed_stump: ['sheet/props/c03.png', 'wagon', 'wood', TH],
  th_deer: ['sheet/props/c04.png', 'decal', 'wood', TH],
  th_mossy_rocks: ['sheet/props/c05.png', 'wagon', 'stone', TH],
  th_roots: ['sheet/props/c06.png', 'decal', 'wood', TH],
  th_toadstools: ['sheet/props/c07.png', 'decal', 'wood', TH],
  } },
  glade: { of: 'The Mosslight Glade', src: SRC + '26-glade', pieces: {
  mg_spring_house: ['round/springhouse.png', 'building', 'stone', 'ce76d008-b350-4a04-8a21-0eff6d524978', [3, 1]],
  mg_moss_willow: ['round/willow.png', 'building', 'wood', '699b7e1c-0dc7-468c-8d18-87ff45ebf3e1', [2, 1]],
  mg_sluice_wheel: ['round/wheel.png', 'building', 'wood', '9d0dedfa-b1b0-4841-9b84-af19980dd530', [3, 1]],
  mg_giant_mushrooms: ['redo/mushrooms.png', 'heap', 'wood', '9ca2d55a-17f4-4794-a1eb-1ffbe10938bc'],
  mg_moss_boulder: ['redo/moss_boulder.png', 'wagon', 'stone', '3e10bfd9-fb1f-4350-bfb5-4515372adb59'],
  mg_thin_mushrooms: ['sheet/props/c09.png', 'decal', 'wood', GL],
  mg_vine_coil: ['sheet/props/c10.png', 'decal', 'wood', GL],
  mg_copper_basin: ['sheet/props/c11.png', 'wagon', 'stone', GL],
  mg_pelt_rack: ['sheet/props/c12.png', 'wagon', 'wood', GL],
  mg_carved_stone: ['sheet/props/c13.png', 'wagon', 'stone', GL],
  mg_copper_rock: ['sheet/props/c06.png', 'wagon', 'stone', GL],
  mg_moss_log: ['sheet/props/c15.png', 'decal', 'wood', GL],
  } },
  warren: { of: 'The Coppercap Warrens', src: SRC + '26-noon', pieces: {
  cw_melting_pot: ['cw/melting_pot.png', 'building', 'wood', '2c144bf6-3cf3-4252-82a3-4d6bfc432ac5', [1, 2]],
  /* the drawing has a goblin at the crank, who would never move: he is wiped off it */
  cw_windlass: ['cw/windlass.png', 'heap', 'wood', 'f5fd0be7-a9c6-4045-81b0-c44b6b6388f8', [2, 1], { off: [[0, 0, 20, 48], [20, 0, 11, 13], [20, 13, 10, 8]] }],
  cw_ore_cart: ['cw/ore_cart.png', 'heap', 'wood', '790f0118-1ef5-44e6-9d13-67027fb4e1aa'],
  cw_lantern_post: ['sheet/cw/c08.png', 'fixture', 'wood', CW],
  cw_ore_lumps: ['sheet/cw/c09.png', 'wreck', 'stone', CW],
  cw_ore_lumps_iron: ['sheet/cw/c09.png', 'wreck', 'stone', CW, [1, 1], { to: IRON }],
  cw_ore_lumps_gold: ['sheet/cw/c09.png', 'wreck', 'stone', CW, [1, 1], { to: GOLD }],
  cw_coal_heap: ['sheet/gs/c03.png', 'wreck', 'stone', GS],
  cw_ore_chips: ['sheet/cw/c01.png', 'decal', 'stone', CW],
  cw_green_rocks: ['sheet/cw/c02.png', 'decal', 'stone', CW],
  cw_green_boulders: ['sheet/cw/c10.png', 'wagon', 'stone', CW],
  cw_pot_stack: ['sheet/cw/c03.png', 'wagon', 'wood', CW],
  cw_pot_stack_tall: ['sheet/cw/c11.png', 'wagon', 'wood', CW],
  cw_timber_stack: ['sheet/cw/c04.png', 'wagon', 'wood', CW],
  cw_pick_barrel: ['sheet/cw/c05.png', 'wagon', 'wood', CW],
  cw_pick_crate: ['sheet/cw/c13.png', 'wagon', 'wood', CW],
  cw_stew: ['sheet/cw/c14.png', 'wagon', 'wood', CW],
  cw_bone_heap: ['sheet/cw/c07.png', 'decal', 'wood', CW],
  } },
  smelter: { of: 'The Greenfire Smelter', src: SRC + '26-noon', pieces: {
  gs_slag_lumps: ['sheet/gs/c00.png', 'wreck', 'stone', GS],
  gs_slag_spill: ['sheet/gs/c08.png', 'decal', 'stone', GS],
  gs_moulds_hot: ['sheet/gs/c01.png', 'wreck', 'stone', GS],
  gs_moulds: ['sheet/gs/c09.png', 'wreck', 'stone', GS],
  gs_bars_hot: ['sheet/gs/c02.png', 'wreck', 'stone', GS],
  gs_bars: ['sheet/gs/c10.png', 'wreck', 'stone', GS],
  gs_coal: ['sheet/gs/c03.png', 'wreck', 'stone', GS],
  gs_coal_spill: ['sheet/gs/c11.png', 'decal', 'stone', GS],
  gs_vent: ['sheet/gs/c04.png', 'decal', 'stone', GS],
  gs_vent_low: ['sheet/gs/c12.png', 'decal', 'stone', GS],
  gs_ladle: ['sheet/gs/c05.png', 'wagon', 'stone', GS],
  gs_crucible: ['sheet/gs/c06.png', 'wreck', 'wood', GS],
  gs_crucible_split: ['sheet/gs/c14.png', 'wagon', 'wood', GS],
  gs_tong_rack: ['sheet/gs/c07.png', 'wagon', 'wood', GS],
  gs_tool_rack: ['sheet/gs/c15.png', 'wagon', 'wood', GS],
  } },
  ford: { of: "Hask's Ford", src: SRC + '26-noon', pieces: {
  hf_spears: ['sheet/hf/c00.png', 'heap', 'wood', HF],
  hf_spears_axe: ['sheet/hf/c08.png', 'heap', 'wood', HF],
  hf_helm_grave: ['sheet/hf/c01.png', 'decal', 'wood', HF],
  hf_helm_grave_old: ['sheet/hf/c09.png', 'decal', 'wood', HF],
  hf_cloth_grave: ['sheet/hf/c02.png', 'fixture', 'wood', HF],
  hf_banner_grave: ['sheet/hf/c10.png', 'fixture', 'wood', HF],
  hf_shield_heap: ['sheet/hf/c03.png', 'wagon', 'wood', HF],
  hf_shield_heap_split: ['sheet/hf/c11.png', 'wagon', 'wood', HF],
  hf_river_rocks: ['sheet/hf/c12.png', 'decal', 'stone', HF],
  hf_cattails: ['sheet/hf/c05.png', 'decal', 'wood', HF],
  hf_mud_dead: ['sheet/hf/c06.png', 'decal', 'wood', HF],
  hf_mud_dead_sword: ['sheet/hf/c14.png', 'decal', 'wood', HF],
  hf_sword_cairn: ['sheet/hf/c07.png', 'heap', 'stone', HF],
  hf_sword_cairn_mossed: ['sheet/hf/c15.png', 'heap', 'stone', HF],
  } },
});

/** The pick with `off` boxes of it wiped and its colors poured `to` others. */
function rework(img, { to = {}, off = [] }) {
  const hex = (k) => '#' + [0, 1, 2].map((c) => img.data[k + c].toString(16).padStart(2, '0')).join('');
  for (const [x, y, w, h] of off) for (let b = y; b < y + h; b++) for (let a = x; a < x + w; a++) img.data[(b * img.width + a) * 4 + 3] = 0;
  for (let k = 0; k < img.data.length; k += 4) { const v = img.data[k + 3] >= 128 && to[hex(k)]; if (v) img.data.set(v.match(/[0-9a-f]{2}/g).map((n) => parseInt(n, 16)), k); }
  return img;
}

/** The pick's opaque box as a padded-even frame. */
function cut(img) {
  let x0 = img.width, y0 = img.height, x1 = -1, y1 = -1;
  for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) if (img.data[(y * img.width + x) * 4 + 3] >= 128) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (x1 < 0) throw new Error('a blank pick');
  const w = x1 - x0 + 1, h = y1 - y0 + 1, out = createImage(w + w % 2, h);
  blit(out, img, x0, y0, w, h, 0, 0);
  return out;
}

export function importPieces(set) {
  const dir = join(ROOT, ART_DIR, set), { of, src, pieces } = GROUND_PIECES[set];
  for (const [id, [pick, klass, material, lab, footprint, more]] of Object.entries(pieces)) {
    let img = cut(decodePNG(readFileSync(join(ROOT, src, pick))));
    if (more) img = cut(rework(img, more));
    writeFileSync(join(dir, id + '.png'), encodePNG(img));
    const sc = {
      id, class: klass, style: 's1', material: importMaterial(img, material), source: id + '.png',
      frame: [img.width, img.height], anchor_px: [img.width / 2, img.height - 1], footprint: footprint || [1, 1],
      anims: [{ name: 'idle', fps: 0, loop: false, dirs: { s: 1 } }],
      pixellab: pick.startsWith('sheet/') ? { tool: 'create_1_direction_object', object: lab } : { tool: 'create-image-pro-flash', image: lab },
      notes: of + ' (' + src + '/' + pick + '), cut to its opaque box by tools/world-art/import-ground-pieces.mjs; pixels unscaled.',
    };
    writeFileSync(join(dir, id + '.json'), JSON.stringify(sc, null, 2) + '\n');
    console.log('  ✓ ' + set + '/' + id + ' (' + klass + ', ' + img.width + 'x' + img.height + ', ' + sc.material + ')');
  }
}

if (isMain(import.meta.url)) for (const set of process.argv[2] ? [process.argv[2]] : Object.keys(GROUND_PIECES)) importPieces(set);
