#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/world-art/last-pool-part-icons.mjs — THE FIVE LAST-POOL GROUNDS' PARTS AND NAMED PIECES: PLACEHOLDER ICONS, RE-DYED FROM SHIPPED
// ONES (the designer, 2026-12-15; with their five Signatures, whose PixelLab picks replaced them on 2026-12-15 (import-signature-icons-2026-12-05.mjs); the Tanyards, the Lime Kilns, Sallow Moss, the Cobalt Delvings and Gallowgate, all staged). The Art
// Director judges each and replaces it with bespoke art when its ground's art lands (art/briefs/ground-<id>.txt draws every part icon);
// then its row leaves this script.
//
// Every ITEMS key needs a 32x32 pixel icon (tests/pixel-icons.mjs). Each is a shipped icon's shape re-dyed by rank into a ramp of the
// locked palette (step-tier-icons.mjs dye) that reads its story, never its source's own ramp (the duplicate rule). Read ROWS: id, the
// shipped icon its shape is, the ramp its colour is.
// pixel-icons.mjs's `drawn` rule holds each file to what this draws: edit this script and rerun it, never the PNG.
//
//   node tools/world-art/last-pool-part-icons.mjs     write the PNGs into assets/icons-bundle/pixel/items/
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
  /* empty: every last-pool ground's parts and named pieces have their own art now (Gallowgate's the last, b1f45ba, 2026-12-15) */
});
/** id -> () => the icon. */
export const DRAW = Object.freeze(Object.fromEntries(Object.entries(ROWS).map(([id, [src, ramp]]) => {
  if (!RAMPS[ramp]) throw new Error('last-pool-part-icons: ' + id + ' names no ramp ' + ramp);
  return [id, () => dye(src, RAMPS[ramp])];
})));

if (isMain(import.meta.url)) {
  for (const [id, fn] of Object.entries(DRAW)) writeFileSync(join(DIR, id + '.png'), encodePNG(fn()));
  console.log('last-pool-part-icons: wrote ' + Object.keys(DRAW).length + ' icons');
}
