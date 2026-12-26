// ════════════════════════════════════════════════════════════════════════
// tools/world-art/tanyard-ground.mjs — THE TANYARDS' OWN GROUND (2026-12-26). It was one gray cobble between two flat browns.
//
//   the yards    what the tanners work behind their walls: square stone pits of liquor in blocks of six (oak brown, ochre, lime, a red dye), planks between them, hides
//                over their edges, drying frames in rows, and the sheds they boil and store in (STANDS)
//   the walls    boarding on a stone foot with hides pegged along it, or a low curb where the pits come right to the walk
//   the runoff   the river they empty the pits into: every color of them, in streaks that never mix, between piles
//   the rooms    wet dark cobble, a floor each (ROOMS): the Crossing's setts, the Soaking Pits' flags, the Bark Mill's yard, the Lime Yard's white boot-scuffs, the beaten
//                yard under the Drying Frames, and Brannock's, spotted with her tallow. A gutter of liquor runs beside the way, and it is quiet where the party fights (calm)
//
// Every pixel on hr-world-56-v2, nothing scaled. The walk (src/data/grounds/the_tanyards/grid.js) is not touched.
//   node tools/world-art/tanyard-ground.mjs           writes art/world/tanyards/the_tanyards_ground.png (then build.mjs --set tanyards)
//   node tools/world-art/tanyard-ground.mjs --check   the committed paint is this file's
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
import { way, calm, nearest, sawn, pick, builtMasks, cellOf } from './groundwork.mjs';
import GRID from '../../src/data/grounds/the_tanyards/grid.js';

const T = 32, ROWS = GRID.rows, cell = cellOf(ROWS);
const UP = { '#0b0a0c': '#17141a', '#17141a': '#231d1f', '#231d1f': '#2c2e33', '#2c2e33': '#3a3a3e', '#2f2723': '#3d2a1d', '#3a3a3e': '#4f4e52', '#4f4e52': '#6a6865', '#6a6865': '#8a867d', '#8a867d': '#aaa49a', '#2a1c14': '#3d2a1d', '#3d2a1d': '#553a26', '#553a26': '#6e4c30', '#6e4c30': '#8a6440', '#8a6440': '#a88457', '#4a2e18': '#7a4f26', '#7a4f26': '#a8743a', '#3e1216': '#5e1a1f', '#5e1a1f': '#8e1f1f' };
const LOW = { '#aaa49a': '#8a867d', '#8a867d': '#6a6865', '#6a6865': '#4f4e52', '#4f4e52': '#3a3a3e', '#3a3a3e': '#2c2e33', '#2c2e33': '#231d1f', '#2f2723': '#231d1f', '#231d1f': '#17141a', '#17141a': '#0b0a0c', '#a88457': '#8a6440', '#8a6440': '#6e4c30', '#6e4c30': '#553a26', '#553a26': '#3d2a1d', '#3d2a1d': '#2a1c14', '#2a1c14': '#17141a', '#a8743a': '#7a4f26', '#7a4f26': '#4a2e18', '#4a2e18': '#2a1c14', '#8e1f1f': '#5e1a1f', '#5e1a1f': '#3e1216', '#3e1216': '#17141a' };
const up = (c) => UP[c] || c, down = (c) => LOW[c] || c;

/* what is in a pit, dark to light: oak bark, ochre, lime, the red, and the one nobody has emptied */
const LIQUORS = [['#2a1c14', '#3d2a1d', '#553a26', '#6e4c30'], ['#2a1c14', '#4a2e18', '#4a2e18', '#7a4f26'], ['#3a3a3e', '#4f4e52', '#6a6865', '#8a867d'], ['#17141a', '#3e1216', '#3e1216', '#5e1a1f'], ['#0b0a0c', '#17141a', '#231d1f', '#3a3a3e']];
/** Liquor standing at a px: `edge` px from the pit's side, `lee` px down from its north side. */
function liquor(px, py, kind, edge, lee, seed) {
  const [t0, t1, t2, t3] = LIQUORS[kind], g = noise(px * 0.5, py * 1.4, 9, seed), scum = noise(px, py, 13, seed + 1);
  if (edge < 1.2 || lee < 5) return VOID;
  let c = lee < 9 ? t0 : g > 0.7 ? t2 : g < 0.3 ? t0 : t1;
  if (scum > 0.66) c = scum > 0.72 ? t3 : t2; else if (scum > 0.645) c = t0;
  return c;
}

/* in a gutter or a drain the same liquors run thin, in their other tones: tests/world-assets.mjs [wet] takes a floor for water where it wears the runoff's */
const THIN = [['#231d1f', '#3d2a1d', '#553a26'], ['#3d2a1d', '#553a26', '#6e4c30'], ['#4f4e52', '#6a6865', '#8a867d'], ['#17141a', '#17141a', '#5e1a1f'], ['#0b0a0c', '#17141a', '#231d1f']];
/* ── the floor ──────────────────────────────────────────────────────── */
const CROSSING = 0, SOAK = 1, MILL = 2, LIME = 3, FRAMES = 4, HERS = 5;
const DYES = [0, 3, 0, 4, 1, 0];   // what runs in the gutter past each room
function floorAt(px, py, wall, wet) {
  const { k, room } = calm(px, py), grain = noise(px, py, 6, 18), blot = noise(px, py, 15, 17), broad = noise(px, py, 78, 19), { d } = way(px, py), of = k > 0 ? room : nearest(px, py);
  /* cobble laid by hand, mud where it has sunk */
  const s = stone(px, py, 13, 10, 21, 3), p = hash2(s.id, 1, 22), mud = broad * 0.7 + blot * 0.3;
  let c = s.edge < 1.1 ? '#17141a' : pick(p, ['#2c2e33', '#3a3a3e', '#2c2e33', '#231d1f', '#3a3a3e']);
  if (s.edge >= 1.1 && s.edge < 2.4 && s.lit) c = up(c); else if (grain > 0.84) c = down(c);
  if (mud > 0.56) c = mud < 0.6 && grain > 0.5 ? '#2f2723' : grain > 0.8 ? '#3d2a1d' : grain > 0.22 ? '#2f2723' : '#231d1f';
  if (mud < 0.33 && blot < 0.42 && s.edge < 4) c = s.edge < 2.4 ? '#0b0a0c' : c === '#3a3a3e' ? '#4f4e52' : c;   // standing wet between the stones
  if (of === MILL && noise(px * 0.8, py, 34, 23) > 0.5 && k < 0.5) { const b = stone(px + (blot - 0.5) * 9, py, 8, 4, 24, 3), q = hash2(b.id, 1, 25); if (q > 0.36) c = b.edge < 0.8 ? '#231d1f' : q > 0.92 ? '#6e4c30' : q > 0.7 ? '#553a26' : '#3d2a1d'; }   // bark, trodden to chips
  if (of === LIME) { const w = noise(px, py, 42, 27) + (blot - 0.5) * 0.4; if (w > 0.66 && grain > 0.3) c = w > 0.76 ? '#6a6865' : '#4f4e52'; }
  /* the way: bigger setts, worn, and the gutter cut beside it */
  const w = d + (noise(px, py, 90, 16) - 0.5) * 8;
  if (w < 26 && k < 0.6) {
    const q = stone(px, py, 19, 14, 28, 3), r = hash2(q.id, 1, 29);
    c = q.edge < 1.1 ? '#17141a' : q.edge < 2.4 && q.lit ? '#4f4e52' : r > 0.7 ? '#2c2e33' : '#3a3a3e'; if (w > 21 && grain > 0.55) c = '#3d2a1d';
  } else if (w < 40 && k < 0.42) {
    const [t0, t1, t2] = THIN[DYES[of]], g = noise(px, py, 8, 30);
    c = w < 28 ? (noise(px, py, 20, 31) > 0.7 ? '#231d1f' : '#4f4e52') : w > 38 ? '#4f4e52' : w < 29.4 || w > 37 ? VOID : g > (DYES[of] === 3 ? 0.54 : 0.7) ? t2 : g > 0.36 ? t1 : t0;
    if (w >= 28 && w <= 38 && noise(px, py, 44, 32) > 0.72) c = grain > 0.5 ? '#2f2723' : '#231d1f';   // silted up
  }
  /* what was spilled: a stain in its own color, under the stones' own marks */
  const spill = noise(px, py, 38, 33) + (blot - 0.5) * 0.24; if (k < 0.46 && spill > 0.77 && s.edge > 1) c = LIQUORS[DYES[of]][0];
  /* where they fight */
  const pale = k - 0.36 - (blot - 0.5) * 0.6;
  if (pale > -0.14) {
    if (pale > 0.04) {
      const mid = '#3a3a3e', low = '#2c2e33', high = '#4f4e52'; let q = null;
      c = pale < 0.2 && grain > 0.64 ? low : mid;
      if (of === CROSSING) q = stone(px, py, 26, 19, 41, 4); else if (of === SOAK) q = sawn(px, py, 62, 46, 42); else if (of === HERS) q = sawn(px, py, 40, 40, 43); else if (of === LIME) q = stone(px, py, 34, 26, 44, 6);
      if (q) { if (q.edge < 1.1 && (blot > 0.34 || pale < 0.3)) c = low; else if (q.edge < 2.1 && q.lit && blot > 0.56 && pale < 0.6) c = high; }
      else if (Math.abs(noise(px * 0.6, py * 1.3, 30, 45) - 0.5) < 0.012) c = low;
      if (of === LIME) { const sc = noise(px * 1.4, py * 0.8, 17, 46); if (sc > 0.76 && grain > 0.42) c = high; }
      if (of === MILL && noise(px * 0.8, py * 1.6, 5, 47) > 0.86) c = '#3d2a1d';
      if (of === HERS && noise(px, py, 5, 48) > 0.9) c = noise(px, py, 5, 48) > 0.94 ? '#8a867d' : '#6a6865';
      if (hash2(px >> 1, py >> 1, 49) > 0.997) c = low;
    } else if (grain > (pale > -0.05 ? 0.3 : 0.56)) c = '#2c2e33';
  }
  if (wet < 5) c = wet < 1.6 ? VOID : '#231d1f'; else if (wet < 14 + blot * 12) c = down(c);
  if (wall < 3 + blot * 5) c = down(down(c)); else if (wall < 12 + blot * 12) c = down(c);
  return c;
}
/** The crossing: a deck of split oak on piles, wet through, the drain from the pits let into it. */
function deckAt(px, py, wet, wall) {
  const y = Math.floor(py / 11), v = py - y * 11, off = hash2(y, 1, 51) * 150, i = Math.floor((px + off) / 150), u = px + off - i * 150, p = hash2(i, y, 52), g = noise(px * 0.22, py * 2.2, 7, 53), blot = noise(px, py, 17, 54), stain = noise(px, py, 60, 55);
  if (wet < 6) return wet < 1.6 ? VOID : wet < 3 ? '#8a6440' : '#3d2a1d';
  if (v < 1 || u < 1.4) return VOID;
  let c = pick(p, ['#553a26', '#3d2a1d', '#553a26', '#4f4e52', '#3d2a1d']);
  if (v < 2.2) c = up(c); else if (v > 9.4) c = down(c); else if (g > 0.7) c = down(c); else if (g < 0.24) c = up(c);
  if ((u > 5 && u < 7.4 || u > 144 && u < 146.4) && v > 4 && v < 6.6) c = '#0b0a0c';   // its pegs
  if (stain > 0.64 && blot > 0.4) c = down(c);
  const x0 = px - 26.2 * T, x1 = px - 32.6 * T;   // two drains across it, with the pits' liquor in them
  for (const [x, k] of [[x0, 3], [x1, 1]]) if (x > -7 && x < 7 && py > 18.4 * T) return x < -5 || x > 5 ? '#17141a' : THIN[k][noise(px, py * 0.6, 8, 56) > (k === 3 ? 0.52 : 0.7) ? 2 : noise(px, py * 0.6, 8, 56) > 0.3 ? 1 : 0];
  return wall < 10 ? down(down(c)) : c;
}
/* ── the runoff ─────────────────────────────────────────────────────── */
/** `bank` px to the land, `slope` its fall: a streak keeps its own color all the way down. */
function runoffAt(px, py, bank, lee) {
  const slope = px < 24 * T ? 0.32 : -0.24, v = py - px * slope + (noise(px, py, 60, 61) - 0.5) * 30, g = noise(px * 0.18, v * 1.7, 9, 62), band = noise(px * 0.08, v, 30, 63) + (noise(px * 0.3, v * 1.4, 12, 64) - 0.5) * 0.2;
  if (bank < 2) return VOID;
  if (bank < 9) return bank < 7.4 ? (Math.floor((px + py) / 9) % 2 ? '#3d2a1d' : '#2a1c14') : VOID;   // the piles along it
  const k = band > 0.7 ? 3 : band > 0.6 ? 1 : band > 0.36 ? 0 : band > 0.27 ? 4 : 3, [t0, t1, t2, t3] = LIQUORS[k];
  let c = g > 0.8 ? t3 : g > 0.66 ? t2 : g > 0.4 ? t1 : t0;
  if (k === 3) c = g > 0.74 ? '#5e1a1f' : '#3e1216'; else if (k === 1) c = g > 0.6 ? '#7a4f26' : '#4a2e18';
  if (k === 0) c = { '#2a1c14': '#4a2e18', '#3d2a1d': '#2a1c14', '#553a26': '#4a2e18', '#6e4c30': '#7a4f26' }[c]; else if (k === 4) c = g > 0.62 ? '#4a2e18' : '#2a1c14';
  if (noise(px * 0.5, v * 1.3, 20, 65) > 0.79) c = noise(px, py, 5, 66) > 0.56 ? '#8a867d' : '#6a6865';   // froth
  if (lee > 0 && lee < 22) c = down(c);
  return c;
}

/* ── the walls and the yards behind ─────────────────────────────────── */
const TALL = 38;
/** What stands at x of a run: boarding, or a curb with the pits right behind it. */
const run = (px, row) => (noise(Math.round(px / 96) * 96, row * 50, 60, 71) > 0.6 ? 11 : TALL);
function wallAt(px, py, h, tall) {
  if (h < 1.6) return VOID;
  const grain = noise(px, py * 0.35, 5, 72);
  if (h <= 11) {   // the stone foot, or the curb
    const s = stone(px, h + 500, 15, 8, 73, 2), p = hash2(s.id, 1, 74);
    if (h > 9.4) return tall === 11 ? '#8a867d' : JOINT;
    return s.edge < 1 ? VOID : s.edge < 2 && s.lit ? '#6a6865' : p > 0.6 ? '#4f4e52' : '#3a3a3e';
  }
  if (h > tall - 5) return h > tall - 1.4 ? VOID : h > tall - 3 ? '#8a6440' : h > tall - 4 ? '#6e4c30' : VOID;   // its top rail
  const i = Math.floor(px / 9), u = px - i * 9, p = hash2(i, 1, 75), post = Math.floor(px / 90) * 90;
  if (px - post < 8) { const q = px - post; return q < 1 || q > 6.8 ? VOID : q < 3 ? '#6e4c30' : grain > 0.6 ? '#3d2a1d' : '#553a26'; }
  if (u < 1) return VOID;
  let c = pick(p, ['#3d2a1d', '#553a26', '#3d2a1d', '#2f2723', '#3a3a3e']); if (u < 2.2) c = up(c);
  if (grain > 0.74) c = down(c); if (h < 16) c = down(c);
  return c;
}
const PW = 58, PH = 50, LANE = 20;
/** The pits' own grid: blocks of three by two, planks between the blocks. */
function pitCell(px, py) {
  const bw = PW * 3 + LANE, bh = PH * 2 + LANE, bx = Math.floor(px / bw), by = Math.floor((py + 14) / bh), u = px - bx * bw, v = py + 14 - by * bh;
  return { bx, by, u, v, lane: u < LANE || v < LANE, i: Math.floor((u - LANE) / PW), j: Math.floor((v - LANE) / PH), a: (u - LANE) % PW, b: (v - LANE) % PH };
}
/* some blocks are no pits but the drying yard's beaten earth, where the frames stand */
const drying = (bx, by) => hash2(bx, by, 81) > 0.56;
function yardAt(px, py) {
  const q = pitCell(px, py), grain = noise(px, py, 6, 82), blot = noise(px, py, 15, 83);
  if (q.lane) {   // planks laid over the mud
    const across = q.u < LANE, t = across ? py : px, n = Math.floor(t / 10), r = t - n * 10, c = pick(hash2(n, q.bx * 7 + q.by + (across ? 50 : 0), 84), ['#3d2a1d', '#553a26', '#3d2a1d', '#2f2723']);
    return r < 1 ? VOID : r < 2.2 ? up(c) : noise(px * (across ? 0.3 : 2), py * (across ? 2 : 0.3), 6, 85) > 0.7 ? down(c) : c;
  }
  if (drying(q.bx, q.by)) { const s = stone(px, py, 13, 10, 86, 3); return blot > 0.56 && s.edge > 1.2 ? (s.lit && s.edge < 2.4 ? '#4f4e52' : '#2c2e33') : grain > 0.76 ? '#3d2a1d' : grain > 0.3 ? '#2f2723' : '#231d1f'; }
  /* a block is one step of the work, so most of it holds one liquor; some blocks are three great pits, some round vats */
  const kind0 = pick(hash2(q.bx, q.by, 80), [0, 1, 0, 2, 3, 0, 4, 1]), form = hash2(q.bx, q.by, 79), long = form > 0.68, round = form < 0.4, V = q.v - LANE, b = long ? V : q.b, tall = long ? PH * 2 : PH;
  const id = q.bx * 37 + q.by * 11 + q.i * 3 + (long ? 0 : q.j), kind = hash2(id, 1, 87) > 0.8 ? pick(hash2(id, 4, 87), [0, 4, 1, 2]) : kind0;
  const rim = round ? 24.5 - Math.hypot(q.a - PW / 2, b - tall / 2) : Math.min(q.a, b, PW - q.a, tall - b);
  if (rim < 0) return grain > 0.76 ? '#3a3a3e' : blot > 0.5 ? '#2c2e33' : '#231d1f';
  if (rim < 7) {
    if (round) { const at = Math.atan2(b - tall / 2, q.a - PW / 2) * 6.4, n = at - Math.floor(at); return rim < 1 || rim > 6 || n < 0.14 ? VOID : rim < 2.4 ? '#8a6440' : grain > 0.7 ? '#3d2a1d' : '#553a26'; }
    const s = sawn(px, py, 20, 25, 88), c = hash2(s.id, 1, 89) > 0.5 ? '#4f4e52' : '#3a3a3e'; return rim < 0.8 || rim > 6 || s.edge < 1 ? VOID : rim < 2.4 ? '#6a6865' : grain > 0.8 ? '#2c2e33' : c;
  }
  let c = liquor(px, py, kind, rim - 7, round ? b - (tall / 2 - Math.sqrt(Math.max(0, 17.5 ** 2 - (q.a - PW / 2) ** 2))) : b - 7, 90);
  /* a hide let down into it, a pole over it */
  const hx = q.a - PW / 2, hy = b - tall / 2; if (hash2(id, 2, 91) > 0.6 && Math.abs(hx) + noise(px, py, 7, 92) * 7 < 13 && Math.abs(hy) + noise(px, py, 6, 93) * 6 < 9) c = Math.abs(hx) < 1 ? LIQUORS[kind][0] : LIQUORS[kind][grain > 0.4 ? 3 : 2];
  if (!round && hash2(id, 3, 94) > 0.7) { const z = b - tall * 0.4 - hx * 0.2; if (Math.abs(z) < 2.6) c = Math.abs(z) > 1.7 ? VOID : z < 0 ? '#8a6440' : '#553a26'; }
  return c;
}

/* ── what stands in the yards ───────────────────────────────────────── */
/* in the shade: a tone or two down, so nothing round a fight is brighter than the fight */
const SHADE = { '#e6dcbc': '#aaa49a', '#c9bfa0': '#8a867d', '#c4ccd2': '#8a867d', '#c8e6e0': '#8a867d', '#aaa49a': '#8a867d', '#8a867d': '#6a6865', '#6a6865': '#4f4e52', '#c49a5c': '#a88457', '#a88457': '#8a6440', '#8a6440': '#6e4c30', '#6e4c30': '#553a26', '#cfa25c': '#a8743a', '#a8743a': '#7a4f26', '#7a4f26': '#553a26', '#8a9aa8': '#6e727a', '#969aa1': '#6e727a', '#dcae86': '#a88457', '#b5835f': '#8a6440', '#73944c': '#4a5a2a', '#557a3e': '#2c4a2c', '#3d6234': '#1f3322' };
const TY = 'world/tanyards/', art = (f, hues = SHADE, box) => drawing(f + '.png', hues, box);
const FR = art(TY + 'ty_drying_frames'), PELT = art('world/glade/mg_pelt_rack');
const STANDS = () => { const BOIL = art('world/saltings/salt_boiling_shed'), BARREL = art('world/townside/town_barrels'), FIRE = art('world/townside/town_firewood'), STACK = art(TY + 'ty_hide_stack'), VAT = art(TY + 'ty_dye_tub'), HEAP = art(TY + 'ty_bark_heap');
  return [[BOIL, 42, 13.6], [BOIL, 22.6, 16.6], [BOIL, 46.6, 26.4, true],
    [FR, 5, 3.6], [FR, 12.6, 3.7], [FR, 19, 3.7], [FR, 34.6, 3.2], [FR, 40.6, 3.4], [FR, 51.4, 22.3], [FR, 7, 24.6], [FR, 46.6, 38.4], [FR, 57.4, 28.6],
    [PELT, 29.4, 2.8], [PELT, 25, 3], [PELT, 56.4, 5], [PELT, 58.2, 8], [PELT, 3.6, 7.4], [PELT, 21.6, 26.4], [PELT, 11.2, 25.4],
    [BARREL, 13.2, 26.7], [BARREL, 44.8, 25.4], [BARREL, 18.8, 38], [FIRE, 38.8, 13.4], [STACK, 14.2, 13.2], [VAT, 22.6, 27.8], [VAT, 47, 2.6], [HEAP, 36.6, 12.6], [HEAP, 52, 34.6]]; };
/** A drying loft over a workshop: a shingled roof, slats under it with hides hung behind them to the wind, a stone foot and a wide door. (x, y) its foot's middle, `w` its width. */
function loft({ data, w: W, h: H }, ok, x, y, w, seed) {
  const roof = 46, face = 40, x0 = x - (w >> 1);
  for (let b = -roof - face; b < 5; b++) for (let a = -5; a < w + 5; a++) {
    const X = x0 + a, Y = y + b; if (X < 0 || Y < 0 || X >= W || Y >= H || !ok(X, Y)) continue;
    const g = noise(X, Y * 0.4, 5, seed), v = b + face; let c = null;
    if (b >= 0) { if (a > 0 && a < w) c = b < 3 ? VOID : '#17141a'; }
    else if (v < 0) {   // the roof: the ridge a third of the way down, the far slope darker
      const row = Math.floor((v + roof) / 7), in7 = (v + roof) % 7, at = a + (row % 2) * 6 + 600, n = Math.floor(at / 12), far = v < -roof + 14;
      if (a < -4 || a > w + 3 || v === -roof || v > -2) c = VOID;
      else if (v > -roof + 13 && v < -roof + 17) c = v < -roof + 15 ? '#8a867d' : '#4f4e52';
      else { c = in7 < 1 || at % 12 < 1 ? '#17141a' : pick(hash2(n, row, seed + 1), ['#3a3a3e', '#4f4e52', '#3d2a1d', '#3a3a3e', '#2c2e33', '#4f4e52']); if (in7 > 0 && in7 < 2.2) c = up(c); if (far) c = down(c); if (noise(X, Y, 22, seed + 2) > 0.7) c = down(c); }
    } else if (a >= 0 && a < w) {
      const bay = Math.floor(a / 32), u = a % 32, door = bay === (w >> 5) - 2;
      if (a < 1 || a > w - 2) c = VOID; else if (u < 4 || a > w - 5) c = u < 1 ? VOID : u < 2.4 ? '#8a6440' : '#553a26';
      else if (v < 5) c = v < 4 ? '#231d1f' : VOID;
      else if (door) c = u < 6 || u > 30 ? VOID : u === 17 ? VOID : v < 8 ? '#231d1f' : (v > 13 && v < 16 || v > 30 && v < 33) ? '#6e4c30' : u % 6 === 0 ? '#2a1c14' : g > 0.6 ? '#3d2a1d' : '#553a26';
      else if (v < 27) { const k = hash2(bay, 1, seed + 3), hide = Math.abs(u - 17) < 9 - Math.abs(v - 15) * 0.25 + noise(X, Y, 4, seed + 4) * 3 - (v > 10 && v < 20 ? 2 : 0); c = u % 7 < 2 ? (u % 7 < 1 ? '#6e4c30' : '#3d2a1d') : hide ? (k > 0.66 ? '#6a6865' : k > 0.33 ? '#7a4f26' : '#553a26') : VOID; }
      else if (v < 30) c = v < 28 ? '#8a6440' : VOID;
      else { const s = stone(X, Y, 13, 7, seed + 5, 2); c = s.edge < 1 ? VOID : s.lit && s.edge < 2 ? '#6a6865' : '#3a3a3e'; }
    }
    if (c) data.set(rgb(c), (Y * W + X) * 4);
  }
}
/* [the middle of its foot in tiles, its width in px] */
const LOFTS = Object.freeze([[17.4, 27.2, 164], [41, 26, 196], [55.8, 37.2, 164], [5.4, 38.6, 196], [38, 5.6, 132], [21.6, 13.6, 132], [27, 39.4, 196], [6.6, 21.4, 132]]);

/** The whole paint: { width, height, data }. */
export function paintTanyards() {
  const { solid, sunk, w: W, h: H } = builtMasks(ROWS, { step: 4, seed: 7 }), out = farFrom(solid, W, H, 0), wall = farFrom(solid, W, H, 1), wet = farFrom(sunk, W, H, 1), bank = farFrom(sunk, W, H, 0), { rise, deep } = faces(solid, W, H);
  const data = Buffer.alloc(W * H * 4, 255), sheet = { data, w: W, h: H }, lee = new Uint8Array(W), front = new Uint8Array(W * H);
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const i = py * W + px; let c;
    lee[px] = sunk[i] ? (i >= W && solid[i - W] ? 1 : lee[px] && Math.min(200, lee[px] + 1)) : 0;
    if (sunk[i]) c = runoffAt(px, py, bank[i], lee[px]);
    else if (!solid[i]) c = cell(px, py) === ':' ? deckAt(px, py, wet[i], wall[i]) : floorAt(px, py, wall[i], wet[i]);
    else {
      const row = Math.round((py + rise[i]) / T), tall = rise[i] && Math.min(run(px, row), Math.max(11, deep[i] * 0.72));
      if (rise[i] && rise[i] <= tall) { c = wallAt(px, py, rise[i], tall); front[i] = 1; }
      else if (out[i] < 9) { const s = sawn(px, py, 26, 26, 78); c = out[i] < 1.6 || out[i] > 7.6 || s.edge < 1 ? VOID : out[i] < 3.2 ? '#6e4c30' : noise(px, py, 5, 79) > 0.66 ? '#3d2a1d' : '#553a26'; }   // the top of the boarding, from over it
      else if (rise[i] && rise[i] < tall + 5) c = VOID;
      else { c = yardAt(px, py); if (out[i] < 15) c = down(c); }
    }
    data.set(rgb(c), i * 4);
  }
  const inYard = (x, y) => solid[y * W + x] === 1 && out[y * W + x] >= 5;
  /* a frame or a rack on every block of drying ground that has room */
  const bw = PW * 3 + LANE, bh = PH * 2 + LANE, put = [];
  for (let by = 0; by * bh < H + 14; by++) for (let bx = 0; bx * bw < W; bx++) { if (!drying(bx, by)) continue; const x = Math.round(bx * bw + LANE + PW * 0.95), y = by * bh - 14 + bh - 8; put.push([FR, x, y], [PELT, x + 88, y - 4 - Math.round(hash2(bx, by, 95) * 26)]); }
  const clear = (p, x, y) => { for (let b = 0; b < p.h; b += 3) for (let a = 0; a < p.w; a += 3) { const X = x - (p.w >> 1) + a, Y = y - p.h + b; if (p.at(a, b) && Y >= 0 && (X < 0 || X >= W || Y >= H || !solid[Y * W + X] || front[Y * W + X])) return false; } return true; };
  const own = STANDS().map(([p, x, y, turned]) => [p, Math.round(x * T), Math.round(y * T), turned]);
  /* the hides first: a shed stands in front of a wall, never behind it */
  const skins = [0, 1, 2, 3].map((n) => art(TY + 'ty_drying_frames', SHADE, [[12, 19, 18, 38], [31, 19, 18, 38], [51, 19, 18, 38], [71, 19, 22, 38]][n]));
  for (let n = 0; n * 46 < W; n++) for (let y = 40; y < H - 2; y++) {   // pegged along the boarding, a gap where one has been taken down
    const x = n * 46 + 14 + Math.round(hash2(n, y >> 5, 96) * 16), i = y * W + x;
    if (solid[i] && !solid[i + W] && !sunk[i + W] && deep[i] > 60 && hash2(n, y >> 5, 97) > 0.3 && [-10, 0, 10].every((d) => run(x + d, Math.round((y + 1) / T)) === TALL)) plant(sheet, skins[Math.floor(hash2(n, y >> 5, 98) * 4)], x, y - 1, { solid: (a, b) => solid[b * W + a] === 1 });
  }
  LOFTS.forEach(([x, y, w], n) => loft(sheet, inYard, Math.round(x * T), Math.round(y * T), w, 100 + n * 7));
  const roofed = (p, x, y) => LOFTS.some(([a, b, w]) => Math.abs(a * T - x) < (p.w + w) / 2 + 6 && y > b * T - 92 && y - p.h < b * T + 6);
  for (const [p, x, y, turned] of put.filter(([p, x, y]) => clear(p, x, y) && !roofed(p, x, y) && !own.some(([q, a, b]) => Math.abs(a - x) < (p.w + q.w) / 2 && b - q.h < y && y - p.h < b)).concat(own).sort((a, b) => a[2] - b[2])) plant(sheet, p, x, y, { turned, solid: inYard, shade: p === FR || p === PELT ? null : VOID });
  return { width: W, height: H, data };
}

if (isMain(import.meta.url)) {
  const file = join(ROOT, ART_DIR, 'tanyards', 'the_tanyards_ground.png'), img = paintTanyards();
  if (process.argv.includes('--check')) {
    const same = Buffer.compare(Buffer.from(decodePNG(readFileSync(file)).data), img.data) === 0;
    console.log(same ? '✓ tanyard-ground: the committed paint is this file\'s' : '✗ tanyard-ground: the_tanyards_ground.png is not what this file paints: run it, then build.mjs --set tanyards');
    process.exit(same ? 0 : 1);
  }
  writeFileSync(file, encodePNG(img));
  console.log('tanyard-ground: ' + img.width + 'x' + img.height + ' painted');
}
