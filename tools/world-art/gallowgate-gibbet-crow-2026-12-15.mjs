#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/world-art/gallowgate-gibbet-crow-2026-12-15.mjs — GALLOWGATE'S GIBBET CROW, RE-POURED FROM THE SHIPPED CARRION CROW (no generation).
//
//   node tools/world-art/gallowgate-gibbet-crow-2026-12-15.mjs [--check]
//
// The art lane's Gallowgate batch (lane/art-gen-2026-12-14 8577fac, gallowgate/import-list.json row `gibbet_crow` verdict `repour`) asked for
// the shipped carrion crow (art/world/glade/carrion_crow, already black and pale-eyed) a step blacker, at 0 gens, and its head the same way.
// Every pixel on a palette ramp takes the colour one step darker on its own ramp (the darkest stays); pixels off the ramps are kept. Never
// moved, scaled or redrawn, so the sheet keeps the crow's anchor, hover, frames, clips and class (vermin_flier, 48 px frame). Written to
// art/world/gallowfolk/gibbet_crow (staged with Gallowgate) and the head to assets/icons-bundle/pixel/heads/gibbet_crow.png.
// Repeatable: --check exits 1 when a written file differs.
// Then: build.mjs --set gallowfolk, anim-audit --check, tests/world-assets.mjs, tests/pixel-icons.mjs.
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
const FROM = 'art/world/glade/carrion_crow', TO = 'art/world/gallowfolk/gibbet_crow';
const HEAD_FROM = 'assets/icons-bundle/pixel/heads/carrion_crow.png', HEAD_TO = 'assets/icons-bundle/pixel/heads/gibbet_crow.png';
/* each ramp colour -> the colour one step darker on the same ramp (ramps run dark to light) */
const DARKER = new Map();
for (const ramp of Object.values(RAMPS)) ramp.forEach((h, i) => { const k = hexRgb(h).join(','); if (!DARKER.has(k)) DARKER.set(k, hexRgb(ramp[Math.max(0, i - 1)])); });

function blacken(img) {
  for (let i = 0; i < img.data.length; i += 4) {
    if (img.data[i + 3] < ALPHA_CUT) continue;
    const to = DARKER.get(img.data[i] + ',' + img.data[i + 1] + ',' + img.data[i + 2]);
    if (to) [img.data[i], img.data[i + 1], img.data[i + 2]] = to;
  }
  return img;
}

/** Every file this writes: path -> bytes. */
export function outputs() {
  const side = JSON.parse(readFileSync(abs(FROM + '.json'), 'utf8'));
  const note = 'Gallowgate\'s Gibbet Crow (staged): the shipped carrion crow re-poured by tools/world-art/gallowgate-gibbet-crow-2026-12-15.mjs, every ramp colour one step darker; never moved, scaled or redrawn.';
  const out = { ...side, id: 'gibbet_crow', source: 'gibbet_crow.png', notes: note + ' Source sidecar: ' + side.notes };
  return new Map([[TO + '.png', encodePNG(blacken(decodePNG(readFileSync(abs(FROM + '.png')))))], [TO + '.json', Buffer.from(JSON.stringify(out, null, 2) + '\n')],
    [HEAD_TO, encodePNG(blacken(decodePNG(readFileSync(abs(HEAD_FROM)))))]]);
}

if (isMain(import.meta.url)) {
  const check = process.argv.includes('--check');
  let bad = 0;
  for (const [p, bytes] of outputs()) {
    if (check) {
      let have = null; try { have = readFileSync(abs(p)); } catch { /* missing */ }
      if (!have || !have.equals(bytes)) { console.log('  ✗ ' + p + ' is not what gallowgate-gibbet-crow writes'); bad++; }
    } else { mkdirSync(dirname(abs(p)), { recursive: true }); writeFileSync(abs(p), bytes); console.log('  ✓ ' + p); }
  }
  if (check) console.log(bad ? 'gallowgate-gibbet-crow: ' + bad + ' file(s) differ' : 'gallowgate-gibbet-crow: current');
  process.exit(bad ? 1 : 0);
}
