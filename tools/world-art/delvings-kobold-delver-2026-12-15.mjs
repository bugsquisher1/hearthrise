#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/world-art/delvings-kobold-delver-2026-12-15.mjs — COBALT DELVINGS' KOBOLD DELVER, RE-POURED FROM THE SHIPPED SEWER KOBOLD (no generation).
//
//   node tools/world-art/delvings-kobold-delver-2026-12-15.mjs [--check]
//
// The art lane's Delvings batch (lane/art-gen-2026-12-14 3df0f4b, cobalt_delvings/import-list.json row `kobold_delver` verdict `repour`)
// asked for the shipped kobold_tosher with its sewer browns turned to grey-blue scales, at 0 gens, and its head the same way. Every warm
// pixel (red over blue) is moved most of the way to a grey-blue of its own brightness and snapped to the palette; cool and neutral pixels
// (the outline, teeth, eyes, grey kit) are kept. Never moved, scaled or redrawn, so the sheet keeps the tosher's anchor, frames, clips and
// class (character, 64 px frame). Written to art/world/delvefolk/kobold_delver (staged with the Delvings) and the head to
// assets/icons-bundle/pixel/heads/kobold_delver.png.
// The tosher's one accepted anim-audit finding is not carried over (that baseline only shrinks): its south-east idle sways a tool past the
// still's box, so the delver's south-east idle is laid from the frames whose box holds (IDLE_SE).
// Repeatable: --check exits 1 when a written file differs.
// Then: build.mjs --set delvefolk, anim-audit --check, tests/world-assets.mjs, tests/pixel-icons.mjs.
// ════════════════════════════════════════════════════════════════════════
// A RECORD since 2026-12-25: the sewer kobold it re-pours was redrawn (art/world/sewerfolk), so the body it reads is out of the tree (git history has it) and
// the Delver's written frames and head are the source now.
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

const FROM = 'art/world/hunt/kobold_tosher', TO = 'art/world/delvefolk/kobold_delver';
const HEAD_FROM = 'art/world-src/gen-2026-11-12/heads-sample/picks/kobold_tosher.png', HEAD_TO = 'assets/icons-bundle/pixel/heads/kobold_delver.png';
/* the scales (the designer's, read at x3): a grey-blue, the share of the way a warm pixel moves to it, and how warm counts as warm */
export const SCALE = Object.freeze([92, 110, 138]), SHARE = 0.85, WARM = 18;
/* the south-east idle, laid from the raw frames whose box holds (frame indices into the tosher's row) */
export const IDLE_SE = Object.freeze([0, 1, 3, 1]);

function cool([r, g, b]) {
  if (r - b < WARM) return [r, g, b];
  const y = 0.299 * r + 0.587 * g + 0.114 * b, ty = 0.299 * SCALE[0] + 0.587 * SCALE[1] + 0.114 * SCALE[2];
  const k = y / ty;   // keep the source's light and shade
  const f = (c, t) => Math.max(0, Math.min(255, Math.round(c + (t * k - c) * SHARE)));
  return PAL[nearest(f(r, SCALE[0]), f(g, SCALE[1]), f(b, SCALE[2]))];
}

function recolor(img) {
  const memo = new Map();
  for (let i = 0; i < img.data.length; i += 4) {
    if (img.data[i + 3] < ALPHA_CUT) continue;
    const key = (img.data[i] << 16) | (img.data[i + 1] << 8) | img.data[i + 2];
    if (!memo.has(key)) memo.set(key, cool([img.data[i], img.data[i + 1], img.data[i + 2]]));
    [img.data[i], img.data[i + 1], img.data[i + 2]] = memo.get(key);
  }
  return img;
}

/** Every file this writes: path -> bytes. */
export function outputs() {
  const img = recolor(decodePNG(readFileSync(abs(FROM + '.png'))));
  const side = JSON.parse(readFileSync(abs(FROM + '.json'), 'utf8'));
  const fw = 64, fh = 64, rowOf = new Map();   // the character frame; one row per (anim, facing), in the sidecar's order
  let r = 0;
  for (const a of side.anims) for (const d of Object.keys(a.dirs)) rowOf.set(a.name + '/' + d, r++);
  if (r * fh !== img.height) throw new Error('delvings-kobold-delver: the tosher sheet is not one row per anim facing');
  /* the south-east idle re-laid from IDLE_SE */
  const row = rowOf.get('idle/se'), src = Buffer.from(img.data.subarray(row * fh * img.width * 4, (row + 1) * fh * img.width * 4));
  IDLE_SE.forEach((from, to) => {
    for (let y = 0; y < fh; y++) {
      const s = (y * img.width + from * fw) * 4, d = ((row * fh + y) * img.width + to * fw) * 4;
      img.data.set(src.subarray(s, s + fw * 4), d);
    }
  });
  const note = 'Cobalt Delvings\' Kobold Delver (staged): the shipped sewer kobold re-poured by tools/world-art/delvings-kobold-delver-2026-12-15.mjs, its warm browns turned to grey-blue scales and snapped to the palette; never moved, scaled or redrawn.';
  const out = { ...side, id: 'kobold_delver', source: 'kobold_delver.png', notes: note + ' Source sidecar: ' + side.notes };
  const head = encodePNG(recolor(decodePNG(readFileSync(abs(HEAD_FROM)))));
  return new Map([[TO + '.png', encodePNG(img)], [TO + '.json', Buffer.from(JSON.stringify(out, null, 2) + '\n')], [HEAD_TO, head]]);
}

if (isMain(import.meta.url)) {
  const check = process.argv.includes('--check');
  let bad = 0;
  for (const [p, bytes] of outputs()) {
    if (check) {
      let have = null; try { have = readFileSync(abs(p)); } catch { /* missing */ }
      if (!have || !have.equals(bytes)) { console.log('  ✗ ' + p + ' is not what delvings-kobold-delver writes'); bad++; }
    } else { mkdirSync(dirname(abs(p)), { recursive: true }); writeFileSync(abs(p), bytes); console.log('  ✓ ' + p); }
  }
  if (check) console.log(bad ? 'delvings-kobold-delver: ' + bad + ' file(s) differ' : 'delvings-kobold-delver: current');
  process.exit(bad ? 1 : 0);
}
