#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/world-art/import-title-badges-2026-12-06.mjs — THE TITLE BADGES (art generation 2026-12-05, batch 47: "7 title badges").
//
//   node tools/world-art/import-title-badges-2026-12-06.mjs           write assets/icons-bundle/pixel/titles/<title id>.png for every id of TITLE_ART
//   node tools/world-art/import-title-badges-2026-12-06.mjs --check   exit 1 when a written icon differs from a fresh one; write nothing
//
// EACH BADGE IS A PIXELLAB PICK (art/world-src/gen-2026-12-05/b-icons/picks/badge_<thing>.png; the calls, the gens and every candidate in
// b-icons/note.json), finished exactly as the drop and faction icons are (import-drop-icons-2026-11-17.mjs iconOf). The title it dresses is the
// creature's trade (src/data/titles.js): a rat's tail for the Ratcatcher, a wolf's fang for the Wolfslayer, the Warden's horn, a broken crown for
// the Crownbreaker (the Rat King's), a goblin's pot lid for the Potbreaker, the grate key for the Sewerlord, the slag hammer for the Slagbreaker.
// The Titles tab draws one beside each row (src/shell/windows/character/title-art.js titleBadgeHtml). tests/pixel-icons.mjs re-runs this finish and fails on a
// file that differs (rule [drawn]).
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { encodePNG } from './png.mjs';
import { iconOf } from './import-drop-icons-2026-11-17.mjs';
import { TITLE_ART, TITLE_DIR } from '../../src/shell/windows/character/title-art.js';
import { isMain } from '../../tests/_is-main.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = join(ROOT, TITLE_DIR);
export const BADGE_PICKS = join(ROOT, 'art', 'world-src', 'gen-2026-12-05', 'b-icons', 'picks');
/** The title id -> the pick it wears. */
export const BADGE_OF = Object.freeze({
  ratcatcher: 'badge_rat_tail', wolfer: 'badge_wolf_fang', gamekeeper: 'badge_wardens_horn', knotcutter: 'badge_broken_crown',
  potbreaker: 'badge_pot_lid', grate_thief: 'badge_sewer_key', cauldron_thief: 'badge_slag_hammer', krellsbane: 'badge_iron_crown',
});
/* drawn by hand on the palette (2026-12-29): Lord Krell's iron crown, split, his fire showing through */
const HAND = join(ROOT, 'art', 'world-src', 'hand-2026-12-29'), DRAWN = Object.freeze(['krellsbane']);

/** One title's badge, finished from its pick. Pure (reads the pick). */
export const titleBadge = (id) => iconOf(BADGE_OF[id], DRAWN.includes(id) ? HAND : BADGE_PICKS);

function main() {
  const check = process.argv.includes('--check');
  let stale = 0;
  if (!check) mkdirSync(OUT, { recursive: true });
  for (const id of TITLE_ART) {
    const png = encodePNG(titleBadge(id)), file = join(OUT, id + '.png');
    if (check) { const cur = existsSync(file) ? readFileSync(file) : null; if (!cur || !cur.equals(png)) { console.error('stale: ' + id + '.png'); stale++; } }
    else writeFileSync(file, png);
  }
  const tail = ' (' + TITLE_ART.length + ' title badges)';
  if (check) { console.log((stale ? 'import-title-badges --check: ' + stale + ' stale' : 'import-title-badges --check: fresh') + tail); process.exit(stale ? 1 : 0); }
  console.log('import-title-badges: wrote' + tail);
}

if (isMain(import.meta.url)) {
  try { main(); } catch (e) { console.error('import-title-badges: ' + (e && e.message || e)); process.exit(2); }
}
