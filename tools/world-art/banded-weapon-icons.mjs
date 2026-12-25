#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/world-art/banded-weapon-icons.mjs — THE BANDED WEAPONS (src/data/banded-weapons.js, playtest loop 2026-12-20).
//
// Each is its Iron weapon's shipped icon with its wood stained red, its iron blackened and bright bands laid across it: brass on the metal
// ones, steel on the wooden ones, so the band reads against what it binds. Only the piece's own lit pixels are re-coloured (its dark outline stays), each to
// the band's light, middle or dark by how light it was. Colours are the locked palette's. The Art Director may replace any with a pick.
// pixel-icons.mjs's `drawn` rule holds each file to what this draws: edit this script and rerun it, never the PNG.
//
//   node tools/world-art/banded-weapon-icons.mjs     write the PNGs into assets/icons-bundle/pixel/items/
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { withoutPicks } from './import-item-icons-2026-12-05.mjs';
import { isMain } from '../../tests/_is-main.mjs';
import { decodePNG, encodePNG, flipX } from './png.mjs';
import { bandedFrom } from '../../src/data/banded-weapons.js';

const DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'assets', 'icons-bundle', 'pixel', 'items');
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
/* dark, middle, light: palette colours */
const BRASS = ['#a88457', '#e8c547', '#ffd36a'].map(hex), STEEL = ['#5c6c7a', '#8a9aa8', '#c4ccd2'].map(hex);
/* the piece under the bands, so it never reads as its Iron one on the Shop's shelf (tests/shelf-icons.mjs): blackened iron, red-stained wood,
   each darkest to lightest and the luminance each shade ends at */
const BLACKED = [[70, '#2f2723'], [105, '#3a3a3e'], [140, '#4f4e52'], [180, '#6a6865'], [256, '#8a867d']].map(([l, c]) => [l, hex(c)]);
const STAINED = [[62, '#3e1216'], [92, '#5e1a1f'], [135, '#8e1f1f'], [256, '#c23a2a']].map(([l, c]) => [l, hex(c)]);
const lum = (d, i) => 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
/* where a band lies: `up` along a weapon lying corner to corner (x - y), `down` the other way (x + y), `row` straight across (y), `col` straight down (x) */
const AT = { up: (x, y) => x - y, down: (x, y) => x + y, row: (x, y) => y, col: (x) => x };

/* id -> [the band's metal, [way, first line, last line, the box it keeps to]...] */
const ROWS = Object.freeze({
  banded_sword: [BRASS, ['up', -17, -15], ['up', -6, -4]],
  banded_warhammer: [BRASS, ['up', -20, -18], ['up', -8, -6], ['down', 23, 25, [17, 0, 31, 14]], ['down', 34, 36, [17, 0, 31, 14]]],
  banded_hatchets: [BRASS, ['row', 7, 8, [0, 0, 31, 12]], ['row', 23, 24]],
  banded_longbow: [STEEL, ['row', 6, 7, [0, 0, 15, 31]], ['row', 10, 11, [0, 0, 13, 31]], ['row', 18, 19, [0, 0, 13, 31]], ['row', 22, 23, [0, 0, 14, 31]]],
  banded_crossbow: [STEEL, ['row', 22, 23], ['row', 26, 27]],
  banded_staff: [STEEL, ['up', -19, -17], ['up', -11, -9], ['up', -3, -1]],
  banded_wand: [STEEL, ['up', -15, -13], ['up', -5, -3], ['up', 5, 7]],
  banded_scythe: [BRASS, ['row', 11, 12, [0, 0, 8, 20]], ['col', 11, 12, [0, 0, 20, 9]], ['up', -17, -15, [0, 9, 20, 31]], ['up', -8, -6, [0, 9, 20, 31]]],
  banded_javelin: [BRASS, ['up', -15, -13], ['up', -5, -3], ['up', 5, 7]],
  banded_grimoire: [STEEL, ['col', 2, 3], ['col', 28, 29], ['col', 15, 16]],
});

function band(id) {
  const [metal, ...bands] = ROWS[id], img = decodePNG(readFileSync(join(DIR, bandedFrom(id) + '.png'))), d = img.data;
  for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) {
    const i = (y * img.width + x) * 4, l = lum(d, i);
    if (!d[i + 3] || l < 40) continue;   // nothing there, or the outline
    const on = bands.some(([way, a, b, box]) => AT[way](x, y) >= a && AT[way](x, y) <= b
      && (!box || (x >= box[0] && y >= box[1] && x <= box[2] && y <= box[3])));
    const gap = d[i] - d[i + 2], wood = gap > 24 && l < 170, ore = Math.abs(gap) <= 48 && (metal === BRASS || id === 'banded_crossbow');
    const c = on ? metal[l < 85 ? 0 : l < 150 ? 1 : 2] : wood ? STAINED.find(([top]) => l < top)[1] : ore ? BLACKED.find(([top]) => l < top)[1] : null;
    if (c) { d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; }
  }
  return ['banded_longbow', 'banded_javelin', 'banded_wand'].includes(id) ? flipX(img) : img;   // a bow, a javelin and a wand are mostly air: turned round too, so the shelf shows two
}
/** id -> () => the icon. */
export const DRAW = withoutPicks(Object.fromEntries(Object.keys(ROWS).map((id) => [id, () => band(id)])));

if (isMain(import.meta.url)) {
  for (const [id, fn] of Object.entries(DRAW)) writeFileSync(join(DIR, id + '.png'), encodePNG(fn()));
  console.log('banded-weapon-icons: wrote ' + Object.keys(DRAW).length + ' icons');
}
