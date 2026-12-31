#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/world-art/master-icons.mjs — THE LEVEL 30 RINGS AND EARRINGS (src/data/master-pieces.js, 2026-12-27). No generation.
//
// As journeyman-icons.mjs, whose recolor and ramps it uses: a shipped jewel's shape on the locked palette, and one drawn thing on each that
// says its name (a threaded needle, a wheel's paddles, two bars, a pair of plumb weights, a falling drop). pixel-icons.mjs's `drawn` rule
// holds each file to what this draws: edit this script and rerun it, never the PNG.
//
//   node tools/world-art/master-icons.mjs     write the PNGs into assets/icons-bundle/pixel/items/
// ════════════════════════════════════════════════════════════════════════
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isMain } from '../../tests/_is-main.mjs';
import { encodePNG } from './png.mjs';
import { DIR, IRON, STEEL, crown, hooks, put, recolour } from './journeyman-icons.mjs';

const K = '#0b0a0c';
const BRONZE = [[45, '#4a2e18'], [80, '#7a4f26'], [125, '#a8743a'], [256, '#cfa25c']];

/* a steel band with a needle through it, red thread in the eye */
function needle() {
  const img = recolour({ from: 'wolfram_ring', metal: STEEL });
  for (let i = 0; i <= 24; i++) {
    const x = 3 + i, y = 28 - i;
    put(img, x, y - 1, K); put(img, x + 1, y, K);
    if (i === 0) put(img, x - 1, y, K);
  }
  for (let i = 0; i <= 24; i++) put(img, 3 + i, 28 - i, i > 19 ? '#8a9aa8' : '#c8e6e0');
  for (const [x, y] of [[25, 6], [26, 5]]) put(img, x, y, K);
  for (const [x, y] of [[27, 6], [28, 7], [28, 8], [27, 9], [27, 10], [28, 11]]) put(img, x, y, '#c23a2a');
  return img;
}

/* a bronze band with a wheel's ten short paddles round its rim */
function millwheel() {
  const img = recolour({ from: 'wolfram_ring', metal: BRONZE });
  const d = img.data, full = (x, y) => d[(y * img.width + x) * 4 + 3] > 0;
  const nubs = [];
  for (let n = 0; n < 10; n++) {
    const a = (n + 0.5) * Math.PI / 5, ux = Math.cos(a), uy = Math.sin(a);
    let r = 15;
    while (r > 4 && !full(Math.round(15.5 + ux * r), Math.round(15.5 + uy * r))) r -= 0.5;
    nubs.push([Math.round(15 + ux * (r + 0.5)), Math.round(15 + uy * (r + 0.5))]);
  }
  for (const [x, y] of nubs) for (let v = -1; v < 3; v++) for (let u = -1; u < 3; u++) put(img, x + u, y + v, K);
  for (const [x, y] of nubs) for (let v = 0; v < 2; v++) for (let u = 0; u < 2; u++) put(img, x + u, y + v, x + y < 30 ? (u + v ? '#cfa25c' : '#e8c547') : (u + v ? '#7a4f26' : '#a8743a'));
  return img;
}

/* an iron band, a river-blue stone, two bars down it */
const floodgate = () => recolour({ from: 'cobalt_ring', metal: IRON, stone: crown, gem: [[120, '#2b4a6a'], [200, '#4fa8e8'], [256, '#a8e4ff']],
  touch: [13, 17].flatMap((x) => [5, 6, 7, 8, 9, 10, 11].map((y) => [x, y, y === 5 ? '#6e727a' : '#2c2e33'])) });

/* two lead weights on a line: a brass cap, then a cone to a point */
const BOB = ['.KKKKK.', 'KGGgbbK', 'KKKKKKK', 'KLLMMDK', 'KLLMMDK', 'KLMMMDK', '.KLMDK.', '.KLMDK.', '..KMK..', '..KMK..', '...K...'];
const INK = { K, G: '#e8c547', g: '#cfa25c', b: '#a8743a', L: '#c4ccd2', M: '#8a9aa8', D: '#5c6c7a' };
function plumb() {
  const img = hooks();
  for (const x0 of [7, 18]) {
    BOB.forEach((row, y) => [...row].forEach((c, x) => { if (c !== '.') put(img, x0 + x, 14 + y, INK[c]); }));
    for (const y of [11, 12, 13]) { put(img, x0 + 3, y, '#c9bfa0'); put(img, x0 + 2, y, K); put(img, x0 + 4, y, K); }
  }
  return img;
}

/* clear glass on steel hooks, a drop falling from each */
function cistern() {
  const img = recolour({ from: 'wolfram_earrings', metal: STEEL, stone: (x, y) => y >= 12, gem: [[70, '#5c6c7a'], [130, '#8a9aa8'], [225, '#c4ccd2'], [256, '#c8e6e0']] });
  for (const x of [9, 22]) { for (const [u, v] of [[-1, 29], [1, 29], [0, 31], [-1, 30], [1, 30], [0, 28]]) put(img, x + u, v, K); put(img, x, 29, '#a8e4ff'); put(img, x, 30, '#4fa8e8'); }
  return img;
}

/** id -> () => the icon. */
export const DRAW = Object.freeze({ needle_ring: needle, millwheel_ring: millwheel, floodgate_ring: floodgate, plumb_drops: plumb, cistern_drops: cistern });

if (isMain(import.meta.url)) {
  for (const [id, fn] of Object.entries(DRAW)) writeFileSync(join(DIR, id + '.png'), encodePNG(fn()));
  console.log('master-icons: wrote ' + Object.keys(DRAW).length + ' icons');
}
