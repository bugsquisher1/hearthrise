#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/world-art/new-weapon-signature-icons.mjs — THE CHAIN SCYTHE'S, THE JAVELIN'S AND THE GRIMOIRE'S SIGNATURES (src/data/signatures.js #56 to #58, #60 to #62), 2026-12-25.
//
// STAND-INS for the three whose drawing is still owed (the other three are picks: import-signature-icons-2026-12-05.mjs PICKS_NEW_WEAPONS).
// A scythe with a logger's hook on its chain; a javelin across a shield; a split fence stake.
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
const HOBBS_COME_ALONG = Object.freeze([
  '................................',
  '................................',
  '............aaaaaaa.............',
  '.........aaaDDDDDDDaaa..........',
  '........aDDDBBBBBBBDDDa.........',
  '......aaDBBBBBBBBBBBBBa.........',
  '.....aDDBBBBBBBBBEEEEaaa........',
  '....aDDBBBBBBEEEEaaaaEDBa.......',
  '....aDBBBBBEEEaaa...aDDBa.......',
  '...aDBBBBBEEaa......aDBBa.......',
  '..aDBBBBBEaa........aaaaaaa.....',
  '..aDBBBBEa.........amlBaEDDa....',
  '..aDBBBEa.....azzaamljaaEada....',
  '.aDBBBEEa.....zyzamlja.aEada....',
  '.aDBBBEa.......zyalja..aDdEa....',
  '.aDBBEEa.......amlja....aada....',
  '.adBBEa.......amlja.....aEDDa...',
  '.adBBEa......aEDja......aEada...',
  '.adBBEa.....amlBa.......aEada...',
  '.adBEa.....amlja........aDEda...',
  '..aaa.....amlja.........aada....',
  '.........amlja.........aCBaa....',
  '........amlja..........aBBa.....',
  '.......amlja..........aFFFFa....',
  '......aEDja...........akkkka....',
  '.....amlBa.............aECa.....',
  '...aamlja...............aECa....',
  '..aEDaja...........aa....aECa...',
  '..aDBaa...........aEa....aCCa...',
  '...aaa............aCEaaaECCa....',
  '...................aCEEECCa.....',
  '....................aCCCCa......',
]);
const GATEKEEPERS_ANSWER = Object.freeze([
  '................................',
  '.............................a..',
  '...........................aaEa.',
  '.........................aaxEa..',
  '.......................aaExEDa..',
  '......................aEExEDa...',
  '.....................aEExxDCa...',
  '...........aaaaaaaa..aExxDCa....',
  '.........aaEEEEEEEEaaaxxDCCa....',
  '.......aaEEEEEEEEEEEEaxDCCa.....',
  '......aaEEEaaaIIaaaEaBBaaa......',
  '......aEEEazzzIIzzyakiaa........',
  '.....aEEEazzzzIIzyaliaDDa.......',
  '.....aEEazzzzzIIyakiaaDDa.......',
  '....aEEazzzzzzIIakiayyaDDa......',
  '....aEEazzzzzaaakiayyyaDDa......',
  '....aEEazzzzaIakiayyyyaDCa......',
  '....aEEFFFFFaaBIaaFFFFFCCa......',
  '....aEEFFFFFaIBaIaFFFFFCCa......',
  '....aEEazzyaBIaIIayvvvaCCa......',
  '....aEEazyaIBaaaayvvvvaCCa......',
  '....aEEayaBIayIIyvvvvvaCCa......',
  '.....aEEaliayyIIvvvvvaCCa.......',
  '.....aEakiayyyIIvvvvaCCCa.......',
  '......akiaayyyIIvvvaCCCa........',
  '.....akiaDDaaaIIaaaCCCaa........',
  '....akiaaDDDDDCCCCCCCaa.........',
  '...alia..aaDDCCCCCCaa...........',
  '..aDCa.....aaaaaaaa.............',
  '.aDCa...........................',
  '..aa............................',
  '................................',
]);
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
  hobbs_come_along: () => drawRows(HOBBS_COME_ALONG, INK),
  gatekeepers_answer: () => drawRows(GATEKEEPERS_ANSWER, INK),
  old_splinter: () => drawRows(OLD_SPLINTER, INK),
});

if (isMain(import.meta.url)) {
  for (const [id, draw] of Object.entries(DRAW)) writeFileSync(join(DIR, id + '.png'), encodePNG(draw()));
  console.log('new-weapon-signature-icons: wrote ' + Object.keys(DRAW).length);
}
