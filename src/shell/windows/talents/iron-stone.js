// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/talents/iron-stone.js — THE TALENT MAP'S STONE: channels cut into a flagstone slab, and the fire that runs in them.
//
// One low channel leaves the Great Hearth and feeds every column in turn: the three Roads of a weapon type, or the six attributes of the
// Hearth. A learned stretch is full of fire, one the next point can open smolders, the rest is cold.
//   PLACE, UP, ROAD_X, STAT_X, RANK_Y   where everything stands, in the map's own px (700x456; the canvas is drawn at half that and shown twice as large)
//   stoneOf(kind)   the cut stone of the 'roads' or of the 'hearth', made once a page: { lengths, wayTo(i, k), paint(g, state, T) }; the state
//                   is { lit, open, seats, basins, pulse }. A stretch is named 'low.<column>' or '<column>.<step>'
// The stone is arithmetic on fixed noise (the same slab every time, gray by construction); every color is a ramp of the window's sheet
// (iron-art.js). It knows no server number: the map (iron-map.js) hands it which stretches are lit.
// ════════════════════════════════════════════════════════════════════════
import { ROAD_RULES } from '../../../data/roads.js';
import { piece, ramp } from './iron-art.js';

export const PLACE = Object.freeze({ w: 700, h: 456, hearth: 116, base: 368, road: 76, pick: 44 });
const AW = PLACE.w / 2, AH = PLACE.h / 2;
/** Where the columns stand: a Road each, an attribute each. */
export const ROAD_X = Object.freeze([262, 420, 578]);
export const STAT_X = Object.freeze([256, 337, 418, 499, 580, 658]);
/** Each step's height over its Road, in STEPS order, and each rank's place up an attribute. */
export const UP = Object.freeze([-50, -68, -86, -120, -154, -172, -190, -224, -258, -276, -294, -330]);
export const rankY = (k) => 334 - 17 * k;

// ── THE NOISE ───────────────────────────────────────────────────────────
const hash = (a, b) => { let n = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
function noise(x, y) {
  const X = Math.floor(x), Y = Math.floor(y), f = x - X, g = y - Y, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  return (hash(X, Y) * (1 - u) + hash(X + 1, Y) * u) * (1 - v) + (hash(X, Y + 1) * (1 - u) + hash(X + 1, Y + 1) * u) * v;
}

// ── THE CUT ─────────────────────────────────────────────────────────────
/* A channel from the slab inward: a worn lip, then a wall, then the bed. Light falls from above and a little left, so the near bank is a deep face in
   shadow and the far one a narrower face that catches it. In art px. */
const LIP = 2.6, NEAR = 3.4, FAR = 2.4, GLOW = 13;
const wallOf = (bank) => (bank < 0 ? NEAR : FAR);

/* every stretch of a map: the low channel's, column by column, then each column's own, step by step */
function stretches(kind) {
  const hearth = kind === 'hearth', xs = hearth ? STAT_X : ROAD_X, y = PLACE.base, out = [];
  xs.forEach((x, i) => { const from = i ? xs[i - 1] : PLACE.hearth + 62; out.push({ id: 'low.' + i, pts: [[from, y], [(from + x) / 2, y - 1], [x, y]], hw: 5 }); });
  xs.forEach((x, i) => {
    const stops = hearth ? Array.from({ length: ROAD_RULES.hearthMax }, (_, k) => rankY(k)) : UP.map((up) => y + up);
    stops.forEach((to, k) => out.push({ id: i + '.' + k, pts: [[x, k ? stops[k - 1] : y - (hearth ? 20 : 40)], [x, to]], hw: hearth ? 4 : 5.2 }));
  });
  return out;
}

/* a stretch as cells: how far each art pixel lies from the bed's edge, how far along it is, and which bank it is on */
function carve(s) {
  const P = s.pts.map(([x, y]) => [x / 2, y / 2]), line = [];
  const push = (x, y) => { const l = line[line.length - 1]; line.push([x, y, l ? l[2] + Math.hypot(x - l[0], y - l[1]) : 0]); };
  const straight = (a, b) => { const n = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 2)); for (let i = 0; i <= n; i++) push(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n); };
  for (let i = 0; i < P.length - 1; i++) straight(P[i], P[i + 1]);
  const near = new Map(), seed = P[0][0] * 3 + P[0][1];
  for (const [x, y, along] of line) {
    const w = s.hw + 1.5 + (noise(along * 0.16 + seed, 3) - 0.5) * 0.8, R = w + GLOW;
    for (let Y = Math.max(0, Math.floor(y - R)); Y <= Math.min(AH - 1, y + R); Y++) for (let X = Math.max(0, Math.floor(x - R)); X <= Math.min(AW - 1, x + R); X++) {
      const dx = X + 0.5 - x, dy = Y + 0.5 - y, d = Math.hypot(dx, dy) - w, k = Y * AW + X, was = near.get(k);
      if (!was || d < was[0]) near.set(k, [d, along, dx * 0.4 + dy < 0 ? -1 : 1, w]);
    }
  }
  const cells = [], glow = [];
  for (const [k, [d, along, bank, w]] of near) {
    if (d < LIP) cells.push([k, Math.max(0, (d + w) / Math.max(1, w - wallOf(bank))), along, bank, d]);
    if (d >= 0) glow.push([k, 1 - d / GLOW, along]);
  }
  return { id: s.id, cells, glow, len: line[line.length - 1][2] || 1 };
}

// ── THE SLAB ────────────────────────────────────────────────────────────
/* worn flagstones, with the hearth's arch cut into them ring after ring */
const RINGS = Object.freeze([[74, 80], [128, 134], [190, 196], [252, 258]]);
let SLAB = null;
function slab() {
  if (SLAB) return SLAB;
  const q = new Uint8ClampedArray(AW * AH * 4), courses = [], hx = PLACE.hearth / 2, hy = AH - 20;
  for (let y = -6, i = 0; y < AH; i++) { const h = 24 + Math.floor(hash(i, 1) * 12); courses.push([y, y + h, i]); y += h; }
  const stoneAt = (X, Y) => {
    const c = courses.find((r) => Y < r[1]);
    for (let a = -Math.floor(hash(c[2], 7) * 40), j = 0; ; j++) { const w = 34 + Math.floor(hash(c[2] * 31 + j, 3) * 34); if (X < a + w) return [c[2] * 31 + j, X - a, Y - c[0], w, c[1] - c[0]]; a += w; }
  };
  const ringAt = (X, Y) => {
    const D = Math.hypot((X - hx) * 0.94, Y - hy);
    for (const R of RINGS.flat()) { if (Math.abs(D - R) < 0.6) return 1; if (D - R > -1.7 && D - R <= -0.6) return 2; }
    for (const [a, b] of RINGS) if (D > a && D < b) { const g = (Math.atan2(hy - Y, X - hx) * a) / 11; if (Math.abs(g - Math.round(g)) < 0.055) return 1; }
    return 0;
  };
  for (let Y = 0; Y < AH; Y++) for (let X = 0; X < AW; X++) {
    const [id, u, v, w, h] = stoneAt(X, Y), e = ringAt(X, Y), m = Math.min(X, Y, AW - 1 - X, AH - 1 - Y), k = (Y * AW + X) * 4;
    let L = 36 + hash(id, 11) * 7 + (noise(X * 0.09, Y * 0.09) - 0.5) * 7 + (hash(X, Y) - 0.5) * 3;
    if (hash(X >> 1, Y + 400) < 0.012) L -= 6;
    if (u === 0 || v === 0) L = 14; else if (u === 1 || v === 1) L += 4; else if (u === w - 1 || v === h - 1) L -= 4;
    if (e === 1) L -= 10; else if (e === 2) L += 6;
    if (m === 0) L = 6; else if (m === 1) L = (X < Y) === (X < AW - Y) ? 40 : 34; else if (m === 2) L = 15; else if (m < 9) L -= (9 - m) * 0.7;
    q[k] = L * 0.98; q[k + 1] = L * 1.03; q[k + 2] = L * 1.09; q[k + 3] = 255;
  }
  return (SLAB = q);
}

/* the cut itself, and the crust of a channel gone cold: basalt plates parted by cracks */
function cut(q, s) {
  for (const [k, , along, bank, d] of s.cells) {
    const i = k * 4, g = hash(k, 2), nick = noise(along * 0.42 + d * 0.5, bank * 7 + 30);
    let v;
    if (d > 1.2) { if (g < 0.12) continue; v = bank < 0 ? q[i] * 0.72 : q[i] + 13 + (nick > 0.66 ? 8 : 0); }
    else if (d > 0.1) v = bank < 0 ? 7 : nick < 0.13 ? 58 : 84 + g * 10;
    else if (d > -wallOf(bank)) { const f = -d / wallOf(bank); v = bank < 0 ? 13 + f * 12 + (nick > 0.62 ? 5 : 0) + g * 3 : 58 - f * 26 + (nick > 0.62 ? 7 : 0) + g * 4; }
    else {
      const X = k % AW, Y = (k / AW) | 0;
      v = Math.abs(noise(X * 0.3 + 7, Y * 0.3) - 0.5) < 0.045 ? 6 : 19 + noise(X * 0.45, Y * 0.45 + 40) * 13 + g * 3;
      if (bank < 0 && d > -NEAR - 2) v *= 0.45; else if (bank < 0 && d > -NEAR - 3.2) v *= 0.72;
    }
    q[i] = v; q[i + 1] = v * 1.02; q[i + 2] = v * 1.07;
  }
}

const STONES = {};
/**
 * The cut stone of the map `kind`. `paint(g, s, T)`: `s.lit(id)` 0..1 how much of a stretch is full, `s.open(id)` whether the next point can
 * open it, `s.pulse` { at: { id: how far along the way it starts }, pos } or null; `T` the slow clock.
 */
export function stoneOf(kind) {
  if (STONES[kind]) return STONES[kind];
  const all = stretches(kind).map(carve), cold = slab().slice();
  for (const s of all) cut(cold, s);
  return (STONES[kind] = {
    lengths: Object.fromEntries(all.map((s) => [s.id, s.len])),
    /* the way the heat of a spent point runs from the hearth to step `k` of column `i` */
    wayTo: (i, k) => Array.from({ length: i + 1 }, (_, n) => 'low.' + n).concat(Array.from({ length: k + 1 }, (_, n) => i + '.' + n)),
    paint: (g, s, T) => paint(g, all, cold, s, T),
  });
}

function paint(g, all, cold, s, T) {
  const im = g.createImageData(AW, AH), q = im.data, hot = ramp('lava'), at = s.pulse ? s.pulse.at : {}, pos = s.pulse ? s.pulse.pos : 0;
  q.set(cold);
  const list = all.map((c) => [c, s.lit(c.id), s.open(c.id)]);
  /* a little heat on the stone: the fire is down in the cut, so it lights the far edge and hardly reaches the face of the wall */
  for (const [c, f] of list) if (f) for (const [k, near, along] of c.glow) {
    if (along > f * c.len) continue;
    const i = k * 4, e = at[c.id] !== undefined ? Math.exp(-(((pos - at[c.id] - along) / 16) ** 2)) : 0, a = near ** 4 * (0.2 + e * 0.85) * (0.8 + q[i] / 110);
    q[i] += 132 * a; q[i + 1] += 50 * a; q[i + 2] += 13 * a;
  }
  for (const [c, f, open] of list) {
    if (!f && !open) continue;
    for (const [k, u, along, bank, d] of c.cells) {
      const i = k * 4, wall = wallOf(bank);
      if (d > 1.2) continue;
      if (along > f * c.len) {
        /* next to open: heat in the cracks of the crust */
        if (!open || d > -wall) continue;
        const X = k % AW, Y = (k / AW) | 0, crack = Math.abs(noise(X * 0.3 + 7, Y * 0.3) - 0.5);
        if (crack < 0.1) { const h = (1 - crack / 0.1) * (0.72 + 0.28 * Math.sin(T * 0.13 + along * 0.09)); q[i] = 40 + h * 150; q[i + 1] = 16 + h * 46; q[i + 2] = 10 + h * 8; } else { q[i] += 9; q[i + 1] += 1; }
        continue;
      }
      const z = at[c.id] !== undefined ? pos - at[c.id] - along : null, e = z === null ? 0 : Math.exp(-((z / (z < 0 ? 5 : 20)) ** 2)), flicker = 0.82 + noise(along * 0.2 - T * 0.12, 3) * 0.36;
      if (d > -wall) {
        const h = Math.max(0, -d / wall), w = (d > 0.1 ? (bank < 0 ? 0 : 0.8) : bank < 0 ? 0.05 + h * h * 0.36 : 0.2 + h * 0.34) * flicker * (1 + e * 0.9);
        q[i] = q[i] * 0.7 + 178 * w; q[i + 1] = q[i + 1] * 0.66 + 64 * w; q[i + 2] = q[i + 2] * 0.62 + 17 * w;
        continue;
      }
      const n = noise(along * 0.24 - T * 0.16, u * bank * 1.5 + 20) * 0.62 + noise(along * 0.6 - T * 0.26, u * bank * 3 + 50) * 0.38;
      let v = (1 - u) * 4 + n * 4.4 - 0.7;
      if (n < 0.34 && u > 0.4) v = Math.min(v, 1.1);
      if (bank < 0 && d > -wall - 1.1) v = Math.min(v, 0.9);
      const ink = hot[Math.max(0, Math.min(7, Math.floor(v + e * 4.6)))];
      q[i] = ink[0]; q[i + 1] = ink[1]; q[i + 2] = ink[2];
    }
  }
  g.putImageData(im, 0, 0);
  for (const [x, y, st] of s.seats) piece(g, 'seat' + st, Math.round(x / 2) - 40, Math.round(y / 2) - 40);
  for (const [x, y, st] of s.basins) piece(g, st === 2 ? (Math.floor(T * 0.2 + x) % 2 ? 'basin3' : 'basin2') : 'basin' + st, Math.round(x / 2) - 4, Math.round(y / 2) - 4);
}
