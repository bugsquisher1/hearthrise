#!/usr/bin/env node
// tools/world-art/calm-breath.mjs — A PERSON AT REST ONLY BREATHES (Tyler 2026-12-26: "fix the random bouncing and make it more normal").
//
// A generated idle redraws the whole person in every frame: the carter's hat flapped and his neck grew, faces changed their light, heads
// rose three pixels. No choice of frames repairs that, so a person's idle is made from their own still: the head and shoulders rise one
// pixel, then the chest under them follows, and both settle. Nothing is redrawn, so nothing can morph, and the legs never move.
//
//   lift(still, i, foot)   drawing `i` of that breath: 0 the still, 1 and 3 the head and shoulders up, 2 everything above the hips up
//   isLift(still, im, i, foot)  whether `im` is that drawing (outfit-masks.mjs moves a still's dye mask and weapon key the same way)
//   people(root)           every sheet it owns: the heroes' looks (atlas-sets.js HERO_SETS), the townsfolk, and the people of PEOPLE
//
//   node tools/world-art/calm-breath.mjs            rewrite their idle rows, then run build.mjs for the sets it names and outfit-masks.mjs
//   node tools/world-art/calm-breath.mjs --check    exit 1 when one of them stands in any other way (tests/calm-breath.mjs reads the same)
// Idempotent: a second run writes the same bytes. Free, no generation.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodePNG, encodePNG, createImage, crop, blit } from './png.mjs';
import { CLASSES, FACINGS } from '../../src/data/world/art-budget.js';
import { HERO_SETS } from '../../src/data/world/atlas-sets.js';
import { isMain } from '../../tests/_is-main.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
/* how far above the foot row a person's hips and shoulders end: every person is drawn at one scale (art-budget.js CLASSES `character`), and the hips are over the knee row idle-legs.mjs holds */
const HIPS = 14, SHOULDERS = 22, DRAWINGS = 4;
/** The people who stand in town outside the townsfolk's own set. */
export const PEOPLE = Object.freeze([['common', 'npc_crier'], ['common', 'npc_smith'], ['yard', 'npc_arms_master'], ['yard', 'npc_gate_sergeant']]);

/** The row above which drawing `i` stands one pixel higher, or 0: it is the still. `foot` is the anchor's row. */
export const liftRow = (i, foot) => (i % DRAWINGS === 0 ? 0 : foot - (i % DRAWINGS === 2 ? HIPS : SHOULDERS));
/** Everything above row `y` one pixel higher; row `y - 1` is drawn twice, so nothing tears. */
export function raised(im, y) {
  const out = createImage(im.width, im.height);
  blit(out, im, 0, 1, im.width, y - 1, 0, 0);
  blit(out, im, 0, y - 1, im.width, im.height - y + 1, 0, y - 1);
  return out;
}
export function lift(still, i, foot) {
  const row = liftRow(i, foot);
  return row ? raised(still, row) : still;
}
export const isLift = (still, im, i, foot) => Buffer.compare(Buffer.from(lift(still, i, foot).data), Buffer.from(im.data)) === 0;

/** Every person's sheet: [{ set, id, file, sc }]. */
export function people(root = ROOT) {
  const out = [], read = (set, f) => {
    const sc = JSON.parse(readFileSync(join(root, 'art/world', set, f), 'utf8'));
    if (sc.class === 'character' && sc.anims.some((a) => a.name === 'idle')) out.push({ set, id: sc.id, file: join(root, 'art/world', set, sc.source), sc });
  };
  for (const set of [...HERO_SETS, 'townsfolk']) for (const f of readdirSync(join(root, 'art/world', set)).filter((x) => x.endsWith('.json')).sort()) read(set, f);
  for (const [set, id] of PEOPLE) read(set, id + '.json');
  return out;
}

/** Give every idle facing of a sheet the calm breath; returns how many drawings it changed. */
export function calmSheet(sheet, sc) {
  const [fw, fh] = sc.frame || CLASSES[sc.class].frame, foot = sc.anchor_px[1];
  let row = 0, changed = 0;
  for (const a of sc.anims) for (const d of FACINGS) {
    if (!a.dirs[d]) continue;
    if (a.name === 'idle') {
      if (a.dirs[d] === 1) { row++; continue; }   // a facing nobody drew a breath for
      if (a.dirs[d] !== DRAWINGS || a.fps !== 5) throw new Error(sc.id + ' ' + d + ': an idle of ' + a.dirs[d] + ' at ' + a.fps + ' fps, not ' + DRAWINGS + ' at 5');
      const still = crop(sheet, 0, row * fh, fw, fh);
      for (let i = 1; i < DRAWINGS; i++) if (!isLift(still, crop(sheet, i * fw, row * fh, fw, fh), i, foot)) { blit(sheet, lift(still, i, foot), 0, 0, fw, fh, i * fw, row * fh); changed++; }
    }
    row++;
  }
  return changed;
}

if (isMain(import.meta.url)) {
  const check = process.argv.includes('--check'), sets = new Set();
  let bad = 0;
  for (const { set, id, file, sc } of people()) {
    const sheet = decodePNG(readFileSync(file)), n = calmSheet(sheet, sc);
    if (!n) continue;
    bad++; sets.add(set);
    console.log((check ? 'not calm: ' : 'calmed: ') + set + '/' + id + ' (' + n + ' drawings)');
    if (!check) writeFileSync(file, encodePNG(sheet));
  }
  console.log(check ? 'calm-breath --check: ' + (bad ? 'RED, ' + bad + ' sheets' : 'every person at rest only breathes') : 'sets to build: ' + ([...sets].join(' ') || 'none'));
  process.exit(check && bad ? 1 : 0);
}
