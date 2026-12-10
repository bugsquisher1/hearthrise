#!/usr/bin/env node
// ═════════════════════════════════════════════════════════════════
// tools/world-art/import-story-props-2026-12-09.mjs — THE GROUND STORY PROPS OF art/world-src/gen-2026-12-09 → art/world/<set>/
// (lane/art-gen-1209-env, Tyler's visual program #4, environment storytelling). Flat story props tied to each open ground's creatures
// and lore, as DECALS: they lie on the floor, never block a step and never move a mask hash, so none can sit on a spawn or way-in in
// effect (and ./dress.js keeps spawns, exits, the start and the patrol path clear of them anyway). Each pick is cut to its opaque box
// (width padded even so the anchor centres), anchored bottom-centre, pixels unscaled. Repeatable: every file it writes is a function of
// picks.json. Then: build.mjs.
//
//   node tools/world-art/import-story-props-2026-12-09.mjs [--set <set>]
// ═════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { decodePNG, encodePNG, createImage, blit } from './png.mjs';
import { ROOT, ART_DIR } from './build.mjs';
import { importMaterial } from './lock.mjs';
import { isMain } from '../../tests/_is-main.mjs';

const SRC = 'art/world-src/gen-2026-12-09';
const PICKS = JSON.parse(readFileSync(join(ROOT, SRC, 'picks.json'), 'utf8'));

/* set → { id: material }. `solid` is false for every row: a story prop here is a decal (see the head). */
export const STORY_PROPS = Object.freeze(Object.fromEntries(Object.entries(PICKS.sets).map(([set, ids]) => [set, Object.freeze(Object.fromEntries(Object.entries(ids).map(([id, p]) => [id, p.material])))])));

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

export function importStoryProps(only) {
  for (const [set, ids] of Object.entries(PICKS.sets)) {
    if (only && only !== set) continue;
    const dir = join(ROOT, ART_DIR, set);
    mkdirSync(dir, { recursive: true });
    for (const [id, p] of Object.entries(ids)) {
      const img = cut(decodePNG(readFileSync(join(ROOT, SRC, p.pick))));
      if (!img) throw new Error(id + ': ' + p.pick + ' is blank');
      writeFileSync(join(dir, id + '.png'), encodePNG(img));
      const sc = {
        id, class: 'decal', style: 's1', material: importMaterial(img, p.material), source: id + '.png',
        frame: [img.width, img.height], anchor_px: [img.width / 2, img.height - 1], footprint: [1, 1],
        anims: [{ name: 'idle', fps: 0, loop: false, dirs: { s: 1 } }],
        pixellab: { tool: 'create_1_direction_object', image: 'gen-2026-12-09/' + p.pick.replace(/.png$/, '') },
        notes: 'A ground story prop (art/world-src/gen-2026-12-09, ' + p.pick + '), decorative (a decal, never solid), cut to its opaque box by tools/world-art/import-story-props-2026-12-09.mjs; pixels unscaled.',
      };
      writeFileSync(join(dir, id + '.json'), JSON.stringify(sc, null, 2) + '\n');
      console.log('  ✓ ' + set + '/' + id + ' (decal, ' + img.width + 'x' + img.height + ')');
    }
  }
}

if (isMain(import.meta.url)) {
  const i = process.argv.indexOf('--set');
  importStoryProps(i > 0 ? process.argv[i + 1] : null);
}
