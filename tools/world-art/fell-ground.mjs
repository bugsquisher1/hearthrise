// ════════════════════════════════════════════════════════════════════════
// tools/world-art/fell-ground.mjs — HOBB'S FELL'S OWN GROUND (2026-12-26). It was brown dirt cut into flat gray cobble, with pines set round it.
//
//   the slope    three terraces cut into a mountain: a face of slate under each, or a wall of logs where the crew shored it up
//   the felling  what stood between them is stumps, row on row, pale where the saw went through, and what they felled and have not dragged off yet
//   the wood     what is left of it stands dark along the top and the sides
//   the chute    the skid road from Hobb's bunkhouse to the carts: logs laid side by side the whole way down, worn pale down the middle
//   the floor    needles and trodden earth, and sawdust to the ankle in both yards
//
// Every pixel on hr-world-56-v2, nothing scaled. The walk (src/data/grounds/hobbs_fell/grid.js) is not touched.
//   node tools/world-art/fell-ground.mjs           writes art/world/fell/hobbs_fell_ground.png and the pieces (then build.mjs --set fell)
//   node tools/world-art/fell-ground.mjs --check   the committed paint is this file's
// mutant-anchors: none — an import tool; tests/world-assets.mjs judges what it writes
// ════════════════════════════════════════════════════════════════════════
import { isMain } from '../../tests/_is-main.mjs';
import { hash2, noise } from './ground-finish.mjs';
import { rgb, stone, VOID } from './stonework.mjs';
import { rockMask, farFrom, faces } from './cavework.mjs';
import { drawing, turf, sow } from './woodwork.mjs';
import { relief, lightOn } from './hillwork.mjs';
import { stump, log, cribbing } from './logwork.mjs';
import { T, lanesOf, calmOf, twin, runPainter } from './ground-kit.mjs';
import GRID from '../../src/data/grounds/hobbs_fell/grid.js';

const ROWS = GRID.rows, GW = ROWS[0].length, GH = ROWS.length, W = GW * T, H = GH * T;

/* the trodden ways: the road in, across the yard, up the east side, along the second terrace, over the chute to the Stacks and up to the bunkhouse */
const way = lanesOf([[[-1, 30.6], [8, 31], [16, 31.6], [21, 32.4], [30, 32.6], [38, 32], [46, 32.4], [51, 30], [51.6, 24], [51.4, 19], [46, 16.4], [36, 16], [28, 17.4], [18, 17.8], [9, 16.4], [6, 12], [6.6, 8.6], [11, 6.4], [18, 6], [26, 7]]]);
/* where a party fights */
const calm = calmOf([[12, 32, 5.6, 3, 'road'], [37.4, 32.2, 5.6, 3, 'yard'], [51.4, 25, 4.2, 3.6, 'flume'], [37.4, 16.2, 5.6, 2.8, 'kilns'], [9.4, 16.2, 5, 3.2, 'stacks'], [18.4, 6.2, 5.6, 2.6, 'bunk']]);
/* the chute's middle, x at y, in tiles */
const CHUTE = [[5.4, 29], [9, 29.8], [12.4, 30], [14, 29], [16, 28], [18, 26.8], [21, 26], [24.4, 24.8], [28, 23.9], [31, 22.8], [33.4, 22.4]];
function chuteAt(px, py) {
  const y = py / T;
  if (y < CHUTE[0][0] || y > CHUTE[CHUTE.length - 1][0]) return null;
  let i = 0; while (CHUTE[i + 1][0] < y) i++;
  const [y0, x0] = CHUTE[i], [y1, x1] = CHUTE[i + 1], t = (y - y0) / (y1 - y0), s = t * t * (3 - 2 * t) * 0.5 + t * 0.5;
  return px - (x0 + (x1 - x0) * s) * T;
}
/* the slopes felled bare: [the middle x, y, half width, half height] in tiles. The rest of the rock is wood */
const FELLED = [[17.5, 12.4, 11.6, 4.8], [13.4, 24.4, 13.4, 5.2], [37.6, 25, 13, 6]];
const felled = (px, py) => Math.min(...FELLED.map(([x, y, a, b]) => Math.hypot((px / T - x) / a, (py / T - y) / b))) + (noise(px, py, 70, 40) - 0.5) * 0.3 < 1;

/* where the sawdust lies: both yards and the way down */
const { mask: DUST } = rockMask(ROWS, (c) => c === ':', { soft: 13, stray: 1.1, scale: 26, seed: 62 });

/* the grass that comes up where the light gets in, and the floor of the wood */
const BRUSH = ['#16241a', '#1f3322', '#2c4a2c', '#4a5a2a', '#6b7a38', '#8a6440'], UNDER = ['#0b0a0c', '#16241a', '#1f3322', '#1f3322', '#2c4a2c'];

/* ── the yards ──────────────────────────────────────────────────────── */
const LAY = 15;
/** The yards are laid with split pine, flat side up, so the carts and the ogres don't sink: one log at a px, or null where there is none. The middle of a fight is laid whole. */
function deckAt(px, py) {
  const wy = py + (noise(px, py, 70, 31) - 0.5) * 7, j = Math.floor(wy / LAY), v = wy - j * LAY, long = 92 + hash2(j, 1, 32) * 70, u = px + hash2(j, 2, 33) * 400, i = Math.floor(u / long), at = u - i * long, cx = px - at + long / 2, cy = (j + 0.5) * LAY;
  const { k, room } = calm(cx, cy), p = hash2(i, j, 35), sound = k + (noise(cx, cy, 60, 36) - 0.5) * 0.5;
  if (!room || sound < 0.24 + p * 0.16 || (hash2(i, j, 37) > 0.93 && k < 0.6)) return null;
  const a = at - hash2(i, j, 38) * 4, b = long - 1 - hash2(i, j, 39) * 5 - at;
  if (a < 0 || b < 0) return k > 0.5 ? '#2a1c14' : null;
  if (v < 1.2 || a < 1.2 || b < 1.2) return VOID;
  if (b < 5) return Math.hypot((b - 3) / 2.4, (v - 7.5) / 5) < 0.55 ? '#6e4c30' : '#8a6440';
  const g = noise(px * 0.28, py * 2.1, 6, 41 + (j & 7)), knot = Math.hypot((at - long * (0.25 + p * 0.5)) / 5, (v - 7.5) / 3);
  if (v > 12.6) return '#2a1c14';
  if (v < 2.8) return p > 0.3 ? '#8a6440' : '#6e4c30';
  if (knot < 1 && hash2(i, j, 40) > 0.6) return knot < 0.5 ? '#2a1c14' : '#3d2a1d';
  if ((a < 9 && a > 6.6 || b < 12 && b > 9.6) && v > 6 && v < 8.6) return VOID;   // the spikes that hold it
  const wet = noise(px, py, 30, 42) > 0.72 && k < 0.6;
  if (g > 0.76) return '#3d2a1d';
  return wet ? (g > 0.5 ? '#3d2a1d' : '#553a26') : g > 0.6 || (p > 0.68 && k < 0.85) ? '#553a26' : '#6e4c30';
}

/* ── the open floor ─────────────────────────────────────────────────── */
function floorAt(px, py, foot) {
  const { k } = calm(px, py), grain = noise(px, py, 6, 18), blot = noise(px, py, 15, 17), broad = noise(px, py, 90, 19), dust = DUST[py * W + px] === 1, yard = dust && px > 30 * T;
  /* needles, laid every way, and moss where nobody walks */
  const lie = hash2(px >> 2, py >> 1, 20), mossy = noise(px, py, 48, 24) * 0.7 + blot * 0.3 - k * 0.5 + Math.max(0, 1 - foot / 60) * 0.16;
  let c = lie > 0.9 ? '#6e4c30' : lie > 0.62 || broad > 0.62 ? '#553a26' : lie < 0.1 ? '#2a1c14' : '#3d2a1d';
  if (mossy > 0.58) c = turf(px, py, mossy > 0.66 ? BRUSH.slice(1, 6) : BRUSH.slice(0, 5), 23, 0.6);
  /* the trodden way and its cart ruts */
  const d = way(px, py), w = d + (noise(px, py, 60, 16) - 0.45) * 38 + (blot - 0.5) * 16;
  if (w < 25) { const rut = Math.abs(d + (noise(px, py, 30, 34) - 0.5) * 12 - 11); c = rut < 1.5 + grain * 1.4 && blot > 0.42 ? '#2a1c14' : grain > 0.8 ? '#6e4c30' : grain > 0.14 ? '#553a26' : '#3d2a1d'; }
  /* where they fight, split logs laid side by side */
  const log = deckAt(px, py);
  if (log) c = log;
  /* sawdust: blown thin over the way, deep in the yards, and in drifts where the wind leaves it */
  if (dust) {
    const drift = noise(px, py, 34, 26) * 0.6 + blot * 0.4 + Math.max(0, 1 - foot / 46) * 0.3 - (k > 0.3 ? 0.2 : 0), raked = noise(px * 0.35, py * 1.7, 9, 27);
    if (drift > 0.66) c = drift > 0.8 ? (grain > 0.5 ? '#c49a5c' : '#a88457') : drift > 0.72 ? (grain > 0.44 ? '#a88457' : '#8a6440') : grain > 0.4 ? '#8a6440' : '#6e4c30';
    else if (yard && !log) c = raked > (k > 0.7 ? 0.8 : 0.66) ? '#8a6440' : raked < 0.17 ? '#553a26' : '#6e4c30';
  }
  /* chips off an axe */
  if (hash2(px >> 1, py, 29) > 0.9975 - (dust ? 0.006 : 0) && k < 0.7) c = '#a88457';
  const a = chuteAt(px, py);
  if (a !== null) c = chute(px, py, a, grain) || c;
  /* the shade at the foot of a bank */
  if (foot < 4 + blot * 7) c = grain > 0.5 ? '#231d1f' : '#17141a'; else if (foot < 11 + blot * 11) c = ({ '#c49a5c': '#8a6440', '#a88457': '#6e4c30', '#8a6440': '#553a26', '#6e4c30': '#3d2a1d', '#553a26': '#2a1c14', '#6b7a38': '#2c4a2c', '#4a5a2a': '#1f3322' })[c] || c;
  return c;
}
/* the chute: logs side by side across it, a rail each side to keep the timber on */
function chute(px, py, a, grain) {
  const across = Math.abs(a);
  /* the rails, long logs end to end */
  const rail = across - 47, part = Math.floor((py + (a > 0 ? 60 : 0)) / 118), at = (py + (a > 0 ? 60 : 0)) - part * 118;
  if (Math.abs(rail) < 6 && hash2(part, a > 0 ? 1 : 2, 53) > 0.1) {
    const s = (a > 0 ? rail : -rail) / 6;
    if (at < 2 || Math.abs(rail) > 5) return VOID;
    if (at > 110) return at > 116 ? VOID : Math.hypot(rail / 5, (at - 113) / 3) < 0.5 ? '#a88457' : '#c49a5c';
    return noise(px * 2.4, py * 0.4, 5, 54) > 0.76 ? '#3d2a1d' : s < -0.4 ? '#8a6440' : s < 0.2 ? '#6e4c30' : '#553a26';
  }
  const j = Math.floor(py / 11), v = py - j * 11, reach = 57 + hash2(j, a > 0 ? 3 : 4, 55) * 9;
  if (across > reach) return null;
  if (across > reach - 1 || v === 0) return '#17141a';
  if (a > 0 && across > reach - 5) return v < 3 || v > 8 ? '#8a6440' : '#c49a5c';
  if (hash2(j, 5, 56) > 0.96) return grain > 0.5 ? '#2a1c14' : '#3d2a1d';   // one that has gone
  const tone = hash2(j, 6, 57), worn = across < 15 + noise(px, py, 22, 58) * 12, g = noise(px * 0.4, py * 2.2, 5, 59);
  if (v > 8) return '#2a1c14';
  if (worn) return v < 3 ? '#8a6440' : g > 0.74 ? '#553a26' : '#6e4c30';
  return v < 3 ? (tone > 0.4 ? '#6e4c30' : '#553a26') : g > 0.72 ? '#2a1c14' : tone > 0.6 ? '#553a26' : '#3d2a1d';
}

/** The whole paint: { width, height, data }. */
export function paintFell() {
  const { mask: hill } = rockMask(ROWS, (c) => c === '#', { soft: 15, stray: 0.5, seed: 61 }), toHill = farFrom(hill, W, H, 1), deep = farFrom(hill, W, H, 0), f = faces(hill, W, H);
  const face = (i) => (f.rise[i] ? Math.min(50, f.deep[i] * 0.55) * Math.min(1, 0.35 + f.run[i] / 30) : 0), z = relief(hill, W, H, { rise: 30, soft: 22, domes: [], seed: 65 });
  const data = Buffer.alloc(W * H * 4, 255), sheet = { data, w: W, h: H }, top = new Uint8Array(W * H);
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const i = py * W + px, tall = hill[i] ? face(i) + (noise(px, 7, 26, 66) - 0.5) * 9 : 0;
    let c;
    if (!hill[i]) c = floorAt(px, py, toHill[i]);
    else if (f.rise[i] && f.rise[i] <= tall) c = bank(px, py, f.rise[i], tall);
    else {
      top[i] = felled(px, py) ? 1 : 2;
      const blot = noise(px, py, 15, 72), light = lightOn(z, W, H, px, py, 4) * 0.8 + (blot - 0.5) * 0.2 + (noise(px, py, 60, 73) - 0.5) * 0.5;
      if (top[i] === 2) c = turf(px, py, UNDER, 75, 0.5);
      else { const at = light > 0.3 ? 2 : light > 0 ? 1 : 0; c = turf(px, py, at === 2 ? [BRUSH[1], BRUSH[2], BRUSH[3], BRUSH[4], BRUSH[4]] : at === 1 ? [BRUSH[0], BRUSH[1], BRUSH[2], BRUSH[3], BRUSH[4]] : [BRUSH[0], BRUSH[0], BRUSH[1], BRUSH[2], BRUSH[3]], 75, 0.7); if (noise(px, py, 30, 76) > 0.66 && c !== BRUSH[0]) c = noise(px, py, 4, 77) > 0.5 ? '#553a26' : '#3d2a1d'; }
      if (deep[i] < 3 + blot * 3) c = VOID; else if (deep[i] < 8 + blot * 6 && !(f.rise[i] && f.rise[i] < tall + 9)) c = c === BRUSH[4] ? BRUSH[2] : BRUSH[0];
    }
    data.set(rgb(c), i * 4);
  }
  timber(sheet, top, deep);
  return { width: W, height: H, data };
}
/* the face of a terrace, `up` px over its foot of `tall`: slate in courses, or the crew's log wall by the yards; turf hangs over its lip */
function bank(px, py, up, tall) {
  const x = px / T, y = py / T, lip = tall - up, hang = 3 + noise(px, 3, 7, 67) * 7;
  if (lip < 1.2) return BRUSH[0];
  if (lip < hang) return lip > hang - 1.6 ? BRUSH[0] : noise(px, py, 4, 68) > 0.5 ? BRUSH[3] : BRUSH[2];
  if (lip < hang + 4) return VOID;
  if (up < 2.5) return VOID;
  if ((x > 30 && x < 45 && y > 25 && y < 31) || (x > 8 && x < 25 && y < 5.4) || (x > 3 && x < 19 && y > 25.6 && y < 29)) return cribbing(px, up, 69);
  const s = stone(px, py, 30, 12, 70, 5), p = hash2(s.id, 3, 71);
  if (s.edge < 1.3) return VOID;
  if (noise(px, py, 11, 72) > 0.78) return noise(px, py, 4, 68) > 0.5 ? BRUSH[2] : BRUSH[1];
  return s.lit && s.edge < 3.2 ? '#6a6865' : p > 0.6 ? '#4f4e52' : p > 0.2 ? '#3a3a3e' : '#2c2e33';
}

/* the stumps and the felled trunks, then the standing wood */
function timber(sheet, top, deep) {
  const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : top[y * W + x]), on = (x, y, want, r) => at(x, y) === want && at(x - r, y) === want && at(x + r, y) === want && at(x, y - r) === want && at(x, y + 3) === want;
  const put = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (at(x, y) === 1) sheet.data.set(rgb(c), (y * W + x) * 4); }, list = [];
  for (let j = 0, gy = 10; gy < H; gy += 29, j++) for (let i = 0, gx = 4; gx < W; gx += 37, i++) {
    const x = Math.round(gx + (j & 1) * 18 + (hash2(i, j, 81) - 0.5) * 14), y = Math.round(gy + (hash2(i, j, 82) - 0.5) * 12), roll = hash2(i, j, 83), r = Math.round(8 + hash2(i, j, 84) * 5);
    if (!on(x, y, 1, r + 6)) continue;
    if (roll > 0.88) { const len = 44 + hash2(i, j, 85) * 40, tilt = (hash2(i, j, 86) - 0.5) * 0.9, x1 = x + Math.cos(tilt) * len, y1 = y + Math.sin(tilt) * len * 0.8; if (at(Math.round(x1) + 8, Math.round(y1)) === 1 && at(Math.round((x + x1) / 2), Math.round((y + y1) / 2)) === 1) { list.push([y1 > y ? y1 : y, () => log(put, x, y, x1, y1, 6 + Math.round(hash2(i, j, 87) * 2), i * 31 + j)]); continue; } }
    if (roll > 0.06) list.push([y, () => { for (let a = -r - 3; a <= r + 5; a++) for (let b = -2; b < 4; b++) if ((a / (r + 5)) ** 2 + (b / 4) ** 2 < 1) put(x + a + 1, y + b, BRUSH[0]); stump(put, x, y, r, 7 + Math.round(hash2(i, j, 88) * 5), i * 17 + j * 3, hash2(i, j, 89) > 0.86); }]);
  }
  for (const [, draw] of list.sort((a, b) => a[0] - b[0])) draw();
  const TS = 'world/townside/', wood = (x, y) => top[y * W + x] === 2;
  sow(sheet, wood, [[drawing(TS + 'town_spruce.png'), 3, 54], [drawing(TS + 'town_fir.png'), 2, 70], [drawing(TS + 'town_spruce_young.png'), 3, 42]], { step: 34, seed: 101, wild: 12 });
  /* what grows at its foot, where no tree has the room */
  const floor = UNDER.map((u) => rgb(u).join()), bare = (x, y) => { const i = (y * W + x) * 4; return wood(x, y) && floor.includes(sheet.data.subarray(i, i + 3).join()); };
  sow(sheet, bare, [[drawing(TS + 'town_shrub.png'), 1, 40], [drawing(TS + 'town_fern.png'), 3, 26], [drawing(TS + 'town_shrub_low.png'), 2, 34]], { step: 24, seed: 121, wild: 9, shade: null });
}

/* what the town has and a logging camp needs: a split pile, a stump with the axe left in it, three trunks roped for the cart */
const BORROWED = [['fell_lantern_post', 'warren/cw_lantern_post', 'fixture', 'a lantern on a pine post, lit so the crew can cut after dark'], ['fell_pitch_fire', 'havora/havora_cook_cauldron', 'fixture', 'pitch on the boil'], ['fell_firewood', 'townside/town_firewood', 'wreck', 'split pine, stacked'], ['fell_axe_stump', 'townside/town_stump_axe', 'fixture', 'an axe left in a stump'], ['fell_cut_logs', 'forest/mb_cut_log_pile', 'wreck', 'three trunks ready for the cart']];
if (isMain(import.meta.url)) {
  if (!process.argv.includes('--check')) for (const [id, of, kind, what] of BORROWED) twin({ tool: 'fell-ground', place: 'Hobb\'s Fell', set: 'fell', id, of, kind, what });
  runPainter({ tool: 'fell-ground', place: 'Hobb\'s Fell', set: 'fell', sheet: 'hobbs_fell_ground', paint: paintFell });
}
