#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/world-art/hearth-pair-2026-12-26.mjs — HARRY AND ELLIE, RE-POURED FROM TWO TOWNSFOLK → art/world/townsfolk/.
//
//   node tools/world-art/hearth-pair-2026-12-26.mjs      then calm-breath.mjs, build.mjs --set townsfolk, tests/world-assets.mjs, tests/town-life.mjs
//
// Harry hauls firewood to the Great Hearth and Ellie keeps its fire. No generation: each is a townsperson already drawn, every frame
// repainted on the world palette, so the walk and the breath are the ones that body has.
//   folk_wood_hauler  the carter: a brown felt hat, a charcoal jerkin, a red neckerchief, and split logs in his arms where the crate was
//   folk_hearth_hand  the market woman: her cap repainted as auburn hair, a cream blouse, a gold apron over a blue skirt, kindling in her basket
// Charcoal and red, cream and gold: the colours their sides wear (art/world/factionwear). Clothes only, no mark of either side.
// Neither id spells a name: names live in src/data/text/people.js only.
// Repeatable: every pixel is a function of the two source sheets.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './build.mjs';
import { decodePNG, encodePNG } from './png.mjs';
import { isMain } from '../../tests/_is-main.mjs';

const F = 64, DIR = join(ROOT, 'art/world/townsfolk');
const hex = (d, i) => '#' + [0, 1, 2].map((k) => d[i + k].toString(16).padStart(2, '0')).join('');
const FACES = ['s', 'e', 'n', 'w', 'se', 'sw', 'ne', 'nw'];

/** Repaint every pixel of a sheet: paint(c, x, y, face, top) answers the new colour or nothing; `top` is the head's row in that frame, `at(x, y)` the source. */
function repour(from, paint) {
  const im = decodePNG(readFileSync(join(DIR, from + '.png'))), src = Uint8Array.from(im.data), W = im.width;
  for (let row = 0; row < im.height / F; row++) for (let col = 0; col < W / F; col++) {
    const at = (x, y) => { const i = ((row * F + y) * W + col * F + x) * 4; return x < 0 || y < 0 || x >= F || y >= F || !src[i + 3] ? null : hex(src, i); };
    let top = -1;
    for (let y = 0; y < F && top < 0; y++) for (let x = 0; x < F; x++) if (at(x, y)) { top = y; break; }
    if (top < 0) continue;
    for (let y = 0; y < F; y++) for (let x = 0; x < F; x++) {
      const c = at(x, y), to = c && paint(c, x, y - top, FACES[row % 8], at, top);
      if (to) for (let k = 0; k < 3; k++) im.data[((row * F + y) * W + col * F + x) * 4 + k] = parseInt(to.slice(1 + k * 2, 3 + k * 2), 16);
    }
  }
  return im;
}

/* HARRY */
const HAT = { '#ffd36a': '#8a6440', '#e8c547': '#8a6440', '#cfa25c': '#6e4c30', '#a8743a': '#553a26', '#8a6440': '#3d2a1d', '#7a4f26': '#3d2a1d' };
const JERKIN = { '#8a6440': '#4f4e52', '#7a4f26': '#4f4e52', '#a8743a': '#6a6865', '#553a26': '#3a3a3e', '#6e4c30': '#3a3a3e', '#3d2a1d': '#231d1f' };
const BREECHES = { '#3d6234': '#6e4c30', '#2c4a2c': '#553a26', '#1f3322': '#3d2a1d' };
/* where the crate is in each facing: x from, x to, rows under the hat's top, from and to; and the side its logs show their cut ends on */
const LOAD = { s: [22, 41, 14, 22, 0], e: [36, 50, 11, 22, 1], n: [41, 50, 9, 17, 1], w: [14, 28, 11, 22, -1], se: [32, 48, 12, 24, 1], sw: [16, 32, 12, 24, -1], ne: [40, 52, 9, 19, 1], nw: [12, 24, 9, 19, -1] };
const INK = new Set(['#0b0a0c', '#17141a']), WOOD = new Set(['#8a6440', '#7a4f26', '#553a26', '#6e4c30', '#a8743a', '#3d2a1d', '#231d1f']);
const SKIN = new Set(['#dcae86', '#b5835f']);
/* three rows a log: its bark lit above and dark below, its cut end pale with a ring in it */
function log(c, x, y, at, top, [x0, x1, y0, , side]) {
  const lane = (y - y0) % 3;
  /* how far this pixel is from the load's edge on the side of the cut ends */
  const wood = (k) => { const o = at(k, y + top); return !!o && WOOD.has(o); };
  let near = 9;
  if (side >= 0) { let k = x; while (k <= x1 + 1 && wood(k)) k++; near = Math.min(near, k - x); }
  if (side <= 0) { let k = x; while (k >= x0 - 1 && wood(k)) k--; near = Math.min(near, x - k); }
  if (lane === 2) return '#231d1f';
  if (near <= 2) return lane ? '#a88457' : near === 2 ? '#c49a5c' : '#dcae86';
  return lane ? '#553a26' : (x + y) % 5 ? '#8a6440' : '#6e4c30';
}
function harry(c, x, y, face, at, top) {
  if (y < 8 && HAT[c]) return HAT[c];
  if (BREECHES[c]) return BREECHES[c];
  const box = LOAD[face], load = x >= box[0] && x <= box[1] && y >= box[2] && y <= box[3];
  if (load) return WOOD.has(c) && y > box[2] ? log(c, x, y, at, top, box) : null;
  const neck = face[0] === 'n' ? 8 : 9;
  if (y >= neck && y <= neck + 2 && x >= 27 && x <= 37 && !INK.has(c) && !SKIN.has(c)) return y === neck + 2 ? '#8e1f1f' : '#c23a2a';
  return y > 8 && y < 24 ? JERKIN[c] : null;
}

/* ELLIE */
const HAIR = { '#e6dcbc': '#7a4f26', '#c9bfa0': '#7a4f26', '#a88457': '#6e4c30', '#8a6440': '#6e4c30' };
const BODICE = { '#c23a2a': '#e6dcbc', '#8e1f1f': '#c9bfa0', '#5e1a1f': '#8a867d', '#3e1216': '#6a6865' };
const SKIRT = { '#c23a2a': '#2b4a6a', '#8e1f1f': '#1a2c44', '#5e1a1f': '#17141a', '#3e1216': '#17141a' };
const APRON = { '#e6dcbc': '#cfa25c', '#c9bfa0': '#a8743a', '#a88457': '#7a4f26' };
const KINDLING = { '#557a3e': '#8a6440', '#73944c': '#c49a5c', '#e8c547': '#dcae86', '#2c4a2c': '#553a26', '#3d6234': '#6e4c30', '#1f3322': '#3d2a1d' };
/* where her face is in each facing, x from and to: skin outside it over the neck was the cap's shade */
const FACE = { s: [28, 36], e: [33, 40], w: [23, 31], se: [30, 39], sw: [25, 34], n: [99, 99], ne: [99, 99], nw: [99, 99] };
/* the rows under the crown where the bodice ends and the apron hangs */
const WAIST = 17;
function ellie(c, x, y, face) {
  if (KINDLING[c]) return KINDLING[c];
  if (y < 9) {
    if (HAIR[c]) return y <= 2 ? '#a8743a' : HAIR[c];
    return c === '#dcae86' && !(y >= 4 && x >= FACE[face][0] && x <= FACE[face][1]) ? '#7a4f26' : null;
  }
  if (y <= WAIST) return BODICE[c];
  return SKIRT[c] || (y > WAIST + 1 ? APRON[c] : null);
}

export const BODIES = Object.freeze({
  folk_wood_hauler: { from: 'folk_carter', paint: harry, notes: 'Harry, who hauls firewood to the Great Hearth: the carter repainted (hearth-pair-2026-12-26.mjs): a brown felt hat, a charcoal jerkin, a red neckerchief, split logs for the crate. No generation.' },
  folk_hearth_hand: { from: 'folk_market_woman', paint: ellie, notes: 'Ellie, who keeps the Great Hearth: the market woman repainted (hearth-pair-2026-12-26.mjs): auburn hair for the cap, a cream blouse, a gold apron over a blue skirt, kindling in the basket. No generation.' },
});

if (isMain(import.meta.url)) {
  for (const [id, b] of Object.entries(BODIES)) {
    const sc = JSON.parse(readFileSync(join(DIR, b.from + '.json'), 'utf8'));
    writeFileSync(join(DIR, id + '.png'), encodePNG(repour(b.from, b.paint)));
    writeFileSync(join(DIR, id + '.json'), JSON.stringify(Object.assign({}, sc, { id, source: id + '.png', pixellab: Object.assign({}, sc.pixellab, { repoured_from: b.from }), notes: b.notes }), null, 2) + '\n');
    console.log('poured ' + id + ' from ' + b.from);
  }
}
