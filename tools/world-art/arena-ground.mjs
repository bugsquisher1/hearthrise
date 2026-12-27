// ════════════════════════════════════════════════════════════════════════
// tools/world-art/arena-ground.mjs — THE ARENA'S PIT (2026-12-26).
//
//   the floor   raked sand, trodden darker down the middle where parties meet, the rake's lines left near the walls; a ring of old flags
//               let into it marks the center, and a kerb of flags runs round the foot of the walls
//   the wall    two tiles of cut stone with a heavy capstone, damp at its foot; over it the first step of the stand, boards worn by feet
//               The people on it (arena-crowd-2026-12-26.mjs) are watching the fight from the shade over the wall
//   the gates   in the side walls, one a party: a dark way out under a lintel
//   the yard    for Capture the Flag: low walls of the same stone standing on the sand, and a round stand of flags at each end for a party's flag
//
// Every pixel by rule on hr-world-56-v2, nothing generated and nothing scaled. The walks are src/data/world/maps/arena.grid.js and arena_great.grid.js and arena_flags.grid.js.
//   node tools/world-art/arena-ground.mjs           writes art/world/arena/arena_ground.png, arena_great_ground.png, arena_flags_ground.png and their sidecars (then build.mjs --set arena)
//   node tools/world-art/arena-ground.mjs --check   the committed paint is this file's
// mutant-anchors: none — an import tool; tests/world-assets.mjs judges what it writes
// ════════════════════════════════════════════════════════════════════════
import { isMain } from '../../tests/_is-main.mjs';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { decodePNG, encodePNG } from './png.mjs';
import { shadeGround } from './lock.mjs';
import { ROOT, ART_DIR } from './build.mjs';
import { hash2, noise } from './ground-finish.mjs';
import { rgb, stone, DOWN, VOID, JOINT } from './stonework.mjs';
import { PEOPLE, stand } from './arena-crowd-2026-12-26.mjs';
import PIT from '../../src/data/world/maps/arena.grid.js';
import GREAT from '../../src/data/world/maps/arena_great.grid.js';
import YARD from '../../src/data/world/maps/arena_flags.grid.js';
import { ARENA_FIELDS } from '../../src/data/arena.js';

const T = 32;
/* the two pits: the grid, its sand [x0, y0, x1, y1] in tiles and the rows its gates stand in (a gate a party) */
const PITS = Object.freeze({
  arena_ground: Object.freeze({ grid: PIT, room: [11, 8, 29, 18], gates: [13.5], ring: 2.2 }),
  arena_great_ground: Object.freeze({ grid: GREAT, room: [11, 8, 31, 20], gates: [11, 18], ring: 2.6 }),
  arena_flags_ground: Object.freeze({ grid: YARD, room: [11, 8, 41, 20], gates: [14.5], ring: 0, stands: ARENA_FIELDS.flag_yard.stands }),
});
/* the pit being painted, in art px: its picture, its sand's edges, the wall's top edge, its middle and its gates' rows */
let W, H, X0, X1, Y0, Y1, WALL, CX, CY, GATES, RING, STANDS, ROWS;
const CAP = 11;
function lay({ grid, room, gates, ring, stands = [] }) {
  W = grid.rows[0].length * T; H = grid.rows.length * T; [X0, Y0] = [room[0] * T, room[1] * T]; [X1, Y1] = [(room[2] + 1) * T, (room[3] + 1) * T];
  WALL = Y0 - 66; CX = (X0 + X1) / 2; CY = (Y0 + Y1) / 2; GATES = gates.map((y) => [(y - 1.25) * T, (y + 1.25) * T]); RING = ring * T;
  STANDS = stands.map(([x, y]) => [(x + 0.5) * T, (y + 0.5) * T]); ROWS = grid.rows;
}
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
  const trod = 1 - Math.hypot((px - CX) / ((X1 - X0) * 0.458), (py - CY) / ((Y1 - Y0) * 0.318)) + (noise(px, py, 60, 201) - 0.5) * 0.7;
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
  if (RING && Math.abs(r - RING) < 8 && noise(px, py, 18, 211) < 0.66) c = flag(px, py, 15, 13, 212);
  /* a flag's stand: a round of flags set in the sand, a dark socket in the middle */
  for (const [x, y] of STANDS) {
    const d = Math.hypot(px - x, (py - y) * 1.25);
    if (d < 40 && d > 36) c = '#3d2a1d'; else if (d <= 36) c = d < 5 ? VOID : d < 8 ? '#6a6865' : flag(px, py, 17, 13, 216);
  }
  /* the kerb at the walls' foot, sand blown over its edge */
  if (wall < 17 + (noise(px, py, 15, 213) - 0.5) * 12) c = flag(px, py, 23, 17, 214);
  if (wall < 5 + noise(px, py, 14, 215) * 6 || (py - Y0 < 12 && c in SAND)) c = SAND[c] || DOWN[c] || c;
  return c;
}

/** A low wall on the sand, or null off it: a flagged top with a lit edge, and the cut stone of its face below. */
const FACE = 20;
const rock = (tx, ty) => tx * T >= X0 && tx * T < X1 && ty * T >= Y0 && ty * T < Y1 && ROWS[ty][tx] === '#';
function lowWallAt(px, py) {
  const tx = Math.floor(px / T), ty = Math.floor(py / T);
  if (!rock(tx, ty)) return rock(tx, ty - 1) && py - ty * T < 6 ? SAND[SAND[sandAt(px, py)]] || '#2f2723' : null;      // the shade at its foot
  const x = px - tx * T, y = py - ty * T, west = !rock(tx - 1, ty) && x === 0, east = !rock(tx + 1, ty) && x === T - 1, foot = !rock(tx, ty + 1) ? T - y : 99;
  if (west || east || foot === 1 || (!rock(tx, ty - 1) && y === 0)) return VOID;
  if (foot > FACE) {
    if (foot === FACE + 1) return '#8a867d';
    if ((!rock(tx, ty - 1) && y === 1) || (!rock(tx - 1, ty) && x === 1)) return '#6a6865';
    const c = flag(px, py, 26, 19, 217);
    return c === JOINT ? '#3a3a3e' : c === '#3a3a3e' ? '#4f4e52' : c;
  }
  const s = stone(px, py, 23, 10, 218, 2);
  if (foot === FACE || s.edge < 1.2) return JOINT;
  const c = hash2(s.id, 1, 219) < 0.6 ? '#3a3a3e' : '#2f2723';
  return s.edge < 2.4 && s.lit ? '#4f4e52' : foot < 6 ? DOWN[c] || c : c;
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

/** The crowd (arena-crowd-2026-12-26.mjs): two rows, the back one deeper in the dark, everyone turned toward the middle of the pit, one in four cheering.
 *  Each row deals the whole cast before anyone comes round again, so the same person never stands twice in view of themself. */
const CROWD = Object.keys(PEOPLE);
/* the children stand at the rail, in front */
const SMALL = new Set(['crowd_girl', 'crowd_girl_red', 'crowd_boy', 'crowd_boy_red']);
function crowd(data) {
  let deck = [];
  [[WALL - 24, 2], [WALL - 1, 1]].forEach(([foot, dark], row) => {
    for (let i = 0, x = X0 - 12 + row * 13; x < X1 + 4; i++, x += 24 + Math.floor(hash2(i, row, 241) * 11)) {
      if (hash2(i, row, 242) > 0.93) continue;                         // an empty place
      if (!deck.length) deck = CROWD.map((id, k) => [hash2(k, row + i, 243), id]).sort((a, b) => a[0] - b[0]).map((d) => d[1]);
      const at = row ? 0 : Math.max(0, deck.findIndex((id) => !SMALL.has(id))), id = deck.splice(at, 1)[0];
      const face = x < CX - 90 ? 'se' : x > CX + 90 ? 'sw' : 's', up = Math.floor(hash2(i, row, 244) * 3);
      const body = shadeGround(stand(id, face, hash2(i, row, 245) > 0.74 ? 'high' : 'idle'), dark);
      for (let y = 0; y < 59; y++) for (let sx = 0; sx < 64; sx++) {
        const p = (y * 64 + sx) * 4, px = x + sx - 32, py = foot + y - 58 - up;
        if (body.data[p + 3] >= 128 && px >= 0 && px < W && py >= 0 && py < WALL) data.set(body.data.subarray(p, p + 3), (py * W + px) * 4);
      }
    }
  });
}

/** A whole paint, `id` of PITS: { width, height, data }. */
export function paintArena(id) {
  lay(PITS[id]);
  const data = Buffer.alloc(W * H * 4, 255);
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    let c = VOID;
    const out = Math.max(X0 - 1 - px, px - X1), GATE = GATES.find((g) => py >= g[0] - 7 && py < g[1] + 7) || GATES[0], gate = py >= GATE[0] && py < GATE[1];
    if (px >= X0 && px < X1) c = py >= Y0 && py < Y1 ? lowWallAt(px, py) || sandAt(px, py) : py < Y0 ? wallAt(px, py) : VOID;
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
  const dir = join(ROOT, ART_DIR, 'arena'), check = process.argv.includes('--check'); let bad = 0;
  mkdirSync(dir, { recursive: true });
  for (const [id, { grid }] of Object.entries(PITS)) {
    const file = join(dir, id + '.png'), img = paintArena(id);
    if (check) {
      const same = Buffer.compare(Buffer.from(decodePNG(readFileSync(file)).data), img.data) === 0;
      if (!same) bad = 1;
      console.log(same ? '✓ arena-ground: ' + id + ' is this file\'s paint' : '✗ arena-ground: ' + id + '.png is not what this file paints: run it, then build.mjs --set arena');
      continue;
    }
    writeFileSync(file, encodePNG(img));
    const cells = grid.rows.flatMap((row, y) => [...row].map((_, x) => [x, y])), mill = JSON.parse(readFileSync(join(ROOT, ART_DIR, 'mill', 'cellar_ground.json'), 'utf8'));
    writeFileSync(join(dir, id + '.json'), JSON.stringify({ ...mill, id, source: id + '.png', cycle: [W / T, H / T], tiles: { 1111: cells }, drawn: 'tools/world-art/arena-ground.mjs',
      notes: 'An arena pit, painted by rule by tools/world-art/arena-ground.mjs: raked sand in a wall of cut stone, the crowd standing over it.' }, null, 2) + '\n');
    console.log('arena-ground: ' + id + ' ' + W + 'x' + H + ' painted');
  }
  process.exit(bad);
}
