#!/usr/bin/env node
// tools/world-art/bladecaller.mjs — THE SPIRIT BLADES HERO'S SHEET (2026-12-27; by script, no generation).
//
//   node tools/world-art/bladecaller.mjs            write art/world/wardrobe18/outfit_bladecaller.{png,json}; then build.mjs --set wardrobe18
//   node tools/world-art/bladecaller.mjs --check    exit 1 when the sheet is not the one this makes
//
// The Key Warden (outfit_sweeps_coat) is the one hero drawn with nothing in its hands, its swing an open-handed throw: the body the weapon was shown and approved
// on. That look is earned, so this is its own: the same drawing in night blue, trimmed in frost, its gold turned silver. Every color swaps for another of the
// palette (SWAP), so no pixel moves. Exit 0 · 1 --check differs · 2 harness error.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './build.mjs';
import { decodePNG, encodePNG } from './png.mjs';

const FROM = 'art/world/heroes/outfit_sweeps_coat', TO = 'art/world/wardrobe18/outfit_bladecaller';
export const SWAP = Object.freeze({
  '4f4e52': '2b4a6a', '3a3a3e': '1a2c44', '6a6865': '4f7a80', '8a867d': '86b4b4',                                  // the coat
  'c23a2a': 'a8e4ff', '8e1f1f': '4fa8e8', '5e1a1f': '2b4a6a', '3e1216': '1a2c44',                                  // its trim
  'ffd36a': 'c8e6e0', 'e8c547': 'c4ccd2', 'f2a03a': '8a9aa8',                                                      // the clasp
  '6e4c30': '4a4d54', '8a6440': '6e727a', '553a26': '2c2e33', '3d2a1d': '231d1f',                                  // leather
});

const img = decodePNG(readFileSync(join(ROOT, FROM + '.png'))), hex = (i) => [0, 1, 2].map((k) => img.data[i + k].toString(16).padStart(2, '0')).join('');
for (let i = 0; i < img.data.length; i += 4) {
  const to = img.data[i + 3] ? SWAP[hex(i)] : null;
  if (to) for (let k = 0; k < 3; k++) img.data[i + k] = parseInt(to.slice(k * 2, k * 2 + 2), 16);
}
const side = JSON.parse(readFileSync(join(ROOT, FROM + '.json'), 'utf8'));
Object.assign(side, { id: 'outfit_bladecaller', source: 'outfit_bladecaller.png', notes: 'Made by tools/world-art/bladecaller.mjs from outfit_sweeps_coat (PixelLab character 2abf0617-bb4c-4dcc-83e3-2a8f9cc9f207): its frames, their colors swapped one for one inside the palette. No generation.' });
const png = encodePNG(img), json = JSON.stringify(side, null, 2) + '\n', at = (e) => join(ROOT, TO + e);
if (process.argv.includes('--check')) {
  const same = existsSync(at('.png')) && readFileSync(at('.png')).equals(png) && readFileSync(at('.json'), 'utf8') === json;
  console.log(same ? 'bladecaller: the sheet is this script\'s' : 'bladecaller: the sheet is not what this script makes: run it, then build.mjs --set wardrobe18');
  process.exitCode = same ? 0 : 1;
} else {
  mkdirSync(join(ROOT, 'art/world/wardrobe18'), { recursive: true });
  writeFileSync(at('.png'), png); writeFileSync(at('.json'), json);
  console.log('wrote ' + TO);
}
