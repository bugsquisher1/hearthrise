#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/world-art/arena-crowd-2026-12-26.mjs — THE PEOPLE IN THE ARENA'S STAND.
//
//   tools/world-art/arena-ground.mjs paints them into the stand's picture with stand(id, face, pose): no sheet of theirs is kept or sent to a player.
//   node tools/world-art/arena-crowd-2026-12-26.mjs <folder>   writes each person's sheet there, to look at
//
// Tyler 2026-12-26, on the first picture of the pit: "we obviously need more npcs than we have lmfao". The stand was six
// townsfolk over and over, buckets and brooms in hand. These are people who came to watch: every one faces the fight, and holds
// nothing, a mug or a pennant. No generation: each is a body the game already has with the tool taken out of its hands.
//
//   BODIES  the bodies: the source sheet, and for `s` and one diagonal how its hands are emptied. `s` keeps the half with no tool in it
//           and mirrors it over `axis`; the diagonal cuts the tool away. The other diagonal is its mirror.
//           `arm` is where the near arm hangs, so a raised one can take its place; `sleeve` and `skin` are what that arm is drawn in
//   PEOPLE  who sits there: a body, its clothes, hair and skin on the world palette, its size, and what it holds
//   Three drawings each way: 'idle' (watching), 'up' and 'high' (cheering: an arm in the air, then higher). A sheet is rows s, se, sw watching, then cheering.
// Repeatable: every pixel is a function of the source sheets.
// mutant-anchors: none — an import tool
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodePNG, encodePNG, createImage, blit } from './png.mjs';
import { RAMPS } from './palette.mjs';
import { isMain } from '../../tests/_is-main.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const F = 64, FOOT = 58, FACES = ['s', 'e', 'n', 'w', 'se', 'sw', 'ne', 'nw'];
const INK = '#0b0a0c', DARK = new Set([INK, '#17141a', '#231d1f']);
const COLORS = Object.values(RAMPS).flat();
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

/* a body drawn before the palette was locked is snapped to it */
const near = new Map(COLORS.map((c) => [c, c]));
function snap(h) {
  if (!near.has(h)) {
    const [r, g, b] = rgb(h), far = (c) => { const [R, G, B] = rgb(c); return 2 * (r - R) ** 2 + 4 * (g - G) ** 2 + 3 * (b - B) ** 2; };
    near.set(h, COLORS.reduce((a, c) => (far(c) < far(a) ? c : a)));
  }
  return near.get(h);
}

/* ── frames: f[y][x] is a colour or null ── */
const blank = () => Array.from({ length: F }, () => Array(F).fill(null));
const flip = (f) => f.map((r) => r.slice().reverse());
const sheets = new Map();
function still(from, face) {
  if (!sheets.has(from)) sheets.set(from, decodePNG(readFileSync(join(ROOT, 'art/world', from + '.png'))));
  const im = sheets.get(from), row = FACES.indexOf(face), f = blank();
  for (let y = 0; y < F; y++) for (let x = 0; x < F; x++) {
    const i = ((row * F + y) * im.width + x) * 4;
    if (im.data[i + 3]) f[y][x] = snap('#' + [0, 1, 2].map((k) => im.data[i + k].toString(16).padStart(2, '0')).join(''));
  }
  return f;
}
const cut = (f, boxes) => { for (const [x0, x1, y0, y1] of boxes || []) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) f[y][x] = null; };
/** One half over the other, from row `y0` down: `keep` 'l' or 'r', `axis` a column or the line between two. */
function mirror(f, keep, axis, y0) {
  for (let y = y0; y < F; y++) for (let x = 0; x < F; x++) {
    if (keep === 'l' ? x <= axis : x >= axis) continue;
    const m = 2 * axis - x;
    f[y][x] = m >= 0 && m < F ? f[y][m] : null;
  }
}
/** Bits left hanging by a cut go, and every edge gets its line back. */
function tidy(f) {
  const seen = blank();
  for (let y = 0; y < F; y++) for (let x = 0; x < F; x++) {
    if (!f[y][x] || seen[y][x]) continue;
    const part = [[x, y]]; seen[y][x] = 1;
    for (let i = 0; i < part.length; i++) for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) {
      const X = part[i][0] + k, Y = part[i][1] + j;
      if (f[Y] && f[Y][X] && !seen[Y][X]) { seen[Y][X] = 1; part.push([X, Y]); }
    }
    if (part.length < 24) for (const [X, Y] of part) f[Y][X] = null;
  }
  const line = [];
  for (let y = 1; y < F - 1; y++) for (let x = 1; x < F - 1; x++) if (!f[y][x] && [[0, 1], [0, -1], [1, 0], [-1, 0]].some(([i, j]) => { const c = f[y + j][x + i]; return c && !DARK.has(c); })) line.push([x, y]);
  for (const [x, y] of line) f[y][x] = INK;
}
/** Shorter and narrower by whole rows and columns, never scaled: rows count down from the crown, columns out from `cx`. */
function shrink(f, { rows = [], cols = [] }, cx) {
  const top = f.findIndex((r) => r.some(Boolean)), gone = new Set(rows.map((r) => r + top)), out = f.filter((_, y) => !gone.has(y));
  while (out.length < F) out.unshift(Array(F).fill(null));
  return out.map((r) => {
    const l = r.slice(0, cx).filter((_, x) => !cols.includes(x - cx)), k = r.slice(cx).filter((_, x) => !cols.includes(x));
    while (l.length < cx) l.unshift(null);
    while (k.length < F - cx) k.push(null);
    return l.concat(k);
  });
}

/* ── an arm in the air: its rows from the shoulder up, how far out each starts, cloth then skin then the fist ── */
const REACH = [[0, 'ccd'], [1, 'ccd'], [1, 'ccd'], [2, 'ccd'], [2, 'cdd'], [2, 'ss'], [2, 'ss'], [2, 'ss'], [2, 'dt'], [1, 'fff'], [1, 'fft'], [2, 'ff']];
const MUG = ['.fff.', 'fffff', 'lccdk', 'lccdkk', 'lccd.k', 'lccdkk'];
const PENNANT = ['aab.....', 'aaaabb..', 'aaaaaabb', 'aaaabb..', 'aab.....'];
const TIN = { f: '#e6dcbc', l: '#cfa25c', c: '#a8743a', d: '#7a4f26', k: INK };
/** `side` 1 raises the arm on the right of the drawing, -1 on the left. What it holds is written '@colour', so no change of clothes repaints it. */
function raise(f, [sx, sy], side, { sleeve, skin }, holds, up, cloth) {
  const put = (x, y, c) => { if (f[y] && x > 0 && x < F - 1) f[y][x] = c; };
  const rows = up ? REACH : REACH.filter((_, i) => i !== 3 && i !== 6), tone = { c: sleeve[0], d: sleeve[1], s: skin[0], f: skin[0], t: skin[1] };
  /* the arm's own line first, so it reads over whatever is behind it */
  rows.forEach(([d, l], i) => { if (i) { put(sx + side * (d - 1), sy - i, INK); put(sx + side * (d + l.length), sy - i, INK); } });
  rows.forEach(([d, l], i) => [...l].forEach((k, w) => put(sx + side * (d + w), sy - i, tone[k])));
  const hx = sx + side, hy = sy - rows.length + 1;
  if (holds === 'mug') MUG.forEach((l, j) => [...l].forEach((k, i) => { if (k !== '.') put(hx + side * (i - 1), hy - 5 + j, '@' + TIN[k]); }));
  if (holds === 'pennant') {
    for (let y = hy - 12; y < hy + 6; y++) put(hx + side, y, y >= hy && y < hy + 3 ? skin[1] : '@#8a6440');
    PENNANT.forEach((l, j) => [...l].forEach((k, i) => { if (k !== '.') put(hx + side * (i + 2), hy - 12 + j, '@' + cloth[k === 'a' ? 0 : 1]); }));
  }
}

/* the long-haired body seen from the front, whose tray hid her: her rows from the neck to the waist, arms at her sides */
const FRONT = ['....kbmmSSSSmmbk....', '...kBBmmBSSBmmBBk...', '..kBBBmnBBBBnmBBBk..', '..kBBgmnBBBBnmgBBk..', '..kBBkmBBBBBBmkBBk..', '..kBbkBBBBBBBBkbBk..', '..kBbkbBBBBBBbkbBk..', '..kBbkgBBBBBBgkbBk..', '..kSskgBBBBBBgksSk..', '..kSskaAAAAAAaksSk..', '..kSsk........ksSk..', '..kSSk........kSSk..', '...kk..........kk...'];
const FRONT_INKS = { k: INK, S: '#dcae86', s: '#b5835f', B: '#e6dcbc', b: '#c9bfa0', g: '#8a867d', m: '#6e4c30', n: '#553a26', A: '#4f4e52', a: '#3a3a3e' };

/* ── the bodies ── */
const SKIN = ['#dcae86', '#b5835f'];
export const BODIES = Object.freeze({
  crier:   { from: 'common/npc_crier', s: { keep: 'r', axis: 30, y0: 34, sh: [37, 37] }, d: { face: 'sw', cut: [[0, 23, 40, 63]], sh: [37, 37] }, sleeve: ['#6e4c30', '#553a26'], skin: SKIN },
  smith:   { from: 'common/npc_smith', s: { keep: 'r', axis: 31.5, y0: 0, sh: [38, 34], arm: [38, 63, 36, 48] }, d: { face: 'sw', cut: [[0, 25, 46, 63]], sh: [38, 34], arm: [38, 63, 37, 48] }, sleeve: ['#c23a2a', '#8e1f1f'], skin: SKIN },
  mason:   { from: 'heroes/outfit_brute', s: { keep: 'l', axis: 32, y0: 0, sh: [38, 31], arm: [38, 63, 33, 46] }, d: { face: 'se', cut: [[39, 63, 45, 63]], sh: [26, 31], arm: [0, 28, 34, 46] }, sleeve: ['#e6dcbc', '#c9bfa0'], skin: SKIN },
  drover:  { from: 'oxroadfolk/drover', s: { keep: 'l', axis: 33.5, y0: 24, cut: [[44, 63, 0, 23]], sh: [43, 33] }, d: { face: 'se', cut: [[45, 63, 0, 63], [42, 63, 0, 33], [42, 63, 39, 63]], sh: [25, 33] }, sleeve: ['#8a6440', '#6e4c30'], skin: SKIN },
  youth:   { from: 'farheroes/outfit_ranger', s: { keep: 'l', axis: 32, y0: 35, cut: [[0, 27, 28, 34]], sh: [37, 38], arm: [38, 63, 40, 50] }, d: { face: 'sw', cut: [[41, 63, 36, 63], [39, 63, 46, 63], [0, 27, 29, 34]], sh: [37, 38], arm: [38, 63, 40, 50] }, sleeve: ['#e6dcbc', '#c9bfa0'], skin: SKIN },
  porter:  { from: 'townsfolk/folk_dock_porter', s: { keep: 'r', axis: 34, y0: 0, sh: [40, 35], arm: [40, 63, 37, 50] }, d: { face: 'sw', cut: [[37, 63, 0, 33], [0, 63, 0, 24], [36, 63, 0, 29]], sh: [38, 35], arm: [37, 63, 37, 50] }, sleeve: SKIN, skin: SKIN },
  goodwife: { from: 'townsfolk/folk_fishmonger', s: { keep: 'l', axis: 30, y0: 0, sh: [36, 34], arm: [37, 63, 36, 47] }, d: { face: 'se', cut: [[38, 63, 35, 63]], sh: [24, 34], arm: [0, 26, 36, 46] }, sleeve: ['#6b7a38', '#4a5a2a'], skin: SKIN },
  maid:    { from: 'townsfolk/folk_market_woman', s: { keep: 'l', axis: 31.5, y0: 0, sh: [37, 35], arm: [38, 63, 37, 45] }, d: { face: 'se', cut: [[38, 63, 37, 45]], sh: [26, 35], arm: [0, 27, 37, 45] }, sleeve: ['#c23a2a', '#8e1f1f'], skin: SKIN },
  sailor:  { from: 'wardrobe/outfit_bargeman_oilskins', s: { keep: 'l', axis: 31, y0: 0, cut: [[0, 25, 45, 63]], sh: [36, 35], arm: [37, 63, 38, 47] }, d: { face: 'sw', cut: [[0, 25, 44, 63]], sh: [37, 35], arm: [38, 63, 38, 47] }, sleeve: ['#cfa25c', '#a8743a'], skin: SKIN },
  miner:   { from: 'wardrobe/outfit_copper_delver', s: { keep: 'r', axis: 33, y0: 0, sh: [39, 38], arm: [40, 63, 40, 50] }, d: { face: 'sw', cut: [[0, 26, 0, 63]], sh: [37, 38], arm: [38, 63, 40, 48] }, sleeve: ['#6e727a', '#4a4d54'], skin: SKIN },
  farmer:  { from: 'wardrobe/outfit_harvest_reeve', s: { keep: 'l', axis: 31, y0: 0, cut: [[0, 25, 45, 63]], sh: [36, 37], arm: [37, 63, 39, 47] }, d: { face: 'sw', cut: [[0, 25, 43, 63]], dab: [34, 40, 44, 52, { '#969aa1': '#6e4c30', '#6e727a': '#6e4c30', '#6a6865': '#553a26', '#8a867d': '#6e4c30', '#aaa49a': '#6e4c30', '#c4ccd2': '#6e4c30' }], sh: [37, 37], arm: [38, 63, 40, 46] }, sleeve: ['#8a6440', '#6e4c30'], skin: SKIN },
  quarrier: { from: 'wardrobe2/outfit_bellstone_quarryman', s: { keep: 'r', axis: 32, y0: 0, sh: [37, 35], arm: [38, 63, 37, 48] }, d: { face: 'sw', cut: [[0, 26, 44, 63]], sh: [36, 35], arm: [36, 63, 37, 47] }, sleeve: ['#aaa49a', '#8a867d'], skin: SKIN },
  feller:  { from: 'wardrobe2/outfit_pine_feller', s: { keep: 'r', axis: 29, y0: 0, cut: [[33, 63, 0, 31]], sh: [34, 35], arm: [35, 63, 37, 48] }, d: { face: 'sw', cut: [[34, 63, 0, 31], [0, 21, 0, 63]], sh: [34, 35], arm: [34, 63, 38, 46] }, sleeve: ['#e6dcbc', '#c9bfa0'], skin: SKIN },
  boiler:  { from: 'wardrobe2/outfit_salt_boiler_garb', s: { keep: 'l', axis: 28, y0: 0, sh: [33, 35], arm: [34, 63, 37, 48] }, d: { face: 'se', cut: [[36, 63, 0, 28], [37, 63, 0, 34], [37, 63, 41, 63], [41, 63, 0, 63]], sh: [26, 35], arm: [0, 27, 37, 49] }, sleeve: ['#aaa49a', '#8a867d'], skin: SKIN },
  gentleman: { from: 'wardrobe4/outfit_slake_corsair', s: { keep: 'r', axis: 29.5, y0: 32, cut: [[0, 24, 42, 63]], sh: [35, 36], arm: [37, 63, 39, 46] }, d: { face: 'sw', cut: [[0, 25, 44, 63], [0, 22, 32, 63]], sh: [36, 36], arm: [38, 63, 39, 46] }, sleeve: ['#2b4a6a', '#1a2c44'], skin: SKIN },
  monk:    { from: 'vaultdead/keeper_dunn', s: { keep: 'r', axis: 30.5, y0: 0, sh: [37, 34] }, d: { face: 'sw', cut: [[0, 21, 0, 27]], sh: [37, 34] }, sleeve: ['#a88457', '#8a6440'], skin: SKIN },
  lady:    { from: 'townsfolk/folk_tavern_keeper', s: { keep: 'l', axis: 31, y0: 64, front: [20, 28], sh: [36, 31], arm: [36, 63, 32, 41] }, d: { face: 'se', cut: [[37, 63, 0, 37]], sh: [24, 31] }, sleeve: ['#e6dcbc', '#c9bfa0'], skin: SKIN },
  undertaker: { from: 'gallowfolk/body_taker', s: { keep: 'r', axis: 31.5, y0: 0, sh: [38, 34], arm: [39, 63, 36, 46] }, d: { face: 'se', cut: [[0, 28, 44, 63]], sh: [27, 34], arm: [0, 28, 37, 45] }, sleeve: ['#553a26', '#3d2a1d'], skin: SKIN },
});

/* ── clothes: a body's own colours, light to dark, and what they become ── */
const swap = (from, to) => Object.fromEntries(from.map((c, i) => [c, to[Math.min(i, to.length - 1)]]));
const RED = ['#c23a2a', '#8e1f1f', '#5e1a1f', '#3e1216'], LEAF = ['#73944c', '#557a3e', '#3d6234', '#2c4a2c'], PINE = ['#3d6234', '#2c4a2c', '#1f3322', '#16241a'], BLUE = ['#5c6c7a', '#2b4a6a', '#1a2c44', '#17141a'], DEEP = ['#2b4a6a', '#1a2c44', '#1a2c44', '#17141a'];
const OCHRE = ['#cfa25c', '#a8743a', '#7a4f26', '#4a2e18'], ASH = ['#aaa49a', '#8a867d', '#6a6865', '#4f4e52'], COAL = ['#6a6865', '#4f4e52', '#3a3a3e', '#231d1f'], WINE = ['#8e1f1f', '#5e1a1f', '#3e1216', '#231d1f'], LINEN = ['#e6dcbc', '#c9bfa0', '#aaa49a', '#8a867d'], BARK = ['#8a6440', '#6e4c30', '#553a26', '#3d2a1d'], SEA = ['#86b4b4', '#4f7a80', '#2e4a52', '#1a2c44'], STRAW = ['#ffd36a', '#e8c547', '#cfa25c', '#a8743a'];
const COPPER = ['#a8743a', '#7a4f26', '#553a26', '#3d2a1d'], RAVEN = ['#4a4d54', '#2c2e33', '#231d1f', '#17141a'];
const TAN = ['#b5835f', '#8a6440'], BROWN = ['#8a6440', '#6e4c30'], DARKER = ['#6e4c30', '#553a26'];
const all = (...m) => [[0, 64, Object.assign({}, ...m)]];
const on = (skin) => swap(SKIN, skin);
/* what each body wears */
const cap = ['#e6dcbc', '#c9bfa0', '#a88457'], locks = ['#8a6440', '#7a4f26', '#6e4c30', '#4a2e18'];
const maid = (hat, hair, dress, apron, skin = SKIN) => [[0, 9, Object.assign(swap(cap, hat), swap(locks, hair), on(skin))], [9, 64, Object.assign(swap(RED, dress), swap(cap, apron), on(skin))]];
const lady = (hair, blouse, dress, apron, skin = SKIN) => [[0, 13, Object.assign(swap(['#8a6440', '#6e4c30', '#553a26', '#3d2a1d'], hair), swap(LINEN, blouse), on(skin), { '#c8e6e0': skin[0], '#2f2723': INK })], [13, 64, Object.assign(swap(['#8a6440', '#6e4c30', '#553a26', '#3d2a1d'], hair), swap(LINEN, blouse), swap(['#8e1f1f', '#5e1a1f', '#3e1216'], dress), { '#4f4e52': apron[0], '#3a3a3e': apron[1] }, on(skin))]];
const wife = (scarf, dress, apron, skin = SKIN) => [[0, 6, swap(['#c9bfa0', '#aaa49a', '#6a6865', '#3a3a3e'], scarf)], [6, 33, Object.assign(swap(['#6b7a38', '#4a5a2a'], dress), swap(['#8a6440', '#6e4c30', '#553a26', '#3d2a1d'], apron), on(skin))]];
const cutter = (tunic, skin = SKIN) => all(swap(['#8e1f1f', '#5e1a1f', '#3e1216'], tunic), on(skin));

/* ── the people ── */
const P = (body, map, o = {}) => Object.freeze(Object.assign({ body, map: map || all({}), holds: null }, o));
const CHILD = { rows: [13, 15, 18, 20, 22, 24, 26, 28, 30], cols: [5, -6] }, LAD = { rows: [12, 14, 16, 18, 22, 25, 27, 29], cols: [] }, BENT = { rows: [16, 19, 23, 27] };
export const PEOPLE = Object.freeze({
  /* the women at the rail, young and old */
  crowd_blue_dress: P('maid', maid(LINEN, locks, BLUE, LINEN)),
  crowd_ochre_dress: P('maid', maid(RAVEN, RAVEN, OCHRE, OCHRE.slice(1), BROWN)),
  crowd_granny: P('maid', maid(ASH, ASH.slice(1), COAL, ['#5c6c7a', '#3a4652', '#2c2e33']), { size: BENT }),
  crowd_goodwife: P('goodwife', wife(RED, ['#5e1a1f', '#3e1216'], LINEN)),
  crowd_brewster: P('goodwife', wife(LINEN, ['#2b4a6a', '#1a2c44'], ['#a88457', '#a88457', '#8a6440', '#6e4c30'], TAN), { holds: 'mug' }),
  crowd_blonde: P('lady', lady(STRAW.slice(1), LEAF, PINE, PINE.slice(1))),
  crowd_raven: P('lady', lady(RAVEN, WINE, OCHRE.slice(1), OCHRE.slice(2), DARKER)),
  crowd_redhead: P('lady', lady(['#cfa25c', '#a8743a', '#8e1f1f', '#5e1a1f'], LINEN, DEEP, ['#1a2c44', '#17141a']), { holds: 'mug' }),
  /* children, on their toes to see */
  crowd_girl: P('maid', maid(STRAW.slice(1), STRAW.slice(2), LEAF, LEAF), { size: CHILD }),
  crowd_girl_red: P('maid', maid(COPPER.slice(1), COPPER.slice(1), RED, RED, TAN), { size: CHILD }),
  crowd_boy: P('feller', [[0, 8, swap(['#8a6440', '#7a4f26', '#553a26', '#4a2e18', '#3d2a1d'], ['#a8743a', '#a8743a', '#7a4f26', '#7a4f26', '#4a2e18'])], [8, 64, swap(['#8a6440', '#6e4c30', '#553a26', '#3d2a1d'], BLUE)]], { size: LAD, holds: 'pennant', cloth: ['#2b4a6a', '#1a2c44'] }),
  crowd_youth: P('youth', [[0, 7, swap(['#ffd36a', '#e8c547', '#cfa25c', '#c49a5c', '#a8743a'], ['#7a4f26', '#7a4f26', '#553a26', '#553a26', '#4a2e18'])], [9, 64, swap(['#c8e6e0', '#4f7a80', '#5c6c7a', '#2b4a6a', '#3a4652'], ['#e6dcbc', '#8e1f1f', '#8e1f1f', '#5e1a1f', '#5e1a1f'])]]),
  /* the two sides' loudest: a mason's crew in red, a mason's crew in blue */
  crowd_fan_red: P('quarrier', null, { holds: 'pennant', cloth: ['#c23a2a', '#8e1f1f'] }),
  crowd_fan_blue: P('quarrier', cutter(['#2b4a6a', '#1a2c44', '#17141a'], BROWN), { holds: 'pennant', cloth: ['#4f7a80', '#2b4a6a'] }),
  /* off work */
  crowd_smith: P('smith', all(swap(RED, SEA.slice(1)), on(BROWN))),
  crowd_big_smith: P('smith', all(swap(RED, PINE)), { holds: 'mug' }),
  crowd_mason: P('mason', all(swap(BARK, ['#5c6c7a', '#4a4d54', '#3a4652', '#2c2e33']))),
  crowd_porter: P('porter', all(swap(['#5c6c7a', '#2b4a6a', '#1a2c44'], ['#c23a2a', '#8e1f1f', '#5e1a1f']), swap(['#f2a03a', '#c49a5c', '#8a6440', '#a8743a', '#7a4f26'], ['#aaa49a', '#8a867d', '#6a6865', '#6a6865', '#4f4e52']), on(TAN))),
  crowd_docker: P('porter', all(swap(['#5c6c7a', '#2b4a6a', '#1a2c44'], ['#e6dcbc', '#c9bfa0', '#8a867d']), swap(['#f2a03a', '#c49a5c', '#8a6440', '#a8743a', '#7a4f26'], ['#4f7a80', '#4f7a80', '#2e4a52', '#2e4a52', '#1a2c44']), on(DARKER)), { holds: 'mug' }),
  crowd_sailor: P('sailor', all(swap(['#cfa25c', '#c49a5c', '#a8743a', '#8a6440', '#7a4f26', '#6e4c30', '#553a26'], ['#8a9aa8', '#5c6c7a', '#5c6c7a', '#3a4652', '#3a4652', '#3a4652', '#2c2e33']))),
  crowd_miner: P('miner'),
  crowd_farmer: P('farmer', [[0, 8, swap(['#c49a5c', '#a8743a'], ['#e8c547', '#cfa25c'])], [8, 28, swap(BARK, ['#6b7a38', '#4a5a2a', '#4a5a2a', '#2c4a2c'])]]),
  crowd_feller: P('feller', [[0, 8, swap(['#8a6440', '#7a4f26', '#553a26', '#4a2e18', '#3d2a1d'], ['#8e1f1f', '#8e1f1f', '#5e1a1f', '#5e1a1f', '#3e1216'])], [8, 64, swap(BARK, COAL)]]),
  crowd_boiler: P('boiler', all(swap(['#8a6440', '#7a4f26', '#6e4c30', '#553a26'], ['#e6dcbc', '#c9bfa0', '#aaa49a', '#8a867d']), swap(['#c4ccd2', '#aaa49a', '#969aa1', '#8a867d'], RED)), { holds: 'mug' }),
  crowd_hunter: P('crier', all(swap(['#73944c', '#557a3e', '#3d6234', '#2c4a2c', '#1f3322'], ['#8a9aa8', '#5c6c7a', '#2b4a6a', '#1a2c44', '#1a2c44']), swap(BARK, COAL))),
  /* the ones with a purse, and the ones with a calling */
  crowd_gentleman: P('gentleman', [[0, 9, Object.assign(swap(RED, LINEN), swap(['#2b4a6a', '#1a2c44'], ['#5e1a1f', '#3e1216']))], [9, 64, swap(['#2b4a6a', '#1a2c44'], ['#5e1a1f', '#3e1216'])]]),
  crowd_drover: P('drover', [[0, 7, swap(['#c49a5c', '#a88457', '#a8743a', '#8a6440', '#6e4c30'], ['#8a867d', '#6a6865', '#4f4e52', '#4f4e52', '#3a3a3e'])], [7, 34, swap(['#c49a5c', '#a88457', '#a8743a', '#8a6440', '#6e4c30', '#553a26'], ['#73944c', '#557a3e', '#3d6234', '#3d6234', '#2c4a2c', '#1f3322'])]]),
  crowd_monk: P('monk', all(swap(['#c49a5c', '#a88457', '#8a6440', '#6e4c30', '#553a26', '#aaa49a'], ['#c9bfa0', '#aaa49a', '#8a867d', '#6a6865', '#4f4e52', '#c9bfa0']))),
  crowd_undertaker: P('undertaker'),
  /* and the row behind them, so a full stand never shows one person twice */
  crowd_plum_dress: P('maid', maid(COPPER, COPPER.slice(1), WINE, ASH, TAN), { holds: 'mug' }),
  crowd_old_aunt: P('maid', maid(LINEN, ASH, SEA.slice(1), LINEN.slice(1)), { size: BENT }),
  crowd_grey_lady: P('lady', lady(ASH, COAL, COAL.slice(1), COAL.slice(2))),
  crowd_brunette: P('lady', lady(BARK, STRAW.slice(2), RED.slice(1), LINEN.slice(1), TAN)),
  crowd_cook: P('goodwife', wife(STRAW.slice(1), ['#a8743a', '#7a4f26'], LINEN, BROWN)),
  crowd_boy_red: P('feller', [[0, 8, swap(['#8a6440', '#7a4f26', '#553a26', '#4a2e18', '#3d2a1d'], RAVEN)], [8, 64, Object.assign(swap(BARK, WINE), on(BROWN))]], { size: LAD, holds: 'pennant', cloth: ['#c23a2a', '#8e1f1f'] }),
  crowd_apprentice: P('youth', [[0, 7, swap(['#ffd36a', '#e8c547', '#cfa25c', '#c49a5c', '#a8743a'], ['#8e1f1f', '#8e1f1f', '#5e1a1f', '#5e1a1f', '#3e1216'])], [9, 64, swap(['#c8e6e0', '#c4ccd2', '#e6dcbc', '#c9bfa0', '#4f7a80', '#5c6c7a', '#2b4a6a', '#3a4652'], ['#8a867d', '#8a867d', '#6b7a38', '#4a5a2a', '#2c4a2c', '#2c4a2c', '#1f3322', '#1f3322'])]]),
  crowd_tanner: P('smith', all(swap(RED, LINEN), swap(BARK, COAL), on(TAN))),
  crowd_carpenter: P('mason', all(swap(LINEN, OCHRE)), { holds: 'mug' }),
  crowd_whitecap: P('porter', all(swap(['#5c6c7a', '#2b4a6a', '#1a2c44'], ['#3d6234', '#2c4a2c', '#1f3322']), swap(['#f2a03a', '#c49a5c', '#8a6440', '#a8743a', '#7a4f26'], ['#e6dcbc', '#e6dcbc', '#c9bfa0', '#c9bfa0', '#aaa49a']))),
  crowd_oilskin: P('sailor', null, { holds: 'mug' }),
  crowd_pitman: P('miner', all(swap(['#6e727a', '#5c6c7a', '#4a4d54', '#3a3a3e'], ['#8e1f1f', '#8e1f1f', '#5e1a1f', '#3e1216']), swap(['#c9bfa0', '#c49a5c', '#a88457', '#b5835f'], ASH)), { holds: 'mug' }),
  crowd_ploughman: P('farmer', [[8, 28, swap(BARK, ['#5c6c7a', '#3a4652', '#3a4652', '#2c2e33'])], [8, 28, on(BROWN)]]),
  crowd_woodcutter: P('feller', [[8, 28, swap(BARK, PINE)], [6, 30, on(TAN)]]),
  crowd_salter: P('boiler', all(swap(['#8a6440', '#7a4f26', '#6e4c30', '#553a26'], ['#4f7a80', '#4f7a80', '#2e4a52', '#1a2c44']), on(BROWN))),
  crowd_merchant: P('gentleman', [[0, 9, Object.assign(swap(RED, STRAW), swap(['#2b4a6a', '#1a2c44'], ['#2c4a2c', '#1f3322']))], [9, 64, Object.assign(swap(['#2b4a6a', '#1a2c44'], ['#2c4a2c', '#1f3322']), on(DARKER))]]),
  crowd_drover_grey: P('drover', [[7, 34, swap(['#c49a5c', '#a88457', '#a8743a', '#8a6440', '#6e4c30', '#553a26'], ['#8a9aa8', '#5c6c7a', '#5c6c7a', '#3a4652', '#3a4652', '#2c2e33'])]]),
  crowd_brother: P('monk', null, { holds: 'mug' }),
});

/** One person, one facing ('s' or 'd', the diagonal as drawn), one drawing: 'idle', 'up' or 'high'. */
export function draw(p, view, pose) {
  const b = BODIES[p.body], v = b[view], f = still(b.from, view === 's' ? 's' : v.face), side = view === 'd' && v.face === 'se' ? -1 : 1;
  cut(f, v.cut);
  if (view === 's') mirror(f, v.keep, v.axis, v.y0);
  if (v.front) { const [x0, y0] = v.front; cut(f, [[0, 63, y0, y0 + 9]]); FRONT.forEach((l, j) => [...l].forEach((k, i) => { if (k !== '.') f[y0 + j][x0 + i] = FRONT_INKS[k]; })); }
  if (v.dab) { const [x0, x1, y0, y1, to] = v.dab; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) f[y][x] = to[f[y][x]] || f[y][x]; }
  const both = view === 's' && pose !== 'idle' && !p.holds;
  if (pose !== 'idle' || p.holds) {
    if (v.arm) cut(f, [v.arm]);
    raise(f, v.sh, side, b, p.holds, pose === 'high', p.cloth);
    if (both) { const g = flip(f), s = Math.round(2 * (31.5 - v.axis)); /* the other arm: the same drawing turned over */
      if (v.arm) cut(g, [[v.arm[0] + s, 63, v.arm[2], v.arm[3]]]);
      raise(g, [v.sh[0] + s, v.sh[1]], 1, b, null, pose === 'high');
      g.forEach((r, y) => { f[y] = r.slice().reverse(); }); }
  }
  tidy(f);
  const top = still(b.from, view === 's' ? 's' : v.face).findIndex((r) => r.some(Boolean));
  for (const [y0, y1, to] of p.map) for (let y = top + y0; y < Math.min(F, top + y1); y++) for (let x = 0; x < F; x++) if (to[f[y][x]]) f[y][x] = to[f[y][x]];
  for (const r of f) for (let x = 0; x < F; x++) if (r[x] && r[x][0] === '@') r[x] = r[x].slice(1);
  return p.size ? shrink(f, p.size, Math.round(view === 's' ? v.axis : 32)) : f;
}

/** One person of PEOPLE as they stand facing 's', 'se' or 'sw': { width, height, data } on the town's 64 px frame, feet at 32,58. */
export function stand(id, face, pose = 'idle') {
  const p = PEOPLE[id], f = draw(p, face === 's' ? 's' : 'd', pose), im = createImage(F, F);
  (face === 's' || face === BODIES[p.body].d.face ? f : flip(f)).forEach((r, y) => r.forEach((c, x) => { if (c) { const i = (y * F + x) * 4; rgb(c).forEach((v, k) => { im.data[i + k] = v; }); im.data[i + 3] = 255; } }));
  return im;
}

/** A person's sheet: rows s, se, sw watching, then the same cheering. */
export function sheet(id) {
  const im = createImage(2 * F, 6 * F);
  ['s', 'se', 'sw'].forEach((face, r) => { blit(im, stand(id, face), 0, 0, F, F, 0, r * F); blit(im, stand(id, face, 'up'), 0, 0, F, F, 0, (r + 3) * F); blit(im, stand(id, face, 'high'), 0, 0, F, F, F, (r + 3) * F); });
  return im;
}

if (isMain(import.meta.url)) {
  const out = process.argv[2];
  if (!out) { console.log('say where: node tools/world-art/arena-crowd-2026-12-26.mjs <folder>'); process.exit(2); }
  mkdirSync(out, { recursive: true });
  for (const id of Object.keys(PEOPLE)) writeFileSync(join(out, id + '.png'), encodePNG(sheet(id)));
  console.log('drew ' + Object.keys(PEOPLE).length + ' people into ' + out);
}
