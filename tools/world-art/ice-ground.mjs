// ════════════════════════════════════════════════════════════════════════
// tools/world-art/ice-ground.mjs — THE ICEHOUSE'S OWN GROUND (2026-12-26). It was the Ford's shape in flat gray, with one tile of blue across it.
//
//   the wood     firs and spruces under snow, dark below and gray-blue where it lies: sown tree by tree from Havora's own
//   the river    frozen from bank to bank in plates, drifts across it, the holes Krell's men sawed still open and black, and Hask's soldiers under the ice
//   the blocks   what they sawed out of it: stacks along the foot of the wood, and the tall ones with a soldier standing inside
//   the rooms    a floor each (ROOMS): the trampled snow of the way in, sawdust by the ice house and at the stores, packed snow at the camp, Coldwell's swept
//                flagstones, bare frozen earth in the east. Even and quiet where the party fights (CALM)
//
// Every pixel on hr-world-56-v2, nothing scaled. The walk (src/data/grounds/the_icehouse/grid.js) is not touched.
//   node tools/world-art/ice-ground.mjs           writes art/world/icehouse/the_icehouse_ground.png (then build.mjs --set icehouse)
//   node tools/world-art/ice-ground.mjs --check   the committed paint is this file's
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
import { drawing, sow, plant } from './woodwork.mjs';
import GRID from '../../src/data/grounds/the_icehouse/grid.js';

const T = 32, ROWS = GRID.rows, GW = ROWS[0].length, GH = ROWS.length, W = GW * T, H = GH * T;

/* the sled road: in from the west, along the south bank, through the sawing yard and up to the stores, the camp and Coldwell's yard */
const ROADS = [[[-1, 30.4], [5, 30.6], [10.6, 31.4], [18, 31.2], [28.4, 30.4], [36, 30.8], [41, 31], [46, 30], [49.4, 29.4]], [[28.6, 30], [29, 25], [29.4, 21], [29.6, 16], [29.6, 12], [29.4, 9.4], [21, 8.6], [15.4, 8.4]], [[29.6, 11.4], [36, 9.6], [42, 8.6], [48.4, 7.4]]];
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
const CALM = Object.freeze([[10.6, 31.4, 5.4, 3.3, 'way'], [28.4, 30.4, 5.6, 3.3, 'saw'], [29.6, 9, 5.2, 3.2, 'stores'], [48.6, 7.4, 5.4, 3.1, 'camp'], [15.4, 8.2, 5, 2.8, 'flags'], [49.4, 29.4, 5.2, 3.3, 'bare'], [29.6, 21.6, 6, 2.6, 'yard']]);
function calm(px, py) {
  const ragged = (noise(px, py, 104, 11) - 0.5) * 0.9 + (noise(px, py, 38, 12) - 0.5) * 0.36;
  let k = 0, room = null;
  for (const [x, y, a, b, of] of CALM) { const r = Math.hypot((px / T - x) / a, (py / T - y) / b), v = 1.36 - r + ragged * Math.min(1, r); if (v > k) { k = v; room = of; } }
  return { k: Math.max(0, Math.min(1, k * 1.6)), room };
}
/* each room's floor: its middle tone, the one under it, the one over it */
const ROOMS = Object.freeze({ way: ['#4a4d54', '#3a4652', '#5c6c7a'], saw: ['#6e4c30', '#553a26', '#8a6440'], stores: ['#6e4c30', '#553a26', '#a88457'], camp: ['#4a4d54', '#3a4652', '#5c6c7a'], flags: ['#4f4e52', '#3a3a3e', '#6a6865'], bare: ['#553a26', '#3d2a1d', '#6e4c30'], yard: ['#6e4c30', '#553a26', '#8a6440'] });

/* ── snow, sawdust and stone ────────────────────────────────────────── */
/** Lying snow at a px: long low drifts, lit along their upper left, dead grass standing through where it is thin. */
function snow(px, py, blot, grain) {
  const d = noise(px * 0.55 + py * 0.16, py * 1.25, 46, 21) * 0.62 + noise(px * 0.6, py * 1.5, 15, 22) * 0.38, up = noise((px - 3) * 0.55 + (py - 4) * 0.16, (py - 4) * 1.25, 46, 21) * 0.62 + noise((px - 3) * 0.6, (py - 4) * 1.5, 15, 22) * 0.38, lit = d - up;
  let c = d > 0.6 ? '#5c6c7a' : d > 0.36 ? '#4a4d54' : '#3a4652';
  if (lit > 0.055 && d > 0.44) c = d > 0.58 ? '#8a9aa8' : '#6e727a'; else if (lit < -0.06 && d < 0.56) c = '#3a4652';
  if (d < 0.3) { const i = Math.floor(px / 8), j = Math.floor((py + Math.floor(hash2(i, 3, 25) * 8)) / 8), a = px - i * 8 - Math.floor(hash2(i, j, 26) * 5), b = (py + Math.floor(hash2(i, 3, 25) * 8)) - j * 8; c = d < 0.24 && grain > 0.4 ? '#3d2a1d' : c; if (hash2(i, j, 27) < 0.5 && ((a === 0 && b > 1) || (a === 2 && b > 0) || (a === 3 && b > 3))) c = b < 4 ? '#8a6440' : '#553a26'; }
  if (hash2(px >> 1, py >> 1, 28) > 0.996) c = '#8a9aa8';
  return c;
}
function groundAt(px, py, wood, wet) {
  const { k, room } = calm(px, py), grain = noise(px, py, 6, 18), blot = noise(px, py, 15, 17);
  let c = snow(px, py, blot, grain);
  /* the sled road: earth showing where the runners have been, snow thrown up on both sides of it */
  const d = way(px, py), w = d + (noise(px, py, 60, 16) - 0.45) * 36 + (blot - 0.5) * 14;
  if (w < 24) {
    const run = Math.abs(d + (noise(px, py, 90, 34) - 0.5) * 9 - 10);
    c = grain > 0.8 ? '#6e4c30' : grain > 0.16 ? '#553a26' : '#3d2a1d';
    if (blot > 0.66) c = grain > 0.5 ? '#4a4d54' : '#3a4652';
    if (run < 1.6 + grain * 1.2) c = blot > 0.6 ? '#6e727a' : '#2f2723';
  } else if (w < 32 && grain > 0.3) c = w < 28 ? '#3a4652' : '#8a9aa8';
  /* where they fight */
  const pale = k - 0.34 - (blot - 0.5) * 0.7;
  if (pale > -0.16 && room) {
    const [mid, low, high] = ROOMS[room], dust = room === 'saw' || room === 'yard' || room === 'stores';
    if (pale > 0.04) {
      const s = room === 'flags' ? stone(px, py, 34, 26, 41, 4) : stone(px, py * 1.3, 62, 44, 41, 15);
      c = pale < 0.22 && grain > 0.6 ? low : mid;
      if (room === 'flags') { const p = hash2(s.id, 1, 42); c = s.edge < 1.2 ? low : p > 0.8 && grain > 0.3 ? '#6a6865' : p < 0.12 ? low : mid; if (s.edge >= 1.2 && s.lit && s.edge < 2.4 && p > 0.3) c = high; if (p > 0.3 && p < 0.4 && pale < 0.5) c = '#4a4d54'; }
      else if (dust) {   /* sawdust: raked by the wind and the runners, chips in it */
        const lie = noise(px * 0.34 + py * 0.1, py * 2.1, 9, 44); if (lie > 0.76) c = pale < 0.6 || lie > 0.86 ? high : c; else if (lie < 0.2) c = low;
        const h = hash2(px >> 1, py, 46); if (h > 0.994) c = high; else if (h < 0.004) c = low;
      } else if (room === 'bare') { if (s.edge < 1.1 && noise(px, py, 24, 43) > 0.4) c = low; const f = noise(px * 0.7, py * 1.4, 20, 47); if (f > 0.74) c = grain > 0.36 ? '#4a4d54' : '#3a4652'; else if (grain > 0.86) c = high; }
      else {             /* trodden snow: scuffs, and the lines of boot prints that crossed it */
        const lie = noise(px * 0.5, py * 1.5, 22, 51); if (lie > 0.78) c = high; else if (lie < 0.17 && grain > 0.3) c = low;
        for (let q = 0; q < 2; q++) {
          const u = q ? px * 0.94 + py * 0.34 : px * 0.8 - py * 0.6, v = (q ? py * 0.94 - px * 0.34 : py * 0.8 + px * 0.6) + (noise(u, q * 400, 90, 48) - 0.5) * 60, lane = Math.floor(v / 118), n = Math.floor(u / 11), at = v - lane * 118 - 59 - ((n & 1) ? 4 : -4), on = u - n * 11;
          if (hash2(lane, q, 49) > 0.4 && Math.abs(at) < 2 && on < 6 && on !== 3 && on !== 4) c = low; else if (hash2(lane, q, 49) > 0.4 && at >= 2 && at < 3 && on < 6) c = high;
        }
      }
    } else if (grain > (pale > -0.06 ? 0.3 : 0.56)) c = low;
  }
  /* snow lies against the wood and along the bank */
  if (wet < 10 + blot * 14) c = wet < 3 ? '#3a4652' : grain > 0.36 ? '#8a9aa8' : '#5c6c7a';
  if (wood < 4 + blot * 8) c = '#2c2e33'; else if (wood < 12 + blot * 16) c = ({ '#8a6440': '#6e4c30', '#a88457': '#8a6440', '#c49a5c': '#8a6440', '#6e4c30': '#553a26', '#5c6c7a': '#3a4652', '#8a9aa8': '#5c6c7a', '#6e727a': '#4a4d54', '#4a4d54': '#3a4652', '#3a4652': '#2c2e33', '#6a6865': '#4f4e52' })[c] || c;
  return c;
}

/* ── the river ──────────────────────────────────────────────────────── */
/* where they sawed: [x, y, half width, half height] in tiles. Open and black, sawn square, the next blocks already scored */
const CUTS = Object.freeze([[17, 17.4, 2.4, 1.15], [42.6, 17.6, 2.6, 1.2], [6.6, 13.9, 1.6, 0.8], [53, 15, 1.8, 0.9]]);
function iceAt(px, py, bank) {
  const x = px / T, y = py / T, grain = noise(px, py, 5, 61);
  if (bank < 2) return '#17141a';
  for (const [cx, cy, a, b] of CUTS) {
    const u = px - (cx - a) * T, v = py - (cy - b) * T, w = a * 2 * T, h = b * 2 * T, gx = Math.floor(u / 28), gy = Math.floor(v / 22);
    if (u < -56 || v < -44 || u >= w + 56 || v >= h + 44 || bank < 12) continue;
    const inside = u >= 0 && v >= 0 && u < w && v < h, left = hash2(gx + 40, gy + 40, 62 + Math.round(cx)), out = inside && left > 0.16;
    if (out) {   /* water: the sawn wall of the ice standing over its near side */
      const top = v < 7 || (v - gy * 22 < 7 && gy > 0 && hash2(gx + 40, gy + 39, 62 + Math.round(cx)) <= 0.16);
      if (top) return (v - Math.floor(v / 22) * 22) < 2 ? '#86b4b4' : '#4f7a80';
      const lap = noise(px * 0.4, py * 1.8, 7, 63); return lap > 0.8 ? '#2b4a6a' : lap > 0.7 ? '#1a2c44' : '#0b0a0c';
    }
    const near = u >= -56 && v >= -44 && u < w + 56 && v < h + 44, score = ((u % 28) + 28) % 28 < 1 || ((v % 22) + 22) % 22 < 1;
    if (near && score && noise(px, py, 30, 64) > 0.3) return inside ? '#c8e6e0' : '#86b4b4';
    if (inside) return grain > 0.6 ? '#86b4b4' : '#4f7a80';
  }
  /* plates, hairlines running off the cracks, drifts blown across */
  const s = stone(px + noise(px, py, 40, 65) * 16, py * 1.2, 92, 62, 66, 22), drift = noise(px * 0.42 + py * 0.2, py * 1.3, 40, 67) * 0.7 + noise(px, py, 13, 68) * 0.3 + Math.max(0, 22 - bank) * 0.014, deep = noise(px, py, 80, 69) + Math.min(0.2, bank / 500);
  if (drift > 0.66) return drift > 0.71 ? (grain > 0.62 ? '#8a9aa8' : '#5c6c7a') : grain > 0.5 ? '#5c6c7a' : '#3a4652';
  if (s.edge < 1.1) return noise(px, py, 26, 70) > 0.42 ? '#86b4b4' : '#1a2c44';
  if (s.edge < 2.3) return noise(px, py, 26, 70) > 0.42 ? '#1a2c44' : '#2b4a6a';
  const h = stone(px, py * 1.4, 38, 30, 71, 12); if (h.edge < 0.8 && noise(px, py, 44, 72) > 0.6) return '#4f7a80';
  const gleam = noise(px * 0.9 + py * 0.9, (py - px) * 0.12, 11, 73); if (gleam > 0.8) return '#4f7a80';
  return deep > 0.62 ? '#1a2c44' : deep > 0.4 || gleam < 0.3 ? '#2b4a6a' : '#2e4a52';
}

/* ── what they sawed out of it ──────────────────────────────────────── */
/** One sawn block, its front's lower left at x, y: w wide, h tall, d deep behind it. `body` is a drawing standing inside it. */
function block({ data, w: cw, h: ch }, x, y, w, h, d, seed, body, solid) {
  const put = (px, py, c) => { if (px >= 0 && py >= 0 && px < cw && py < ch && (!solid || solid(px, py))) data.set([...rgb(c), 255], (py * cw + px) * 4); };
  for (let b = 0; b < h + d; b++) for (let a = 0; a < w; a++) {
    const px = x + a, py = y - b, rim = a === 0 || a === w - 1 || b === 0 || b === h + d - 1, tex = noise(px, py, 9, seed), slant = noise(px + py, (py - px) * 0.2, 8, seed + 1);
    let c;
    if (rim) c = '#1a2c44';
    else if (b >= h) c = b === h ? '#c8e6e0' : tex > 0.68 ? '#c4ccd2' : b > h + d - 3 ? '#8a9aa8' : '#a8c4c8';
    else if (a === 1) c = '#c8e6e0';
    else if (a > w - 5) c = '#2e4a52';
    else c = slant > 0.74 ? '#86b4b4' : b < 4 ? '#2e4a52' : tex > 0.3 ? '#4f7a80' : '#2e4a52';
    if (c === '#a8c4c8') c = '#86b4b4';
    if (body && !rim && b < h - 2 && b > 2 && a > 2 && a < w - 5) { const q = body.at(a - ((w - body.w) >> 1), body.h - 1 - (b - 4)); if (q) c = q; }
    put(px, py, c);
  }
  if (solid) for (let a = 2; a < w + 3; a++) put(x + a, y + 1, '#0b0a0c');
}
const SOLDIER = (c) => ({ '#c4ccd2': '#4f7a80', '#c8e6e0': '#86b4b4', '#86b4b4': '#4f7a80', '#a8e4ff': '#4f7a80', '#4fa8e8': '#2b4a6a' })[c] || (parseInt(c.slice(1, 3), 16) > 0x70 ? '#2e4a52' : '#1a2c44');
const UNDER = (c) => (parseInt(c.slice(1, 3), 16) + parseInt(c.slice(3, 5), 16) > 0x130 ? '#4f7a80' : parseInt(c.slice(1, 3), 16) + parseInt(c.slice(3, 5), 16) > 0xa0 ? '#2e4a52' : '#1a2c44');
/* stacks: [x, y of the front's lower left in tiles, columns, tiers]; a soldier stands in each of TALL */
const STACKS = Object.freeze([[19.2, 4.6, 4, 2], [31.2, 5.2, 4, 3], [39.4, 27.2, 4, 2], [12.6, 27.6, 4, 2], [36.2, 34.6, 4, 2], [21, 12.4, 3, 2], [40.8, 11.6, 3, 2], [55.4, 24, 3, 2], [1.4, 25.4, 2, 2], [58, 6.2, 2, 2]]);
const TALL = Object.freeze([[12.2, 5.4], [36.4, 5.2], [16.6, 27.8], [38, 27.4], [19.6, 24.8], [44, 24.4], [21.6, 37.4], [54.2, 34.6], [58, 10], [3, 6.4]]);
/* the ones still in the river: [x, y] in tiles, which drawing */
const DROWNED = Object.freeze([[10.4, 14.6, 0], [13.8, 16.4, 1], [18.6, 20.6, 2], [48.4, 16.6, 0], [44.4, 19.8, 1], [56.6, 13.6, 2], [3.6, 12.8, 1], [39.4, 20.4, 0], [50.8, 14.6, 1]]);

/* any green at all is a bough: snow on what is lit, the dark kept under it */
const BOUGH = (c) => { const [r, g, b] = rgb(c); if (SNOWED[c]) return SNOWED[c]; if (g <= r && g <= b) return c; if (r > g) return c; return g > 0x90 ? '#c4ccd2' : g > 0x70 ? '#8a9aa8' : g > 0x54 ? '#5c6c7a' : g > 0x40 ? '#2e4a52' : '#1f3322'; };
/* a boulder: the moss on it is snow */
const CAPPED = (c) => { const [r, g, b] = rgb(c); return SNOWED[c] ? (g > 0x50 ? '#c4ccd2' : '#8a9aa8') : r > 0x9a ? '#c4ccd2' : r > 0x7e ? '#8a9aa8' : r > 0x5e ? '#5c6c7a' : r > 0x44 ? '#4a4d54' : c; };
const TS = 'world/townside/', HF = 'world-src/gen-2026-12-26-noon/sheet/hf/';
/* snow on the boughs: what the light caught is snow now, what it did not is as dark as it was */
const SNOWED = { '#73944c': '#c4ccd2', '#557a3e': '#8a9aa8', '#3d6234': '#5c6c7a', '#2c4a2c': '#2e4a52', '#1f3322': '#1f3322', '#6b7a38': '#8a9aa8', '#4a5a2a': '#5c6c7a', '#cfa25c': '#8a9aa8', '#a8743a': '#5c6c7a', '#f2a03a': '#8a9aa8', '#e8c547': '#8a9aa8', '#a88457': '#8a9aa8', '#8a6440': '#6e4c30' };

/** The whole paint: { width, height, data }. */
export function paintIce() {
  const { mask: wood } = rockMask(ROWS, (c) => c === '#', { soft: 12, stray: 0.42, seed: 161 }), { mask: river } = rockMask(ROWS, (c) => c === '~', { soft: 13, stray: 0.4, scale: 40, seed: 162 });
  const cell = (px, py) => (ROWS[Math.max(0, Math.min(GH - 1, Math.floor(py / T)))] || '')[Math.max(0, Math.min(GW - 1, Math.floor(px / T)))];
  for (let i = 0; i < river.length; i++) if (river[i]) wood[i] = 0;
  const toWood = farFrom(wood, W, H, 1), toRiver = farFrom(river, W, H, 1), inRiver = farFrom(river, W, H, 0);
  const data = Buffer.alloc(W * H * 4, 255), sheet = { data, w: W, h: H };
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const i = py * W + px, blot = noise(px, py, 15, 17), grain = noise(px, py, 6, 18);
    let c;
    if (river[i]) c = iceAt(px, py, inRiver[i]);
    else if (!wood[i]) c = groundAt(px, py, toWood[i], toRiver[i]);
    else if (toRiver[i] < 34 + blot * 26) c = toRiver[i] < 3 ? VOID : snow(px, py, blot, grain);
    else { c = snow(px, py, blot, grain); c = ({ '#8a9aa8': '#5c6c7a', '#5c6c7a': '#4a4d54', '#6e727a': '#4a4d54', '#4a4d54': '#3a4652', '#3a4652': '#2c2e33', '#8a6440': '#553a26' })[c] || c; }
    data.set(rgb(c), i * 4);
  }
  /* the snow stands a foot deep in the wood: a lit lip along its edge, blue under it where it faces away from the light */
  const inWood = farFrom(wood, W, H, 0);
  for (let py = 1; py < H; py++) for (let px = 1; px < W; px++) {
    const i = py * W + px; if (!wood[i] || inWood[i] > 9 || toRiver[i] < 8) continue;
    const away = !wood[(py + 9 < H ? py + 9 : py) * W + px] || !wood[py * W + Math.min(W - 1, px + 9)], t = inWood[i] + (noise(px, py, 11, 91) - 0.5) * 3;
    if (away) { if (t < 5.4) data.set(rgb(t < 1.6 ? '#1a2c44' : t < 4 ? '#3a4652' : '#5c6c7a'), i * 4); else if (t < 8) data.set(rgb(noise(px, py, 7, 92) > 0.4 ? '#c4ccd2' : '#8a9aa8'), i * 4); }
    else if (t < 3) data.set(rgb(noise(px, py, 7, 92) > 0.44 ? '#8a9aa8' : '#5c6c7a'), i * 4);
  }
  const solid = (x, y) => cell(x, y) === '#' && wood[y * W + x] === 1, onIce = (x, y) => river[y * W + x] === 1 && inRiver[y * W + x] > 6;
  /* under the ice */
  const under = [drawing(HF + 'c01.png', UNDER), drawing(HF + 'c02.png', UNDER), drawing('world/icefolk/frozen_pikeman.png', UNDER, [0, 0, 96, 72])];
  for (const [x, y, n] of DROWNED) { const p = under[n]; for (let b = 0; b < p.h; b++) for (let a = 0; a < p.w; a++) { const c = p.at(a, b), X = Math.round(x * T) + a, Y = Math.round(y * T) + b; if (c && X < W && Y < H && onIce(X, Y) && noise(X, Y, 9, 81) > 0.3) data.set(rgb(c), (Y * W + X) * 4); } }
  const clear = (x, y) => !TALL.some(([a, b]) => Math.abs(x / T - a - 0.7) < 1.1 && y / T > b - 2.2 && y / T < b + 0.4) && !STACKS.some(([a, b, n]) => x / T > a - 0.3 && x / T < a + n * 0.88 + 0.3 && y / T > b - 1.6 && y / T < b + 0.4);
  const trees = [[drawing(TS + 'town_fir.png', SNOWED), 3, 104], [drawing(TS + 'town_spruce.png', SNOWED), 6, 66], [drawing(TS + 'town_dead_oak.png', SNOWED), 0.7, 96], [drawing(TS + 'town_spruce_young.png', BOUGH), 6, 56], [drawing('world/common/pine.png', BOUGH), 5, 40], [drawing(TS + 'town_boulder.png', CAPPED), 1.4, 60], [drawing(TS + 'town_shrub_low.png', BOUGH), 1.6, 34]];
  sow(sheet, (x, y) => solid(x, y) && clear(x, y) && toRiver[y * W + x] > 30, trees, { step: 34, seed: 191, wild: 12 });
  const men = [0, 5, 4, 3, 1].map((q) => drawing('world/icefolk/frozen_pikeman.png', SOLDIER, [0, q * 72, 96, 72])), set = [];
  for (const [x, y, n, tiers] of STACKS) for (let t = 0; t < tiers; t++) for (let i = 0; i < n - t; i++) set.push([Math.round(x * T + i * 28 + t * 14 + (hash2(i, t, x * 9) - 0.5) * 4), Math.round(y * T - t * 20), 28, 20, 12, 300 + i * 7 + t, null]);
  TALL.forEach(([x, y], i) => set.push([Math.round(x * T), Math.round(y * T), 58, 56, 12, 400 + Math.round(x), men[i % men.length]]));
  for (const b of set) block(sheet, b[0], b[1], b[2], b[3], b[4], b[5], b[6], (px, py) => cell(px, py) === '#');
  /* a boulder on each lone block of the walk */
  for (const [x, y] of [[18.5, 33.1], [40.5, 33]]) plant(sheet, drawing(TS + 'town_boulder.png', CAPPED), Math.round(x * T), Math.round(y * T), { solid: (a, b) => cell(a, b) === '#' || b < y * T - 26, shade: '#0b0a0c' });
  return { width: W, height: H, data };
}

/* what lay in the Ford's mud lies here in snow: `from` how far down the drawing the mud starts */
const MUD = { '#2f2723': '#5c6c7a', '#231d1f': '#3a4652', '#3d2a1d': '#8a9aa8', '#553a26': '#8a9aa8', '#2a1c14': '#3a4652', '#6e4c30': '#c4ccd2', '#8a6440': '#c4ccd2', '#2c4a2c': '#c4ccd2', '#1f3322': '#8a9aa8', '#17141a': '#1a2c44' };
const inSnow = (file, from) => () => { const p = drawing(file); return { w: p.w, h: p.h, at: (a, b) => { const c = p.at(a, b); return (b >= p.h * from && MUD[c]) || c; } }; };
/* the pieces that stand on the open ground, cut from the same blocks and drawings: [id, class, what it is a twin of, its size, how it is drawn, what it is] */
const PIECES = Object.freeze([
  ['ih_soldier_in_ice', 'fixture', 'icefolk/frozen_pikeman', [58, 68], (sheet) => block(sheet, 0, 67, 58, 56, 12, 431, drawing('world/icefolk/frozen_pikeman.png', SOLDIER, [0, 0, 96, 72])), 'one of Hask\'s soldiers, standing in the block he was sawn out in'],
  ['ih_soldier_in_ice_b', 'fixture', 'icefolk/frozen_pikeman', [58, 68], (sheet) => block(sheet, 0, 67, 58, 56, 12, 437, drawing('world/icefolk/frozen_pikeman.png', SOLDIER, [0, 5 * 72, 96, 72])), 'another, turned away'],
  ['ih_block_stack', 'heap', 'icehouse/ih_ice_blocks', [86, 52], (sheet) => { for (const [x, y, k] of [[1, 51, 1], [29, 51, 2], [57, 51, 3], [15, 31, 4], [43, 31, 5]]) block(sheet, x, y, 28, 20, 12, 440 + k); }, 'sawn blocks stacked for the sleds'],
  ['ih_dead_in_snow', 'decal', 'ford/hf_mud_dead', null, inSnow('world/ford/hf_mud_dead.png', 0), 'one of the company, where the snow has him'],
  ['ih_dead_in_snow_sword', 'decal', 'ford/hf_mud_dead_sword', null, inSnow('world/ford/hf_mud_dead_sword.png', 0), 'another, his sword by him'],
  ['ih_spears_in_snow', 'heap', 'ford/hf_spears', null, inSnow('world/ford/hf_spears.png', 0.66), 'spears left standing in a drift'],
  ['ih_snow_boulder', 'fixture', 'townside/town_boulder', null, () => drawing(TS + 'town_boulder.png', CAPPED), 'a boulder with the snow lying on it'],
]);
function pieces() {
  return PIECES.map(([id, cls, of, size, draw, what]) => {
    let img;
    if (size) { img = { w: size[0], h: size[1], data: Buffer.alloc(size[0] * size[1] * 4) }; draw(img); } else { const p = draw(); img = { w: p.w, h: p.h, data: Buffer.alloc(p.w * p.h * 4) }; for (let b = 0; b < p.h; b++) for (let a = 0; a < p.w; a++) { const c = p.at(a, b); if (c) img.data.set([...rgb(c), 255], (b * p.w + a) * 4); } }
    return { id, png: encodePNG({ width: img.w, height: img.h, data: img.data }), car: { id, class: cls, style: 's1', drawn: 'tools/world-art/ice-ground.mjs', of, material: 'native', source: id + '.png', frame: [img.w, img.h], anchor_px: [img.w >> 1, img.h - 1], footprint: [1, 1], anims: [{ name: 'idle', fps: 0, loop: false, dirs: { s: 1 } }], notes: 'The Icehouse: ' + what + '. ' + of.split('/')[1] + '\'s own drawing in the ice\'s colors, by tools/world-art/ice-ground.mjs.' } };
  }).concat({ id: 'ih_brazier', png: readFileSync(join(ROOT, ART_DIR, 'hold', 'kh_brazier.png')), car: { id: 'ih_brazier', class: 'fixture', style: 's1', drawn: 'tools/world-art/ice-ground.mjs', of: 'hold/kh_brazier', material: 'native', source: 'ih_brazier.png',
    frame: [24, 39], anchor_px: [12, 38], footprint: [1, 1], anims: [{ name: 'idle', fps: 8, loop: true, dirs: { s: 5 } }], notes: "The Icehouse: Krell's brazier, burning by the cutters' road. kh_brazier's own drawing, so the ground loads one set and not the whole Hold." } });
}

if (isMain(import.meta.url)) {
  const file = join(ROOT, ART_DIR, 'icehouse', 'the_icehouse_ground.png'), img = paintIce();
  if (process.argv.includes('--check')) {
    const same = Buffer.compare(Buffer.from(decodePNG(readFileSync(file)).data), img.data) === 0;
    console.log(same ? '✓ ice-ground: the committed paint is this file\'s' : '✗ ice-ground: the_icehouse_ground.png is not what this file paints: run it, then build.mjs --set icehouse');
    process.exit(same ? 0 : 1);
  }
  writeFileSync(file, encodePNG(img));
  for (const { id, png, car } of pieces()) { writeFileSync(join(ROOT, ART_DIR, 'icehouse', id + '.png'), png); writeFileSync(join(ROOT, ART_DIR, 'icehouse', id + '.json'), JSON.stringify(car, null, 2) + '\n'); }
  console.log('ice-ground: ' + W + 'x' + H + ' painted');
}
