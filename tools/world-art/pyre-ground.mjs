// ════════════════════════════════════════════════════════════════════════
// tools/world-art/pyre-ground.mjs — THE PYRE FIELD'S OWN GROUND (2026-12-26). It was gray gravel with a brick rim and bright grass outside it.
//
//   the ash      pale and deep, blown into ripples, everything that burned here lying under it: the lightest floor of any ground, and the dead on it are black
//   the pyres    two long rows of them, log cribs burned half through, still red inside, stakes and helms standing out of them, the ash black round each
//   the pits     where they ran out of timber and burned them in the ground
//   the ways     what the death carts wore through the ash: in from the south, round the Great Pyre and through the gaps in the rows
//   the wood     the fire got into it. Black trunks to the edge of the map
//
// Every pixel on hr-world-56-v2, nothing scaled. The walk (src/data/grounds/pyre_field/grid.js) is not touched.
//   node tools/world-art/pyre-ground.mjs           writes art/world/pyre/pyre_field_ground.png and the pieces (then build.mjs --set pyre)
//   node tools/world-art/pyre-ground.mjs --check   the committed paint is this file's
// mutant-anchors: none — an import tool; tests/world-assets.mjs judges what it writes
// ════════════════════════════════════════════════════════════════════════
import { isMain } from '../../tests/_is-main.mjs';
import { hash2, noise } from './ground-finish.mjs';
import { rgb, stone, VOID } from './stonework.mjs';
import { rockMask, farFrom } from './cavework.mjs';
import { drawing, sow } from './woodwork.mjs';
import { log } from './logwork.mjs';
import { T, calmOf, twin, runPainter } from './ground-kit.mjs';
import GRID from '../../src/data/grounds/pyre_field/grid.js';

const ROWS = GRID.rows, GW = ROWS[0].length, GH = ROWS.length, W = GW * T, H = GH * T;
const calm = calmOf([[20.4, 32.2, 6, 3.4, 'road'], [9.6, 20, 5, 3.6, 'west'], [14.4, 7, 6.4, 3.4, 'north'], [45.4, 7.2, 5.4, 3.2, 'east'], [51.4, 21, 4.6, 3.4, 'kennels'], [32.4, 24, 4.6, 1.7, 'great']]);

/* the pyres: every blocked tile that the wood does not reach. Boxes in tiles, [x, y, wide, tall] */
const PYRES = (() => {
  const seen = new Set(), out = [];
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    if (ROWS[y][x] !== '#' || seen.has(x + ',' + y)) continue;
    const q = [[x, y]], all = []; seen.add(x + ',' + y);
    while (q.length) { const [a, b] = q.pop(); all.push([a, b]); for (const [c, d] of [[a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]]) if (ROWS[d] && ROWS[d][c] === '#' && !seen.has(c + ',' + d)) { seen.add(c + ',' + d); q.push([c, d]); } }
    out.push(all);
  }
  return out;
})();
const IN_ROW = new Set([13, 14, 27, 28]), isPyre = (x, y) => !!ROWS[y] && ROWS[y][x] === '#' && !WILD.has(x + ',' + y);
/* the two rows run on into the edge of the wood; past that it is trees */
const WILD = new Set(PYRES.filter((p) => p.some(([x, y]) => x === 0 || y === 0)).flatMap((p) => p.filter(([x, y]) => !(IN_ROW.has(y) && x > 2 && x < 57)).map((c) => c.join())));
/* side by side while they start and end on the same line: { x, y, n wide, m tall } in tiles */
const RUNS = [];
for (let x = 0; x < GW; x++) for (let y = 0; y < GH; y++) {
  if (!isPyre(x, y) || isPyre(x, y - 1)) continue;
  let m = 1; while (isPyre(x, y + m)) m++;
  const last = RUNS.find((r) => r.x + r.n === x && r.y === y && r.m === m);
  if (last) last.n++; else RUNS.push({ x, y, n: 1, m });
}

/* ── the ash ────────────────────────────────────────────────────────── */
const GLOW = ['#ffd36a', '#f2a03a', '#c23a2a', '#8e1f1f', '#3e1216'];
/** The crust: ground baked hard and split into plates, gray away from the fires, black against them, and what is under it still showing in the cracks. `heat` 0-1. */
function crustAt(px, py, heatOf, quietOf) {
  const s = stone(px, py, 64, 42, 13, 11), quiet = quietOf(s.cx, s.cy), p = hash2(s.id, 1, 14), grain = noise(px, py, 6, 18), stray = (noise(s.cx, s.cy, 60, 24) - 0.5) * 0.34, warm = heatOf(s.cx, s.cy) + stray, near = heatOf(px, py) + stray;
  const split = Math.abs(noise(px, py, 34, 43) - 0.5) < 0.006 + 0.012 * p * (1 - quiet * 0.6);
  if (s.edge < (near > 0.5 ? 2 : 1.4) || (split && s.edge > 3)) {
    const h = near + (noise(px, py, 12, 25) - 0.5) * 0.34 - (split ? 0.12 : 0);
    return h > 0.9 ? GLOW[0] : h > 0.74 ? GLOW[1] : h > 0.56 ? GLOW[2] : h > 0.42 ? GLOW[3] : h > 0.32 ? GLOW[4] : quiet > 0.5 ? '#4f4e52' : '#2c2e33';
  }
  const tone = warm > 0.72 ? ['#231d1f', '#17141a', '#2f2723'] : warm > 0.54 ? ['#3a3a3e', '#2f2723', '#231d1f'] : warm > 0.4 ? ['#4f4e52', '#3a3a3e', '#4f4e52'] : quiet > 0.4 ? ['#8a867d', '#8a867d', '#8a867d'] : ['#8a867d', '#6a6865', '#6a6865'];
  let c = tone[Math.floor(p * 3)];
  if (s.lit && s.edge < 3.2) return warm > 0.54 ? (warm > 0.72 ? '#6e4c30' : '#553a26') : c === '#8a867d' ? '#aaa49a' : c === '#6a6865' ? '#8a867d' : '#6a6865';
  if (s.edge < 3) return warm > 0.54 ? '#17141a' : c === '#8a867d' ? '#6a6865' : '#4f4e52';
  if (grain > 0.84) c = c === '#8a867d' ? '#6a6865' : c === '#6a6865' ? '#4f4e52' : c === '#4f4e52' ? '#3a3a3e' : c;
  return c;
}
function ashAt(px, py, far) {
  const quietOf = (x, y) => { const q = calm(x, y); return q.room ? Math.min(1, q.k * 1.4) : 0; }, quiet = quietOf(px, py), grain = noise(px, py, 6, 18), blot = noise(px, py, 15, 17), heat = far.heat(px, py);
  let c = crustAt(px, py, far.heat, quietOf);
  /* the ash has blown over it in thin drifts, a lit back to each and a gray lee */
  const lie = (x, y) => noise(x * 0.42 + y * 0.12, y * 1.05, 40, 19) * 0.86 + noise(x * 0.4, y * 1.3, 10, 20) * 0.14, drift = lie(px, py) - heat * 0.5;
  if (drift > 0.655) { const rise = lie(px, py) - lie(px + 2, py + 3); c = drift < 0.664 ? '#6a6865' : rise > 0.014 ? '#aaa49a' : rise < -0.02 ? '#6a6865' : '#8a867d'; }
  /* the ways the carts wore */
  if (far.way < 1 && quiet < 0.5) {
    const w = far.way + (noise(px, py, 40, 16) - 0.5) * 0.5;
    if (w < 0.7) c = blot > 0.52 && Math.abs((far.rut + (noise(px, py, 30, 34) - 0.5) * 10) - 13) < 1 + grain * 2 ? '#4f4e52' : grain > 0.8 ? '#4f4e52' : grain < 0.14 ? '#8a867d' : '#6a6865';
  }
  /* the bed a pyre has burned for itself: cinders to the foot of it, live ones among them */
  const burn = far.fire / 26 + (blot - 0.5) * 0.7;
  if (burn < 0.8) {
    c = burn < 0.4 ? (grain > 0.7 ? '#231d1f' : '#17141a') : grain > 0.62 ? '#3a3a3e' : grain > 0.2 ? '#231d1f' : '#17141a';
    const live = hash2(px >> 1, py >> 1, 29); if (live > 0.975) c = live > 0.992 ? '#f2a03a' : '#c23a2a';
  }
  /* the edge of the wood */
  const foot = far.wood;
  if (foot < 4 + blot * 8) c = grain > 0.5 ? '#17141a' : VOID; else if (foot < 11 + blot * 14) c = grain > 0.6 ? '#3a3a3e' : '#231d1f'; else if (foot < 24 + blot * 26 && (c === '#8a867d' || c === '#aaa49a' || c === '#c9bfa0')) c = grain > 0.5 ? '#6a6865' : '#4f4e52';
  return c;
}
/* a pit burned out in the ground: black to its lip, the coals still going at the bottom. `r` 0 its middle, 1 its lip */
function pitAt(px, py, r) {
  const g = noise(px, py, 7, 41), v = r + (noise(px, py, 18, 42) - 0.5) * 0.3;
  if (v > 1) return null;
  if (v > 0.84) return g > 0.62 ? '#4f4e52' : g > 0.3 ? '#3a3a3e' : null;
  if (v > 0.7) return '#17141a';
  if (v > 0.52) return g > 0.66 ? '#3e1216' : VOID;
  return coals(px, py, 1.02 - v);
}
/** Live coals: black crust over red, broken where it is hottest. `heat` 0-1. */
function coals(px, py, heat) {
  const a = noise(px, py, 9, 43), b = noise(px, py, 4, 44), crack = Math.abs(a - 0.5) * 2 + (b - 0.5) * 0.3, h = heat - crack;
  return h > 0.74 ? '#ffd36a' : h > 0.56 ? '#f2a03a' : h > 0.3 ? '#c23a2a' : h > 0.08 ? '#8e1f1f' : h > -0.16 ? '#3e1216' : b > 0.6 ? '#231d1f' : VOID;
}

const CHAR = ['#0b0a0c', '#17141a', '#231d1f', '#3a3a3e', '#6a6865'], CHAR_END = ['#231d1f', '#8e1f1f', '#17141a', '#3a3a3e'];
/** One pyre in a box of px: the bed, then its logs from the back to the front, what stood on it, and the ash that has settled since. */
function pyre(data, x0, y0, w, h, n) {
  const put = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (x >= x0 && x < x0 + w && y >= y0 && y < y0 + h && x >= 0 && y >= 0 && x < W && y < H) data.set(rgb(c), (y * W + x) * 4); };
  const cx = x0 + w / 2, cy = y0 + h * 0.52, at = (k) => hash2(n, k, 401);
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
    const r = Math.hypot((x - cx) / (w * 0.5), (y - cy) / (h * 0.46)) + (noise(x, y, 14, 45) - 0.5) * 0.2;
    if (r < 1) put(x, y, r > 0.9 ? '#17141a' : coals(x, y, 1.02 - r * 0.85));
  }
  /* the crib: long ones laid along it, short ones across them, half of them fallen in */
  const rows = h > 40 ? 4 : 2;
  for (let j = 0; j < rows; j++) {
    const y = y0 + 14 + j * (h - 24) / (rows - 1), tilt = (at(j * 3) - 0.5) * 9, a = x0 + 5 + at(j * 3 + 1) * 10, b = x0 + w - 8 - at(j * 3 + 2) * 12;
    if (at(j + 60) > 0.86 && j) continue;
    if (j === 1 || j === 2) { const gap = w * (0.3 + at(j + 20) * 0.3); log(put, a, y - tilt, x0 + gap, y - tilt * 0.3 + 3, 5, n * 7 + j, { bark: CHAR, cut: CHAR_END }); log(put, x0 + gap + 14, y + 4, b, y + tilt, 5, n * 9 + j, { bark: CHAR, cut: CHAR_END }); } else log(put, a, y - tilt * 0.5, b, y + tilt * 0.5, 5.5, n * 7 + j, { bark: CHAR, cut: CHAR_END });
    for (let q = 0; q < 2; q++) { const x = x0 + w * (0.2 + q * 0.5 + at(j * 5 + q + 30) * 0.16); if (j < rows - 1 && at(j * 5 + q + 40) > 0.3) log(put, x, y - 5, x + (at(j + q + 50) - 0.5) * 14, y + (h - 24) / (rows - 1) + 6, 4.5, n * 11 + j * 2 + q, { bark: CHAR, cut: CHAR_END }); }
  }
  /* ash on whatever faces up */
  for (let y = y0 + 1; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
    const i = (y * W + x) * 4, u = i - W * 4, lum = (k) => data[k] + data[k + 1] + data[k + 2];
    if (Math.hypot((x - cx) / (w * 0.5), (y - cy) / (h * 0.46)) > 0.98) continue;
    if (lum(i) > 90 && lum(i) < 330 && Math.abs(data[i] - data[i + 2]) < 14 && lum(u) < 60 && noise(x, y, 16, 46) > 0.4) put(x, y, noise(x, y, 4, 47) > 0.5 ? '#aaa49a' : '#8a867d');
  }
  /* stakes the bodies were tied to, a helm on one, a skull rolled down to the foot */
  for (let q = 0; q < 3; q++) if (at(q + 70) > 0.24) {
    const x = Math.round(x0 + w * (0.14 + q * 0.34 + at(q + 73) * 0.1)), foot = Math.round(y0 + h * (0.5 + at(q + 76) * 0.3)), up = Math.round(26 + at(q + 79) * 14);
    for (let b = 0; b < up; b++) for (let a = -3; a <= 3; a++) { const s = Math.abs(a) - (b > up - 5 ? (up - b) * 0.5 : 2.6); if (s < 0.6) put(x + a, foot - b, s > -0.6 ? VOID : a < 0 ? (noise(x + a, b, 4, 48) > 0.5 ? '#4f4e52' : '#3a3a3e') : b < 7 && noise(x, b, 3, 49) > 0.4 ? '#8e1f1f' : '#231d1f'); }
    if (at(q + 82) > 0.62) for (let b = -5; b <= 4; b++) for (let a = -5; a <= 5; a++) { const r = Math.hypot(a / 5.4, b < 1 ? b / 5.4 : b / 4.2); if (r < 1.02) put(x + a, foot - up + b, r > 0.82 ? VOID : b === 1 ? '#231d1f' : a < -1 && b < 0 ? '#8a9aa8' : '#5c6c7a'); }
  }
  for (let q = 0; q < 3; q++) { const x = x0 + w * (0.1 + at(q + 90) * 0.8), y = y0 + h * (0.8 + at(q + 93) * 0.12); if (at(q + 96) > 0.45) SKULL.forEach((r, b) => [...r].forEach((k, a) => { const c = { o: VOID, w: '#c9bfa0', l: '#e6dcbc', d: '#8a867d' }[k]; if (c) put(x + a - 4, y + b - 4, c); })); }
}
const SKULL = ['.ooooo.', 'ollwwdo', 'olwwwdo', 'ooowoodo'.slice(0, 7), 'owwowdo', '.owwdo.', '.ooooo.'];

/** The whole paint: { width, height, data }. */
export function paintPyres() {
  const grid = (f) => ROWS.map((r, y) => [...r].map((c, x) => (f(c, x, y) ? '#' : '.')).join('')), of = (f, o) => rockMask(grid(f), (c) => c === '#', o).mask;
  const wood = of((c, x, y) => WILD.has(x + ',' + y), { soft: 15, stray: 0.6, seed: 61 }), toWood = farFrom(wood, W, H, 1), deep = farFrom(wood, W, H, 0);
  const hot = new Uint8Array(W * H); for (const r of RUNS) for (let y = r.y * T + 6; y < (r.y + r.m) * T - 2; y++) for (let x = r.x * T + 6; x < (r.x + r.n) * T - 6; x++) hot[y * W + x] = 1;
  const pits = []; for (let y = 0; y < GH - 1; y++) for (let x = 0; x < GW - 1; x++) if (ROWS[y][x] === 'o' && ROWS[y][x - 1] !== 'o' && ROWS[y - 1][x] !== 'o') pits.push([(x + 1) * T, (y + 1) * T]);
  for (const [x, y] of pits) for (let b = -26; b < 26; b++) for (let a = -26; a < 26; a++) hot[(y + b) * W + x + a] = 1;
  const toFire = farFrom(hot, W, H, 1), road = of((c, x, y) => c === ':' || (c === '.' && x > 27 && x < 32 && y > 37), { soft: 12, stray: 0.5, seed: 63 }), inRoad = farFrom(road, W, H, 0), toRoad = farFrom(road, W, H, 1);
  const data = Buffer.alloc(W * H * 4, 255), sheet = { data, w: W, h: H };
  const heat = (x, y) => Math.max(0, 1 - toFire[Math.max(0, Math.min(H - 1, Math.round(y))) * W + Math.max(0, Math.min(W - 1, Math.round(x)))] / 92);
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const i = py * W + px;
    let c;
    if (wood[i]) {   // the burned floor of the wood: ash in its hollows
      const g = noise(px, py, 6, 71), v = noise(px, py, 40, 72) * 0.7 + noise(px, py, 13, 73) * 0.3 - Math.min(1, deep[i] / 200) * 0.12;
      c = v > 0.62 ? (g > 0.5 ? '#4f4e52' : '#3a3a3e') : v > 0.5 ? (g > 0.6 ? '#3a3a3e' : '#231d1f') : g > 0.7 ? '#231d1f' : '#17141a';
      if (hash2(px >> 1, py >> 1, 74) > 0.9975) c = '#8e1f1f';
    } else {
      c = ashAt(px, py, { heat, fire: toFire[i], wood: toWood[i], way: road[i] ? Math.max(0, 1 - inRoad[i] / 16) * 0.8 : 0.8 + toRoad[i] / 20, rut: inRoad[i] });
      for (const [x, y] of pits) if (Math.abs(px - x) < 40 && Math.abs(py - y) < 40) c = pitAt(px, py, Math.hypot((px - x) / 31, (py - y) / 28)) || c;
    }
    data.set(rgb(c), i * 4);
  }
  let n = 0;
  for (const r of RUNS) { const wide = r.n * T - 4, k = Math.max(1, Math.round(wide / 104)), w = wide / k; for (let q = 0; q < k; q++) pyre(data, Math.round(r.x * T + 2 + q * w + 1), r.y * T + 1, Math.round(w - 2), r.m * T - 2, ++n); }
  burnedWood(sheet, wood);
  return { width: W, height: H, data };
}
/* the wood after it: spruces burned to the pole, ash still on them, and the broad trees bare */
const BURNED = { '#16241a': '#0b0a0c', '#1f3322': '#17141a', '#2c4a2c': '#231d1f', '#3d6234': '#2f2723', '#4a5a2a': '#3a3a3e', '#557a3e': '#4f4e52', '#6b7a38': '#6a6865', '#73944c': '#6a6865', '#6e4c30': '#3a3a3e', '#553a26': '#2f2723', '#3d2a1d': '#231d1f', '#2a1c14': '#17141a', '#8a6440': '#4f4e52', '#a88457': '#6a6865' };
function burnedWood(sheet, wood) {
  const TS = 'world/townside/', tree = (f) => drawing(TS + f + '.png', BURNED), bare = drawing('world-src/gen-2026-12-26-polish/ash/deadtree.png');
  sow(sheet, (x, y) => wood[y * W + x] === 1, [[tree('town_dead_oak'), 2, 120], [bare, 4, 74], [tree('town_spruce'), 1, 60], [tree('town_spruce_young'), 2, 48]], { step: 40, seed: 101, wild: 16 });
}

/* what the field borrows: Krell's priests' own brazier, still fed */
if (isMain(import.meta.url)) {
  if (!process.argv.includes('--check')) {
    const mine = { tool: 'pyre-ground', place: 'The Pyre Field', set: 'pyre' };
    twin({ ...mine, id: 'pf_brazier', of: 'hold/kh_brazier', what: 'a brazier Krell\'s priests keep fed' });
    twin({ ...mine, id: 'pf_pyre_fire', of: 'hearth/hearth_fire', kind: 'building', anchor: [46, 83], what: 'a pyre with its fire up' });
    twin({ ...mine, id: 'pf_pyre_fire_turned', of: 'hearth/hearth_fire', kind: 'building', anchor: [45, 83], turned: true, what: 'another, so no two side by side burn alike' });
  }
  runPainter({ tool: 'pyre-ground', place: 'The Pyre Field', set: 'pyre', sheet: 'pyre_field_ground', paint: paintPyres });
}
