#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/world-art/steady-clips.mjs — CLIPS THE SOURCE DREW UNSTEADILY, PUT RIGHT ON THEIR OWN SHEET (no generation).
//
//   node tools/world-art/steady-clips.mjs            rewrite the sheets below
//   node tools/world-art/steady-clips.mjs --check    exit 1 when a sheet is not steady
//
// tools/world-art/anim-audit.mjs named it from the day it was drawn, and it was accepted as "reads as a walk". Read frame by frame
// (2026-12-23) it was a fault a player sees:
//   stoker             walking north, the fork goes out of its hands after two steps: the first frame's body, arms and fork ride every step,
//                      over that step's own legs
// Captain Hask and the Goblin Scavenger, put right here too, were drawn again on 2026-12-25 (first-grounds-picks-2026-12-25.mjs).
// Idempotent. Then: build.mjs --set pyrefolk, anim-audit --check.
// mutant-anchors: none — an import tool; tools/world-art/anim-audit.mjs judges what it writes
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { encodePNG } from './png.mjs';
import { ALPHA_CUT } from '../../src/data/world/palette.js';
import { abs, readArt, runRepour } from './repour.mjs';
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
const CLIPS = Object.freeze({
  'pyrefolk/stoker': (img, side) => carry(img, side, 'n', 50),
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
