#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/world-art/steady-clips.mjs — CLIPS THE SOURCE DREW UNSTEADILY, PUT RIGHT ON THEIR OWN SHEET (no generation).
//
//   node tools/world-art/steady-clips.mjs            rewrite the three sheets below
//   node tools/world-art/steady-clips.mjs --check    exit 1 when a sheet is not steady
//
// tools/world-art/anim-audit.mjs named all three from the day they were drawn, and each was accepted as "reads as a walk". Read frame by frame
// (2026-12-23) they were faults a player sees:
//   captain_hask       walking north-west, his sword jumps out from behind the cloak for four steps of six. Standing that way it isn't there
//                      at all, so his body and cloak hide it on every step
//   stoker             walking north, the fork goes out of its hands after two steps: the first frame's body, arms and fork ride every step,
//                      over that step's own legs
//   goblin_scavenger   standing north-east, it shuffles its feet twice a breath: every frame stands on the second one's legs
// The two closed grounds' bodies poured from these three (sir_yew, turncoat_smelter, goblin_coaler) read the steady sheets.
// Idempotent. Then: the pours (quickthorn-maze, greenfire-smelter), build.mjs --set muster, pyrefolk, warren, mazefolk, smeltfolk, anim-audit --check.
// mutant-anchors: none — an import tool; tools/world-art/anim-audit.mjs judges what it writes
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { encodePNG } from './png.mjs';
import { ALPHA_CUT } from '../../src/data/world/palette.js';
import { INK, abs, hueSat, lum, readArt, runRepour } from './repour.mjs';
import { isMain } from '../../tests/_is-main.mjs';

const FACINGS = ['s', 'e', 'n', 'w', 'se', 'sw', 'ne', 'nw'], CLEAR = [0, 0, 0, 0];
/** One facing of one clip on a body's sheet: { n frames, cell, rgba(i, x, y) reads, put(i, x, y, rgba) writes }, x and y inside frame i's own box. */
function facingOf(img, side, anim, dir) {
  const cell = img.height / side.anims.reduce((n, a) => n + Object.keys(a.dirs).length, 0);
  let row = 0;
  for (const a of side.anims) for (const d of FACINGS) {
    if (!a.dirs[d]) continue;
    if (a.name === anim && d === dir) {
      const at = (i, x, y) => ((row * cell + y) * img.width + i * cell + x) * 4, inside = (x, y) => x >= 0 && y >= 0 && x < cell && y < cell;
      return { n: a.dirs[d], cell, rgba: (i, x, y) => (inside(x, y) ? [...img.data.subarray(at(i, x, y), at(i, x, y) + 4)] : CLEAR), put: (i, x, y, c) => { if (inside(x, y)) img.data.set(c, at(i, x, y)); } };
    }
    row++;
  }
  throw new Error('no ' + anim + ' ' + dir + ' on this sheet');
}
const solid = (f, i, x, y) => f.rgba(i, x, y)[3] >= ALPHA_CUT;
/* the frame's first row with a solid pixel */
const topOf = (f, i) => { for (let y = 0; y < f.cell; y++) for (let x = 0; x < f.cell; x++) if (solid(f, i, x, y)) return y; return f.cell; };

/** The blade that sticks out left of a red cloak is cut back to the cloak's edge. A row that reaches further out than a hand is blade; a row
    with none beside it is what was left of its outline. */
const HAND = 5, CLOAK_ROWS = [28, 48];
export function sheathe(img, side, dir) {
  const f = facingOf(img, side, 'walk', dir), red = (c) => { const [h, s] = hueSat(c); return (h < 0.045 || h > 0.95) && s > 0.45; };
  const out = (i, y) => { let x = 0; while (x < f.cell && !solid(f, i, x, y)) x++; let c = x; while (c < f.cell && !(solid(f, i, c, y) && red(f.rgba(i, c, y)))) c++; return c < f.cell ? [x, c] : [0, 0]; };
  for (let i = 0; i < f.n; i++) for (const blade of [(y, n) => n(y) > HAND, (y, n) => n(y) > 1 && n(y - 1) < 2 && n(y + 1) < 2]) {
    const rows = Array.from({ length: f.cell }, (_, y) => out(i, y)), n = (y) => (rows[y] ? rows[y][1] - rows[y][0] : 0);
    for (let y = CLOAK_ROWS[0]; y < CLOAK_ROWS[1]; y++) if (blade(y, n)) { for (let x = rows[y][0]; x < rows[y][1] - 1; x++) f.put(i, x, y, CLEAR); f.put(i, rows[y][1] - 1, y, [...INK, 255]); }
  }
  /* the tip that shows under the cloak's hem: bare steel, and nothing else this side of him is that pale */
  const steel = (c) => hueSat(c)[1] < 0.1 && lum(c) > 0.45;
  for (let i = 0; i < f.n; i++) for (let y = CLOAK_ROWS[1]; y < CLOAK_ROWS[1] + 4; y++) for (let x = 0; x < f.cell && !(solid(f, i, x, y) && !steel(f.rgba(i, x, y))); x++) f.put(i, x, y, CLEAR);
}
/** The first frame's body down to row `hip` rides every step of a walk, risen as that step rises, over the step's own legs. */
export function carry(img, side, dir, hip) {
  const f = facingOf(img, side, 'walk', dir), top = topOf(f, 0), body = [];
  for (let y = 0; y <= hip; y++) for (let x = 0; x < f.cell; x++) body.push([x, y, f.rgba(0, x, y)]);
  for (let i = 1; i < f.n; i++) {
    const dy = topOf(f, i) - top;
    for (let y = 0; y <= hip + dy; y++) for (let x = 0; x < f.cell; x++) f.put(i, x, y, CLEAR);
    for (const [x, y, c] of body) f.put(i, x, y + dy, c);
  }
}
/** Every frame of an idle stands on frame `from`'s legs: rows `knee` down, left of column `held` (what the hand holds hangs there) to row `foot`. */
export function stand(img, side, dir, from, { knee, foot, held }) {
  const f = facingOf(img, side, 'idle', dir);
  for (let i = 0; i < f.n; i++) if (i !== from) for (let y = knee; y < f.cell; y++) for (let x = 0; x < (y < foot ? held : f.cell); x++) f.put(i, x, y, f.rgba(from, x, y));
}

const CLIPS = Object.freeze({
  'muster/captain_hask': (img, side) => sheathe(img, side, 'nw'),
  'pyrefolk/stoker': (img, side) => carry(img, side, 'n', 50),
  'warren/goblin_scavenger': (img, side) => stand(img, side, 'ne', 1, { knee: 31, foot: 37, held: 30 }),
});
/** Every sheet this writes: path -> bytes. */
export function outputs() {
  const out = new Map();
  for (const [id, fix] of Object.entries(CLIPS)) {
    const img = readArt(`art/world/${id}.png`);
    fix(img, JSON.parse(readFileSync(abs(`art/world/${id}.json`), 'utf8')));
    out.set(`art/world/${id}.png`, encodePNG(img));
  }
  return out;
}

if (isMain(import.meta.url)) process.exit(runRepour('steady-clips', outputs()));
