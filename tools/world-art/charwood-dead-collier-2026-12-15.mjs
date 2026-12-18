#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/world-art/charwood-dead-collier-2026-12-15.mjs — THE CHARWOOD'S DEAD COLLIER, RE-POURED FROM THE OX ROAD'S DEAD TEAMSTER (no generation).
//
//   node tools/world-art/charwood-dead-collier-2026-12-15.mjs [--check]
//
// The art lane's Charwood batch (lane/art-gen-2026-12-14 3200944, charwood/import-list.json row `dead_collier` verdict `repour`) asked for
// the Ox Road's dead teamster (art/world/oxroadfolk/dead_teamster) soot-black, at 0 gens, and its head the same way. The floor is near-black
// char earth, so the collier is SOOT-GREY, not darker: every pixel on a warm or green ramp (earth, leaf, moss, cloth, bronze, water) takes
// the colour at the same height on the stone ramp; the dead skin, bone, outline and metal keep theirs, so the face and the rake still read.
// Never moved, scaled or redrawn: the sheet keeps the teamster's anchor, frames, clips and class. Written to art/world/charfolk/dead_collier
// (staged with the Charwood) and the head to assets/icons-bundle/pixel/heads/dead_collier.png. Repeatable: --check exits 1 when a written
// file differs. Then: build.mjs --set charfolk, anim-audit --check, tests/world-assets.mjs, tests/pixel-icons.mjs.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { decodePNG, encodePNG } from './png.mjs';
import { ROOT } from './build.mjs';
import { RAMPS } from './palette.mjs';
import { ALPHA_CUT } from '../../src/data/world/palette.js';
import { isMain } from '../../tests/_is-main.mjs';

const abs = (p) => join(ROOT, p);
const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const FROM = 'art/world/oxroadfolk/dead_teamster', TO = 'art/world/charfolk/dead_collier';
const HEAD_FROM = 'assets/icons-bundle/pixel/heads/dead_teamster.png', HEAD_TO = 'assets/icons-bundle/pixel/heads/dead_collier.png';
const SOOTED = ['earth', 'leaf', 'moss', 'cloth', 'bronze', 'water'];
/* each sooted ramp colour -> the stone colour at the same height (ramps run dark to light) */
const SOOT = new Map();
const stone = RAMPS.stone;
for (const name of SOOTED) RAMPS[name].forEach((h, i, ramp) => {
  const k = hexRgb(h).join(','), at = ramp.length === 1 ? 0 : Math.round((i * (stone.length - 1)) / (ramp.length - 1));
  if (!SOOT.has(k)) SOOT.set(k, hexRgb(stone[at]));
});

function soot(img) {
  for (let i = 0; i < img.data.length; i += 4) {
    if (img.data[i + 3] < ALPHA_CUT) continue;
    const to = SOOT.get(img.data[i] + ',' + img.data[i + 1] + ',' + img.data[i + 2]);
    if (to) [img.data[i], img.data[i + 1], img.data[i + 2]] = to;
  }
  return img;
}

/** Every file this writes: path -> bytes. */
export function outputs() {
  const side = JSON.parse(readFileSync(abs(FROM + '.json'), 'utf8'));
  const note = 'The Charwood\'s Dead Collier (staged): the Ox Road\'s dead teamster re-poured by tools/world-art/charwood-dead-collier-2026-12-15.mjs, its warm and green ramps sooted onto the stone ramp at the same height; never moved, scaled or redrawn.';
  const out = { ...side, id: 'dead_collier', source: 'dead_collier.png', notes: note + ' Source sidecar: ' + side.notes };
  return new Map([[TO + '.png', encodePNG(soot(decodePNG(readFileSync(abs(FROM + '.png')))))], [TO + '.json', Buffer.from(JSON.stringify(out, null, 2) + '\n')],
    [HEAD_TO, encodePNG(soot(decodePNG(readFileSync(abs(HEAD_FROM)))))]]);
}

if (isMain(import.meta.url)) {
  const check = process.argv.includes('--check');
  let bad = 0;
  for (const [p, bytes] of outputs()) {
    if (check) {
      let have = null; try { have = readFileSync(abs(p)); } catch { /* missing */ }
      if (!have || !have.equals(bytes)) { console.log('  ✗ ' + p + ' is not what charwood-dead-collier writes'); bad++; }
    } else { mkdirSync(dirname(abs(p)), { recursive: true }); writeFileSync(abs(p), bytes); console.log('  ✓ ' + p); }
  }
  if (check) console.log(bad ? 'charwood-dead-collier: ' + bad + ' file(s) differ' : 'charwood-dead-collier: current');
  process.exit(bad ? 1 : 0);
}
