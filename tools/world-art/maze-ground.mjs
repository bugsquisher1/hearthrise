// ════════════════════════════════════════════════════════════════════════
// tools/world-art/maze-ground.mjs — QUICKTHORN MAZE'S OWN GROUND (2026-12-26). It was flat sand between flat green.
//
//   the hedges   hawthorn clipped square once and let go since: a leafed top, a dark face a man high, berries and may on it, roses along the Rose Walk
//   the ash      what Sister Marl fed them: gray along every root, with bone in it, and what is left of the visitors in the leaves
//   the walks    raked gravel with a brick edge, the lawns still mown in stripes
//   the courts   a floor each (ROOMS): the Gate Lawn's packed gravel, the Rose Walk's petals, the Sundial's and the Fountain's rings of flagstones, Sir Yew's circle of ash,
//                the bulls' churned lawn. Pale and quiet where the party fights (CALM)
//
// Every pixel on hr-world-56-v2, nothing scaled. The walk (src/data/grounds/quickthorn_maze/grid.js) is not touched.
//   node tools/world-art/maze-ground.mjs           writes art/world/maze/quickthorn_maze_ground.png and its pieces (then build.mjs --set maze)
//   node tools/world-art/maze-ground.mjs --check   the committed paint is this file's
// mutant-anchors: none — an import tool; tests/world-assets.mjs judges what it writes
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isMain } from '../../tests/_is-main.mjs';
import { decodePNG, encodePNG } from './png.mjs';
import { ROOT, ART_DIR } from './build.mjs';
import { hash2, noise } from './ground-finish.mjs';
import { rgb, stone } from './stonework.mjs';
import { rockMask, farFrom, faces } from './cavework.mjs';
import { drawing, turf, sow, plant } from './woodwork.mjs';
import GRID from '../../src/data/grounds/quickthorn_maze/grid.js';

const T = 32, ROWS = GRID.rows, GW = ROWS[0].length, GH = ROWS.length, W = GW * T, H = GH * T;

/* where a party fights: [the middle x, y, half width, half height] in tiles, and its floor */
const CALM = Object.freeze([[9.5, 19.4, 5, 3.4, 'gate'], [13.5, 6.5, 5, 2.9, 'rose'], [46.5, 6.5, 5, 2.9, 'dial'], [51.5, 19.4, 4.5, 3.8, 'fount'], [33.4, 32.8, 5.2, 3.2, 'bulls'], [31.5, 19.5, 4.9, 3.8, 'yew']]);
function calm(px, py) {
  const ragged = (noise(px, py, 104, 11) - 0.5) * 0.9 + (noise(px, py, 38, 12) - 0.5) * 0.36;
  let k = 0, room = null;
  for (const [x, y, a, b, of] of CALM) { const paved = of === 'dial' || of === 'fount', r = Math.hypot((px / T - x) / a, (py / T - y) / b), v = 1.36 - r + (paved ? 0.25 : 1) * ragged * Math.min(1, r); if (v > k) { k = v; room = of; } }
  return { k: Math.max(0, Math.min(1, k * 1.6)), room };
}
/* each court's floor worn pale: its middle tone, the one under it, the one over it */
const ROOMS = Object.freeze({ gate: ['#8a6440', '#6e4c30', '#a88457'], rose: ['#8a6440', '#6e4c30', '#a88457'], bulls: ['#8a6440', '#6e4c30', '#a88457'], dial: ['#6a6865', '#4f4e52', '#8a867d'], fount: ['#6a6865', '#4f4e52', '#8a867d'], yew: ['#6a6865', '#4f4e52', '#8a867d'] });
const MOWN = [['#16241a', '#1f3322', '#2c4a2c', '#3d6234', '#557a3e'], ['#1f3322', '#2c4a2c', '#3d6234', '#4a5a2a', '#6b7a38']];

/* ── hedges ─────────────────────────────────────────────────────────── */
/** Clipped leaves at a px: rows of small leaves over their own shade, in clumps, each lit on top. `tones` dark to light, five. */
function leaves(px, py, tones, seed) {
  const j = Math.floor(py / 4), sx = px + Math.floor(hash2(j, 0, seed) * 5) + (hash2(px >> 3, j, seed + 1) > 0.6 ? 2 : 0), i = Math.floor(sx / 5), a = sx - i * 5, b = py - j * 4, p = hash2(i, j, seed + 7);
  const clump = noise(px, py, 11, seed + 6) * 0.58 + noise(px, py, 40, seed + 5) * 0.42 + (p - 0.5) * 0.16, n = clump > 0.62 ? 3 : clump > 0.44 ? 2 : clump > 0.3 ? 1 : 0;
  const u = p > 0.5 ? a : 3 - a, on = p > 0.14 && u >= 0 && ((b === 0 && (u === 1 || u === 2)) || (b === 1 && u < 4) || (b === 2 && u < 3));
  return tones[Math.max(0, Math.min(4, on ? (b === 0 || (b === 1 && u === 0) ? n + 1 : n) : n - 1))];
}
const TOP = ['#16241a', '#1f3322', '#2c4a2c', '#3d6234', '#557a3e'], FACE = ['#0b0a0c', '#16241a', '#16241a', '#1f3322', '#2c4a2c'];
/* what flowers on them: haws everywhere, roses down the Rose Walk, white may round the Sundial */
const BLOOM = (px, py) => (px < 22 * T && py < 11 * T ? ['#c23a2a', '#8e1f1f', '#dcae86', 0.93] : px > 38 * T && py < 11 * T ? ['#c9bfa0', '#aaa49a', '#e6dcbc', 0.94] : ['#8e1f1f', '#5e1a1f', '#c23a2a', 0.965]);
function hedge(px, py, { rise, deep, run }, side, i) {
  const h = rise[i], high = Math.min(15, deep[i] * 0.55, 6 + run[i] * 1.4) + (noise(px, py, 7, 31) - 0.5) * 3, face = h > 0 && h <= high;
  let c = face ? leaves(px, py, h < 4 ? ['#0b0a0c', '#0b0a0c', '#16241a', '#16241a', '#1f3322'] : FACE, 33) : leaves(px, py, TOP, 33);
  if (!face && h > 0 && h < high + 2.4 && noise(px, py, 9, 34) > 0.36) c = hash2(px >> 1, 1, 35) > 0.4 ? '#73944c' : '#557a3e';          /* the clipped lip, where the light catches it */
  else if (!face && side < 2.2) c = side < 1.1 ? '#16241a' : c === '#557a3e' ? '#73944c' : '#3d6234';
  const cx = Math.floor(px / 5), cy = Math.floor(py / 5), [a, b, d, rare] = BLOOM(px, py), at = hash2(cx, cy, 36);
  if (at > rare && noise(px, py, 46, 37) > 0.44 && side > 3) {
    const u = px - cx * 5, v = py - cy * 5;
    if (rare < 0.95 ? (u < 4 && v < 4 && !((u === 0 || u === 3) && (v === 0 || v === 3))) : (u < 2 && v < 2)) c = face ? b : u + v < 2 ? d : u + v > 3 ? b : a;
  }
  return c;
}

/* ── the open ground ────────────────────────────────────────────────── */
/** Flagstones laid in rings round a middle (px): null in the joint's dark, its tone else. */
function rings(px, py, mx, my, [mid, low, high], seed) {
  const dx = px - mx, dy = (py - my) * 1.12, r = Math.hypot(dx, dy) + (noise(px, py, 16, seed) - 0.5) * 2.4, ring = Math.floor(r / 17), n = Math.max(5, Math.round(ring * 5.2)), a = (Math.atan2(dy, dx) / (Math.PI * 2) + 1 + hash2(ring, 1, seed) * 0.4) * n, seg = Math.floor(a), off = r - ring * 17, arc = (a - seg) * (Math.PI * 2 * Math.max(8, r)) / n;
  if (ring === 0) return off < 9 ? mid : off < 11 ? high : low;
  const p = hash2(ring * 97 + (seg % n), 2, seed);
  if (off < 1.3 || arc < 1.3) return noise(px, py, 22, seed + 3) > 0.62 ? '#4a5a2a' : low;
  if ((off < 2.4 || arc < 2.4) && p > 0.4) return high;
  return p > 0.93 ? low : p < 0.06 ? '#5c6c7a' : mid;
}
function groundAt(px, py, toHedge, north, toLawn, inLawn, lawn) {
  const { k, room } = calm(px, py), grain = noise(px, py, 6, 18), blot = noise(px, py, 15, 17);
  let c;
  if (lawn) {   /* mown in stripes, and not for a while now */
    const band = Math.floor((px * 0.9 + py * 0.44 + (noise(px, py, 60, 22) - 0.5) * 8) / 26) & 1;
    c = turf(px, py, MOWN[band], 21, 0.3 + (noise(px, py, 80, 24) > 0.6 ? 0.5 : 0));
    if (inLawn < 3.4 && noise(px, py, 30, 25) > 0.3) c = inLawn < 0.8 ? '#231d1f' : (px + py * 3) % 11 < 1 ? '#231d1f' : inLawn < 1.8 ? '#8a867d' : '#4f4e52';   /* the edging stones */
    else if (hash2(px >> 1, py >> 1, 26) > 0.9972) c = hash2(px >> 1, py >> 1, 27) > 0.5 ? '#c9bfa0' : '#c49a5c';
  } else {      /* gravel, the rake's lines still in it */
    const s = stone(px, py, 7, 5, 51, 5), p = hash2(s.id, 1, 53), v = py + (noise(px * 0.4, py, 40, 54) - 0.5) * 30, q = ((v % 7) + 7) % 7;
    c = s.edge < 0.7 ? '#3d2a1d' : p > 0.9 ? '#8a6440' : p > 0.5 ? '#6e4c30' : '#553a26';
    if (q < 1 && noise(px, py, 50, 55) > 0.42) c = '#3d2a1d';
    if (p > 0.965 && s.lit) c = '#8a867d';
    if (toLawn < 3 + grain * 3) c = '#3d2a1d';
  }
  /* where they fight */
  const paved = room === 'dial' || room === 'fount', pale = k - 0.36 - (blot - 0.5) * (paved ? 0.2 : 0.7);
  if (pale > -0.16 && room) {
    const tones = ROOMS[room], [mid, low, high] = tones, at = CALM.find((r) => r[4] === room);
    if (paved) { if (pale > 0) { c = rings(px, py, at[0] * T, at[1] * T, tones, room === 'dial' ? 61 : 65); if (pale < 0.08 && grain > 0.5) c = low; } }
    else if (pale > 0.04) {
      const s = stone(px, py * 1.3, 58, 40, 41, 14);
      c = pale < 0.22 && grain > 0.6 ? low : mid;
      if (room === 'gate') {   /* fine gravel, still in the rings the rake left */
        const r = Math.hypot(px - at[0] * T, (py - at[1] * T) * 1.25) + (noise(px, py, 34, 58) - 0.5) * 9, q = r % 13;
        if (r > 12 && noise(px, py, 42, 59) > 0.34) { if (q < 1.3) c = '#7a4f26'; else if (q < 2.5 && grain > 0.5) c = high; }
        if (hash2(px >> 1, py, 46) > 0.985) c = hash2(px, py, 47) > 0.5 ? low : high;
      }
      if (room === 'rose' && hash2(px >> 1, py >> 1, 48) > 0.994 - Math.max(0, 0.5 - pale) * 0.03) c = hash2(px, py >> 1, 49) > 0.5 ? '#8e1f1f' : '#5e1a1f';
      if (room === 'bulls') { const u = noise(px * 0.8, py * 1.5, 13, 50); if (u > 0.78) c = low; else if (u > 0.74) c = high; if (pale < 0.34 && turf(px, py, [low, low, mid, mid, '#4a5a2a'], 52, 0.5) === '#4a5a2a') c = '#4a5a2a'; }
      if (room === 'yew') { const u = noise(px * 0.6, py * 1.3, 24, 56); if (u > 0.76) c = grain > 0.4 ? high : mid; else if (u < 0.2) c = low; if (hash2(px >> 1, py, 57) > 0.997) c = '#c9bfa0'; }
      else if (s.edge < 1 && noise(px, py, 24, 43) > 0.6) c = low;
    } else if (grain > (pale > -0.06 ? 0.3 : 0.56)) c = low;
  }
  /* the ash at the roots, bone in it, and the hedge's own shade */
  const ash = 7 + noise(px, py, 44, 71) * 26 - (blot - 0.5) * 12;
  if (toHedge < ash && noise(px, py, 90, 72) > 0.4) { if (grain > 0.42 + toHedge / ash * 0.3) c = grain > 0.8 ? '#8a867d' : grain > 0.6 ? '#6a6865' : '#4f4e52'; if (hash2(px >> 1, py, 73) > 0.991) c = '#c9bfa0'; }
  if (toHedge < 2.5) c = '#16241a'; else if (north < 9 + blot * 5) c = ({ '#8a867d': '#4f4e52', '#6a6865': '#3a3a3e', '#4f4e52': '#2c2e33', '#a88457': '#6e4c30', '#8a6440': '#553a26', '#6e4c30': '#3d2a1d', '#553a26': '#2a1c14', '#3d2a1d': '#231d1f', '#557a3e': '#2c4a2c', '#3d6234': '#1f3322', '#2c4a2c': '#16241a', '#4a5a2a': '#1f3322', '#6b7a38': '#2c4a2c', '#c9bfa0': '#8a867d' })[c] || c;
  else if (toHedge < 5 + blot * 5 && grain > 0.5) c = '#1f3322';
  return c;
}

/* ── what stands in the leaves ──────────────────────────────────────── */
const TS = 'world/townside/', PO = 'world-src/gen-2026-12-26-polish/wick/';
/* the wood past the hedges, dark: whatever the drawing's own colors are */
const DIM = (c) => { const [r, g, b] = rgb(c); return g >= r && g >= b ? (g > 0x80 ? '#3d6234' : g > 0x60 ? '#2c4a2c' : g > 0x40 ? '#1f3322' : g > 0x20 ? '#16241a' : '#0b0a0c') : r > 0xa0 ? '#6e4c30' : r > 0x70 ? '#553a26' : r > 0x40 ? '#3d2a1d' : '#231d1f'; };
/* an oak in leaf: green all over, its light from the drawing's own */
const LEAFED = (c) => { const [r, g, b] = rgb(c), l = r * 0.3 + g * 0.59 + b * 0.11; return l > 130 ? '#557a3e' : l > 100 ? '#3d6234' : l > 70 ? '#2c4a2c' : l > 40 ? '#1f3322' : l > 22 ? '#16241a' : '#0b0a0c'; };
/* the visitors: [x, y in tiles, which] */
const LOST = Object.freeze([[24.6, 11.4, 0], [40.5, 17.4, 1], [8.6, 27.9, 1], [29.6, 12.9, 1], [46.4, 26.4, 0], [15.6, 31.4, 0], [55.4, 13.2, 1], [22.6, 27, 1]]);

/** The whole paint: { width, height, data }. */
export function paintMaze() {
  const { mask: wall } = rockMask(ROWS, (c) => c === '#', { soft: 6, stray: 0.2, scale: 20, seed: 361 }), { mask: lawn } = rockMask(ROWS, (c) => c === ':', { soft: 9, stray: 0.16, scale: 60, seed: 362 });
  for (let i = 0; i < wall.length; i++) if (wall[i]) lawn[i] = 0;
  const f = faces(wall, W, H), toHedge = farFrom(wall, W, H, 1), side = farFrom(wall, W, H, 0), toLawn = farFrom(lawn, W, H, 1), inLawn = farFrom(lawn, W, H, 0);
  const cell = (px, py) => ROWS[Math.max(0, Math.min(GH - 1, Math.floor(py / T)))][Math.max(0, Math.min(GW - 1, Math.floor(px / T)))];
  const data = Buffer.alloc(W * H * 4, 255), sheet = { data, w: W, h: H }, north = new Uint8Array(W).fill(99);
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const i = py * W + px; north[px] = wall[i] ? 0 : Math.min(99, north[px] + 1);
    data.set(rgb(wall[i] ? hedge(px, py, f, side[i], i) : groundAt(px, py, toHedge[i], north[px], toLawn[i], inLawn[i], lawn[i])), i * 4);
  }
  /* past the last hedge nobody clips anything */
  const wild = (x, y) => wall[y * W + x] === 1 && side[y * W + x] > 26;
  sow(sheet, wild, [[drawing(PO + 'oak.png', LEAFED), 3, 54], [drawing('world/common/pine.png', DIM), 2, 34], [drawing(TS + 'town_shrub_low.png', DIM), 5, 26]], { step: 26, seed: 391, wild: 10, shade: '#17141a', kindAt: (x, y) => (y < 58 ? [2] : [0, 1, 2]) });
  const men = [drawing('world/glade/mg_vined_bones.png'), drawing('world/sewer/bones.png')];
  for (const [x, y, n] of LOST) plant(sheet, men[n], Math.round(x * T), Math.round(y * T), { solid: (a, b) => cell(a, b) === '#' && wall[b * W + a] === 1 });
  return { width: W, height: H, data };
}

/* ── the pieces that stand on it ────────────────────────────────────── */
/** A yew clipped to `shape(u, v)` (u from its middle, v up from its foot, px) in a stone pot. */
function topiary(w, h, seed, shape) {
  const data = Buffer.alloc(w * h * 4), put = (x, y, c) => { if (x >= 0 && y >= 0 && x < w && y < h) data.set([...rgb(c).slice(0, 3), 255], (y * w + x) * 4); }, m = w >> 1, on = (x, y) => shape(x - m, h - 1 - y - 13) === true;
  for (let v = 0; v < 13; v++) { const half = v > 9 ? 10 : 6 + Math.floor(v * 0.35); for (let u = -half; u <= half; u++) put(m + u, h - 1 - v, Math.abs(u) === half || v === 0 || v === 12 ? '#17141a' : v === 9 ? '#3a3a3e' : u < -half * 0.3 ? '#8a867d' : u < half * 0.4 ? '#6a6865' : '#4f4e52'); }
  for (let y = 0; y < h - 13; y++) for (let x = 0; x < w; x++) {
    if (!on(x, y)) { if (Math.abs(x - m) < 2 && y > h - 24) put(x, y, x < m ? '#6e4c30' : '#3d2a1d'); continue; }
    const rim = !on(x - 1, y) || !on(x + 1, y) || !on(x, y - 1) || !on(x, y + 1), lit = !on(x - 3, y - 3), dark = !on(x + 4, y + 3);
    put(x, y, rim ? '#0b0a0c' : leaves(x, y, dark ? ['#0b0a0c', '#16241a', '#1f3322', '#1f3322', '#2c4a2c'] : lit ? ['#2c4a2c', '#3d6234', '#557a3e', '#557a3e', '#73944c'] : TOP, seed));
  }
  return { width: w, height: h, data };
}
const IRONED = (c) => { const [r, g, b] = rgb(c), l = r * 0.3 + g * 0.59 + b * 0.11; return l > 180 ? '#6e727a' : l > 120 ? '#4a4d54' : l > 60 ? '#2c2e33' : '#17141a'; };
const PIECES = Object.freeze([
  ['qm_topiary_cone', 'homes/hm_topiary', () => topiary(34, 66, 501, (u, v) => v >= 0 && v < 52 && Math.abs(u) <= 14 * (1 - v / 54)), 'a yew clipped to a cone'],
  ['qm_topiary_tiers', 'homes/hm_topiary', () => topiary(34, 64, 507, (u, v) => Math.hypot(u, v - 11) < 13 || Math.hypot(u, v - 30) < 9.6 || Math.hypot(u, v - 44) < 6.4), 'a yew clipped to three balls'],
  ['qm_iron_rail', 'homes/hm_picket_fence', () => { const p = drawing('world/homes/hm_picket_fence.png', IRONED), data = Buffer.alloc(p.w * p.h * 4); for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) { const c = p.at(x, y); if (c) data.set([...rgb(c).slice(0, 3), 255], (y * p.w + x) * 4); } return { width: p.w, height: p.h, data }; }, 'the low rail round the bulls'],
]);

if (isMain(import.meta.url)) {
  const file = join(ROOT, ART_DIR, 'maze', 'quickthorn_maze_ground.png'), img = paintMaze();
  if (process.argv.includes('--check')) {
    const same = Buffer.compare(Buffer.from(decodePNG(readFileSync(file)).data), img.data) === 0;
    console.log(same ? '✓ maze-ground: the committed paint is this file\'s' : '✗ maze-ground: quickthorn_maze_ground.png is not what this file paints: run it, then build.mjs --set maze');
    process.exit(same ? 0 : 1);
  }
  writeFileSync(file, encodePNG(img));
  for (const [id, of, draw, what] of PIECES) {
    const p = draw();
    writeFileSync(join(ROOT, ART_DIR, 'maze', id + '.png'), encodePNG(p));
    writeFileSync(join(ROOT, ART_DIR, 'maze', id + '.json'), JSON.stringify({ id, class: 'fixture', style: 's1', drawn: 'tools/world-art/maze-ground.mjs', of, material: 'native', source: id + '.png', frame: [p.width, p.height], anchor_px: [p.width >> 1, p.height - 1], footprint: [1, 1],
      anims: [{ name: 'idle', fps: 0, loop: false, dirs: { s: 1 } }], notes: 'Quickthorn Maze: ' + what + ', by tools/world-art/maze-ground.mjs.' }, null, 2) + '\n');
  }
  console.log('maze-ground: ' + W + 'x' + H + ' painted');
}
