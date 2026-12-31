#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/world-art/journeyman-icons.mjs — THE LEVEL 15 RINGS AND EARRINGS (src/data/journeyman-pieces.js, 2026-12-22). No generation.
//
// Each is a shipped jewel's shape re-coloured on the locked palette's ramps, by region: the metal by its luminance, the stone (the pixels in
// `stone`) by its own. The Anvil Studs keep a pair of hooks and hang two drawn anvils from them. pixel-icons.mjs's `drawn` rule holds each
// file to what this draws: edit this script and rerun it, never the PNG.
//
//   node tools/world-art/journeyman-icons.mjs     write the PNGs into assets/icons-bundle/pixel/items/
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { withoutPicks } from './import-item-icons-2026-12-05.mjs';
import { isMain } from '../../tests/_is-main.mjs';
import { decodePNG, encodePNG } from './png.mjs';

export const DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'assets', 'icons-bundle', 'pixel', 'items');
// the Stoker's Ring and Riverstone Earrings as they were before they got pictures no other jewel shares (2026-12-25)
const FIRST = join(DIR, '..', '..', '..', '..', 'art', 'world-src', 'gen-2026-12-25-icons', 'refs');
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const put = (img, x, y, h) => { const i = (y * img.width + x) * 4; [img.data[i], img.data[i + 1], img.data[i + 2]] = hex(h); img.data[i + 3] = 255; };
const lum = (d, i) => 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
const at = (ramp, l) => ramp.find(([top]) => l < top)[1];

/* Every lit pixel of `from` on `metal`, but the ones `stone` holds on `gem`; the near-black outline stays. */
export function recolour({ from, dir = DIR, metal, gem, stone = () => false, touch = [] }) {
  const img = decodePNG(readFileSync(join(dir, from + '.png'))), d = img.data;
  for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) {
    const i = (y * img.width + x) * 4, l = lum(d, i);
    if (!d[i + 3] || l < 13) continue;
    put(img, x, y, at(stone(x, y, [d[i], d[i + 1], d[i + 2]]) ? gem : metal, l));
  }
  for (const [x, y, h] of touch) put(img, x, y, h);
  return img;
}
export const crown = (x, y) => x >= 11 && x <= 19 && y >= 6 && y <= 11;
const brown = (x, y, [r, , b]) => r > b + 14;

/* An anvil, ten wide: horn, face, waist, foot. K the outline, then dark, middle, light. */
const ANVIL = ['KKKKKKKKKK', 'KLLLLLLMLK', 'KKMMMMMMKK', '.KKMMMDKK.', '...KMDK...', '..KKMDKK..', '.KLMMMDDK.', '.KKKKKKKK.'];
const INK = { K: '#0b0a0c', D: '#2c2e33', M: '#4a4d54', L: '#969aa1' };
/* A pair of hooks alone: they stay (rows to 10), the stones under them leave. */
export function hooks() {
  const img = decodePNG(readFileSync(join(FIRST, 'riverstone_earrings_first.png')));
  for (let y = 11; y < img.height; y++) for (let x = 0; x < img.width; x++) img.data[(y * img.width + x) * 4 + 3] = 0;
  return img;
}
function anvils() {
  const img = hooks();
  for (const x0 of [5, 16]) {
    ANVIL.forEach((row, y) => [...row].forEach((c, x) => { if (c !== '.') put(img, x0 + x, 13 + y, INK[c]); }));
    /* the wire from the hook to the face */
    for (const y of [11, 12]) { put(img, x0 + 5, y, '#6e727a'); put(img, x0 + 4, y, INK.K); put(img, x0 + 6, y, INK.K); }
  }
  return img;
}

export const STEEL = [[45, '#3a4652'], [90, '#5c6c7a'], [150, '#8a9aa8'], [256, '#c4ccd2']];
export const IRON = [[45, '#2c2e33'], [80, '#4a4d54'], [125, '#6e727a'], [256, '#969aa1']];
export const BRASS = [[28, '#4a2e18'], [50, '#7a4f26'], [80, '#a8743a'], [120, '#cfa25c'], [256, '#e8c547']];
/** id -> () => the icon. */
export const DRAW = withoutPicks({
  /* a dark chip of flint in steel, one spark on it */
  flint_ring: () => recolour({ from: 'cobalt_ring', metal: STEEL, stone: crown, gem: [[120, '#2a1c14'], [170, '#3d2a1d'], [225, '#6e4c30'], [256, '#a88457']],
    touch: [[15, 7, '#ffd36a'], [14, 7, '#f2a03a'], [16, 7, '#f2a03a'], [15, 6, '#f2a03a'], [15, 8, '#f2a03a']] }),
  /* a dark iron band with the old blade's bright edge round it */
  sickle_ring: () => recolour({ from: 'throwers_ring', metal: [[60, '#2c2e33'], [100, '#3a3a3e'], [256, '#4f4e52']], stone: brown, gem: [[60, '#8a9aa8'], [256, '#c4ccd2']] }),
  /* brass, the coals still showing through the folds */
  bellows_ring: () => recolour({ from: 'stokers_ring_first', dir: FIRST, metal: BRASS, stone: (x, y, [r, g, b]) => r > 130 && r > b + 60 && !(r < 175 && g > 90), gem: [[90, '#8e1f1f'], [130, '#c23a2a'], [256, '#f2a03a']] }),
  anvil_studs: anvils,
  /* blue glass in an iron frame */
  lantern_drops: () => recolour({ from: 'dawn_earrings', metal: IRON, stone: (x, y) => y >= 13 && y <= 23 && x >= 11 && x <= 18, gem: [[110, '#2b4a6a'], [175, '#4fa8e8'], [256, '#a8e4ff']] }),
});

if (isMain(import.meta.url)) {
  for (const [id, fn] of Object.entries(DRAW)) writeFileSync(join(DIR, id + '.png'), encodePNG(fn()));
  console.log('journeyman-icons: wrote ' + Object.keys(DRAW).length + ' icons');
}
