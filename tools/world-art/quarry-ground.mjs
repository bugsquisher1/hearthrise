// ════════════════════════════════════════════════════════════════════════
// tools/world-art/quarry-ground.mjs — BELLSTONE CUT'S OWN GROUND (2026-12-26). It was one gray wall of brick round one gray floor.
//
//   the benches  the hill cut down in steps, each a face of sawn courses with the drill lines still in it: the gray bellstone at the foot, the brown rock they had to
//                take off it above, heath and pines on what was never cut. Ladders, a second crane, stacked blocks and the Banded Company's cloth on them (STANDS)
//   the pit      still, green-blue and deep: the drowned benches go down under it, a crane and a wagon with them, and the causeway of sawn blocks crosses it
//   the rooms    a floor each (ROOMS): the mouth's trodden earth, the sawn floor under the wagon, the Treadwheel's lifting floor, the far bank's silt, the Ledges' bare
//                bedrock and Brill's camp. Pale and quiet where the party fights (CALM), with the sockets blocks were lifted from and half-cut hearthstones round them
//   the way      the sledge road: earth over log rollers, from the quarry's mouth to the top of the cut
//
// Every pixel on hr-world-56-v2, nothing scaled. The walk (src/data/grounds/bellstone_cut/grid.js) is not touched.
//   node tools/world-art/quarry-ground.mjs           writes art/world/quarry/bellstone_cut_ground.png (then build.mjs --set quarry)
//   node tools/world-art/quarry-ground.mjs --check   the committed paint is this file's
// mutant-anchors: none — an import tool; tests/world-assets.mjs judges what it writes
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isMain } from '../../tests/_is-main.mjs';
import { decodePNG, encodePNG } from './png.mjs';
import { ROOT, ART_DIR } from './build.mjs';
import { hash2, noise } from './ground-finish.mjs';
import { rgb, stone, DOWN, VOID, JOINT } from './stonework.mjs';
import { farFrom, faces } from './cavework.mjs';
import { drawing, turf, sow, plant } from './woodwork.mjs';
import GRID from '../../src/data/grounds/bellstone_cut/grid.js';

const T = 32, ROWS = GRID.rows, GW = ROWS[0].length, GH = ROWS.length, W = GW * T, H = GH * T;
const cell = (px, py) => ROWS[Math.max(0, Math.min(GH - 1, Math.floor(py / T)))][Math.max(0, Math.min(GW - 1, Math.floor(px / T)))];
const clamp = (v) => Math.max(0, Math.min(1, v)), pick = (p, list) => list[Math.min(list.length - 1, Math.floor(p * list.length))];

const UP = { '#0b0a0c': '#17141a', '#17141a': '#231d1f', '#231d1f': '#2c2e33', '#2c2e33': '#3a3a3e', '#2f2723': '#3d2a1d', '#3a3a3e': '#4f4e52', '#4f4e52': '#6a6865', '#6a6865': '#8a867d', '#8a867d': '#aaa49a', '#3d2a1d': '#553a26', '#553a26': '#6e4c30', '#6e4c30': '#8a6440', '#8a6440': '#a88457' };
const LOW = { ...DOWN, '#aaa49a': '#8a867d', '#8a867d': '#6a6865', '#a88457': '#8a6440', '#8a6440': '#6e4c30', '#17141a': '#0b0a0c', '#6b7a38': '#4a5a2a', '#4a5a2a': '#2c4a2c', '#557a3e': '#3d6234', '#3d6234': '#2c4a2c', '#2c4a2c': '#1f3322', '#1f3322': '#16241a', '#86b4b4': '#4f7a80', '#4f7a80': '#2e4a52', '#2e4a52': '#16241a' };
const up = (c) => UP[c] || c, down = (c) => LOW[c] || c;

/* the sledge road, in tiles: in at the mouth, past the wagon to the Treadwheel; over the causeway to the far bank, and on to the Ledges and to Brill's camp */
const ROADS = [[[-1, 30], [5, 30.2], [11, 31.4], [18, 31.4], [26, 30.4], [34, 30.6], [40, 31.2], [46, 30], [49.4, 29.4]], [[27.6, 30], [28.4, 25], [29, 21], [29.2, 16], [29.4, 11.4], [27.4, 8.6], [20, 8.2], [13, 7.8]], [[29.4, 11.4], [34, 9.8], [40, 8.6], [44, 7.6], [47.4, 7.4]]];
const SEGS = ROADS.flatMap((w) => { let s = 0; return w.slice(1).map((b, i) => { const a = w[i], at = s; s += Math.hypot(b[0] - a[0], b[1] - a[1]) * T; return [a, b, at]; }); });
/** How far a px is from the road's middle and how far along the road it lies. */
function way(px, py) {
  let d = 999, along = 0;
  for (const [[ax, ay], [bx, by], at] of SEGS) {
    const dx = (bx - ax) * T, dy = (by - ay) * T, n = dx * dx + dy * dy, t = clamp(((px - ax * T) * dx + (py - ay * T) * dy) / n), q = Math.hypot(px - ax * T - dx * t, py - ay * T - dy * t);
    if (q < d) { d = q; along = at + t * Math.sqrt(n); }
  }
  return { d, along };
}
/* where a party fights: [the middle x, y, half width, half height] in tiles, and its floor */
const CALM = Object.freeze([[10.4, 31.4, 5.4, 3.2, 'mouth'], [28.4, 30.4, 5.2, 3.2, 'wagon'], [49.4, 29.4, 5, 3.2, 'wheel'], [29.4, 9.3, 5, 3, 'bank'], [48.4, 7.4, 5.4, 3, 'ledges'], [15.4, 8.2, 5, 2.8, 'camp']]);
function calm(px, py) {
  const ragged = (noise(px, py, 104, 11) - 0.5) * 0.8 + (noise(px, py, 38, 12) - 0.5) * 0.34;
  let k = 0, room = null;
  for (const [x, y, a, b, of] of CALM) { const r = Math.hypot((px / T - x) / a, (py / T - y) / b), v = 1.36 - r + ragged * Math.min(1, r); if (v > k) { k = v; room = of; } }
  return { k: clamp(k * 1.6), room };
}
/* each room's floor worn pale: its middle tone, the one under it, the one over it, and how its stone is cut: [slab w, h] */
const ROOMS = Object.freeze({
  mouth: ['#8a6440', '#6e4c30', '#a88457', null], wagon: ['#6a6865', '#4f4e52', '#8a867d', [92, 58]], wheel: ['#6a6865', '#4f4e52', '#8a867d', [58, 58]],
  bank: ['#8a6440', '#6e4c30', '#a88457', null], ledges: ['#6a6865', '#4f4e52', '#8a867d', [128, 34]], camp: ['#6a6865', '#4f4e52', '#8a867d', [76, 44]],
});

/** Sawn stone in courses: { edge: px to the nearest joint, id, lit: on its upper or left rim, u, v }. */
function sawn(px, py, w, h, seed, off = 0.5) {
  const j = Math.floor(py / h), at = px + hash2(j, 1, seed) * w * 2 * off, i0 = Math.floor(at / w), cut = (i) => (i + (hash2(i, j, seed + 1) - 0.5) * 0.5) * w;
  let i = i0; if (at < cut(i)) i--; else if (at >= cut(i + 1)) i++;
  const a = at - cut(i), b = cut(i + 1) - at, v = py - j * h, c = h - v;
  return { edge: Math.min(a, b, v, c), id: i * 137 + j, lit: Math.min(a, v) < Math.min(b, c), u: a, v, w: a + b, h };
}

/* the sockets blocks were lifted out of, and the hearthstones they stopped cutting: [x, y, w, h] and [x, y, across] in tiles. Clear of every fight, along the walls */
const SOCKETS = Object.freeze([[20.3, 28.3, 2.4, 1.3], [32.2, 32.5, 2, 1.2], [44.6, 33.1, 2.6, 1.5], [52.2, 32.6, 2.2, 1.2], [44.2, 9.4, 1.8, 0.9], [52, 24.6, 2.2, 1.1], [19.4, 9.2, 1.6, 1.1], [37.2, 29.6, 2, 1], [22.2, 6.6, 2, 1.1], [7.4, 6.3, 1.8, 1]]);
const HEARTHS = Object.freeze([[22, 31.7, 1.9], [24.6, 34, 1.8], [46.2, 25.7, 1.9], [54.3, 28.4, 1.8], [42.2, 34.2, 2.1], [36.7, 13, 1.6], [11.2, 6.9, 1.7], [48.6, 34.6, 1.8]]);
function workings(px, py) {
  for (const [x, y, w, h] of SOCKETS) {
    const a = px - x * T, b = py - y * T, W2 = w * T, H2 = h * T; if (a < 0 || b < 0 || a >= W2 || b >= H2) continue;
    if (b < 2 || a < 2) return b < 1 || a < 1 ? '#8a867d' : VOID;
    if (b < 13) return b < 4 ? JOINT : (Math.floor(a) % 9 < 1 ? JOINT : Math.floor(a) % 9 < 2 ? '#4f4e52' : '#2c2e33');   // the back of the hole, its drill lines
    if (a < 7) return '#231d1f';
    if (b > H2 - 2 || a > W2 - 2) return '#8a867d';
    return noise(px, py, 6, 131) > 0.62 ? '#4f4e52' : noise(px, py, 14, 132) > 0.5 ? '#3a3a3e' : '#2f2723';
  }
  for (const [x, y, across] of HEARTHS) {
    const dx = px - x * T, dy = (py - y * T) * 1.22, r = Math.hypot(dx, dy), R = across * T / 2, light = -(dx * 0.6 + dy * 0.8) / Math.max(1, r);
    if (r > R + 6) continue;
    if (r > R) return light > 0.1 ? VOID : r > R + 4 ? '#6a6865' : JOINT;   // the trench cut round it
    if (r > R - 2) return light > 0.2 ? '#aaa49a' : light > -0.3 ? '#8a867d' : '#4f4e52';
    if (Math.abs(r - R * 0.62) < 0.9) return light > 0 ? '#4f4e52' : '#8a867d';
    if (r < 3.4) return r < 2.2 ? VOID : '#4f4e52';
    return Math.floor(r) % 5 === 0 && noise(px, py, 7, 133) > 0.5 ? '#6a6865' : hash2(Math.floor(x), Math.floor(y), 134) > 0.5 && Math.abs(dx * 0.5 - dy + noise(px, py, 8, 135) * 7 - 3) < 1 ? '#3a3a3e' : '#7b';
  }
  return null;
}

/* ── the floor of the cut ───────────────────────────────────────────── */
function floorAt(px, py, wall, wet) {
  const { k, room } = calm(px, py), grain = noise(px, py, 6, 18), blot = noise(px, py, 15, 17), broad = noise(px, py, 84, 19), { d, along } = way(px, py);
  /* bare rock where the saws stopped, stone dust and earth over the rest of it */
  const s = sawn(px, py, 54, 32, 21), p = hash2(s.id, 1, 22), bare = broad * 0.72 + blot * 0.28 + (px > 19 * T ? 0.08 : -0.12);
  let c;
  if (bare > 0.5) {
    c = s.edge < 1 ? '#231d1f' : s.edge < 2.2 ? (s.lit ? '#6a6865' : '#3a3a3e') : pick(p, ['#4f4e52', '#3a3a3e', '#4f4e52', '#4a4d54', '#4f4e52']);
    if (s.edge >= 2.2) { if (p > 0.7 && (px + Math.floor(py / 2)) % 6 === 0 && grain > 0.4) c = down(c); else if (grain > 0.8) c = up(c); else if (grain < 0.14) c = down(c); }
    if (bare < 0.54 && grain > 0.42) c = '#553a26';
  } else c = broad > 0.52 ? (grain > 0.82 ? '#8a6440' : '#6e4c30') : grain > 0.76 ? '#6e4c30' : grain < 0.16 ? '#3d2a1d' : '#553a26';
  /* pale dust the saws threw, in drifts */
  const drift = noise(px, py, 50, 31) + (blot - 0.5) * 0.3; if (drift > 0.66 && grain > 0.26) c = drift > 0.72 && grain > 0.6 ? '#8a867d' : '#6a6865';
  const work = k < 0.62 && workings(px, py);
  /* the sledge road: earth, the log rollers still in it where it isn't worn away, and the runners' two grooves */
  const w = d + (noise(px, py, 60, 16) - 0.45) * 22 + (blot - 0.5) * 9;
  if (w < 24 && k < 0.5) {
    c = grain > 0.84 ? '#8a6440' : grain > 0.16 ? '#6e4c30' : '#553a26';
    const n = Math.floor(along / 17), t = along - n * 17, long = 15 + hash2(n, 1, 24) * 8;
    if (d < long && hash2(n, 2, 24) > 0.2 && noise(px, py, 40, 25) > 0.3) { if (t < 7) c = t < 1 || t >= 6 || d > long - 1.4 ? '#231d1f' : t < 2.6 ? '#8a6440' : t < 4.6 ? '#553a26' : '#3d2a1d'; }
    if (Math.abs(d - 9 + (noise(px, py, 30, 34) - 0.5) * 3) < 1.6) c = down(down(c));
  } else if (w < 30 && k < 0.5 && grain > 0.45) c = '#553a26';
  /* where they fight */
  const pale = k - 0.36 - (blot - 0.5) * 0.6;
  if (pale > -0.16 && room) {
    const [mid, low, high, cut] = ROOMS[room];
    if (pale > 0.04) {
      c = pale < 0.2 && grain > 0.62 ? low : mid;
      if (cut) { const q = sawn(px, py, cut[0], cut[1], 41), t = hash2(q.id, 1, 42); if (q.edge < 1) c = low; else if (q.edge < 2 && q.lit && pale < 0.5 && blot > 0.42) c = high; else if (t > 0.72 && Math.floor(px + py) % 11 === 0 && grain > 0.5 && pale < 0.5) c = low; }
      else { const q = stone(px, py * 1.3, 62, 42, 43, 14); if (q.edge < 1.1 && noise(px, py, 24, 44) > 0.42) c = low; else if (grain > 0.92) c = high; }
      if (hash2(px >> 1, py >> 1, 46) > 0.9968) c = low;
    } else if (grain > (pale > -0.06 ? 0.3 : 0.56)) c = low;
  }
  if (work && wall > 7) c = work === '#7b' ? (grain > 0.74 ? '#6a6865' : '#8a867d') : work;
  /* chips and spalls off the faces, along their feet */
  if (wall < 4 + noise(px, py, 34, 36) * 26 && noise(px, py, 30, 37) > 0.42) {
    const r = stone(px, py, 12, 9, 38, 2), q = hash2(r.id, 1, 39);
    if (q > 0.34) return r.edge < 1.1 ? JOINT : r.lit ? (q > 0.6 ? '#8a867d' : '#6a6865') : q > 0.84 ? '#6e4c30' : q > 0.6 ? '#4f4e52' : '#3a3a3e';
  }
  /* the pit's edge: silt and moss, dark but dry */
  if (wet < 2.4) c = '#2f2723'; else if (wet < 9 + blot * 10) c = grain > 0.62 ? '#4a5a2a' : grain > 0.3 ? '#3d2a1d' : '#2f2723'; else if (wet < 20 + blot * 16 && k < 0.4) c = grain > 0.7 ? '#4a5a2a' : down(c);
  if (wall < 3 + blot * 8) c = down(down(c)); else if (wall < 11 + blot * 11) c = down(c);
  return c;
}
/** The causeway: blocks laid across the pit, moss in the joints, worn along the middle. */
function causewayAt(px, py, wet, wall) {
  const s = sawn(px, py, 52, 34, 51), p = hash2(s.id, 1, 52), grain = noise(px, py, 6, 53), blot = noise(px, py, 17, 54), { d } = way(px, py), worn = d + (blot - 0.5) * 34;
  if (wet < 4) return wet < 1.6 ? VOID : '#2f2723';
  if (s.edge < 1.6) return worn < 40 ? '#231d1f' : grain > 0.5 ? '#2c4a2c' : VOID;
  let c = pick(p, ['#4f4e52', '#6a6865', '#4f4e52', '#6a6865', '#4a4d54']);
  if (s.edge < 3.4) c = s.lit ? '#8a867d' : '#3a3a3e';
  else if (worn < 34 && grain > 0.2) c = grain > 0.86 ? '#8a867d' : '#6a6865';
  else if (p > 0.62 && s.v < s.h * 0.5 && Math.floor(s.u) % 9 < 1) c = '#3a3a3e';
  else if (grain > 0.8) c = down(c);
  const moss = 44 - wet + (noise(px, py, 30, 55) - 0.5) * 60; if (moss > 16 && worn > 26 && grain > 0.44) c = grain > 0.72 ? '#4a5a2a' : '#2c4a2c';
  return wall < 12 ? down(c) : c;
}

/* ── the pit ────────────────────────────────────────────────────────── */
/** Still water over drowned benches: `bank` px to the nearest land, `step` the same snapped to the blocks under it, `lee` px down from the face over it. */
function pitAt(px, py, bank, step, lee) {
  const s = sawn(px, py, 46, 26, 61), g = noise(px * 0.16, py * 1.6, 9, 62), f = noise(px * 0.3, py * 1.2, 22, 63), grain = noise(px, py, 5, 64);
  if (bank < 2) return VOID;
  let c = step < 20 ? '#4f7a80' : step < 46 ? '#2e4a52' : step < 84 ? '#1a2c44' : '#16241a';
  if (step < 20) c = s.edge < 1 ? '#2e4a52' : s.edge < 2.2 && s.lit ? '#86b4b4' : c; else if (step < 46) c = s.edge < 1 ? '#1a2c44' : s.edge < 2 && s.lit ? '#4f7a80' : c; else if (step < 84 && s.edge < 1.4 && s.lit && grain > 0.4) c = '#2e4a52';
  if (step < 46 && grain > 0.78) c = step < 20 ? '#2e4a52' : '#1a2c44';
  if (bank < 4) return '#86b4b4';
  if (lee > 0 && lee < 30 + f * 16) c = { '#86b4b4': '#4f7a80', '#4f7a80': '#2e4a52', '#2e4a52': '#1a2c44', '#1a2c44': '#16241a' }[c] || c;   // the face over it, in it
  if (g > 0.8 && f > 0.48) c = step < 46 ? '#86b4b4' : '#4f7a80'; else if (g > 0.76 && f > 0.44) c = step < 46 ? '#4f7a80' : '#2e4a52';
  return c;
}

/* ── the benches ────────────────────────────────────────────────────── */
/* each step of the hill: its stone dark to light, and what its ledge is */
const STRATA = [null,
  { tone: ['#4f4e52', '#6a6865', '#4f4e52', '#6a6865', '#3a3a3e'], lip: '#aaa49a', under: '#8a867d', tall: 47 },
  { tone: ['#553a26', '#4f4e52', '#6e4c30', '#4f4e52', '#553a26'], lip: '#a88457', under: '#8a6440', tall: 40 },
  { tone: ['#3d2a1d', '#553a26', '#3d2a1d', '#4a2e18', '#553a26'], lip: '#8a6440', under: '#6e4c30', tall: 34 }];
/** The face of step `n`, `h` px up from its foot; null above its lip. `left`, `right`: px to where the face ends. */
function faceAt(px, py, h, n, deep, left, right) {
  const { tone, lip, under, tall: full } = STRATA[n], tall = Math.min(full, Math.max(12, deep * 0.72));
  if (h > tall) return null;
  if (h < 2.2) return VOID;
  const chip = noise(px, 0, 7, 70 + n) > 0.72 ? 1 : 0;
  if (h > tall - 3 - chip) return h > tall - 1.6 - chip ? lip : under;
  if (right < 2) return VOID;
  const s = sawn(px, tall - h + 200 * n, n === 1 ? 50 : 38, n === 1 ? 22 : 17, 72 + n), p = hash2(s.id, 1, 76), grain = noise(px, py, 5, 77), streak = noise(px, py * 0.12, 7, 78);
  if (s.edge < 1) return h < 14 ? VOID : JOINT;
  let c = pick(p, tone);
  if (s.edge < 2.2) c = s.lit ? up(c) : down(c);
  else if (p > 0.44 && s.v < s.h * (0.55 + p * 0.45) && Math.floor(s.u) % 8 < 2 && n < 3) c = Math.floor(s.u) % 8 < 1 ? down(down(c)) : up(c);   // half of every drill hole stays in the face
  else if (grain > 0.8) c = up(c); else if (grain < 0.16) c = down(c);
  if (streak > 0.74 && h < tall - 5 - noise(px, 1, 5, 79) * 12) c = n === 1 && streak > 0.8 ? '#6e4c30' : down(c);   // rust and rain down it
  if (left < 3) c = up(c); else if (right < 8) c = down(c);
  if (h < 8 + noise(px, 2, 9, 80) * 6) c = down(down(c)); else if (h < 18) c = down(c);
  return c;
}
/** A ledge: step `n` from above. `foot` px below the next step's face, `east` px right of it, `rim` px to this step's own edge, `out` px to the open ground. */
function ledgeAt(px, py, n, foot, east, rim, out) {
  const s = sawn(px, py, 44, 30, 85 + n), p = hash2(s.id, 1, 86), grain = noise(px, py, 6, 87), blot = noise(px, py, 15, 88), green = noise(px, py, 46, 89) + (blot - 0.5) * 0.3 + (n - 1) * 0.1 + Math.min(0.12, rim / 300);
  let c = n === 1 ? pick(p, ['#3a3a3e', '#2c2e33', '#3a3a3e']) : n === 2 ? pick(p, ['#3a3a3e', '#3d2a1d', '#2f2723']) : pick(p, ['#2f2723', '#3d2a1d', '#231d1f']);
  if (s.edge < 1) c = JOINT; else if (s.edge < 2.2 && s.lit) c = up(c); else if (grain > 0.8) c = up(c); else if (grain < 0.2) c = down(c);
  if (rim < 1.8) c = n === 1 ? '#aaa49a' : n === 2 ? '#8a6440' : '#6e4c30'; else if (rim < 4) c = n === 1 ? '#6a6865' : up(c);
  if (green > 0.62 && rim > 3) c = turf(px, py, ['#16241a', '#1f3322', '#2c4a2c', '#4a5a2a', '#6b7a38'], 90, 0.6);
  if (foot < 5 || east < 4) return VOID;
  if (foot < 13 + blot * 8 || east < 12 + blot * 6) c = down(down(c));
  return out > 96 ? down(c) : c;
}

/* ── what stands on the benches ─────────────────────────────────────── */
const BC = 'world-src/gen-2026-12-14/bellstone/', TS = 'world/townside/', CW = 'world-src/gen-2026-12-26-noon/cw/';
/* in the shade of the hill: a tone down, so nothing round a fight is brighter than the fight */
const SHADE = { '#e6dcbc': '#aaa49a', '#c9bfa0': '#8a867d', '#c4ccd2': '#8a867d', '#aaa49a': '#8a867d', '#8a867d': '#6a6865', '#6a6865': '#4f4e52', '#c49a5c': '#a88457', '#a88457': '#8a6440', '#8a6440': '#6e4c30', '#c23a2a': '#8e1f1f', '#8a9aa8': '#6e727a', '#969aa1': '#6e727a' };
const DIM = { '#73944c': '#3d6234', '#557a3e': '#2c4a2c', '#3d6234': '#2c4a2c', '#2c4a2c': '#1f3322', '#1f3322': '#16241a', '#6b7a38': '#4a5a2a', '#8a6440': '#553a26' };
/* what is under the water: its shape in the water's own colors */
const lum = (c) => { const [r, g, b] = rgb(c); return r * 0.3 + g * 0.59 + b * 0.11; };
const SUNK = (c) => { const l = lum(c); return l > 120 ? '#4f7a80' : l > 62 ? '#2e4a52' : l > 34 ? '#16241a' : '#0b0a0c'; };
const CRANE = [BC + 'treadwheel/0-matte.png'], WAGON = [BC + 'weapon-wagon/0-matte.png'], BLOCKS = ['world/quarry/bc_block_stack.png'], SPLIT = ['world/quarry/bc_split_block.png'];
/* [the drawing, [the tile of its foot] x, y, turned round] */
const STANDS = Object.freeze([[CRANE, 16.4, 26.2], [BLOCKS, 5, 3.6], [BLOCKS, 12.4, 3.4], [SPLIT, 21.2, 3.2], [BLOCKS, 34, 3], [BLOCKS, 21.6, 13.4], [SPLIT, 19.6, 13.8], [BLOCKS, 38.8, 13.2], [BLOCKS, 45.6, 11.9], [BLOCKS, 21, 25], [SPLIT, 40, 26], [BLOCKS, 57.6, 7], [BLOCKS, 2.6, 24], [SPLIT, 2, 34.6], [BLOCKS, 37, 36.6], [BLOCKS, 56.8, 35]]);
const SUNKEN = Object.freeze([[CRANE, 8.6, 15.6, true], [WAGON, 45.6, 18], [BLOCKS, 17.6, 20.4], [BLOCKS, 55, 15.4], [SPLIT, 40.4, 19.6]]);
/* ladders up a face: [x, the tile of its foot y]; the Company's cloth hung from its lip: [x, the tile of its foot y, px wide, px long]; each finds the foot drawn there */
const LADDERS = Object.freeze([[11.6, 7], [25.2, 4], [36.2, 7], [50.7, 3], [10.9, 27], [32.2, 26], [51.4, 23], [17.3, 29], [42.4, 27], [1.8, 29]]);
const CLOTHS = Object.freeze([[15.4, 5, 30, 40], [30.8, 6, 28, 38], [47.4, 3, 28, 38], [6.4, 25, 30, 40], [19.4, 29, 28, 38], [53.4, 23, 28, 40], [23, 26, 26, 36], [40.2, 29, 26, 36]]);
function ladder(put, x, y) {
  const x0 = Math.round(x * T), y1 = y, tall = 56;
  for (let h = 0; h < tall; h++) for (let a = -7; a <= 7; a++) {
    const lean = Math.round(h * 0.06), rail = Math.abs(a) >= 5, rung = h % 7 < 2 && !rail && h > 3;
    if (rail) put(x0 + a + lean, y1 - h, Math.abs(a) === 7 ? VOID : a < 0 ? '#8a6440' : '#6e4c30'); else if (rung) put(x0 + a + lean, y1 - h, h % 7 === 1 ? '#a88457' : '#3d2a1d');
  }
}
function cloth(put, x, y, w, long) {
  const x0 = Math.round(x * T - w / 2), y0 = y - 44;
  for (let a = -3; a < w + 3; a++) for (let b = -3; b < 1; b++) put(x0 + a, y0 + b, b === -3 || b === 0 ? VOID : '#8a6440');
  for (let a = 0; a < w; a++) {
    const torn = long - noise(x0 + a, 3, 5, 121) * 13 - (hash2(Math.floor((x0 + a) / 7), 1, 122) > 0.7 ? 9 : 0), fold = Math.sin(a * 0.62 + x) + (noise(x0 + a, 2, 6, 123) - 0.5);
    for (let b = 1; b < torn; b++) {
      const red = Math.floor(a / (w / 5)) % 2 === 0;
      let c = red ? (fold > 0.4 ? '#c23a2a' : fold > -0.5 ? '#8e1f1f' : '#5e1a1f') : fold > 0.4 ? '#c9bfa0' : fold > -0.5 ? '#aaa49a' : '#8a867d';
      if (a === 0 || a === w - 1 || b > torn - 1.4) c = VOID; else if (b > torn - 7 && noise(x0 + a, y0 + b, 4, 124) > 0.5) c = red ? '#3e1216' : '#6a6865';
      put(x0 + a, y0 + b, c);
    }
  }
}

/** The whole paint: { width, height, data }. */
export function paintQuarry() {
  const n = W * H, rock = new Uint8Array(n), pit = new Uint8Array(n);
  /* the saws cut straight: the drawn edge steps a few px either side of a tile's, block by block */
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const bx = Math.floor(px / 62), by = Math.floor(py / 46), wx = Math.round((noise(px, py, 11, 5) - 0.5) * 2.4), x = px + Math.round((hash2(by, bx, 1) - 0.5) * 12) + wx, y = py + Math.round((hash2(bx, by, 2) - 0.5) * 12) + wx, c = cell(x, y);
    if (c === '#') rock[py * W + px] = 1; else if (c === '~') pit[py * W + px] = 1;
  }
  const out = farFrom(rock, W, H, 0), wall = farFrom(rock, W, H, 1), wet = farFrom(pit, W, H, 1), bank = farFrom(pit, W, H, 0);
  /* the steps of the hill: how far in a block lies decides which it was left on */
  const snap = (field, px, py, w, h, seed, rag) => { const j = Math.floor(py / h), x = px + hash2(j, 3, seed) * w, i = Math.floor(x / w); return field[Math.min(H - 1, j * h + (h >> 1)) * W + Math.max(0, Math.min(W - 1, Math.round(i * w + w / 2 - hash2(j, 3, seed) * w)))] + (hash2(i, j, seed) - 0.5) * rag; };
  const steps = [null, rock, new Uint8Array(n), new Uint8Array(n)];
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) { const i = py * W + px; if (out[i] > 50 && snap(out, px, py, 40, 24, 7, 22) > 66) { steps[2][i] = 1; if (out[i] > 100 && snap(out, px, py, 48, 26, 8, 26) > 122) steps[3][i] = 1; } }
  const F = steps.map((m) => m && faces(m, W, H)), ends = steps.map((m) => {
    if (!m) return null;
    /* px to the west and east end of the step a px is on, to 40 */
    const l = new Uint8Array(n), r = new Uint8Array(n);
    for (let y = 0; y < H; y++) { for (let x = 0, q = 40; x < W; x++) { const i = y * W + x; q = m[i] ? Math.min(40, q + 1) : 0; l[i] = q; } for (let x = W - 1, q = 40; x >= 0; x--) { const i = y * W + x; q = m[i] ? Math.min(40, q + 1) : 0; r[i] = q; } }
    return { l, r };
  }), inside = steps.map((m) => m && farFrom(m, W, H, 0));
  const heath = (px, py) => rock[Math.max(0, Math.min(H - 1, py)) * W + Math.max(0, Math.min(W - 1, px))] === 1 && out[Math.max(0, Math.min(H - 1, py)) * W + Math.max(0, Math.min(W - 1, px))] + (noise(px, py, 40, 9) - 0.5) * 34 + (noise(px, py, 12, 10) - 0.5) * 10 > 112;
  const data = Buffer.alloc(n * 4, 255), sheet = { data, w: W, h: H }, lee = new Uint8Array(W), feet = [null, null, new Uint8Array(W), new Uint8Array(W)];
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const i = py * W + px;
    lee[px] = pit[i] ? (i >= W && rock[i - W] ? 1 : lee[px] && Math.min(200, lee[px] + 1)) : 0;
    for (const k of [2, 3]) feet[k][px] = steps[k][i] ? 1 : feet[k][px] ? Math.min(60, feet[k][px] + 1) : 0;
    let c;
    if (pit[i]) c = pitAt(px, py, bank[i], snap(bank, px, py, 30, 20, 65, 14), lee[px]);
    else if (!rock[i]) c = cell(px, py) === ':' ? causewayAt(px, py, wet[i], wall[i]) : floorAt(px, py, wall[i], wet[i]);
    else {
      const k = steps[3][i] ? 3 : steps[2][i] ? 2 : 1, rise = F[k].rise[i];
      c = rise && faceAt(px, py, rise, k, F[k].deep[i], ends[k].l[i], ends[k].r[i]);
      if (!c && heath(px, py)) c = turf(px, py, ['#16241a', '#1f3322', '#2c4a2c', '#4a5a2a', '#6b7a38'], 95, 0.7);
      else if (!c) { let east = 60; if (k < 3) for (let a = 1; a < 20; a++) if (px - a >= 0 && steps[k + 1][i - a]) { east = a; break; } c = ledgeAt(px, py, k, k < 3 && feet[k + 1][px] ? feet[k + 1][px] : 60, east, inside[k][i], out[i]); }
    }
    data.set(rgb(c), i * 4);
  }
  const at = (m) => (x, y) => m[Math.max(0, Math.min(H - 1, y)) * W + Math.max(0, Math.min(W - 1, x))] === 1, onRock = at(rock), inPit = at(pit);
  for (const [[file], x, y, turned] of SUNKEN) plant(sheet, drawing(file, SUNK), Math.round(x * T), Math.round(y * T), { turned, solid: (a, b) => inPit(a, b) && bank[b * W + a] > 5 });
  const put = (x, y, c) => { if (x >= 0 && y >= 0 && x < W && y < H && (rock[y * W + x] || wall[y * W + x] < 5)) data.set(rgb(c), (y * W + x) * 4); };
  /* the px of the drawn foot of the face over tile row y at x */
  const footAt = (x, y) => { const px = Math.round(x * T), y0 = Math.round(y * T); for (let k = 0; k < 40; k++) for (const v of [y0 + k, y0 - k]) if (rock[v * W + px] && !rock[(v + 1) * W + px]) return v; throw new Error('quarry-ground: no face over tile ' + x + ',' + y); };
  for (const [x, y, w, long] of CLOTHS) cloth(put, x, footAt(x, y), w, long);
  for (const [x, y] of LADDERS) ladder(put, x, footAt(x, y));
  for (const [[file], x, y, turned] of STANDS) plant(sheet, drawing(file, SHADE), Math.round(x * T), Math.round(y * T), { turned, solid: onRock, shade: VOID });
  const trees = [[drawing(TS + 'town_fir.png', DIM), 2, 100], [drawing(TS + 'town_spruce.png', DIM), 5, 62], [drawing(TS + 'town_dead_oak.png'), 0.6, 96], [drawing(TS + 'town_spruce_young.png', DIM), 6, 50], [drawing('world/common/pine.png', DIM), 6, 36], [drawing(TS + 'town_shrub_low.png', DIM), 2, 36]];
  sow(sheet, (x, y) => heath(x, y), trees, { step: 32, seed: 91, wild: 12 });
  return { width: W, height: H, data };
}

if (isMain(import.meta.url)) {
  const file = join(ROOT, ART_DIR, 'quarry', 'bellstone_cut_ground.png'), img = paintQuarry();
  if (process.argv.includes('--check')) {
    const same = Buffer.compare(Buffer.from(decodePNG(readFileSync(file)).data), img.data) === 0;
    console.log(same ? '✓ quarry-ground: the committed paint is this file\'s' : '✗ quarry-ground: bellstone_cut_ground.png is not what this file paints: run it, then build.mjs --set quarry');
    process.exit(same ? 0 : 1);
  }
  writeFileSync(file, encodePNG(img));
  console.log('quarry-ground: ' + W + 'x' + H + ' painted');
}
