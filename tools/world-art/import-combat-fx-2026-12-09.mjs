#!/usr/bin/env node
// tools/world-art/import-combat-fx-2026-12-09.mjs — COMBAT IMPACT, ROUND TWO (Tyler's visual program #3, lane/art-gen-1209-combat).
//
// Sources in art/world-src/gen-2026-12-09:
//   raw/arrow_<tier>.png   PixelLab pixflux, one subscription generation each: the arrow a ranger's worn ammo flies (PROJECTILE.ammo)
//   vfx/hr-<name>.png      PixelLab vfx_workbench exports (free), each with its spritesheet .json:
//     death-<family>       a monster family's death burst (DEATH_FX.family)
//     hit-blunt, hit-pierce a blow's spark by its weapon's damage (HIT_FX.weapon)
//     target-lock          the ground ring under the monster the viewed hero is striking (TARGET_FX)
// Every frame of a clip shares the union box of its opaque pixels (a burst never jumps between frames); empty frames are dropped.
// Pixels are never scaled. build.mjs locks every source to the palette.
//
//   node tools/world-art/import-combat-fx-2026-12-09.mjs           write art/world/vfx/<id>.{png,json}
//   node tools/world-art/import-combat-fx-2026-12-09.mjs --check   exit 1 when a written source differs; write nothing
// Then: node tools/world-art/build.mjs --set vfx
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createImage, decodePNG, encodePNG, blit, crop } from './png.mjs';
import { isMain } from '../../tests/_is-main.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SRC = join(ROOT, 'art', 'world-src', 'gen-2026-12-09');
const DIR = join(ROOT, 'art', 'world', 'vfx');

export const ARROW_TIERS = Object.freeze(['bronze', 'iron', 'steel', 'mithril', 'rune', 'emberhead', 'dawnpoint']);

const arrow = (t) => ({ kind: 'raw', file: `raw/arrow_${t}.png`, fps: 12, loop: true, note: `A ${t} arrow in flight (PixelLab pixflux, 1 generation), flown by PROJECTILE.ammo.` });
const clip = (name, fps, loop, note, blend) => ({ kind: 'vfx', file: `vfx/hr-${name}`, fps, loop, note: note + ' PixelLab vfx_workbench (free).', blend });

/** sprite id -> its source, clip fps and loop. */
export const COMBAT_FX = Object.freeze({
  ...Object.fromEntries(ARROW_TIERS.map((t) => [`fx_arrow_${t}`, arrow(t)])),
  fx_death_vermin: clip('death-vermin', 10, false, 'A Vermin death: green ichor splat and a puff.'),
  fx_death_construct: clip('death-construct', 10, false, 'A Construct death: stone chunks, grit and a little dust.'),
  fx_death_plant: clip('death-plant', 10, false, 'A Plant death: cut leaves and blades thrown up.'),
  fx_death_dragon: clip('death-dragon', 10, false, 'A Dragon death: red scale shards and cooling sparks.'),
  fx_death_elemental: clip('death-elemental', 10, false, 'An Elemental death: a mithril ring and shards scattering.'),
  fx_hit_blunt: clip('hit-blunt', 20, false, 'A blunt blow: a steel and bone star, specks flung.', 'over'),
  fx_hit_pierce: clip('hit-pierce', 20, false, 'A piercing blow: a thrust streak and sparks.', 'over'),
  fx_target_lock: clip('target-lock', 4, true, 'The struck monster\'s ground ring: brackets turning in.'),
});

const opaque = (im, x, y) => im.data[(y * im.width + x) * 4 + 3] >= 128;
function framesOf(row) {
  if (row.kind === 'raw') return [decodePNG(readFileSync(join(SRC, row.file)))];
  const sheet = decodePNG(readFileSync(join(SRC, row.file + '.png')));
  const meta = JSON.parse(readFileSync(join(SRC, row.file + '.json'), 'utf8'));
  return meta.frames.map((f) => crop(sheet, f.frame.x, f.frame.y, f.frame.w, f.frame.h))
    .filter((im) => { for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) if (opaque(im, x, y)) return true; return false; });
}

/** One sprite's sheet and sidecar. */
export function made(id, row) {
  const ims = framesOf(row);
  let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
  for (const im of ims) for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) {
    if (!opaque(im, x, y)) continue;
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
  }
  if (x1 < 0) throw new Error(id + ': every frame is empty');
  const w = x1 - x0 + 1, h = y1 - y0 + 1;
  const sheet = createImage(w * ims.length, h);
  ims.forEach((im, i) => blit(sheet, im, x0, y0, w, h, i * w, 0));
  const side = {
    id, class: 'vfx', style: 's1', drawn: 'tools/world-art/import-combat-fx-2026-12-09.mjs', material: 'light', source: id + '.png',
    frame: [w, h], anchor_px: [Math.floor(w / 2), Math.floor(h / 2)], footprint: [1, 1],
    ...(row.blend ? { blend: row.blend } : {}),
    anims: [{ name: 'play', fps: row.fps, loop: row.loop, dirs: { s: ims.length } }],
    notes: row.note + ' Source art/world-src/gen-2026-12-09/' + row.file + ', imported by tools/world-art/import-combat-fx-2026-12-09.mjs: pixels unscaled.',
  };
  return { png: encodePNG(sheet), json: JSON.stringify(side, null, 2) + '\n' };
}

if (isMain(import.meta.url)) {
  const check = process.argv.includes('--check');
  const drift = [];
  for (const [id, row] of Object.entries(COMBAT_FX)) {
    const m = made(id, row);
    const png = join(DIR, id + '.png'), json = join(DIR, id + '.json');
    if (check) {
      let same = false;
      try { same = readFileSync(json, 'utf8').replace(/\r\n/g, '\n') === m.json && Buffer.compare(readFileSync(png), m.png) === 0; } catch { same = false; }
      if (!same) drift.push(id);
    } else { writeFileSync(png, m.png); writeFileSync(json, m.json); }
  }
  if (check && drift.length) { console.error('import-combat-fx: differs from a fresh import: ' + drift.join(', ')); process.exit(1); }
  console.log('import-combat-fx: ' + Object.keys(COMBAT_FX).length + ' sprites ' + (check ? 'match' : 'written'));
}
