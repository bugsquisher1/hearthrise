// ════════════════════════════════════════════════════════════════════════
// tools/world-art/arena-ground.mjs — THE ARENA'S PIT (2026-12-26).
//
//   the floor   raked sand, trodden darker down the middle where parties meet, the rake's lines left near the walls; a ring of old flags
//               let into it marks the center, and a kerb of flags runs round the foot of the walls
//   the wall    two tiles of cut stone with a heavy capstone, damp at its foot; over it the first step of the stand, boards worn by feet
//               The people on it are townsfolk and heroes, watching the fight from the shade over the wall
//   the gates   one in each side wall, a dark way out under a lintel: red on the left, blue on the right (the banners say which)
//
// Every pixel by rule on hr-world-56-v2, nothing generated and nothing scaled. The walk is src/data/world/maps/arena.grid.js.
//   node tools/world-art/arena-ground.mjs           writes art/world/arena/arena_ground.png and its sidecar (then build.mjs --set arena)
//   node tools/world-art/arena-ground.mjs --check   the committed paint is this file's
// mutant-anchors: none — an import tool; tests/world-assets.mjs judges what it writes
// ════════════════════════════════════════════════════════════════════════
import { isMain } from '../../tests/_is-main.mjs';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { crop, decodePNG, encodePNG } from './png.mjs';
import { lock, shadeGround } from './lock.mjs';
import { RAMPS } from './palette.mjs';
import { ROOT, ART_DIR } from './build.mjs';
import { hash2, noise } from './ground-finish.mjs';
import { rgb, stone, DOWN, VOID, JOINT } from './stonework.mjs';
import GRID from '../../src/data/world/maps/arena.grid.js';

const T = 32, W = GRID.rows[0].length * T, H = GRID.rows.length * T;
/* the pit in art px, the wall's top edge above it, and the gates' rows */
const X0 = 11 * T, X1 = 30 * T, Y0 = 8 * T, Y1 = 19 * T, WALL = Y0 - 66, CAP = 11, CX = (X0 + X1) / 2, CY = (Y0 + Y1) / 2, GATE = [CY - 1.25 * T, CY + 1.25 * T];
const SAND = Object.freeze({ '#a88457': '#8a6440', '#8a6440': '#6e4c30', '#6e4c30': '#553a26', '#553a26': '#3d2a1d' });

/** A flag of cut stone: `k` seeds it. */
function flag(px, py, sw, sh, k) {
  const s = stone(px, py, sw, sh, k, 4);
  if (s.edge < 1.3) return JOINT;
  const p = hash2(s.id, 1, k + 5), c = p < 0.55 ? '#4f4e52' : p < 0.85 ? '#3a3a3e' : '#6a6865';
  if (s.edge < 2.8) return s.lit ? { '#4f4e52': '#6a6865', '#3a3a3e': '#4f4e52', '#6a6865': '#8a867d' }[c] : DOWN[c];
  return noise(px, py, 5, k + 6) > 0.76 ? DOWN[c] : c;
}

function sandAt(px, py) {
  const wall = Math.min(px - X0, X1 - 1 - px, py - Y0, Y1 - 1 - py), r = Math.hypot((px - CX) / 1.25, py - CY);
  /* where the feet go: a long oval from gate to gate */
  const trod = 1 - Math.hypot((px - CX) / (8.7 * T), (py - CY) / (3.5 * T)) + (noise(px, py, 60, 201) - 0.5) * 0.7;
  let c = '#8a6440';
  if (trod > 0.12 + (hash2(px, py, 202) - 0.5) * 0.08) c = '#6e4c30';
  /* the rake: long lines bending round the pit, kept where nobody has walked */
  const rake = Math.floor(wall + noise(px, py, 90, 203) * 26) % 9;
  if (c === '#8a6440' && wall > 20) { if (rake === 0 && hash2(px >> 2, py >> 2, 204) > 0.2) c = '#6e4c30'; else if (rake === 1 && hash2(px >> 2, py >> 2, 205) > 0.55) c = '#a88457'; }
  const g = noise(px, py, 6, 206), n = hash2(px, py, 207);
  if (g > 0.74) c = c === '#8a6440' ? '#6e4c30' : '#553a26';
  else if (n > 0.985) c = c === '#8a6440' ? '#a88457' : '#8a6440';
  else if (n < 0.006) c = '#4f4e52';
  /* old blood, raked over */
  if (noise(px, py, 26, 208) > 0.77 && hash2(px, py, 209) > 0.35 && trod > 0) c = hash2(px >> 1, py >> 1, 210) > 0.7 ? '#5e1a1f' : '#4a2e18';
  /* the ring in the middle, half under the sand */
  if (Math.abs(r - 2.2 * T) < 8 && noise(px, py, 18, 211) < 0.66) c = flag(px, py, 15, 13, 212);
  /* the kerb at the walls' foot, sand blown over its edge */
  if (wall < 17 + (noise(px, py, 15, 213) - 0.5) * 12) c = flag(px, py, 23, 17, 214);
  if (wall < 5 + noise(px, py, 14, 215) * 6 || (py - Y0 < 12 && c in SAND)) c = SAND[c] || DOWN[c] || c;
  return c;
}

/** The north wall's face and the stand over it. */
function wallAt(px, py) {
  const h = Y0 - py;
  if (h <= 3) return VOID;
  if (py < WALL - 66) return VOID;                                    // above the stand: the dark
  if (py < WALL) {                                                    // the stand: boards along the wall, a step every 26 px
    const up = WALL - py, row = Math.floor(up / 26), k = up % 26, board = Math.floor((px + row * 57) / 71), along = (px + row * 57) % 71;
    if (k > 20) return k === 25 ? VOID : '#231d1f';
    if (along === 0 || k === 7 || k === 14) return VOID;
    const body = hash2(board, row * 3 + Math.floor(k / 7), 221) > 0.5 ? '#3d2a1d' : '#2f2723';
    return k === 20 ? '#553a26' : noise(px * 0.4, py * 4, 9, 222) > 0.62 ? DOWN[body] || body : body;
  }
  if (py < WALL + CAP) {
    const y = py - WALL, joint = (px + 9) % 46;
    if (y === CAP - 1 || joint === 0) return VOID;
    return y === 0 ? '#8a867d' : y < 3 ? '#6a6865' : noise(px, py, 9, 223) > 0.66 ? '#3a3a3e' : '#4f4e52';
  }
  if (py < WALL + CAP + 4) return JOINT;                              // the capstone's shade
  const s = stone(px, py, 27, 14, 224, 2);
  if (s.edge < 1.3) return JOINT;
  const p = hash2(s.id, 1, 225);
  let c = p < 0.5 ? '#3a3a3e' : p < 0.8 ? '#4f4e52' : '#2f2723';
  if (s.edge < 2.8 && s.lit) c = c === '#4f4e52' ? '#6a6865' : '#4f4e52';
  else if (noise(px, py, 6, 226) > 0.74) c = DOWN[c];
  if (h < 14 + noise(px, 0, 20, 227) * 12) c = DOWN[c] || c;
  return c;
}

/** The crowd: townsfolk with nothing in their hands and heroes off a hunt, two rows, the back one deeper in the dark, everyone turned toward the
 *  middle of the pit. Some wear other colors (WORE), and no two beside each other are the same drawing. */
const CROWD = ['townsfolk/folk_carter', 'heroes/outfit_knight', 'townsfolk/folk_tavern_keeper', 'farheroes/outfit_ranger', 'townsfolk/folk_market_woman', 'heroes/outfit_berserker', 'farheroes/outfit_druid',
  'townsfolk/folk_wood_hauler', 'farheroes/outfit_witch', 'heroes/outfit_brute', 'townsfolk/folk_hearth_hand', 'farheroes/outfit_sorcerer', 'heroes/outfit_dawnward'];
const step = (...ramps) => Object.fromEntries(ramps.flatMap(([a, b]) => RAMPS[a].map((c, i) => [c, RAMPS[b][Math.min(i, RAMPS[b].length - 1)]])));
const WORE = [{}, step(['cloth', 'steel'], ['blood', 'steel'], ['leaf', 'earth']), step(['leaf', 'cloth'], ['steel', 'moss'], ['blood', 'bronze']), step(['steel', 'cloth'], ['leaf', 'steel'], ['cloth', 'leaf'], ['blood', 'leaf'])];
/* the drawing's row in its sheet for each way of facing (the idle's: s e n w se sw ne nw) */
const FACE = { s: 0, se: 4, sw: 5 };
function crowd(data) {
  const sheets = CROWD.map((id) => { const f = join(ROOT, ART_DIR, id); return { img: decodePNG(readFileSync(f + '.png')), material: JSON.parse(readFileSync(f + '.json', 'utf8')).material }; });
  [[WALL - 24, 2], [WALL - 1, 1]].forEach(([foot, dark], row) => {
    let last = -1;
    for (let i = 0, x = X0 - 12 + row * 13; x < X1 + 4; i++, x += 26 + Math.floor(hash2(i, row, 241) * 12)) {
      if (hash2(i, row, 242) > 0.88) continue;                         // an empty place
      let k = Math.floor(hash2(i, row, 243) * CROWD.length);
      if (k === last) k = (k + 1) % CROWD.length;
      last = k;
      const face = x < CX - 90 ? 'se' : x > CX + 90 ? 'sw' : 's', wore = WORE[Math.floor(hash2(i, row, 245) * WORE.length)];
      const img = lock(crop(sheets[k].img, 0, FACE[face] * 64, 64, 64), sheets[k].material), up = Math.floor(hash2(i, row, 244) * 3);
      for (let p = 0; p < img.data.length; p += 4) { const to = wore['#' + Buffer.from(img.data.subarray(p, p + 3)).toString('hex')]; if (to) img.data.set(rgb(to), p); }
      const body = shadeGround(img, dark);
      for (let y = 0; y < 59; y++) for (let sx = 0; sx < 64; sx++) {
        const p = (y * 64 + sx) * 4, px = x + sx - 32, py = foot + y - 58 - up;
        if (body.data[p + 3] >= 128 && px >= 0 && px < W && py >= 0 && py < WALL) data.set(body.data.subarray(p, p + 3), (py * W + px) * 4);
      }
    }
  });
}

/** The whole paint: { width, height, data }. */
export function paintArena() {
  const data = Buffer.alloc(W * H * 4, 255);
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    let c = VOID;
    const out = Math.max(X0 - 1 - px, px - X1), gate = py >= GATE[0] && py < GATE[1];
    if (px >= X0 && px < X1) c = py >= Y0 && py < Y1 ? sandAt(px, py) : py < Y0 ? wallAt(px, py) : VOID;
    if (out >= 0 || py >= Y1) {
      const d = Math.max(out, py - Y1);
      if (out >= 0 && gate) {                                         // the way out: flags going down into the dark
        const step = Math.floor(out / 13), k = out % 13;
        c = out > 58 ? VOID : k === 12 ? VOID : flag(px, py, 21, 17, 231);
        for (let i = 0; i < step; i++) c = DOWN[c] || c;
        if (py - GATE[0] < 9 || GATE[1] - py < 4) c = VOID;
      } else if (d < 20 && (py >= WALL || out < 0)) {                 // the side and south walls from above
        const jamb = out >= 0 && Math.min(Math.abs(py - GATE[0]), Math.abs(py - GATE[1])) < 7;
        c = d === 0 || d === 19 ? VOID : d === 1 ? '#6a6865' : jamb ? '#6a6865' : flag(px, py, 24, 19, 232);
      } else if (py < WALL && out >= 0 && out < 40) c = wallAt(px, py);
    }
    data.set(rgb(c), (py * W + px) * 4);
  }
  crowd(data);
  return { width: W, height: H, data };
}

if (isMain(import.meta.url)) {
  const dir = join(ROOT, ART_DIR, 'arena'), file = join(dir, 'arena_ground.png'), img = paintArena();
  if (process.argv.includes('--check')) {
    const same = Buffer.compare(Buffer.from(decodePNG(readFileSync(file)).data), img.data) === 0;
    console.log(same ? '✓ arena-ground: the committed paint is this file\'s' : '✗ arena-ground: arena_ground.png is not what this file paints: run it, then build.mjs --set arena');
    process.exit(same ? 0 : 1);
  }
  mkdirSync(dir, { recursive: true });
  writeFileSync(file, encodePNG(img));
  const cells = GRID.rows.flatMap((row, y) => [...row].map((_, x) => [x, y]));
  const mill = JSON.parse(readFileSync(join(ROOT, ART_DIR, 'mill', 'cellar_ground.json'), 'utf8'));
  writeFileSync(join(dir, 'arena_ground.json'), JSON.stringify({ ...mill, id: 'arena_ground', source: 'arena_ground.png', cycle: [W / T, H / T], tiles: { 1111: cells }, drawn: 'tools/world-art/arena-ground.mjs',
    notes: 'The arena\'s pit, painted by rule by tools/world-art/arena-ground.mjs: raked sand in a wall of cut stone, the crowd on it the town\'s own folk.' }, null, 2) + '\n');
  console.log('arena-ground: ' + W + 'x' + H + ' painted');
}
