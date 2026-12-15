#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/world-art/no-dogs-2026-12-15.mjs — NO DOGS AS ENEMIES (the owner, 2026-12-15: "i dont wanna kill dogs"; wolves are fine).
//
//   node tools/world-art/no-dogs-2026-12-15.mjs [--check]
//
// The two dog bodies are re-poured from shipped beasts, by script, with no generation:
//   pyrefolk/lurcher     the Pyre Field's Ash Wolf (the monster id stays `lurcher`: it is live, and an id is never a player's word). Its
//                        sheet is the Thicket's Dire Gray (forest/dire_gray, all six rows) burned to ash: every colour loses most of its
//                        hue and a little value, then snaps to the palette.
//   fellfolk/camp_boar   Hobb's Fell's Camp Boar, for the Fell Hound (staged, so its id moves). The Orchard Boar's sheet (forest/orchard_boar)
//                        darkened to a camp hog's dirty black-brown.
//   the Camp Boar's part icon (camp_boar_tusk) and head, the Orchard Boar's darkened the same way; the Ash Wolf's head, the Dire Gray's burned.
// Every pixel is the source's pixel recoloured: never moved, scaled or redrawn, so the sheets keep the source's anchor, frames and clips
// (the source sidecar's `anims` and class come with it). Repeatable: every file it writes is a function of the two shipped sheets.
// --check: exit 1 when a written file is not what this would write. Then: build.mjs --set pyrefolk / fellfolk, tests/world-assets.mjs.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { decodePNG, encodePNG } from './png.mjs';
import { ROOT } from './build.mjs';
import { nearest } from './lock.mjs';
import { PALETTE } from './palette.mjs';
import { ALPHA_CUT } from '../../src/data/world/palette.js';
import { isMain } from '../../tests/_is-main.mjs';

const abs = (p) => join(ROOT, p);
const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const PAL = PALETTE.map(hexRgb);

/* THE TWO GRADES (the designer's; starting values, read at x3 on their grounds): sat keeps that share of a colour's distance from its grey,
   val scales it. The outline and anything already near black stay as they are */
export const GRADES = Object.freeze({
  ash: Object.freeze({ sat: 0.2, val: 0.6 }),
  hog: Object.freeze({ sat: 1.15, val: 0.72 }),
});

export const POURS = Object.freeze([
  { from: 'art/world/forest/dire_gray', to: 'art/world/pyrefolk/lurcher', id: 'lurcher', grade: 'ash',
    note: 'The Pyre Field\'s Ash Wolf (no dogs, the owner 2026-12-15): the Thicket\'s Dire Gray re-poured by tools/world-art/no-dogs-2026-12-15.mjs, every pixel the source\'s burned to ash (grade ash) and snapped to the palette; never moved, scaled or redrawn.' },
  { from: 'art/world/forest/orchard_boar', to: 'art/world/fellfolk/camp_boar', id: 'camp_boar', grade: 'hog',
    note: 'Hobb\'s Fell\'s Camp Boar (no dogs, the owner 2026-12-15; for the Fell Hound): the Orchard Boar re-poured by tools/world-art/no-dogs-2026-12-15.mjs, every pixel the source\'s darkened to a camp hog (grade hog) and snapped to the palette; never moved, scaled or redrawn.' },
]);
export const ICONS = Object.freeze([
  { from: 'assets/icons-bundle/pixel/items/orchard_boar_tusk.png', to: 'assets/icons-bundle/pixel/items/camp_boar_tusk.png', grade: 'hog' },
  { from: 'assets/icons-bundle/pixel/heads/orchard_boar.png', to: 'assets/icons-bundle/pixel/heads/camp_boar.png', grade: 'hog' },
  { from: 'assets/icons-bundle/pixel/heads/dire_gray.png', to: 'assets/icons-bundle/pixel/heads/lurcher.png', grade: 'ash' },
]);

/** One colour through a grade, snapped to the palette. */
function regrade([r, g, b], { sat, val }) {
  const y = 0.299 * r + 0.587 * g + 0.114 * b;
  if (y < 24) return [r, g, b];
  const f = (c) => Math.max(0, Math.min(255, Math.round((y + (c - y) * sat) * val)));
  return PAL[nearest(f(r), f(g), f(b))];
}

/** The image recoloured (a copy). */
export function pour(img, grade) {
  const g = GRADES[grade], memo = new Map();
  const out = { width: img.width, height: img.height, data: Buffer.from(img.data) };
  for (let i = 0; i < out.data.length; i += 4) {
    if (out.data[i + 3] < ALPHA_CUT) continue;
    const k = (out.data[i] << 16) | (out.data[i + 1] << 8) | out.data[i + 2];
    if (!memo.has(k)) memo.set(k, regrade([out.data[i], out.data[i + 1], out.data[i + 2]], g));
    const [r, gg, b] = memo.get(k);
    out.data[i] = r; out.data[i + 1] = gg; out.data[i + 2] = b;
  }
  return out;
}

/** Every file this writes: path -> bytes. */
export function outputs() {
  const files = new Map();
  for (const p of POURS) {
    const img = decodePNG(readFileSync(abs(p.from + '.png')));
    files.set(p.to + '.png', encodePNG(pour(img, p.grade)));
    const side = JSON.parse(readFileSync(abs(p.from + '.json'), 'utf8'));
    const id = p.to.split('/').pop();
    const out = { ...side, id, source: id + '.png', notes: p.note + ' Source sidecar: ' + side.notes, ...(p.extra || {}) };
    /* the pixels are still the PixelLab body, re-dyed: its pixellab block stays as the style-1 source (style1.mjs isStyle1) */
    files.set(p.to + '.json', Buffer.from(JSON.stringify(out, null, 2) + '\n'));
  }
  for (const c of ICONS) files.set(c.to, encodePNG(pour(decodePNG(readFileSync(abs(c.from))), c.grade)));
  return files;
}

if (isMain(import.meta.url)) {
  const check = process.argv.includes('--check');
  let bad = 0;
  for (const [p, bytes] of outputs()) {
    if (check) {
      let have = null; try { have = readFileSync(abs(p)); } catch { /* missing */ }
      if (!have || !have.equals(bytes)) { console.log('  ✗ ' + p + ' is not what no-dogs-2026-12-15 writes'); bad++; }
    } else { writeFileSync(abs(p), bytes); console.log('  ✓ ' + p); }
  }
  if (check) console.log(bad ? 'no-dogs: ' + bad + ' file(s) differ' : 'no-dogs: every re-pour is current');
  process.exit(bad ? 1 : 0);
}
