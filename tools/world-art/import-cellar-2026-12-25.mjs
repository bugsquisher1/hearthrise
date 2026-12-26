#!/usr/bin/env node
// tools/world-art/import-cellar-2026-12-25.mjs — THE MILL CELLAR'S OWN PIECES (art/world-src/gen-2026-12-25-cellar) → art/world/mill.
// Each pick cut to its opaque box (width padded even so the anchor centres), anchored bottom-centre, pixels unscaled, a palette-locked
// pick declared `native` (lock.mjs importMaterial). Repeatable. Then: build.mjs --set mill.
//
//   node tools/world-art/import-cellar-2026-12-25.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { decodePNG, encodePNG, createImage, blit } from './png.mjs';
import { ROOT, ART_DIR } from './build.mjs';
import { importMaterial } from './lock.mjs';
import { isMain } from '../../tests/_is-main.mjs';

const SRC = 'art/world-src/gen-2026-12-25-cellar';
const SHEET = 'a7239316-1bd9-4861-905f-d0a9cd6c9ec7';

/* id → [pick (under SRC), class, material if not palette-locked, PixelLab id (note.json beside the picks), footprint if not one tile] */
export const CELLAR_PIECES = Object.freeze({
  mc_grain_drift: ['sheet/props/c00.png', 'decal', 'cloth', SHEET],
  mc_flour_stack: ['sheet/props/c01.png', 'wreck', 'cloth', SHEET],
  mc_cask: ['sheet/props/c02.png', 'wagon', 'wood', SHEET],
  mc_grain_bin: ['sheet/props/c03.png', 'wagon', 'wood', SHEET],
  mc_bone_nest: ['sheet/props/c12.png', 'decal', 'wood', SHEET],
  mc_leaning_millstone: ['sheet/props/c05.png', 'wreck', 'stone', SHEET],
  mc_crock_rack: ['sheet/props/c06.png', 'wagon', 'wood', SHEET],
  mc_den: ['roundb/den.png', 'heap', 'wood', 'c9963865-23bd-4c3d-9482-b6630fd0675b', [2, 1]],
  mc_stair: ['redo/stair.png', 'hanging', 'wood', '2af75f65-5795-4477-8a29-e533ab078f39'],
  mc_chute: ['roundb/chute.png', 'hanging', 'wood', '46cec706-e3f5-48d2-a384-423b6874f725'],
  mc_wall_shelf: ['roundb/shelf.png', 'hanging', 'wood', '104f8359-03d0-4bdf-960c-f06dd63af7d8'],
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

export function importCellar() {
  const dir = join(ROOT, ART_DIR, 'mill');
  for (const [id, [pick, klass, material, lab, footprint]] of Object.entries(CELLAR_PIECES)) {
    const img = cut(decodePNG(readFileSync(join(ROOT, SRC, pick))));
    writeFileSync(join(dir, id + '.png'), encodePNG(img));
    const sc = {
      id, class: klass, style: 's1', material: importMaterial(img, material), source: id + '.png',
      frame: [img.width, img.height], anchor_px: [img.width / 2, img.height - 1], footprint: footprint || [1, 1],
      anims: [{ name: 'idle', fps: 0, loop: false, dirs: { s: 1 } }],
      pixellab: lab === SHEET ? { tool: 'create_1_direction_object', object: lab } : { tool: 'create-image-pro-flash', image: lab },
      notes: 'The Mill Cellar (' + SRC + '/' + pick + '), cut to its opaque box by tools/world-art/import-cellar-2026-12-25.mjs; pixels unscaled.',
    };
    writeFileSync(join(dir, id + '.json'), JSON.stringify(sc, null, 2) + '\n');
    console.log('  ✓ mill/' + id + ' (' + klass + ', ' + img.width + 'x' + img.height + ', ' + sc.material + ')');
  }
}

if (isMain(import.meta.url)) importCellar();
