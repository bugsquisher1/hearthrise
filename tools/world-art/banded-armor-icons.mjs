#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/world-art/banded-armor-icons.mjs — THE EIGHTEEN BANDED ARMOR PIECES (src/data/banded-armor.js, playtest loop 8, 2026-12-20).
//
// Each is its Level 10 piece's shipped icon re-coloured, as the banded weapons are (banded-weapon-icons.mjs): plate blackened with brass
// bands, leather stained dark with steel bands, cloth dyed red with brass bands. Only the piece's own lit pixels are re-coloured (its dark
// outline stays). A band lies across the lit piece at a share of its height (`row`) or width (`col`). Colours are the locked palette's.
// pixel-icons.mjs's `drawn` rule holds each file to what this draws: edit this script and rerun it, never the PNG.
//
//   node tools/world-art/banded-armor-icons.mjs     write the PNGs into assets/icons-bundle/pixel/items/
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { withoutPicks } from './import-item-icons-2026-12-05.mjs';
import { isMain } from '../../tests/_is-main.mjs';
import { decodePNG, encodePNG } from './png.mjs';
import { BANDED_ARMOR, bandedArmorFrom } from '../../src/data/banded-armor.js';
import { ITEMS } from '../../src/data/items.js';

const DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'assets', 'icons-bundle', 'pixel', 'items');
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const ramp = (rows) => rows.map(([l, c]) => [l, hex(c)]);
/* dark, middle, light */
const BRASS = ['#a88457', '#e8c547', '#ffd36a'].map(hex), STEEL = ['#5c6c7a', '#8a9aa8', '#c4ccd2'].map(hex);
/* the piece under the bands by weight, darkest to lightest, with the luminance each shade ends at */
const UNDER = {
  plate: ramp([[70, '#2f2723'], [105, '#3a3a3e'], [140, '#4f4e52'], [180, '#6a6865'], [256, '#8a867d']]),
  leather: ramp([[72, '#2a1c14'], [100, '#3d2a1d'], [150, '#553a26'], [256, '#6e4c30']]),
  cloth: ramp([[62, '#3e1216'], [92, '#5e1a1f'], [135, '#8e1f1f'], [256, '#c23a2a']]),
};
const METAL = { plate: BRASS, leather: STEEL, cloth: BRASS };
/* where the bands lie, by slot: [way, share of the lit piece]; each is two pixels wide */
const BANDS = { helmet: [['row', 0.55]], body: [['row', 0.4], ['row', 0.72]], pants: [['row', 0.2], ['row', 0.62]], boots: [['row', 0.35]],
  gloves: [['row', 0.6]], belt: [['col', 0.25], ['col', 0.72]] };
const lum = (d, i) => 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];

function band(id) {
  const it = ITEMS[id], img = decodePNG(readFileSync(join(DIR, bandedArmorFrom(id) + '.png'))), d = img.data, metal = METAL[it.armourClass];
  let x0 = img.width, x1 = 0, y0 = img.height, y1 = 0;
  for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) if (d[(y * img.width + x) * 4 + 3]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const lines = BANDS[it.slot].map(([way, at]) => [way, way === 'row' ? y0 + Math.round((y1 - y0) * at) : x0 + Math.round((x1 - x0) * at)]);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const i = (y * img.width + x) * 4, l = lum(d, i);
    if (!d[i + 3] || l < 40) continue;   // nothing there, or the outline
    const on = lines.some(([way, at]) => { const v = way === 'row' ? y : x; return v === at || v === at + 1; });
    const c = on ? metal[l < 85 ? 0 : l < 150 ? 1 : 2] : UNDER[it.armourClass].find(([top]) => l < top)[1];
    d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2];
  }
  return img;
}
/** id -> () => the icon. */
export const DRAW = withoutPicks(Object.fromEntries(BANDED_ARMOR.map((id) => [id, () => band(id)])));

if (isMain(import.meta.url)) {
  for (const [id, fn] of Object.entries(DRAW)) writeFileSync(join(DIR, id + '.png'), encodePNG(fn()));
  console.log('banded-armor-icons: wrote ' + Object.keys(DRAW).length + ' icons');
}
