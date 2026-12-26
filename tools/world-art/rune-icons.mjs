#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/world-art/rune-icons.mjs — THE RUNE TIERS' ICONS, FROM EACH FAMILY'S CHALKED RUNE
// (lane b-spell-content, 2026-10-23; Art Director to judge and replace with bespoke art).
//
// Runes became family x tier items (src/data/stonecraft.js, src/data/runes.js) and every
// item needs a 32x32, palette-locked, binary-alpha icon (tests/pixel-icons.mjs). The
// designer's idea for the tiers (d3-tiers, 10-23): one Blank Rune for every tier, "the
// deeper the mark, the stronger the rune", the icon shows the numeral. So each family's
// CHALKED rune (the shipped tablet with the family's mark, version I) is the source, and
// Scored, Etched, Carved and Graven are that tablet with the tier's Roman numeral (II..V)
// in gold, outlined in shadow, in the bottom-right corner. Only palette colours are
// written, with binary alpha, so the output stays inside the locked palette.
//
// THE STORE'S RUNES (supply-basics.js, one a family a tier) are the Chalked tablet in plain stone: every
// colour mapped by its lightness onto the shadow and stone ramps, so the basic rune reads as the
// crafted one, with only the carved mark in a dull shade of its element (icon audit, 2026-12-25: six gray runes were told
// apart by their marks alone); a deeper one carries its tier's numeral (the rune ladder, 2026-11-05, no generations).
// The Ice and Poison Chalked tablets were recoloured once from the old Chaos and Death Rune tablets
// (frost and venom ramps on the mark); every other Chalked tablet is its family's old rune icon.
//
//   node tools/world-art/rune-icons.mjs           write the deeper tiers and their store runes of every crafted family
//   node tools/world-art/rune-icons.mjs --check   exit 1 when a written tier icon differs from a fresh one
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { decodePNG, encodePNG } from './png.mjs';
import { snapTo } from './lock.mjs';
import { PALETTE } from './palette.mjs';
import { isMain } from '../../tests/_is-main.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIR = join(ROOT, 'assets', 'icons-bundle', 'pixel', 'items');
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const GOLD = rgb('#e8c547');
const SHADOW = rgb('#0b0a0c');

/* The numerals, 5 rows high: '#' = a gold pixel. Joined by a one-pixel gap. */
const GLYPH = Object.freeze({ I: ['#', '#', '#', '#', '#'], V: ['#.#', '#.#', '#.#', '#.#', '.#.'] });
const NUMERAL = Object.freeze(['I', 'II', 'III', 'IV', 'V']);

/** The numeral `n` (1..5) as rows of '#'/'.', glyphs a pixel apart. */
export function numeralRows(n) {
  const parts = NUMERAL[n - 1].split('').map((c) => GLYPH[c]);
  return [0, 1, 2, 3, 4].map((y) => parts.map((g) => g[y]).join('.'));
}

/** `base` with tier `n`'s numeral stamped in the bottom-right corner (a shadow ring round gold strokes). */
export function stamp(base, n) {
  const out = { width: base.width, height: base.height, data: Uint8Array.from(base.data) };
  const rows = numeralRows(n);
  const w = rows[0].length;
  const x0 = out.width - 2 - w, y0 = out.height - 2 - rows.length;
  const put = (x, y, c) => { const i = (y * out.width + x) * 4; out.data[i] = c[0]; out.data[i + 1] = c[1]; out.data[i + 2] = c[2]; out.data[i + 3] = 255; };
  const on = (x, y) => y >= 0 && y < rows.length && x >= 0 && x < w && rows[y][x] === '#';
  for (let y = -1; y <= rows.length; y++) for (let x = -1; x <= w; x++) {
    if (on(x, y)) continue;
    let near = false;
    for (let dy = -1; dy <= 1 && !near; dy++) for (let dx = -1; dx <= 1 && !near; dx++) near = on(x + dx, y + dy);
    if (near) put(x0 + x, y0 + y, SHADOW);
  }
  for (let y = 0; y < rows.length; y++) for (let x = 0; x < w; x++) if (on(x, y)) put(x0 + x, y0 + y, GOLD);
  return out;
}

/* The plain stone the store's rune is cut from: the shadow and stone ramps, dark -> light. */
const PLAIN = Object.freeze(['#0b0a0c', '#17141a', '#231d1f', '#2f2723', '#3a3a3e', '#4f4e52', '#6a6865', '#8a867d', '#aaa49a'].map(rgb));
const lum = (d, i) => 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];

/* The top face's middle, where the mark is cut, and how much of its own colour it keeps in plain stone. */
const inMark = (x, y) => Math.abs(x - 15.5) / 10 + Math.abs(y - 12) / 7 < 1, KEEP = 0.62;

/** `base` in plain stone: every opaque pixel onto PLAIN by its lightness among the tablet's own colours; the mark keeps a dull shade of its element. */
export function plain(base) {
  const out = { width: base.width, height: base.height, data: Uint8Array.from(base.data) };
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < out.data.length; i += 4) if (out.data[i + 3]) { const l = lum(out.data, i); lo = Math.min(lo, l); hi = Math.max(hi, l); }
  for (let i = 0; i < out.data.length; i += 4) {
    if (!out.data[i + 3]) continue;
    const k = hi > lo ? Math.round(((lum(out.data, i) - lo) / (hi - lo)) * (PLAIN.length - 1)) : 0;
    const own = [out.data[i], out.data[i + 1], out.data[i + 2]], p = i / 4, x = p % out.width;
    const c = inMark(x, (p - x) / out.width) ? own.map((v, n) => v * KEEP + PLAIN[k][n] * (1 - KEEP)) : PLAIN[k];
    [out.data[i], out.data[i + 1], out.data[i + 2]] = c;
  }
  return snapTo(out, PALETTE);
}

async function main() {
  const { RUNE_TIERS, runeId } = await import(pathToFileURL(join(ROOT, 'src/data/runes.js')).href);
  const { CRAFTED_RUNE_FAMILIES } = await import(pathToFileURL(join(ROOT, 'src/data/stonecraft.js')).href);
  const { BASIC_SUPPLIES } = await import(pathToFileURL(join(ROOT, 'src/data/supply-basics.js')).href);
  const check = process.argv.includes('--check');
  let stale = 0;
  for (const f of CRAFTED_RUNE_FAMILIES) {
    const src = join(DIR, runeId(f, 1) + '.png');
    if (!existsSync(src)) throw new Error('rune-icons: ' + f + ' has no Chalked icon (' + runeId(f, 1) + '.png), the source of its tiers');
    const base = decodePNG(readFileSync(src));
    const store = BASIC_SUPPLIES.find((b) => b.partner === runeId(f, 1));
    const storeFile = store ? join(ROOT, 'assets', 'icons-bundle', 'pixel', 'supplies', store.id + '.png') : null;
    if (!check && storeFile) { writeFileSync(storeFile, encodePNG(plain(base))); console.log('wrote supplies/' + store.id + '.png'); }
    for (const t of RUNE_TIERS.slice(1)) {
      const file = join(DIR, runeId(f, t.tier) + '.png');
      const png = encodePNG(stamp(base, t.tier));
      if (check) { if (!existsSync(file) || !readFileSync(file).equals(png)) { console.error('stale: ' + runeId(f, t.tier) + '.png'); stale++; } }
      else { writeFileSync(file, png); console.log('wrote ' + runeId(f, t.tier) + '.png'); }
      const deep = BASIC_SUPPLIES.find((b) => b.partner === runeId(f, t.tier));
      if (!deep) continue;
      const deepFile = join(ROOT, 'assets', 'icons-bundle', 'pixel', 'supplies', deep.id + '.png');
      const deepPng = encodePNG(stamp(plain(base), t.tier));
      if (check) { if (!existsSync(deepFile) || !readFileSync(deepFile).equals(deepPng)) { console.error('stale: supplies/' + deep.id + '.png'); stale++; } }
      else { writeFileSync(deepFile, deepPng); console.log('wrote supplies/' + deep.id + '.png'); }
    }
  }
  if (check) { console.log(stale ? 'rune-icons --check: ' + stale + ' stale' : 'rune-icons --check: every tier icon is fresh'); process.exit(stale ? 1 : 0); }
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(e.message); process.exit(2); });
