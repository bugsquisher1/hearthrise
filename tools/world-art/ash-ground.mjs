// ════════════════════════════════════════════════════════════════════════
// tools/world-art/ash-ground.mjs — THE ASH GARDENS' OWN GROUND (2026-12-26). It was pale gravel between two dark tiles, and nothing in it was a garden.
//
//   the garden   a great house's formal garden, burned: beds in a grid, each ringed by a clipped hedge gone to black twigs, with dead roses in rows, a dry fountain, a
//                sundial, a dead tree or somebody turned to charcoal on a plinth in the middle (BEDS). Embers still go in the hedges
//   the wall     the garden wall round every walk, sooted brick under a pale coping, broken down in places
//   the canal    the long ornamental water, gone black and still, ash lying on it; the great terrace crosses it, paved in two stones round a compass
//   the rooms    a floor each (ROOMS): the Ash Gate's raked gravel, the Briar Walk's roots, the Seed Beds' furrows, the Heap's drifts, the Chapel's flags, and Marl's bed
//                with her white petals on it. Pale everywhere, so black thorns read on it, and quiet where the party fights (calm)
//
// Every pixel on hr-world-56-v2, nothing scaled. The walk (src/data/grounds/ash_gardens/grid.js) is not touched.
//   node tools/world-art/ash-ground.mjs           writes art/world/gardens/ash_gardens_ground.png and its four burned pieces (then build.mjs --set gardens)
//   node tools/world-art/ash-ground.mjs --check   the committed paint is this file's
// mutant-anchors: none — an import tool; tests/world-assets.mjs judges what it writes
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isMain } from '../../tests/_is-main.mjs';
import { decodePNG, encodePNG } from './png.mjs';
import { ROOT, ART_DIR } from './build.mjs';
import { hash2, noise } from './ground-finish.mjs';
import { rgb, stone, VOID, JOINT } from './stonework.mjs';
import { farFrom, faces } from './cavework.mjs';
import { drawing, plant } from './woodwork.mjs';
import { way, calm, nearest, sawn, cast, pick, builtMasks, cellOf } from './groundwork.mjs';
import GRID from '../../src/data/grounds/ash_gardens/grid.js';

const T = 32, ROWS = GRID.rows, cell = cellOf(ROWS);
const UP = { '#0b0a0c': '#17141a', '#17141a': '#231d1f', '#231d1f': '#2c2e33', '#2c2e33': '#3a3a3e', '#2f2723': '#3a3a3e', '#3a3a3e': '#4f4e52', '#4f4e52': '#6a6865', '#6a6865': '#8a867d', '#8a867d': '#aaa49a', '#aaa49a': '#c9bfa0' };
const LOW = { '#c9bfa0': '#aaa49a', '#aaa49a': '#8a867d', '#8a867d': '#6a6865', '#6a6865': '#4f4e52', '#4f4e52': '#3a3a3e', '#3a3a3e': '#2c2e33', '#2c2e33': '#231d1f', '#2f2723': '#231d1f', '#231d1f': '#17141a', '#17141a': '#0b0a0c', '#969aa1': '#6e727a' };
const up = (c) => UP[c] || c, down = (c) => LOW[c] || c;

/* ── the walks ──────────────────────────────────────────────────────── */
const GATE = 0, BRIAR = 1, SEED = 2, HEAP = 3, CHAPEL = 4, MARL = 5;
/** Ash that still burns: a crack with an ember in it, 0 none, 1 warm earth, 2 red, 3 orange. */
function ember(px, py, k) {
  const hot = noise(px, py, 96, 141); if (hot < 0.56 || k > 0.34) return 0;
  const line = Math.abs(noise(px, py, 30, 142) - 0.5), t = noise(px, py, 9, 143);
  return line < 0.006 && t > 0.44 ? 3 : line < 0.014 ? 2 : line < 0.03 ? 1 : 0;
}
function floorAt(px, py, wall, wet) {
  const { k, room } = calm(px, py), grain = noise(px, py, 6, 18), blot = noise(px, py, 15, 17), broad = noise(px, py, 74, 19), { d } = way(px, py), of = k > 0 ? room : nearest(px, py);
  /* ash over everything, in drifts */
  const drift = broad * 0.7 + blot * 0.3;
  let c = drift > 0.6 ? (grain > 0.7 ? '#aaa49a' : '#8a867d') : drift > 0.4 ? (grain > 0.82 ? '#8a867d' : '#6a6865') : grain > 0.72 ? '#6a6865' : '#4f4e52';
  if (Math.abs(noise(px * 0.6, py * 1.5, 26, 20) - 0.5) < 0.018 && drift > 0.44) c = up(c);   // the wind's own lines in it
  if (hash2(px >> 1, py >> 1, 21) > 0.988) c = down(down(c));
  if (of === SEED && k < 0.5 && wall > 10) {   // turned beds: a ridge, its shade, a gray shoot here and there
    const v = (py + noise(px, py, 40, 22) * 10) % 14, i = Math.floor((py + noise(px, py, 40, 22) * 10) / 14); c = v < 1.4 ? '#aaa49a' : v < 7 ? '#8a867d' : v < 10 ? '#6a6865' : v < 12.6 ? '#4f4e52' : '#3a3a3e'; if (grain > 0.8) c = up(c);
    if (v > 2 && v < 7 && hash2(Math.floor(px / 13), i, 23) > 0.5 && px % 13 < 2) c = '#4a5a2a';
  }
  if (of === BRIAR || of === MARL) {   // roots under the ash, black where they break it
    const r = Math.abs(noise(px, py, 44, 24) - 0.5), q = Math.abs(noise(px, py, 23, 25) - 0.5); if (k < 0.55 && (r < 0.011 || (q < 0.009 && blot > 0.5))) c = '#231d1f'; else if (k < 0.55 && r < 0.02) c = '#6a6865';
  }
  /* the walk itself: raked gravel between two rows of brick on edge */
  const w = d + (noise(px, py, 90, 16) - 0.5) * 7;
  if (w < 27 && k < 0.62) {
    const s = stone(px, py, 6, 5, 26, 2), p = hash2(s.id, 1, 27);
    c = w > 23.4 ? (Math.floor((Math.abs(px) + Math.abs(py)) / 7) % 7 < 6 ? (w > 25.6 ? '#3a3a3e' : p > 0.24 ? '#6a6865' : '#4f4e52') : JOINT) : s.edge < 0.7 ? '#6a6865' : p > 0.9 ? '#4f4e52' : p > 0.7 ? '#aaa49a' : '#8a867d';
    if (noise(px, py, 34, 28) > 0.62) c = drift > 0.5 ? '#8a867d' : '#6a6865';   // ash lies over it in places
  }
  const e = wall > 6 ? ember(px, py, k) : 0;
  if (e) c = e === 3 ? '#f2a03a' : e === 2 ? (blot > 0.5 ? '#c23a2a' : '#8e1f1f') : grain > 0.5 ? '#231d1f' : '#3a3a3e';
  /* where they fight: one pale floor a room, its own mark on it, nothing dark */
  const pale = k - 0.36 - (blot - 0.5) * 0.6;
  if (pale > -0.14) {
    if (pale > 0.04) {
      c = pale < 0.2 && grain > 0.64 ? '#6a6865' : '#8a867d';
      if (of === CHAPEL) { const q = sawn(px, py, 66, 48, 41); if (q.edge < 1.1) c = '#6a6865'; else if (q.edge < 2.1 && q.lit && blot > 0.5) c = '#aaa49a'; }
      else if (of === GATE) { const v = Math.abs((Math.hypot(px - 10.4 * T, (py - 31.4 * T) * 1.3) + noise(px, py, 60, 42) * 8) % 16); if (v < 1.1 && blot > 0.42) c = '#6a6865'; }
      else if (of === SEED) { const v = (py + noise(px, py, 60, 43) * 14) % 18; if (v < 1.2 && blot > 0.36) c = '#6a6865'; else if (v < 2.4 && blot > 0.5) c = '#aaa49a'; }
      else if (Math.abs(noise(px * 0.5, py * 1.4, 30, 44) - 0.5) < 0.012) c = '#aaa49a';
      if (grain > 0.93) c = '#aaa49a';
      if (hash2(px >> 1, py >> 1, 46) > 0.997) c = '#6a6865';
      if (of === MARL) { const i = Math.floor(px / 19), j = Math.floor(py / 15), a = px - i * 19 - Math.floor(hash2(i, j, 47) * 14), b = py - j * 15 - Math.floor(hash2(i, j, 48) * 11); if (hash2(i, j, 49) > 0.62 && a >= 0 && a < 3 && b >= 0 && b < 2) c = a + b < 3 ? '#e6dcbc' : '#aaa49a'; }
    } else if (grain > (pale > -0.05 ? 0.3 : 0.56)) c = '#6a6865';
  }
  /* soot at the foot of the wall, wet ash by the water */
  if (wet < 14 + blot * 12) c = down(c);
  if (wall < 3 + blot * 5) c = down(down(down(c))); else if (wall < 9 + blot * 9) c = down(down(c)); else if (wall < 17 + blot * 14) c = down(c);
  return c;
}
/* the terrace over the canal: two stones laid diamond-wise, and a compass in the middle of it */
const ROSE = [29.5 * T, 21.3 * T, 62];
function terraceAt(px, py, wet, wall) {
  const grain = noise(px, py, 6, 53), blot = noise(px, py, 17, 54), dx = px - ROSE[0], dy = (py - ROSE[1]) * 1.16, r = Math.hypot(dx, dy);
  let c;
  if (r < ROSE[2]) {
    const a = Math.atan2(dy, dx), ray = Math.abs(((a / (Math.PI / 4)) % 1 + 1) % 1 - 0.5) * 2, half = Math.abs(((a / (Math.PI / 4) + 0.5) % 1 + 1) % 1 - 0.5) * 2, R = r / ROSE[2];
    c = R > 0.95 ? '#3a3a3e' : R > 0.84 ? (Math.floor(((a + Math.PI) / Math.PI) * 24) % 2 ? '#6a6865' : '#aaa49a') : R > 0.8 ? '#3a3a3e' : R < 0.12 ? '#3a3a3e' : half > R * 1.24 ? (dx * dy > 0 ? '#aaa49a' : '#c9bfa0') : ray > R * 1.5 + 0.12 ? '#4f4e52' : '#8a867d';
  } else {
    const S = 34, u = Math.floor((px + py * 1.16) / S), v = Math.floor((px - py * 1.16 + 4000) / S), fu = (px + py * 1.16) - u * S, fv = (px - py * 1.16 + 4000) - v * S, p = hash2(u, v, 55), e = Math.min(fu, fv, S - fu, S - fv);
    c = e < 1.5 ? '#4f4e52' : (u + v) % 2 ? (p > 0.5 ? '#8a867d' : '#6a6865') : p > 0.4 ? '#aaa49a' : '#8a867d';
    if (e >= 1.5 && e < 3 && fu < S / 2) c = up(c);
    if (p > 0.86) c = noise(px, py, 8, 56) > 0.5 ? '#4f4e52' : '#6a6865';   // a slab gone, ash in the hole
  }
  if (grain > 0.86) c = down(c);
  if (Math.abs(noise(px, py, 40, 57) - 0.5) < 0.006) c = '#3a3a3e';   // cracked by the heat
  if (noise(px, py, 48, 58) > 0.64 && grain > 0.34) c = blot > 0.5 ? '#aaa49a' : '#8a867d';
  if (wet < 9) c = wet < 2 ? VOID : wet < 7 ? (sawn(px, py, 38, 60, 59).edge < 1 ? JOINT : '#aaa49a') : '#4f4e52';   // its curb
  /* a step down to the walks at either end of it, ash blown over it */
  const end = cell(px, py - 11) === '.' ? py % T : cell(px, py + 11) === '.' ? T - 1 - (py % T) : 99;
  if (end < 11 && noise(px, py, 30, 60) < 0.66) c = end < 1 || Math.abs(end - 6) < 0.6 || (px + 7) % 46 < 1 ? '#3a3a3e' : end < 2.4 ? '#c9bfa0' : '#8a867d';
  if (wall < 10) c = down(down(c));
  return c;
}
/* ── the canal ──────────────────────────────────────────────────────── */
function canalAt(px, py, bank, lee) {
  if (bank < 9) return bank < 1.4 ? VOID : bank < 7 ? (sawn(px, py, 40, 60, 61).edge < 1 ? JOINT : noise(px, py, 5, 62) > 0.74 ? '#6a6865' : bank < 3 ? '#8a867d' : '#6a6865') : VOID;   // the coping round it
  const g = noise(px * 0.2, py * 1.5, 9, 63), scum = noise(px * 0.55, py * 1.3, 40, 64) + (noise(px, py, 9, 65) - 0.5) * 0.22 - Math.min(0.12, bank / 900);
  const still = noise(px * 0.12, py * 1.2, 12, 67);
  let c = bank < 16 ? '#0b0a0c' : g > 0.8 ? '#2e4a52' : g > 0.74 ? '#1a2c44' : still > 0.56 ? '#16241a' : '#0b0a0c';
  if (scum > 0.6) c = scum > 0.68 ? (noise(px, py, 5, 66) > 0.55 ? '#6a6865' : '#4f4e52') : '#3a3a3e'; else if (scum > 0.585) c = '#0b0a0c';
  if (lee > 0 && lee < 24) c = lee < 12 ? '#0b0a0c' : '#16241a';
  return c;
}

/* ── the wall ───────────────────────────────────────────────────────── */
const TALL = 32;
/** How high the wall still stands at x of a run on row y: full, or a gap knocked in it. */
const stands = (px, row) => { const g = noise(px, row * 40, 74, 71); return g > 0.66 ? Math.max(9, TALL - (g - 0.66) * 260 - noise(px, 3, 7, 72) * 6) : TALL; };
function wallAt(px, py, h, tall) {
  if (h < 1.6) return VOID;
  if (h > tall - 6 && tall === TALL) { const s = sawn(px, 0, 30, 60, 73); return h > tall - 1.4 || s.edge < 1 ? VOID : h > tall - 3 ? '#aaa49a' : h > tall - 5 ? '#6a6865' : VOID; }
  if (h > tall - 1.4) return '#6a6865';
  const s = sawn(px, tall - h + 300, 15, 7, 74), p = hash2(s.id, 1, 75), soot = noise(px, py * 0.4, 26, 76), grain = noise(px, py, 5, 77);
  if (s.edge < 1) return h < 9 ? VOID : JOINT;
  let c = pick(p, ['#3a3a3e', '#4f4e52', '#3a3a3e', '#4f4e52', '#553a26', '#6a6865']);
  if (s.edge < 1.9 && s.lit) c = c === '#553a26' ? '#6e4c30' : up(c);
  if (soot > 0.54) c = c === '#553a26' ? '#2f2723' : down(c); if (soot > 0.68) c = down(c);
  if (grain < 0.12) c = down(c);
  return h < 7 ? down(c) : c;
}

/* ── the beds ───────────────────────────────────────────────────────── */
const BW = 168, BH = 132, LANE = 9, HEDGE = 17, FACE = 13;
/** One hedge px: `f` px up its front (0 on its top). Clipped once, burned to twigs since. */
function hedgeAt(px, py, f, lit) {
  const t = noise(px, py, 4, 81), live = noise(px, py, 60, 82), hot = noise(px, py, 48, 83), i = (px + py * 2) % 5, j = (px * 2 - py + 9000) % 7;
  let c = f ? (t > 0.66 ? '#2f2723' : t > 0.36 ? '#17141a' : VOID) : t > 0.74 ? '#4f4e52' : t > 0.55 ? '#3a3a3e' : t > 0.32 ? '#231d1f' : '#0b0a0c';
  if (!f && (i === 0 || j === 0) && t > 0.4) c = '#2f2723';
  if (lit && t > 0.3) c = '#6a6865';
  if (live > 0.7 && t > 0.5) c = f ? '#16241a' : t > 0.7 ? '#2c4a2c' : '#1f3322';
  if (hot > 0.7 && t > 0.6) c = t > 0.78 ? '#f2a03a' : t > 0.7 ? '#c23a2a' : '#5e1a1f';
  return c;
}
/** A px of the garden behind the walls: `far` px in from the walk. */
function bedAt(px, py) {
  const gx = Math.floor(px / BW), gy = Math.floor((py + 20) / BH), u = px - gx * BW, v = py + 20 - gy * BH, grain = noise(px, py, 6, 91), blot = noise(px, py, 15, 92), kind = Math.floor(hash2(gx, gy, 93) * 4);
  const rim = Math.min(u, v, BW - u, BH - v), wear = (noise(px, py, 8, 94) - 0.5) * 4;
  if (rim < LANE) { const s = stone(px, py, 7, 6, 95, 2); return s.edge < 0.8 ? '#3a3a3e' : hash2(s.id, 1, 96) > 0.7 ? '#6a6865' : '#4f4e52'; }   // the paths between
  const gap = Math.abs(u - BW / 2) < 15 && v > BH / 2;   // the way in to each bed
  const top = LANE + HEDGE + wear, front = BH - v - LANE;
  if (!gap && front < FACE) return front < 1.5 ? VOID : hedgeAt(px, py, FACE - front + 1, false);
  if (!gap && (rim < top || front < FACE + HEDGE + wear)) return hedgeAt(px, py, 0, Math.abs(rim - LANE) < 1.2);
  const under = v - LANE - HEDGE; if (!gap && under < FACE && under >= 0) return under > FACE - 1.5 ? VOID : hedgeAt(px, py, FACE - under, false);
  /* the bed: gray ash, and what they set in it */
  let c = grain > 0.7 ? '#6a6865' : grain > 0.3 ? '#4f4e52' : '#3a3a3e';
  const cx = u - BW / 2, cy = v - BH * 0.56;
  if (kind === 0 || kind === 3) {   // dead roses in rows
    const row = v % 17, i = Math.floor(v / 17); c = row < 2 ? '#6a6865' : row < 9 ? '#4f4e52' : row < 13 ? '#3a3a3e' : '#2c2e33';
    const b = (u + i * 6) % 14, h = 4 + hash2(gx * 31 + Math.floor((u + i * 6) / 14), i + gy * 9, 97) * 7;
    if (b < 6 && row < h + 3 && hash2(Math.floor((u + i * 6) / 14), i, 98) > 0.2) { const twig = b === 2 || (b === 0 && row > 1 && row < 5) || (b === 4 && row < 4) || (b === 1 && row === 5) || (b === 3 && row === 4); if (twig) c = VOID; else if (b === 5 && row === 2 && hash2(i, Math.floor(u / 14), 99) > 0.84) c = '#5e1a1f'; }
  } else {   // a round of gravel in the middle for a fountain or a figure
    const r = Math.hypot(cx, cy * 1.35); if (r < 34) { const s = stone(px, py, 6, 5, 100, 2); c = r > 31 ? '#2c2e33' : s.edge < 0.8 ? '#3a3a3e' : hash2(s.id, 1, 101) > 0.5 ? '#6a6865' : '#4f4e52'; }
    else if (Math.abs(Math.abs(cx) - Math.abs(cy) * 1.3) < 3) c = hedgeAt(px, py, 0, false);
  }
  if (noise(px, py, 60, 102) > 0.66 && blot > 0.5) c = down(c);
  return c;
}

/* ── what stands in it ──────────────────────────────────────────────── */
const COAL = ['#0b0a0c', '#17141a', '#231d1f', '#2c2e33', '#3a3a3e', '#4f4e52', '#6a6865'];
const CHAR = ['#0b0a0c', '#17141a', '#2c2e33', '#3a3a3e', '#4f4e52', '#6a6865', '#8a867d', '#aaa49a'];
const char = cast(CHAR, 14, 205), TS = 'world/townside/', TF = 'world/townsfolk/', coal = cast(COAL), soot = char;
const ember2 = (c) => (/^#(c23a2a|8e1f1f|f2a03a|ffd36a|e8c547)$/.test(c) ? '#c23a2a' : coal(c));
const DEAD = { '#73944c': '#3a3a3e', '#557a3e': '#2c2e33', '#3d6234': '#231d1f', '#2c4a2c': '#231d1f', '#1f3322': '#17141a', '#16241a': '#0b0a0c', '#6b7a38': '#3a3a3e', '#4a5a2a': '#2c2e33', '#6e4c30': '#3a3a3e', '#553a26': '#231d1f', '#3d2a1d': '#17141a', '#8a6440': '#4f4e52', '#a88457': '#6a6865' };
const FOUNTAIN = () => drawing('world/homes/hm_stone_fountain.png', (c) => { const [r, , b] = rgb(c); return b > r + 24 ? (b > 180 ? '#4f4e52' : '#17141a') : soot(c); });
const folk = (id) => drawing(TF + id + '.png', char, [0, 0, 64, 64]);   // the idle's first frame, facing us
/** Somebody turned to charcoal, on a plinth: a drawing like any other. */
function onPlinth(p, wide = 26) {
  const w = Math.max(p.w, wide), h = p.h + 11, off = (w - p.w) >> 1, l = (w - wide) >> 1;
  return { w, h, at: (x, y) => {
    const c = x >= off && x < off + p.w && y < p.h ? p.at(x - off, y) : null; if (c) return c;
    const a = x - l, b = y - (h - 14); if (a < 0 || a >= wide || b < 0) return null;
    return a === 0 || a === wide - 1 || b === 0 || b === 13 ? VOID : b < 4 ? (b === 1 ? '#8a867d' : '#6a6865') : b === 4 ? JOINT : a < 3 ? '#6a6865' : (a * 7 + b * 3) % 11 === 0 ? '#3a3a3e' : '#4f4e52';
  } };
}
const LADY = () => onPlinth(folk('folk_market_woman')), PORTER = () => onPlinth(folk('folk_water_carrier')), SWEEP = () => onPlinth(folk('folk_sweeper')), MONK = () => drawing('world/cottage/statue.png', soot);
/* [the drawing, the tile of its foot x, y, turned round]: near the walks, where a party sees them */
const STANDS = () => { const F = FOUNTAIN(), L = LADY(), P = PORTER(), S = SWEEP(), M = MONK(), H = drawing('world/stead/wk_burned_house.png', coal), D = drawing('world/homes/hm_sundial.png', soot), A = drawing('world/homes/hm_rose_arch.png', ember2), TR = drawing('world/homes/hm_topiary.png', coal);
  return [[H, 40.6, 25.6], [H, 16.8, 15.6, true], [A, 10.6, 4.2], [A, 29.4, 2.6], [M, 5.4, 23.6], [L, 8.6, 23.2], [L, 21.6, 26.6], [P, 24, 24.8], [S, 34.6, 26.4], [M, 38.2, 29], [P, 48, 22.2], [L, 53.4, 22], [M, 25.6, 2.9], [S, 33.4, 5], [P, 47, 1.9], [L, 51.4, 1.9], [M, 42.4, 3.9], [L, 7, 3.9], [S, 13.4, 3.8], [P, 20.4, 4.8], [F, 18.8, 27], [F, 50.8, 21.9], [F, 37.4, 6], [D, 45, 25.4], [D, 22.6, 5.6], [TR, 15.8, 27.4], [TR, 56.2, 25.6], [TR, 57.4, 5.4], [TR, 40.4, 5.6],
    [M, 26, 37.4], [L, 38, 37.6], [F, 31.6, 37.2], [S, 57, 34], [P, 3, 37.6], [drawing(TS + 'town_dead_oak.png', DEAD), 56, 39.2]]; };

/** The whole paint: { width, height, data }. */
export function paintGardens() {
  const { solid, sunk, w: W, h: H } = builtMasks(ROWS, { step: 4, seed: 3 }), out = farFrom(solid, W, H, 0), wall = farFrom(solid, W, H, 1), wet = farFrom(sunk, W, H, 1), bank = farFrom(sunk, W, H, 0), { rise, deep } = faces(solid, W, H);
  const data = Buffer.alloc(W * H * 4, 255), sheet = { data, w: W, h: H }, lee = new Uint8Array(W);
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const i = py * W + px; let c;
    lee[px] = sunk[i] ? (i >= W && solid[i - W] ? 1 : lee[px] && Math.min(200, lee[px] + 1)) : 0;
    if (sunk[i]) c = canalAt(px, py, bank[i], lee[px]);
    else if (!solid[i]) c = cell(px, py) === ':' ? terraceAt(px, py, wet[i], wall[i]) : floorAt(px, py, wall[i], wet[i]);
    else {
      const row = Math.round((py + rise[i]) / T), tall = rise[i] && Math.min(stands(px, row), Math.max(10, deep[i] * 0.7));
      if (rise[i] && rise[i] <= tall) c = wallAt(px, py, rise[i], tall);
      else if (out[i] < 11) { const s = sawn(px, py, 24, 24, 78); c = out[i] < 1.6 || out[i] > 9.6 || s.edge < 1 ? VOID : out[i] < 3.4 ? '#8a867d' : noise(px, py, 5, 79) > 0.7 ? '#6a6865' : '#4f4e52'; }   // the coping, from over it
      else if (rise[i] && rise[i] < tall + 5) c = VOID;
      else { c = bedAt(px, py); if (out[i] < 17) c = down(c); }
    }
    data.set(rgb(c), i * 4);
  }
  const inBeds = (x, y) => solid[y * W + x] === 1 && !(out[y * W + x] < 5);
  /* a figure, a fountain or a dead tree in the middle of every bed that has room for one */
  const F = FOUNTAIN(), figures = [LADY(), PORTER(), SWEEP(), MONK()], trees = [drawing(TS + 'town_dead_oak.png', DEAD), drawing('world/muster/mu_dead_hawthorn.png', coal), drawing(TS + 'town_crab_apple_young.png', DEAD)], put = [];
  for (let gy = 0; gy * BH < H + 20; gy++) for (let gx = 0; gx * BW < W; gx++) {
    const kind = Math.floor(hash2(gx, gy, 93) * 4), x = Math.round((gx + 0.5) * BW), y = Math.round(gy * BH - 20 + BH * 0.56), r = hash2(gx, gy, 111);
    const p = kind === 1 ? F : kind === 2 ? figures[Math.floor(r * 4)] : r > 0.72 ? trees[0] : r > 0.4 ? trees[1] : null;
    if (p) put.push([p, x, y + (kind === 1 ? 14 : 18), r > 0.5]);
  }
  const clear = (p, x, y) => { for (let b = 0; b < p.h; b += 3) for (let a = 0; a < p.w; a += 3) { const X = x - (p.w >> 1) + a, Y = y - p.h + b; if (p.at(a, b) && Y >= 0 && (X < 0 || X >= W || Y >= H || !solid[Y * W + X])) return false; } return true; };
  const own = STANDS().map(([p, x, y, turned]) => [p, Math.round(x * T), Math.round(y * T), turned]);
  for (const [p, x, y, turned] of put.filter(([p, x, y]) => clear(p, x, y) && !own.some(([q, a, b]) => Math.abs(a - x) < (p.w + q.w) / 2 && Math.abs(b - y) < 40)).concat(own).sort((a, b) => a[2] - b[2])) plant(sheet, p, x, y, { turned, solid: inBeds, shade: VOID });
  return { width: W, height: H, data };
}

/* the four that stand on the walks themselves, on steps that were blocked already */
const PIECES = () => [['ag_char_lady', LADY(), 'somebody turned to charcoal, on a plinth', 'townsfolk/folk_market_woman'], ['ag_char_porter', PORTER(), 'a water carrier turned to charcoal, on a plinth', 'townsfolk/folk_water_carrier'], ['ag_black_fountain', FOUNTAIN(), 'the garden\'s fountain, sooted and dry', 'homes/hm_stone_fountain'], ['ag_burnt_topiary', drawing('world/homes/hm_topiary.png', coal), 'a clipped tree in its pot, burned black', 'homes/hm_topiary']];

if (isMain(import.meta.url)) {
  const dir = join(ROOT, ART_DIR, 'gardens'), file = join(dir, 'ash_gardens_ground.png'), img = paintGardens();
  if (process.argv.includes('--check')) {
    const same = Buffer.compare(Buffer.from(decodePNG(readFileSync(file)).data), img.data) === 0;
    console.log(same ? '✓ ash-ground: the committed paint is this file\'s' : '✗ ash-ground: ash_gardens_ground.png is not what this file paints: run it, then build.mjs --set gardens');
    process.exit(same ? 0 : 1);
  }
  writeFileSync(file, encodePNG(img));
  for (const [id, p, what, of] of PIECES()) {
    const data = Buffer.alloc(p.w * p.h * 4);
    for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) { const c = p.at(x, y); if (c) data.set([...rgb(c), 255], (y * p.w + x) * 4); }
    writeFileSync(join(dir, id + '.png'), encodePNG({ width: p.w, height: p.h, data }));
    writeFileSync(join(dir, id + '.json'), JSON.stringify({ id, class: 'fixture', style: 's1', drawn: 'tools/world-art/ash-ground.mjs', of, material: 'native', source: id + '.png', frame: [p.w, p.h], anchor_px: [p.w >> 1, p.h - 1], footprint: [1, 1], anims: [{ name: 'idle', fps: 0, loop: false, dirs: { s: 1 } }], notes: 'The Ash Gardens: ' + what + '. The drawing of ' + of + ' in soot, by tools/world-art/ash-ground.mjs.' }, null, 2) + '\n');
  }
  console.log('ash-ground: ' + img.width + 'x' + img.height + ' painted');
}
