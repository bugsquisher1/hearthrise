#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/world-art/import-signature-icons-2026-12-05.mjs — THE 46 SIGNATURES' ICONS (src/data/signatures.js; the id is the piece's item id).
//
//   node tools/world-art/import-signature-icons-2026-12-05.mjs           write assets/icons-bundle/pixel/items/<id>.png for every id
//   node tools/world-art/import-signature-icons-2026-12-05.mjs --check   exit 1 when a written icon differs from a fresh one; write nothing
//
// EACH ICON IS A PIXELLAB PICK (art/world-src/gen-2026-12-05/a1-batch/picks/<id>.png; the calls, the gens and every candidate in
// a1-batch/note.json), finished exactly as the drop icons are (import-drop-icons-2026-11-17.mjs `finish`: centred on the 32 px cell, the
// outline closed, on the palette, binary alpha). They replace the eight tools/world-art/signature-icons.mjs drew by rule on 2026-11-28,
// when no generator was reachable. An id with no pick is an error: nothing here is drawn by hand.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { encodePNG } from './png.mjs';
import { PICKED } from './import-item-icons-2026-12-05.mjs';
import { iconOf } from './import-drop-icons-2026-11-17.mjs';
import { SIGNATURES } from '../../src/data/signatures.js';
import { isMain } from '../../tests/_is-main.mjs';
import { DRAW as CAPE_ICONS } from './cape-icons.mjs';
import { DRAW as KLUB_ICONS } from './klappas-klub-icon.mjs';
import { DRAW as BELLOWSMOUTH_ICONS } from './bellowsmouth-icon.mjs';
import { DRAW as LAST_POOL_PLACEHOLDERS } from './last-pool-part-icons.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = join(ROOT, 'assets', 'icons-bundle', 'pixel', 'items');
export const PICKS = join(ROOT, 'art', 'world-src', 'gen-2026-12-05', 'a1-batch', 'picks');
/** The second round's picks (d8-s4, read at x8 beside the shipped one): only where one beats it. The Charred Sabre's c48 has the orange ember cracks its
    brief names ("glowing ember cracks along the edge"); the shipped pick's cracks are dull red. The other 45 stay: the second round's candidates are the
    same drawings with small changes (read at x3: g1 to g5 and the named sheet, whose slots do not follow their ids; the necks and the Trait groups were not read), none clearly better. */
export const PICKS_S4 = join(ROOT, 'art', 'world-src', 'gen-2026-12-05', 'd8-s4', 'picks');
const SECOND = new Set(['charred_sabre']);
/** Batch 6's five (the last-pool grounds' Signatures, 2026-12-15): PixelLab picks on lane/art-gen-2026-12-14 98e12ef, 32x32, binary alpha (their
    calls and gens in that folder's note.json and import-list.json). They replaced the re-dyed placeholders of last-pool-part-icons.mjs. */
export const PICKS_LAST_POOL = join(ROOT, 'art', 'world-src', 'gen-2026-12-14', 'signatures-last-pool', 'picks');
const LAST_POOL = new Set(['fleshers_strop', 'burnmasters_tally', 'sallows_wreath', 'kobold_idol', 'grave_lantern']);
/** Batch 7's one (Quarry Chain, 2026-12-22): a pick drawn on lane/art-gen-2026-12-14, 32x32, binary alpha. */
export const PICKS_GAPS = join(ROOT, 'art', 'world-src', 'gen-2026-12-14', 'items-gaps', 'picks');
const GAPS = new Set(['quarry_chain']);
/** The new weapons' (2026-12-25): picks drawn on claude/project-thread-7ik9ml 964f37ca2f, 44a86c98b8 and d01e6d7a7e, 32x32, binary alpha. */
export const PICKS_NEW_WEAPONS = join(ROOT, 'art', 'world-src', 'gen-2026-12-25-icons', 'new-weapon-signatures');
const NEW_WEAPONS = new Set(['hobbs_come_along', 'sowers_regret', 'gatekeepers_answer', 'old_splinter', 'next_of_kin', 'hags_long_list']);

/** Spirit Blades' two (2026-12-27) are drawn by spirit-blade-icons.py, no pick. */
const SCRIPTED = new Set(['the_fourth_blade', 'lantern_moths']);

/** Every Signature's piece, in the data's order. */
/* an id still drawn as a placeholder by last-pool-part-icons.mjs has no pick yet and stays out */
export const SIGNATURE_PICK_IDS = Object.freeze((Array.isArray(SIGNATURES) ? SIGNATURES : Object.values(SIGNATURES)).map((s) => s.id)
  .filter((id) => !Object.hasOwn(LAST_POOL_PLACEHOLDERS, id) && !Object.hasOwn(CAPE_ICONS, id) && !Object.hasOwn(KLUB_ICONS, id) && !Object.hasOwn(BELLOWSMOUTH_ICONS, id) && !PICKED.has(id) && !SCRIPTED.has(id)));   // the Sergeant's cape was drawn as a sash: cape-icons.mjs

/** One Signature's icon from its pick, finished and checked. */
export const signaturePick = (id) => iconOf(id, LAST_POOL.has(id) ? PICKS_LAST_POOL : GAPS.has(id) ? PICKS_GAPS : NEW_WEAPONS.has(id) ? PICKS_NEW_WEAPONS : SECOND.has(id) ? PICKS_S4 : PICKS);

function main() {
  const check = process.argv.includes('--check');
  let stale = 0;
  for (const id of SIGNATURE_PICK_IDS) {
    const png = encodePNG(signaturePick(id)), file = join(OUT, id + '.png');
    if (check) { const cur = existsSync(file) ? readFileSync(file) : null; if (!cur || !cur.equals(png)) { console.error('stale: ' + id + '.png'); stale++; } }
    else writeFileSync(file, png);
  }
  const tail = ' (' + SIGNATURE_PICK_IDS.length + ' Signature icons)';
  if (check) { console.log((stale ? 'import-signature-icons --check: ' + stale + ' stale' : 'import-signature-icons --check: fresh') + tail); process.exit(stale ? 1 : 0); }
  console.log('import-signature-icons: wrote' + tail);
}

if (isMain(import.meta.url)) {
  try { main(); } catch (e) { console.error('import-signature-icons: ' + (e && e.message || e)); process.exit(2); }
}
