#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/world-art/season-art.mjs — THE SQUARE'S CHRISTMAS TREE AND ITS PRESENTS, DRAWN BY RULE (no generation, $0).
//
// Tyler 2026-12-23: "we should put a christmas tree with some presents on the left side of the hearth for the next week or so".
//   season_tree   a fir in the Common pine's manner (tiers of drooping fronds, lit from the upper left, one dark outline), a head
//                 under the Great Hearth's wing roof beside it: a garland on each tier, glass baubles, candles and a gold star.
//                 `idle` 4 frames at a quarter of the town's beat (src/data/world/ambient-life.js LIFE_BEAT_FPS): only the candles
//                 and the star change, so a frame is a few pixels
//   season_gifts  the presents in front of it, one still
//   season_snow   lying snow, a 32 px frame per tile shape, laid flat on the ground (src/data/world/season.js `snow` says where)
// Hard pixels in hr-world-56-v2 colours, material `native`. When it stands and where: src/data/world/season.js.
//
//   node tools/world-art/season-art.mjs           write art/world/season/<id>.{png,json}
//   node tools/world-art/season-art.mjs --check   exit 1 when a written source differs from this script
// Then: node tools/world-art/build.mjs --set season
// ════════════════════════════════════════════════════════════════════════
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createImage, decodePNG, encodePNG, pixelHash } from './png.mjs';
import { LIFE_BEAT_FPS } from '../../src/data/world/ambient-life.js';
import { isMain } from '../../tests/_is-main.mjs';

const DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'art', 'world', 'season');

const INK = '#0b0a0c';
const LEAF = Object.freeze(['#16241a', '#1f3322', '#2c4a2c', '#3d6234', '#557a3e', '#73944c']);
const BARK = Object.freeze(['#2a1c14', '#3d2a1d', '#553a26', '#6e4c30']);
const RED = Object.freeze(['#5e1a1f', '#8e1f1f', '#c23a2a']);
const BLUE = Object.freeze(['#1a2c44', '#2b4a6a', '#4fa8e8', '#a8e4ff']);
const GOLD = Object.freeze(['#a8743a', '#e8c547', '#ffd36a']);
const BONE = Object.freeze(['#c9bfa0', '#e6dcbc']);
const FLAME = Object.freeze(['#c23a2a', '#f2a03a', '#ffd36a', '#e6dcbc']);

/* a seeded stream (mulberry32): the same tree every run */
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const blank = (w, h) => Array.from({ length: h }, () => new Array(w).fill(null));
const put = (px, x, y, c) => { if (y >= 0 && y < px.length && x >= 0 && x < px[0].length) px[y][x] = c; };

// ── THE TREE ─────────────────────────────────────────────────────────────
const W = 74, H = 128, CX = 36.5, FOOT = H - 1;
/* top and bottom row of each tier and its half width at the bottom, the lowest first (each is drawn over the one under it) */
const TIERS = Object.freeze([[84, 116, 35], [68, 99, 30], [53, 82, 25], [39, 65, 19.5], [25, 49, 14.5], [10, 33, 9]]);

/** One frond: a short drooping bough from (x0, y0) along (dx, dy) for `len` px, `fat` px at its middle: dark where it leaves the tree, lit toward its
    tip, a paler spine and needles swept back from it. `light` is its side of the tree. */
function frond(px, x0, y0, dx, dy, len, fat, light, rnd) {
  const k = Math.hypot(dx, dy), ux = dx / k, uy = dy / k, n = Math.ceil(len * 1.7), dots = [], comb = Math.floor(rnd() * 3);
  for (let i = 0; i <= n; i++) {
    const t = i / n, half = fat * (t < 0.45 ? 0.6 + 0.4 * (t / 0.45) : 1 - ((t - 0.45) / 0.55) ** 1.6), sag = 2.2 * t * t * Math.abs(ux);
    for (let q = -half; q <= half; q += 0.5) dots.push([Math.round(x0 + ux * len * t - uy * q), Math.round(y0 + uy * len * t + ux * q + sag), t, q / (half || 1), i]);
  }
  for (const [x, y, t] of dots) if (t > 0.3) for (const [a, b] of [[1, 0], [-1, 0], [0, 1]]) put(px, x + a, y + b, LEAF[0]);
  for (const [x, y, t, q, i] of dots) {
    let v = light - 1.9 + 3 * Math.min(1, t * 1.7);
    if (Math.abs(q) > 0.55) v -= 1;                                                  // its edges fall away
    if ((Math.floor(i / 1.7) - Math.round(Math.abs(q) * 3) + comb + 9) % 4 === 0) v -= 1;   // the gaps between needles
    put(px, x, y, LEAF[Math.max(0, Math.min(5, Math.round(v)))]);
  }
}

function fir() {
  const px = blank(W, H), rnd = rng(0x1224);
  /* the trunk in a low wooden stand: two crossed feet */
  for (let y = 108; y <= FOOT - 4; y++) for (let x = 32; x <= 41; x++) put(px, x, y, x === 32 || x === 41 ? INK : BARK[x < 35 ? 3 : x < 38 ? 2 : (x + y) % 5 ? 1 : 0]);
  for (let y = FOOT - 6; y <= FOOT; y++) for (let x = 25; x <= 48; x++) {
    const edge = y === FOOT - 6 || y === FOOT || x === 25 || x === 48;
    put(px, x, y, edge ? INK : y === FOOT - 5 ? BARK[3] : y === FOOT - 1 ? BARK[0] : BARK[x % 7 === 0 ? 1 : 2]);
  }
  for (const [top, bottom, half] of TIERS) {
    /* the tier's dark heart, then its boughs: the under row, reaching furthest, and the upper row over it */
    for (let y = top; y < bottom - 7; y++) { const w = half * (0.25 + 0.5 * ((y - top) / (bottom - top))); for (let x = Math.ceil(CX - w); x <= CX + w; x++) put(px, x, y, LEAF[0]); }
    for (const [reach, up, len] of [[1, 0, 9 + half * 0.22], [0.66, 8, 8 + half * 0.16]]) {
      const count = Math.max(3, Math.round((half * reach) / 3.1) | 1), fronds = [];
      for (let i = 0; i < count; i++) {
        const u = (i / (count - 1)) * 2 - 1, a = Math.abs(u), dx = u * 1.25, dy = 1 - a * 0.55, k = Math.hypot(dx, dy);
        const tipX = CX + u * half * reach + (rnd() - 0.5), tipY = bottom - up - a * a * (bottom - top) * 0.2 + (rnd() - 0.5) * 2.4;
        fronds.push([a, tipX - (dx / k) * len, tipY - (dy / k) * len, dx, dy, len, u]);
      }
      fronds.sort((p, q) => q[0] - p[0]);   // the outer boughs first, the one facing you last
      for (const [a, x, y, dx, dy, l, u] of fronds) frond(px, x, y, dx, dy, l, 2.2 + half / 26, 3.2 - u * 0.75 - a * 0.25, rnd);
    }
  }
  return px;
}
/* the outline closed: a clear pixel beside a drawn one is never left to a green edge */
function ring(px) {
  const out = px.map((r) => r.slice());
  px.forEach((r, y) => r.forEach((c, x) => {
    if (c) return;
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => { const q = (px[y + dy] || [])[x + dx]; return q && q !== INK && q !== LEAF[0]; })) put(out, x, y, INK);
  }));
  return out;
}

/** A garland across a tier: a rope of beads hanging from edge to edge. */
function garland(px, y, half, dip) {
  for (let x = Math.ceil(CX - half); x <= CX + half; x++) {
    const u = (x - CX) / half, yy = Math.round(y + dip * (1 - u * u));
    if (!(px[yy] || [])[x]) continue;
    const bead = (x + 400) % 3;
    put(px, x, yy, bead === 0 ? GOLD[2] : GOLD[bead === 1 ? 1 : 0]);
    put(px, x, yy + 1, LEAF[0]);
  }
}
/** A glass bauble, 5 px, lit from the upper left. */
function bauble(px, x, y, ramp) {
  const rows = ['.ooo.', 'ohmmo', 'ommmo', 'ommdo', '.ooo.'];
  rows.forEach((r, dy) => [...r].forEach((k, dx) => { if (k !== '.') put(px, x + dx, y + dy, k === 'o' ? INK : k === 'h' ? ramp[2] : k === 'm' ? ramp[1] : ramp[0]); }));
}
const BAUBLES = Object.freeze([
  [30, 28, 'r'], [41, 34, 'b'], [25, 44, 'b'], [37, 47, 'g'], [47, 50, 'r'], [19, 60, 'r'], [32, 62, 'b'], [46, 65, 'g'],
  [14, 76, 'g'], [26, 79, 'r'], [40, 80, 'r'], [54, 79, 'b'], [9, 92, 'b'], [21, 96, 'g'], [35, 97, 'b'], [50, 96, 'r'], [61, 94, 'g'],
  [12, 108, 'r'], [27, 111, 'r'], [43, 111, 'g'], [57, 108, 'b']]);
const GLASS = Object.freeze({ r: [RED[1], RED[2], BONE[1]], b: [BLUE[1], BLUE[2], BLUE[3]], g: [GOLD[0], GOLD[1], BONE[1]] });
/* a candle: x, y and the frame it burns brightest on */
const CANDLES = Object.freeze([[36, 23, 0], [31, 37, 2], [44, 42, 1], [22, 52, 3], [36, 57, 0], [51, 59, 2], [16, 69, 1], [30, 72, 3], [48, 74, 0],
  [59, 74, 2], [10, 85, 0], [23, 88, 2], [38, 89, 1], [54, 88, 3], [66, 86, 1], [6, 102, 3], [19, 104, 1], [33, 105, 3], [47, 105, 2], [62, 103, 0]]);
function candle(px, x, y, lit) {
  put(px, x, y + 1, FLAME[1]); put(px, x, y + 2, BONE[0]); put(px, x, y + 3, LEAF[0]);
  put(px, x, y, lit === 0 ? FLAME[3] : FLAME[2]);
  if (lit === 0) { put(px, x, y - 1, FLAME[2]); put(px, x - 1, y, FLAME[1]); put(px, x + 1, y, FLAME[1]); put(px, x - 1, y + 1, FLAME[0]); put(px, x + 1, y + 1, FLAME[0]); }
  else if (lit !== 2) put(px, x, y - 1, FLAME[1]);
}
/* the star: '.' clear, o outline, d shade, m gold, l lit, w its glint */
const STAR = Object.freeze(['......oo......', '.....olmo.....', '.....olmo.....', '....ollmmo....', 'oooolllmmmoooo', 'ollllllmmmmmdo', '.ollllmmmmmdo.', '..ollmmmmmdo..',
  '...olmmmmdo...', '...olmmmmdo...', '..ollmmddmdo..', '..olmmdoomdo..', '.olmdo..oddo..', '.oooo....ooo..']);
const STAR_INK = Object.freeze({ o: INK, d: GOLD[0], m: GOLD[1], l: GOLD[2] });
function star(px, glint) {
  STAR.forEach((r, dy) => [...r].forEach((k, dx) => { if (k !== '.') put(px, 30 + dx, 1 + dy, STAR_INK[k]); }));
  if (glint) for (const [x, y] of [[36, 3], [36, 4], [35, 6], [36, 6], [37, 6], [36, 7], [34, 7]]) put(px, x, y, BONE[1]);
}

export function tree() {
  const bare = ring(fir());
  for (const [y, half, dip] of [[24, 8, 4], [40, 13, 5], [55, 18, 6], [71, 23.5, 7], [87, 28.5, 8], [103, 33, 7]]) garland(bare, y, half, dip);
  for (const [x, y, k] of BAUBLES) bauble(bare, x, y, GLASS[k]);
  /* a candle stands on a bough: one named over the air beside the tree comes down to the first bough under it */
  const stands = CANDLES.map(([x, y, at]) => { let foot = y; while (foot < 110 && !bare[foot + 2][x]) foot++; return [x, foot, at]; });
  return [0, 1, 2, 3].map((f) => {
    const px = bare.map((r) => r.slice());
    for (const [x, y, at] of stands) candle(px, x, y, (f - at + 4) % 4);
    star(px, f === 1);
    return px;
  });
}

// ── THE PRESENTS ─────────────────────────────────────────────────────────
/** A wrapped box seen from above and in front: lid `lid` rows, front `deep` rows, its foot on row y; ramp [shade, body, lit], ribbon [shade, lit]. */
function gift(px, x, y, w, lid, deep, ramp, ribbon) {
  const top = y - deep - lid + 1, mid = x + (w >> 1);
  for (let j = top - 1; j <= y; j++) for (let i = x; i < x + w; i++) {
    const edge = j === top - 1 || j === y || i === x || i === x + w - 1;
    const front = j >= top + lid;
    let c = edge ? INK : front ? (i >= x + w - 3 ? ramp[0] : ramp[1]) : ramp[2];
    if (!edge && front && j === top + lid) c = ramp[0];   // the lid's lip throws a line of shade
    if (!edge && (i === mid || i === mid - 1)) c = front ? (i === mid ? ribbon[0] : ribbon[1]) : ribbon[1];
    if (!edge && !front && j === top + (lid >> 1)) c = ribbon[i > mid ? 0 : 1];
    put(px, i, j, c);
  }
  /* the bow: two loops and a knot standing over the lid */
  const rows = ['.oo..oo.', 'ollooldo', 'ollldddo', '.oollooo', '..o..o..'];
  rows.forEach((r, dy) => [...r].forEach((k, dx) => { if (k !== '.') put(px, mid - 4 + dx, top - 3 + dy, k === 'o' ? INK : k === 'l' ? ribbon[1] : ribbon[0]); }));
}
export function gifts() {
  const px = blank(66, 34);
  gift(px, 20, 25, 23, 8, 12, [RED[0], RED[1], RED[2]], [GOLD[0], GOLD[2]]);
  gift(px, 1, 29, 18, 7, 9, [BLUE[0], BLUE[1], '#5c6c7a'], [BONE[0], BONE[1]]);
  gift(px, 46, 28, 16, 6, 13, [LEAF[2], LEAF[3], LEAF[4]], [RED[1], RED[2]]);
  gift(px, 32, 33, 15, 6, 7, ['#c49a5c', '#c9bfa0', '#e6dcbc'], [RED[1], RED[2]]);
  return [px];
}

// ── THE SNOW ─────────────────────────────────────────────────────────────
const SNOW = Object.freeze(['#5c6c7a', '#8a9aa8', '#c4ccd2', '#e6dcbc']);
/** THE SNOW, one 32 px frame per tile and shape. A tile's four corners (1 NW, 2 NE, 4 SW, 8 SE) are under snow or not, and its edge runs between
    them where a smooth noise says: the noise repeats every 64 px (two tiles each way), so any two frames laid side by side meet pixel for
    pixel and a drift reads as one. Frame = (shape - 1) * 4 + (x & 1) + 2 * (y & 1), then the last two: loose flakes where it has melted
    (src/world/town-snow.js reads the same order). It lies thin over uneven ground: low swells lit from the upper left, a cool side to each, bare
    hollows where the ground shows, and blades of grass standing through it, so a drift is never one flat color (the first one was, and
    read as a hole in the art: 2026-12-31). */
function snow() {
  const rnd = rng(17), P = 64, T = 32, ease = (t) => t * t * (3 - 2 * t), wrap = (v) => ((v % P) + P) % P;
  const noise = (cells) => {
    const size = P / cells, grid = Array.from({ length: cells * cells }, rnd), g = (i, j) => grid[(((j % cells) + cells) % cells) * cells + (((i % cells) + cells) % cells)];
    return (x, y) => { const X = x / size, Y = y / size, i = Math.floor(X), j = Math.floor(Y), u = ease(X - i), v = ease(Y - j);
      return (g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - v) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * v; };
  };
  const wide = noise(5), mid = noise(13), fine = noise(29), swell = noise(4), lump = noise(9), out = [];
  /* the blades standing through it, one square of the repeat: 1 a gap the ground's own grass shows in, 2 the blade's shade on the snow beside it */
  const blades = new Uint8Array(P * P);
  for (let n = 0; n < 74; n++) {
    const bx = Math.floor(rnd() * P), by = Math.floor(rnd() * P), many = 2 + Math.floor(rnd() * 4);
    if (swell(bx, by) > 0.62) continue;   // deep on the swells
    for (let k = 0; k < many; k++) {
      const tall = 3 + Math.floor(rnd() * 5), lean = rnd() < 0.5 ? -1 : 1, x0 = bx + k * 2 + (rnd() < 0.4 ? 1 : 0), y0 = by + Math.floor(rnd() * 3);
      for (let h = 0; h < tall; h++) {
        const x = wrap(x0 + (h > tall * 0.55 ? lean : 0)), y = wrap(y0 - h);
        blades[y * P + x] = 1;
        if (h < tall - 1 && !blades[y * P + wrap(x + 1)]) blades[y * P + wrap(x + 1)] = 2;
      }
    }
  }
  const high = (x, y) => swell(x, y) * 0.72 + lump(x, y) * 0.28;
  for (let shape = 1; shape < 16; shape++) for (let at = 0; at < 4; at++) {
    const px = blank(T, T), ox = (at & 1) * T, oy = (at >> 1) * T, c = [1, 2, 4, 8].map((b) => (shape & b ? 1 : 0));
    const deep = (x, y) => {
      const u = (x + 0.5) / T, v = (y + 0.5) / T, under = (c[0] * (1 - u) + c[1] * u) * (1 - v) + (c[2] * (1 - u) + c[3] * u) * v;
      const stray = (wide(x + ox, y + oy) - 0.5) * 0.95 + (mid(x + ox, y + oy) - 0.5) * 0.5 + (fine(x + ox, y + oy) - 0.5) * 0.3;
      return under + Math.max(-0.47, Math.min(0.47, stray)) - 0.5;   // held short of a half: a tile with all four corners under is whole
    };
    const lies = (x, y) => deep(x, y) > 0 && !(high(x + ox, y + oy) < 0.3 && mid(x + ox, y + oy) < 0.5) && blades[wrap(y + oy) * P + wrap(x + ox)] !== 1;
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
      if (!lies(x, y)) continue;
      const X = x + ox, Y = y + oy, lit = (high(X + 2, Y + 3) - high(X - 2, Y - 3)) + (fine(X, Y) - 0.5) * 0.05, q = deep(x, y);
      let k = lit < -0.105 ? 1 : 2;
      if (lit > 0.165) k = 3;
      if (q < 0.05 || blades[wrap(Y) * P + wrap(X)] === 2) k = Math.min(k, 1);
      if (!lies(x, y + 1)) k = 0; else if (!lies(x, y - 1) && !lies(x - 1, y)) k = 2;
      put(px, x, y, SNOW[k]);
    }
    out.push(px);
  }
  return [...out, dust(71), dust(83)];
}
const hashed = (x, y) => rng(x * 131 + y * 7919 + 5)();
/** Loose flakes where the snow is nearly gone. */
function dust(seed) {
  const rnd = rng(seed), px = blank(32, 32);
  for (let i = 0; i < 20; i++) {
    const a = rnd() * 6.283, d = Math.sqrt(rnd()), x = Math.round(16 + Math.cos(a) * d * 14), y = Math.round(16 + Math.sin(a) * d * 10);
    put(px, x, y, SNOW[2]);
    if (rnd() < 0.55) put(px, x + 1, y, SNOW[1]);
    if (rnd() < 0.3) put(px, x, y + 1, SNOW[1]);
  }
  return px;
}

// ── THE SHEETS ───────────────────────────────────────────────────────────
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
function sheetOf(frames) {
  const w = frames[0][0].length, img = createImage(w * frames.length, frames[0].length);
  frames.forEach((px, f) => px.forEach((line, y) => line.forEach((c, x) => { if (c) img.data.set([...rgb(c), 255], (y * img.width + f * w + x) * 4); })));
  return img;
}
const SPRITES = Object.freeze({
  season_tree: { cls: 'tree', fps: LIFE_BEAT_FPS / 4, draw: tree, anchor: [37, FOOT], footprint: [2, 1], notes: 'The square\'s Christmas tree: candles and star flicker on the town\'s beat.' },
  season_snow: { cls: 'decal', fps: 0, draw: snow, anchor: [16, 31], footprint: [1, 1], notes: 'Snow lying on the town\'s ground, a frame per tile shape. Decoration only.' },
  season_gifts: { cls: 'gifts', fps: 0, draw: gifts, anchor: [33, 33], footprint: [2, 1], notes: 'The presents in front of the square\'s Christmas tree. Decoration only: nothing opens.' },
});
const sidecarOf = (id, frames) => ({ id, class: SPRITES[id].cls, style: 's1', drawn: 'tools/world-art/season-art.mjs', material: 'native', source: id + '.png',
  frame: [frames[0][0].length, frames[0].length], anchor_px: SPRITES[id].anchor, footprint: SPRITES[id].footprint,
  anims: [{ name: 'idle', fps: SPRITES[id].fps, loop: frames.length > 1, dirs: { s: frames.length } }], notes: SPRITES[id].notes });

function main() {
  const check = process.argv.includes('--check');
  let stale = 0;
  mkdirSync(DIR, { recursive: true });
  for (const id of Object.keys(SPRITES)) {
    const frames = SPRITES[id].draw(), img = sheetOf(frames), side = sidecarOf(id, frames);
    if (check) {
      let same = false;
      try { same = pixelHash(decodePNG(readFileSync(join(DIR, id + '.png')))) === pixelHash(img) && JSON.stringify(JSON.parse(readFileSync(join(DIR, id + '.json'), 'utf8'))) === JSON.stringify(side); } catch { /* absent */ }
      if (!same) { console.error('stale: ' + id); stale++; }
      continue;
    }
    writeFileSync(join(DIR, id + '.png'), encodePNG(img));
    writeFileSync(join(DIR, id + '.json'), JSON.stringify(side, null, 2) + '\n');
    console.log('wrote ' + id + ' (' + img.width + 'x' + img.height + ')');
  }
  if (stale) process.exit(1);
  if (check) console.log('season-art --check: the sources match this script');
}
if (isMain(import.meta.url)) main();
