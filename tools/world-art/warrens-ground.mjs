// ════════════════════════════════════════════════════════════════════════
// tools/world-art/warrens-ground.mjs — THE COPPERCAP WARRENS' OWN ROCK (2026-12-26). They wore one gray floor from end to end and a wall a tile high.
//
//   the halls    trodden stone dust, pale and quiet where the party fights; the bedrock shows through it in slabs toward the walls
//   the ways     brown earth the goblins carry about on their feet, from the adit down to the Chief's Hall, with the ruts of the ore carts
//   the copper   veins that run out of the walls over the bedrock, gone green where the water stands on them
//   the walls    two tiles of broken rock with the veins in it, and what the goblins built against it (STANDS: drawn into the sheet, so it hides nobody)
//   the Drop     the rock goes down in steps, and there is green water a long way under it
//
// Every pixel on hr-world-56-v2, nothing scaled. The walk (coppercap_warrens.grid.js) is not touched.
//   node tools/world-art/warrens-ground.mjs           writes art/world/warren/warrens_ground.png (then build.mjs --set warren)
//   node tools/world-art/warrens-ground.mjs --check   the committed paint is this file's
// mutant-anchors: none — an import tool; tests/world-assets.mjs judges what it writes
// ════════════════════════════════════════════════════════════════════════
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isMain } from '../../tests/_is-main.mjs';
import { decodePNG, encodePNG } from './png.mjs';
import { ROOT, ART_DIR } from './build.mjs';
import { hash2, noise } from './ground-finish.mjs';
import { rgb, stone, DOWN, VOID, JOINT } from './stonework.mjs';
import GRID from '../../src/data/world/maps/coppercap_warrens.grid.js';

const T = 32, ROWS = GRID.rows, GW = ROWS[0].length, GH = ROWS.length, W = GW * T, H = GH * T;
const cell = (x, y) => (x < 0 || y < 0 || x >= GW || y >= GH ? '#' : ROWS[y][x]);
const at = (px, py) => cell(Math.floor(px / T), Math.floor(py / T));
const rock = (c) => c === '#';

/** How far an art px is from the nearest cell `is` accepts (px, up to `max`). */
function near(px, py, is, max) {
  const cx = Math.floor(px / T), cy = Math.floor(py / T), r = Math.ceil(max / T);
  let d = max;
  for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
    if (!is(cell(x, y))) continue;
    const dx = px < x * T ? x * T - px : px >= (x + 1) * T ? px - (x + 1) * T + 1 : 0, dy = py < y * T ? y * T - py : py >= (y + 1) * T ? py - (y + 1) * T + 1 : 0;
    d = Math.min(d, Math.hypot(dx, dy));
  }
  return d;
}

/* the ways, in tiles: the adit, the Spoil Heap, the Copper Face, the Tool Store, over the Drop, the Coal Gallery, the Foreman's Cut, the Hall, and up the ramp */
const WAYS = [[[9, -1], [9.6, 6], [13.4, 11], [22, 10.6], [29, 10.4], [37, 8.6], [46, 9], [52, 11], [52, 18], [51.5, 25], [53, 33], [45, 33.4], [38, 32.6], [27, 33], [17, 33], [8, 31.4], [8.5, 25], [8.5, 15], [12, 11.4]]];
const segs = WAYS.flatMap((g) => g.slice(1).map((b, i) => [g[i], b]));
function way(px, py) {
  let d = 999;
  for (const [[ax, ay], [bx, by]] of segs) {
    const dx = (bx - ax) * T, dy = (by - ay) * T, t = Math.max(0, Math.min(1, ((px - ax * T) * dx + (py - ay * T) * dy) / (dx * dx + dy * dy)));
    d = Math.min(d, Math.hypot(px - ax * T - dx * t, py - ay * T - dy * t));
  }
  return d;
}

const BEDROCK = [[0.4, '#4f4e52'], [0.72, '#4a4d54'], [0.9, '#3a3a3e'], [1.01, '#6a6865']];
const UP = { '#3a3a3e': '#4f4e52', '#4a4d54': '#6a6865', '#4f4e52': '#6a6865', '#6a6865': '#8a867d', '#2c2e33': '#3a3a3e', '#231d1f': '#2f2723', '#2f2723': '#3a3a3e', '#3d2a1d': '#553a26', '#553a26': '#6e4c30' };
const down = (c) => DOWN[c] || (c === '#4a4d54' ? '#3a3a3e' : c === '#8a6440' ? '#6e4c30' : c);

/** The copper at a px, or null: ridges of slow noise, a bright heart in a brown edge, green where `wet`. */
function copper(px, py, seed, thin, wet) {
  const v = Math.abs(noise(px, py, 92, seed) - 0.5) * 100 + (noise(px, py, 9, seed + 1) - 0.5) * 3.4;
  if (v > thin) return null;
  if (wet > 0.6) return v < thin * 0.2 && noise(px, py, 5, seed + 2) > 0.6 ? '#86b4b4' : v < thin * 0.6 ? '#4f7a80' : '#2e4a52';
  return v < thin * 0.3 && noise(px, py, 6, seed + 2) > 0.62 ? '#cfa25c' : v < thin * 0.6 ? '#a8743a' : '#7a4f26';
}

/* ── the floor ──────────────────────────────────────────────────────── */
function floorAt(px, py) {
  const wall = near(px, py, rock, 60), drop = near(px, py, (c) => c === '~', 40), edge = Math.min(wall, drop + 4);
  const dust = edge + (noise(px, py, 46, 11) - 0.5) * 62 + (noise(px, py, 11, 12) - 0.5) * 16;
  const s = stone(px, py, 34, 25, 13, 9), p = hash2(s.id, 1, 14), wet = noise(px, py, 60, 15);
  /* the trodden ways, ragged, with two ruts where the carts go */
  const w = way(px, py) + (noise(px, py, 74, 16) - 0.42) * 62 + (noise(px, py, 11, 17) - 0.5) * 14, grain = noise(px, py, 6, 18);
  let c;
  if (dust > 26) {
    if (w < 25) c = grain > 0.8 ? '#8a6440' : grain > 0.24 || w > 20 ? '#6e4c30' : '#553a26';
    else c = grain > 0.86 ? '#8a867d' : grain < 0.12 ? '#4f4e52' : '#6a6865';
    if (w >= 25 && w < 29 && grain > 0.5) c = '#6e4c30';
    /* the slabs under the dust, just showing */
    if (s.edge < 1 && dust < 52 && noise(px, py, 20, 19) > 0.4) c = down(c);
  } else {
    c = s.edge < 1.3 ? JOINT : BEDROCK.find(([k]) => p < k)[1];
    if (s.edge >= 1.3) {
      if (s.edge < 3.4 && s.lit) c = UP[c] || c;
      else if (s.edge < 3) c = down(c);
      else if (noise(px, py, 6, 20) > 0.72) c = down(c);
      const v = copper(px, py, 21, 2.2, wet);
      if (v && noise(px, py, 120, 23) > 0.42) c = v;
      else if (wet > 0.7 && noise(px, py, 8, 24) > 0.45) c = c === '#6a6865' || c === '#8a867d' ? '#4f7a80' : '#2e4a52';   // green where the seep stands
    } else if (noise(px, py, 14, 25) > 0.55) c = '#2a1c14';
    if (dust > 21 && grain > 0.42) c = '#4f4e52';
  }
  /* rock come off the walls, lying along their feet */
  if (wall < 4 + noise(px, py, 34, 36) * 22 && noise(px, py, 30, 37) > 0.44) {
    const r = stone(px, py, 11, 8, 38, 4), q = hash2(r.id, 1, 39);
    if (q > 0.3) return r.edge < 1.2 ? VOID : r.lit ? (q > 0.94 ? '#a8743a' : '#6a6865') : q > 0.94 ? '#7a4f26' : q > 0.6 ? '#3a3a3e' : '#2f2723';
  }
  /* chips off the carts */
  const chip = hash2(px >> 1, py >> 1, 26);
  if (chip > 0.9965 && wall > 12) c = hash2(px >> 1, py >> 1, 27) > 0.5 ? '#a8743a' : dust > 26 ? '#4f4e52' : '#8a867d';
  if (wall < 5 + noise(px, py, 14, 28) * 9) c = down(down(c)); else if (wall < 12 + noise(px, py, 18, 29) * 14) c = down(c);
  if (drop < 3) c = '#8a867d'; else if (drop < 7 + noise(px, py, 8, 30) * 6) c = down(c);
  return c;
}

/* ── the Drop ───────────────────────────────────────────────────────── */
function dropAt(px, py) {
  let up = 0; while (up < 70 && !'.#'.includes(at(px, py - up))) up++;
  const s = stone(px, py * 1.2, 22, 15, 31, 6), ledge = 30 + noise(px, 0, 26, 32) * 26;
  if (up < 2) return VOID;
  if (up < ledge) { const c = s.edge < 1.3 ? VOID : s.lit && s.edge < 3 ? '#4f4e52' : hash2(s.id, 1, 33) > 0.5 ? '#3a3a3e' : '#2f2723', v = copper(px, py, 34, 2.4, 0.3); return up > ledge * 0.62 ? down(down(c)) : v || c; }
  const w = noise(px * 0.5, py * 1.7, 9, 35), e = near(px, py, (c) => c !== '~' && c !== '=', 22);
  return e < 9 ? VOID : w > 0.78 ? '#2e4a52' : w > 0.56 ? '#16241a' : VOID;
}

/* ── the walls ──────────────────────────────────────────────────────── */
/** The rock face over a floor: `h` px up from its edge, `tall` in all. */
function faceAt(px, py, h, tall) {
  if (h < 2) return VOID;
  const lip = tall - 5 + (noise(px, 0, 13, 41) - 0.5) * 7;
  if (h > lip + 3) return null;
  if (h > lip) return h > lip + 1.6 ? '#6a6865' : '#4f4e52';
  /* broken courses: wide blocks low, smaller above, leaning a little */
  const s = stone(px + h * 0.25, py, 27, 17, 42, 9), p = hash2(s.id, 1, 43);
  if (s.edge < 1.4) return h < tall * 0.4 ? VOID : JOINT;
  let c = p < 0.44 ? '#3a3a3e' : p < 0.7 ? '#2f2723' : p < 0.88 ? '#4f4e52' : '#2c2e33';
  if (s.edge < 3.6 && s.lit) c = UP[c] || c; else if (s.edge < 3) c = down(c);
  else if (noise(px, py, 5, 44) > 0.72) c = down(c);
  const v = copper(px, py, 45, 3.6, noise(px, py, 50, 47));
  if (v && noise(px, py, 150, 48) > 0.46) c = v;
  if (h < 9 + noise(px, 0, 9, 49) * 8) c = down(c);
  return c;
}

/* ── what the goblins built against the rock ────────────────────────── */
/* the drawing, [the tile of its foot x, y, turned round]; drawn on rock only */
const PICS = 'gen-2026-12-26-noon/cw/';
const STANDS = Object.freeze([
]);
function stands(data) {
  for (const [id, x, y, turned] of STANDS) {
    const f = join(ROOT, 'art/world-src', PICS + id + '.png');
    if (!existsSync(f)) throw new Error('warrens-ground: no drawing ' + f);
    const p = decodePNG(readFileSync(f)), x0 = Math.round(x * T - p.width / 2), y0 = Math.round(y * T - p.height);
    for (let b = 0; b < p.height; b++) for (let a = 0; a < p.width; a++) {
      const q = (b * p.width + (turned ? p.width - 1 - a : a)) * 4, px = x0 + a, py = y0 + b;
      if (p.data[q + 3] >= 128 && px >= 0 && py >= 0 && px < W && py < H && at(px, py) === '#') data.set([p.data[q], p.data[q + 1], p.data[q + 2]], (py * W + px) * 4);
    }
  }
}

/** The whole paint: { width, height, data }. */
export function paintWarrens() {
  const data = Buffer.alloc(W * H * 4, 255);
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const k = at(px, py);
    let c = null;
    if (k === '.') c = floorAt(px, py);
    else if (k !== '#') c = dropAt(px, py);
    else {
      const cx = Math.floor(px / T), cy = Math.floor(py / T), below = !rock(cell(cx, cy + 1)) ? cy + 1 : !rock(cell(cx, cy + 2)) ? cy + 2 : 0;
      const tall = below && rock(cell(cx, below - 2)) ? (rock(cell(cx, below - 3)) ? 60 : 54) : 27, h = below ? below * T - 1 - py : 99;
      if (h <= tall) c = faceAt(px, py, h, tall);
      if (!c) {
        /* the rock from above: a broken rim round every hall, then the dark */
        const n = near(px, py, (q) => !rock(q), 40) + (noise(px, py, 14, 51) - 0.5) * 9, s = stone(px, py, 21, 17, 52, 7);
        c = n < 1 ? VOID : n < 15 ? (s.edge < 1.4 ? VOID : s.lit && s.edge < 3.4 ? '#4f4e52' : hash2(s.id, 1, 53) > 0.5 ? '#2f2723' : '#2c2e33') : n < 30 ? (s.edge < 1.4 ? VOID : s.lit && s.edge < 3 ? '#231d1f' : JOINT) : s.edge < 1.4 ? VOID : hash2(s.id, 1, 54) > 0.8 ? JOINT : VOID;
      }
    }
    data.set(rgb(c), (py * W + px) * 4);
  }
  stands(data);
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
