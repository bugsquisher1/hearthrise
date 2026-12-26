#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/world-art/bellowsmouth-icon.mjs — THE BELLOWSMOUTH WAND (src/data/signatures.js bellowsmouth_wand), drawn by hand, 2026-12-25.
//
// The Old Furnace's own bellows on a wand's handle: ribbed leather between two brass bands, and a flared mouth with the fire still in it.
// One letter a pixel, INK its color (the locked palette, art/world/palette.json); pixel-icons.mjs's `drawn` rule holds the file to it.
//
//   node tools/world-art/bellowsmouth-icon.mjs     write the PNG into assets/icons-bundle/pixel/items/
// ════════════════════════════════════════════════════════════════════════
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from '../../tests/_is-main.mjs';
import { drawRows } from './klappas-klub-icon.mjs';
import { encodePNG } from './png.mjs';

const DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'assets', 'icons-bundle', 'pixel', 'items');
const INK = Object.freeze({ a: '#0b0a0c', e: '#3d2a1d', f: '#4a2e18', h: '#553a26', i: '#6e4c30', j: '#7a4f26', k: '#c23a2a', l: '#8a6440', n: '#a8743a', o: '#f2a03a', p: '#cfa25c', r: '#ffd36a' });
const WAND = Object.freeze([
  '................................',
  '................................',
  '.....................aa.........',
  '....................appaa.......',
  '....................apkopa......',
  '...................appoorpa.....',
  '...................appprrrpa....',
  '...................appnprrrpa...',
  '...................appnnprooa...',
  '...............aa.appnnnnpokpa..',
  '............aaallarrnnnjjjpppa..',
  '...........aleellleppnjjjjjaa...',
  '...........alleeliiepnjaaaa.....',
  '...........aelleeiiiena.........',
  '..........aleelieeiiha..........',
  '...........aleeiieehhha.........',
  '...........alieeiieehha.........',
  '..........arliieehheea..........',
  '.........arrpiiieehhea..........',
  '.........alppphhheehha..........',
  '........allipnnaahaaa...........',
  '.......alliffna..a..............',
  '......alliffaa..................',
  '.....alliffa....................',
  '....alliffa.....................',
  '...alliffa......................',
  '..alliffa.......................',
  '.appiffa........................',
  'appnnfa.........................',
  '.annna..........................',
  '..ana...........................',
  '...a............................',
]);
/** id -> () => the icon. */
export const DRAW = Object.freeze({ bellowsmouth_wand: () => drawRows(WAND, INK) });

if (isMain(import.meta.url)) {
  writeFileSync(join(DIR, 'bellowsmouth_wand.png'), encodePNG(DRAW.bellowsmouth_wand()));
  console.log('bellowsmouth-icon: wrote bellowsmouth_wand.png');
}
