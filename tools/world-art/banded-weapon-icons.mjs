#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/world-art/banded-weapon-icons.mjs — THE SEVEN BANDED WEAPONS (src/data/banded-weapons.js, playtest loop 2026-12-20).
//
// Each is its Iron weapon's shipped icon with bright bands laid across it, the way the piece is made: brass on the metal ones, steel on the
// wooden ones, so the band reads against what it binds. Only the piece's own lit pixels are re-coloured (its dark outline stays), each to
// the band's light, middle or dark by how light it was. Colours are the locked palette's. The Art Director may replace any with a pick.
// pixel-icons.mjs's `drawn` rule holds each file to what this draws: edit this script and rerun it, never the PNG.
//
//   node tools/world-art/banded-weapon-icons.mjs     write the PNGs into assets/icons-bundle/pixel/items/
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from '../../tests/_is-main.mjs';
import { decodePNG, encodePNG } from './png.mjs';
import { bandedFrom } from '../../src/data/banded-weapons.js';

const DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'assets', 'icons-bundle', 'pixel', 'items');
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
/* dark, middle, light: palette colours */
const BRASS = ['#a88457', '#e8c547', '#ffd36a'].map(hex), STEEL = ['#5c6c7a', '#8a9aa8', '#c4ccd2'].map(hex);
const lum = (d, i) => 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
/* where a band lies: `up` along a weapon lying corner to corner (x - y), `down` the other way (x + y), `row` straight across (y) */
const AT = { up: (x, y) => x - y, down: (x, y) => x + y, row: (x, y) => y };

/* id -> [the band's metal, [way, first line, last line, the box it keeps to]...] */
const ROWS = Object.freeze({
  banded_sword: [BRASS, ['up', -17, -15], ['up', -6, -4]],
  banded_warhammer: [BRASS, ['up', -20, -18], ['up', -8, -6], ['down', 23, 25, [17, 0, 31, 14]], ['down', 34, 36, [17, 0, 31, 14]]],
  banded_hatchets: [BRASS, ['row', 7, 8, [0, 0, 31, 12]], ['row', 23, 24]],
  banded_longbow: [STEEL, ['row', 6, 7, [0, 0, 15, 31]], ['row', 10, 11, [0, 0, 13, 31]], ['row', 18, 19, [0, 0, 13, 31]], ['row', 22, 23, [0, 0, 14, 31]]],
  banded_crossbow: [STEEL, ['row', 22, 23], ['row', 26, 27]],
  banded_staff: [STEEL, ['up', -19, -17], ['up', -11, -9], ['up', -3, -1]],
  banded_wand: [STEEL, ['up', -15, -13], ['up', -5, -3], ['up', 5, 7]],
});

function band(id) {
  const [metal, ...bands] = ROWS[id], img = decodePNG(readFileSync(join(DIR, bandedFrom(id) + '.png'))), d = img.data;
  for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) {
    const i = (y * img.width + x) * 4, l = lum(d, i);
    if (!d[i + 3] || l < 40) continue;   // nothing there, or the outline
    const on = bands.some(([way, a, b, box]) => AT[way](x, y) >= a && AT[way](x, y) <= b
      && (!box || (x >= box[0] && y >= box[1] && x <= box[2] && y <= box[3])));
    if (on) { const c = metal[l < 85 ? 0 : l < 150 ? 1 : 2]; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; }
  }
  return img;
}
/** id -> () => the icon. */
export const DRAW = Object.freeze(Object.fromEntries(Object.keys(ROWS).map((id) => [id, () => band(id)])));

if (isMain(import.meta.url)) {
  for (const [id, fn] of Object.entries(DRAW)) writeFileSync(join(DIR, id + '.png'), encodePNG(fn()));
  console.log('banded-weapon-icons: wrote ' + Object.keys(DRAW).length + ' icons');
}
