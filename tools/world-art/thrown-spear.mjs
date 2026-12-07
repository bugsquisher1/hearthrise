#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/world-art/thrown-spear.mjs — A THROWN SPEAR, DRAWN BY RULE (lane/combat-fixes-1207; no generation, $0).
//
// Tyler 2026-12-06/07: the Sewer Kobolds hit from range and nothing flew. They carry spears (art/world/hunt/kobold_tosher.png:
// a dark haft, a pale leaf head), so what flies is a spear, not the crossbow bolt that stood in for it. One drawing, pointing
// east: the hunt view turns a projectile toward its target (src/hunt-view/scene.js, `angle`) and flies it from the thrower to the
// struck hero (src/data/hunt-vfx.js PROJECTILE.monsterKind).
//   fx_thrown_spear  19 x 5 art px: an earth-ramp haft with a darker butt and binding, a stone-ramp leaf head lit from above,
//                    its bone tip the lightest pixel, outlined in the shadow ramp. Over half a tile long, so it reads in flight.
//
// Hard pixels, palette colours only (art/world/palette.json hr-world-56-v2), one frame: a spear in flight does not animate.
// Drawn `over`, never additive. The frame is data; nothing is read from a shipped file, so this script fixes the output.
//
//   node tools/world-art/thrown-spear.mjs            write art/world/vfx/<id>.{png,json}
//   node tools/world-art/thrown-spear.mjs --check    exit 1 when a written source differs from this script
//   node tools/world-art/thrown-spear.mjs --out <d>  write the sources to a folder instead (a preview)
// Then: node tools/world-art/build.mjs --set vfx
// ════════════════════════════════════════════════════════════════════════
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createImage, decodePNG, encodePNG, pixelHash } from './png.mjs';
import { isMain } from '../../tests/_is-main.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIR = join(ROOT, 'art', 'world', 'vfx');
const ID = 'fx_thrown_spear';

/* Key -> palette colour (hr-world-56-v2: earth for the haft, stone for the head, bone for the tip). */
const INK = Object.freeze({ K: '#17141a', B: '#3d2a1d', W: '#6e4c30', D: '#553a26', S: '#6a6865', H: '#8a867d', L: '#aaa49a', T: '#e6dcbc' });

/* outlined in the shadow ramp, as the bolt it replaces is, so the stone head reads on the Sewer's stone floor */
export const FRAME = Object.freeze([
  '.............KKK...',
  'KKKKKKKKKKKKKLLLKK.',
  'KBWWWWWWWWWDHHLLLTK',
  'KKKKKKKKKKKKKSSHKK.',
  '.............KKK...',
]);

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

/** The frame as one sheet. */
export function sheetOf(rows) {
  const img = createImage(rows[0].length, rows.length);
  rows.forEach((line, y) => [...line].forEach((k, x) => {
    if (k === '.') return;
    const i = (y * img.width + x) * 4;
    const [r, g, b] = rgb(INK[k]);
    img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b; img.data[i + 3] = 255;
  }));
  return img;
}

/* anchored on the haft just behind the head, as the bolt it replaces is anchored near its tip: the point it turns about */
function sidecarOf(rows) {
  return { id: ID, class: 'vfx', style: 's1', drawn: 'tools/world-art/thrown-spear.mjs', material: 'light', source: ID + '.png', frame: [rows[0].length, rows.length],
    anchor_px: [rows[0].length - 5, 2], footprint: [1, 1], anims: [{ name: 'play', fps: 12, loop: true, dirs: { s: 1 } }],
    notes: 'A spear a Sewer Kobold throws, flown from the thrower to its target. Drawn by tools/world-art/thrown-spear.mjs: hard pixels, palette colours, no generation.' };
}

function main() {
  const argv = process.argv.slice(2);
  const check = argv.includes('--check');
  const out = argv.includes('--out') ? argv[argv.indexOf('--out') + 1] : DIR;
  mkdirSync(out, { recursive: true });
  const img = sheetOf(FRAME);
  if (check) {
    let have = null;
    try { have = pixelHash(decodePNG(readFileSync(join(out, ID + '.png')))); } catch { /* absent */ }
    if (have !== pixelHash(img)) { console.error('stale: ' + ID); process.exit(1); }
    console.log('thrown-spear --check: the source matches this script');
    return;
  }
  writeFileSync(join(out, ID + '.png'), encodePNG(img));
  writeFileSync(join(out, ID + '.json'), JSON.stringify(sidecarOf(FRAME), null, 2) + '\n');
  console.log('wrote ' + ID + ' (' + img.width + 'x' + img.height + ')');
}

if (isMain(import.meta.url)) main();
