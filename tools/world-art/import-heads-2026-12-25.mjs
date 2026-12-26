#!/usr/bin/env node
// tools/world-art/import-heads-2026-12-25.mjs — THE FACES OF THE REDRAWN CREATURES (the art sweep, 2026-12-25): the 32 px heads a creature is named with
// (the enemy bar, the Bestiary, Tasks), drawn again beside its new body so the two are the same animal.
//
//   node tools/world-art/import-heads-2026-12-25.mjs           write assets/icons-bundle/pixel/heads/<id>.png for every pick
//   node tools/world-art/import-heads-2026-12-25.mjs --check   exit 1 when a written head differs from a fresh one; write nothing
//
// SOURCE: art/world-src/gen-2026-12-25-icons/heads/picks/<creature id>.png, one PixelLab pick each (the calls are in heads/note.json), locked to the
// world's palette as the item icons are. The file is the CREATURE's id, never its drawing's (src/data/monster-art.js headPathFor); the Ledger Wight
// alone has no face of his own name, so his is wight.png.
import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { encodePNG } from './png.mjs';
import { iconOf } from './import-drop-icons-2026-11-17.mjs';
import { isMain } from '../../tests/_is-main.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const PICKS = join(ROOT, 'art/world-src/gen-2026-12-25-icons/heads/picks');
const OUT = join(ROOT, 'assets/icons-bundle/pixel/heads');

/** The creatures whose face this file owns. */
export const HEAD_PICK_IDS = Object.freeze(readdirSync(PICKS).filter((f) => f.endsWith('.png')).map((f) => f.slice(0, -4)).sort());

if (isMain(import.meta.url)) {
  const check = process.argv.includes('--check');
  let stale = 0;
  for (const id of HEAD_PICK_IDS) {
    const png = encodePNG(iconOf(id, PICKS)), file = join(OUT, id + '.png');
    if (!check) writeFileSync(file, png);
    else if (!existsSync(file) || !readFileSync(file).equals(png)) { stale++; console.error('stale: ' + id + '.png'); }
  }
  console.log('import-heads-2026-12-25' + (check ? ' --check: ' + (stale ? stale + ' stale' : 'fresh') : ': wrote') + ' (' + HEAD_PICK_IDS.length + ' heads)');
  process.exit(stale ? 1 : 0);
}
