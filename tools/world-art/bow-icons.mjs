#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/world-art/bow-icons.mjs — THE BOWS THAT WERE DRAWN AS CROSSBOWS, AND THE HAMMER THAT WAS DRAWN AS AN AXE
// (fix/weapon-pictures, 2026-12-23; the owner's screenshot: a Very Rare Willow Longbow under a crossbow's picture).
//
// Six of the ladder's seven bows (all but longbow.png, redrawn 2026-10-24 for the same complaint) crossed a thick stock over the stave, and
// the Mithril Warhammer had two flared blades. The bow batch of 2026-12-05 (art/world-src/gen-2026-12-05/b-icons/b48-bows, 64 candidates)
// was held back only because the crossbows were re-dyed from these bows; the crossbows have had their own art since 2026-12-15.
//   willow    c14, pale wood and green leaf         maple     c10, amber limbs
//   yew       c24, dark red, its hanging seed off   runewood  c07, blue-green with a rune-blue grip
//   shortbow  c11 moved onto plain brown wood       duskwood  c59 moved onto charcoal with a gold grip
//   mithril_warhammer   the Dawnsteel Warhammer's block head and pommel in mithril, its handle left brown
// Each is finished as every pick is (import-drop-icons-2026-11-17.mjs `finish`). Run cut-icons.mjs after this: a cut wears its base's icon.
//
//   node tools/world-art/bow-icons.mjs    write the seven icons (tests/pixel-icons.mjs [drawn] holds the files to this script)
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodePNG, encodePNG } from './png.mjs';
import { finish } from './import-drop-icons-2026-11-17.mjs';
import { withoutPicks } from './import-item-icons-2026-12-05.mjs';
import { isMain } from '../../tests/_is-main.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIR = join(ROOT, 'assets', 'icons-bundle', 'pixel', 'items');
const BATCH = join(ROOT, 'art', 'world-src', 'gen-2026-12-05', 'b-icons', 'b48-bows');
const pick = (c) => decodePNG(readFileSync(join(BATCH, c + '.png')));
const lum = ([r, g, b]) => 0.299 * r + 0.587 * g + 0.114 * b;
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const OUTLINE = '11,10,12';   // #0b0a0c

/** `img` with the pixels `part(r, g, b, x, y)` takes moved onto `ramp` (dark to light) by the rank of their brightness; the outline stays. */
export function onto(img, ramp, part = () => true) {
  const at = [], seen = new Map();
  for (let i = 0; i < img.data.length; i += 4) {
    const c = [...img.data.subarray(i, i + 3)], n = i / 4;
    if (!img.data[i + 3] || String(c) === OUTLINE || !part(...c, n % img.width, Math.floor(n / img.width))) continue;
    at.push([i, String(c)]); seen.set(String(c), c);
  }
  const rank = [...seen.values()].sort((a, b) => lum(a) - lum(b)).map(String);
  for (const [i, c] of at) img.data.set(rgb(ramp[Math.round(rank.indexOf(c) * (ramp.length - 1) / Math.max(1, rank.length - 1))]), i);
  return img;
}

/* palette ramps (art/world/palette.json), dark to light */
const OAK = ['#3d2a1d', '#553a26', '#6e4c30', '#8a6440', '#a88457', '#c49a5c'];
const DUSK = ['#231d1f', '#2c2e33', '#3a3a3e', '#4a4d54', '#6e727a', '#969aa1'];
const GOLD = ['#7a4f26', '#c49a5c', '#e8c547', '#ffd36a'];
const LEATHER = ['#5e1a1f', '#8e1f1f', '#c23a2a'];
const MITHRIL = ['#2e4a52', '#4f7a80', '#86b4b4', '#c8e6e0'];
const STRING = ['#c9bfa0', '#e6dcbc'];
const bright = (r, g, b) => String([r, g, b]) === '124,207,74' || String([r, g, b]) === '115,148,76';   // #7ccf4a, #73944c
const blue = (r, g, b) => b > r + 20;
const plain = (r, g, b) => !blue(r, g, b);

/** The stone at the grip takes `grip`, the wood `wood`. The stone goes first and is told from the wood by its place after. */
function rewood(c, wood, grip) {
  const src = pick(c), stone = new Set();
  for (let y = 0; y < src.height; y++) for (let x = 0; x < src.width; x++) {
    const i = (y * src.width + x) * 4;
    if (src.data[i + 3] && blue(src.data[i], src.data[i + 1], src.data[i + 2])) stone.add(x + ',' + y);
  }
  onto(src, wood, plain);
  return onto(src, grip, (r, g, b, x, y) => stone.has(x + ',' + y));
}

/** `img` without the pixels `gone(x, y)` takes. */
function without(img, gone) {
  for (let i = 0; i < img.data.length; i += 4) if (gone((i / 4) % img.width, Math.floor(i / 4 / img.width))) img.data.fill(0, i, i + 4);
  return img;
}

/** id -> () => the icon. */
export const DRAW = withoutPicks({
  shortbow: () => finish(rewood('c11', OAK, LEATHER)),
  willow_longbow: () => finish(onto(pick('c14'), STRING, bright)),   // its string was drawn in a glowing green
  maple_bow: () => finish(pick('c10')),
  yew_bow: () => finish(without(pick('c24'), (x, y) => y >= 9 && x > 34 - y)),
  runewood_bow: () => finish(pick('c07')),
  duskwood_bow: () => finish(rewood('c59', DUSK, GOLD)),
  /* the head is the upper right of the picture, the pommel its lower left; between them the handle */
  mithril_warhammer: () => onto(decodePNG(readFileSync(join(DIR, 'dawn_warhammer.png'))), MITHRIL, (r, g, b, x, y) => x - y > 1 || x - y < -19),
});

if (isMain(import.meta.url)) {
  for (const [id, fn] of Object.entries(DRAW)) writeFileSync(join(DIR, id + '.png'), encodePNG(fn()));
  console.log('bow-icons: wrote ' + Object.keys(DRAW).length + ' icons');
}
