// ════════════════════════════════════════════════════════════════════════
// tools/world-art/krell-ground.mjs — KRELL'S HOLD'S OWN GROUND (2026-12-26): a lord's castle in its moat, after dark, every room of it its own.
//
//   the walls    dressed stone in courses, arrow slits with a light behind them, a walk along the top with its battlements; slate roofs between the courts
//   the keep     the great round tower in the middle of it all, banded and roofed, seen from every court
//   the courts   wet cobble: the carts' ruts inside the gate, a sparring ring worn into the drill yard
//   the Chapel   black and gray flags, Krell's red runner to where the altar was, his windows thrown down on the floor in colors
//   the Crypt    small dark setts, and the lids of the officers' graves let into them
//   the Stairs   polished checks and Krell's tower laid in the middle in red
//   the Hall     broad boards and the long red carpet up to his seat
//   the moat     black water on every side, and one bridge
//
// Gray and black everywhere, so the one color is Krell's red. Every pixel on hr-world-56-v2, nothing scaled. The walk (src/data/grounds/krells_hold/grid.js) is not touched.
//   node tools/world-art/krell-ground.mjs           writes art/world/hold/krells_hold_ground.png and the pieces (then build.mjs --set hold)
//   node tools/world-art/krell-ground.mjs --check   the committed paint is this file's
// mutant-anchors: none — an import tool; tests/world-assets.mjs judges what it writes
// ════════════════════════════════════════════════════════════════════════
import { isMain } from '../../tests/_is-main.mjs';
import { hash2, noise } from './ground-finish.mjs';
import { rgb, stone, VOID } from './stonework.mjs';
import { rockMask, farFrom, faces } from './cavework.mjs';
import { T, cellAt, calmOf, twin, runPainter } from './ground-kit.mjs';
import GRID from '../../src/data/grounds/krells_hold/grid.js';

const ROWS = GRID.rows, GW = ROWS[0].length, GH = ROWS.length, W = GW * T, H = GH * T, cell = cellAt(ROWS);
/* where a party fights */
const calm = calmOf([[29.5, 33.4, 5.4, 3, 'gate'], [14.4, 21.4, 6.4, 4.4, 'yard'], [11.4, 7.4, 5, 3, 'chapel'], [31.4, 8.4, 5, 2.8, 'crypt'], [48.4, 15.4, 4.6, 3.2, 'stairs']]);
const DIM = { '#c4ccd2': '#8a9aa8', '#8a9aa8': '#6e727a', '#6e727a': '#4a4d54', '#5c6c7a': '#3a4652', '#4a4d54': '#3a3a3e', '#4f4e52': '#3a3a3e', '#3a4652': '#2c2e33', '#3a3a3e': '#2c2e33', '#2c2e33': '#231d1f', '#231d1f': '#17141a', '#17141a': VOID,
  '#8e1f1f': '#5e1a1f', '#5e1a1f': '#3e1216', '#3e1216': '#17141a', '#c23a2a': '#8e1f1f', '#e8c547': '#8a6440', '#c49a5c': '#8a6440', '#8a6440': '#553a26', '#6e4c30': '#3d2a1d', '#553a26': '#2a1c14', '#3d2a1d': '#2a1c14', '#2a1c14': '#17141a', '#1f3322': '#16241a', '#2c4a2c': '#1f3322' };
const dim = (c, n = 1) => { for (let k = 0; k < n; k++) c = DIM[c] || c; return c; }, pick = (p, list) => list[Math.min(list.length - 1, Math.floor(p * list.length))];

/* ── what lies outside the walls ────────────────────────────────────── */
/* the castle's own outline, in tiles: everything past it is moat, but the bridge */
const inside = (x, y) => x > 1.9 && x < 58 && y > -1 && y < 38.6 && !(x > 53 && y > 22.6) && !(x < 18.4 && y > 31.4) && !(x > 39.4 && y > 36.4) && !(x < 20.4 && y > 36.6) && !(x > 58.4);
function moatAt(px, py, bank) {
  const a = noise(px * 0.5, py * 1.6, 13, 41), b = noise(px * 0.4 + 90, py * 1.8, 30, 42);
  if (bank < 5) return a > 0.5 ? '#231d1f' : VOID;
  return a > 0.84 && b > 0.56 ? '#5c6c7a' : a > 0.76 && b > 0.54 ? '#2b4a6a' : b > 0.56 && a > 0.34 ? '#1a2c44' : a < 0.3 || bank > 40 && a < 0.5 ? VOID : '#17141a';
}
/* the bridge: heavy boards across, a beam down each side */
function bridgeAt(px, py) {
  const x = px - 29.5 * T, half = py > 39.7 * T ? 79 : 47, across = Math.abs(x);
  if (across > half) return null;
  const j = Math.floor(py / 12), v = py - j * 12, p = hash2(j, 1, 51), g = noise(px * 0.3, py * 2.2, 5, 52);
  if (across > half - 7) return across > half - 1.4 || across < half - 6 ? VOID : (py % 64) < 2 ? VOID : x < 0 ? '#6e4c30' : '#3d2a1d';
  if (v < 1.2) return VOID;
  if (Math.abs(across - half + 13) < 1.5 && v > 5 && v < 8) return '#6e727a';
  return v < 2.8 ? (p > 0.4 ? '#6e4c30' : '#553a26') : v > 10 || g > 0.76 ? '#2a1c14' : p > 0.6 ? '#553a26' : '#3d2a1d';
}

/* ── the floors ─────────────────────────────────────────────────────── */
/** A flag cut square, `size` px, laid straight or on its corner: its tone by `odd`, its lit upper edges, its joint. */
function flag(px, py, size, turned, tones, seed, wear) {
  const u = turned ? (px + py) / Math.SQRT2 : px, v = turned ? (py - px) / Math.SQRT2 : py, i = Math.floor(u / size), j = Math.floor(v / size), a = u - i * size, b = v - j * size, e = Math.min(a, b, size - a, size - b), p = hash2(i, j, seed);
  if (e < 1) return '#17141a';
  let c = tones[(i + j) & 1];
  if (p > 0.8) c = dim(c); else if (p < 0.08 && !wear) return null;
  if (Math.min(a, b) < 2.4) return c === '#4a4d54' ? '#6e727a' : c === '#4f4e52' ? '#6e727a' : c === '#3a3a3e' ? '#4a4d54' : c === '#2c2e33' ? '#3a4652' : '#4a4d54';
  if (Math.max(a, b) > size - 2.6 || Math.abs(noise(px, py, 36, seed + 1) - 0.5) < (p > 0.7 ? 0.014 : 0.003)) return dim(c);
  return noise(px, py, 6, seed + 2) > 0.84 ? dim(c) : c;
}
/** Round cobble, wet: `quiet` 0-1 in the middle of a fight. */
function cobble(px, py, quiet, seed) {
  const s = stone(px, py, 24, 17, seed, 4), p = hash2(s.id, 1, seed + 1), low = noise(px, py, 54, seed + 3) * 0.75 + noise(px, py, 14, seed + 4) * 0.25;
  if (low > 0.66 && quiet < 0.55) return low < 0.675 ? '#17141a' : noise(px * 0.5, py * 1.7, 9, seed + 5) > 0.66 ? '#5c6c7a' : low > 0.73 ? '#1a2c44' : '#2c2e33';   // a puddle
  if (s.edge < 1.4) return quiet > 0.5 ? '#2c2e33' : '#17141a';
  if (s.lit && s.edge < 3.4) return quiet > 0.6 ? '#5c6c7a' : p > 0.4 ? '#6e727a' : '#5c6c7a';
  if (s.edge < 2.8) return '#3a3a3e';
  return quiet > 0.4 ? (p > 0.7 ? '#4f4e52' : p > 0.3 ? '#4a4d54' : '#3a3a3e') : pick(p, ['#4a4d54', '#3a3a3e', '#4f4e52', '#3a4652']);
}
/* a carpet from (x0, y0) to (x1, y1) in px: red, a gold line inside its edge, worn through where it is walked on */
function carpet(px, py, [x0, y0, x1, y1]) {
  if (px < x0 || px >= x1 || py < y0 || py >= y1) return null;
  const e = Math.min(px - x0, x1 - 1 - px, py - y0, y1 - 1 - py), worn = noise(px, py, 26, 61) * 0.7 + noise(px, py, 7, 62) * 0.3;
  if (e < 1) return VOID;
  if (e === 1 && worn > 0.62) return '#3e1216';
  if (e > 4 && e < 7) return worn > 0.6 ? '#6e4c30' : '#a88457';
  if (e > 7 && worn > 0.76) return '#3e1216';
  const d = ((px - x0) % 32 + 32) % 32 - 16, k = ((py - y0) % 32 + 32) % 32 - 16;
  if (e > 9 && Math.abs(d) + Math.abs(k) < 8 && Math.abs(d) + Math.abs(k) > 5) return '#8e1f1f';
  return py % 3 === 0 ? '#3e1216' : '#5e1a1f';
}
/* Krell's tower, as it is on his men's shields: '#' of a 13 x 15 block, each block 9 px */
const TOWER = ['#..#..#..#..#', '#############', '#############', '.###########.', '.####.#.####.', '.###########.', '.###########.', '.####.#.####.', '.###########.', '.#####.#####.', '.####...####.', '.####...####.', '#####...#####', '#############'];
/** The light of a chapel window on the floor: a tall pointed one, leaded, `n` which. Null outside it. */
function windowLight(px, py) {
  for (const x of [6.5, 11.5, 16.5]) {
    const u = px - x * T - (py - 3.4 * T) * 0.16, v = py - 3.5 * T, half = 25 * Math.min(1, Math.sqrt(Math.max(0, v) / 34)), tall = 118;
    if (v < 0 || v > tall || Math.abs(u) > half) continue;
    const lead = Math.abs(Math.abs(u) - 12) < 1 || Math.abs(u) < 0.8 || (v % 22) < 1.6 || Math.abs(Math.abs(u) - half) < 1.4;
    if (lead) return null;
    const g = hash2(Math.floor((u + 40) / 12.5), Math.floor(v / 22), 71 + x);
    return noise(px, py, 5, 72) > 0.7 ? null : g > 0.62 ? '#8e1f1f' : g > 0.4 ? '#8a6440' : g > 0.2 ? '#5e1a1f' : '#2b4a6a';
  }
  return null;
}
/* the ring's earth: turned over by boots, raked, and turned over again */
function scuff(px, py, grain) {
  const a = noise(px * 0.8 + py * 0.5, py - px * 0.3, 13, 63), b = noise(px, py, 44, 64);
  return a > 0.74 ? '#3d2a1d' : a > 0.68 ? '#2a1c14' : a < 0.24 ? '#6e4c30' : b > 0.5 && grain > 0.3 ? '#3d2a1d' : hash2(px >> 1, py >> 1, 65) > 0.992 ? '#8a6440' : '#553a26';
}
/* the graves in the Crypt's floor: middle x, y in tiles */
const GRAVES = [[25.6, 6], [25.6, 10], [28.4, 11.4], [35, 11.4], [37.2, 5.6], [37.2, 9.6], [31.6, 5]];
function graveAt(px, py) {
  for (const [n, [x, y]] of GRAVES.entries()) {
    const u = px - x * T, v = py - y * T, a = 17 - Math.abs(u), b = 33 - Math.abs(v), e = Math.min(a, b);
    if (e < 0) continue;
    if (e < 1.4) return VOID;
    if (e < 4) return u + v < 0 ? '#6e727a' : '#3a3a3e';
    /* the man on the lid: helm, shoulders, a sword down him */
    const head = Math.hypot(u / 5, (v + 19) / 6), body = Math.abs(u) < 9 - (v + 10) * 0.07 && v > -12 && v < 27;
    if (Math.abs(u) < 1.4 && v > -8 && v < 20 || Math.abs(v + 4) < 1.4 && Math.abs(u) < 6) return '#8a9aa8';
    if (head < 1) return head > 0.78 ? VOID : u < -1 ? '#8a9aa8' : '#5c6c7a';
    if (body) return Math.abs(u) > 8 - (v + 10) * 0.07 || v > 25 ? VOID : u < -3 ? '#6e727a' : '#4a4d54';
    return n % 3 === 1 && noise(px, py, 8, 73) > 0.6 ? '#17141a' : '#3a3a3e';
  }
  return null;
}
function floorAt(px, py, foot, blot) {
  const k = cell(px, py), x = px / T, y = py / T, q = calm(px, py), quiet = q.room ? Math.min(1, q.k * 1.4) : 0, grain = noise(px, py, 6, 18);
  let c;
  if (y > 37.4) c = y > 38.6 || k === ':' ? bridgeAt(px, py) || cobble(px, py, 0, 81) : cobble(px, py, 0, 81);
  else if (k === '=' || (x > 46.9 && x < 50.1 && y > 5 && y < 10.6)) {
    /* the Hall: broad boards the length of it, and the carpet up to the seat */
    const j = Math.floor(py / 13), v = py - j * 13, u = px + hash2(j, 1, 83) * 190, i = Math.floor(u / 150), p = hash2(i, j, 84), g = noise(px * 0.25, py * 2.2, 6, 85);
    c = v < 1.2 || u - i * 150 < 1.2 ? '#17141a' : v < 2.6 ? '#6e4c30' : g > 0.74 ? '#2a1c14' : p > 0.55 ? '#553a26' : '#3d2a1d';
    c = carpet(px, py, [47.1 * T, 2.2 * T, 49.9 * T, 10.8 * T]) || c;
  } else if (k === 's' || (y < 13 && x > 24 && x < 43)) {
    const s = stone(px, py, 19, 13, 87, 2), p = hash2(s.id, 1, 88);
    c = s.edge < 1.2 ? '#17141a' : s.lit && s.edge < 2.8 ? (quiet > 0.5 ? '#4a4d54' : p > 0.5 ? '#5c6c7a' : '#4a4d54') : s.edge < 2.4 ? '#2c2e33' : quiet > 0.4 ? (p > 0.7 ? '#4a4d54' : '#3a3a3e') : pick(p, ['#3a3a3e', '#2c2e33', '#3a4652', '#3a3a3e']);
    c = graveAt(px, py) || c;
  } else if (k === 'g') {
    /* the back way: broken stone, and what grows where nobody goes */
    const s = stone(px, py, 11, 8, 91, 4), p = hash2(s.id, 1, 92), moss = noise(px, py, 40, 93) * 0.7 + blot * 0.3 + Math.max(0, 1 - foot / 40) * 0.2;
    c = moss > 0.66 ? (grain > 0.66 ? '#2c4a2c' : grain > 0.2 ? '#1f3322' : '#16241a') : s.edge < 1.1 ? '#17141a' : s.lit && s.edge < 2.4 ? '#6e727a' : pick(p, ['#4a4d54', '#3a3a3e', '#4f4e52', '#3a4652']);
  } else if (k === 'f' && x > 40) {
    /* the Tower Stairs: polished checks, and the tower laid in the middle of them */
    c = flag(px, py, 34, true, ['#4a4d54', '#2c2e33'], 95, true);
    const u = Math.floor((px - (48.5 * T - 58.5)) / 9), v = Math.floor((py - (15.4 * T - 63)) / 9), r = Math.hypot(px - 48.5 * T, (py - 15.4 * T) / 0.92);
    if (r < 96) { c = r > 93 || (r < 82 && r > 80) ? VOID : r > 82 ? (((Math.atan2(py - 15.4 * T, px - 48.5 * T) * 18 / Math.PI) % 1 + 1) % 1 < 0.06 ? VOID : grain > 0.8 ? '#4a4d54' : '#4f4e52') : grain > 0.86 ? '#231d1f' : '#2c2e33'; if (TOWER[v] && TOWER[v][u] === '#' && r < 80) c = grain > 0.84 || blot > 0.8 ? '#3e1216' : '#8e1f1f'; }
  } else if (k === 'f') {
    /* the Chapel */
    c = flag(px, py, 40, false, ['#4a4d54', '#3a4652'], 97, true);
    const light = windowLight(px, py); if (light) c = c === '#17141a' ? c : light;
    c = carpet(px, py, [10.1 * T, 5 * T, 12.9 * T, 14.4 * T]) || c;
  } else {
    c = cobble(px, py, quiet, 81);
    /* the sparring ring: the stones taken up and the ground beaten flat */
    const r = Math.hypot((px - 14.5 * T) / 1.16, py - 21.5 * T) + (noise(px, py, 30, 99) - 0.5) * 8;
    if (x < 25 && r < 122) c = r > 118 ? VOID : r > 108 ? (((Math.atan2(py - 21.5 * T, (px - 14.5 * T) / 1.16) * 19 / Math.PI) % 1 + 1) % 1 < 0.07 ? VOID : r > 115 ? '#3a3a3e' : r < 110.5 ? '#6e727a' : '#4f4e52') : r > 105 ? '#17141a' : scuff(px, py, grain);
    /* the carts' way in from the gate */
    if (y > 30 && Math.abs(Math.abs(px - 29.5 * T) - 24 + (noise(px, py, 40, 98) - 0.5) * 8) < 3 && quiet < 0.7) c = dim(c);
  }
  c = c || '#231d1f';
  /* what a wall keeps off it */
  if (foot < 3 + blot * 5) c = grain > 0.5 ? '#17141a' : VOID; else if (foot < 9 + blot * 6) c = dim(c, 2); else if (foot < 19 + blot * 9) c = dim(c);
  return c;
}

/* ── the walls ──────────────────────────────────────────────────────── */
const TALL = 62;
/** The dressed face of a wall, `up` px over its foot: courses, a footing that stands proud, arrow slits lit from behind every few yards, damp under them. */
function faceAt(px, up, out) {
  const j = Math.floor(up / 12), v = up - j * 12, u = px + (j & 1) * 17 + hash2(j, 1, 101) * 6, i = Math.floor(u / 34), a = u - i * 34, p = hash2(i, j, 102 + out);
  if (up < 2) return VOID;
  const bay = Math.floor(px / 128), slit = px - bay * 128 - 64 - Math.round((hash2(bay, out, 103) - 0.5) * 24), lit = hash2(bay, out, 104) > 0.3;
  if (Math.abs(slit) < 8 && up > 22 && up < 48) {
    const n = Math.abs(slit), arch = up > 42 ? (up - 42) * 0.7 : 0;
    if (n < 4.4 - arch) return n > 3 - arch || up < 25 ? VOID : lit ? (up < 34 ? '#f2a03a' : '#ffd36a') : '#17141a';
    if (n < 7.4) return lit && n < 6 ? '#a88457' : slit < 0 ? '#6e727a' : '#3a3a3e';
  }
  if (v < 1 || a < 1) return '#17141a';
  if (up < 14) return v > 9 ? '#5c6c7a' : '#3a3a3e';
  let c = pick(p, ['#3a3a3e', '#4a4d54', '#3a4652', '#3a3a3e', '#4f4e52', '#2c2e33']);
  if (v > 9.6 || a < 2.4) c = c === '#4a4d54' || c === '#4f4e52' ? '#6e727a' : '#4a4d54'; else if (a > 31 || v < 2.6 || noise(px, up, 5, 105) > 0.8) c = dim(c);
  if (noise(px, 3, 14, 106) > 0.72 && up < 20 + noise(px, 5, 9, 107) * 44) c = dim(c);
  return c;
}
/** The top of a wall, `edge` px in from its edge: the battlements, then the walk behind them. `along` runs along the edge. */
function walkAt(px, py, edge, along) {
  const at = ((along % 26) + 26) % 26;
  if (edge < 1.6) return VOID;
  if (edge < 13) { if (at < 15) return at < 1.2 || edge > 11.6 ? VOID : edge < 3.4 || at < 3 ? '#8a9aa8' : at > 12.6 ? '#3a3a3e' : '#5c6c7a'; return edge < 6 ? '#3a3a3e' : edge < 7.2 ? VOID : '#2c2e33'; }
  if (edge > 33) return VOID;
  const s = stone(px, py, 22, 15, 111, 2), p = hash2(s.id, 1, 112);
  return s.edge < 1.2 ? '#17141a' : edge < 17 ? '#231d1f' : s.lit && s.edge < 2.6 ? '#4a4d54' : p > 0.5 ? '#3a3a3e' : '#2c2e33';
}
/** Slates, a pitch of a roof: `down` px down it from the ridge, `along` across it, the side the light is on or not. */
function slates(along, down, bright, seed) {
  const j = Math.floor(down / 9), v = down - j * 9, u = along + (j & 1) * 7 + hash2(j, 2, seed) * 3, i = Math.floor(u / 14), a = u - i * 14, p = hash2(i, j, seed + 1);
  if (down < 4) return down < 1.4 ? VOID : bright ? '#6e727a' : '#4a4d54';
  if (v > 7.6 || a < 1) return VOID;
  const c = pick(p, bright ? ['#3a4652', '#4a4d54', '#3a4652', '#2c2e33'] : ['#2c2e33', '#231d1f', '#2c2e33', '#3a3a3e']);
  return v < 1.4 ? (bright ? '#5c6c7a' : '#3a4652') : p > 0.94 ? '#1f3322' : c;
}
/** A round tower from above: `r` px to its battlements, a cone of slates inside, a red pennon at the tip. */
function towers(put, list) {
  for (const [cx, cy, r, tall] of list) {
    const X = cx * T, Y = cy * T;
    for (let b = -r; b < r + tall; b++) for (let a = -r; a <= r; a++) {
      const top = Math.hypot(a, b * 1.12), side = Math.sqrt(Math.max(0, r * r - a * a)) / 1.12;
      if (top > r) {   // its drum, going down to the roofs
        const up = side + tall - b; if (b < 0 || up < 0) continue;
        const round = Math.asin(Math.max(-1, Math.min(1, a / r))), c = faceAt(Math.round(round * r + 640 + X), Math.max(2, Math.round(up)), 7);
        put(X + a, Y + b, a < -r * 0.94 || a > r * 0.96 ? VOID : a > r * 0.5 ? dim(c) : c); continue;
      }
      const turn = Math.atan2(b * 1.12, a), edge = r - top;
      if (edge < 19) { put(X + a, Y + b, edge > 17.4 ? VOID : walkAt(X + a, Y + b, edge < 13 ? edge : 20, turn * r + 4000)); continue; }
      const out = top / (r - 19), sector = Math.floor(turn * 7 / Math.PI + 40), lie = (turn * 7 / Math.PI + 40) - sector, bright = Math.cos(turn + 2.2);
      put(X + a, Y + b, lie < 0.05 ? VOID : out < 0.06 ? '#c49a5c' : slates(sector * 97 + (lie - 0.5) * out * 44, 6 + out * (r - 19), bright > 0.15, 121 + (bright > 0.7 ? 0 : 2)));
    }
    /* the pennon */
    for (let b = 0; b < 30; b++) put(X, Y - b, b > 27 ? '#c49a5c' : '#8a6440');
    for (let a = 1; a < 26; a++) for (let b = 0; b < 12 - Math.floor(a * 0.36); b++) put(X + a, Y - 27 + b + Math.round(Math.sin(a * 0.34) * 1.6 + a * 0.1), b === 0 ? '#c23a2a' : a > 23 - b ? '#5e1a1f' : '#8e1f1f');
  }
}
const TOWERS = [[33.2, 20.4, 104, 40], [21.4, 12.2, 50, 26], [40.4, 13.6, 44, 22], [2.8, 12.6, 40, 20], [55.9, 8.4, 44, 22], [20.2, 33.6, 44, 26], [39.3, 32.6, 44, 26], [54, 21.8, 40, 22], [21.6, 2.4, 40, 20], [40.2, 2.2, 38, 18]];

/** The whole paint: { width, height, data }. */
export function paintHold() {
  const { mask: rock } = rockMask(ROWS, (c) => c === '#', { soft: 2, stray: 0, seed: 61 }), f = faces(rock, W, H), toRock = farFrom(rock, W, H, 1), deep = farFrom(rock, W, H, 0);
  const water = new Uint8Array(W * H); for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) water[py * W + px] = rock[py * W + px] && !inside(px / T, py / T) ? 1 : 0;
  const toWater = farFrom(water, W, H, 1), fromLand = farFrom(water, W, H, 0);
  const data = Buffer.alloc(W * H * 4, 255), put = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < W && y < H && rock[y * W + x]) data.set(rgb(c), (y * W + x) * 4); };
  /* the wall over the moat to the south of each stretch: how far up it a px of the water's edge stands */
  const drop = (px, py) => { for (let k = 1; k <= 54; k++) { if (py - k < 0) return 0; if (!water[(py - k) * W + px]) return rock[(py - k) * W + px] ? k : 0; } return 0; };
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const i = py * W + px, blot = noise(px, py, 15, 17);
    let c;
    if (!rock[i]) c = floorAt(px, py, toRock[i], blot);
    else if (water[i]) { const k = drop(px, py); c = k ? (k < 1.5 ? VOID : dim(faceAt(px, 54 - k, 5), 1)) : moatAt(px, py, fromLand[i]); }
    else {
      const face = f.rise[i] && f.run[i] > 2 ? Math.min(TALL, f.deep[i] * 0.62) : 0;
      if (f.rise[i] && f.rise[i] <= face) c = faceAt(px, f.rise[i], 1);
      else {
        /* which edge is nearest: over a face the edge is the face's own top */
        const over = face ? f.rise[i] - face : 999, near = Math.min(deep[i], toWater[i], over), left = px > 2 && Math.min(deep[i - 3], toWater[i - 3]), up = py > 2 && Math.min(deep[i - 3 * W], toWater[i - 3 * W]), slopeX = near === over ? 0 : Math.min(deep[i], toWater[i]) - left, slopeY = near === over ? -3 : Math.min(deep[i], toWater[i]) - up;
        const flat = Math.abs(slopeY) >= Math.abs(slopeX);
        if (near < 34) c = walkAt(px, py, near, flat ? px : py);
        else c = slates(flat ? px : py, 220 - (near - 34) > 0 ? 220 - (near - 34) : 5, flat ? slopeY > 0 : slopeX > 0, 131);
      }
    }
    data.set(rgb(c), i * 4);
  }
  towers(put, TOWERS);
  return { width: W, height: H, data };
}

if (isMain(import.meta.url)) {
  if (!process.argv.includes('--check')) twin({ tool: 'krell-ground', place: 'Krell\'s Hold', set: 'hold', id: 'kh_wall_torch', of: 'sewer/wall_torch', what: 'a torch in its iron on the castle wall' });
  runPainter({ tool: 'krell-ground', place: 'Krell\'s Hold', set: 'hold', sheet: 'krells_hold_ground', paint: paintHold });
}
