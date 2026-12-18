#!/usr/bin/env node
// ═════════════════════════════════════════════════════════════════
// tools/world-art/import-roost-2026-12-15.mjs — THE WYVERN ROOST'S PROPS AND ITS SIGNATURE PIECE (thread "Build the next hunting zones").
//
//   node tools/world-art/import-roost-2026-12-15.mjs    write art/world/roost/<id>.{png,json}; then build.mjs --set roost
//
// The Roost (src/data/grounds/wyvern_roost) stood on Wickstead's floor among a mill's hay bales, sacks and wasp nests. Its art was drawn on
// lane/art-gen-2026-12-05 and never imported: the eight props of d6-roost-props (64 candidates, c<cand*8+item>.png, sheet
// art/review/gen-2026-12-05/d6-roost-props-x2.png) and the ledge landmark of d3-b50 (roost-ledge pick 0, read PASS: a crag ledge holding a
// stick nest with bones and pale eggs). The pattern of import-zone-props-2026-12-14.mjs: each pick cut to its opaque box (width padded
// even so the anchor centres), anchored bottom-centre, pixels unscaled, a palette-locked pick declared `native` (lock.mjs importMaterial).
//   STANDING  the boulder, the stick nest and the fleece on its stone (class bulky, solid on one tile): they stand where the mill's
//             sacks, crates and barrels stood, so the grid's blocks do not move
//   DECALS    the eggshells, the picked bones, the scree, the dead shrub and the clawed slab: open, laid by src/data/world/dressing/wyvern_roost.js
//   SIGNATURE the nest ledge (class building, 4x2 tiles), placed on open floor in the map row's objects
// The floor is painted by zone-grounds-2026-12-14.mjs (wyvern_roost: the d6 roost-grass2 pair, crag rock and wind-flattened grass).
// ═════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { decodePNG, encodePNG, createImage, blit } from './png.mjs';
import { ROOT, ART_DIR } from './build.mjs';
import { importMaterial } from './lock.mjs';
import { isMain } from '../../tests/_is-main.mjs';

const SRC = 'art/world-src/gen-2026-12-05';
const P = (c) => `d6-c/d6-roost-props/${c}.png`;

/* id → [pick (under SRC), class, material if not palette-locked, footprint]. The picks by the sheet's read: the cleanest of each
   column (the boulder without its grass tufts, the woven nest, the skull with its ribs, the fan of scree). */
export const ROOST_PROPS = Object.freeze({
  wr_boulder: [P('c08'), 'bulky', 'stone'],
  wr_twig_nest: [P('c09'), 'bulky', 'wood'],
  wr_fleece_tuft: [P('c15'), 'bulky', 'stone'],
  wr_eggshells: [P('c02'), 'decal', 'bone'],
  wr_bone_pile: [P('c03'), 'decal', 'bone'],
  wr_scree: [P('c04'), 'decal', 'stone'],
  wr_dead_shrub: [P('c05'), 'decal', 'wood'],
  wr_claw_rock: [P('c06'), 'decal', 'stone'],
  wr_ledge_nest: ['d3-b50/roost-ledge/0.png', 'building', 'stone', [4, 2]],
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

export function importRoost() {
  const dir = join(ROOT, ART_DIR, 'roost');
  mkdirSync(dir, { recursive: true });
  for (const [id, [pick, klass, material, footprint]] of Object.entries(ROOST_PROPS)) {
    const img = cut(decodePNG(readFileSync(join(ROOT, SRC, pick))));
    if (!img) throw new Error(id + ': ' + pick + ' is blank');
    writeFileSync(join(dir, id + '.png'), encodePNG(img));
    const what = klass === 'decal' ? 'flat, a decal, never solid' : klass === 'building' ? 'the ground\'s signature piece, solid on its footprint' : 'standing, solid on its one tile';
    const sc = {
      id, class: klass, style: 's1', material: importMaterial(img, material), source: id + '.png',
      frame: [img.width, img.height], anchor_px: [img.width / 2, img.height - 1], footprint: footprint || [1, 1],
      anims: [{ name: 'idle', fps: 0, loop: false, dirs: { s: 1 } }],
      pixellab: { tool: klass === 'building' ? 'generate-image-v2' : 'create_1_direction_object', image: 'gen-2026-12-05/' + pick.replace(/.png$/, '') },
      notes: 'A Wyvern Roost prop (art/world-src/gen-2026-12-05/' + pick + '), ' + what + ', cut to its opaque box by tools/world-art/import-roost-2026-12-15.mjs; pixels unscaled.',
    };
    writeFileSync(join(dir, id + '.json'), JSON.stringify(sc, null, 2) + '\n');
    console.log('  ✓ roost/' + id + ' (' + klass + ', ' + img.width + 'x' + img.height + ', ' + sc.material + ')');
  }
}

if (isMain(import.meta.url)) {
  try { importRoost(); } catch (e) { console.error('import-roost: ' + (e && e.stack || e)); process.exit(2); }
}
