// ════════════════════════════════════════════════════════════════════════
// tools/world-art/muster-ground.mjs — THE MUSTER BARROWS' OWN GROUND (2026-12-26). It was flat green in a flat wood, with tan holes in it.
//
//   the barrows   no wood here: every wall is a grave. Long mounds and round ones, shoulder to shoulder, gone over to dark heather, kerbed in pale stone
//   the stones    one stood up for each man of rank, in files along the mounds
//   the mouths    Krell's diggers opened them, and something cold stands in the dark inside (the great one is Captain Hask's)
//   the field     moor grass, worn short where the company still drills, and the wagon road Krell's burial party cut through it
//
// Every pixel on hr-world-56-v2, nothing scaled. The walk (src/data/grounds/muster_barrows/grid.js) is not touched.
//   node tools/world-art/muster-ground.mjs           writes art/world/muster-floor/muster_barrows_ground.png and the three barrows (then build.mjs --set muster-floor, muster)
//   node tools/world-art/muster-ground.mjs --check   the committed paint is this file's
// mutant-anchors: none — an import tool; tests/world-assets.mjs judges what it writes
// ════════════════════════════════════════════════════════════════════════
import { isMain } from '../../tests/_is-main.mjs';
import { hash2, noise } from './ground-finish.mjs';
import { rgb, stone, VOID } from './stonework.mjs';
import { rockMask, farFrom } from './cavework.mjs';
import { drawing, turf, plant } from './woodwork.mjs';
import { relief, lightOn, kerb, mouth, slab } from './hillwork.mjs';
import { T, lanesOf, calmOf, twin, runPainter } from './ground-kit.mjs';
import GRID from '../../src/data/grounds/muster_barrows/grid.js';

const ROWS = GRID.rows, GW = ROWS[0].length, GH = ROWS.length, W = GW * T, H = GH * T;

/* the burial party's road: in from the Ford, across the field, down to the Hollow and the Biers, up between the Long Barrows and round the Sergeants' Row to the Captain */
const way = lanesOf([[[-1, 9.6], [6, 9.8], [13, 9.6], [20, 7.8], [28, 8], [34, 9]], [[53.4, 14.6], [54, 18], [54, 22], [50, 26.4], [43.4, 27.4]],
  [[13, 9.6], [18.6, 13.6], [20.8, 19.6], [20.4, 26], [22.6, 31.4], [26, 32.4]], [[20.8, 19.6], [26.6, 19.6], [32, 21.4], [35, 26.4], [40, 28]], [[12.6, 10.4], [11.4, 17], [11, 22], [9.8, 26.4]]]);
/* where a party fights */
const CALM = Object.freeze([[9.6, 9.8, 6, 3.4, 'field'], [9.6, 26.4, 5, 2.8, 'hollow'], [25.6, 32.4, 5, 2.8, 'biers'], [26.6, 19.4, 5.2, 2.8, 'long'], [40.4, 9.6, 5.4, 3, 'row'], [51.4, 12.4, 5, 3.2, 'row'], [48.4, 26.6, 6, 3.4, 'court']]);
const calm = calmOf(CALM);

/* moor grass, the short turf a drill wears, the wet turf of the Hollow */
const MOOR = ['#16241a', '#2c4a2c', '#4a5a2a', '#6b7a38', '#8a6440'], DEEP = ['#16241a', '#1f3322', '#2c4a2c', '#4a5a2a', '#6b7a38'];
/* heather over the graves, dark to light; and the dead grass between its beds */
const HEATHER = ['#17141a', '#231d1f', '#2a1c14', '#3d2a1d', '#553a26', '#8a6440', '#a88457'], GRASS = ['#17141a', '#231d1f', '#2f2723', '#3d2a1d', '#6e4c30', '#8a6440', '#a88457'], BLOOM = { '#3d2a1d': '#3e1216', '#553a26': '#5e1a1f', '#8a6440': '#7a4f26' };

/* the barrows raised on the hills: the middle x, y, half sizes, height; the named ones first, then what the field has room for */
const NAMED = [{ x: 26.4, y: 11.2, a: 7.6, b: 2.5, h: 44 }, { x: 15.7, y: 20.6, a: 3, b: 5, h: 48 }, { x: 28.4, y: 26.8, a: 6, b: 2.9, h: 48 }, { x: 40.6, y: 19.8, a: 3.8, b: 3.6, h: 44 }, { x: 47.6, y: 20.4, a: 4.8, b: 3.4, h: 70 }, { x: 53, y: 35, a: 6.6, b: 3.6, h: 60 }, { x: 35.6, y: 33.4, a: 4, b: 3.2, h: 40 },
  { x: 34.4, y: 4.4, a: 3.3, b: 2.1, h: 40 }, { x: 45, y: 4.2, a: 3.5, b: 2.3, h: 40 }, { x: 52.6, y: 5, a: 3.3, b: 2.2, h: 40 }, { x: 30, y: 16.6, a: 2.6, b: 2.4, h: 36 }];
/* the mouths cut into the south faces: the middle x and the foot y in tiles. Hask's is the great one */
const DOORS = [[34.5, 6.95], [44.6, 6.95], [52, 7.95], [23, 13.95], [31, 19.95], [29.6, 29.95]], HASK = [48.5, 24];
function barrows(deep) {
  const out = NAMED.map((d) => ({ x: d.x * T, y: d.y * T, a: d.a * T, b: d.b * T, h: d.h })), clear = (x, y, a) => out.every((o) => Math.hypot((x - o.x) / (o.a + a * 0.86), (y - o.y) / (o.b + a * 0.56)) > 1);
  for (let k = 0; k < 900; k++) {
    const x = hash2(k, 1, 301) * (W + 80) - 40, y = hash2(k, 2, 302) * (H + 60) - 30, a = (k < 300 ? 3.4 : 2.2) * T * (0.8 + hash2(k, 3, 303) * 0.5), room = deep[Math.max(0, Math.min(H - 1, Math.round(y))) * W + Math.max(0, Math.min(W - 1, Math.round(x)))];
    if (room > a * 0.5 && clear(x, y, a)) out.push({ x, y, a, b: a * 0.62, h: 26 + a * 0.22 });
  }
  return out;
}

/* ── the open field ─────────────────────────────────────────────────── */
function fieldAt(px, py, foot) {
  const { k, room } = calm(px, py), grain = noise(px, py, 6, 18), blot = noise(px, py, 15, 17), broad = noise(px, py, 90, 19);
  let c = turf(px, py, broad * 0.6 + blot * 0.4 > 0.6 ? DEEP : MOOR, 21, 0.62);
  /* heather creeping down off the mounds */
  const creep = noise(px, py, 44, 24) + (blot - 0.5) * 0.3 - Math.min(1, foot / 74) * 0.42 - k * 0.6;
  if (creep > 0.42) { c = turf(px, py, creep > 0.5 ? HEATHER.slice(1, 6) : HEATHER.slice(0, 5), 23, 0.8); if (noise(px, py, 5, 77) > 0.42) c = BLOOM[c] || c; }
  /* the road, two ruts in it */
  const d = way(px, py), w = d + (noise(px, py, 60, 16) - 0.45) * 38 + (blot - 0.5) * 16;
  if (w < 23) {
    const rut = Math.abs(d + (noise(px, py, 30, 34) - 0.5) * 12 - 10);
    c = grain > 0.86 ? '#6e4c30' : grain > 0.16 ? '#553a26' : '#3d2a1d';
    if (rut < 1.6 + grain * 1.6 && blot > 0.4) c = '#2a1c14'; else if (w > 17 && grain > 0.5) c = '#3d2a1d';
  } else if (w < 29 && grain > 0.45) c = '#3d2a1d';
  /* where they fight: the same turf, worn short and even */
  const pale = k - 0.36 - (blot - 0.5) * 0.7;
  if (pale > -0.16 && room) {
    if (pale > 0.04) {
      const mid = '#4a5a2a', low = room === 'hollow' ? '#2c4a2c' : pale < 0.5 && broad > 0.5 ? '#553a26' : '#2c4a2c', t = turf(px, py, [low, low, mid, mid, '#6b7a38'], 25, 0.2);
      c = pale < 0.22 && grain > 0.6 ? low : pale > 0.72 && t !== mid && hash2(px >> 2, py >> 2, 47) > 0.3 ? mid : t;
      if (room === 'court') c = paved(px, py, c);
    } else if (grain > (pale > -0.06 ? 0.3 : 0.56)) c = '#2c4a2c';
  }
  /* the shade at a mound's foot */
  if (foot < 4 + blot * 8) c = grain > 0.5 ? '#231d1f' : '#17141a'; else if (foot < 11 + blot * 12) c = ({ '#8a6440': '#6e4c30', '#6b7a38': '#4a5a2a', '#4a5a2a': '#2c4a2c', '#2c4a2c': '#1f3322', '#6e4c30': '#553a26', '#553a26': '#3d2a1d' })[c] || c;
  return c;
}
/* the Captain's court: a ring of flat stones sunk in the turf round where he stands */
function paved(px, py, c) {
  const r = Math.hypot((px / T - 48.4) / 5.2, (py / T - 26.6) / 3), s = stone(px, py, 24, 15, 61, 3);
  const q = Math.hypot((s.cx / T - 48.4) / 5.2, (s.cy / T - 26.6) / 3), p = hash2(s.id, 4, 62);
  if (r > 1.12 || q < 0.8 || q > 1 || p > 0.86) return c;
  return s.edge < 1.4 ? '#2c4a2c' : noise(px, py, 8, 63) > 0.72 ? '#4a5a2a' : s.lit && s.edge < 3 ? '#8a867d' : p > 0.4 ? '#6a6865' : '#4f4e52';
}

/* what grows on a grave, `light` -1 to 1: dead grass, and heather in flower in beds that thin out at their edges */
function heath(px, py, light) {
  const blot = noise(px, py, 15, 72), lit = light + (noise(px, py, 24, 73) - 0.5) * 0.22 + (blot - 0.5) * 0.12, at = lit > 0.42 ? 3 : lit > 0.18 ? 2 : lit > -0.08 ? 1 : lit > -0.46 ? 0 : -1;
  const bed = noise(px, py, 70, 74) * 0.75 + blot * 0.25 > 0.42 ? HEATHER : GRASS, c = turf(px, py, at < 0 ? [VOID, VOID, bed[0], bed[1], bed[2]] : at === 0 ? [bed[0], bed[0], bed[1], bed[2], bed[3]] : bed.slice(at - 1, at + 4), 75, 0.7);
  return bed === HEATHER && noise(px, py, 40, 76) * 0.6 + noise(px, py, 5, 77) * 0.4 > 0.52 ? BLOOM[c] || c : c;
}

/** The whole paint: { width, height, data }. */
export function paintMuster() {
  const { mask: hill } = rockMask(ROWS, (c) => c === '#', { soft: 15, stray: 0.5, seed: 61 }), toHill = farFrom(hill, W, H, 1), deep = farFrom(hill, W, H, 0);
  const z = relief(hill, W, H, { rise: 46, soft: 20, domes: barrows(deep), seed: 65 }), data = Buffer.alloc(W * H * 4, 255), sheet = { data, w: W, h: H };
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const i = py * W + px;
    let c;
    if (!hill[i]) c = fieldAt(px, py, toHill[i]);
    else {
      const below = [6, 13, 19].some((n) => py + n < H && !hill[i + n * W]);
      c = kerb(px, py, deep[i], below, 71);
      if (!c) {
        /* the crown of a barrow catches the light, its far flank keeps the dark */
        c = heath(px, py, lightOn(z, W, H, px, py, 4) * 0.9 + (Math.min(1, z[i] / 92) - 0.5) * 0.7 - Math.max(0, deep[i] - 130) / 420);
      }
    }
    data.set(rgb(c), i * 4);
  }
  const solid = (x, y) => hill[y * W + x] === 1;
  stand(sheet, solid, deep);
  return { width: W, height: H, data };
}

/* what stands on the mounds: stones in files along their feet, bare trees where the ground is high */
const ASH = 'world-src/gen-2026-12-26-polish/ash/', TS = 'world/townside/';
const BARE = { '#4a5a2a': '#3a3a3e', '#6b7a38': '#4f4e52', '#73944c': '#4f4e52', '#557a3e': '#3a3a3e', '#3d6234': '#2f2723' };
function stand(sheet, solid, deep) {
  const oak = drawing(TS + 'town_dead_oak.png', BARE), bare = drawing(ASH + 'deadtree.png'), feet = [...DOORS, HASK].map(([x, y], n) => ({ x: Math.round(x * T), y: Math.round(y * T), gap: n === DOORS.length ? 170 : 74, door: true, n }));
  const free = (x, y, gap) => feet.every((f) => Math.hypot(f.x - x, (f.y - y) * 1.5) > (gap + f.gap) / 2), room = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : deep[y * W + x]);
  for (let k = 0; k < 260; k++) {
    const x = Math.round(hash2(k, 5, 311) * W), y = Math.round(hash2(k, 6, 312) * (H + 40)), big = k % 4 === 0;
    if (room(x, Math.min(H - 1, y)) > (big ? 74 : 56) && room(x, y - (big ? 150 : 96)) > 8 && free(x, y, big ? 250 : 170)) feet.push({ p: big ? oak : bare, x, y, gap: big ? 250 : 170 });
  }
  /* the files of stones: a few together, then a gap */
  const put = (x, y, c) => { if (x >= 0 && y >= 0 && x < W && y < H && solid(x, y)) sheet.data.set(rgb(c), (y * W + x) * 4); };
  for (let gx = 20, n = 0; gx < W; gx += 25) for (let y = 50; y < H; y++) {
    const low = Math.min(H - 1, y + 21), x = gx + Math.round((hash2(gx, y >> 5, 316) - 0.5) * 10), up = Math.round(22 + hash2(gx, y >> 5, 317) ** 2 * 40);
    if (solid(gx, y) && solid(gx, low) && !solid(gx, Math.min(H - 1, low + 1)) && room(gx, y - up) > 5 && noise(gx, y, 84, 313) > 0.52 && free(x, y, 24)) feet.push({ x, y, gap: 24, up, n: 400 + n++ });
  }
  for (const f of feet.sort((a, b) => a.y - b.y)) if (f.door) {
    const p = f.n === DOORS.length ? mouth({ half: 24, tall: 58, wings: 3, seed: 9 }) : mouth({ half: 12, tall: 27, wings: 1, seed: 5 + f.n }), x0 = f.x - (p.width >> 1), y0 = f.y - p.height + 4;
    for (let y = 0; y < p.height; y++) for (let x = 0; x < p.width; x++) { const i = (y * p.width + x) * 4; if (p.data[i + 3] && solid(x0 + x, Math.min(H - 1, y0 + y - 6))) sheet.data.set(p.data.subarray(i, i + 4), ((y0 + y) * W + x0 + x) * 4); }
  } else if (f.p) plant(sheet, f.p, f.x, f.y, { turned: hash2(f.x, f.y, 315) > 0.5, solid, shade: VOID }); else slab(put, f.x, f.y, Math.round(6 + f.up * 0.11), f.up, f.n);
}

/* the barrows that stand by themselves on the map's own rows: the three we have, gone over to heather as the rest have */
const TURNED = { '#16241a': '#231d1f', '#1f3322': '#2a1c14', '#2c4a2c': '#3e1216', '#4a5a2a': '#5e1a1f', '#6b7a38': '#8a6440', '#557a3e': '#8a6440', '#73944c': '#a88457' };
if (isMain(import.meta.url)) {
  if (!process.argv.includes('--check')) for (const k of ['a', 'b', 'c']) twin({ tool: 'muster-ground', place: 'The Muster Barrows', set: 'muster', id: 'mu_heather_mound_' + k, of: 'muster/mu_barrow_mound_' + k, hues: TURNED, what: 'a barrow gone over to heather' });
  runPainter({ tool: 'muster-ground', place: 'The Muster Barrows', set: 'muster-floor', sheet: 'muster_barrows_ground', paint: paintMuster });
}
