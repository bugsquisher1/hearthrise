// ════════════════════════════════════════════════════════════════════════
// tools/world-art/sewer-ground.mjs — THE SEWER'S OWN STONE (2026-12-26). It wore one weedy flagstone from end to end and a wall a tile high.
//
//   the halls    setts laid in courses, with a gutter down the middle that runs to the channel, so there is water in every hall
//   the rooms    each its own floor: the rats' old flags, the slimes' flooded pit, the spiders' pale paving, the kobolds' dig (the paving torn up),
//                and the Rat King's hall, laid in rings round its drain
//   the channel  a kerb, the brick drop under it, and water that moves the way the race runs
//   the field    where the party fights the stone is one worn middle grey with soft joints, so dark armor and dark wings read; the broken, dark and
//                slimed stone keeps to the walls and the water (the owner, 2026-12-26: the ground must not compete with the heroes)
//   the walls    two tiles of brick on a stone plinth, bricked-up arches between piers, slime run down from the crown
//
// Every pixel by rule on hr-world-56-v2, nothing generated and nothing scaled. The walk (millrace_sewer.grid.js) is not touched.
//   node tools/world-art/sewer-ground.mjs           writes art/world/sewer/sewer_ground.png (then build.mjs --set sewer)
//   node tools/world-art/sewer-ground.mjs --check   the committed paint is this file's
// mutant-anchors: none — an import tool; tests/world-assets.mjs judges what it writes
// ════════════════════════════════════════════════════════════════════════
import { isMain } from '../../tests/_is-main.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { decodePNG, encodePNG } from './png.mjs';
import { ROOT, ART_DIR } from './build.mjs';
import { hash2, noise } from './ground-finish.mjs';
import { rgb, stone, DOWN, FIELD, VOID, JOINT } from './stonework.mjs';
import { relight, swapOn } from './relight.mjs';
import { farFrom, stand } from './cavework.mjs';
import GRID from '../../src/data/world/maps/millrace_sewer.grid.js';

const T = 32, ROWS = GRID.rows, GW = ROWS[0].length, GH = ROWS.length, W = GW * T, H = GH * T;
const cell = (x, y) => (x < 0 || y < 0 || x >= GW || y >= GH ? '#' : ROWS[y][x]);
const at = (px, py) => cell(Math.floor(px / T), Math.floor(py / T));
const LIT = { '#2c2e33': '#3a3a3e', '#2f2723': '#3a3a3e', '#3a3a3e': '#4f4e52', '#4f4e52': '#6a6865', '#3d2a1d': '#553a26', '#553a26': '#6e4c30', '#4a2e18': '#553a26', '#6a6865': '#8a867d' };
/* the same tone gone green under slime */
const SLIMED = { '#2c2e33': '#1f3322', '#3a3a3e': '#2c4a2c', '#4f4e52': '#2c4a2c', '#6a6865': '#3d6234', '#2f2723': '#1f3322', '#231d1f': '#16241a', '#17141a': '#16241a', '#3d2a1d': '#1f3322', '#553a26': '#2c4a2c',
  '#4a2e18': '#1f3322', '#2a1c14': '#16241a', '#6e4c30': '#3d6234' };

/** How far an art px is from the nearest cell of `kind` (px, up to `max`), and on which side it lies: { d, dx, dy }. */
function near(px, py, kind, max) {
  const cx = Math.floor(px / T), cy = Math.floor(py / T), r = Math.ceil(max / T);
  let d = max, bx = 0, by = 0;
  for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
    if (cell(x, y) !== kind) continue;
    const dx = px < x * T ? x * T - px : px >= (x + 1) * T ? (x + 1) * T - 1 - px : 0, dy = py < y * T ? y * T - py : py >= (y + 1) * T ? (y + 1) * T - 1 - py : 0;
    const e = Math.max(Math.abs(dx), Math.abs(dy));
    if (e < d) { d = e; bx = dx; by = dy; }
  }
  return { d, dx: bx, dy: by };
}

/* ── the floors ─────────────────────────────────────────────────────── */
/* rooms in tiles, [x0, y0, x1, y1) */
const ROOMS = { rats: [3, 2, 13, 11], pit: [2, 28, 14, 35], spiders: [38, 3, 49, 13], dig: [40, 31, 51, 38], king: [48, 18, 58, 30] };
const roomOf = (px, py) => { for (const [k, [a, b, c, d]] of Object.entries(ROOMS)) if (px >= a * T && px < c * T && py >= b * T && py < d * T) return k; return null; };
/* the gutters, in tiles: from the west mouth and the rooms to the channel */
const GUTTERS = [
  [[-1, 22.1], [9.4, 22.1], [18.6, 22.1], [18.6, 14.6], [26, 14.6]], [[9.4, 9], [9.4, 22.1]], [[9.4, 22.1], [9.4, 28.6]],
  [[42.5, 15], [42.5, 23.6], [35, 23.6]], [[42.5, 23.6], [42.5, 32]], [[42.5, 23.6], [54.5, 23.6]],
];
const WELL = 47;   // px across the rim of the well, from its middle
const segs = GUTTERS.flatMap((g) => g.slice(1).map((b, i) => [g[i], b]));
/** Distance (px) to the nearest gutter's middle, and whether it runs across the screen there. */
function gutter(px, py) {
  let d = 99, across = true;
  for (const [[ax, ay], [bx, by]] of segs) {
    const x = Math.max(Math.min(ax, bx) * T, Math.min(Math.max(ax, bx) * T, px)), y = Math.max(Math.min(ay, by) * T, Math.min(Math.max(ay, by) * T, py)), e = Math.max(Math.abs(px - x), Math.abs(py - y));
    if (e < d) { d = e; across = ay === by; }
  }
  return { d, across };
}

/** Setts in courses, `w` x `h` px, each its own tone: its colour, or null in a joint. */
function setts(px, py, w, h, seed) {
  const wy = py + Math.round((noise(px, py, 26, seed) - 0.5) * 4), row = Math.floor(wy / h), ox = px + (row & 1) * (w >> 1) + Math.floor(hash2(row, 1, seed + 1) * 5), col = Math.floor(ox / w);
  const u = ox - col * w, v = wy - row * h, p = hash2(col, row, seed + 2);
  if (v === 0 || u === 0) return { c: JOINT, id: col * 77 + row };
  let c = p < 0.52 ? '#3a3a3e' : p < 0.74 ? '#2f2723' : p < 0.9 ? '#2c2e33' : '#4f4e52';
  if (v === 1 && hash2(px >> 1, row, seed + 3) > 0.3) c = LIT[c] || c;
  else if (v === h - 1) c = DOWN[c];
  return { c, id: col * 77 + row };
}

/** Flags of a jittered lattice in the tones of `mix` ([share, colour] rising). */
function flags(px, py, sw, sh, seed, mix) {
  const s = stone(px, py, sw, sh, seed, 4), p = hash2(s.id, 1, seed + 9);
  if (s.edge < 1.2) return { c: JOINT, s };
  let c = mix.find(([k]) => p < k)[1];
  if (s.edge < 3 && s.lit) c = LIT[c] || c; else if (s.edge < 2.6) c = DOWN[c];
  else if (noise(px, py, 5, seed + 10) > 0.75) c = DOWN[c];
  if (hash2(s.id, 2, seed + 11) > 0.86 && Math.abs((px - s.cx) * (hash2(s.id, 3, seed + 12) * 2.4 - 1.2) + (py - s.cy) + (noise(px, py, 6, seed + 13) - 0.5) * 9) < 0.8) c = JOINT;
  return { c, s };
}
const WORN = [[0.5, '#3a3a3e'], [0.72, '#2f2723'], [0.88, '#2c2e33'], [1.01, '#4f4e52']];
const PALE = [[0.6, '#4f4e52'], [0.9, '#3a3a3e'], [1.01, '#6a6865']];

const earth = (px, py, seed) => { const k = noise(px, py, 7, seed); return k > 0.8 ? '#553a26' : k > 0.66 ? '#4a2e18' : k > 0.5 ? '#3d2a1d' : k > 0.34 ? '#2f2723' : '#2a1c14'; };

/* the kobolds are dark red and small, so their dig keeps to the walls and the paving they stand on stays */
const dig = (px, py) => { const k = noise(px, py, 9, 57); return k > 0.7 ? '#6e4c30' : k > 0.36 ? '#553a26' : '#4a2e18'; };

/** The well under the King's hall: an iron grate over what the town washed down. */
function well(px, py, x, y, r) {
  if (r > 45) return VOID;
  const turn = (Math.atan2(y, x) / 6.2832 + 1) * 20;
  if (r > 39) return r > 44 || r < 40.2 ? JOINT : Math.abs((turn % 1) - 0.5) < 0.1 && r > 41 && r < 43.6 ? '#969aa1' : y + x < 0 ? '#6a6865' : Math.floor(turn) % 2 ? '#4a4d54' : '#4f4e52';
  const bar = (x + 400) % 13, cross = Math.abs(((y + 402) % 26) - 13) < 1.6;
  if (bar < 4 || cross) return bar === 0 && !cross ? '#4a4d54' : r > 36 ? VOID : bar === 3 ? '#0b0a0c' : '#2c2e33';
  const a = Math.atan2(y, x) + r * 0.05, w = noise(Math.cos(a) * r * 0.9 + 300, Math.sin(a) * r * 0.9 + 300, 9, 93) + (1 - r / 39) * 0.24;
  return w > 0.98 ? '#7ccf4a' : w > 0.72 ? '#73944c' : w > 0.44 ? '#557a3e' : '#3d6234';
}
/** The King's hall: rings of cut stone round the drain, true circles: the floor is drawn in plan. */
function rings(px, py) {
  const x = px - 54.5 * T, y = py - 23.6 * T, r = Math.hypot(x, y);
  if (r < WELL) return well(px, py, x, y, r);
  const ring = Math.floor((r - 22) / 15), v = (r - 22) % 15, n = Math.max(8, Math.round((ring * 15 + 30) * 6.283 / 27)), t = (Math.atan2(y, x) / 6.2832 + 1 + hash2(ring, 0, 41)) * n, k = Math.floor(t) % n, u = (t - Math.floor(t)) * ((r * 6.283) / n);
  if (ring > 7) return null;
  if (v < 1.2 || u < 1.2) return JOINT;
  const p = hash2(ring * 91 + k, 5, 42), band = ring % 3 === 2;
  let c = band ? (p < 0.5 ? '#4f4e52' : '#4a4d54') : p < 0.5 ? '#3a3a3e' : p < 0.78 ? '#2f2723' : '#2c2e33';
  const up = x * 0.7 + y > 0 ? v < 2.6 : v > 13.2;
  if (up) c = LIT[c] || c;
  else if (noise(px, py, 6, 43) > 0.74) c = DOWN[c] || c;
  return c;
}

/** How far an art px stands into the field: 0 at the walls and the water, 1 where the party fights. */
const fieldAt = (px, py, wall, race) => Math.min(1, Math.max(0, (Math.min(wall.d, race.d + 6) - 14 + (noise(px, py, 22, 91) - 0.5) * 26) / 22));

function floorAt(px, py) {
  const wall = near(px, py, '#', 48), race = near(px, py, '~', 48), c = stoneAt(px, py, wall, race);
  return race.d >= 11 && !(roomOf(px, py) === 'dig' && /^#[4-8]/.test(c) && c !== '#4f4e52') && fieldAt(px, py, wall, race) > 0.3 + noise(px, py, 4, 92) * 0.4 ? FIELD[c] || c : c;
}

function stoneAt(px, py, wall, race) {
  const room = roomOf(px, py);
  let c;
  /* the channel's kerb: long dressed blocks, a pale top edge */
  if (race.d < 11) {
    const run = Math.abs(race.dx) >= Math.abs(race.dy) ? py : px, k = Math.floor(run / 23), u = run - k * 23, lip = race.d;
    if (u === 0 || lip === 10) return JOINT;
    c = lip < 3 ? '#6a6865' : hash2(k, race.dx > 0 ? 1 : 2, 44) > 0.7 ? '#3a3a3e' : '#4f4e52';
    if (noise(px, py, 8, 45) > 0.66) c = SLIMED[c] || c;
    return c;
  }
  const g = (room === 'king' && Math.hypot(px - 54.5 * T, py - 23.6 * T) < WELL) || room === 'dig' ? { d: 99 } : gutter(px, py);
  if (g.d < 10 && !(room === 'pit')) {
    const run = g.across ? px : py;
    if (g.d < 6) {   // the water in it, moving
      const w = noise(g.across ? px * 0.28 : px * 1.4, g.across ? py * 1.4 : py * 0.28, 5, 46);
      return g.d === 5 ? VOID : w > 0.78 ? '#7ccf4a' : w > 0.54 ? '#557a3e' : '#3d6234';
    }
    if (run % 19 === 0 || g.d === 9) return JOINT;
    return g.d === 6 ? '#6a6865' : hash2(Math.floor(run / 19), 7, 47) > 0.6 ? '#3a3a3e' : '#4f4e52';
  }
  /* a room's doorway: a sill of dressed stone where its floor meets the hall's */
  const sill = [[0, -9], [0, 9], [-9, 0], [9, 0]].find(([a, b]) => at(px + a, py + b) === '.' && roomOf(px + a, py + b) !== room);
  if (sill && room) {
    const run = sill[0] ? py : px;
    if (run % 21 === 0 || roomOf(px + Math.sign(sill[0]), py + Math.sign(sill[1])) !== room || roomOf(px + sill[0] * 8 / 9, py + sill[1] * 8 / 9) === room) return JOINT;
    return noise(px, py, 6, 76) > 0.7 ? '#3a3a3e' : hash2(Math.floor(run / 21), 1, 77) > 0.5 ? '#4f4e52' : '#3a3a3e';
  }
  if (room === 'king') c = rings(px, py) || flags(px, py, 22, 16, 48, WORN).c;
  else if (room === 'spiders') c = flags(px, py, 27, 20, 49, PALE).c;
  else if (room === 'rats') { const f = flags(px, py, 23, 17, 50, WORN); c = noise(f.s.cx, f.s.cy, 70, 51) > 0.64 ? earth(px, py, 52) : f.c; }
  else if (room === 'dig') {
    /* the paving torn up along the north wall and into two corners, loose bricks where it went */
    const s = setts(px, py, 17, 9, 53), x = px / T, y = py / T, rag = (noise(px, py, 40, 54) - 0.5) * 2.6 + (noise(px, py, 11, 55) - 0.5) * 0.9;
    const torn = Math.max(31.9 - y, 2.6 - Math.hypot(x - 40.4, y - 37.6), 2.2 - Math.hypot(x - 50.4, y - 32.6)) + rag * 0.6 > 0;
    const loose = hash2(px >> 4, Math.floor(py / 9), 56) > 0.93 && (px & 15) > 2 && (px & 15) < 13 && py % 9 > 2;
    c = torn ? (loose ? (py % 9 === 3 ? '#8a6440' : '#6e4c30') : dig(px, py)) : s.c;
  } else if (room === 'pit') {
    c = flags(px, py, 22, 16, 58, WORN).c;
    /* standing water over the low middle, a green scum along its edge */
    const deep = Math.min(1, wall.d / 26) * 0.35 + noise(px, py, 52, 59) + (noise(px, py, 9, 60) - 0.5) * 0.16;
    if (deep > 0.9) { const w = noise(px * 0.4, py * 1.5, 6, 61); c = w > 0.8 ? '#2e4a52' : c === JOINT ? '#16241a' : w > 0.55 ? '#1f3322' : '#16241a'; }
    else if (deep > 0.85) c = hash2(px, py, 62) > 0.12 ? '#1f3322' : '#2c4a2c';
  } else {
    const s = setts(px, py, 17, 10, 63);
    c = s.c;
    if (noise(px, py, 64, 64) > 0.72 && hash2(s.id, 3, 65) > 0.5) c = earth(px, py, 66);   // setts gone
  }
  /* damp and slime: by the water, under the walls, in slow pools; never a carpet, so a body reads */
  const wet = noise(px, py, 44, 67) + (noise(px, py, 8, 68) - 0.5) * 0.18;
  if (race.d < 40 && wet > 0.5 + race.d * 0.006) c = wet > 0.68 + race.d * 0.004 ? SLIMED[c] || c : DOWN[c] || c;
  else if (room !== 'spiders' && wet > 0.76) c = DOWN[c] || c;
  if (wall.d < 4 + noise(px, py, 14, 69) * 9) c = c === JOINT ? c : DOWN[c] || c;
  return c;
}

/* ── the race ───────────────────────────────────────────────────────── */
function waterAt(px, py) {
  /* the brick drop under the north kerb */
  let up = 0; while (up < 14 && at(px, py - up) === '~') up++;
  if (up < 13) { const v = 13 - up, row = v >> 2; return up < 2 ? VOID : v % 4 === 0 || (px + (row & 1) * 5) % 11 === 0 ? JOINT : up > 9 ? '#1f3322' : hash2(Math.floor((px + (row & 1) * 5) / 11), row, 70) > 0.5 ? '#2c2e33' : '#3a3a3e'; }
  const e = Math.min(near(px, py, '.', 20).d, 20);
  if (e < 2) return VOID;
  /* streaks along the run: across the elbow (rows 13 to 15), down the rest */
  const bend = (noise(px, py, 17, 75) - 0.5) * 60, across = py + bend >= 13 * T && py < 16 * T && px + bend < 32 * T, a = across ? px * 0.5 : px * 1.25, b = across ? py * 1.25 : py * 0.5;
  const w = noise(a, b, 7, 71) + (noise(px, py, 30, 72) - 0.5) * 0.25;
  if (e < 5 && noise(px, py, 9, 73) > 0.52) return noise(px, py, 26, 78) > 0.66 && hash2(px, py, 74) > 0.45 ? (hash2(px, py, 79) > 0.8 ? '#73944c' : '#557a3e') : hash2(px, py, 74) > 0.3 ? '#2c4a2c' : '#3d6234';   // scum on the kerb, alight in places
  return w > 0.82 ? '#4f7a80' : w > 0.71 ? '#2e4a52' : w > 0.5 ? '#1f3322' : w > 0.2 ? '#16241a' : VOID;
}

/* ── the walls ──────────────────────────────────────────────────────── */
/** The brick face over a floor: `h` px up from the floor's edge, `tall` in all. */
function faceAt(px, h, tall, floorY) {
  if (h < 3) return VOID;
  if (h > tall - 6) return h === tall - 6 ? VOID : h > tall - 2 ? '#3a3a3e' : Math.floor(px / 21) !== Math.floor((px - 1) / 21) ? JOINT : '#4f4e52';   // the crown's coping
  const bay = T * 4, k = Math.floor((px + 16) / bay), u = (px + 16) % bay, pier = u < 14;
  const streak = noise(px, floorY, 5, 81) + noise(px, h, 40, 82) * 0.35;
  let c;
  if (h < 13 || pier) {   // the plinth's and the piers' cut stone
    const row = Math.floor(h / 9), v = h % 9, w = pier ? 14 : 19, o = pier ? u : (px + (row & 1) * 9) % w;
    c = v === 0 || o === 0 ? JOINT : pier && u === 13 ? VOID : hash2(Math.floor((px + (row & 1) * 9) / w), row, 83) > 0.6 ? '#4f4e52' : '#3a3a3e';
    if (c !== JOINT && c !== VOID && (v === 8 || o === 1)) c = LIT[c];
  } else {
    /* an arch in every other bay, bricked up long ago */
    const ax = u - 14 - (bay - 14) / 2, ah = h - 12, spring = tall - 40, r = ah <= spring ? Math.abs(ax) : Math.hypot(ax, ah - spring), arch = (k & 1) === 0 && tall > 48;
    if (arch && r < 25 && r >= 19) {
      const n = ah <= spring ? Math.floor(ah / 8) : Math.floor(Math.atan2(ah - spring, ax) * 25 / 8);
      const edge = ah <= spring ? ah % 8 === 0 : Math.abs((Math.atan2(ah - spring, ax) * 25) % 8) < 1;
      c = r >= 24.2 || r < 20 || edge ? JOINT : hash2(n, k, 84) > 0.5 ? '#4f4e52' : '#6a6865';
    } else {
      const row = Math.floor(h / 6), v = h % 6, o = (px + (row & 1) * 6) % 12, p = hash2(Math.floor((px + (row & 1) * 6) / 12), row, 85), inside = arch && r < 19;
      c = v === 0 || o === 0 ? JOINT : p < 0.42 ? '#3d2a1d' : p < 0.7 ? '#4a2e18' : p < 0.88 ? '#2f2723' : '#553a26';
      if (c !== JOINT && v === 5 && p > 0.3) c = LIT[c] || c;
      if (inside) c = r > 16.5 && ax < 0 ? VOID : DOWN[c] || c;
      if (u < 17) c = DOWN[c] || c;   // the pier's shade
    }
  }
  if (streak > 0.93 && h > 6) c = SLIMED[c] || c;
  else if (h < 16 && noise(px, h, 9, 86) > 0.6) c = SLIMED[c] || c;
  return c;
}

/* ── what the rooms are dug into ───────────────────────────────────── */
/* the old pipes laid from hall to hall, in tiles: [points, half width px, clay or iron] */
const PIPES = Object.freeze([
  [[[13.2, 4.4], [18.6, 4.4], [18.6, 7.6], [23.8, 7.6]], 7, 'clay'], [[[33, 6.4], [35.4, 6.4], [35.4, 4.2], [37.8, 4.2]], 6, 'iron'], [[[14.6, 9.4], [17, 9.4], [17, 13.6]], 5, 'iron'],
  [[[2.6, 6.2], [1.2, 6.2], [1.2, 18.8]], 6, 'clay'], [[[16.4, 25.2], [21.2, 25.2], [21.2, 28.6], [25.6, 28.6]], 7, 'iron'], [[[14.4, 29.6], [18.4, 29.6], [18.4, 33.4], [25.6, 33.4]], 6, 'clay'],
  [[[38.4, 33.2], [38.9, 33.2], [38.9, 36.6], [39.8, 36.6]], 5, 'iron'], [[[49.4, 8.6], [54.6, 8.6], [54.6, 15.8]], 7, 'clay'], [[[51.4, 32.8], [54.4, 32.8], [54.4, 30.4]], 6, 'iron'],
  [[[20.4, 20], [22.4, 20], [22.4, 22.6], [25.8, 22.6]], 6, 'clay'], [[[5.6, 14.6], [3, 14.6], [3, 18.8]], 5, 'iron'], [[[38.4, 14], [40.6, 14], [40.6, 18.2]], 5, 'iron'],
]);
const PIPE = { clay: ['#2a1c14', '#4a2e18', '#6e4c30', '#8a6440'], iron: ['#17141a', '#2c2e33', '#3a4652', '#5c6c7a'] };
/** An old pipe at a px of the earth: its colour, or null. */
function pipeAt(px, py) {
  for (const [pts, r, of] of PIPES) for (let i = 1; i < pts.length; i++) {
    const [[ax, ay], [bx, by]] = [pts[i - 1], pts[i]].map(([x, y]) => [x * T, y * T]), flat = ay === by;
    const x = Math.max(Math.min(ax, bx) - (i > 1 || i < pts.length - 1 ? r : 0), Math.min(Math.max(ax, bx) + r, px)), y = Math.max(Math.min(ay, by) - r, Math.min(Math.max(ay, by) + r, py));
    const off = flat ? py - ay : px - ax, along = flat ? px : py;
    if (Math.abs(off) > r + 2 || (flat ? x !== px : y !== py)) continue;
    const joint = along % 46 < 7, R = joint ? r + 2 : r, tone = PIPE[of];
    if (Math.abs(off) > R) continue;
    if (Math.abs(off) === R || along % 46 === 0 || along % 46 === 6) return VOID;
    const v = (off + R) / (2 * R);
    if (noise(px, py, 12, 101) > 0.8 && v > 0.45) return noise(px, py, 5, 102) > 0.6 ? '#3d6234' : '#2c4a2c';
    return v < 0.2 ? tone[2] : v < 0.38 ? tone[3] : v < 0.62 ? tone[2] : v < 0.82 ? tone[1] : tone[0];
  }
  return null;
}
/** The ground round the rooms, `d` px from the nearest open one: the wall's own cut stone, the brick behind it, then packed earth and rubble going dark. */
function massAt(px, py, d) {
  if (d < 2) return VOID;
  const rag = (noise(px, py, 30, 103) - 0.5) * 14 + (noise(px, py, 8, 104) - 0.5) * 6;
  if (d < 14) {
    const s = stone(px, py, 17, 13, 87, 2), p = hash2(s.id, 1, 88);
    if (d > 12.4 || s.edge < 1.3) return VOID;
    const c = p > 0.72 ? '#4f4e52' : p > 0.3 ? '#3a3a3e' : '#2c2e33';
    return s.edge < 2.8 && s.lit ? LIT[c] || c : s.edge < 2.6 ? DOWN[c] : noise(px, py, 9, 105) > 0.72 ? SLIMED[c] || c : c;
  }
  if (d < 34 + rag) {
    const row = Math.floor(py / 7), o = (px + (row & 1) * 7) % 14, id = Math.floor((px + (row & 1) * 7) / 14), p = hash2(id, row, 106), deep = (d - 14) / 26;
    if (p > 0.93) return VOID;   // a brick gone
    if (py % 7 === 0 || o === 0) return '#0b0a0c';
    const c = p < 0.45 ? '#3d2a1d' : p < 0.72 ? '#4a2e18' : '#2f2723';
    return deep > 0.62 + (hash2(id, row, 107) - 0.5) * 0.5 ? DOWN[c] : py % 7 === 1 && deep < 0.5 ? LIT[c] || c : c;
  }
  const far = d + rag * 1.6;
  if (far > 128) return VOID;
  const s = stone(px, py, 30, 24, 108, 7), p = hash2(s.id, 1, 109), dim = far > 84 + (p - 0.5) * 40;
  if (p > 0.5 && s.edge > 3.4 && far < 116) {   // a boulder in it
    const c = p > 0.86 ? '#2f2723' : '#231d1f';
    return dim ? '#17141a' : s.edge < 5.4 && s.lit ? '#3a3a3e' : s.edge < 5.2 ? '#17141a' : c;
  }
  const k = noise(px, py, 13, 110) + (noise(px, py, 4, 111) - 0.5) * 0.3;
  return dim ? (k > 0.66 ? '#17141a' : VOID) : k > 0.7 ? '#3d2a1d' : k > 0.52 ? '#2a1c14' : k > 0.3 ? '#231d1f' : '#17141a';
}

/* ── what stands in the walls ──────────────────────────────────────── */
/* Drawn 2026-12-31 (art/world-src/gen-2026-12-31-sewer), each where its room's story is. [name, the tile of its foot x, y] */
const STANDS = Object.freeze([
  ['rat_hole', 8.7, 2.34],     // the rats' room: where they come from
  ['burst', 3.5, 21.4],        // the west hall: the old wall the roots pushed in
  ['tunnel', 4.2, 28.37],      // the slime pit: the side tunnel it came down
  ['sluice', 21, 13.4],        // between the halls: the gate that holds the high water
  ['culvert', 34.6, 11.3, false, { '#e8c547': '#a8d85a', '#c9bfa0': '#a8d85a' }],   // the cistern: the bars something came in through
  ['webs', 43.4, 3.3],         // the spiders' room: what they put by
  ['street_grate', 49.5, 22.28],   // before the King's hall: the street, and the moon on it
  ['king_wall', 55.3, 18.37],  // behind the throne: everything he took from upstairs
  ['kobold_dig', 48.5, 31.3],  // the dig: the hole the kobolds came by
]);

/* the glow of the runoff on the stone beside it, and the torches' warm light over the throne and the King; the rest of the brick keeps its own colors */
const GLOW = [[0.86, 0.82, 0.78], [0.94, 0.92, 0.88], [0.94, 1.04, 0.86], [0.9, 1.22, 0.82]], WARM = [[1, 1, 1], [1.1, 1.02, 0.86], [1.26, 1.1, 0.84], [1.44, 1.2, 0.86]];
function glowAt(px, py) {
  const x = px - 54.5 * T, y = py - 23.6 * T, r = Math.hypot(x, y * 1.1), g = gutter(px, py).d;
  if (r < WELL || g < 6) return 0.4;
  if (at(px, py) !== '.') return 0.3;
  /* stone by stone near the well, so its light lies on the paving and has no ring round it */
  const sett = (hash2(Math.floor((Math.atan2(y, x) / 6.2832 + 1) * 34), Math.floor(r / 15), 94) - 0.5) * 0.34;
  return Math.max(0.12, r < 330 ? 0.74 - (r - WELL) / 150 + sett : 0, 0.66 - g / 46);
}

/** The whole paint: { width, height, data }. */
export function paintSewer() {
  const data = Buffer.alloc(W * H * 4, 255), open = new Uint8Array(W * H);
  /* the wall over a px: { h: how high it stands off the floor below, tall, below } */
  const wallAt = (px, py) => {
    /* the floor under this px, within the two tiles a wall stands */
    const cx = Math.floor(px / T), cy = Math.floor(py / T), below = cell(cx, cy + 1) !== '#' ? cy + 1 : cell(cx, cy + 2) !== '#' ? cy + 2 : 0;
    const tall = below && cell(cx, below - 2) === '#' ? (cell(cx, below - 3) === '#' ? 58 : 54) : 26;
    return { h: below ? below * T - 1 - py : 99, tall, below };
  };
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) { const w = at(px, py) === '#' && wallAt(px, py); open[py * W + px] = !w || w.h < w.tall ? 1 : 0; }
  const off = farFrom(open, W, H, 1);
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const k = at(px, py);
    let c = VOID;
    if (k === '.') c = floorAt(px, py);
    else if (k === '~') c = waterAt(px, py);
    else {
      const { h, tall, below } = wallAt(px, py), d = off[py * W + px];
      c = h < tall ? faceAt(px, h, tall, below) : (d >= 14 && pipeAt(px, py)) || massAt(px, py, d);
    }
    data.set(rgb(c), (py * W + px) * 4);
  }
  const sheet = { data, w: W, h: H };
  relight(sheet, { stages: GLOW, rag: 0.2, at: glowAt });
  relight(sheet, { stages: WARM, lights: [[54.4, 18.6, 5.2, 4.4]], rag: 0.2 });
  swapOn(sheet, (x, y) => cell(Math.floor(x / T), Math.floor(y / T)) === '.', { '#1f3322': '#2c4a2c' });
  const lane = new Uint8Array(W * H).fill(99);   // px of floor under a wall's foot: only these take a drawing's own foot
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) if (at(px, py) !== '#' && at(px, py - 8) === '#') lane[py * W + px] = 1;
  stand({ data, wall: lane, w: W, h: H, isRock: (px, py) => at(px, py) === '#' }, 'art/world-src/gen-2026-12-31-sewer/round/', STANDS);
  return { width: W, height: H, data };
}

if (isMain(import.meta.url)) {
  const file = join(ROOT, ART_DIR, 'sewer', 'sewer_ground.png'), img = paintSewer();
  if (process.argv.includes('--check')) {
    const same = Buffer.compare(Buffer.from(decodePNG(readFileSync(file)).data), img.data) === 0;
    console.log(same ? '✓ sewer-ground: the committed paint is this file\'s' : '✗ sewer-ground: sewer_ground.png is not what this file paints: run it, then build.mjs --set sewer');
    process.exit(same ? 0 : 1);
  }
  writeFileSync(file, encodePNG(img));
  console.log('sewer-ground: ' + W + 'x' + H + ' painted');
}
