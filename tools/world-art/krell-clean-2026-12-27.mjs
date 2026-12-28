#!/usr/bin/env node
// tools/world-art/krell-clean-2026-12-27.mjs — LORD KRELL'S LAST STRAY MARKS, TAKEN OFF BY RULE (2026-12-27). Two tries at a few of his clips drew a flame on his crown,
// and both tries at his north-west walk turned the sword over in his hand. The body in them is right, so nothing is drawn again.
//
//   node tools/world-art/krell-clean-2026-12-27.mjs           writes moves/krell_crowned/<clip>.4/<facing>/<i>.png (then import-first-grounds-2026-12-25.mjs --id lord_krell)
//   node tools/world-art/krell-clean-2026-12-27.mjs --check   exit 1 when a written frame differs from a fresh one
//
//   crowned    the still's own crown is found on the frame, what stands over and round it goes, and the crown is laid back whole
//   bare       a fallen body's frame loses what still burns in the air over it
//   sworded    the raised blade goes, and the shoulder, hand and sword of an earlier frame of the same walk are laid at his side
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodePNG, encodePNG } from './png.mjs';

const DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'art/world-src/gen-2026-12-25-icons/moves/krell_crowned');
const frame = (clip, facing, i) => decodePNG(readFileSync(join(DIR, clip, facing, i + '.png')));
/* the crown on each still: [left, right, its band's last row] and how far right of it the air is his (a book stands beside it to the north-east) */
const CROWN = Object.freeze({ south: [46, 61, 29, 12], 'south-west': [50, 63, 30, 12], 'north-east': [54, 69, 31, 2], north: [55, 68, 31, 12] });
const TOP = 19, UNDER = 9;   // the crown's first row on every still; rows of brow or fur under it that help find it
const at = (im, x, y) => (y * im.width + x) * 4;
const solid = (im, x, y) => x >= 0 && y >= 0 && x < im.width && y < im.height && im.data[at(im, x, y) + 3] > 128;
const clear = (im, x, y) => { if (x >= 0 && y >= 0 && x < im.width && y < im.height) im.data.fill(0, at(im, x, y), at(im, x, y) + 4); };
const lay = (to, from, x, y, X, Y) => { if (X >= 0 && Y >= 0 && X < to.width && Y < to.height) to.data.set(from.data.subarray(at(from, x, y), at(from, x, y) + 4), at(to, X, Y)); };

function crowned(im, facing, low = 6) {
  const still = frame('idle', facing, 0), [x0, x1, y1, right] = CROWN[facing];
  let best = -1, ox = 0, oy = 0;
  for (let dy = -4; dy <= low; dy++) for (let dx = -6; dx <= 6; dx++) {
    let n = -(Math.abs(dx) + Math.abs(dy)) / 4;
    for (let y = TOP; y <= y1 + UNDER; y++) for (let x = x0; x <= x1; x++) {
      if (!solid(still, x, y) || !solid(im, x + dx, y + dy)) continue;
      const a = at(still, x, y), b = at(im, x + dx, y + dy);
      if (Math.abs(still.data[a] - im.data[b]) + Math.abs(still.data[a + 1] - im.data[b + 1]) + Math.abs(still.data[a + 2] - im.data[b + 2]) < 60) n++;
    }
    if (n > best) { best = n; ox = dx; oy = dy; }
  }
  for (let y = 0; y <= y1 + oy - 3; y++) for (let x = x0 + ox - 12; x <= x1 + ox + right; x++) clear(im, x, y);
  for (let y = TOP; y <= y1; y++) for (let x = x0; x <= x1; x++) if (solid(still, x, y)) lay(im, still, x, y, x + ox, y + oy); else clear(im, x + ox, y + oy);
  return im;
}

/* frame 3 of the walk: his shoulder from inside the fur out with the arm and the hilt, then the blade under them (never the cape, which moves) */
const ARM = Object.freeze({ from: 3, x: 80, low: 57, blade: [96, 105, 101] });
function sworded(im, i) {
  const src = frame('walk', 'north-west', ARM.from), dy = [0, 0, 0, 0, 0, -1, -1, 0, 1][i];
  for (let y = 0; y <= ARM.low + dy; y++) for (let x = ARM.x; x < im.width; x++) { clear(im, x, y); if (y - dy >= 0) lay(im, src, x, y - dy, x, y); }
  for (let y = ARM.low + 1; y <= ARM.blade[2]; y++) for (let x = ARM.blade[0]; x <= ARM.blade[1]; x++) {
    const p = src.data.subarray(at(src, x, y), at(src, x, y) + 3), cape = p[0] > 70 && p[1] < 45 && p[2] < 50;
    if (solid(src, x, y) && !cape) lay(im, src, x, y, x, y + dy);
  }
  return im;
}

/** Each clip written: [clip, facing, its frames: [take it is from, frame, how it is cleaned]]. */
const C = (f, low) => (im) => crowned(im, f, low), same = (im) => im, bare = (im) => { im.data.fill(0, 0, at(im, 0, 40)); return im; }, upto = (n) => Array.from({ length: n }, (_, i) => i);
const JOBS = [
  ['idle', 'north-east', upto(5).map((i) => ['idle', i, i ? C('north-east') : same])],
  ['idle', 'south-west', upto(5).map((i) => ['idle', i, i ? C('south-west') : same])],
  ['walk', 'south-west', upto(9).map((i) => ['walk.2', i, i ? C('south-west') : same])],
  ['walk', 'north-west', upto(9).map((i) => ['walk', i, i > 3 ? (im) => sworded(im, i) : same])],
  ['death', 'north', upto(9).map((i) => ['death.2', i, i && i < 4 ? C('north', 12) : same])],
  ['death', 'south-west', upto(9).map((i) => ['death', i, i && i < 4 ? C('south-west', 12) : same])],
  /* the first try stood right and lay wrong, the second the other way round */
  ['death', 'south', [['death', 0, same], ['death', 1, C('south')], ['death', 3, C('south')], ['death', 4, C('south', 16)], ['death.2', 4, bare], ['death.2', 5, bare], ['death.2', 6, bare], ['death.2', 8, same]]],
];

const check = process.argv.includes('--check');
let stale = 0;
for (const [clip, facing, frames] of JOBS) {
  const out = join(DIR, clip + '.4', facing);
  if (!check) mkdirSync(out, { recursive: true });
  frames.forEach(([from, i, clean], n) => {
    const png = encodePNG(clean(frame(from, facing, i))), file = join(out, n + '.png');
    if (!check) writeFileSync(file, png);
    else if (!existsSync(file) || !readFileSync(file).equals(png)) { stale++; console.error('stale: ' + clip + '.4/' + facing + '/' + n); }
  });
}
console.log('krell-clean: ' + (check ? (stale ? stale + ' stale' : 'fresh') : 'wrote ' + JOBS.length + ' clips'));
process.exit(stale ? 1 : 0);
