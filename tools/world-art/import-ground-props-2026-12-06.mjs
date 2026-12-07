#!/usr/bin/env node
// ═════════════════════════════════════════════════════════════════
// tools/world-art/import-ground-props-2026-12-06.mjs — THE GROUND STORY PROPS OF art/world-src/gen-2026-12-05/d3 → art/world/<set>/
// (lane/ground-variety). Flat story props for the Sewer, Hask's Ford and the Muster Barrows, as DECALS (they lie on the floor, never
// block a step, never change a mask hash): each pick is cut to its opaque box (width padded to even so the anchor centres), its
// anchor the bottom-centre, pixels unscaled. Repeatable: every file it writes is a function of picks.json. Then: build.mjs.
//
//   node tools/world-art/import-ground-props-2026-12-06.mjs [--set sewer|ford|muster]
//
// The tall picks (banners, signposts, totems, stakes, the tent) are NOT here: a standing prop is solid, it moves a map's mask hash and
// belongs to the engine's class table; they wait for a brief that places them (see the lane's report).
// ═════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { decodePNG, encodePNG, createImage, blit } from './png.mjs';
import { ROOT, ART_DIR } from './build.mjs';
import { importMaterial } from './lock.mjs';
import { isMain } from '../../tests/_is-main.mjs';

const SRC = 'art/world-src/gen-2026-12-05';
const PICKS = JSON.parse(readFileSync(join(ROOT, SRC, 'd3/picks.json'), 'utf8'));

/* id → [material]; the set is the ground's own (ids are unique across sets, tests/world-assets.mjs) */
export const GROUND_PROPS = Object.freeze({
  sewer: Object.freeze({
    sw_broken_grate: 'wood', sw_rubble: 'stone', sw_rotten_barrel: 'wood', sw_bone_pile: 'bone', sw_sack_pile: 'cloth', sw_sludge_puddle: 'terrain',
    sw_fallen_sign: 'wood', sw_rat_trap: 'wood', sw_drowned_cart: 'wood', sw_cracked_wall: 'stone', sw_ladder_broken: 'wood',
  }),
  ford: Object.freeze({
    hf_broken_cart: 'wood', hf_cart_wheel: 'wood', hf_spilled_crates: 'wood', hf_sunk_cart: 'wood', hf_looted_trunk: 'wood', hf_cart_axle: 'wood',
    hf_dropped_goods: 'cloth', hf_arrow_cart_side: 'wood', hf_hask_campfire: 'stone', hf_toll_chest: 'wood', hf_barrel_raft: 'wood',
  }),
  muster: Object.freeze({
    mb_grave_urn: 'stone', mb_offering_bowl: 'stone', mb_shield_cairn: 'stone', mb_grave_goods_pile: 'bronze', mb_horn_cup: 'bone', mb_bronze_mask: 'bronze',
    mb_ring_of_spears: 'wood', mb_dug_grave: 'earth', mb_helm_on_spear: 'iron', mb_barrow_sword: 'iron', mb_grave_torque: 'bronze',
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

export function importGroundProps(only) {
  for (const [set, ids] of Object.entries(GROUND_PROPS)) {
    if (only && only !== set) continue;
    const dir = join(ROOT, ART_DIR, set);
    mkdirSync(dir, { recursive: true });
    for (const [id, material] of Object.entries(ids)) {
      const pick = PICKS[id];
      if (!pick) throw new Error(id + ': not in d3/picks.json');
      const img = cut(decodePNG(readFileSync(join(ROOT, SRC, pick))));
      if (!img) throw new Error(id + ': ' + pick + ' is blank');
      writeFileSync(join(dir, id + '.png'), encodePNG(img));
      const sc = {
        id, class: 'decal', style: 's1', material: importMaterial(img, material), source: id + '.png',
        frame: [img.width, img.height], anchor_px: [img.width / 2, img.height - 1], footprint: [1, 1],
        anims: [{ name: 'idle', fps: 0, loop: false, dirs: { s: 1 } }],
        pixellab: { tool: 'create_image_pro_flash', image: 'gen-2026-12-05/' + pick.replace(/.png$/, '') },
        notes: 'A ground story prop (art/world-src/gen-2026-12-05/d3, ' + pick + '), cut to its opaque box by tools/world-art/import-ground-props-2026-12-06.mjs; pixels unscaled.',
      };
      writeFileSync(join(dir, id + '.json'), JSON.stringify(sc, null, 2) + '\n');
      console.log('  ✓ ' + set + '/' + id + ' (decal, ' + img.width + 'x' + img.height + ')');
    }
  }
}

if (isMain(import.meta.url)) {
  const i = process.argv.indexOf('--set');
  importGroundProps(i > 0 ? process.argv[i + 1] : null);
}
