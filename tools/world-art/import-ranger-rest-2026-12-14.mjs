#!/usr/bin/env node
// tools/world-art/import-ranger-rest-2026-12-14.mjs — THE RANGER RESTS HIS BOW (owner, 2026-12-13: "when the bow character is idle,
// can't we have him hold the bow at his side? This held up and outright look is not natural looking").
// The shipped ranger stood, idled and walked at full aim in all 8 facings. lane/art-gen-2026-12-14 drew a rest stance by editing each
// shipped still (bow low at his left side, no arrow), an idle and a walk from it, and one "bow coming up" frame a facing
// (art/world-src/gen-2026-12-14/ranger-rest/, read at x2 on the lane and again on import).
//
//   node tools/world-art/import-ranger-rest-2026-12-14.mjs           write the idle and walk rows of art/world/farheroes/outfit_ranger
//                                                                    and the attack sources ranger-rest/attack/<facing>/0..5.png
//   node tools/world-art/import-ranger-rest-2026-12-14.mjs --check   exit 1 when the sheet or a source is not what a re-run writes
// Then import-clips.mjs (it lays every combat clip on the new idle frame 0), build.mjs --set farheroes, outfit-masks.mjs.
//
//   idle    the lane's four frames a facing (the loop 0 1 2 1 is already laid), legs held on the still (idle-legs.mjs). Frame 0 is the rest still.
//   walk    six of the eight drawn frames (the sheet is six wide): 0 1 2 4 5 6, the two passing poses left out.
//   attack  raise, the shipped swing's frames 1-4 (the loose on index 3 as before), raise: he lifts the bow, looses and lowers it,
//           instead of snapping from rest to full aim. The shipped frames are laid on the raise frame by the whole-pixel shift
//           with the most overlap; clip-picks-2026-12-14.mjs names the composed folders.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodePNG, encodePNG, createImage, blit, pixelHash } from './png.mjs';
import { FACINGS } from '../../src/data/world/art-budget.js';
import { ALPHA_CUT } from '../../src/data/world/palette.js';
import { holdLegs } from './idle-legs.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const REST = 'art/world-src/gen-2026-12-14/ranger-rest/';
const SHEET = 'art/world/farheroes/outfit_ranger.png', SIDECAR = 'art/world/farheroes/outfit_ranger.json';
const NAME = { s: 'south', e: 'east', n: 'north', w: 'west', se: 'south-east', sw: 'south-west', ne: 'north-east', nw: 'north-west' };
const FW = 64, FH = 64, WALK = [0, 1, 2, 4, 5, 6], SLACK = 6;
const A2 = 'art/world-src/gen-2026-12-10c/clips/clean/out-a2/outfit_ranger/attack/';
/** The shipped swings (the rows this replaces): the frames folder and the lay whose middle four are kept. */
export const SHIPPED_SWING = Object.freeze({
  s: ['art/world-src/gen-2026-12-07/combat-anim/ranger-aim2/south', [0, 2, 3, 5, 6, 8]],
  e: ['art/world-src/gen-2026-12-05/b40-batch/ranger-attack/east', [0, 2, 3, 5, 6, 8]],
  n: ['art/world-src/gen-2026-12-07/combat-anim/ranger-aim2/north', [0, 2, 4, 5, 6, 8]],
  w: ['art/world-src/gen-2026-12-05/d3-attacks/ranger/west/t1', [0, 1, 3, 5, 6, 8]],
  se: [A2 + 'south-east-r2', [0, 2, 3, 5, 6, 8]], sw: [A2 + 'south-west-r1', [0, 2, 3, 4, 6, 8]],
  ne: [A2 + 'north-east-r2', [0, 2, 3, 5, 6, 8]], nw: [A2 + 'north-west-r2', [0, 2, 4, 5, 6, 8]],
});

const load = (p) => decodePNG(readFileSync(join(ROOT, p)));
const on = (im, x, y) => x >= 0 && y >= 0 && x < im.width && y < im.height && im.data[(y * im.width + x) * 4 + 3] >= ALPHA_CUT;
function box(im) {
  let x0 = im.width, y0 = im.height, x1 = -1, y1 = -1;
  for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) if (on(im, x, y)) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return [x0, y0, x1, y1];
}
/** The whole-pixel shift laying `img` on `still`: the most overlap, misses subtracted (import-clips.mjs register). */
function register(img, still) {
  const a = box(img), b = box(still);
  const cx = Math.round((b[0] + b[2] - a[0] - a[2]) / 2), cy = b[3] - a[3];
  let best = null;
  for (let dy = cy - SLACK; dy <= cy + SLACK; dy++) for (let dx = cx - SLACK; dx <= cx + SLACK; dx++) {
    let score = 0;
    for (let y = a[1]; y <= a[3]; y++) for (let x = a[0]; x <= a[2]; x++) if (on(img, x, y)) score += on(still, x + dx, y + dy) ? 1 : -1;
    if (!best || score > best.score || (score === best.score && Math.abs(dx - cx) + Math.abs(dy - cy) < Math.abs(best.dx - cx) + Math.abs(best.dy - cy))) best = { dx, dy, score };
  }
  return best;
}
/** `img` on a 64 px frame at (dx, dy), pixel by pixel; a pixel falling outside is an error (nothing is cut silently). */
function place(img, dx, dy, what) {
  const out = createImage(FW, FH);
  for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) {
    if (!on(img, x, y)) continue;
    const X = x + dx, Y = y + dy;
    if (X < 0 || Y < 0 || X >= FW || Y >= FH) throw new Error(what + ': a pixel falls outside the 64 px frame');
    out.data.set(img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 4), (Y * FW + X) * 4);
  }
  return out;
}

/** The composed swing of a facing: six 64 px frames. */
export function swing(d) {
  const raise = load(`${REST}raise/${NAME[d]}.png`);
  const [dir, lay] = SHIPPED_SWING[d];
  const first = load(`${dir}/${lay[1]}.png`);
  /* the shipped frames share one canvas, so the shift that lays the first kept frame on the raise carries them all */
  const { dx, dy } = register(first, raise);
  return [raise, ...lay.slice(1, 5).map((i) => place(load(`${dir}/${i}.png`), dx, dy, `attack ${d} frame ${i}`)), raise];
}

/** The sheet with the idle and walk rows rewritten. */
export function restSheet(sc, sheet0) {
  const sheet = createImage(sheet0.width, sheet0.height);
  blit(sheet, sheet0, 0, 0, sheet0.width, sheet0.height, 0, 0);
  let r = 0;
  for (const a of sc.anims) for (const d of FACINGS) {
    if (!a.dirs[d]) continue;
    const frames = a.name === 'idle' ? [0, 1, 2, 3].map((i) => load(`${REST}final/idle/${NAME[d]}/${i}.png`))
      : a.name === 'walk' ? WALK.map((i) => load(`${REST}final/walk/${NAME[d]}/${i}.png`)) : null;
    if (frames) {
      if (frames.length !== a.dirs[d]) throw new Error(`${a.name} ${d}: the sheet holds ${a.dirs[d]} frames, the rest stance has ${frames.length}`);
      for (let y = r * FH; y < (r + 1) * FH; y++) sheet.data.fill(0, y * sheet.width * 4, (y * sheet.width + frames.length * FW) * 4);
      frames.forEach((f, i) => { if (f.width !== FW || f.height !== FH) throw new Error(`${a.name} ${d}: frame ${i} is not 64 px`); blit(sheet, f, 0, 0, FW, FH, i * FW, r * FH); });
    }
    r++;
  }
  /* a hero breathes from the waist up (idle-legs.mjs, hunt-scene SC-32): the idle's legs, and the bow tip beside them, hold the still's pixels */
  holdLegs(sheet, sc);
  return sheet;
}

function run(argv) {
  const check = argv.includes('--check');
  let stale = 0;
  const sc = JSON.parse(readFileSync(join(ROOT, SIDECAR), 'utf8'));
  const sheet0 = load(SHEET), sheet = restSheet(sc, sheet0);
  if (check) { if (pixelHash(sheet) !== pixelHash(sheet0)) { stale++; console.log('  ✗ outfit_ranger: its idle and walk rows are not the rest stance'); } }
  else writeFileSync(join(ROOT, SHEET), encodePNG(sheet));
  for (const d of FACINGS) swing(d).forEach((f, i) => {
    const p = join(ROOT, `${REST}attack/${NAME[d]}/${i}.png`);
    if (check) { if (!existsSync(p) || pixelHash(decodePNG(readFileSync(p))) !== pixelHash(f)) { stale++; console.log(`  ✗ attack ${d} frame ${i}: not what a re-run composes`); } return; }
    mkdirSync(dirname(p), { recursive: true });
    writeFileSync(p, encodePNG(f));
  });
  console.log(check ? (stale ? `import-ranger-rest --check: RED (${stale})` : 'import-ranger-rest --check: green') : 'outfit_ranger: idle and walk rows and 8 swings written');
  return stale ? 1 : 0;
}
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop())) process.exit(run(process.argv.slice(2)));
