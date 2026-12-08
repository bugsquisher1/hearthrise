#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/world-art/heal-glyphs.mjs — A SMALL HEAL, DRAWN SMALL (lane/combat-actions, 2026-12-07;
// no generation, $0).
//
// Tyler 2026-12-07: "the healing animation might be a bit overdone; maybe minor healers shouldn't have
// such a big animation, perhaps just something under their feet." A heal's look scales with its size
// (src/data/hunt-vfx.js HEAL_FX): the frequent small ones stay on the ground so the big ones read.
//   fx_heal_glyph  MINOR (Mending ticks, food, a leech, regen): a green ring under the feet, 3 frames, 250 ms.
//   fx_heal_rise   MID (Mend, a party heal on each hero): the ring and two motes lifting a body's height, 500 ms.
//   (BIG keeps fx_nature_heal_motes, the port of the sim's burst.)
// Hard pixels, palette colours only (art/world/palette.json: the moss and leaf ramps, bone), drawn
// `over`. The frames are data; this script fixes the output.
//
//   node tools/world-art/heal-glyphs.mjs            write art/world/vfx/<id>.{png,json}
//   node tools/world-art/heal-glyphs.mjs --check    exit 1 when a written source differs from this script
// Then: node tools/world-art/build.mjs --set vfx
// ════════════════════════════════════════════════════════════════════════
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createImage, decodePNG, encodePNG, pixelHash } from './png.mjs';
import { isMain } from '../../tests/_is-main.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIR = join(ROOT, 'art', 'world', 'vfx');

/* Key -> palette colour: leaf, moss, deep moss, bone. */
export const INK = Object.freeze({ L: '#7ccf4a', M: '#73944c', D: '#557a3e', W: '#e6dcbc' });

/* id -> { fps, anchor [x, y] (the ring's centre, set on the unit's feet), frames } */
export const SPRITES = Object.freeze({
  fx_heal_glyph: { fps: 12, anchor: [5, 2], frames: [
    [
      '...........',
      '....LLL....',
      '...L...L...',
      '....LLL....',
      '...........',
    ],
    [
      '...LLLLL...',
      '..L.....L..',
      '.L...W...L.',
      '..L.....L..',
      '...LLLLL...',
    ],
    [
      '...M.M.M...',
      '.M.......M.',
      'D.........D',
      '.M.......M.',
      '...M.M.M...',
    ],
  ] },
  fx_heal_rise: { fps: 10, anchor: [5, 10], frames: [
    [
      '...........', '...........', '...........', '...........', '...........', '...........', '...........', '...........',
      '...........',
      '....LLL....',
      '...L...L...',
      '....LLL....',
      '...........',
    ],
    [
      '...........', '...........', '...........', '...........', '...........', '...........',
      '..W........',
      '..L.....L..',
      '...LLLLL.W.',
      '..L.....L..',
      '.L...W...L.',
      '..L.....L..',
      '...LLLLL...',
    ],
    [
      '...........', '...........', '...........',
      '..W........',
      '..L......W.',
      '.........L.',
      '...........',
      '...........',
      '...MMMMM...',
      '..M.....M..',
      '.M.......M.',
      '..M.....M..',
      '...MMMMM...',
    ],
    [
      '..W........',
      '..L........',
      '.........W.',
      '.........L.',
      '...........', '...........', '...........', '...........',
      '...D.D.D...',
      '.D.......D.',
      'D.........D',
      '.D.......D.',
      '...D.D.D...',
    ],
    [
      '..M........',
      '.........M.',
      '...........', '...........', '...........', '...........', '...........', '...........', '...........', '...........', '...........', '...........', '...........',
    ],
  ] },
});

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

/** One sprite's frames, left to right, as one sheet row. */
export function sheetOf(frames) {
  const w = frames[0][0].length, h = frames[0].length;
  const img = createImage(w * frames.length, h);
  frames.forEach((rows, f) => {
    if (rows.length !== h || rows.some((r) => r.length !== w)) throw new Error('heal-glyphs: frame ' + f + ' is not ' + w + 'x' + h);
    rows.forEach((line, y) => [...line].forEach((k, x) => {
      if (k === '.') return;
      const i = (y * img.width + f * w + x) * 4;
      const [r, g, b] = rgb(INK[k]);
      img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b; img.data[i + 3] = 255;
    }));
  });
  return img;
}

function sidecarOf(id, s) {
  return { id, class: 'vfx', style: 's1', drawn: 'tools/world-art/heal-glyphs.mjs', material: 'light', source: id + '.png', frame: [s.frames[0][0].length, s.frames[0].length], anchor_px: s.anchor, footprint: [1, 1],
    anims: [{ name: 'play', fps: s.fps, loop: false, dirs: { s: s.frames.length } }],
    notes: 'A heal sized to the heal. Drawn by tools/world-art/heal-glyphs.mjs: hard pixels, palette colours, no generation.' };
}

function main() {
  const argv = process.argv.slice(2);
  const check = argv.includes('--check');
  mkdirSync(DIR, { recursive: true });
  let stale = 0;
  for (const [id, s] of Object.entries(SPRITES)) {
    const img = sheetOf(s.frames);
    if (check) {
      let have = null;
      try { have = pixelHash(decodePNG(readFileSync(join(DIR, id + '.png')))); } catch { /* absent */ }
      if (have !== pixelHash(img)) { console.error('stale: ' + id); stale++; }
      continue;
    }
    writeFileSync(join(DIR, id + '.png'), encodePNG(img));
    writeFileSync(join(DIR, id + '.json'), JSON.stringify(sidecarOf(id, s), null, 2) + '\n');
    console.log('wrote ' + id + ' (' + img.width + 'x' + img.height + ')');
  }
  if (stale) process.exit(1);
  if (check) console.log('heal-glyphs --check: the sources match this script');
}

if (isMain(import.meta.url)) main();
