// ════════════════════════════════════════════════════════════════════════
// tools/world-art/smelter-ground.mjs — THE GREENFIRE SMELTER'S OWN GROUND (2026-12-26). It was orange earth and gray gravel between flat gray rock.
//
//   the heaps    black clinker tipped for a hundred years, broken and glassy, taller toward the middle, green fire still alive in the cracks of it
//   the slag     a black crust that has broken into plates, the green showing between them, open and bright where it leaves the furnaces
//   the yards    a floor each (YARDS): coal dust, the Ore Sheds' stained earth, Furnace Row's sooted cobbles, the casting beds with copper cooling in them, the
//                Slag Tip's ash, the ring of scorched stone round the Pit. Pale and quiet where the party fights (CALM)
//   the ways     the carts' road round all of it, its ruts black with coal
//
// Every pixel on hr-world-56-v2, nothing scaled. The walk (src/data/grounds/greenfire_smelter/grid.js) is not touched.
//   node tools/world-art/smelter-ground.mjs           writes art/world/smelter/greenfire_smelter_ground.png (then build.mjs --set smelter)
//   node tools/world-art/smelter-ground.mjs --check   the committed paint is this file's
// mutant-anchors: none — an import tool; tests/world-assets.mjs judges what it writes
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isMain } from '../../tests/_is-main.mjs';
import { decodePNG, encodePNG } from './png.mjs';
import { ROOT, ART_DIR } from './build.mjs';
import { hash2, noise } from './ground-finish.mjs';
import { rgb, stone, DOWN, VOID, JOINT } from './stonework.mjs';
import { rockMask, farFrom, faces, stand } from './cavework.mjs';
import GRID from '../../src/data/grounds/greenfire_smelter/grid.js';

const T = 32, ROWS = GRID.rows, GW = ROWS[0].length, GH = ROWS.length, W = GW * T, H = GH * T;

const WAY = [[-1, 31], [6, 30.6], [11.4, 31], [20, 32.4], [29, 32], [40, 32.4], [50, 30.4], [54.4, 25], [54, 19], [55.4, 15], [51, 9.4], [42, 5.8], [31, 8.4], [21, 12.6], [12, 12], [11, 17], [14.6, 22], [16, 26.4], [12, 30.6]];
const SPUR = [[46.6, 28], [45.6, 23], [44.6, 17], [46, 11], [49, 9]], SPUR2 = [[7, 29], [7, 24], [6.6, 19], [9, 13]];
const SEGS = [WAY, SPUR, SPUR2].flatMap((w) => w.slice(1).map((b, i) => [w[i], b]));
function way(px, py) {
  let d = 999;
  for (const [[ax, ay], [bx, by]] of SEGS) {
    const dx = (bx - ax) * T, dy = (by - ay) * T, t = Math.max(0, Math.min(1, ((px - ax * T) * dx + (py - ay * T) * dy) / (dx * dx + dy * dy)));
    d = Math.min(d, Math.hypot(px - ax * T - dx * t, py - ay * T - dy * t));
  }
  return d;
}
/* where a party fights: [the middle x, y, half width, half height] in tiles */
const CALM = Object.freeze([[10.4, 31.4, 5, 3], [10.4, 11.4, 4.8, 3], [29.4, 8.4, 4.8, 2.8], [50.4, 9.4, 4.6, 3], [50.4, 30.4, 5, 3], [30.4, 32.4, 5, 3]]);
function calm(px, py) {
  let k = 0;
  const ragged = (noise(px, py, 104, 11) - 0.5) * 0.9 + (noise(px, py, 38, 12) - 0.5) * 0.36;   // no yard is worn in an oval
  for (const [x, y, a, b] of CALM) k = Math.max(k, 1.36 - Math.hypot((px / T - x) / a, (py / T - y) / b) + ragged * Math.min(1, Math.hypot((px / T - x) / a, (py / T - y) / b)));
  return Math.max(0, Math.min(1, k * 1.6));
}
/* the yards: [x0, y0, x1, y1] in tiles */
const YARDS = Object.freeze([['row', 19, 0, 40, 15], ['cast', 40, 0, 60, 21], ['shed', 0, 0, 19, 25.5], ['pit', 20, 26, 40, 40], ['tip', 40, 21, 60, 40], ['coal', 0, 25.5, 20, 40]]);
const yardAt = (px, py) => { const x = px / T + (noise(px, py, 60, 61) - 0.5) * 3, y = py / T + (noise(px, py, 60, 62) - 0.5) * 3; return (YARDS.find(([, a, b, c, d]) => x >= a && x < c && y >= b && y < d) || YARDS[0])[0]; };

const UP = { '#0b0a0c': '#17141a', '#17141a': '#2c2e33', '#231d1f': '#3a3a3e', '#2c2e33': '#3a3a3e', '#2f2723': '#3d2a1d', '#3a3a3e': '#4f4e52', '#4a4d54': '#6e727a', '#4f4e52': '#6a6865', '#6a6865': '#8a867d', '#2a1c14': '#3d2a1d', '#3d2a1d': '#553a26', '#553a26': '#6e4c30', '#6e4c30': '#8a6440' };
const down = (c) => DOWN[c] || { '#4a4d54': '#2c2e33', '#8a6440': '#6e4c30', '#8a867d': '#6a6865', '#6e727a': '#4a4d54', '#17141a': '#0b0a0c' }[c] || c;
const pick = (p, list) => list[Math.min(list.length - 1, Math.floor(p * list.length))];

/* the casting beds: raked sand with a channel down the middle and a comb of copper bars cooling off it: [x, y, w, h] in tiles */
const BEDS = Object.freeze([[46.2, 11.9, 6.4, 1.9], [46.4, 5.4, 3, 1.4], [53.4, 14.6, 3.4, 2.2]]);
function bedAt(px, py) {
  for (const [x, y, w, h] of BEDS) {
    const a = px - x * T, b = py - y * T, W2 = w * T, H2 = h * T, rag = (noise(px, py, 9, 71) - 0.5) * 7;
    if (a < rag || b < rag || a > W2 - rag || b > H2 - rag) continue;
    const mid = Math.abs(b - H2 / 2), bar = Math.floor(a / 14), u = a % 14, len = H2 / 2 - 9 - hash2(bar, b < H2 / 2 ? 1 : 2, 72) * 6;
    if (mid < 3) return mid < 1.2 ? '#7a4f26' : '#3d2a1d';
    if (u > 4 && u < 11 && mid > 4 && mid < len) { const hot = hash2(bar, b < H2 / 2 ? 3 : 4, 73); return u < 5 || mid > len - 1.4 ? '#2a1c14' : hot > 0.88 ? (u < 7 ? '#f2a03a' : '#a8743a') : hot > 0.42 ? (u < 7 ? '#a8743a' : '#7a4f26') : '#2f2723'; }
    return (b & 3) === 0 && noise(px, py, 8, 74) > 0.4 ? '#3d2a1d' : noise(px, py, 5, 75) > 0.7 ? '#6e4c30' : '#553a26';
  }
  return null;
}

/* the Pit: rings of scorched stone, the middle worn pale: its middle in tiles */
const PIT = [30.5, 32.2];
function pitAt(px, py, k) {
  const dx = px / T - PIT[0], dy = (py / T - PIT[1]) * 1.25, r = Math.hypot(dx, dy) * T + (noise(px, py, 11, 81) - 0.5) * 3;
  if (r > 178) return null;
  const ring = Math.floor(r / 22), arc = ((Math.atan2(dy, dx) + Math.PI) / (Math.PI * 2)) * Math.max(6, ring * 8) + ring * 0.37, edge = Math.min(r % 22, 22 - (r % 22)), side = Math.min(arc % 1, 1 - (arc % 1)) * (r * 6.283 / Math.max(6, ring * 8)), id = hash2(Math.floor(arc), ring, 82);
  const seam = Math.min(edge, side);
  if (ring === 7) { if (seam < 1.4) return hash2(Math.floor(arc), 7, 83) > 0.72 ? '#3d6234' : VOID; return id > 0.6 ? '#3a3a3e' : '#2c2e33'; }
  if (seam < 1.1) return k > 0.4 ? '#4f4e52' : hash2(Math.floor(arc), ring, 84) > 0.88 ? '#3d6234' : '#231d1f';
  return k > 0.34 + (id - 0.5) * 0.3 ? (noise(px, py, 5, 85) > 0.84 ? '#4f4e52' : '#6a6865') : noise(px, py, 5, 85) > 0.8 ? '#3a3a3e' : id > 0.55 ? '#3a3a3e' : '#4f4e52';
}

/* ── the yards' floor ───────────────────────────────────────────────── */
function floorAt(px, py, wall, hot, paved) {
  const k = calm(px, py), yard = yardAt(px, py), grain = noise(px, py, 6, 18), blot = noise(px, py, 15, 17), broad = noise(px, py, 80, 19), wear = way(px, py) + (noise(px, py, 60, 16) - 0.45) * 46 + (blot - 0.5) * 16;
  let c = yard === 'cast' ? bedAt(px, py) : yard === 'pit' ? pitAt(px, py, k) : null;
  const laid = !!c;
  if (!c && paved) {
    /* cobbles, the sooted gaps between them green where the slag has run under */
    const s = stone(px, py, 15, 12, 21, 4), p = hash2(s.id, 1, 22);
    c = s.edge < 1.2 ? (hot < 26 && noise(px, py, 20, 23) > 0.5 ? '#3d6234' : k > 0.5 ? '#4f4e52' : JOINT) : k > 0.45 - (blot - 0.5) * 0.7 ? (p > 0.86 && grain > 0.5 ? '#4f4e52' : '#6a6865') : p > 0.74 ? '#4a4d54' : p > 0.3 ? '#3a3a3e' : '#2c2e33';
    if (s.edge >= 1.2 && k < 0.45) { if (s.lit && s.edge < 3) c = UP[c] || c; else if (grain > 0.74) c = down(c); }
    /* gone where the road has worn through */
    if (noise(px, py, 44, 24) + (blot - 0.5) * 0.2 > 0.68 && k < 0.5) c = grain > 0.5 ? '#3d2a1d' : '#2f2723';
  }
  if (!c) {
    /* earth the soot has turned dark, trodden brown where the party stands and along the road */
    const e = broad * 0.7 + blot * 0.3 + k * 0.34;
    c = e > 0.66 ? (grain > 0.84 ? '#8a6440' : grain < 0.18 ? '#553a26' : '#6e4c30') : e > 0.5 ? (grain > 0.78 ? '#6e4c30' : grain < 0.12 ? '#3d2a1d' : '#553a26') : e > 0.36 ? (grain > 0.6 ? '#553a26' : '#3d2a1d') : grain > 0.7 ? '#3d2a1d' : '#2f2723';
    /* where the party stands: ash trodden into it, pale and quiet; the Ore Sheds' is the ore's own yellow dust */
    const pale = k - 0.36 - (blot - 0.5) * 0.7;
    if (pale > -0.16) {
      const s = yard === 'tip' ? stone(px, py * 1.5, 52, 34, 41, 14) : stone(px, py * 1.2, 46, 33, 42, 12), seam = s.edge < 1.2 && noise(px, py, 24, 43) > 0.3, ore = yard === 'shed';
      if (pale > 0.04) c = seam ? (ore ? '#6e4c30' : '#4f4e52') : pale < 0.2 && grain > 0.62 ? (ore ? '#6e4c30' : '#4f4e52') : ore ? (s.lit && s.edge < 2.6 ? '#a88457' : '#8a6440') : s.lit && s.edge < 2.4 && blot > 0.5 ? '#8a867d' : '#6a6865';
      else if (grain > (pale > -0.06 ? 0.3 : 0.56)) c = ore ? '#6e4c30' : pale > -0.06 ? '#4f4e52' : '#3a3a3e';
    }
    /* the Ore Sheds: green dust off the ore, a crust of specks, never a sheet of it, which would read as water */
    if (yard === 'shed' && k < 0.4) { const v = noise(px, py, 52, 31) + (blot - 0.5) * 0.2; if (v > 0.6 && grain > 1.36 - v) c = noise(px, py, 4, 35) > 0.55 ? '#557a3e' : '#3d6234'; }
    /* the Slag Tip: ash, gray and soft */
    if (yard === 'tip') { const v = noise(px, py, 74, 32) + (blot - 0.5) * 0.16 - k * 0.1; if (v > 0.53) c = grain > 0.7 ? '#6a6865' : grain > 0.2 ? '#4f4e52' : '#3a3a3e'; else if (v > 0.49 && grain > 0.45) c = '#3a3a3e'; }
  }
  /* coal: a black yard, and black along the road everywhere else */
  const coal = yard === 'coal' ? 40 - wall + (noise(px, py, 48, 33) - 0.42) * 90 - k * 90 : -20;
  if (!laid && coal > 0) c = coal > 8 ? (grain > 0.82 ? '#3a3a3e' : grain > 0.42 ? '#17141a' : '#231d1f') : down(down(c));
  /* the road: two ruts, black with what the carts drop */
  if (!laid && wear < 24 && wall > 8) { const rut = Math.abs(way(px, py) + (noise(px, py, 30, 34) - 0.5) * 12 - 11); if (k < 0.3) c = rut < 1.6 + grain * 1.4 && k < 0.4 && blot > 0.42 ? (grain > 0.5 ? '#3d2a1d' : '#2f2723') : grain > 0.84 ? '#6e4c30' : grain > 0.12 ? '#553a26' : '#3d2a1d'; }
  /* clinker rolled off the heaps */
  if (wall < 3 + noise(px, py, 34, 36) * 26 && noise(px, py, 30, 37) > 0.4) {
    const r = stone(px, py, 10, 8, 38, 4), q = hash2(r.id, 1, 39);
    if (q > 0.26) return r.edge < 1.1 ? VOID : r.lit && r.edge < 2.4 ? (q > 0.5 ? '#6e727a' : '#4a4d54') : q > 0.96 ? '#557a3e' : q > 0.6 ? '#2c2e33' : '#17141a';
  }
  if (hash2(px >> 1, py >> 1, 26) > 0.9975 && k < 0.5 && !laid) c = hash2(px >> 1, py >> 1, 27) > 0.6 ? '#a8743a' : '#0b0a0c';
  if (wall < 4 + blot * 9) c = down(down(c)); else if (wall < 11 + blot * 12) c = down(c);
  /* the ground by the slag: baked black, then lit green */
  if (hot < 2.2) c = '#2c4a2c'; else if (hot < 5 + blot * 4) c = VOID; else if (hot < 13 + blot * 12) c = grain > 0.72 ? '#1f3322' : down(down(c)); else if (hot < 22 + blot * 14) c = down(c);
  return c;
}

/* ── the hot slag ───────────────────────────────────────────────────── */
/** `bank`: how far the nearest ground is. Hotter where it leaves the two furnaces, colder toward the sides of the map. */
function slagAt(px, py, bank) {
  const x = px / T, y = py / T, heat = Math.max(0, 1 - Math.min(Math.hypot((x - 24.6) / 3, (y - 13) / 9), Math.hypot((x - 34.4) / 3, (y - 13) / 9))), out = x < 18 || x > 42 ? 0.1 : 0;
  const big = noise(px, py, 64, 47) > 0.52, s = big ? stone(px, py * 1.3, 58, 40, 48, 16) : stone(px, py * 1.25, 30, 22, 41, 12), swell = noise(px, py, 90, 42) * 0.6 + noise(px * 0.5, py * 1.4, 30, 43) * 0.4 + heat * 0.34 - out;
  const gap = 1.1 + Math.max(0, swell - 0.4) * 13, e = s.edge + (noise(px, py, 6, 44) - 0.5) * 2;
  if (bank < 3) return VOID;
  if (e < gap * 0.42 && swell > 0.46) return '#7ccf4a';
  if (e < gap * 0.75) return swell > 0.5 ? '#73944c' : '#557a3e';
  if (e < gap) return '#3d6234';
  if (e < gap + 1.6) return '#1f3322';
  const p = hash2(s.id, 1, 45), f = noise(px * 0.6, py * 1.8, 7, 46);
  if (s.lit && e < gap + 4) return p > 0.5 ? '#3a3a3e' : '#2c2e33';
  return f > 0.74 ? '#2c2e33' : f < 0.2 && swell > 0.5 ? '#1f3322' : p > 0.5 ? '#17141a' : '#231d1f';
}

/* ── the heaps ──────────────────────────────────────────────────────── */
/** One lump of clinker at a px: its dark glass, a bright chip on its upper left. */
function clinker(px, py, sw, sh, seed, tone, near = true) {
  const s = stone(px, py, sw, sh, seed, 9), p = hash2(s.id, 1, seed + 1), grain = noise(px, py, 5, seed + 2);
  if (s.edge < 1.2) return { c: VOID, s, p };
  let c = pick(p, tone);
  if (s.lit && s.edge < 2.4) c = p > 0.42 ? '#6e727a' : '#4a4d54'; else if (s.lit && s.edge < 6) c = UP[c] || c;
  else if (!s.lit && s.edge < 3.4) c = down(c); else if (near && grain > 0.76) c = down(c);
  if (near && hash2(px, py, seed + 3) > 0.996 && s.edge > 3) c = '#969aa1';
  return { c, s, p };
}
const DARK = ['#17141a', '#231d1f', '#2c2e33', '#17141a', '#2f2723'], PALE = ['#2c2e33', '#3a3a3e', '#231d1f', '#2f2723', '#3a3a3e'];
/** The front of a heap, `h` px up from its foot; null above its brow. */
function frontAt(px, py, h, deep, run) {
  const tall = (0.45 + 0.55 * Math.sqrt(1 - (1 - run / 24) ** 2)) * Math.min(44 + (noise(px, 0, 70, 50) - 0.5) * 34, deep * 0.6) + (noise(px, py, 14, 51) - 0.5) * 13;
  if (h < 2) return VOID;
  if (h > tall) return null;
  if (h > tall - 2) return '#6e727a';
  const { c, s, p } = clinker(px, py, 25, 19, 52, h > tall * 0.55 ? PALE : DARK);
  if (s.edge < 1.6 && p > 0.86 && h < tall * 0.7) return s.edge < 0.8 ? '#7ccf4a' : '#3d6234';
  return h < 8 + noise(px, 0, 9, 53) * 8 ? down(c) : c;
}
/** The heap from above: ridges climbing from its brow, lit on the upper left, darker the deeper in it goes. */
function heapAt(px, py, out) {
  const far = out + (noise(px, py, 22, 54) - 0.5) * 16, rise = (x, y) => noise(x, y, 110, 55) * 0.62 + noise(x, y, 40, 56) * 0.38, slope = (rise(px + 7, py + 9) - rise(px - 7, py - 9)) * 6.5;
  const { c, s, p } = clinker(px, py, 30, 23, 57, slope < -0.28 ? PALE : DARK, out < 70);
  if (out < 2) return VOID;
  if (s.edge < 1.7 && p > 0.91 && noise(px, py, 130, 58) > 0.5) return s.edge < 0.8 ? '#557a3e' : '#1f3322';
  /* it goes down a tone past the light of the yards: what is far from a yard is only the shape of the heap */
  if (far > 118 || slope > 0.5) return down(down(c));
  if (far > 62 || slope > 0.2) return s.lit && s.edge < 2.4 ? '#3a3a3e' : down(c);
  return c;
}

/* ── the stacks ─────────────────────────────────────────────────────── */
/* the chimneys of a hundred years of furnaces, standing out of the heaps: [the tile of the foot x, y, px tall, px across the foot, alight] */
const STACKS = Object.freeze([[19.2, 5.4, 122, 46, 0], [25.4, 3.3, 92, 42, 1], [34.6, 3.3, 98, 44, 1], [38.9, 4.6, 74, 38, 0], [41.4, 12.8, 112, 44, 1], [18.4, 20, 104, 44, 1], [47.6, 20, 96, 42, 0], [21.8, 28.4, 96, 44, 1], [40.8, 28.4, 90, 42, 1], [2.4, 21.6, 88, 40, 0], [3, 11, 84, 40, 0]]);
/** One stack: brick courses worn to three tones, lit down its left, iron hoops, a lip, and the green in its mouth if a furnace still draws on it. */
function stack(data, isRock, [x, y, tall, foot, lit], seed) {
  const cx = Math.round(x * T), y1 = Math.round(y * T);
  for (let up = 0; up < tall; up++) {
    const top = tall - up, lip = top <= 9, half = Math.round(foot / 2 - (up / tall) * foot * 0.17 + (lip ? 3 : 0) + (up < 6 ? 2 : 0)), row = Math.floor(up / 5), hoop = !lip && (up % 37 === 20 || up % 37 === 21), gone = !lit && top < 14 && noise(cx * 3 + row, seed * 40, 3, 101) > 0.52;
    for (let a = -half; a <= half; a++) {
      const px = cx + a, py = y1 - up, side = (a + half) / (half * 2), bow = Math.round(Math.cos((side - 0.5) * 2.6) * 3), course = Math.floor((up + bow) / 5), v = (up + bow) % 5, u = (a + half + (course & 1) * 5 + 40) % 10, id = hash2(course, Math.floor((a + half + (course & 1) * 5 + 40) / 10), 102 + seed);
      if (px < 0 || py < 0 || px >= W || py >= H || !isRock(px, py)) continue;
      if (gone && noise(px, py, 7, 103) > (a / half) * 0.3 + 0.36) continue;
      let c;
      if (Math.abs(a) === half || up === 0 || top === 1) c = VOID;
      else if (lit && top < 7 && Math.abs(a) < half - 3) c = top < 4 ? (noise(px, py, 4, 104) > 0.45 ? '#7ccf4a' : '#557a3e') : '#1f3322';
      else if (hoop) c = side < 0.3 ? '#6e727a' : side < 0.6 ? '#4a4d54' : '#2c2e33';
      else if (v === 0 || u === 0) c = side < 0.55 ? '#231d1f' : VOID;
      else {
        const tone = ['#2f2723', '#3a3a3e', '#4f4e52', '#6a6865', '#8a867d'], k = 3.5 - side * 3.4 + (id - 0.5) * 1.3 - (top < 26 ? (26 - top) / 14 : 0) + (lip ? 0.8 : 0) + (v === 4 ? 0.5 : 0);
        c = id > 0.9 && side < 0.7 ? (side < 0.35 ? '#6e4c30' : '#3d2a1d') : tone[Math.max(0, Math.min(4, Math.round(k)))];
        if (lit && top < 20 && noise(px, py, 5, 105) > 0.62 + top / 70) c = '#2c4a2c';
      }
      data.set(rgb(c), (py * W + px) * 4);
    }
  }
}
/* what the goblins built against the heaps, out of the Warrens' own drawings: the same crew, the same timber */
const STANDS = Object.freeze([['gallery', 15.6, 7.3], ['scaffold', 20.6, 10.1, true], ['gallery', 49, 4.2, true], ['gallery', 20.4, 31.3], ['nest', 3.6, 29.2], ['cave_in', 40.4, 32.2]]);

/** The whole paint: { width, height, data }. */
export function paintSmelter() {
  const { mask: rock } = rockMask(ROWS, (c) => c === '#', { soft: 12, stray: 0.44, seed: 91 }), { mask: slag } = rockMask(ROWS, (c) => c === '~', { soft: 9, stray: 0.4, scale: 26, seed: 92 }), { mask: stones } = rockMask(ROWS, (c) => c === ':', { soft: 9, stray: 0.7, scale: 22, seed: 93 });
  for (let i = 0; i < slag.length; i++) if (rock[i]) slag[i] = 0;
  const wall = farFrom(rock, W, H, 1), out = farFrom(rock, W, H, 0), hot = farFrom(slag, W, H, 1), bank = farFrom(slag, W, H, 0), { rise, deep, run } = faces(rock, W, H);
  const data = Buffer.alloc(W * H * 4, 255);
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const i = py * W + px;
    let c = slag[i] ? slagAt(px, py, bank[i]) : !rock[i] ? floorAt(px, py, wall[i], hot[i], stones[i]) : (rise[i] && frontAt(px, py, rise[i], deep[i], run[i])) || heapAt(px, py, out[i]);
    /* the slag lights the foot of the heaps it runs by */
    if (rock[i] && hot[i] < 12 && noise(px, py, 5, 95) > 0.3 + hot[i] / 18 && c !== VOID) c = hot[i] < 5 ? '#3d6234' : '#1f3322';
    data.set(rgb(c), i * 4);
  }
  const isRock = (px, py) => rock[py * W + px] === 1;
  STACKS.forEach((s, i) => stack(data, isRock, s, i));
  stand({ data, wall, w: W, h: H, isRock }, 'art/world-src/gen-2026-12-26-noon/cw', STANDS);
  return { width: W, height: H, data };
}

if (isMain(import.meta.url)) {
  const file = join(ROOT, ART_DIR, 'smelter', 'greenfire_smelter_ground.png'), img = paintSmelter();
  if (process.argv.includes('--check')) {
    const same = Buffer.compare(Buffer.from(decodePNG(readFileSync(file)).data), img.data) === 0;
    console.log(same ? '✓ smelter-ground: the committed paint is this file\'s' : '✗ smelter-ground: greenfire_smelter_ground.png is not what this file paints: run it, then build.mjs --set smelter');
    process.exit(same ? 0 : 1);
  }
  writeFileSync(file, encodePNG(img));
  console.log('smelter-ground: ' + W + 'x' + H + ' painted');
}
