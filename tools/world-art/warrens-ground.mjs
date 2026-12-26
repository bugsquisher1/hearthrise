// ════════════════════════════════════════════════════════════════════════
// tools/world-art/warrens-ground.mjs — THE COPPERCAP WARRENS' OWN ROCK (2026-12-26). They wore one gray floor from end to end and a wall a tile high.
//
//   the halls    a floor each (HALLS): the Spoil Heap's brown tip, the Copper Face's green seeps, the Tool Store's boards, coal dust in the Gallery, squared
//                stone in the Foreman's Cut, the Chief's straw. Pale and quiet where the party fights (CALM), bare rock in slabs toward the walls
//   the ways     brown earth the goblins carry about on their feet, from the adit down to the Chief's Hall, with the ruts of the ore carts
//   the walls    broken rock with a worn, rounded outline (cavework.mjs), the copper in it where they dig for it, and what they built against it (STANDS:
//                drawn into the sheet and onto rock only, so it hides nobody)
//   the Drop     the rock goes down in steps, and there is green water a long way under it
//
// Every pixel on hr-world-56-v2, nothing scaled. The walk (coppercap_warrens.grid.js) is not touched.
//   node tools/world-art/warrens-ground.mjs           writes art/world/warren/warrens_ground.png (then build.mjs --set warren)
//   node tools/world-art/warrens-ground.mjs --check   the committed paint is this file's
// mutant-anchors: none — an import tool; tests/world-assets.mjs judges what it writes
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isMain } from '../../tests/_is-main.mjs';
import { decodePNG, encodePNG } from './png.mjs';
import { ROOT, ART_DIR } from './build.mjs';
import { hash2, noise } from './ground-finish.mjs';
import { rgb, stone, DOWN, VOID, JOINT } from './stonework.mjs';
import { rockMask, farFrom, faces } from './cavework.mjs';
import GRID from '../../src/data/world/maps/coppercap_warrens.grid.js';

const T = 32, ROWS = GRID.rows, GW = ROWS[0].length, GH = ROWS.length, W = GW * T, H = GH * T;
const cell = (px, py) => (ROWS[Math.floor(py / T)] || '')[Math.floor(px / T)] || '#';

/* the ways, in tiles: the adit, the Spoil Heap, the Copper Face, the Tool Store, over the Drop, the Coal Gallery, the Foreman's Cut, the Hall, and up the ramp */
const WAY = [[9, -1], [9.6, 6], [13.4, 11], [22, 10.6], [29, 10.8], [37, 8.6], [46, 9], [52, 11], [52, 18], [51.5, 25], [53, 33], [45, 33.4], [38, 32.6], [27, 33], [17, 33], [8, 31.4], [8.5, 25], [8.5, 15], [12, 11.4]];
const SEGS = WAY.slice(1).map((b, i) => [WAY[i], b]);
function way(px, py) {
  let d = 999;
  for (const [[ax, ay], [bx, by]] of SEGS) {
    const dx = (bx - ax) * T, dy = (by - ay) * T, t = Math.max(0, Math.min(1, ((px - ax * T) * dx + (py - ay * T) * dy) / (dx * dx + dy * dy)));
    d = Math.min(d, Math.hypot(px - ax * T - dx * t, py - ay * T - dy * t));
  }
  return d;
}

/* where a party fights: [the middle x, y, half width, half height] in tiles */
const CALM = Object.freeze([[13.4, 11.4, 4.6, 2.9], [37.4, 8.6, 4.6, 2.7], [52.4, 11.4, 3.8, 2.8], [53.4, 34.2, 4.6, 2.8], [26.4, 33.4, 4.8, 2.7], [7.6, 31.4, 5, 2.8]]);
/** 1 in the middle of a fight's ground, 0 outside it. */
function calm(px, py) {
  let k = 0;
  for (const [x, y, a, b] of CALM) k = Math.max(k, 1.32 - Math.hypot((px / T - x) / a, (py / T - y) / b));
  return Math.max(0, Math.min(1, k * 1.6));
}

/* the halls: [x0, y0, x1, y1] in tiles, the first a px falls in (its edge wandering) */
const HALLS = Object.freeze([['spoil', 0, 0, 22.5, 24], ['copper', 22.5, 0, 45.5, 20], ['store', 45.5, 0, 60, 20.5], ['coal', 42.5, 22, 60, 40], ['cut', 19.5, 22, 42.5, 40], ['chief', 0, 24, 19.5, 40]]);
const hallAt = (px, py) => { const x = px / T + (noise(px, py, 60, 61) - 0.5) * 3, y = py / T + (noise(px, py, 60, 62) - 0.5) * 3; return (HALLS.find(([, a, b, c, d]) => x >= a && x < c && y >= b && y < d) || HALLS[0])[0]; };

const UP = { '#17141a': '#231d1f', '#231d1f': '#2f2723', '#2c2e33': '#3a3a3e', '#2f2723': '#3a3a3e', '#3a3a3e': '#4f4e52', '#4a4d54': '#6a6865', '#4f4e52': '#6a6865', '#6a6865': '#8a867d', '#2a1c14': '#3d2a1d', '#3d2a1d': '#553a26', '#553a26': '#6e4c30', '#6e4c30': '#8a6440', '#8a6440': '#a88457', '#4a2e18': '#6e4c30', '#2e4a52': '#4f7a80' };
const down = (c) => DOWN[c] || { '#4a4d54': '#3a3a3e', '#8a6440': '#6e4c30', '#8a867d': '#6a6865', '#a88457': '#8a6440', '#4f7a80': '#2e4a52', '#2e4a52': '#16241a', '#4a5a2a': '#2f2723' }[c] || c;
const pick = (p, list) => list[Math.min(list.length - 1, Math.floor(p * list.length))];

/** The copper in the rock at a px, or null: a crack that swells and pinches out, a bright heart in a brown edge, green where `wet`. */
function copper(px, py, seed, thin, wet) {
  const swell = noise(px, py, 44, seed + 3), v = Math.abs(noise(px, py, 96, seed) - 0.5) * 100 + (noise(px, py, 9, seed + 1) - 0.5) * 3.4, t = thin * Math.max(0, swell * 2.6 - 0.7);
  if (v > t) return null;
  if (wet > 0.58) return v < t * 0.25 && noise(px, py, 5, seed + 2) > 0.55 ? '#86b4b4' : v < t * 0.62 ? '#4f7a80' : '#2e4a52';
  return v < t * 0.3 && noise(px, py, 5, seed + 2) > 0.58 ? '#cfa25c' : v < t * 0.62 ? '#a8743a' : '#7a4f26';
}

/* the boards the goblins laid over the wet end of the Tool Store: [x, y, w, h] in tiles, boards running across */
const BOARDS = Object.freeze([[48.2, 15.3, 8.2, 3.5]]);
function boardAt(px, py) {
  for (const [x, y, w, h] of BOARDS) {
    const a = px - x * T, b = py - y * T; if (b < 0 || b >= h * T) continue;
    const r = Math.floor(b / 9), in0 = hash2(r, 1, 71 + x) * 20, in1 = hash2(r, 2, 71 + x) * 22; if (a < in0 || a >= w * T - in1) continue;
    const seg = Math.floor((a + hash2(r, 3, 72) * 60) / 74), id = hash2(seg, r, 73 + x), along = (a + hash2(r, 3, 72) * 60) % 74, row = b - r * 9;
    if (id > 0.9) return null;   // a board gone
    if (row < 1 || along < 1.2) return '#17141a';
    if (along < 4 && row > 3 && row < 6) return '#2c2e33';   // its nail
    const c = pick(id * 1.1, ['#553a26', '#6e4c30', '#553a26', '#4a2e18']), g = noise(px * 0.25, py * 2.2, 7, 74);
    return row < 2.2 ? UP[c] : g > 0.7 ? down(c) : c;
  }
  return null;
}

/* ── the floor ──────────────────────────────────────────────────────── */
/** `wall`, `drop`: how far the nearest rock and the Drop are, in art px. */
function floorAt(px, py, wall, drop) {
  const edge = Math.min(wall, drop + 6), k = calm(px, py), hall = hallAt(px, py), grain = noise(px, py, 6, 18), blot = noise(px, py, 15, 17), wet = noise(px, py, 66, 15);
  const board = boardAt(px, py); if (board && wall > 5) return board;
  /* bare rock: slabs, squared in the Foreman's Cut */
  const s = hall === 'cut' ? stone(px, py, 40, 27, 63, 3) : stone(px, py, 34, 25, 13, 9), p = hash2(s.id, 1, 14);
  let c = s.edge < 1.3 ? JOINT : pick(p, hall === 'coal' ? ['#3a3a3e', '#2c2e33', '#4f4e52'] : hall === 'cut' ? ['#4f4e52', '#4a4d54', '#6a6865', '#4f4e52'] : hall === 'chief' ? ['#4f4e52', '#3a3a3e', '#2f2723', '#4f4e52'] : ['#4f4e52', '#4a4d54', '#4f4e52', '#3a3a3e', '#6a6865']);
  if (s.edge >= 1.3) {
    if (s.edge < 3 && s.lit) c = UP[c] || c;
    else if (s.edge < 2.6) c = down(c);
    else if (grain > 0.74) c = down(c);
    else if (hall === 'cut' && ((px + py * 2) % 9 === 0) && blot > 0.55) c = down(c);   // the marks of the chisel
    if (hall === 'copper' || (hall === 'spoil' && px > 14 * T)) { const v = k < 0.5 && copper(px, py, 21, hall === 'copper' ? 4 : 2.4, 0.3); if (v) c = v; }
  } else if (blot > 0.6) c = '#2a1c14';
  /* what lies over it: dust everywhere the goblins walk, thinning to the walls */
  const dust = edge + (noise(px, py, 46, 11) - 0.5) * 60 + (blot - 0.5) * 20 + k * 40;
  if (dust > 34) c = s.edge < 1.2 && noise(px, py, 22, 19) > 0.4 + k * 0.12 ? '#4f4e52' : grain > 0.84 - k * 0.04 ? (k > 0.5 ? '#6a6865' : '#4f4e52') : grain < 0.1 && k < 0.4 ? '#4f4e52' : k > 0.42 - (blot - 0.5) * 0.7 ? '#6a6865' : s.edge < 3 && s.lit ? '#6a6865' : p > 0.5 ? '#4f4e52' : '#4a4d54';
  else if (dust > 28 && grain > 0.42) c = '#4f4e52';
  /* the seeps on the Copper Face and by the Drop: green over the slabs, with a bright skin */
  if ((hall === 'copper' || hall === 'store') && k < 0.45) {
    const seep = wet + (blot - 0.5) * 0.22 - k * 0.5 - (edge > 46 ? (edge - 46) / 90 : 0);
    if (seep > 0.68) {   // a crust, thick in the joints and speckled on the slabs: never a sheet of it, which would read as water
      const crust = noise(px * 0.8, py * 1.4, 7, 64);
      if (s.edge < 1.3) c = JOINT; else if (s.edge < 3.4 && crust > 0.46) c = s.lit ? '#4f7a80' : '#2e4a52'; else if (crust > 0.72) c = crust > 0.8 ? '#4f7a80' : '#2e4a52';
    }
  }
  /* coal dust: black drifts out of the Gallery's walls */
  if (hall === 'coal') {
    const soot = 46 - edge + (noise(px, py, 40, 65) - 0.5) * 70 + (blot - 0.5) * 24 - k * 60;
    if (soot > 8) c = grain > 0.78 ? '#3a3a3e' : grain > 0.4 ? '#231d1f' : '#17141a'; else if (soot > 0) c = down(down(c)); else if (soot > -7) c = down(c);
  }
  /* the trodden ways, ragged, with the ruts of the carts */
  const w = way(px, py) + (noise(px, py, 74, 16) - 0.42) * 54 + (blot - 0.5) * 20, brown = hall === 'spoil' ? 12 : 0;
  const open = k < 0.24 + (blot - 0.5) * 0.3;   // the fights stand on pale dust, never on the brown
  if (open && w < 17 + brown && dust > 10) c = grain > 0.86 ? '#8a6440' : grain > 0.5 ? '#553a26' : grain > 0.14 ? '#6e4c30' : '#3d2a1d';
  else if (open && w < 22 + brown && dust > 10 && grain > 0.46) c = '#553a26';
  /* the Spoil Heap: earth tipped out of the carts */
  if (hall === 'spoil') { const tip = noise(px, py, 88, 66) + (blot - 0.5) * 0.14 - k * 0.34; if (tip > 0.6) c = grain > 0.8 ? '#6e4c30' : grain > 0.3 ? '#553a26' : '#3d2a1d'; else if (tip > 0.57 && grain > 0.4) c = '#3d2a1d'; }
  /* the Chief's Hall: straw trodden into the floor, thick by his seat */
  if (hall === 'chief') {
    const seat = 0.14 * Math.max(0, Math.min(1, 2 - px / (4.5 * T))), rim = 0.34 * Math.max(0, 1 - Math.min(20 - px / T, py / T - 23.5) / 3.4);   // thick by the seat, thin at the ways in
    const st = noise(px, py, 70, 67) + seat - rim - k * 0.22 + (blot - 0.5) * 0.16;
    if (st > 0.56) { const a = noise(px * 0.35, py * 1.7, 6, 68), b = noise(px * 1.7, py * 0.35, 6, 69); c = a > 0.7 ? '#a88457' : b > 0.7 ? '#8a6440' : a < 0.3 ? '#3d2a1d' : '#6e4c30'; if (st < 0.6 && grain < 0.5) c = '#553a26'; }
  }
  /* rock come off the walls, lying along their feet, ore in it where they dig */
  if (wall < 3 + noise(px, py, 34, 36) * 25 && noise(px, py, 30, 37) > 0.43) {
    const r = stone(px, py, 11, 8, 38, 4), q = hash2(r.id, 1, 39), ore = hall === 'copper' || hall === 'spoil' ? 0.86 : 0.97;
    if (q > 0.3) return r.edge < 1.2 ? VOID : r.lit ? (q > ore ? '#cfa25c' : hall === 'coal' ? '#3a3a3e' : '#6a6865') : q > ore ? '#a8743a' : hall === 'coal' ? (q > 0.6 ? '#17141a' : '#231d1f') : q > 0.6 ? '#3a3a3e' : '#2f2723';
  }
  /* chips off the carts */
  if (hash2(px >> 1, py >> 1, 26) > 0.9975 && wall > 12 && k < 0.6) c = hash2(px >> 1, py >> 1, 27) > 0.6 && hall !== 'coal' ? '#a8743a' : UP[c] || c;
  /* the wall's shade, longer under a face than beside one */
  if (wall < 4 + blot * 9) c = down(down(c)); else if (wall < 12 + blot * 13) c = down(c);
  if (drop < 2.4) c = '#8a867d'; else if (drop < 5) c = '#4f4e52'; else if (drop < 8 + blot * 7) c = down(c);
  return c;
}

/* ── the Drop ───────────────────────────────────────────────────────── */
/** `under`: how far down from the rim over it; `rim`: how far the nearest floor or rock is. */
function dropAt(px, py, under, rim) {
  const s = stone(px, py * 1.2, 22, 15, 31, 6), ledge = 26 + noise(px, 0, 26, 32) * 26;
  if (under < 1.5) return VOID;
  if (under < ledge) { const c = s.edge < 1.3 ? VOID : s.lit && s.edge < 3 ? '#4f4e52' : hash2(s.id, 1, 33) > 0.5 ? '#3a3a3e' : '#2f2723', v = copper(px, py, 34, 4, 0.3); return under > ledge * 0.62 ? down(down(c)) : v || c; }
  const w = noise(px * 0.5, py * 1.7, 9, 35);
  return rim < 6 ? VOID : w > 0.74 ? '#4f7a80' : w > 0.6 ? '#2e4a52' : w > 0.36 ? '#16241a' : VOID;
}

/* ── the walls ──────────────────────────────────────────────────────── */
/** The rock face over a floor, `h` px up from its foot; null above its lip. `deep` is how much rock there is to stand up, `run` how far the face goes on. */
function faceAt(px, py, h, deep, run, hall) {
  const tall = (0.5 + 0.5 * Math.sqrt(1 - (1 - run / 24) ** 2)) * Math.min(deep > 92 ? 58 + (noise(px, 0, 90, 40) - 0.5) * 34 : 54, deep * 0.62) + (noise(px, py, 16, 41) - 0.5) * 9;
  if (h < 2) return VOID;
  if (h > tall) return null;
  if (h > tall - 3) return h > tall - 1.6 ? '#8a867d' : '#6a6865';
  const s = stone(px + h * 0.25, py, 27, 17, 42, 11), p = hash2(s.id, 1, 43), t = h / tall;
  if (s.edge < 1.4) return t < 0.4 ? VOID : JOINT;
  let c = pick(p, hall === 'coal' ? ['#2c2e33', '#231d1f', '#3a3a3e', '#2c2e33'] : hall === 'chief' || hall === 'spoil' ? ['#3a3a3e', '#2f2723', '#3a3a3e', '#4f4e52', '#3d2a1d'] : ['#3a3a3e', '#2f2723', '#4f4e52', '#3a3a3e', '#2c2e33']);
  if (s.edge < 3.6 && s.lit) c = UP[c] || c; else if (s.edge < 3) c = down(c);
  else if (noise(px, py, 5, 44) > 0.72) c = down(c);
  if (t > 0.72 && s.edge > 3 && noise(px, py, 9, 46) > 0.5) c = UP[c] || c;
  const rich = hall === 'copper' ? 9 : hall === 'spoil' ? 5.5 : hall === 'store' ? 4 : 0, v = rich && copper(px, py, 45, rich, noise(px, py, 60, 47));
  if (v) c = v;
  else if (hall === 'coal') { const b = Math.abs(noise(px * 0.5, py + px * 0.18, 40, 48) - 0.5); if (b < 0.05) c = b < 0.012 && noise(px, py, 5, 49) > 0.55 ? '#4a4d54' : VOID; }   // the seam
  if (h < 9 + noise(px, 0, 9, 49) * 8) c = down(c);
  return c;
}
/** The rock from above: a broken rim round every hall, then the dark. */
function topAt(px, py, out) {
  const n = out + (noise(px, py, 14, 51) - 0.5) * 9, s = stone(px, py, 21, 17, 52, 7), p = hash2(s.id, 1, 53);
  if (n < 1 || s.edge < 1.4) return VOID;
  if (n < 13) return s.lit && s.edge < 3.4 ? '#4f4e52' : p > 0.5 ? '#2f2723' : '#2c2e33';
  if (n < 26) return s.lit && s.edge < 3 ? '#2f2723' : p > 0.4 ? '#231d1f' : JOINT;
  return n < 44 && p > 0.5 ? JOINT : VOID;
}

/* ── what the goblins built against the rock ────────────────────────── */
/* the drawing, [the tile of its foot x, y, turned round]; drawn on rock only (and the px of floor the wall already shades) */
const PICS = 'gen-2026-12-26-noon/cw/';
const STANDS = Object.freeze([
  /* the Spoil Heap: the oldest gallery */
  ['gallery', 16.25, 7.1],
  /* the Copper Face: the scaffold they cut the high vein from, and a gallery into it */
  ['scaffold', 24.4, 7.1], ['stalagmites', 29, 5.1], ['gallery', 45, 7.1, true],
  /* the Tool Store: the washing over the back wall, and everything they ever stole that was copper */
  ['pot_line', 53, 3.05], ['hoard', 48, 16.15],
  /* the Coal Gallery */
  ['gallery', 45, 27.1],
  /* the Foreman's Cut: the tunnel that came down, and where the diggers sleep */
  ['cave_in', 20, 31.15], ['stalagmites', 27.5, 26.05], ['nest', 38, 31.1],
  /* the Chief's Hall */
  ['chief_seat', 2.7, 29.15],
]);
function stands(data, wall) {
  for (const [id, x, y, turned] of STANDS) {
    const p = decodePNG(readFileSync(join(ROOT, 'art/world-src', PICS + id + '.png'))), x0 = Math.round(x * T - p.width / 2), y0 = Math.round(y * T - p.height);
    for (let b = 0; b < p.height; b++) for (let a = 0; a < p.width; a++) {
      const q = (b * p.width + (turned ? p.width - 1 - a : a)) * 4, px = x0 + a, py = y0 + b;
      if (p.data[q + 3] < 128 || px < 0 || py < 0 || px >= W || py >= H) continue;
      if (cell(px, py) === '#' || wall[py * W + px] < 9) data.set([p.data[q], p.data[q + 1], p.data[q + 2]], (py * W + px) * 4);
    }
  }
}

/** The whole paint: { width, height, data }. */
export function paintWarrens() {
  const { mask: rock } = rockMask(ROWS, (c) => c === '#', { seed: 81 }), { mask: hole } = rockMask(ROWS, (c) => c === '~' || c === '=', { soft: 7, stray: 0.5, scale: 20, seed: 82 });
  for (let i = 0; i < hole.length; i++) if (rock[i]) hole[i] = 0;
  const wall = farFrom(rock, W, H, 1), out = farFrom(rock, W, H, 0), drop = farFrom(hole, W, H, 1), rim = farFrom(hole, W, H, 0), { rise, deep, run } = faces(rock, W, H);
  const data = Buffer.alloc(W * H * 4, 255), under = new Uint16Array(W);
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const i = py * W + px;
    under[px] = hole[i] ? under[px] + 1 : 0;
    const c = hole[i] ? dropAt(px, py, under[px], rim[i]) : !rock[i] ? floorAt(px, py, wall[i], drop[i]) : (rise[i] && faceAt(px, py, rise[i], deep[i], run[i], hallAt(px, py + rise[i]))) || topAt(px, py, out[i]);
    data.set(rgb(c), i * 4);
  }
  stands(data, wall);
  return { width: W, height: H, data };
}

if (isMain(import.meta.url)) {
  const file = join(ROOT, ART_DIR, 'warren', 'warrens_ground.png'), img = paintWarrens();
  if (process.argv.includes('--check')) {
    const same = Buffer.compare(Buffer.from(decodePNG(readFileSync(file)).data), img.data) === 0;
    console.log(same ? '✓ warrens-ground: the committed paint is this file\'s' : '✗ warrens-ground: warrens_ground.png is not what this file paints: run it, then build.mjs --set warren');
    process.exit(same ? 0 : 1);
  }
  writeFileSync(file, encodePNG(img));
  console.log('warrens-ground: ' + W + 'x' + H + ' painted');
}
