#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/world-art/bellstone-part-icons.mjs — BELLSTONE CUT'S FIVE PARTS AND BRILL'S CROSSBOW: PLACEHOLDER ICONS, RE-DYED FROM SHIPPED ONES
// (the designer, 2026-12-13; the Art Director judges each and replaces it with bespoke art when the Cut's art lands).
//
// Every ITEMS key needs a 32x32 pixel icon (tests/pixel-icons.mjs). Each part is a shipped part's shape re-dyed by rank into a ramp of
// the locked palette (step-tier-icons.mjs dye) that reads its story, never its source's own ramp (the duplicate rule):
//   deserters_buckle   the Ford's Pike Band in wolfram gray (the company's iron, the mark filed off)
//   jackdaw_hoard      the Toll Token in dawn's bright metal (the shiny things a jackdaw steals)
//   bowmans_fletching  the Crow Quill in cerecloth's pale gray (goose feathers)
//   pit_silt           the Sluice Crust in duskweave's dark blue-gray (black pit water)
//   brills_tally       the Ledger Leaf in rowan red (a sergeant's tally)
//   brills_crossbow    the Oak Crossbow in ember red (Sergeant Brill's named crossbow, a bane on the drowned)
// pixel-icons.mjs's `drawn` rule holds each file to what this draws: edit this script and rerun it, never the PNG.
//
//   node tools/world-art/bellstone-part-icons.mjs     write the six PNGs into assets/icons-bundle/pixel/items/
// ════════════════════════════════════════════════════════════════════════
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from '../../tests/_is-main.mjs';
import { encodePNG } from './png.mjs';
import { dye, RAMPS } from './step-tier-icons.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIR = join(ROOT, 'assets', 'icons-bundle', 'pixel', 'items');

/* id -> [the shipped icon its shape is, the ramp its colour is] */
const ROWS = Object.freeze({
  deserters_buckle: ['pike_band', 'wolfram'],
  jackdaw_hoard: ['toll_token', 'dawn'],
  bowmans_fletching: ['crow_quill', 'cerecloth'],
  pit_silt: ['sluice_crust', 'duskweave'],
  brills_tally: ['ledger_leaf', 'rowan'],
  brills_crossbow: ['oak_crossbow', 'ember'],
});
/** id -> () => the icon. */
export const DRAW = Object.freeze(Object.fromEntries(Object.entries(ROWS).map(([id, [src, ramp]]) => {
  if (!RAMPS[ramp]) throw new Error('bellstone-part-icons: ' + id + ' names no ramp ' + ramp);
  return [id, () => dye(src, RAMPS[ramp])];
})));

if (isMain(import.meta.url)) {
  for (const [id, fn] of Object.entries(DRAW)) writeFileSync(join(DIR, id + '.png'), encodePNG(fn()));
  console.log('bellstone-part-icons: wrote ' + Object.keys(DRAW).length + ' icons');
}
