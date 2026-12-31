// tools/world-art/lay-hero.mjs — A HERO DRAWN AS CLIPS, LAID AS A HERO SHEET (import-heroes-2026-12-31.mjs has the heroes; free, no generation).
//
// A hero's drawing job (art/world-src/gen-*/moves.mjs) leaves its eight sides in moves/<who>/rot and each movement in moves/<who>/<clip>/<facing>/<n>.png, 0 the
// standing picture. `picks` names a clip's frames in play order, read by eye off the contact sheets, `fix` puts right by hand what a frame got wrong. idle and hit
// are laid from the standing picture: the breath is calm-breath.mjs's, the flinch leans the body back over planted feet (import-christmas-heroes.mjs).
// Every px is the palette's (hr-world-56-v2), nothing is scaled. PURE over the files it reads.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './build.mjs';
import { decodePNG, createImage } from './png.mjs';
import { calmSheet } from './calm-breath.mjs';
import { FIGURE_BODY } from '../../src/render/outfit-sprite.js';

const F = 64, GROUND = 57, MID = 32, HELM = 9;
const NAME = { s: 'south', e: 'east', n: 'north', w: 'west', se: 'south-east', sw: 'south-west', ne: 'north-east', nw: 'north-west' };
const FACINGS = Object.keys(NAME), CARD = ['s', 'e', 'n', 'w'];
const TIMING = { idle: [5, true], walk: [10, true], hit: [12, false], attack: [10, false, 3], death: [10, false], guard: [10, false], skill: [10, false, 3], corpse: [0, false] };
/* the order most facings play; an attack's damage shows on place 3, so the blade's landing stands there */
const LAY = { walk: [1, 2, 4, 5, 7, 8] };
const PAL = [...new Set(readFileSync(join(ROOT, 'art/world/palette.json'), 'utf8').match(/#[0-9a-f]{6}/gi))].map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
const near = new Map();
export const snap = (r, g, b) => {
  const k = (r << 16) | (g << 8) | b;
  if (!near.has(k)) near.set(k, PAL.reduce((a, p) => { const d = (q) => 2 * (q[0] - r) ** 2 + 4 * (q[1] - g) ** 2 + 3 * (q[2] - b) ** 2; return d(p) < d(a) ? p : a; }));
  return near.get(k);
};
export const on = (im, x, y) => x >= 0 && y >= 0 && x < im.width && y < im.height && im.data[(y * im.width + x) * 4 + 3] > 127;
/** A drawn picture on the palette, its loose specks gone. `tint(r, g, b)`: a color put right before it is snapped, null to take the px out, undefined to leave it. */
export function clean(im, speck = 10, tint = null) {
  const { width: w, height: h, data: D } = im, seen = new Uint8Array(w * h);
  for (let k = 0; k < D.length; k += 4) { if (D[k + 3] < 128) D.fill(0, k, k + 4); else { const t = tint && tint(D[k], D[k + 1], D[k + 2]); if (t === null && tint) { D.fill(0, k, k + 4); continue; } D.set(t || snap(D[k], D[k + 1], D[k + 2]), k); D[k + 3] = 255; } }
  for (let i = 0; i < w * h; i++) {
    if (seen[i] || !D[i * 4 + 3]) continue;
    const c = [i]; seen[i] = 1;
    for (let k = 0; k < c.length; k++) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const x = (c[k] % w) + a, y = ((c[k] / w) | 0) + b, j = y * w + x; if (on(im, x, y) && !seen[j]) { seen[j] = 1; c.push(j); } }
    if (c.length < speck) for (const j of c) D.fill(0, j * 4, j * 4 + 4);
  }
  return im;
}
/* what the drawing got wrong in a frame, put right by hand on the moved pictures' canvas: '<clip>/<facing>/<n>' or '<clip>/<facing>' for all of them; 'still/<facing>'
   is the standing picture, on the hero's own 64 px frame */
export const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const at = (im, x, y) => '#' + [0, 1, 2].map((k) => im.data[(y * im.width + x) * 4 + k].toString(16).padStart(2, '0')).join('');
export const put = (im, x, y, h) => im.data.set(h ? [...hex(h), 255] : [0, 0, 0, 0], (y * im.width + x) * 4);
/** The plate's own grays: a gray the drawing tinted green or blue is the steel nearest in light. */
const STEEL = ['#c4ccd2', '#969aa1', '#6e727a', '#4a4d54'].map(hex);
export const steel = (r, g, b) => STEEL.reduce((a, q) => (Math.abs(q[1] - (r + g + b) / 3) < Math.abs(a[1] - (r + g + b) / 3) ? q : a));
/** A blade of steel from its guard to its tip, 3 px and an outline, drawn only where `free(x, y)` (all by default). */
export function blade(im, x0, y0, x1, y1, free = () => true) {
  const len = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / len, uy = (y1 - y0) / len, px = [];
  for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) {
    const t = (x - x0) * ux + (y - y0) * uy, d = (x - x0) * uy - (y - y0) * ux, wide = t > len - 3 ? 0.6 + (len - t) * 0.3 : 1.1;
    if (t >= -0.5 && t <= len + 1 && Math.abs(d) <= wide + 1 && free(x, y)) px.push([x, y, Math.abs(d) <= wide && t <= len ? (d > 0.5 ? '#969aa1' : '#c4ccd2') : '#0b0a0c']);
  }
  for (const [x, y, h] of px) put(im, x, y, h);
}
export const each = (im, fn) => { for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) if (on(im, x, y)) fn(x, y, at(im, x, y)); };
export const RED = ['#c23a2a', '#8e1f1f', '#5e1a1f', '#3e1216'], BLUE = ['#1a2c44', '#2b4a6a', '#3a4652', '#4fa8e8'], WOOD = { '#f2a03a': '#8a6440', '#c49a5c': '#8a6440', '#a8743a': '#6e4c30', '#cfa25c': '#8a6440', '#a88457': '#6e4c30', '#e8c547': '#8a6440', '#ffd36a': '#8a6440' };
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

/** A standing picture inside the box a window's niche is measured for (outfit-sprite.js FIGURE_BODY): a sword's tip or a plume a px past it ends on its edge, in outline. */
function boxed(im) {
  const [x0, y0, w, h] = FIGURE_BODY, inside = (x, y) => x >= x0 && x < x0 + w && y >= y0 && y < y0 + h, o = createImage(F, F);
  each(im, (x, y, c) => { if (inside(x, y)) put(o, x, y, [[0, 1], [1, 0], [0, -1], [-1, 0]].some(([a, b]) => on(im, x + a, y + b) && !inside(x + a, y + b)) ? '#0b0a0c' : c); });
  return o;
}

/** One hero's sheet and sidecar.
 *  @param {{ id: string, src: string, who: string, canvas: number, picks: object, fix?: object, tint?: Function, paint?: Function, spare?: number[], slim?: object }} hero
 *    `paint(frame, facing)` a last touch on every laid 64 px frame ·
 *    `canvas` the moved pictures' size · `spare` rows and `slim` columns a body too tall or too wide gives up (THE HEIGHT EVERY HERO HAS, import-heroes) */
export function layHero({ id, src, who, canvas, picks, fix = {}, tint = null, spare = [], slim = {}, paint = null }) {
  const file = (...p) => join(ROOT, src, ...p), memo = new Map(), moves = 'moves/' + who;
  /** The standing picture of a facing, and how a drawn frame of it moves onto the hero's frame: one whole-px step for every frame of the facing. */
  function still(f) {
    if (!memo.has(f)) {
      const im = clean(decodePNG(readFileSync(file(moves, 'rot', NAME[f] + '.png'))), 10, tint), dy = GROUND - footRow(im), dx = MID - (im.width >> 1);
      const laid = place(im, (x, y) => [x + dx, y + dy]);
      if (fix['still/' + f]) fix['still/' + f](laid);
      memo.set(f, { im: laid, dx: dx - ((canvas - im.width) >> 1), dy: dy - Math.round((canvas - im.height) * 0.75) });   // where moves.mjs `roomy` puts the picture on its bigger canvas
    }
    return memo.get(f);
  }
  /* a sword's tip under the boots is not the foot: the lowest row with five px or more in it is */
  function footRow(im) { for (let y = foot(im); y > 0; y--) { let n = 0; for (let x = 0; x < im.width; x++) n += on(im, x, y) ? 1 : 0; if (n >= 6) return y; } return foot(im); }
  /** One laid frame: 'still' · 'lean2' · 3 (this clip's own) · 'death/2' another clip's · '@e/death/6' another facing's · '~e/death/6' the same, flipped. */
  function frame(f, clip, ref) {
    const s = still(f), r = String(ref);
    if (r === 'still') return s.im;
    if (/^lean/.test(r)) return lean(s.im, f, +r.slice(4));
    if (r[0] === '~' || r[0] === '@') { const [g, c, n] = r.slice(1).split('/'), im = frame(g, c, +n); return r[0] === '@' ? im : place(im, (x, y) => [F - 1 - x, y]); }
    const [c, n] = r.includes('/') ? r.split('/') : [clip, r];
    if (+n === 0) return s.im;
    const im = clean(decodePNG(readFileSync(file(moves, c, NAME[f], n + '.png'))), 10, tint);
    for (const k of [`${c}/${f}`, `${c}/${f}/${n}`]) if (fix[k]) fix[k](im, (...p) => clean(decodePNG(readFileSync(file(moves, ...p))), 10, tint));
    /* a blade held higher than the hero's frame gives up whole rows of steel, spread over its length, so its tip still shows */
    let top = 0; while (top < im.height && !Array.from({ length: im.width }, (_, x) => on(im, x, top)).some(Boolean)) top++;
    const over = Math.max(0, 1 - (top + s.dy)), helm = HELM - s.dy, out = Array.from({ length: over }, (_, i) => top + 3 + Math.round(((helm - top - 5) * (i + 0.5)) / over));
    return place(im, (x, y) => (out.includes(y) ? null : [x + s.dx, y + s.dy + out.filter((o) => o > y).length]));
  }

  function shorter(im, f) {
    let top = 0; while (top < F && !Array.from({ length: F }, (_, x) => x > MID - 9 && x < MID + 9 && on(im, x, top)).some(Boolean)) top++;
    const rows = spare.slice(0, Math.max(0, Math.round((GROUND - top - 14) / 5.5)));
    const cols = rows.length ? slim[f] || [] : [], d = (x) => Math.abs(x - MID), side = (x) => (x < MID ? 1 : -1);
    return place(im, (x, y) => (rows.includes(y) || cols.includes(d(x)) ? null : [x + side(x) * cols.filter((c) => c < d(x)).length, y + rows.filter((r) => r > y).length]));
  }

  /** The lowest pixel on the row every hero stands on. A blade that dips lower in a cut loses its tip; a body is moved. */
  function level(im) {
    const GO = GROUND + 1, count = (y) => { let n = 0; for (let x = 0; x < F; x++) n += on(im, x, y) ? 1 : 0; return n; };
    let low = F - 1; while (low > 0 && !count(low)) low--;
    if (low === GO + 2 && count(GO) > 6) { for (let y = GO + 1; y < F; y++) for (let x = 0; x < F; x++) put(im, x, y, null); return im; }
    return low === GO ? im : place(im, (x, y) => [x, y + GO - low]);
  }

  function laysOf() {
    const more = ['guard', 'skill'].filter((c) => picks[c]), out = { idle: {}, walk: {}, hit: {}, attack: {}, death: {}, ...Object.fromEntries(more.map((c) => [c, {}])), corpse: {} }, own = (c, f) => (picks[c] || {})[f] || LAY[c];
    for (const f of FACINGS) Object.assign(out, { idle: { ...out.idle, [f]: ['still', 'still', 'still', 'still'] }, hit: { ...out.hit, [f]: ['still', 'lean2', 'lean3', 'lean2', 'lean1'] }, walk: { ...out.walk, [f]: own('walk', f) }, attack: { ...out.attack, [f]: own('attack', f) } });
    for (const f of CARD) { out.death[f] = own('death', f); for (const c of more) out[c][f] = own(c, f); out.corpse[f] = [out.death[f].at(-1)]; }
    return out;
  }

  function laySheet() {
    const rows = [], anims = [], picked = {};
    for (const [name, dirs] of Object.entries(laysOf())) {
      const fs = FACINGS.filter((f) => dirs[f]), t = TIMING[name], from = name === 'corpse' ? 'death' : name;
      anims.push({ name, fps: t[0], loop: t[1], ...(t[2] === undefined ? {} : { hit: t[2] }), dirs: Object.fromEntries(fs.map((f) => [f, dirs[f].length])) });
      picked[name] = Object.fromEntries(fs.map((f) => [f, dirs[f].join(' ')]));
      for (const f of fs) rows.push(dirs[f].map((ref) => { cut = 0; const laid = level(ringed(shorter(frame(f, from, ref), f))), im = name === 'idle' ? boxed(laid) : laid; if (paint) paint(im, f); if (cut > 3) console.log(`  ${name} ${f} ${ref}: ${cut} px outside the frame`); return im; }));
    }
    const W = Math.max(...rows.map((r) => r.length)), sheet = createImage(W * F, rows.length * F);
    rows.forEach((r, j) => r.forEach((im, i) => { for (let y = 0; y < F; y++) sheet.data.set(im.data.subarray(y * F * 4, (y + 1) * F * 4), ((j * F + y) * W * F + i * F) * 4); }));
    const side = { id, class: 'character', style: 's1', material: 'native', source: id + '.png', anchor_px: [32, 58], footprint: [1, 1], anims,
      pixellab: { tool: 'create-image-pro-flash, create-object-pro-flash, animate-with-text-v3', object: JSON.parse(readFileSync(join(ROOT, src, moves, 'jobs.json'), 'utf8')).rot.object, n_directions: 8, source: src + ' (' + moves + '/jobs.json has the jobs, moves.json the prompts)', picked }, notes: 'Laid by tools/world-art/import-heroes-2026-12-31.mjs.' };
    calmSheet(sheet, side);
    return { sheet, side };
  }
  return laySheet();
}
