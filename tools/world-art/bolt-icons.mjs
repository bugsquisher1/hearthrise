#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/world-art/bolt-icons.mjs — THE BOLTS, ONE FAMILY, RE-DYED FROM THE IRON BOLTS (lane/crossbow-bolts, 2026-12-23)
//
// A crossbow fires bolts only (Tyler 2026-12-23), so every arrow rung has its bolt. Each new bolt is the Iron Bolts' own icon with its metal
// moved to the rung's ramp, the one the rung's arrows and arrowheads wear; the wood, the wraps and the outline stay. The store's plain bolts are
// the Plain Iron Bolts' icon the same way. No generation was spent. Every colour is an entry of art/world/palette.json, checked here.
// tests/pixel-icons.mjs rule `drawn` holds the item files to this script: edit the script and rerun it, never the PNG.
//
//   node tools/world-art/bolt-icons.mjs            write the bolts' icons, items/ and supplies/
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cloneImage, decodePNG, encodePNG } from './png.mjs';
import { inPalette } from './lock.mjs';
import { isMain } from '../../tests/_is-main.mjs';

const ART = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'assets', 'icons-bundle', 'pixel');

/* the Iron Bolts' metal, dark to light, and what each step is on a rung */
const IRON = Object.freeze(['#2c2e33', '#3a3a3e', '#4f4e52', '#6a6865', '#6e727a', '#8a867d', '#969aa1', '#aaa49a', '#c4ccd2']);
const METAL = Object.freeze({
  bronze: ['#3d2a1d', '#553a26', '#6e4c30', '#8a6440', '#8a6440', '#a88457', '#a88457', '#a88457', '#e6dcbc'],
  steel: ['#2c2e33', '#3a4652', '#3a4652', '#5c6c7a', '#5c6c7a', '#8a9aa8', '#8a9aa8', '#c4ccd2', '#c4ccd2'],
  mithril: ['#231d1f', '#2e4a52', '#2e4a52', '#4f7a80', '#4f7a80', '#86b4b4', '#86b4b4', '#c8e6e0', '#c8e6e0'],
  rune: ['#17141a', '#2c2e33', '#3a4652', '#5c6c7a', '#5c6c7a', '#4fa8e8', '#4fa8e8', '#a8e4ff', '#c8e6e0'],
  emberhead: ['#2f2723', '#2f2723', '#8e1f1f', '#8e1f1f', '#c23a2a', '#c23a2a', '#f2a03a', '#f2a03a', '#ffd36a'],
  dawnpoint: ['#3a4652', '#5c6c7a', '#5c6c7a', '#8a9aa8', '#8a9aa8', '#c4ccd2', '#c9bfa0', '#e6dcbc', '#ffd36a'],
});
/* the Plain Iron Bolts' head, dark to light */
const PLAIN_IRON = Object.freeze(['#4a4d54', '#6e727a', '#969aa1']);
const PLAIN = Object.freeze({
  steel: ['#5c6c7a', '#8a9aa8', '#c4ccd2'], mithril: ['#4f7a80', '#86b4b4', '#c8e6e0'], rune: ['#4fa8e8', '#a8e4ff', '#c8e6e0'],
  emberhead: ['#c23a2a', '#f2a03a', '#ffd36a'], dawnpoint: ['#c9bfa0', '#e6dcbc', '#ffd36a'],
});

const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const hexAt = (d, i) => '#' + [0, 1, 2].map((j) => d[i + j].toString(16).padStart(2, '0')).join('');
function dyed(file, from, to) {
  const img = cloneImage(decodePNG(readFileSync(join(ART, file))));
  for (let i = 0; i < img.data.length; i += 4) {
    const at = img.data[i + 3] ? from.indexOf(hexAt(img.data, i)) : -1;
    if (at < 0) continue;
    const c = rgb(to[at]);
    if (!inPalette(c[0], c[1], c[2])) throw new Error('bolt-icons: ' + to[at] + ' is off the world palette');
    img.data[i] = c[0]; img.data[i + 1] = c[1]; img.data[i + 2] = c[2];
  }
  return img;
}

/** item id -> () => its icon. */
export const DRAW_IMG = Object.freeze(Object.fromEntries(Object.entries(METAL).map(([k, to]) => [k + '_bolts', () => dyed('items/iron_bolts.png', IRON, to)])));
/** store row id -> () => its icon. */
export const DRAW_PLAIN = Object.freeze(Object.fromEntries(Object.entries(PLAIN).map(([k, to]) => ['plain_' + k + '_bolts', () => dyed('supplies/plain_iron_bolts.png', PLAIN_IRON, to)])));

if (isMain(import.meta.url)) {
  for (const [id, fn] of Object.entries(DRAW_IMG)) writeFileSync(join(ART, 'items', id + '.png'), encodePNG(fn()));
  for (const [id, fn] of Object.entries(DRAW_PLAIN)) writeFileSync(join(ART, 'supplies', id + '.png'), encodePNG(fn()));
  console.log('bolt-icons: wrote ' + Object.keys(DRAW_IMG).length + ' items and ' + Object.keys(DRAW_PLAIN).length + ' store rows');
}
