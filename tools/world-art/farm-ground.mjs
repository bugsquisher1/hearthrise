// ════════════════════════════════════════════════════════════════════════
// tools/world-art/farm-ground.mjs — WICKSTEAD'S HEDGES (2026-12-26). The farm's open ground is painted in the game from the town's textures
// (src/data/world/farms.js, src/world/core/ground-paint.js); this sheet holds what stands round it: the drawn hedges and wood, turned to
// autumn, on one flat color the painter lays its ground over (farms.js OPEN). A sheet of one color packs to almost nothing.
//   node tools/world-art/farm-ground.mjs           writes art/world/stead-floor/wickstead_ground.png from the drawn map (gen-2026-12-26-farm/hedges.png)
//   node tools/world-art/farm-ground.mjs --check   the committed sheet is this file's
// mutant-anchors: none — an import tool; tests/world-assets.mjs judges what it writes
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { decodePNG, encodePNG } from './png.mjs';
import { ROOT, ART_DIR } from './build.mjs';
import { noise } from './ground-finish.mjs';
import { rgb } from './stonework.mjs';
import { OPEN_HEX } from '../../src/data/world/farms.js';
import GRID from '../../src/data/world/maps/wickstead.grid.js';

const T = 32, FROM = join(ROOT, 'art/world-src/gen-2026-12-26-farm/hedges.png');
/* the drawn map's own bare meadow, one tile of it: what is still that tile is open ground */
const MEADOW = [5, 3];
/* the hedge's greens a season on: olive, and by the crown rust and brown */
const LATE = Object.freeze({ '#73944c': '#6b7a38', '#557a3e': '#6b7a38', '#3d6234': '#3d6234', '#4a5a2a': '#3d6234', '#6b7a38': '#a8743a' });
const RUST = Object.freeze({ '#73944c': '#a8743a', '#557a3e': '#7a4f26', '#3d6234': '#553a26', '#2c4a2c': '#4a2e18', '#4a5a2a': '#553a26', '#6b7a38': '#7a4f26', '#1f3322': '#2a1c14' });

export function paintHedges(src = decodePNG(readFileSync(FROM))) {
  const { width: W, height: H, data: d } = src, out = Buffer.alloc(W * H * 4, 255), hex = (p) => '#' + [0, 1, 2].map((k) => d[p + k].toString(16).padStart(2, '0')).join('');
  const wood = (x, y) => (GRID.rows[Math.max(0, Math.min(H / T - 1, Math.floor(y / T)))] || '')[Math.max(0, Math.min(W / T - 1, Math.floor(x / T)))] === '#';
  const bare = new Uint8Array(W * H), wet = /^#(2b4a6a|1a2c44|2e4a52|4f7a80|86b4b4|3a4652|5c6c7a|8a9aa8|a8e4ff|c8e6e0|c4ccd2|4fa8e8)$/, track = /^#(a88457|8a6440|c49a5c|6e4c30|b5835f|a8743a|cfa25c|aaa49a|c9bfa0|6a6865|8a867d|553a26)$/;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const p = (y * W + x) * 4, q = ((MEADOW[1] * T + (y % T)) * W + MEADOW[0] * T + (x % T)) * 4, c = hex(p);
    bare[y * W + x] = wet.test(c) || track.test(c) || c === hex(q) ? 1 : 0;
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    /* a crown reaches a little over its own tiles, never further */
    let near = false;
    for (const [a, b] of [[0, 0], [22, 0], [-22, 0], [0, 22], [0, -22], [16, 16], [-16, 16], [16, -16], [-16, -16]]) if (wood(x + a, y + b)) near = true;
    let n = 0, t = 0;
    if (near) for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (x + a >= 0 && y + b >= 0 && x + a < W && y + b < H) { t++; n += bare[(y + b) * W + x + a]; }
    const p = (y * W + x) * 4;
    if (!near || n > t * 0.55) { out.set(rgb(OPEN_HEX), p); continue; }
    const c = hex(p), late = noise(x, y, 74, 51) + (noise(x, y, 20, 52) - 0.5) * 0.3 > 0.63 ? RUST : LATE, to = late[c] || c;
    out.set(rgb(to === OPEN_HEX ? '#3d6234' : to), p);
  }
  return { width: W, height: H, data: out };
}

if (process.argv[1] && process.argv[1].endsWith('farm-ground.mjs')) {
  const file = join(ROOT, ART_DIR, 'stead-floor', 'wickstead_ground.png'), img = paintHedges();
  if (process.argv.includes('--check')) {
    const same = Buffer.compare(Buffer.from(decodePNG(readFileSync(file)).data), img.data) === 0;
    console.log(same ? '✓ farm-ground: the committed sheet is this file\'s' : '✗ farm-ground: wickstead_ground.png is not what this file paints: run it, then build.mjs --set stead-floor');
    process.exit(same ? 0 : 1);
  }
  writeFileSync(file, encodePNG(img));
  console.log('farm-ground: ' + img.width + 'x' + img.height + ' painted');
}
