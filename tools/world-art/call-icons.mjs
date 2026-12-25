#!/usr/bin/env node
// ═════════════════════════════════════════════════════════════════════════
// tools/world-art/call-icons.mjs — THE TWO CALL-ONLY PIECES' ICONS, DRAWN BY RULE (lane/d-boss-call-drops, designer 2026-11-14;
// src/data/boss-calls.js CALL_ITEMS). A first pass for the shelf, from each piece's own flavour line; the Asset Director's
// style-1 pass may replace either (edit this script and rerun it, never the PNG).
//
//   kingstooth    "the Rat King's long front tooth, set in an iron hilt": the Iron Sword's own icon (its outline, hilt and
//                 shape, so it reads as a sword of that tier) with the blade's iron ramp turned to old yellowed bone.
//   cauldron_lid  "the lid off the cauldron Chief Coppercap wears as a crown": a round copper lid seen from the front,
//                 lit from the upper left, a rolled rim with rivets and a cast knob, in the ramp of Coppercap's Cauldron's own icon.
//
// Every colour is an entry of hr-world-56-v2 (art/world/palette.json), binary alpha, 32x32, a 1 px #0b0a0c outline with its
// corners cut. tests/pixel-icons.mjs holds the files to the palette, the size and the alpha.
//
//   node tools/world-art/call-icons.mjs            write assets/icons-bundle/pixel/items/<id>.png
//   node tools/world-art/call-icons.mjs --out <d>  write to a folder instead (a preview)
// ═════════════════════════════════════════════════════════════════════════
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createImage, decodePNG, encodePNG } from './png.mjs';
import { isMain } from '../../tests/_is-main.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const DEFAULT_DIR = join(ROOT, 'assets', 'icons-bundle', 'pixel', 'items');
const K = '#0b0a0c';

const hexAt = (img, x, y) => {
  const i = (y * img.width + x) * 4;
  return img.data[i + 3] ? '#' + [0, 1, 2].map((j) => img.data[i + j].toString(16).padStart(2, '0')).join('') : null;
};
const toImage = (grid) => {
  const img = createImage(32, 32);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const c = grid[y][x];
    if (!c) continue;
    const i = (y * 32 + x) * 4;
    img.data[i] = parseInt(c.slice(1, 3), 16); img.data[i + 1] = parseInt(c.slice(3, 5), 16); img.data[i + 2] = parseInt(c.slice(5, 7), 16); img.data[i + 3] = 255;
  }
  return img;
};

/* The Iron Sword's blade ramp, light to dark, and the bone it becomes (a tooth yellowed in the drains). */
const TOOTH = Object.freeze({ '#aaa49a': '#e6dcbc', '#969aa1': '#e6dcbc', '#8a867d': '#c9bfa0', '#6a6865': '#a88457', '#4f4e52': '#8a6440', '#3a3a3e': '#6e4c30' });

function kingstooth(dir) {
  const src = decodePNG(readFileSync(join(dir === DEFAULT_DIR ? dir : DEFAULT_DIR, 'iron_sword.png')));
  return Array.from({ length: 32 }, (_, y) => Array.from({ length: 32 }, (_, x) => { const c = hexAt(src, x, y); return c && TOOTH[c] ? TOOTH[c] : c; }));
}

/* Coppercap's Cauldron's own ramp, light to dark. */
const COPPER = ['#ffd36a', '#f2a03a', '#cfa25c', '#b5835f', '#a8743a', '#7a4f26', '#4a2e18', '#3d2a1d'];

function cauldronLid() {
  /* seen from the front, the way a shield hangs (2026-12-24): the slanted one read as a loaf of bread */
  const g = Array.from({ length: 32 }, () => Array(32).fill(null));
  const c = 15.5, at = (x, y) => [x - c, y - c], ramp = (lit, from) => COPPER[Math.max(0, Math.min(7, Math.round(from - lit)))];
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const [dx, dy] = at(x, y), r = Math.hypot(dx, dy), lit = -(dx + dy) / 9;
    if (r > 14) continue;
    /* the rolled rim, a dark seam, the hammered dome, a raised ring round the knob */
    g[y][x] = r > 11.8 ? ramp(lit, 2.6) : r > 10.8 ? COPPER[7] : r > 7 ? ramp(lit * 1.2, 4.2) : r > 6 ? COPPER[6] : ramp(-lit, 4.6);
  }
  /* eight rivets on the rim's seam */
  for (let i = 0; i < 8; i++) {
    const a = (i + 0.5) * Math.PI / 4, x = Math.round(c + 9 * Math.cos(a)), y = Math.round(c + 9 * Math.sin(a));
    g[y][x] = COPPER[0]; if (g[y + 1][x]) g[y + 1][x] = COPPER[6];
  }
  /* the cast knob, standing off the dome: a dark seat, a lit ball */
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const [dx, dy] = at(x, y), r = Math.hypot(dx, dy);
    if (r <= 4.3) g[y][x] = Math.hypot(dx + 1.4, dy + 1.4) < 1 ? '#e6dcbc' : ramp(-(dx + dy) / 2.6, 2.4);
    else if (r <= 5.3) g[y][x] = K;
  }
/* the set's outline: every empty pixel 4-touching art turns #0b0a0c, so corners stay cut */
  const out = g.map((r) => r.slice());
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    if (g[y][x]) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (g[y + dy] && g[y + dy][x + dx]) { out[y][x] = K; break; }
  }
  return out;
}

const CALL_ICONS = Object.freeze({ kingstooth, cauldron_lid: cauldronLid });

if (isMain(import.meta.url)) {
  const i = process.argv.indexOf('--out');
  const dir = i > 0 ? process.argv[i + 1] : DEFAULT_DIR;
  mkdirSync(dir, { recursive: true });
  for (const [id, draw] of Object.entries(CALL_ICONS)) {
    writeFileSync(join(dir, id + '.png'), encodePNG(toImage(draw(dir))));
    console.log('wrote ' + join(dir, id + '.png'));
  }
}
