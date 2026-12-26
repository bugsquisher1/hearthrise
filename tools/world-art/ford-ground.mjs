// ════════════════════════════════════════════════════════════════════════
// tools/world-art/ford-ground.mjs — HASK'S FORD'S OWN GROUND (2026-12-26). It was flat green between flat green, with a band of blue across it.
//
//   the wood     firs and spruces, maples gone red among them, dead oaks where the fighting was: sown tree by tree from Havora's own
//   the river    cold and deep, in from the west and out to the east, breaking white over the bar of gravel Hask took his toll on
//   the barrows  the old mounds the company was camped between, kerbed in stone, one or two of them open
//   the rooms    a floor each (ROOMS): the Pike Files' trampled heath, the toll road's beaten earth, the Stores' straw, the palisade camp's ash, the turf of the
//                High Barrows and the burned turf of the Low ones. Pale and quiet where the party fights (CALM)
//
// Every pixel on hr-world-56-v2, nothing scaled. The walk (src/data/grounds/hasks_ford/grid.js) is not touched.
//   node tools/world-art/ford-ground.mjs           writes art/world/ford/hasks_ford_ground.png (then build.mjs --set ford)
//   node tools/world-art/ford-ground.mjs --check   the committed paint is this file's
// mutant-anchors: none — an import tool; tests/world-assets.mjs judges what it writes
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isMain } from '../../tests/_is-main.mjs';
import { decodePNG, encodePNG } from './png.mjs';
import { ROOT, ART_DIR } from './build.mjs';
import { hash2, noise } from './ground-finish.mjs';
import { rgb, stone, VOID } from './stonework.mjs';
import { rockMask, farFrom } from './cavework.mjs';
import { drawing, turf, water, sow, plant, mound } from './woodwork.mjs';
import GRID from '../../src/data/grounds/hasks_ford/grid.js';

const T = 32, ROWS = GRID.rows, GW = ROWS[0].length, GH = ROWS.length, W = GW * T, H = GH * T;

/* the road: in from the west, along the south bank, over the ford and up to both camps */
const ROADS = [[[-1, 30], [5, 30.2], [11, 31.6], [18, 31.4], [26, 30.4], [34, 30.6], [40, 31.4], [46, 30], [49.4, 29.4]], [[27.6, 30], [28, 25], [29, 21], [29.4, 16], [29.6, 11.4], [27.4, 8.6], [20, 8.2], [13, 7.6]], [[29.6, 11.4], [34, 10], [40, 8.8], [44, 7.4], [47.4, 7.4]]];
const SEGS = ROADS.flatMap((w) => w.slice(1).map((b, i) => [w[i], b]));
function way(px, py) {
  let d = 999;
  for (const [[ax, ay], [bx, by]] of SEGS) {
    const dx = (bx - ax) * T, dy = (by - ay) * T, t = Math.max(0, Math.min(1, ((px - ax * T) * dx + (py - ay * T) * dy) / (dx * dx + dy * dy)));
    d = Math.min(d, Math.hypot(px - ax * T - dx * t, py - ay * T - dy * t));
  }
  return d;
}
/* where a party fights: [the middle x, y, half width, half height] in tiles, and its floor */
const CALM = Object.freeze([[10.4, 31.4, 5.4, 3.2, 'files'], [27.4, 30.4, 5.2, 3.2, 'toll'], [27.4, 8.4, 5, 3, 'stores'], [47.4, 7.4, 5.4, 3, 'camp'], [13.4, 7.6, 5, 2.8, 'high'], [49.4, 29.4, 5, 3.2, 'low']]);
function calm(px, py) {
  const ragged = (noise(px, py, 104, 11) - 0.5) * 0.9 + (noise(px, py, 38, 12) - 0.5) * 0.36;
  let k = 0, room = null;
  for (const [x, y, a, b, of] of CALM) { const r = Math.hypot((px / T - x) / a, (py / T - y) / b), v = 1.36 - r + ragged * Math.min(1, r); if (v > k) { k = v; room = of; } }
  return { k: Math.max(0, Math.min(1, k * 1.6)), room };
}
/* each room's floor worn pale: its middle tone, the one under it, the one over it */
const ROOMS = Object.freeze({ files: ['#6e4c30', '#553a26', '#8a6440'], toll: ['#6e4c30', '#553a26', '#8a6440'], stores: ['#6e4c30', '#553a26', '#a88457'], camp: ['#4f4e52', '#3a3a3e', '#6a6865'], high: ['#4a5a2a', '#2c4a2c', '#6b7a38'], low: ['#4f4e52', '#3a3a3e', '#6a6865'] });
const HEATH = ['#1f3322', '#2c4a2c', '#4a5a2a', '#6b7a38', '#a88457'], DRY = ['#2f2723', '#3d2a1d', '#553a26', '#6b7a38', '#a88457'], MOUND = ['#16241a', '#1f3322', '#2c4a2c', '#3d6234', '#557a3e', '#73944c'];

/* ── the open ground ────────────────────────────────────────────────── */
function groundAt(px, py, wood, wet, bar) {
  const { k, room } = calm(px, py), grain = noise(px, py, 6, 18), blot = noise(px, py, 15, 17), broad = noise(px, py, 90, 19);
  if (bar) return barAt(px, py, wet, blot, grain);
  const dry = broad * 0.7 + blot * 0.3;
  let c = turf(px, py, dry > 0.56 ? DRY : HEATH, 21, 0.62);
  if (hash2(px >> 1, py, 29) > 0.994) c = '#16241a';   // the heath's own deepest shade, so the wood's foot reads as land and never as the river
  /* burned: the Low Barrows and the edge of the palisade camp */
  if (px > 38 * T + noise(px, py, 90, 23) * 5 * T) { const burn = noise(px, py, 66, 24) + (blot - 0.5) * 0.24 - k * 0.2; if (burn > 0.58) c = grain > 0.7 ? '#3a3a3e' : grain > 0.3 ? '#231d1f' : '#17141a'; else if (burn > 0.53) c = grain > 0.5 ? '#2f2723' : '#3d2a1d'; }
  /* the road, churned: puddles in it, the ruts of the company's carts */
  const d = way(px, py), w = d + (noise(px, py, 60, 16) - 0.45) * 40 + (blot - 0.5) * 16;
  if (w < 25) {
    const rut = Math.abs(d + (noise(px, py, 30, 34) - 0.5) * 12 - 11);
    c = grain > 0.84 ? '#6e4c30' : grain > 0.14 ? '#553a26' : '#3d2a1d';
    if (rut < 1.8 + grain * 1.6 && blot > 0.4) c = grain > 0.5 ? '#2f2723' : '#2a1c14';
    else if (hash2(px >> 2, py >> 1, 28) > 0.985) c = '#3d2a1d';
    if (w > 19 && grain > 0.5) c = '#3d2a1d';
  } else if (w < 31 && grain > 0.45) c = '#3d2a1d';
  /* where they fight */
  const pale = k - 0.36 - (blot - 0.5) * 0.7;
  if (pale > -0.16 && room) {
    const [mid, low, high] = ROOMS[room], s = stone(px, py * 1.3, 58, 40, 41, 14), seam = s.edge < 1.1 && noise(px, py, 24, 43) > 0.44;
    if (pale > 0.04) {
      c = seam && room !== 'high' ? low : pale < 0.22 && grain > 0.6 ? low : mid;
      if (room === 'high' || room === 'files' || room === 'low') { const t = turf(px, py, [low, low, mid, mid, high], 25, room === 'high' ? 0.24 : 0.07); if (t !== mid && pale < 0.7) c = t; }
      if (room === 'stores' && noise(px * 0.5, py * 1.8, 5, 45) > 0.83 && pale < 0.6) c = high;
      if (hash2(px >> 1, py >> 1, 46) > 0.996) c = low;
    } else if (grain > (pale > -0.06 ? 0.3 : 0.56)) c = low;
  }
  /* the wood's own litter and shade along its foot, the river's mud along its bank */
  if (wet < 26 + blot * 16) c = wet < 5 ? '#2a1c14' : grain > 0.72 ? '#6e4c30' : grain > 0.3 ? '#553a26' : '#3d2a1d';
  if (wood < 5 + blot * 10) c = grain > 0.5 ? '#1f3322' : '#16241a'; else if (wood < 14 + blot * 16) c = ({ '#6b7a38': '#4a5a2a', '#4a5a2a': '#2c4a2c', '#2c4a2c': '#1f3322', '#8a6440': '#6e4c30', '#6e4c30': '#553a26', '#553a26': '#3d2a1d', '#a88457': '#8a6440', '#6a6865': '#4f4e52', '#4f4e52': '#3a3a3e', '#1f3322': '#16241a' })[c] || c;
  return c;
}
/** The bar of gravel under the crossing: round stones, the river running through it in threads. */
function barAt(px, py, wet, blot, grain, dry) {
  const v = py - px * 0.1, thread = Math.abs(noise(px * 0.34, v * 1.1, 34, 52) - 0.5) + (blot - 0.5) * 0.06, s = stone(px, py, 9, 7, 51, 3), p = hash2(s.id, 1, 53);
  if (!dry && wet < 6 + blot * 8) return grain > 0.6 ? '#86b4b4' : '#4f7a80';
  if (!dry && thread < 0.026) return grain > 0.66 ? '#c4ccd2' : '#4f7a80';
  if (!dry && thread < 0.045) return '#3a4652';
  if (s.edge < 1) return thread < 0.12 ? '#2c2e33' : '#3d2a1d';
  const c = p > 0.86 ? '#8a867d' : p > 0.6 ? '#6a6865' : p > 0.34 ? '#6e4c30' : p > 0.16 ? '#4f4e52' : '#553a26';
  return s.lit && s.edge < 2.2 && p > 0.4 ? '#8a867d' : thread < 0.1 && p < 0.7 ? '#4f4e52' : c;
}

/* ── what stands round it ───────────────────────────────────────────── */
/* the barrows: the middle x, y and half sizes in tiles, and where along its foot the door is */
const BARROWS = Object.freeze([{ x: 10.4, y: 2.7, a: 4.6, b: 2.3, door: { at: 0.1 } }, { x: 18.9, y: 3.2, a: 3.3, b: 1.8 }, { x: 43.6, y: 24.4, a: 4.8, b: 2.3, door: { at: -0.2 } }, { x: 35.2, y: 26.6, a: 2.6, b: 1.5 }, { x: 56.8, y: 34.4, a: 3.6, b: 2.2 }, { x: 17, y: 27, a: 3.6, b: 1.9 }, { x: 55.8, y: 3, a: 3.4, b: 1.9 }]);
const TS = 'world/townside/', PO = 'world-src/gen-2026-12-26-polish/wick/', HF = 'world-src/gen-2026-12-26-noon/sheet/hf/';
/* the river under a gray sky */
const COLD = { '#2b4a6a': '#2e4a52', '#1a2c44': '#1a2c44', '#2e4a52': '#3a4652', '#4f7a80': '#5c6c7a', '#86b4b4': '#8a9aa8' };
/* rust, not fire: the maples a tone down */
const RUST = { '#f2a03a': '#a8743a', '#cfa25c': '#a8743a', '#e8c547': '#c49a5c', '#ffd36a': '#c49a5c', '#8e1f1f': '#5e1a1f', '#c23a2a': '#7a4f26' };

/* a gray day: the oaks brown, the firs dark, so nothing round a fight is brighter than the fight */
const DULL = { '#f2a03a': '#a8743a', '#cfa25c': '#8a6440', '#a8743a': '#7a4f26', '#e8c547': '#a8743a', '#c49a5c': '#8a6440', '#7a4f26': '#553a26', '#ffd36a': '#a8743a', '#e6dcbc': '#aaa49a', '#c8e6e0': '#8a867d', '#c4ccd2': '#8a867d' }, DIM = { '#73944c': '#557a3e', '#557a3e': '#3d6234', '#3d6234': '#2c4a2c', '#6b7a38': '#4a5a2a' };

/** The whole paint: { width, height, data }. */
export function paintFord() {
  const { mask: wood } = rockMask(ROWS, (c) => c === '#', { soft: 12, stray: 0.42, seed: 61 }), { mask: river } = rockMask(ROWS, (c) => c === '~', { soft: 13, stray: 0.4, scale: 40, seed: 62 }), { mask: bars } = rockMask(ROWS, (c) => c === ':', { soft: 9, stray: 0.5, scale: 26, seed: 63 });
  /* the wood stands back from the water: a bank of mud and reeds between them */
  const cell = (px, py) => (ROWS[Math.max(0, Math.min(GH - 1, Math.floor(py / T)))] || '')[Math.max(0, Math.min(GW - 1, Math.floor(px / T)))];
  for (let i = 0; i < river.length; i++) if (river[i]) wood[i] = 0;
  const toWood = farFrom(wood, W, H, 1), inWood = farFrom(wood, W, H, 0), toRiver = farFrom(river, W, H, 1), inRiver = farFrom(river, W, H, 0);
  const data = Buffer.alloc(W * H * 4, 255), sheet = { data, w: W, h: H };
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const i = py * W + px, blot = noise(px, py, 15, 17), grain = noise(px, py, 6, 18);
    let c;
    if (river[i]) c = water(px, py, inRiver[i] < 7 && px > 20 * T && px < 40 * T && (bars[i + 6] || bars[i - 6] || bars[i + 6 * W] || bars[i - 6 * W]) ? 7 : inRiver[i], px < 24 * T ? 0.32 : -0.24, 71, px > 18 * T && px < 40 * T ? 0.9 : 0.3, COLD);
    else if (!wood[i]) c = groundAt(px, py, toWood[i], toRiver[i], bars[i]);
    else if (toRiver[i] < 30 + blot * 24) c = toRiver[i] < 4 ? VOID : toRiver[i] < 9 ? '#2a1c14' : turf(px, py, DRY, 27, 0.8);
    else c = grain > 0.72 ? '#1f3322' : grain > 0.3 ? '#16241a' : '#17141a';
    data.set(rgb(c), i * 4);
  }
  /* nobody wades: where a thread runs under a foothold of the crossing, the bar's stones stand up through it */
  const THREAD = new Set(['#4f7a80', '#86b4b4', '#3a4652', '#c4ccd2', '#5c6c7a', '#8a9aa8'].map((c) => rgb(c).slice(0, 3).join()));
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    if (ROWS[y][x] !== ':') continue;
    const fx = x * T + 16, fy = y * T + 28; let wet = 0;
    for (let py = fy - 3; py < fy + 4; py++) for (let px = fx - 6; px < fx + 7; px++) if (THREAD.has([...data.subarray((py * W + px) * 4, (py * W + px) * 4 + 3)].join())) wet++;
    if (wet < 38) continue;
    for (let py = fy - 12; py < Math.min(H, fy + 13); py++) for (let px = fx - 16; px < fx + 17; px++) {
      if (Math.hypot((px - fx) / 13, (py - fy) / 8.5) + (noise(px, py, 9, 54) - 0.5) * 0.5 > 1 || river[py * W + px]) continue;
      data.set(rgb(barAt(px, py, 99, 0.5, 0.5, true)), (py * W + px) * 4);
    }
  }
  const solid = (x, y) => cell(x, y) === '#' && wood[y * W + x] === 1;
  const onMound = (x, y) => BARROWS.some((m) => ((x / T - m.x) / (m.a + 0.5)) ** 2 + ((y / T - m.y) / (m.b + 0.4)) ** 2 < 1);
  for (const m of BARROWS) mound(sheet, solid, { ...m, x: m.x * T, y: m.y * T, a: m.a * T, b: m.b * T, tones: MOUND, seed: 80 + Math.round(m.x) });
  const trees = [[drawing(TS + 'town_fir.png'), 3, 104], [drawing(TS + 'town_spruce.png'), 5, 66], [drawing(TS + 'town_maple.png', RUST), 2.4, 118], [drawing(TS + 'town_dead_oak.png'), 0.8, 96], [drawing(TS + 'town_spruce_young.png', DIM), 6, 56], [drawing(PO + 'oak.png', DULL), 3, 70], [drawing(PO + 'birch.png', DULL), 0.5, 60], [drawing('world/common/pine.png', DIM), 5, 40], [drawing(TS + 'town_shrub_low.png', DIM), 1, 40]];
  sow(sheet, (x, y) => solid(x, y) && !onMound(x, y) && toRiver[y * W + x] > 26, trees, { step: 34, seed: 91, wild: 12 });
  /* reeds along the bank */
  const reeds = [drawing(TS + 'town_cattails.png'), drawing(TS + 'town_reeds.png'), drawing(HF + 'c05.png'), drawing(HF + 'c12.png')];
  for (let gx = 10; gx < W; gx += 44) for (let py = 60, j = 0; py < H; py++) {
    const i = py * W + gx, up = river[i] !== river[i - W];
    if (!up) continue;
    const r = hash2(gx, j++, 95), x = gx + Math.round((hash2(gx, j, 96) - 0.5) * 24), y = py + (river[i] ? 2 : 20);
    if (r > 0.42) plant(sheet, reeds[r > 0.93 ? 3 : r > 0.8 ? 2 : r > 0.6 ? 0 : 1], x, y, { solid: (a, b) => cell(a, b) !== '.' && cell(a, b) !== ':' });
  }
  return { width: W, height: H, data, inWood };
}

if (isMain(import.meta.url)) {
  const file = join(ROOT, ART_DIR, 'ford', 'hasks_ford_ground.png'), img = paintFord();
  if (process.argv.includes('--check')) {
    const same = Buffer.compare(Buffer.from(decodePNG(readFileSync(file)).data), img.data) === 0;
    console.log(same ? '✓ ford-ground: the committed paint is this file\'s' : '✗ ford-ground: hasks_ford_ground.png is not what this file paints: run it, then build.mjs --set ford');
    process.exit(same ? 0 : 1);
  }
  writeFileSync(file, encodePNG(img));
  const p = drawing('world/common/alder.png', DIM), data = Buffer.alloc(p.w * p.h * 4);
  for (let b = 0; b < p.h; b++) for (let x = 0; x < p.w; x++) { const c = p.at(x, b); if (c) data.set([...rgb(c), 255], (b * p.w + x) * 4); }
  writeFileSync(join(ROOT, ART_DIR, 'ford', 'hf_dim_alder.png'), encodePNG({ width: p.w, height: p.h, data }));
  writeFileSync(join(ROOT, ART_DIR, 'ford', 'hf_dim_alder.json'), JSON.stringify({ id: 'hf_dim_alder', class: 'sapling', style: 's1', drawn: 'tools/world-art/ford-ground.mjs', of: 'common/alder', material: 'native', source: 'hf_dim_alder.png', frame: [p.w, p.h], anchor_px: [p.w >> 1, p.h - 1],
    footprint: [1, 1], anims: [{ name: 'idle', fps: 0, loop: false, dirs: { s: 1 } }], notes: "Hask's Ford: the common alder a tone down, so no tree by a fight is brighter than the fight. alder's own drawing, by tools/world-art/ford-ground.mjs." }, null, 2) + '\n');
  console.log('ford-ground: ' + W + 'x' + H + ' painted');
}
