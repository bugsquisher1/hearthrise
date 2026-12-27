// ════════════════════════════════════════════════════════════════════════
// tools/world-art/muster-ground.mjs — THE MUSTER BARROWS' OWN GROUND (2026-12-26): a city of the dead, at night.
//
//   the paving   the burial road of an old war: big gray slabs, cracked and sunk, dead grass coming up where one is gone
//   the walls    dry stone, coursed and capped, a stone stood up for each man of rank; behind them the barrows go up in steps, stone on stone, into the dark
//   the doors    Krell's diggers opened them, and something cold stands in the light inside
//   the Captain  Hask's tomb is the biggest thing on the field: two stone knights, a carved lintel, a crown of standing stones, a round court laid at its foot
//
// Gray stone and black grass everywhere, so the one color is the cold blue out of the doors. Every pixel on hr-world-56-v2, nothing scaled. The walk
// (src/data/grounds/muster_barrows/grid.js) is not touched.
//   node tools/world-art/muster-ground.mjs           writes art/world/muster-floor/muster_barrows_ground.png and the three barrows (then build.mjs --set muster-floor, muster)
//   node tools/world-art/muster-ground.mjs --check   the committed paint is this file's
// mutant-anchors: none — an import tool; tests/world-assets.mjs judges what it writes
// ════════════════════════════════════════════════════════════════════════
import { isMain } from '../../tests/_is-main.mjs';
import { hash2, noise } from './ground-finish.mjs';
import { rgb, stone, VOID } from './stonework.mjs';
import { rockMask, farFrom, faces } from './cavework.mjs';
import { drawing, turf, plant } from './woodwork.mjs';
import { relief, lightOn, mouth, slab } from './hillwork.mjs';
import { T, lanesOf, calmOf, twin, runPainter } from './ground-kit.mjs';
import GRID from '../../src/data/grounds/muster_barrows/grid.js';

const ROWS = GRID.rows, GW = ROWS[0].length, GH = ROWS.length, W = GW * T, H = GH * T;

/* the burial road: in from the Ford, across the field, down to the Hollow and the Biers, up between the Long Barrows and round the Sergeants' Row to the Captain */
const way = lanesOf([[[-1, 9.6], [6, 9.8], [13, 9.6], [20, 7.8], [28, 8], [34, 9], [40, 9.6], [51, 11]], [[53.4, 14.6], [54, 18], [54, 22], [50, 26.4], [43.4, 27.4]],
  [[13, 9.6], [18.6, 13.6], [20.8, 19.6], [20.4, 26], [22.6, 31.4], [26, 32.4]], [[20.8, 19.6], [26.6, 19.6], [32, 21.4], [35, 26.4], [40, 28]], [[12.6, 10.4], [11.4, 17], [11, 22], [9.8, 26.4]]]);
/* where a party fights */
const calm = calmOf([[9.6, 9.8, 6, 3.4, 'field'], [9.6, 26.4, 5, 2.8, 'hollow'], [25.6, 32.4, 5, 2.8, 'biers'], [26.6, 19.4, 5.2, 2.8, 'long'], [40.4, 9.6, 5.4, 3, 'row'], [51.4, 12.4, 5, 3.2, 'row'], [48.4, 26.6, 6, 3.4, 'court']]);

/* stone in the moonlight, light to dark; grass at night; the light out of the doors */
const STONE = ['#8a9aa8', '#6e727a', '#4a4d54', '#3a3a3e', '#2c2e33', '#1f3322'], NIGHT = [VOID, '#17141a', '#16241a', '#1f3322', '#1f3322', '#3a4652'];
const DIM = { '#c4ccd2': '#8a9aa8', '#8a9aa8': '#6e727a', '#6e727a': '#5c6c7a', '#5c6c7a': '#4a4d54', '#4a4d54': '#3a3a3e', '#4f4e52': '#3a3a3e', '#3a4652': '#2c2e33', '#3a3a3e': '#2c2e33', '#2c2e33': '#231d1f', '#231d1f': '#17141a', '#17141a': VOID,
  '#4a5a2a': '#2c4a2c', '#2c4a2c': '#1f3322', '#1f3322': '#16241a', '#16241a': '#17141a' };
const dim = (c) => DIM[c] || c, pick = (p, list) => list[Math.min(list.length - 1, Math.floor(p * list.length))];

/* the barrows raised on the high ground: the middle x, y, half sizes, height; the named ones first, then what there is room for */
const NAMED = [{ x: 26.4, y: 11.2, a: 7.6, b: 2.5, h: 60 }, { x: 15.7, y: 20.6, a: 3, b: 5, h: 64 }, { x: 28.4, y: 26.8, a: 6, b: 2.9, h: 60 }, { x: 40.4, y: 20.4, a: 4.2, b: 3.4, h: 60 }, { x: 53, y: 35, a: 6.6, b: 3.6, h: 74 }, { x: 35.6, y: 33.4, a: 4, b: 3.2, h: 60 },
  { x: 34.4, y: 4, a: 3.4, b: 2.4, h: 60 }, { x: 45, y: 3.8, a: 3.7, b: 2.6, h: 60 }, { x: 52.6, y: 4.4, a: 3.6, b: 2.6, h: 60 }, { x: 30, y: 16.6, a: 2.6, b: 2.4, h: 48 }];
/* the doors cut into the south faces: the middle x and the foot y in tiles. Hask's is the tomb */
const DOORS = [[34.5, 6.95], [44.6, 6.95], [52, 7.95], [23, 13.95], [31, 19.95], [29.6, 29.95]], HASK = [48.5, 24];
function barrows(deep) {
  const out = NAMED.map((d) => ({ x: d.x * T, y: d.y * T, a: d.a * T, b: d.b * T, h: d.h })), clear = (x, y, a) => out.every((o) => Math.hypot((x - o.x) / (o.a + a * 0.94), (y - o.y) / (o.b + a * 0.64)) > 1) && Math.hypot(x - HASK[0] * T, y - 21 * T) > a + 90;
  for (let k = 0; k < 900; k++) {
    const x = hash2(k, 1, 301) * (W + 80) - 40, y = hash2(k, 2, 302) * (H + 60) - 30, a = (k < 300 ? 4 : 2.6) * T * (0.8 + hash2(k, 3, 303) * 0.5), room = deep[Math.max(0, Math.min(H - 1, Math.round(y))) * W + Math.max(0, Math.min(W - 1, Math.round(x)))];
    if (room > a * 0.5 && clear(x, y, a)) out.push({ x, y, a, b: a * 0.66, h: 40 + a * 0.3 });
  }
  return out;
}

/* ── the paving ─────────────────────────────────────────────────────── */
/** One slab at a px: null where it has sunk and the grass is over it. `quiet` 0-1, in the middle of a fight: closer in tone, its joints thin. */
function slabAt(px, py, s, quiet, keep) {
  const p = hash2(s.id, 1, 14), grain = noise(px, py, 6, 18), blot = noise(px, py, 15, 17);
  if (hash2(s.id, 2, 15) > keep) return null;
  if (s.edge < 1.5) return blot > 0.58 && quiet < 0.5 ? '#1f3322' : quiet > 0.5 ? '#3a3a3e' : '#17141a';
  let c = quiet > 0.4 ? (p > 0.6 ? '#4f4e52' : '#4a4d54') : pick(p, ['#4a4d54', '#4f4e52', '#3a4652', '#4a4d54', '#3a3a3e']);
  if (s.lit && s.edge < 3) return quiet > 0.6 ? '#5c6c7a' : p > 0.4 ? '#6e727a' : '#5c6c7a';
  if (s.edge < 3 || Math.abs(noise(px, py, 38, 43) - 0.5) < 0.008 + 0.01 * p) c = '#3a3a3e';   // its far edge, and what has cracked
  else if (grain > 0.8 - (1 - quiet) * 0.06) c = quiet > 0.4 ? '#3a4652' : dim(c); else if (grain < 0.08 && blot > 0.5) c = '#5c6c7a';
  if (blot > 0.74 && quiet < 0.35 && grain > 0.4) c = grain > 0.7 ? '#2c4a2c' : '#1f3322';
  return c;
}
/** The Captain's court: slabs cut to a circle, ring in ring, round a stone with a spiral in it. Null outside it. */
function courtAt(px, py) {
  const x = px - 48.4 * T, y = (py - 26.7 * T) / 0.62, r = Math.hypot(x, y) + (noise(px, py, 20, 81) - 0.5) * 3, wide = 27, ring = Math.floor(r / wide);
  if (ring > 6) return null;
  if (r < wide * 1.1) {
    const turn = ((r - (Math.atan2(y, x) / (Math.PI * 2)) * 9) % 9 + 9) % 9;
    return r > wide * 1.1 - 2 ? '#17141a' : r > wide * 1.1 - 4 ? '#6e727a' : turn < 1.9 && r < wide * 0.94 ? '#2e4a52' : noise(px, py, 6, 18) > 0.8 ? '#3a4652' : '#4a4d54';
  }
  const many = Math.max(1, Math.round((ring + 0.5) * wide * Math.PI * 2 / 52)), u = ((Math.atan2(y, x) / (Math.PI * 2) + 1 + hash2(ring, 3, 82)) % 1) * many, seg = Math.floor(u), arc = (u - seg) * 52, v = r - ring * wide;
  const edge = Math.min(v, wide - v, arc, 52 - arc);
  return { id: ring * 97 + seg + 5000, edge, lit: y < 0 ? v > wide / 2 : v < wide / 2 === (x > 0), ring };
}
function floorAt(px, py, foot, blue) {
  const { k } = calm(px, py), grain = noise(px, py, 6, 18), blot = noise(px, py, 15, 17), d = way(px, py);
  const ring = courtAt(px, py);
  let c = typeof ring === 'string' ? ring : null, s = ring && !c ? ring : null, keep = s ? (s.ring < 5 ? 1 : 0.84) : 0;
  if (!c) {
    if (!s) { s = stone(px, py, 46, 32, 13, 9); keep = k * 1.5 + Math.max(0, 1 - d / 84) * 0.95 + (noise(s.cx, s.cy, 80, 24) - 0.5) * 0.5 - (foot < 22 ? 0.2 : 0); }
    c = slabAt(px, py, s, Math.min(1, k * 1.3), keep);
  }
  if (!c) {
    /* the grass that has had them: dead at the tips, black at the root; earth where the carts of Krell's burial party have been */
    c = turf(px, py, ['#17141a', '#16241a', '#1f3322', '#1f3322', noise(px, py, 50, 27) > 0.56 ? '#4a5a2a' : '#3a4652'], 21, 0.8);
    if (noise(px, py, 44, 26) + (blot - 0.5) * 0.3 > 0.64) c = grain > 0.7 ? '#2f2723' : grain > 0.2 ? '#231d1f' : '#17141a';
  }
  /* the light out of a door lies along the edges of the stones before it */
  if (blue < 1 && (c === '#6e727a' || c === '#5c6c7a' || (c === '#17141a' && blue < 0.5))) c = c === '#17141a' ? '#1a2c44' : blue < 0.45 ? '#86b4b4' : grain > blue - 0.3 ? '#4f7a80' : c;
  /* what the wall keeps off it */
  if (foot < 4 + blot * 8) c = grain > 0.5 ? '#17141a' : VOID; else if (foot < 10 + blot * 9) c = dim(dim(c)); else if (foot < 19 + blot * 14) c = dim(c);
  return c;
}

/* ── the stone ──────────────────────────────────────────────────────── */
/** Dry stone in courses, `h` px up its face of `tall`: long flat stones, the lit cap along its top. */
function wallAt(px, py, h, tall, n, dark = 0) {
  if (h < 2) return VOID;
  if (h > tall - 7) {
    const seg = Math.floor((px + hash2(Math.floor(px / 200), n, 91) * 40) / 37), at = (px + hash2(Math.floor(px / 200), n, 91) * 40) % 37, up = tall - h;
    return shaded(at < 1.4 || up > 6 ? VOID : up < 1.6 ? '#8a9aa8' : up < 3 ? '#6e727a' : hash2(seg, n, 92) > 0.5 ? '#4a4d54' : '#5c6c7a', dark);
  }
  const s = stone(px, py, 27, 12, 71 + n, 4), p = hash2(s.id, 1, 72);
  if (s.edge < 1.4) return h < tall * 0.4 ? VOID : '#17141a';
  let c = pick(p, ['#3a3a3e', '#2c2e33', '#4a4d54', '#3a4652', '#3a3a3e', '#4f4e52']);
  if (s.lit && s.edge < 3.2) c = p > 0.5 ? '#6e727a' : '#5c6c7a'; else if (s.edge < 2.8 || noise(px, py, 5, 73) > 0.74) c = dim(c);
  if (noise(px, py, 22, 74) > 0.66 && noise(px, py, 5, 75) > 0.44) c = '#1f3322';
  return shaded(h < 9 ? dim(c) : c, dark);
}
/** The flat stones along the top of a wall, seen from above; null where the grass has taken one. */
function capAt(px, py, seed, dark) {
  const s = stone(px, py, 19, 13, seed, 4), p = hash2(s.id, 1, seed + 1); if (p > 0.88) return null;
  return shaded(s.edge < 1.4 ? VOID : s.lit && s.edge < 3.2 ? '#6e727a' : s.edge < 3 ? '#3a3a3e' : p > 0.44 ? '#4a4d54' : '#5c6c7a', dark);
}
const shaded = (c, n) => { for (let k = 0; k < n; k++) c = dim(c); return c; };
/** A barrow from above: it goes up in steps, each with its own wall to the south and a line of stones round the rest, dead grass between. */
const STEPS = [[54, 17], [74, 16], [92, 15]];
function moundAt(z, px, py, deep) {
  const at = (x, y) => z[Math.max(0, Math.min(H - 1, y)) * W + Math.max(0, Math.min(W - 1, x))], here = at(px, py), far = deep > 210 ? 2 : deep > 120 ? 1 : 0;
  for (let q = STEPS.length - 1; q >= 0; q--) {
    const [L, tall] = STEPS[q];
    if (here < L) { for (let d = 1; d <= tall; d++) if (at(px, py - d) >= L) return wallAt(px, py, tall - d + 1, tall, q * 7 + 3, far); continue; }
    const rim = at(px - 9, py) < L || at(px + 9, py) < L || at(px, py - 8) < L || at(px, py + 6) < L;
    if (rim) { const c = capAt(px, py, 78 + q, far + (at(px, py - 8) < L ? 1 : 0)); if (c) return c; }
    break;
  }
  const lit = lightOn(z, W, H, px, py, 5) + (noise(px, py, 24, 77) - 0.5) * 0.4 - far * 0.16, g = lit > 0.34 ? 2 : lit > 0.02 ? 1 : 0;
  return turf(px, py, [NIGHT[Math.max(0, g - 1)], NIGHT[g], NIGHT[g + 1], NIGHT[g + 2], NIGHT[g + 3]], 75, 0.7);
}

/** Captain Hask's tomb, its foot at (cx, foot): dressed blocks going up in three steps, a crown of stones on the last, the way down into it standing open. */
function tomb(sheet, solid, cx, foot) {
  const put = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < W && y < H && solid(x, Math.min(H - 1, y - (y >= foot ? 6 : 0)))) sheet.data.set(rgb(c), (y * W + x) * 4); };
  const TIERS = [[0, 102, 79], [102, 130, 61], [130, 152, 41]], half = 25, tall = 78;
  [[-26, 22], [26, 20], [-14, 29], [14, 28], [0, 38]].forEach(([a, up], n) => slab(put, cx + a, foot - 149, 7, up, 610 + n, 0, STONE));
  for (const [from, to, hw] of TIERS) for (let up = from; up < to; up++) for (let a = -hw; a <= hw; a++) {
    const v = up - from, cap = to - 1 - up, row = Math.floor(v / 14), q = a + 210 + (row & 1) * 17, seg = Math.floor(q / 35), p = hash2(seg, row + from, 601), tex = noise(cx + a, up, 6, 602), edge = hw - Math.abs(a);
    let c;
    if (cap < 9) c = cap === 0 || cap > 7 || (a + 200) % 46 < 1 || edge < 1 ? VOID : cap < 3 ? (tex > 0.66 ? '#c4ccd2' : '#8a9aa8') : cap < 5 ? '#6e727a' : tex > 0.6 ? '#4a4d54' : '#5c6c7a';
    else if (edge < 1.4 || v % 14 === 0 || q % 35 < 1) c = '#17141a';
    else {
      c = pick(p, ['#4a4d54', '#5c6c7a', '#4a4d54', '#4f4e52', '#3a4652']);
      if (v % 14 > 11 || q % 35 < 3) c = p > 0.5 ? '#6e727a' : '#5c6c7a'; else if (v % 14 < 3 || q % 35 > 32 || tex > 0.74) c = dim(c);
      if (a > hw * 0.5) c = dim(c);
      if (noise(cx + a, up, 24, 603) - up / 700 > 0.6 && noise(cx + a, up, 5, 604) > 0.42) c = noise(cx + a, up, 5, 604) > 0.7 ? '#2c4a2c' : '#1f3322';
      if (cap < 13) c = dim(dim(c));
    }
    put(cx + a, foot - 1 - up, c);
  }
  /* the way in: door inside door, each further down and brighter, and the steps */
  for (let up = 0; up < tall; up++) for (let a = -half; a <= half; a++) {
    const lean = (up / tall) * 5, u = Math.abs(a) / (half - lean), t = up / tall; if (u > 1) continue;
    const in0 = Math.max(u, t > 0.2 ? (t - 0.2) / 0.8 : (0.2 - t) * 2.4), n = in0 + (noise(cx + a, up, 6, 605) - 0.5) * 0.05;
    let c = n > 0.93 ? VOID : n > 0.86 ? '#2e4a52' : n > 0.72 ? '#1a2c44' : n > 0.66 ? '#4f7a80' : n > 0.52 ? '#2b4a6a' : n > 0.47 ? '#86b4b4' : n > 0.3 ? '#4f7a80' : n > 0.16 ? '#86b4b4' : '#c8e6e0';
    if (t < 0.24) { const step = Math.floor(up / 4.8), top = up % 4.8 < 1.4; c = top ? (step > 1 ? '#86b4b4' : '#4f7a80') : step > 1 ? '#2e4a52' : '#1a2c44'; if (u > 0.94) c = VOID; }
    put(cx + a, foot - 1 - up, c);
  }
  for (const s of [-1, 1]) slab(put, cx + s * (half + 5), foot, 7, tall + 3, 620 + s, -s, STONE);
  /* the lintel: one stone, the sign of the company cut into it */
  for (let b = 0; b < 21; b++) for (let a = -45; a <= 45; a++) {
    const edge = Math.min(b, 20 - b, 45 - Math.abs(a) - Math.abs(b - 10) * 0.25 + (noise(a, b, 8, 606) - 0.5) * 3), tex = noise(cx + a, b, 6, 607); if (edge < 0) continue;
    const m = a < -15 ? -30 : a > 15 ? 30 : 0, r = Math.hypot(a - m, b - 10), turn = ((r - (Math.atan2(b - 10, (a - m) * (m > 0 ? -1 : 1)) / (Math.PI * 2)) * 4) % 4 + 4) % 4, cut = r < 7.4 && turn < 1.35;
    put(cx + a, foot - tall - 20 + b, edge < 1.1 ? VOID : cut ? '#4f7a80' : b < 5 ? (tex > 0.55 ? '#c4ccd2' : '#8a9aa8') : b > 15 ? '#4a4d54' : tex > 0.7 ? '#5c6c7a' : '#6e727a');
  }
  /* his guard */
  const knight = drawing('world-src/gen-2026-12-26-polish/ash/statue_knight.png', { '#aaa49a': '#8a9aa8', '#969aa1': '#8a9aa8', '#8a867d': '#6e727a', '#6a6865': '#5c6c7a', '#4f4e52': '#4a4d54', '#c8e6e0': '#c4ccd2', '#553a26': '#3a3a3e', '#6e4c30': '#4a4d54', '#3d2a1d': '#2c2e33', '#2a1c14': '#17141a',
    '#c23a2a': '#2c4a2c', '#5e1a1f': '#1f3322', '#8e1f1f': '#1f3322', '#a8743a': '#4a4d54', '#8a6440': '#4a4d54', '#7a4f26': '#3a3a3e', '#b5835f': '#6e727a', '#f2a03a': '#6e727a', '#dcae86': '#8a9aa8' });
  for (const s of [-1, 1]) plant(sheet, knight, cx + s * 57, foot + 2, { turned: s < 0, solid });
}

/** The whole paint: { width, height, data }. */
export function paintMuster() {
  const { mask: hill } = rockMask(ROWS, (c) => c === '#', { soft: 12, stray: 0.34, seed: 61 }), toHill = farFrom(hill, W, H, 1), deep = farFrom(hill, W, H, 0), { rise, deep: back, run } = faces(hill, W, H);
  const z = relief(hill, W, H, { rise: 44, soft: 20, domes: barrows(deep), seed: 65 }), data = Buffer.alloc(W * H * 4, 255), sheet = { data, w: W, h: H }, lights = [...DOORS.map(([x, y]) => [x * T, y * T, 74]), [HASK[0] * T, HASK[1] * T, 130]];
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const i = py * W + px;
    let c;
    if (!hill[i]) c = floorAt(px, py, toHill[i], Math.min(...lights.map(([x, y, r]) => (py < y - 8 ? 9 : Math.hypot((px - x) / r, (py - y) / (r * 0.7))))));
    else {
      const tall = (0.62 + 0.38 * Math.min(1, run[i] / 24)) * Math.min(40 + (noise(px, 0, 120, 66) - 0.5) * 16, back[i] * 0.7);
      c = rise[i] && rise[i] <= tall ? wallAt(px, py, rise[i], Math.floor(tall), 0) : (deep[i] < 1.6 ? VOID : deep[i] < 13 && capAt(px, py, 83, 0)) || moundAt(z, px, py, deep[i]);
    }
    data.set(rgb(c), i * 4);
  }
  stand(sheet, (x, y) => hill[y * W + x] === 1, deep);
  return { width: W, height: H, data };
}

/* what stands on the high ground: a stone for each man of rank in files along the walls, the doors, dead trees far apart */
function stand(sheet, solid, deep) {
  const bare = drawing('world-src/gen-2026-12-26-polish/ash/deadtree.png'), feet = [...DOORS, HASK].map(([x, y], n) => ({ x: Math.round(x * T), y: Math.round(y * T), gap: n === DOORS.length ? 170 : 74, door: true, n }));
  const free = (x, y, gap) => feet.every((f) => Math.hypot(f.x - x, (f.y - y) * 1.5) > (gap + f.gap) / 2), room = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : deep[y * W + x]);
  for (let k = 0; k < 200; k++) {
    const x = Math.round(hash2(k, 5, 311) * W), y = Math.round(hash2(k, 6, 312) * (H + 40));
    if (room(x, Math.min(H - 1, y)) > 56 && room(x, y - 96) > 8 && free(x, y, 300)) feet.push({ p: bare, x, y, gap: 300 });
  }
  const put = (x, y, c) => { if (x >= 0 && y >= 0 && x < W && y < H && solid(x, y)) sheet.data.set(rgb(c), (y * W + x) * 4); };
  for (let gx = 20, n = 0; gx < W; gx += 23) for (let y = 50; y < H; y++) {
    const low = Math.min(H - 1, y + 3), x = gx + Math.round((hash2(gx, y >> 5, 316) - 0.5) * 10), up = Math.round(34 + hash2(gx, y >> 5, 317) ** 2 * 40);
    if (solid(gx, y) && solid(gx, low) && !solid(gx, Math.min(H - 1, low + 1)) && room(gx, y - up) > 5 && noise(gx, y, 84, 313) > 0.5 && free(x, y, 22)) feet.push({ x, y, gap: 22, up, n: 400 + n++ });
  }
  for (const f of feet.sort((a, b) => a.y - b.y)) if (f.door && f.n === DOORS.length) tomb(sheet, solid, f.x, f.y);
  else if (f.door) {
    const p = mouth({ half: 13, tall: 32, wings: 1, seed: 5 + f.n, tones: STONE }), x0 = f.x - (p.width >> 1), y0 = f.y - p.height + 4;
    for (let y = 0; y < p.height; y++) for (let x = 0; x < p.width; x++) { const i = (y * p.width + x) * 4; if (p.data[i + 3] && solid(x0 + x, Math.min(H - 1, y0 + y - 6))) sheet.data.set(p.data.subarray(i, i + 4), ((y0 + y) * W + x0 + x) * 4); }
  } else if (f.p) plant(sheet, f.p, f.x, f.y, { turned: hash2(f.x, f.y, 315) > 0.5, solid, shade: VOID }); else slab(put, f.x, f.y, Math.round(6 + f.up * 0.11), f.up, f.n, 0, STONE);
}

/* the barrows that stand by themselves on the map's own rows: the three we have, in the same night */
const TURNED = { '#4a5a2a': '#1f3322', '#6b7a38': '#2c4a2c', '#557a3e': '#2c4a2c', '#73944c': '#3a4652', '#2c4a2c': '#16241a', '#3d6234': '#1f3322', '#aaa49a': '#8a9aa8', '#8a867d': '#6e727a', '#6a6865': '#4a4d54', '#c9bfa0': '#8a9aa8', '#553a26': '#2f2723', '#3d2a1d': '#231d1f', '#6e4c30': '#3a3a3e', '#8a6440': '#4a4d54', '#a88457': '#6e727a', '#c49a5c': '#8a9aa8', '#2a1c14': '#17141a', '#7a4f26': '#3a3a3e' };
/* the Ford's brown standing stones, cut here from the barrows' own blue stone */
const STONED = { '#161412': '#17141a', '#1c1916': '#17141a', '#211d1a': '#17141a', '#28241e': '#231d1f', '#322c25': '#2c2e33', '#3b342d': '#2c2e33', '#464037': '#3a3a3e', '#44362c': '#3a3a3e', '#524a3e': '#4a4d54', '#5d5649': '#4f4e52', '#6d6351': '#6e727a', '#7f735c': '#6e727a', '#93846d': '#8a9aa8', '#af9d82': '#c4ccd2', '#33321d': '#1f3322', '#494828': '#2c4a2c' };
if (isMain(import.meta.url)) {
  const mine = { tool: 'muster-ground', place: 'The Muster Barrows', set: 'muster' };
  if (!process.argv.includes('--check')) {
    for (const k of ['a', 'b', 'c']) twin({ ...mine, id: 'mu_heather_mound_' + k, of: 'muster/mu_barrow_mound_' + k, hues: TURNED, what: 'a barrow by night' });
    for (const k of ['', '_leaning']) twin({ ...mine, id: 'mu_watch_stone' + k, of: 'march/hf_standing_stone' + k, hues: STONED, what: 'a standing stone of the barrows' });
  }
  runPainter({ tool: 'muster-ground', place: 'The Muster Barrows', set: 'muster-floor', sheet: 'muster_barrows_ground', paint: paintMuster });
}
