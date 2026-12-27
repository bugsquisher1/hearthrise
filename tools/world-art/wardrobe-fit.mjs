#!/usr/bin/env node
// tools/world-art/wardrobe-fit.mjs — A WARDROBE LOOK STANDS INSIDE THE FIGURE (lane/wardrobe-art 2026-12-14).
//
// The Character window draws a hero through FIGURE_BODY (src/render/outfit-sprite.js, 42 x 45 of the 64 px frame) and tests/character-window.mjs
// CW-10 proves no idle px lies outside it. A generated look can carry a tip of a staff or a plume a px past it: this clears every idle px
// outside FIGURE on the wardrobe sheets. A look in FIGURE_WIDE (wings, a drawn spread the portrait crops by design) is left whole.
//
//   node tools/world-art/wardrobe-fit.mjs           clear the idle px outside FIGURE on every wardrobe sheet
//   node tools/world-art/wardrobe-fit.mjs --check   exit 1 when a sheet's idle still has one
// Run after idle-legs.mjs, before build.mjs. Idempotent.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodePNG, encodePNG } from './png.mjs';
import { FIGURE_BODY, FIGURE_WIDE } from '../../src/render/outfit-sprite.js';
import { WARDROBE_SETS } from './wardrobe-looks.mjs';
import { SKIN_SETS } from './skin-looks.mjs';
import { isMain } from '../../tests/_is-main.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const FACINGS = ['s', 'e', 'n', 'w', 'se', 'sw', 'ne', 'nw'];

/** Clear the idle px of `sheet` (sidecar `sc`) outside FIGURE; returns how many it cleared. A breath's lifted head keeps its one row above (calm-breath.mjs): a portrait draws the still. */
export function fitIdle(sheet, sc) {
  const [fx, fy, fw, fh] = FIGURE_BODY;
  let cleared = 0, row = 0;
  for (const a of sc.anims) for (const d of FACINGS) {
    if (!a.dirs[d]) continue;
    if (a.name === 'idle') for (let c = 0; c < a.dirs[d]; c++) for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
      if (x >= fx && y >= fy - (c ? 1 : 0) && x < fx + fw && y < fy + fh) continue;
      const i = ((row * 64 + y) * sheet.width + c * 64 + x) * 4 + 3;
      if (sheet.data[i]) { sheet.data[i] = 0; cleared++; }
    }
    row++;
  }
  return cleared;
}

if (isMain(import.meta.url)) {
  const check = process.argv.includes('--check');
  let bad = 0;
  for (const set of WARDROBE_SETS.concat(SKIN_SETS)) for (const f of readdirSync(join(ROOT, 'art/world', set)).filter((f) => f.endsWith('.json'))) {
    const sc = JSON.parse(readFileSync(join(ROOT, 'art/world', set, f), 'utf8'));
    if (FIGURE_WIDE.includes(sc.id)) continue;
    const file = join(ROOT, 'art/world', set, sc.source), sheet = decodePNG(readFileSync(file));
    const n = fitIdle(sheet, sc);
    if (!n) continue;
    bad++;
    console.log((check ? '  ✗ ' : '  ✓ ') + set + '/' + sc.id + ': ' + n + ' idle px outside the figure ' + (check ? '' : 'cleared'));
    if (!check) writeFileSync(file, encodePNG(sheet));
  }
  if (check && bad) process.exit(1);
  console.log(check ? 'wardrobe-fit: every idle stands inside the figure' : 'wardrobe-fit: ' + bad + ' sheet(s) written');
}
