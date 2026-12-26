// ════════════════════════════════════════════════════════════════════════
// tools/world-art/glade-ground.mjs — THE MOSSLIGHT GLADE, PAINTED BY RULE: the wet wood where the Meadowbrook rises, and the copper in its water that lights the moss.
//
//   the brook    from one side of the glade to the other, slow and deep, lilies in its still places, copper-stained stone along its banks
//   the moss     pale blue-green wherever the ground stays wet: the banks, the foot of the wood, all of the Mosslight Springs
//   the wood     willows leaning over the water, dead oaks, bent pines, caps as tall as a child
//   the floors   grass and feathers in the Crow Field, trodden earth at the Poachers' Camp, washed gravel and copper at the Sluice, lit moss at the Springs, the
//                spring-house's broken paving at Rook's Hide, deep moss in Vine Hollow. Quiet where a party fights (calm)
//
// The walk grid is src/data/world/maps/mosslight_glade.grid.js and is only read. The spring-house, the wheel and the standing stones are the map row's objects.
//   node tools/world-art/glade-ground.mjs            writes art/world/glade-floor/mosslight_ground.png
//   node tools/world-art/glade-ground.mjs --check    exit 1 unless that file is what this one paints
//   node tools/world-art/build.mjs --set glade-floor then packs it
// ════════════════════════════════════════════════════════════════════════
import { isMain } from '../../tests/_is-main.mjs';
import { hash2, noise } from './ground-finish.mjs';
import { rgb, stone, VOID } from './stonework.mjs';
import { rockMask, farFrom } from './cavework.mjs';
import { drawing, turf, water, sow, plant } from './woodwork.mjs';
import { T, lanesOf, calmOf, cellAt, keepDry, stoneFord, runPainter } from './ground-kit.mjs';
import GRID from '../../src/data/world/maps/mosslight_glade.grid.js';

const ROWS = GRID.rows, GW = ROWS[0].length, W = GW * T, H = ROWS.length * T;

/* the path: in from the west by the Crow Field and the Poachers' Camp, over the goblins' boards to the Sluice, the Springs and the spring-house, and back over the ford */
const lane = lanesOf([[[-1, 33], [6, 32.8], [9, 32.4]], [[19, 32.6], [27, 32.4], [35, 32]], [[44.6, 29.6], [44.6, 24]], [[44.6, 18.8], [45.4, 17]], [[47, 11], [46.4, 8.4], [46.8, 6]], [[45, 5.6], [40, 6.8], [34, 6.6]], [[22, 7], [17, 7.4], [14.6, 7.6]], [[10, 11.4], [9.6, 15], [9.5, 18.8]], [[9.5, 24], [9.8, 28]]]);
/* where a party fights: [the middle x, y, half width, half height] in tiles, and its floor */
const calm = calmOf([[14, 30, 5.6, 3.2, 'crow'], [40, 32, 5.8, 3.4, 'camp'], [46.4, 13.8, 4.8, 3.1, 'sluice'], [50, 4.2, 5.4, 2.8, 'spring'], [28.4, 6.2, 5.4, 3, 'house'], [9.8, 8, 5.4, 3, 'vine']]);
/* each clearing's floor: its middle tone, the one under it, the one over it */
const ROOMS = Object.freeze({ crow: ['#557a3e', '#3d6234', '#73944c'], camp: ['#8a6440', '#6e4c30', '#a88457'], sluice: ['#5c6c7a', '#3a4652', '#8a9aa8'], spring: ['#4f7a80', '#2e4a52', '#86b4b4'], house: ['#6a6865', '#4f4e52', '#8a867d'], vine: ['#3d6234', '#2c4a2c', '#557a3e'] });
const WET = ['#16241a', '#1f3322', '#2c4a2c', '#3d6234', '#557a3e'], LIT = ['#1f3322', '#2c4a2c', '#2c4a2c', '#4f7a80', '#86b4b4'];
const DARKER = { '#8a6440': '#6e4c30', '#6e4c30': '#553a26', '#553a26': '#3d2a1d', '#a88457': '#8a6440', '#73944c': '#3d6234', '#557a3e': '#2c4a2c', '#3d6234': '#2c4a2c', '#2c4a2c': '#1f3322', '#1f3322': '#16241a', '#6a6865': '#4f4e52', '#8a867d': '#6a6865', '#4f4e52': '#3a3a3e', '#aaa49a': '#8a867d', '#86b4b4': '#4f7a80', '#4f7a80': '#2e4a52', '#2e4a52': '#1f3322', '#5c6c7a': '#3a4652', '#8a9aa8': '#5c6c7a' };

/* ── the open ground ────────────────────────────────────────────────── */
function groundAt(px, py, wood, wet) {
  const { k, room } = calm(px, py), grain = noise(px, py, 6, 18), blot = noise(px, py, 15, 17), broad = noise(px, py, 84, 19);
  /* wet grass; and the moss, lit, where the water stands: by the brook, at the wood's foot, in hollows of its own */
  const damp = broad * 0.7 + blot * 0.3 + Math.max(0, 0.22 - wet / 420) + Math.max(0, 0.16 - wood / 260), lit = damp > 0.565;
  let c = lit ? turf(px, py, LIT, 21, 0.85) : turf(px, py, WET, 23, 0.55);
  if (lit && hash2(px >> 1, py >> 1, 71) > 0.9966) c = '#c8e6e0';
  /* the path: old gravel, sunk in the grass */
  const d = lane(px, py), w = d + (noise(px, py, 60, 16) - 0.45) * 26 + (blot - 0.5) * 16;
  if (w < 20) {
    const s = stone(px, py, 11, 8, 34, 3), p = hash2(s.id, 1, 35);
    c = s.edge < 1.1 ? (grain > 0.6 ? '#2c4a2c' : '#3a3a3e') : s.lit && s.edge < 2.4 && p > 0.4 ? '#8a867d' : p > 0.8 ? '#4f4e52' : p < 0.1 ? '#8a6440' : '#6a6865';
    if (w > 13 && p > 0.56) c = lit ? '#2e4a52' : '#2c4a2c';
  } else if (w < 27 && grain > 0.5) c = '#3a3a3e';
  /* where they fight, and the ground round it */
  const pale = k - 0.36 - (blot - 0.5) * 0.7;
  if (room && pale > -0.26) {
    const [mid, low, high] = ROOMS[room], deep = Math.max(0, Math.min(1, pale * 1.6));
    if (pale > 0.02) {
      c = pale < 0.2 && grain > 0.58 ? low : mid;
      if (room === 'crow') {   /* grass picked short, and the feathers */
        c = turf(px, py, [low, low, mid, mid, high], 25, 0.26);
        const i = Math.floor(px / 34), j = Math.floor(py / 30), a = px - i * 34 - 8 - Math.floor(hash2(i, j, 43) * 18), b = py - j * 30 - 8 - Math.floor(hash2(i, j, 44) * 14);
        if (hash2(i, j, 45) > 0.72 && a >= 0 && a < 6 && b === (hash2(i, j, 46) > 0.5 ? a >> 1 : 2 - (a >> 1))) c = a < 1 ? '#8a867d' : '#17141a';
      }
      if (room === 'camp') { if (noise(px * 0.6, py * 1.4, 26, 47) > 0.7) c = low; if (hash2(px >> 1, py, 48) > 0.995) c = high; }
      if (room === 'sluice') {   /* gravel washed clean, a vein of copper in it where the sluice ran out */
        const s = stone(px, py, 11, 8, 49, 3), p = hash2(s.id, 1, 50), vein = Math.abs(noise(px, py, 70, 51) - 0.5);
        if (deep > 0.3 + (blot - 0.5) * 0.3) c = s.edge < 1 && p > 0.3 ? '#4a4d54' : vein < 0.03 && p > 0.62 ? '#4f7a80' : p > 0.975 ? '#8a6440' : mid;   /* under the fight: worn flat, no edge catches the light */
        else c = s.edge < 1.1 ? (vein < 0.05 ? '#2e4a52' : low) : s.lit && s.edge < 2.4 && p > 0.62 ? high : vein < 0.045 && p > 0.4 ? '#4f7a80' : p > 0.93 ? '#a8743a' : p > 0.8 ? '#4a4d54' : mid;
      }
      if (room === 'spring') {   /* moss, lit from under */
        c = turf(px, py, [low, low, mid, mid, high], 27, 0.3);
        if (hash2(px >> 1, py >> 1, 52) > 0.9976) c = '#c8e6e0';
      }
      if (room === 'house') {   /* the spring-house's paving, the moss come up through it */
        const row = Math.floor((py + (noise(px, py, 60, 53) - 0.5) * 9) / 26), at = px + hash2(row, 1, 54) * 44 + (noise(px, py, 44, 55) - 0.5) * 8, col = Math.floor(at / 42), a = at - col * 42, b = py + (noise(px, py, 60, 53) - 0.5) * 9 - row * 26, p = hash2(row, col, 56);
        c = b < 2 || a < 2 ? (grain > 0.5 ? '#4f7a80' : '#2c4a2c') : (b < 3.4 || a < 3.4) && p > 0.3 ? high : p > 0.84 ? low : mid;
        if (p < 0.1 + (1 - deep) * 0.2) c = turf(px, py, LIT, 29, 0.6);
        if (Math.abs(noise(px, py, 26, 57) - 0.5) < 0.012 && p > 0.5) c = low;
      }
      if (room === 'vine') { c = turf(px, py, [low, low, mid, mid, high], 31, 0.36); const v = Math.abs(noise(px * 0.8, py, 46, 58) - 0.5); if (v < 0.014 && deep < 0.8) c = '#1f3322'; else if (v < 0.02 && deep < 0.8) c = '#6b7a38'; }
    } else if (grain > (pale > -0.1 ? 0.24 : 0.56)) c = room === 'camp' ? low : room === 'sluice' ? (blot > 0.5 ? '#3a4652' : '#4a4d54') : room === 'house' ? turf(px, py, LIT, 29, 0.6) : turf(px, py, [low, low, low, mid, mid], 33, 0.5);
  }
  /* the brook's bank: wet stone, stained by the copper, the moss on it lit */
  if (wet < 22 + blot * 14) {
    const s = stone(px, py, 10, 8, 59, 3), p = hash2(s.id, 1, 60);
    c = wet < 4 ? '#16241a' : grain > 0.6 ? '#2e4a52' : '#1f3322';
    if (p > 0.5 - (wet < 14 ? 0.24 : 0)) c = s.edge < 1 ? '#17141a' : s.lit && s.edge < 2.4 ? (p > 0.76 ? '#86b4b4' : '#8a867d') : p > 0.76 ? '#4f7a80' : p > 0.6 ? '#6a6865' : '#4f4e52';
  }
  /* the wood's shade along its foot */
  if (wood < 5 + blot * 8) c = grain > 0.5 ? '#1f3322' : '#16241a'; else if (wood < 14 + blot * 13) c = DARKER[c] || c;
  if (hash2(px >> 1, py, 30) > 0.9966 && (!room || pale < 0)) c = '#16241a';
  return c;
}
/** The ford: the brook over its own gravel, a round stone wherever a foot goes. */
function fordAt(px, py, dry) {
  const v = py + px * 0.1, thread = Math.abs(noise(px * 0.34, v * 1.1, 30, 62) - 0.5), s = stone(px, py, 12, 9, 61, 3), p = hash2(s.id, 1, 63), g = noise(px, py, 6, 64);
  if (!dry && thread < 0.03) return g > 0.66 ? '#86b4b4' : '#4f7a80';
  if (!dry && thread < 0.055) return '#2e4a52';
  if (s.edge < 1.1) return '#2c2e33';
  return s.lit && s.edge < 2.6 && p > 0.3 ? '#8a867d' : p > 0.7 ? '#6a6865' : p > 0.54 ? '#2c4a2c' : '#4f4e52';
}
/* the brook: slow, no white on it but at the ford */
const COPPER = { '#c4ccd2': '#86b4b4', '#c8e6e0': '#86b4b4' };
/** A lily pad at a px of still water, or null. */
function lily(px, py, bank) {
  const j = Math.floor(py / 17), along = px + hash2(j, 3, 67) * 31, i = Math.floor(along / 31);
  if (noise(i * 31, j * 17, 96, 68) < 0.57 || hash2(i, j, 69) > 0.66) return null;
  const a = along - i * 31 - 10 - hash2(i, j, 70) * 11, b = py - j * 17 - 6 - hash2(i, j, 72) * 5, r = Math.hypot(a / (6 + hash2(i, j, 73) * 4), b / (3.6 + hash2(i, j, 73) * 1.6)), way = hash2(i, j, 74) * 6.28;
  if (bank < 12 || r > 1.16) return null;
  if (hash2(i, j, 75) > 0.8 && Math.hypot(a + 1, b + 1) < 2.6) return Math.hypot(a + 1, b + 1) < 1.2 ? '#c49a5c' : '#c9bfa0';
  if (Math.cos(Math.atan2(b, a) - way) > 0.93 && r > 0.2) return null;
  return r > 1 ? '#16241a' : a + b < -3 ? '#557a3e' : '#3d6234';
}

/* ── the wood ───────────────────────────────────────────────────────── */
const TS = 'world/townside/', GL = 'world/glade/', PO = 'world-src/gen-2026-12-26-polish/wick/';
const COLD = { '#73944c': '#4f7a80', '#557a3e': '#2e4a52', '#3d6234': '#2c4a2c', '#2c4a2c': '#1f3322', '#6b7a38': '#4f7a80' }, UNDER = { '#73944c': '#3d6234', '#557a3e': '#2c4a2c', '#3d6234': '#2c4a2c', '#2c4a2c': '#1f3322', '#6b7a38': '#4a5a2a' };
const MOSSY = { '#a8743a': '#4f7a80', '#7a4f26': '#2c4a2c', '#8a6440': '#2e4a52', '#cfa25c': '#86b4b4', '#c49a5c': '#86b4b4', '#f2a03a': '#86b4b4', '#ffd36a': '#86b4b4', '#e8c547': '#86b4b4' };
/* the great trees, whole, by the foot, in tiles: [drawing, x, y, turned] */
const GREAT = [['willow', 20.8, 18.9, 0], ['willow', 2.2, 18.8, 1], ['willow', 56.6, 18.8, 1], ['willow', 32.4, 27.3, 1], ['willow', 25.4, 30, 0], ['willow', 53.8, 31.4, 0], ['willow', 1.4, 31, 0], ['willow', 57.4, 39.6, 1],
  ['dead', 28.2, 18.9, 0], ['dead', 58, 31.6, 1], ['dead', 26.4, 40.6, 0], ['bent', 38, 18.9, 1], ['bent', 1, 10.8, 0], ['bent', 51.6, 39.8, 0],
  ['moss', 33, 18.6, 0], ['moss', 24.6, 18.4, 1], ['moss', 37.8, 12.4, 0], ['moss', 55, 13.4, 1], ['moss', 37.6, 4, 1], ['moss', 40.9, 3.8, 0], ['moss', 37, 27.3, 0], ['moss', 17, 19, 0], ['moss', 50.8, 28.4, 1], ['moss', 3.4, 40, 0], ['moss', 32, 41.6, 1], ['moss', 57.6, 24.8, 0],
  ['caps', 19.2, 14.8, 0], ['caps', 30.6, 15.2, 1], ['caps', 35.2, 15, 0], ['caps', 51, 33.6, 0], ['caps', 23.4, 25.8, 1], ['caps', 3.4, 26.2, 0], ['caps', 56.4, 11.6, 0], ['caps', 30, 38.6, 1]];

/** The whole paint: { width, height, data }. */
export function paintGlade() {
  const { mask: wood } = rockMask(ROWS, (c) => c === '#', { soft: 13, stray: 0.55, seed: 531 }), { mask: brook } = rockMask(ROWS, (c) => c === '~' || c === '=', { soft: 15, stray: 0.5, scale: 44, seed: 532 }), { mask: ford } = rockMask(ROWS, (c) => c === ':', { soft: 8, stray: 0.5, scale: 26, seed: 533 });
  const cell = cellAt(ROWS);
  for (let i = 0; i < brook.length; i++) { if (ford[i]) brook[i] = 0; if (brook[i]) wood[i] = 0; }
  keepDry(ROWS, brook);
  const toWood = farFrom(wood, W, H, 1), toBrook = farFrom(brook, W, H, 1), inBrook = farFrom(brook, W, H, 0);
  const data = Buffer.alloc(W * H * 4, 255), sheet = { data, w: W, h: H };
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const i = py * W + px, blot = noise(px, py, 15, 17), grain = noise(px, py, 6, 18);
    let c;
    if (brook[i]) c = (px > 12 * T && lily(px, py, inBrook[i])) || water(px, py, inBrook[i], (noise(px, py, 220, 65) - 0.5) * 0.4, 571, px > 6 * T && px < 13 * T ? 0.7 : 0.16, COPPER);
    else if (ford[i]) c = fordAt(px, py);
    else if (!wood[i]) c = groundAt(px, py, toWood[i], toBrook[i]);
    else if (toBrook[i] < 18 + blot * 16) { const s = stone(px, py, 12, 9, 66, 3), p = hash2(s.id, 1, 67); c = toBrook[i] < 3 ? VOID : p > 0.42 ? (s.edge < 1 ? VOID : s.lit && s.edge < 2.6 ? (p > 0.72 ? '#86b4b4' : '#8a867d') : p > 0.72 ? '#4f7a80' : '#4f4e52') : turf(px, py, LIT, 27, 0.8); }
    else c = grain > 0.8 ? '#2e4a52' : grain > 0.66 ? '#1f3322' : grain > 0.34 ? '#16241a' : '#17141a';
    data.set(rgb(c), i * 4);
  }
  stoneFord(ROWS, brook, data, (px, py) => fordAt(px, py, true));
  const inWood = (x, y) => wood[y * W + x] === 1 && cell(x, y) === '#', over = (x, y) => { const at = cell(x, y), i = y * W + x; return at === '~' ? !ford[i] : at === '#' && (wood[i] === 1 || toBrook[i] < 40); };
  const of = { willow: drawing(TS + 'town_willow.png'), dead: drawing(TS + 'town_dead_oak.png'), bent: drawing(TS + 'town_bent_pine.png'), moss: drawing(GL + 'mg_moss_willow.png'), caps: drawing(GL + 'mg_giant_mushrooms.png') };
  const near = (x, y) => GREAT.some(([id, a, b]) => Math.abs(x - a * T) < of[id].w * 0.3 && y > b * T - of[id].h * 0.45 && y < b * T + 8);
  const young = drawing(TS + 'town_spruce_young.png', UNDER), oak = drawing(PO + 'oak.png', MOSSY), pine = drawing('world/common/pine.png', UNDER), low = drawing(TS + 'town_shrub_low.png', UNDER), cold = drawing(TS + 'town_shrub_low.png', COLD), shrub = drawing(TS + 'town_shrub.png', COLD), fern = drawing(TS + 'town_fern.png', COLD), thin = drawing(GL + 'mg_thin_mushrooms.png');
  sow(sheet, (x, y) => inWood(x, y) && !near(x, y) && toBrook[y * W + x] > 14, [[young, 0.8, 56], [oak, 1.3, 78], [pine, 0.9, 36], [low, 3.6, 22], [cold, 2.4, 22], [shrub, 1, 26], [fern, 1.4, 34], [thin, 0.7, 60]], { step: 26, seed: 591, wild: 11 });
  for (const [id, x, y, turned] of [...GREAT].sort((a, b) => a[2] - b[2])) plant(sheet, of[id], Math.round(x * T), Math.round(y * T), { turned: !!turned, solid: over, shade: '#0b0a0c' });
  return { width: W, height: H, data };
}

if (isMain(import.meta.url)) runPainter({ tool: 'glade-ground', set: 'glade-floor', sheet: 'mosslight_ground', paint: paintGlade });
