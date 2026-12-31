#!/usr/bin/env node
// tools/world-art/import-knight-2026-12-31.mjs — THE STARTING KNIGHT, DRAWN AGAIN (a sample for the owner's yes, 2026-12-31; free, no generation).
//
//   node tools/world-art/import-knight-2026-12-31.mjs            lay the picked frames into art/world-src/gen-2026-12-31-knight/laid/outfit_knight.{png,json}: the sample, in no set
//   node tools/world-art/import-knight-2026-12-31.mjs --game     the same two files into art/world/heroes, over today's knight (after his yes); then build.mjs --set heroes
//
// Sources, all in art/world-src/gen-2026-12-31-knight: knight.png is the standing picture (still.py), moves/knight/rot its eight sides (52 px; two swords by
// hand, swords.py), moves/knight/<clip>/<facing>/<n>.png the drawn movements on an 84 px canvas, 0 the standing picture. PICKS names a clip's frames in play
// order, read by eye off the contact sheets. idle and hit are laid from the standing picture: the breath takes one row out at the waist, the flinch leans the
// body back over planted feet (import-christmas-heroes.mjs). Every px is the palette's (hr-world-56-v2), nothing is scaled. Exit 0 · 2 harness error.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './build.mjs';
import { decodePNG, encodePNG, createImage } from './png.mjs';
import { holdLegs } from './idle-legs.mjs';
import { isMain } from '../../tests/_is-main.mjs';

const SRC = 'art/world-src/gen-2026-12-31-knight', F = 64, GROUND = 57, MID = 32, HELM = 9;
const NAME = { s: 'south', e: 'east', n: 'north', w: 'west', se: 'south-east', sw: 'south-west', ne: 'north-east', nw: 'north-west' };
const FACINGS = Object.keys(NAME), CARD = ['s', 'e', 'n', 'w'];
const TIMING = { idle: [5, true], walk: [10, true], hit: [12, false], attack: [10, false, 3], death: [10, false], guard: [10, false], corpse: [0, false] };
/* the order most facings play; an attack's damage shows on place 3, so the blade's landing stands there */
const LAY = { walk: [1, 2, 4, 5, 7, 8] };
export const PICKS = {
  attack: { s: [0, 3, 4, 1, 7, 8], se: [1, 3, 4, 5, 7, 8], e: [1, 2, 2, 5, 6, 7], ne: [0, 2, 5, 1, 7, 8], n: [1, 2, 5, 2, 2, 8], nw: [1, 2, 2, 5, 7, 8], w: [0, 4, 5, 1, 7, 8], sw: [0, 3, 4, 1, 7, 8] },
  /* south, north and west never lie down in their own (a slump, a sword left standing): they end on the east's fall */
  death: { s: [1, 2, 3, 4, '@e/death/6', '@e/death/8'], e: [1, 2, 3, 4, 6, 8], n: [1, 2, 3, 4, '~e/death/6', '~e/death/8'], w: [1, 2, '~e/death/3', '~e/death/4', '~e/death/6', '~e/death/8'] },
  /* the pose a knight holds between blows (src/data/hunt-motion.js STANCE): the east's shield came back as a white shape, so it is the crouch its fall starts with */
  guard: { s: [2, 5, 5, 2], e: ['still', 'death/2', 'death/2', 'still'], n: [6, 1, 1, 6], w: [2, 3, 3, 2] },
};

const PAL = [...new Set(readFileSync(join(ROOT, 'art/world/palette.json'), 'utf8').match(/#[0-9a-f]{6}/gi))].map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
const near = new Map();
const snap = (r, g, b) => {
  const k = (r << 16) | (g << 8) | b;
  if (!near.has(k)) near.set(k, PAL.reduce((a, p) => { const d = (q) => 2 * (q[0] - r) ** 2 + 4 * (q[1] - g) ** 2 + 3 * (q[2] - b) ** 2; return d(p) < d(a) ? p : a; }));
  return near.get(k);
};
const on = (im, x, y) => x >= 0 && y >= 0 && x < im.width && y < im.height && im.data[(y * im.width + x) * 4 + 3] > 127;
/** A drawn picture on the palette, its loose specks gone. */
function clean(im, speck = 10) {
  const { width: w, height: h, data: D } = im, seen = new Uint8Array(w * h);
  for (let k = 0; k < D.length; k += 4) { if (D[k + 3] < 128) D.fill(0, k, k + 4); else { D.set(snap(D[k], D[k + 1], D[k + 2]), k); D[k + 3] = 255; } }
  for (let i = 0; i < w * h; i++) {
    if (seen[i] || !D[i * 4 + 3]) continue;
    const c = [i]; seen[i] = 1;
    for (let k = 0; k < c.length; k++) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const x = (c[k] % w) + a, y = ((c[k] / w) | 0) + b, j = y * w + x; if (on(im, x, y) && !seen[j]) { seen[j] = 1; c.push(j); } }
    if (c.length < speck) for (const j of c) D.fill(0, j * 4, j * 4 + 4);
  }
  return im;
}
/* what the drawing got wrong in a frame, put right by hand on the 84 px canvas: '<clip>/<facing>/<n>' or '<clip>/<facing>' for all of them */
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const at = (im, x, y) => '#' + [0, 1, 2].map((k) => im.data[(y * im.width + x) * 4 + k].toString(16).padStart(2, '0')).join('');
const put = (im, x, y, h) => im.data.set(h ? [...hex(h), 255] : [0, 0, 0, 0], (y * im.width + x) * 4);
const each = (im, fn) => { for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) if (on(im, x, y)) fn(x, y, at(im, x, y)); };
const RED = ['#c23a2a', '#8e1f1f', '#5e1a1f', '#3e1216'], BLUE = ['#1a2c44', '#2b4a6a', '#3a4652', '#4fa8e8'], WOOD = { '#f2a03a': '#8a6440', '#c49a5c': '#8a6440', '#a8743a': '#6e4c30', '#cfa25c': '#8a6440', '#a88457': '#6e4c30', '#e8c547': '#8a6440', '#ffd36a': '#8a6440' };
const FIX = {
  /* the cut to the south has two blades: the low one stays, in steel */
  'attack/s/1': (im) => each(im, (x, y, h) => { if (x <= 26 && y <= 48) put(im, x, y, null); else if (x < 29 && y > 48 && ['#c8e6e0', '#e6dcbc'].includes(h)) put(im, x, y, '#c4ccd2'); }),
  /* the shield's back is plain wood */
  'attack/n': (im) => each(im, (x, y, h) => { if (x < 38 && y > 34) { if (RED.includes(h) || h === '#e6dcbc' || h === '#c4ccd2' && x < 32) put(im, x, y, '#6e4c30'); else if (WOOD[h]) put(im, x, y, WOOD[h]); } }),
  /* the flame on the shield is gold, and so is its rim, which came back white */
  'death/e': (im) => { const src = { ...im, data: Uint8Array.from(im.data) }; each(src, (x, y, h) => { if (['#c8e6e0', '#a8e4ff', '#4f7a80'].includes(h) && y > 42 && [-1, 0, 1].some((b) => [-1, 0, 1].some((a) => on(src, x + a, y + b) && BLUE.slice(0, 2).includes(at(src, x + a, y + b))))) put(im, x, y, '#e8c547'); if (RED.includes(h) && [-2, -1, 0, 1, 2].some((b) => [-2, -1, 0, 1, 2].some((a) => on(src, x + a, y + b) && BLUE.includes(at(src, x + a, y + b)))) && y > 42) put(im, x, y, '#e8c547'); }); },
  /* a belt is brown on every other side */
  'guard/w': (im) => each(im, (x, y, h) => { if (RED.includes(h) && y > 46) put(im, x, y, '#553a26'); }),
  /* the blade came back a stump: the east's, at the same height of its swing */
  'attack/ne/1': (im) => { const e = clean(decodePNG(readFileSync(file('moves/knight/attack/east/1.png')))); for (let y = 47; y < 57; y++) for (let x = 51; x < 67; x++) if (on(e, x, y)) put(im, x + 8, y + 3, at(e, x, y)); },
};
const foot = (im) => { for (let y = im.height - 1; y >= 0; y--) for (let x = 0; x < im.width; x++) if (on(im, x, y)) return y; return im.height - 1; };
/** `im` on the hero's frame, its px (x, y) at `at`; what falls outside is counted. */
let cut = 0;
const place = (im, at) => {
  const o = createImage(F, F);
  for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) {
    const p = on(im, x, y) && at(x, y);
    if (!p) continue;
    if (p[0] < 0 || p[1] < 0 || p[0] >= F || p[1] >= F) { cut++; continue; }
    o.data.set(im.data.subarray((y * im.width + x) * 4, (y * im.width + x) * 4 + 4), (p[1] * F + p[0]) * 4);
  }
  return o;
};
const breath = (im) => { const w = GROUND - 17; return place(im, (x, y) => (y === w ? null : [x, y < w ? y + 1 : y])); };
const AWAY = { s: 1, se: -1, e: -1, ne: -1, n: 1, nw: 1, w: 1, sw: 1 };
const lean = (im, f, k) => { const b = GROUND - 6, dx = (y) => (y >= b ? 0 : Math.min(k, Math.ceil(((b - y) * k) / 30))); return place(k > 1 ? breath(im) : im, (x, y) => [x + AWAY[f] * dx(y), y]); };
/** Every bright px on the body's edge has a dark one outside it: the one outline all heroes have. */
function ringed(im) {
  const o = createImage(F, F), dark = (x, y) => { const k = (y * F + x) * 4, D = im.data; return D[k] + D[k + 1] + D[k + 2] < 150; };
  o.data.set(im.data);
  for (let y = 0; y < F; y++) for (let x = 0; x < F; x++) if (!on(im, x, y) && [[0, 1], [1, 0], [0, -1], [-1, 0]].some(([a, b]) => on(im, x + a, y + b) && !dark(x + a, y + b))) o.data.set([0x0b, 0x0a, 0x0c, 255], (y * F + x) * 4);
  return o;
}

const file = (...p) => join(ROOT, SRC, ...p), memo = new Map();
/** The standing picture of a facing, and how a drawn frame of it moves onto the hero's frame: one whole-px step for every frame of the facing. */
function still(f) {
  if (!memo.has(f)) {
    const im = clean(decodePNG(readFileSync(file('moves/knight/rot', NAME[f] + '.png')))), dy = GROUND - footRow(im), dx = MID - (im.width >> 1);
    memo.set(f, { im: place(im, (x, y) => [x + dx, y + dy]), dx: dx - 16, dy: dy - 24 });   // moves.mjs `roomy`: the 52 px picture sits at (16, 24) of the 84 px canvas
  }
  return memo.get(f);
}
/* a sword's tip under the boots is not the foot: the lowest row with five px or more in it is */
function footRow(im) { for (let y = foot(im); y > 0; y--) { let n = 0; for (let x = 0; x < im.width; x++) n += on(im, x, y) ? 1 : 0; if (n >= 6) return y; } return foot(im); }
/** One laid frame: 'still' · 'breath' · 'lean2' · 3 (this clip's own) · 'death/2' another clip's · '@e/death/6' another facing's · '~e/death/6' the same, flipped. */
function frame(f, clip, ref) {
  const s = still(f), r = String(ref);
  if (r === 'still') return s.im;
  if (r === 'breath') return breath(s.im);
  if (/^lean/.test(r)) return lean(s.im, f, +r.slice(4));
  if (r[0] === '~' || r[0] === '@') { const [g, c, n] = r.slice(1).split('/'), im = frame(g, c, +n); return r[0] === '@' ? im : place(im, (x, y) => [F - 1 - x, y]); }
  const [c, n] = r.includes('/') ? r.split('/') : [clip, r];
  if (+n === 0) return s.im;
  const im = clean(decodePNG(readFileSync(file('moves/knight', c, NAME[f], n + '.png'))));
  for (const k of [`${c}/${f}`, `${c}/${f}/${n}`]) if (FIX[k]) FIX[k](im);
  /* a blade held higher than the hero's frame gives up whole rows of steel, spread over its length, so its tip still shows */
  let top = 0; while (top < im.height && !Array.from({ length: im.width }, (_, x) => on(im, x, top)).some(Boolean)) top++;
  const over = Math.max(0, 1 - (top + s.dy)), helm = HELM - s.dy, out = Array.from({ length: over }, (_, i) => top + 3 + Math.round(((helm - top - 5) * (i + 0.5)) / over));
  return place(im, (x, y) => (out.includes(y) ? null : [x + s.dx, y + s.dy + out.filter((o) => o > y).length]));
}

/* THE HEIGHT EVERY HERO HAS. He came back 50 px tall and no other hero's body passes 44, so whole rows come out where there is nothing to miss: the
   shins, the belly, the chest plate, the crown of the helm, counted from the boots. A body already down on a knee gives up fewer, one lying down none. */
const SPARE = [53, 49, 46, 30, 24, 14];
function shorter(im) {
  let top = 0; while (top < F && !Array.from({ length: F }, (_, x) => x > MID - 9 && x < MID + 9 && on(im, x, top)).some(Boolean)) top++;
  const rows = SPARE.slice(0, Math.max(0, Math.round((GROUND - top - 14) / 5.5)));
  return place(im, (x, y) => (rows.includes(y) ? null : [x, y + rows.filter((r) => r > y).length]));
}

/** The lowest pixel on the row every hero stands on. A blade that dips lower in a cut loses its tip; a body is moved. */
function level(im) {
  const GO = GROUND + 1, count = (y) => { let n = 0; for (let x = 0; x < F; x++) n += on(im, x, y) ? 1 : 0; return n; };
  let low = F - 1; while (low > 0 && !count(low)) low--;
  if (low === GO + 2 && count(GO) > 6) { for (let y = GO + 1; y < F; y++) for (let x = 0; x < F; x++) put(im, x, y, null); return im; }
  return low === GO ? im : place(im, (x, y) => [x, y + GO - low]);
}

export function laysOf() {
  const out = { idle: {}, walk: {}, hit: {}, attack: {}, death: {}, guard: {}, corpse: {} }, own = (c, f) => (PICKS[c] || {})[f] || LAY[c];
  for (const f of FACINGS) Object.assign(out, { idle: { ...out.idle, [f]: ['still', 'breath', 'breath', 'still'] }, hit: { ...out.hit, [f]: ['still', 'lean2', 'lean3', 'lean2', 'lean1'] }, walk: { ...out.walk, [f]: own('walk', f) }, attack: { ...out.attack, [f]: own('attack', f) } });
  for (const f of CARD) { out.death[f] = own('death', f); out.guard[f] = own('guard', f); out.corpse[f] = [out.death[f].at(-1)]; }
  return out;
}

export function laySheet() {
  const rows = [], anims = [], picked = {};
  for (const [name, dirs] of Object.entries(laysOf())) {
    const fs = FACINGS.filter((f) => dirs[f]), t = TIMING[name], from = name === 'corpse' ? 'death' : name;
    anims.push({ name, fps: t[0], loop: t[1], ...(t[2] === undefined ? {} : { hit: t[2] }), dirs: Object.fromEntries(fs.map((f) => [f, dirs[f].length])) });
    picked[name] = Object.fromEntries(fs.map((f) => [f, dirs[f].join(' ')]));
    for (const f of fs) rows.push(dirs[f].map((ref) => { cut = 0; const im = level(ringed(shorter(frame(f, from, ref)))); if (cut > 3) console.log(`  ${name} ${f} ${ref}: ${cut} px outside the frame`); return im; }));
  }
  const W = Math.max(...rows.map((r) => r.length)), sheet = createImage(W * F, rows.length * F);
  rows.forEach((r, j) => r.forEach((im, i) => { for (let y = 0; y < F; y++) sheet.data.set(im.data.subarray(y * F * 4, (y + 1) * F * 4), ((j * F + y) * W * F + i * F) * 4); }));
  const side = { id: 'outfit_knight', class: 'character', style: 's1', material: 'native', source: 'outfit_knight.png', anchor_px: [32, 58], footprint: [1, 1], anims,
    pixellab: { tool: 'create-image-pro-flash, create-object-pro-flash, animate-with-text-v3', source: SRC + ' (moves/knight/jobs.json has the jobs, moves.json the prompts)', picked }, notes: 'Laid by tools/world-art/import-knight-2026-12-31.mjs.' };
  holdLegs(sheet, side);
  return { sheet, side };
}

/* WHAT A PLAYER'S COLORS REACH on the new drawing (outfit-masks.mjs OUTFIT_MASKS.knight takes this row when he goes into the game): the plume and the
   cloth. The shield keeps its blue; only bright gold is its rim, for the wood of its back and the belt lie against the cloth. */
export const MASK = {
  materials: [['outline', { v: [0, 0.14] }], ['plume', { h: [335, 15], s: [0.45, 1] }], ['blue', { h: [200, 220], s: [0.22, 1], v: [0.25, 0.5] }],
    ['gold', { h: [30, 50], s: [0.5, 1], v: [0.62, 1] }], ['wood', { h: [15, 50], s: [0.4, 1] }], ['steel', { s: [0, 0.3] }]],
  bands: { head: 24, body: 12, legs: 3 },
  shield: { rim: 'gold', min: 14, grow: ['blue', 'gold'], tall: { materials: [], above: 99, minH: 99 } },
  parts: { plume: { region: 'head' }, blue: { region: 'body', min: 5, below: 18 } },
};

if (isMain(import.meta.url) && process.argv.includes('--mask')) {
  const { sheet, side } = laySheet(), { maskSheet } = await import('./outfit-masks.mjs');
  writeFileSync(file('laid/outfit_knight_mask.png'), encodePNG(maskSheet(sheet, side, MASK, 'knight')));
} else if (isMain(import.meta.url)) {
  const dir = process.argv.includes('--game') ? join(ROOT, 'art/world/heroes') : file('laid'), { sheet, side } = laySheet();
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'outfit_knight.png'), encodePNG(sheet)); writeFileSync(join(dir, 'outfit_knight.json'), JSON.stringify(side, null, 1) + '\n');
  console.log(`outfit_knight ${sheet.width}x${sheet.height} -> ${dir.slice(ROOT.length + 1)}`);
}
