#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/world-art/import-item-icons-2026-12-05.mjs — 31 ITEM ICONS REDRAWN (the art direction pass's icon outliers, brief 48): the rings
// and earrings and the cerecloth, eelskin and samite sets, whose shipped icons read as twins of one another in the Bag. The batch's 6 wands
// and 8 bows are NOT imported: ladder-icons.mjs and step-tier-icons.mjs re-dye the crossbows and the step wands from them, and those came
// out worse (red stocks, a wand that reads as a wrench). Their picks wait in b-icons/picks for the Art Director.
//
//   node tools/world-art/import-item-icons-2026-12-05.mjs           write assets/icons-bundle/pixel/items/<id>.png for every id
//   node tools/world-art/import-item-icons-2026-12-05.mjs --check   exit 1 when a written icon differs from a fresh one; write nothing
//
// EACH ICON IS A PIXELLAB PICK (art/world-src/gen-2026-12-05/b-icons/picks/<id>.png; the calls, the gens and every candidate in
// b-icons/note.json), finished exactly as the drop icons are (import-drop-icons-2026-11-17.mjs `finish`). An id with no pick is an error.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { encodePNG } from './png.mjs';
import { iconOf } from './import-drop-icons-2026-11-17.mjs';
import { isMain } from '../../tests/_is-main.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = join(ROOT, 'assets', 'icons-bundle', 'pixel', 'items');
export const PICKS = join(ROOT, 'art', 'world-src', 'gen-2026-12-05', 'b-icons', 'picks');

/** The ids, by family. */
export const ITEM_PICK_IDS = Object.freeze([
  /* rings and earrings */ 'copper_ring', 'cobalt_ring', 'cobalt_earrings', 'wolfram_ring', 'wolfram_earrings', 'ember_ring', 'ember_earrings',
  'dawn_ring', 'dawn_earrings', 'dragon_gem_earrings', 'spellstone_ring',
  /* cerecloth */ 'cerecloth_helmet', 'cerecloth_body', 'cerecloth_cloak', 'cerecloth_gloves', 'cerecloth_belt', 'cerecloth_pants', 'cerecloth_boots',
  /* eelskin */ 'eelskin_helmet', 'eelskin_body', 'eelskin_gloves', 'eelskin_belt', 'eelskin_pants', 'eelskin_boots',
  /* samite */ 'samite_helmet', 'samite_body', 'samite_cloak', 'samite_gloves', 'samite_belt', 'samite_pants', 'samite_boots',
]);

/** One item's icon from its pick, finished and checked. */
export const itemPick = (id) => iconOf(id, PICKS);

function main() {
  const check = process.argv.includes('--check');
  let stale = 0;
  for (const id of ITEM_PICK_IDS) {
    const png = encodePNG(itemPick(id)), file = join(OUT, id + '.png');
    if (check) { const cur = existsSync(file) ? readFileSync(file) : null; if (!cur || !cur.equals(png)) { console.error('stale: ' + id + '.png'); stale++; } }
    else writeFileSync(file, png);
  }
  const tail = ' (' + ITEM_PICK_IDS.length + ' item icons)';
  if (check) { console.log((stale ? 'import-item-icons --check: ' + stale + ' stale' : 'import-item-icons --check: fresh') + tail); process.exit(stale ? 1 : 0); }
  console.log('import-item-icons: wrote' + tail);
}

if (isMain(import.meta.url)) {
  try { main(); } catch (e) { console.error('import-item-icons: ' + (e && e.message || e)); process.exit(2); }
}
