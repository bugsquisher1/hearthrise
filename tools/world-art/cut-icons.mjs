#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/world-art/cut-icons.mjs — A CUT'S ICON: ITS BASE'S ICON WITH THE CUT'S MARK (loot sidegrades, 2026-12-13; src/data/gear-cuts.js,
// docs/design/redesign/30-gear-cuts.md).
//
// A cut is its base piece in another shape, so its icon is the base's (tests/pixel-icons.mjs: one 32x32 file per ITEMS key, and no two
// byte-identical) with a 7x7 mark in the lower right corner that says which cut it is, the same mark on every piece:
//   Reinforced  a stone plus      (more armor)
//   Fitted      a leaf chevron up (more aim)
//   True        a gold ring       (more accuracy)
//   Heavy       a blood wedge     (more damage)
//   Fine        an amber star     (better all round; src/data/gear-profiles.js FINE)
//   Masterwork  an amber crown    (a crafter's; gear-profiles.js MASTERWORK)
// The mark sits on a shadow square so it reads on any icon. Every colour is a palette entry of hr-world-56-v2 (art/world/palette.json),
// binary alpha. The base's own file is the source: re-run this after a base icon changes.
//
//   node tools/world-art/cut-icons.mjs           write every cut's icon
//   node tools/world-art/cut-icons.mjs --check   exit 1 when a cut's icon is not what this would write
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { decodePNG, encodePNG, cloneImage } from './png.mjs';
import { isMain } from '../../tests/_is-main.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIR = join(ROOT, 'assets', 'icons-bundle', 'pixel', 'items');
const K = '#0b0a0c';
/* 5x5 glyphs, '#' the cut's colour */
export const MARKS = Object.freeze({
  reinforced: { color: '#aaa49a', rows: ['..#..', '..#..', '#####', '..#..', '..#..'] },
  fitted: { color: '#73944c', rows: ['..#..', '.###.', '##.##', '#...#', '.....'] },
  true: { color: '#e8c547', rows: ['.###.', '#...#', '#.#.#', '#...#', '.###.'] },
  heavy: { color: '#c23a2a', rows: ['#####', '#####', '.###.', '.###.', '..#..'] },
  fine: { color: '#e8c547', rows: ['..#..', '.###.', '#####', '.###.', '..#..'] },
  masterwork: { color: '#e8c547', rows: ['#.#.#', '#.#.#', '#####', '#####', '.###.'] },
});
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** The cut's icon from its base's: a copy with the mark stamped in the lower right corner. */
export function markIcon(base, cut) {
  const m = MARKS[cut];
  if (!m) throw new Error('cut-icons: no mark for ' + cut);
  const img = cloneImage(base);
  const put = (x, y, hex) => { const o = (y * img.width + x) * 4; const [r, g, b] = rgb(hex); img.data.set([r, g, b, 255], o); };
  const x0 = img.width - 7, y0 = img.height - 7;
  for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) put(x0 + x, y0 + y, K);
  m.rows.forEach((row, y) => [...row].forEach((c, x) => { if (c === '#') put(x0 + 1 + x, y0 + 1 + y, m.color); }));
  return img;
}

/** Every cut id -> its icon's bytes. */
export async function cutIcons() {
  const { CUT_OF } = await import(pathToFileURL(join(ROOT, 'src/data/gear-cuts.js')).href);
  const { ITEMS } = await import(pathToFileURL(join(ROOT, 'src/data/items.js')).href);
  const out = {};
  for (const [id, { base, cut }] of Object.entries(CUT_OF)) {
    if (!ITEMS[id]) continue;
    const src = join(DIR, base + '.png');
    if (!existsSync(src)) throw new Error('cut-icons: ' + base + ' has no icon to mark');
    out[id] = encodePNG(markIcon(decodePNG(readFileSync(src)), cut));
  }
  return out;
}

if (isMain(import.meta.url)) {
  const all = await cutIcons();
  const check = process.argv.includes('--check');
  const bad = [];
  for (const [id, bytes] of Object.entries(all)) {
    const p = join(DIR, id + '.png');
    if (check) { if (!existsSync(p) || !Buffer.from(bytes).equals(readFileSync(p))) bad.push(id); } else writeFileSync(p, bytes);
  }
  if (check && bad.length) { console.error('cut-icons --check: ' + bad.length + ' stale (run node tools/world-art/cut-icons.mjs): ' + bad.slice(0, 8).join(', ')); process.exit(1); }
  console.log('cut-icons: ' + Object.keys(all).length + ' cut icons ' + (check ? 'match' : 'written'));
}
