#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/world-art/world-boss-icons.mjs — THE WORLD BOSS'S REWARDS: PLACEHOLDER ICONS, RE-DYED FROM SHIPPED ONES (no generation spent).
//
// Mossback's own art waits for the next art budget; until then his claw is the bear claw's shape in moss and stone, and each Mossback Cloak
// (src/data/world-boss.js WORLD_BOSS_CLOAKS) is its twin's shape dyed for its cut, with moss grown along the hem. Bespoke art replaces a row here.
// pixel-icons.mjs's `drawn` rule holds each file to what this draws: edit this script and rerun it, never the PNG.
//
//   node tools/world-art/world-boss-icons.mjs     write the PNGs into assets/icons-bundle/pixel/items/
// ════════════════════════════════════════════════════════════════════════
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from '../../tests/_is-main.mjs';
import { encodePNG } from './png.mjs';
import { dye, RAMPS } from './step-tier-icons.mjs';
import { WORLD_BOSS_CLOAKS, WORLD_BOSS_TROPHY } from '../../src/data/world-boss.js';

const DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'assets', 'icons-bundle', 'pixel', 'items');

/* cut -> the ramp of its cloth */
const CLOTH = Object.freeze({ defense: 'wolfram', melee: 'rowan', ranged: 'juniper', focus: 'cobalt' });
/* rung 3's twin is drawn as a round shield, which no cloak should read as: it takes the woollen cloak's shape, turned to face the other way */
const SHAPE = Object.freeze({ warband_bulwark: 'woolen_cloak' });
function turned(img) {
  const { width: w, height: h } = img, was = Uint8Array.from(img.data);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) img.data.set(was.subarray((y * w + x) * 4, (y * w + x) * 4 + 4), (y * w + w - 1 - x) * 4);
  return img;
}
/* the moss, from the hem's last row up: light, mid, dark (palette colors) */
const MOSS = Object.freeze([[0x73, 0x94, 0x4c], [0x55, 0x7a, 0x3e], [0x3d, 0x62, 0x34]]);

/* moss on the lowest pixels of each column that reaches the hem, one to three deep by column so it hangs unevenly */
function mossy(img) {
  const { width: w, height: h, data } = img, on = (x, y) => data[(y * w + x) * 4 + 3] > 0;
  let hem = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (on(x, y)) hem = y;
  for (let x = 0; x < w; x++) {
    let y = h - 1;
    while (y >= 0 && !on(x, y)) y--;
    if (y < hem - 6) continue;
    for (let d = 0, deep = 2 + ((x * 7) % 3); d < deep && y - 1 - d >= 0 && on(x, y - 1 - d); d++) data.set(MOSS[Math.min(d, 2)], ((y - 1 - d) * w + x) * 4);
  }
  return img;
}

/** id -> () => the icon. */
export const DRAW = Object.freeze({
  [WORLD_BOSS_TROPHY.id]: () => dye('bear_claw', RAMPS.juniper),
  ...Object.fromEntries(WORLD_BOSS_CLOAKS.map((c) => [c.id, () => mossy(SHAPE[c.twin] ? turned(dye(SHAPE[c.twin], RAMPS[CLOTH[c.cut]])) : dye(c.twin, RAMPS[CLOTH[c.cut]]))])),
});

if (isMain(import.meta.url)) {
  for (const [id, fn] of Object.entries(DRAW)) writeFileSync(join(DIR, id + '.png'), encodePNG(fn()));
  console.log('world-boss-icons: wrote ' + Object.keys(DRAW).length + ' icons');
}
