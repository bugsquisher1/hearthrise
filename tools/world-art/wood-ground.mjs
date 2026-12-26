// ════════════════════════════════════════════════════════════════════════
// tools/world-art/wood-ground.mjs — THE WOODS ROUND THE OPEN HUNTING GROUNDS (2026-12-26). Their open ground is painted in the game from the town's
// textures (src/data/world/open-grounds.js, src/world/core/ground-paint.js); a ground's sheet holds what stands round it: the drawn hedges and wood, in
// the place's own colors, on one flat color the painter lays its ground over (OPEN_HEX).
//   node tools/world-art/wood-ground.mjs           writes each sheet from the drawn map (art/world-src/gen-2026-12-26-woods), then build.mjs --set <set>
//   node tools/world-art/wood-ground.mjs --check   the committed sheets are this file's
// mutant-anchors: none — an import tool; tests/world-assets.mjs judges what it writes
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isMain } from '../../tests/_is-main.mjs';
import { decodePNG, encodePNG } from './png.mjs';
import { ROOT, ART_DIR } from './build.mjs';
import { noise } from './ground-finish.mjs';
import { rgb } from './stonework.mjs';
import { OPEN_HEX } from '../../src/data/world/open-grounds.js';
import WICKSTEAD from '../../src/data/world/maps/wickstead.grid.js';
import THICKET from '../../src/data/world/maps/meadowbrook_thicket.grid.js';
import GLADE from '../../src/data/world/maps/mosslight_glade.grid.js';

const T = 32;
/* `hues`: the wood's drawn greens in the place's own; `also`: the crowns, here and there, that turned (`at`: 0-1, higher = fewer) */
export const WOODS = Object.freeze({
  /* the farm's hedges, late in the year: olive, some crowns rust and brown */
  wickstead: { file: 'stead-floor/wickstead_ground.png', grid: WICKSTEAD, hues: { '#73944c': '#6b7a38', '#557a3e': '#6b7a38', '#6b7a38': '#a8743a' },
    also: { at: 0.63, hues: { '#73944c': '#a8743a', '#557a3e': '#7a4f26', '#3d6234': '#553a26', '#2c4a2c': '#4a2e18', '#4a5a2a': '#553a26', '#6b7a38': '#7a4f26', '#1f3322': '#2a1c14' } } },
  /* the Thicket: old and dark, its crowns deep green */
  meadowbrook_thicket: { file: 'forest-floor/meadowbrook_ground.png', grid: THICKET, hues: { '#73944c': '#557a3e', '#557a3e': '#3d6234', '#3d6234': '#2c4a2c', '#2c4a2c': '#1f3322', '#1f3322': '#16241a' },
    also: { at: 0.6, hues: { '#1f3322': '#16241a' } } },
  /* the Glade: the wood wet and blue-green, moss light on some crowns */
  mosslight_glade: { file: 'glade-floor/mosslight_ground.png', grid: GLADE, hues: { '#73944c': '#4f7a80', '#557a3e': '#2e4a52', '#3d6234': '#2e4a52', '#2c4a2c': '#1f3322', '#1f3322': '#16241a', '#6b7a38': '#4f7a80' },
    also: { at: 0.68, hues: { '#73944c': '#86b4b4', '#557a3e': '#4f7a80', '#3d6234': '#2e4a52', '#2c4a2c': '#1f3322', '#1f3322': '#16241a', '#6b7a38': '#86b4b4' } } },
});

/** The drawn map's commonest open tile: its bare meadow. */
function meadowOf({ width: W, height: H, data: d }) {
  const seen = new Map();
  let best = [0, 0], most = 0;
  for (let y = 0; y < H; y += T) for (let x = 0; x < W; x += T) {
    let k = 0;
    for (let j = 0; j < T; j++) for (let i = 0; i < T * 4; i++) k = (Math.imul(k, 31) + d[((y + j) * W + x) * 4 + i]) | 0;
    const n = (seen.get(k) || 0) + 1;
    seen.set(k, n);
    if (n > most) { most = n; best = [x, y]; }
  }
  return best;
}

export function paintWood(id, src = decodePNG(readFileSync(join(ROOT, 'art/world-src/gen-2026-12-26-woods', id + '.png')))) {
  const { grid, hues, also } = WOODS[id], { width: W, height: H, data: d } = src, out = Buffer.alloc(W * H * 4, 255), [mx, my] = meadowOf(src);
  const hex = (p) => '#' + [0, 1, 2].map((k) => d[p + k].toString(16).padStart(2, '0')).join('');
  const wood = (x, y) => (grid.rows[Math.max(0, Math.min(H / T - 1, Math.floor(y / T)))] || '')[Math.max(0, Math.min(W / T - 1, Math.floor(x / T)))] === '#';
  /* open ground: water, the old track, and whatever is still the bare meadow's own tile */
  const bare = new Uint8Array(W * H), wet = /^#(2b4a6a|1a2c44|2e4a52|4f7a80|86b4b4|3a4652|5c6c7a|8a9aa8|a8e4ff|c8e6e0|c4ccd2|4fa8e8)$/, track = /^#(a88457|8a6440|c49a5c|6e4c30|b5835f|a8743a|cfa25c|aaa49a|c9bfa0|6a6865|8a867d|553a26)$/;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const c = hex((y * W + x) * 4);
    bare[y * W + x] = wet.test(c) || track.test(c) || c === hex(((my + (y % T)) * W + mx + (x % T)) * 4) ? 1 : 0;
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    /* a crown reaches a little over its own tiles, never further */
    let near = false;
    for (const [a, b] of [[0, 0], [22, 0], [-22, 0], [0, 22], [0, -22], [16, 16], [-16, 16], [16, -16], [-16, -16]]) if (wood(x + a, y + b)) near = true;
    let n = 0, t = 0;
    if (near) for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (x + a >= 0 && y + b >= 0 && x + a < W && y + b < H) { t++; n += bare[(y + b) * W + x + a]; }
    const p = (y * W + x) * 4;
    if (!near || n > t * 0.55) { out.set(rgb(OPEN_HEX), p); continue; }
    const c = hex(p), of = noise(x, y, 74, 51) + (noise(x, y, 20, 52) - 0.5) * 0.3 > also.at ? also.hues : hues, to = of[c] || c;
    out.set(rgb(to === OPEN_HEX ? '#3d6234' : to), p);
  }
  return { width: W, height: H, data: out };
}

if (isMain(import.meta.url)) {
  let red = 0;
  for (const [id, { file }] of Object.entries(WOODS)) {
    const at = join(ROOT, ART_DIR, file), img = paintWood(id);
    if (process.argv.includes('--check')) {
      const same = Buffer.compare(Buffer.from(decodePNG(readFileSync(at)).data), img.data) === 0;
      if (!same) red = 1;
      console.log(same ? '✓ wood-ground: ' + file + ' is this file\'s' : '✗ wood-ground: ' + file + ' is not what this file paints: run it, then build.mjs --set ' + file.split('/')[0]);
    } else { writeFileSync(at, encodePNG(img)); console.log('wood-ground: ' + file + ' ' + img.width + 'x' + img.height); }
  }
  process.exit(red);
}
