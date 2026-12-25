#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/world-art/salt-roost-heads.mjs — TWO HEADS THAT DID NOT READ (playthrough of the Saltings and Wyvern Roost, 2026-12-24)
//
// The Brine Spirit's portrait was a plain dome, and the Brood Wyvern's was near black on the dark target frame. Both are made here
// from art already in the tree, on hr-world-56-v2, 32x32, native pixels:
//   brine_spirit   the head and shoulders of its own hunt sprite (first idle frame, facing south)
//   brood_wyvern   its picked head with every ramp step raised, the black kept for the outline
//
//   node tools/world-art/salt-roost-heads.mjs           write the two heads
//   node tools/world-art/salt-roost-heads.mjs --check   compare the tree with this script; write nothing
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crop, decodePNG, encodePNG, pixelHash } from './png.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (p) => decodePNG(readFileSync(join(ROOT, p)));
const OUT = 'assets/icons-bundle/pixel/heads/';
const SIZE = 32;
const BLACK = '#0b0a0c';

/** the Brood Wyvern's steps, each one or two up its ramp; the greens go to the sprite's own horn browns */
const RAISED = Object.freeze({
  '#17141a': '#2f2723', '#231d1f': '#3a3a3e', '#2c2e33': '#4f4e52', '#3a3a3e': '#6a6865', '#4a4d54': '#8a867d', '#4f4e52': '#8a867d',
  '#6a6865': '#aaa49a', '#16241a': '#3a3a3e', '#1f3322': '#553a26', '#2c4a2c': '#8a6440', '#2e4a52': '#a88457',
});

function brineSpirit() {
  return crop(read('art/world/saltfolk/brine_spirit.png'), 15, 17, SIZE, SIZE);
}

function broodWyvern() {
  const img = read('art/world-src/gen-2026-12-05/d3-heads/picks/brood_wyvern.png'), src = Uint8Array.from(img.data);
  const at = (x, y) => (y * img.width + x) * 4;
  const open = (x, y) => x >= 0 && y >= 0 && x < img.width && y < img.height && src[at(x, y) + 3] === 0;
  for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) {
    const i = at(x, y);
    if (!src[i + 3]) continue;
    const hex = '#' + [0, 1, 2].map((c) => src[i + c].toString(16).padStart(2, '0')).join('');
    const rim = open(x - 1, y) || open(x + 1, y) || open(x, y - 1) || open(x, y + 1);
    const to = hex === BLACK ? (rim ? BLACK : '#231d1f') : RAISED[hex];
    if (!to) throw new Error('brood_wyvern: no raised step for ' + hex);
    for (let c = 0; c < 3; c++) img.data[i + c] = parseInt(to.slice(1 + c * 2, 3 + c * 2), 16);
  }
  return img;
}

const HEADS = { brine_spirit: brineSpirit(), brood_wyvern: broodWyvern() };
let stale = 0;
for (const [id, img] of Object.entries(HEADS)) {
  const file = OUT + id + '.png';
  if (!process.argv.includes('--check')) writeFileSync(join(ROOT, file), encodePNG(img));
  else if (pixelHash(read(file)) !== pixelHash(img)) { stale++; console.error('✗ ' + file + ' is not what this script makes'); }
}
if (stale) process.exit(1);
console.log('salt-roost-heads: ' + Object.keys(HEADS).length + (process.argv.includes('--check') ? ' heads match' : ' heads written'));
