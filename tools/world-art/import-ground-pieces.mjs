#!/usr/bin/env node
// tools/world-art/import-ground-pieces.mjs — THE REDRAWN GROUNDS' OWN PIECES (art/world-src/gen-2026-12-25-cellar, gen-2026-12-26-sewer) → art/world/<set>.
// Each pick cut to its opaque box (width padded even so the anchor centres), anchored bottom-centre, pixels unscaled, a palette-locked
// pick declared `native` (lock.mjs importMaterial). Repeatable. Then: build.mjs --set <set>.
//
//   node tools/world-art/import-ground-pieces.mjs [mill|sewer]
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { decodePNG, encodePNG, createImage, blit } from './png.mjs';
import { ROOT, ART_DIR } from './build.mjs';
import { importMaterial } from './lock.mjs';
import { isMain } from '../../tests/_is-main.mjs';

const SRC = 'art/world-src/gen-2026-12-';
const MC = 'a7239316-1bd9-4861-905f-d0a9cd6c9ec7', SW = '12c5ba2e-ee29-40e8-b05b-b7fee197adac';   // the two props sheets

/* set → its source folder and pieces: id → [pick (under src), class, material if not palette-locked, PixelLab id (note.json beside the picks), footprint if not one tile] */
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
});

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
  for (const [id, [pick, klass, material, lab, footprint]] of Object.entries(pieces)) {
    const img = cut(decodePNG(readFileSync(join(ROOT, src, pick))));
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
