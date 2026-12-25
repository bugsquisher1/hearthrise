#!/usr/bin/env node
// tools/world-art/import-christmas-heroes.mjs — SANTA, KRAMPUS AND THE SNOWMAN, EACH WITH EVERY WEAPON (the Christmas gift, 2026-12-25; free, no generation).
//
//   node tools/world-art/import-christmas-heroes.mjs [santa|krampus|snowman]     lay the picked frames into art/world/<set>/<id>.{png,json}; then build.mjs --set <set>
//
// Sources: art/world-src/gen-2026-12-25-christmas (usage.jsonl has every paid call, the plans their prompts):
//   turn/<who>-<version>/<facing>.png        the standing pictures, already on the palette
//   raw/<who>/<clip>-<version>-<seed>/<facing>/<n>.png   the drawn movements, nine frames each (0 is the standing picture)
// PICKS (clip-picks-christmas.mjs) names a clip's frames in play order, per version and facing. idle and hit are laid from the standing picture itself: the
// breath takes one row out at the waist, the flinch leans the body back a pixel at a time over planted feet. The scythe's west is its east flipped, so the
// blade leads toward the target. Every frame of a facing moves by one whole-pixel step, so the standing feet are on the class anchor row.
// Exit 0 · 2 harness error.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './build.mjs';
import { decodePNG, encodePNG, createImage } from './png.mjs';
import { holdLegs } from './idle-legs.mjs';
import { PICKS, LAY } from './clip-picks-christmas.mjs';
import { isMain } from '../../tests/_is-main.mjs';

const SRC = 'art/world-src/gen-2026-12-25-christmas', F = 64;
const NAME = { s: 'south', e: 'east', n: 'north', w: 'west', se: 'south-east', sw: 'south-west', ne: 'north-east', nw: 'north-west' };
const FACINGS = Object.keys(NAME), CARD = ['s', 'e', 'n', 'w'], CLOCK = ['s', 'sw', 'w', 'nw', 'n', 'ne', 'e', 'se'];
const TIMING = { idle: [5, true], walk: [10, true], hit: [12, false], attack: [10, false, 3], death: [10, false], reap: [10, false, 3], circle: [16, false, 0], corpse: [0, false] };
const VERSIONS = ['sword', 'twohand', 'bow', 'staff', 'javelin', 'scythe', 'grimoire'];
const LABEL = { santa: 'Santa', krampus: 'Krampus', snowman: 'Snowman' };
/* two sets a look, so a hero fetches only the half it wears */
export const SETS = Object.freeze({ santa: ['wardrobe12', 'wardrobe13'], krampus: ['wardrobe14', 'wardrobe15'], snowman: ['wardrobe16', 'wardrobe17'] });
const spriteOf = (who, v) => `outfit_${who}` + (v === 'sword' ? '' : '_' + v);
const setOf = (who, v) => SETS[who][VERSIONS.indexOf(v) < 4 ? 0 : 1];

const PALS = JSON.parse(readFileSync(join(ROOT, SRC, 'palettes.json'), 'utf8'));
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lum = (c) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
/* the nearest color of the look by brightness first, then warmth and green (seat.py near) */
function snapper(who) {
  const P = PALS[who].map(rgb), memo = new Map();
  return (r, g, b) => {
    const k = (r << 16) | (g << 8) | b;
    if (!memo.has(k)) {
      const L = lum([r, g, b]), W = r - b, G = g - (r + b) / 2, d = (p) => (lum(p) - L) ** 2 + 1.2 * (p[0] - p[2] - W) ** 2 + 1.5 * (p[1] - (p[0] + p[2]) / 2 - G) ** 2;
      memo.set(k, P.reduce((a, p) => (d(p) < d(a) ? p : a)));
    }
    return memo.get(k);
  };
}
const SNAP = Object.fromEntries(Object.keys(LABEL).map((w) => [w, snapper(w)]));
/* a swing the generator lit: a near-white or a pure yellow no look holds (the brightest fur, horn and steel stay under it; the snow is paler), seen as a glow, an
   arc or a spark. It is cut; the steel under it stays. */
const WHITE = { santa: 205, krampus: 205, snowman: 238 };
const lit = (who, r, g, b) => Math.min(r, g, b) > WHITE[who] || (r > 236 && g > 226 && r - b > 8) || (r > 225 && g > 190 && b < 70 && r - g < 60);
function clean(im, who, speck) {
  const D = im.data, snap = SNAP[who];
  for (let k = 0; k < D.length; k += 4) { if (D[k + 3] < 128 || lit(who, D[k], D[k + 1], D[k + 2])) D.fill(0, k, k + 4); else { D.set(snap(D[k], D[k + 1], D[k + 2]), k); D[k + 3] = 255; } }
  const seen = new Uint8Array(F * F);
  for (let i = 0; i < F * F; i++) {
    if (seen[i] || !D[i * 4 + 3]) continue;
    const c = [i]; seen[i] = 1;
    for (let k = 0; k < c.length; k++) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const x = (c[k] % F) + a, y = ((c[k] / F) | 0) + b, j = y * F + x; if (x >= 0 && y >= 0 && x < F && y < F && !seen[j] && D[j * 4 + 3]) { seen[j] = 1; c.push(j); } }
    if (c.length < speck) for (const j of c) D.fill(0, j * 4, j * 4 + 4);
  }
  return im;
}
const place = (im, at) => { const o = createImage(F, F); for (let y = 0; y < F; y++) for (let x = 0; x < F; x++) { const s = (y * F + x) * 4, p = im.data[s + 3] && at(x, y); if (p && p[0] >= 0 && p[0] < F && p[1] >= 0 && p[1] < F) o.data.set(im.data.subarray(s, s + 4), (p[1] * F + p[0]) * 4); } return o; };
const foot = (im) => { for (let y = F - 1; y >= 0; y--) for (let x = 0; x < F; x++) if (im.data[(y * F + x) * 4 + 3]) return y; return F - 1; };
const flip = (im) => place(im, (x, y) => [F - 1 - x, y]);
/* the breath: the row at the waist goes and everything over it comes down one */
const breath = (im) => { const w = foot(im) - 17; return place(im, (x, y) => (y === w ? null : [x, y < w ? y + 1 : y])); };
/* the flinch: over planted feet the body leans `k` px away from where it faces, a pixel at a time up its height */
const AWAY = { s: 1, se: -1, e: -1, ne: -1, n: 1, nw: 1, w: 1, sw: 1 };
const lean = (im, f, k) => { const b = foot(im) - 6, dx = (y) => (y >= b ? 0 : Math.min(k, Math.ceil(((b - y) * k) / 30))); return place(k > 1 ? breath(im) : im, (x, y) => [x + AWAY[f] * dx(y), y]); };

/* the Grimoire's turns came back up to six rows taller than the hero they turn: the same whole rows of coat, fur or snow go from every frame of such a facing */
const TALL = { santa: 45, krampus: 46, snowman: 45 };
const top = (im) => { for (let y = 0; y < F; y++) for (let x = 0; x < F; x++) if (im.data[(y * F + x) * 4 + 3]) return y; return 0; };
const turned = new Map();
function rowsOut(who, v, g) {
  const key = [who, v, g].join();
  if (!turned.has(key)) {
    const im = decodePNG(readFileSync(join(ROOT, SRC, 'turn', `${who}-${v}`, NAME[g] + '.png'))), b = foot(im), n = v === 'grimoire' ? Math.max(0, b - top(im) + 1 - TALL[who]) : 0;
    turned.set(key, Array.from({ length: n }, (_, i) => b - 8 - Math.round((i * 22) / Math.max(1, n - 1))));
  }
  return turned.get(key);
}
const without = (im, rows) => (rows.length ? place(im, (x, y) => (rows.includes(y) ? null : [x, y + rows.filter((r) => r > y).length])) : im);
/* a pole's tip under the boots is not the hero's foot: a lowest row that thin goes, so the boots stand on the ground line */
const footed = (im) => { for (;;) { const y = foot(im); let n = 0; for (let x = 0; x < F; x++) n += im.data[(y * F + x) * 4 + 3] ? 1 : 0; if (n >= 5) return im; im.data.fill(0, y * F * 4, (y + 1) * F * 4); } };

/* the PixelLab object a version's eight sides came from (jobs.jsonl), the chosen roll */
const ROLL = { 'santa-sword': 43, 'snowman-grimoire': 42 };
const JOBS = readFileSync(join(ROOT, SRC, 'jobs.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
const turnObject = (who, v) => { const key = `${who}/rot-${v}-${ROLL[who + '-' + v] || 41}`, j = JOBS.find((x) => x.key === key && x.object); if (!j) throw new Error('no turn object for ' + key); return j.object; };

const cache = new Map();
/* one frame: 'attack/3' (this version's own clip), '@se/attack/3' another facing's, '~e/attack/3' another facing's flipped, 'still' the standing picture */
function frame(who, v, f, ref) {
  let g = f, r = String(ref), mirror = false;
  if (r[0] === '@' || r[0] === '~') { const i = r.indexOf('/'); mirror = r[0] === '~'; g = r.slice(1, i); r = r.slice(i + 1); }
  if (v === 'scythe' && g === 'w') { g = 'e'; mirror = !mirror; }
  const key = [who, v, g, r, mirror].join();
  if (cache.has(key)) return cache.get(key);
  let im;
  if (r === 'still') im = footed(decodePNG(readFileSync(join(ROOT, SRC, 'turn', `${who}-${v}`, NAME[g] + '.png'))));
  else {
    const [clip, n] = r.split('/'), seed = /-\d+$/.test(clip) ? clip : `${clip}-${v}-51`;
    im = clean(decodePNG(readFileSync(join(ROOT, SRC, 'raw', who, seed, g, n + '.png'))), who, 12);
    const roof = ((PICKS[who] || {})[v] || {}).roof?.[`${clip}/${g}`]; // a glow the generator set over the hood, in the look's own colors: nothing over that row is the hero's
    if (roof) im = place(im, (x, y) => (y < roof ? null : [x, y]));
  }
  im = without(im, rowsOut(who, v, g));
  if (mirror) im = flip(im);
  cache.set(key, im);
  return im;
}

/** One laid frame of a facing: a drawn one, or the breath or lean of its standing picture. */
export function frameOf(who, v, f, ref) {
  const base = () => frame(who, v, f, 'still');
  return ref === 'breath' ? breath(base()) : /^lean/.test(ref) ? lean(base(), f, +ref.slice(4)) : frame(who, v, f, ref);
}

/** Every clip of one version: name -> facing -> frame names in play order. */
export function laysOf(who, v) {
  const P = (PICKS[who] || {})[v] || {}, out = { idle: {}, walk: {}, hit: {}, attack: {}, death: {}, corpse: {} };
  const own = (clip, f, base) => { const p = (P[clip] || {})[f] || base; return p && p.map((k) => (typeof k === 'number' ? `${(P.from || {})[clip + '/' + f] || clip}/${k}` : k)); };
  const twin = (list) => list && list.map((k) => (k[0] === '@' ? '~' + k.slice(1) : k[0] === '~' ? '@' + k.slice(1) : '~e/' + k));
  for (const f of FACINGS) {
    const w = v === 'scythe' && f === 'w';
    out.idle[f] = ['still', 'breath', 'breath', 'still'];
    out.hit[f] = ['still', 'lean2', 'lean3', 'lean2', 'lean1'];
    out.walk[f] = w ? twin(own('walk', 'e', LAY.walk)) : own('walk', f, LAY.walk);
    out.attack[f] = w ? twin(own('attack', 'e', LAY.attack[v])) : own('attack', f, LAY.attack[v]);
  }
  for (const f of CARD) { out.death[f] = f === 'w' ? own('death', 'w') || twin(own('death', 'e', LAY.death)) : own('death', f, LAY.death); out.corpse[f] = [out.death[f].at(-1)]; }
  if (v === 'scythe') {
    out.reap = {}; out.circle = {};
    for (const f of FACINGS) {
      const wind = out.attack[f].slice(0, 3), haul = f === 'w' ? twin(own('haul', 'e', LAY.haul)) : own('haul', f, LAY.haul);
      out.reap[f] = [...wind, ...haul];
    }
    const blow = Object.fromEntries(FACINGS.map((f) => { const k = ((P.circle || {})[f]) || out.attack[f][3]; return [f, /^[@~]/.test(k) ? k : `@${f}/${k}`]; }));
    for (const f of FACINGS) out.circle[f] = CLOCK.map((_, i) => blow[CLOCK[(CLOCK.indexOf(f) + i) % 8]]);
  }
  return out;
}

export function laySheet(who, v) {
  const id = spriteOf(who, v), lays = laysOf(who, v), rows = [], anims = [], picked = {};
  for (const [name, dirs] of Object.entries(lays)) {
    const fs = FACINGS.filter((f) => dirs[f]), t = TIMING[name];
    anims.push({ name, fps: t[0], loop: t[1], ...(t[2] === undefined ? {} : { hit: t[2] }), dirs: Object.fromEntries(fs.map((f) => [f, dirs[f].length])) });
    picked[name] = Object.fromEntries(fs.map((f) => [f, dirs[f].join(' ')]));
    for (const f of fs) rows.push(dirs[f].map((ref) => {
      const g = /^[@~]/.test(ref) ? ref.slice(1, ref.indexOf('/')) : f;
      const im = frameOf(who, v, f, ref);
      return [im, Math.min(57 - foot(frame(who, v, g, 'still')), 58 - foot(im))];
    }));
  }
  const W = Math.max(...rows.map((r) => r.length)), sheet = createImage(W * F, rows.length * F);
  rows.forEach((r, j) => r.forEach(([im, dy], i) => { for (let y = 0; y < F; y++) for (let x = 0; x < F; x++) { const s = (y * F + x) * 4, Y = y + dy; if (im.data[s + 3] && Y >= 0 && Y < F) sheet.data.set(im.data.subarray(s, s + 4), ((j * F + Y) * W * F + i * F + x) * 4); } }));
  const side = { id, class: 'character', style: 's1', material: 'native', source: id + '.png', anchor_px: [32, 58], footprint: [1, 1], anims,
    pixellab: { tool: 'create_object_pro_flash, animate_with_text_v3', object: turnObject(who, v), n_directions: 8, name: `${LABEL[who]}, ${v}`, source: SRC + ' (usage.jsonl has the spend, the plans the prompts)', picked },
    notes: 'Laid by tools/world-art/import-christmas-heroes.mjs.' };
  holdLegs(sheet, side);
  return { id, set: setOf(who, v), sheet, side };
}

if (isMain(import.meta.url)) {
  const only = process.argv[2];
  for (const who of Object.keys(LABEL)) {
    if (only && only !== who) continue;
    for (const v of VERSIONS) {
      const { id, set, sheet, side } = laySheet(who, v), dir = join(ROOT, 'art/world', set);
      if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, id + '.png'), encodePNG(sheet));
      writeFileSync(join(dir, id + '.json'), JSON.stringify(side, null, 1) + '\n');
      console.log(id, set, sheet.width + 'x' + sheet.height, side.anims.reduce((n, a) => n + Object.values(a.dirs).reduce((p, q) => p + q, 0), 0), 'frames');
    }
  }
}
