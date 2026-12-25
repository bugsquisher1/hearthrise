#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/world-art/new-weapon-signature-icons.mjs — THE CHAIN SCYTHE'S, THE JAVELIN'S AND THE GRIMOIRE'S SIGNATURES (src/data/signatures.js #56 to #58, #60 to #62), 2026-12-25.
//
// A STAND-IN for the one whose drawing is still owed, a split fence stake (the other five are picks: import-signature-icons-2026-12-05.mjs PICKS_NEW_WEAPONS).
// One letter a pixel, INK its color (the locked palette, art/world/palette.json); pixel-icons.mjs's `drawn` rule holds each file to it.
//
//   node tools/world-art/new-weapon-signature-icons.mjs     write the PNGs into assets/icons-bundle/pixel/items/
// ════════════════════════════════════════════════════════════════════════
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from '../../tests/_is-main.mjs';
import { drawRows } from './klappas-klub-icon.mjs';
import { encodePNG } from './png.mjs';

const DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'assets', 'icons-bundle', 'pixel', 'items');
const INK = Object.freeze({ J: '#a8743a', a: '#0b0a0c', c: '#2f2723', d: '#3a3a3e', e: '#4f4e52', f: '#6a6865', g: '#8a867d', h: '#aaa49a', i: '#3d2a1d', j: '#553a26', k: '#6e4c30', l: '#8a6440', m: '#a88457', n: '#c49a5c', q: '#557a3e', r: '#73944c', s: '#c9bfa0', t: '#e6dcbc', v: '#5e1a1f', w: '#f2a03a', x: '#ffd36a', y: '#8e1f1f', z: '#c23a2a', A: '#7ccf4a', B: '#4a4d54', C: '#6e727a', D: '#969aa1', E: '#c4ccd2', F: '#cfa25c', G: '#4a5a2a', H: '#6b7a38', I: '#e8c547' });
const OLD_SPLINTER = Object.freeze([
  '................................',
  '..........................a.....',
  '.........................aat..t.',
  '.....................a..aattmt..',
  '....................ataaattmta..',
  '...................ataaattmtaa..',
  '...................anaattmmaa...',
  '..................anaattmmaa....',
  '..................anattmmaa.....',
  '.................antttmmaa......',
  '.................tnttmmaa.......',
  '...............amnttmmma...aa...',
  '..............atmntmmmmaaaatta..',
  '..............mtmmkmmmaannnaa...',
  '.............EBmmkkkmannaaa.....',
  '............mmEBkkkka.aa........',
  '...........mmnmDBkka............',
  '..........mmmnkkCBa.............',
  '.........mmmmkkkkCB.............',
  '........EBmmkkkka...............',
  '.......mmEBkkkka................',
  '......mmmmDBkka.................',
  '.....mmmmkkCBa..................',
  '....mmmmkkkkCB..................',
  '...mmmmkkkka....................',
  '..mmmmkkkka.....................',
  '.mmmmkkkka......................',
  '.mmmkkkka.......................',
  '..mkkkka........................',
  '...kkka.........................',
  '....ka..........................',
  '................................',
]);
/** id -> () => the icon. */
export const DRAW = Object.freeze({
  old_splinter: () => drawRows(OLD_SPLINTER, INK),
});

if (isMain(import.meta.url)) {
  for (const [id, draw] of Object.entries(DRAW)) writeFileSync(join(DIR, id + '.png'), encodePNG(draw()));
  console.log('new-weapon-signature-icons: wrote ' + Object.keys(DRAW).length);
}
