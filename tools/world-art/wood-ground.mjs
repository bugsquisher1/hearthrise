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
import { hash2, noise } from './ground-finish.mjs';
import { rgb } from './stonework.mjs';
import { OPEN_HEX } from '../../src/data/world/open-grounds.js';
import WICKSTEAD from '../../src/data/world/maps/wickstead.grid.js';
import THICKET from '../../src/data/world/maps/meadowbrook_thicket.grid.js';
import GLADE from '../../src/data/world/maps/mosslight_glade.grid.js';

const T = 32;
const PO = 'gen-2026-12-26-polish/wick/', FA = 'gen-2026-12-26-farm/', TW = '../world/townside/';
/* What can stand in a wood, drawn into its sheet (so nothing in it can hide a hero, and it costs no draw): id -> [the drawing under art/world-src, its colors moved] */
const GREENER = { '#7a4f26': '#4a5a2a', '#8a6440': '#6b7a38', '#a8743a': '#73944c', '#6e4c30': '#557a3e' }, LEAFY = { '#8a867d': '#6b7a38', '#6a6865': '#4a5a2a', '#aaa49a': '#73944c', '#4f4e52': '#3d6234', '#3a3a3e': '#2c4a2c', '#2c2e33': '#1f3322' };
const STANDS = Object.freeze({
  oak: [PO + 'oak.png'], oak_green: [PO + 'oak.png', GREENER, 0.62], birch: [PO + 'birch.png', { '#c8e6e0': '#aaa49a', '#c4ccd2': '#8a867d', '#aaa49a': '#8a867d', '#8a867d': '#6a6865', '#6a6865': '#4f4e52', '#e8c547': '#c49a5c', '#cfa25c': '#a8743a' }], dead: [PO + 'dead.png'], hawthorn: [PO + 'hawthorn.png', LEAFY], fallen: [PO + 'fallen.png'], fence: [PO + 'fence.png'],
  pine: ['../world/common/pine.png'], apple: [FA + 'round/tree.png'], wall_a: [FA + 'sheet/props/c06.png'], wall_b: [FA + 'sheet/props/c14.png'],
});
/* `clear`: boxes of wood cut down, map tiles (their ground is painted as the open ground is); `stand`: what stands at a place, [id, the tile of its foot x, y, turned round]
   (halves allowed); `scatter`: [id, share] sown through the rest of the wood, a try in every `each` px square, kept `apart` px from the last, only where all of it lies on wood.
   `hues`: the wood's drawn greens in the place's own; `also`: the crowns, here and there, that turned (`at`: 0-1, higher = fewer) */
export const WOODS = Object.freeze({
  /* the farm's hedges, late in the year: olive, some crowns rust and brown */
  wickstead: { file: 'stead-floor/wickstead_ground.png', grid: WICKSTEAD, hues: { '#73944c': '#6b7a38', '#557a3e': '#6b7a38', '#6b7a38': '#a8743a' },
    also: { at: 0.63, hues: { '#73944c': '#a8743a', '#557a3e': '#7a4f26', '#3d6234': '#553a26', '#2c4a2c': '#4a2e18', '#4a5a2a': '#553a26', '#6b7a38': '#7a4f26', '#1f3322': '#2a1c14' } },
    clear: [[20, 12.7, 7.2, 6.4]],
    stand: [
      /* the Rick Yard's hedge */ ['oak', 7.4, 12.9], ['hawthorn', 15.6, 12.9], ['birch', 20.6, 12.9], ['hawthorn', 25.2, 21.2], ['wall_a', 25.4, 24.2], ['dead', 24.6, 27.4],
      ['fallen', 8, 28.2], ['fence', 17.6, 27.7], ['hawthorn', 15.6, 28.7, true], ['oak_green', 3.4, 17.7], ['dead', 3.6, 28.7],
    ],
    scatter: { each: 60, apart: 60, of: [['oak', 4], ['oak_green', 6], ['birch', 2], ['dead', 2], ['pine', 3], ['hawthorn', 4], ['fallen', 1]] } },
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

/** A drawing for the wood, cut to its opaque box: { w, h, at(x, y) -> '#rrggbb' or null }. */
function standOf(id) {
  const [file, hues, above] = STANDS[id], { width: W, height: H, data: d } = decodePNG(readFileSync(join(ROOT, 'art/world-src', file)));
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] >= 128) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const w = x1 - x0 + 1, h = y1 - y0 + 1;
  return { w, h, at(x, y) {
    const p = ((y0 + y) * W + x0 + x) * 4;
    if (d[p + 3] < 128) return null;
    const c = '#' + [0, 1, 2].map((k) => d[p + k].toString(16).padStart(2, '0')).join('');
    return (hues && y < h * (above || 1) && hues[c]) || c;
  } };
}

/** The wood's own trees, fallen trunks and broken fences drawn over its crowns, the far ones first. */
function standIn(id, out, W, H) {
  const { stand = [], scatter } = WOODS[id], open = rgb(OPEN_HEX), pics = Object.fromEntries(Object.keys(STANDS).map((k) => [k, standOf(k)]));
  const bare = (x, y) => { const p = (y * W + x) * 4; return x < 0 || y < 0 || x >= W || y >= H || (out[p] === open[0] && out[p + 1] === open[1] && out[p + 2] === open[2]); };
  const all = stand.map(([k, x, y, turned]) => ({ k, x: Math.round(x * T), y: Math.round(y * T), turned: !!turned }));
  if (scatter) {
    const sum = scatter.of.reduce((n, [, v]) => n + v, 0);
    for (let j = 0, gy = 0; gy < H + 40; gy += scatter.each, j++) for (let i = 0, gx = 0; gx < W; gx += scatter.each, i++) {
      const roll = (n) => hash2(i, j, 60 + n), x = Math.round(gx + roll(1) * scatter.each), y = Math.round(gy + roll(2) * scatter.each);
      let pick = roll(3) * sum, k = null;
      for (const [name, v] of scatter.of) { k = name; if ((pick -= v) <= 0) break; }
      const p = pics[k], turned = roll(4) > 0.5;
      if (all.some((o) => Math.abs(o.x - x) < (pics[o.k].w + p.w) / 2 - 14 && Math.abs(o.y - y) < scatter.apart)) continue;
      let off = false;
      for (let b = 0; b < p.h && !off; b += 3) for (let a = 0; a < p.w && !off; a += 3) if (p.at(a, b) && y - p.h + b >= 0 && y - p.h + b < H && x - (p.w >> 1) + a >= 0 && x - (p.w >> 1) + a < W && bare(x - (p.w >> 1) + a, y - p.h + b)) off = true;
      if (!off) all.push({ k, x, y, turned });
    }
  }
  for (const { k, x, y, turned } of all.sort((a, b) => a.y - b.y)) {
    const p = pics[k], put = (px, py, c) => { if (px >= 0 && py >= 0 && px < W && py < H) out.set(rgb(c), (py * W + px) * 4); };
    /* the dark it stands in, on the wood only */
    for (let b = -7; b <= 5; b++) for (let a = -(p.w * 0.42) | 0; a <= p.w * 0.42; a++) if ((a / (p.w * 0.42)) ** 2 + (b / 7) ** 2 < 1 && !bare(x + a, y + b)) put(x + a, y + b, '#16241a');
    for (let b = 0; b < p.h; b++) for (let a = 0; a < p.w; a++) { const c = p.at(turned ? p.w - 1 - a : a, b); if (c) put(x - (p.w >> 1) + a, y - p.h + b, c === OPEN_HEX ? '#3d6234' : c); }
  }
}

export function paintWood(id, src = decodePNG(readFileSync(join(ROOT, 'art/world-src/gen-2026-12-26-woods', id + '.png')))) {
  const { grid, hues, also, clear = [] } = WOODS[id], { width: W, height: H, data: d } = src, out = Buffer.alloc(W * H * 4, 255), [mx, my] = meadowOf(src);
  const hex = (p) => '#' + [0, 1, 2].map((k) => d[p + k].toString(16).padStart(2, '0')).join('');
  const cut = (px, py) => { const x = px + (noise(px, py, 15, 53) - 0.5) * 26, y = py + (noise(px, py, 15, 54) - 0.5) * 26; return clear.some(([a, b, w, h]) => x >= a * T && y >= b * T && x < (a + w) * T && y < (b + h) * T); };
  const wood = (x, y) => !cut(x, y) && (grid.rows[Math.max(0, Math.min(H / T - 1, Math.floor(y / T)))] || '')[Math.max(0, Math.min(W / T - 1, Math.floor(x / T)))] === '#';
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
  standIn(id, out, W, H);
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
