#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/world-art/klappas-klub-icon.mjs — KLAPPA'S KLUB (src/data/signatures.js klappas_club), drawn by hand, 2026-12-24.
//
// A baseball bat charred black in the Hearth, nine spines and a bronze band, with a K still burning in it. The player it is named for picked
// it. One letter a pixel, INK its color (the locked palette, art/world/palette.json); pixel-icons.mjs's `drawn` rule holds the file to it.
//
//   node tools/world-art/klappas-klub-icon.mjs     write the PNG into assets/icons-bundle/pixel/items/
// ════════════════════════════════════════════════════════════════════════
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from '../../tests/_is-main.mjs';
import { encodePNG } from './png.mjs';

const DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'assets', 'icons-bundle', 'pixel', 'items');
const INK = Object.freeze({ a: '#0b0a0c', b: '#17141a', c: '#231d1f', d: '#2f2723', e: '#3d2a1d', f: '#4a2e18', g: '#3a3a3e', h: '#553a26', i: '#6e4c30', j: '#7a4f26', k: '#c23a2a', l: '#8a6440', m: '#6a6865', n: '#a8743a', o: '#f2a03a', p: '#cfa25c', q: '#c9bfa0', r: '#ffd36a', s: '#e6dcbc' });
const KLUB = Object.freeze([
  '.............................aa.',
  '.....................a......aqsa',
  '....................asaaaaaaqsa.',
  '.....................asqmmmmqa..',
  '..................a..aqqmgggda..',
  '.................asaammmggdddca.',
  '..................asqmmggkddcca.',
  '...............a..aqqmggdkdccba.',
  '..............asaammoggkddcccqqa',
  '...............asqmmrgoddcccbqqa',
  '...............aqqmgrrddcccbbaas',
  '.............a.ammggodocccbba..a',
  '............asaamggdkdckcbqqa...',
  '.............asqmgdddcccbbqqa...',
  '.............aqqgkkdcccbbaaasa..',
  '.............amggddcccqqa...a...',
  '.............amgddccbbqqa.......',
  '............apgdccqqaaaasa......',
  '...........ampnccbqqa...a.......',
  '..........aigdjfaaaasa..........',
  '.........allicba....a...........',
  '........aihheea.................',
  '.......allihea..................',
  '......aihhhea...................',
  '....aallihea....................',
  '...apihhhea.....................',
  '..apppihea......................',
  '..appnjea.......................',
  '...anjjfa.......................',
  '....ajfa........................',
  '.....aa.........................',
  '................................',
]);

/** Rows of letters as a 32 px picture, each letter its color in `ink`. */
export function drawRows(rows, ink) {
  const data = new Uint8Array(32 * 32 * 4);
  rows.forEach((row, y) => [...row].forEach((c, x) => {
    if (c === '.') return;
    data.set([1, 3, 5].map((i) => parseInt(ink[c].slice(i, i + 2), 16)).concat(255), (y * 32 + x) * 4);
  }));
  return { width: 32, height: 32, data };
}
/** id -> () => the icon. */
export const DRAW = Object.freeze({ klappas_club: () => drawRows(KLUB, INK) });

if (isMain(import.meta.url)) {
  writeFileSync(join(DIR, 'klappas_club.png'), encodePNG(DRAW.klappas_club()));
  console.log('klappas-klub-icon: wrote klappas_club.png');
}
