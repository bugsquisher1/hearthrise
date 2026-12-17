#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/world-art/tanyards-pit-rat-2026-12-15.mjs — THE TANYARDS' PIT RAT, RE-POURED FROM THE SHIPPED RAT (no generation).
//
//   node tools/world-art/tanyards-pit-rat-2026-12-15.mjs [--check]
//
// The art lane's Tanyards batch (lane/art-gen-2026-12-14 dc33893, the_tanyards/import-list.json row `pit_rat` verdict `repour`) asked for
// the shipped rat (art/world/hunt/rat) stained by the tan pits, at 0 gens. Every pixel is the source's pixel tinted toward tan liquor (a
// share of the way to TAN, the outline and near-black kept) and snapped to the palette: never moved, scaled or redrawn, so the sheet keeps
// the rat's anchor, frames, clips and class (vermin, 48 px frame). Written to art/world/tanfolk/pit_rat (staged with the Tanyards); its
// head is the lane's own pick (import-zones-2026-12-14.mjs HEADS). Two of the rat's accepted anim-audit findings are not carried over (that
// baseline only shrinks): its flinch, drawn in five facings with no north ([facing]), is left out, its rows cut from the sheet, so the Pit
// Rat takes its hits without a flinch; its north-east idle's third frame (the tail flung wide, [box]) is
// re-laid as 0, 1, 3, 1.
// Repeatable: --check exits 1 when a written file differs.
// Then: build.mjs --set tanfolk, tests/world-assets.mjs.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { decodePNG, encodePNG } from './png.mjs';
import { ROOT } from './build.mjs';
import { nearest } from './lock.mjs';
import { PALETTE } from './palette.mjs';
import { ALPHA_CUT } from '../../src/data/world/palette.js';
import { isMain } from '../../tests/_is-main.mjs';

const abs = (p) => join(ROOT, p);
const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const PAL = PALETTE.map(hexRgb);

const FROM = 'art/world/hunt/rat', TO = 'art/world/tanfolk/pit_rat';
/* the stain (the designer's, read at x3): tan liquor's colour and the share of the way each pixel moves to it */
export const TAN = Object.freeze([150, 104, 56]), SHARE = 0.4;

function stain([r, g, b]) {
  const y = 0.299 * r + 0.587 * g + 0.114 * b;
  if (y < 24) return [r, g, b];
  const k = y / 128;   // keep the source's light and shade: the tan is scaled to the pixel's own brightness
  const f = (c, t) => Math.max(0, Math.min(255, Math.round(c + (t * k - c) * SHARE)));
  return PAL[nearest(f(r, TAN[0]), f(g, TAN[1]), f(b, TAN[2]))];
}

/** Every file this writes: path -> bytes. */
export function outputs() {
  const img = decodePNG(readFileSync(abs(FROM + '.png'))), memo = new Map();
  for (let i = 0; i < img.data.length; i += 4) {
    if (img.data[i + 3] < ALPHA_CUT) continue;
    const key = (img.data[i] << 16) | (img.data[i + 1] << 8) | img.data[i + 2];
    if (!memo.has(key)) memo.set(key, stain([img.data[i], img.data[i + 1], img.data[i + 2]]));
    [img.data[i], img.data[i + 1], img.data[i + 2]] = memo.get(key);
  }
  const side = JSON.parse(readFileSync(abs(FROM + '.json'), 'utf8'));
  const [fw, fh] = [48, 48], rowOf = new Map();   // the vermin frame; the sheet is one row per (anim, facing), in the sidecar's order
  let r = 0;
  for (const a of side.anims) for (const d of Object.keys(a.dirs)) rowOf.set(a.name + '/' + d, r++);
  if (r * fh !== img.height) throw new Error('tanyards-pit-rat: the rat sheet is not one row per anim facing');
  /* the north-east idle re-laid 0, 1, 3, 1: frame 3 into frame 2's cell, frame 1 into frame 3's */
  const ne = rowOf.get('idle/ne'), px = (x, y) => (y * img.width + x) * 4;
  for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) {
    const c1 = px(fw + x, ne * fh + y), c2 = px(2 * fw + x, ne * fh + y), c3 = px(3 * fw + x, ne * fh + y);
    for (let k = 0; k < 4; k++) { img.data[c2 + k] = img.data[c3 + k]; img.data[c3 + k] = img.data[c1 + k]; }
  }
  /* the flinch's rows cut */
  const keep = [...Array(r).keys()].filter((i) => ![...rowOf].some(([k, v]) => v === i && k.startsWith('hit/')));
  const cut = { width: img.width, height: keep.length * fh, data: Buffer.alloc(img.width * keep.length * fh * 4) };
  keep.forEach((src, i) => cut.data.set(img.data.subarray(src * fh * img.width * 4, (src + 1) * fh * img.width * 4), i * fh * img.width * 4));
  const anims = side.anims.filter((a) => a.name !== 'hit');
  const note = 'The Tanyards\' Pit Rat (staged): the shipped rat re-poured by tools/world-art/tanyards-pit-rat-2026-12-15.mjs, every pixel tinted toward tan liquor and snapped to the palette; never moved, scaled or redrawn.';
  /* the pixels are still the PixelLab body, re-dyed: its pixellab block stays as the style-1 source */
  const out = { ...side, id: 'pit_rat', source: 'pit_rat.png', anims, notes: note + ' Source sidecar: ' + side.notes };
  return new Map([[TO + '.png', encodePNG(cut)], [TO + '.json', Buffer.from(JSON.stringify(out, null, 2) + '\n')]]);
}

if (isMain(import.meta.url)) {
  const check = process.argv.includes('--check');
  let bad = 0;
  for (const [p, bytes] of outputs()) {
    if (check) {
      let have = null; try { have = readFileSync(abs(p)); } catch { /* missing */ }
      if (!have || !have.equals(bytes)) { console.log('  ✗ ' + p + ' is not what tanyards-pit-rat writes'); bad++; }
    } else { mkdirSync(dirname(abs(p)), { recursive: true }); writeFileSync(abs(p), bytes); console.log('  ✓ ' + p); }
  }
  if (check) console.log(bad ? 'tanyards-pit-rat: ' + bad + ' file(s) differ' : 'tanyards-pit-rat: current');
  process.exit(bad ? 1 : 0);
}
