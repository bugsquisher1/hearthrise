#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/world-art/tuning-spork-icon.mjs — THE TUNING SPORK (src/data/tuning-spork.js), drawn by hand, 2026-12-31.
//
// A steel spork the size of a warhammer, one tine bent, a dinner napkin knotted at the neck. One letter a pixel, INK its color (the locked
// palette, art/world/palette.json); pixel-icons.mjs's `drawn` rule holds the file to it.
//
//   node tools/world-art/tuning-spork-icon.mjs     write the PNG into assets/icons-bundle/pixel/items/
// ════════════════════════════════════════════════════════════════════════
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from '../../tests/_is-main.mjs';
import { encodePNG } from './png.mjs';
import { drawRows } from './klappas-klub-icon.mjs';

const DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'assets', 'icons-bundle', 'pixel', 'items');
const INK = Object.freeze({ a: '#0b0a0c', c: '#3a4652', d: '#5c6c7a', e: '#8a9aa8', f: '#c4ccd2', g: '#4a2e18', h: '#7a4f26', i: '#a8743a', j: '#cfa25c', l: '#5e1a1f', m: '#8e1f1f', n: '#c23a2a', o: '#e6dcbc', q: '#2a1c14' });
const SPORK = Object.freeze([
  '......................a.........',
  '....................aafa........',
  '...................affeda.......',
  '..................affeda.aaa....',
  '.................affeddaaffea...',
  '................affeddaaffea....',
  '...............affffdaaffedda...',
  '..............affffccdffedda....',
  '.............afffccccdfedda.....',
  '............afffccccddddda.a....',
  '............affcccccdddeeaafaaa.',
  '............affccccddddeffffeeea',
  '............afcccccdddeefeeddda.',
  '............afccccddddefedddaa..',
  '............affcccdddeefddda....',
  '............anfccddddefddda.....',
  '...........annnfcdddffddda......',
  '...........annmmfeffeddda.......',
  '..........ahimmlleeeddda........',
  '.........aihhgllaomaaaa.........',
  '........ahiggqaaanmoa...........',
  '.......aihhqga..anoma...........',
  '......ahiggqa....anmoa..........',
  '.....aihhqga.....anoma..........',
  '...aaiiggqa......aommoa.........',
  '..ajjihqga........anoma.........',
  '.ajjjigga.........aoama.........',
  '.ajjiiga...........a.a..........',
  '..aiigga........................',
  '...agga.........................',
  '....aa..........................',
  '................................',
]);

/** id -> () => the icon. */
export const DRAW = Object.freeze({ tuning_spork: () => drawRows(SPORK, INK) });

if (isMain(import.meta.url)) {
  writeFileSync(join(DIR, 'tuning_spork.png'), encodePNG(DRAW.tuning_spork()));
  console.log('tuning-spork-icon: wrote tuning_spork.png');
}
