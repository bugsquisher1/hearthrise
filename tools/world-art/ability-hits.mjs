#!/usr/bin/env node
// tools/world-art/ability-hits.mjs - EACH ABILITY'S OWN HIT, DRAWN BY RULE (2026-12-27, no generation).
//
// 46 abilities shared nine hit effects, so an Anvil Drop, a Lunge and a Topple all landed in one burst. Here each draws what its icon shows
// (assets/icons-bundle/pixel/abilities), so the bar and the field name one thing alike. The nine drawings that were shared stay with the ability they were
// drawn for (src/data/hunt-vfx.js HIT_FX).
//   SEEN THROUGH   a pack of eight takes an area ability at once, so its hit is small or low (nothing over a monster's face for more than a frame or two),
//                  and every hit is over in half a second. A blow on one target may be larger.
//   A HIT IS SHAPE THEN COLOR: steel for blades, bone and gold for weight, brown for ground, torch for fire, frost for ice, leaf and venom for plants.
//   Hard pixels, palette colors, a dark outline on every solid piece, so it reads on snow and on ash. Sparks are single pixels with no outline.
//
//   node tools/world-art/ability-hits.mjs [--check]     then: node tools/world-art/build.mjs --set vfx
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createImage } from './png.mjs';
import { packed, thinned } from './import-weapon-fx-2026-12-24.mjs';
import { isMain } from '../../tests/_is-main.mjs';

const DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'art', 'world', 'vfx');
const ORDER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const N = 64, C = 32, DRAWN = 'tools/world-art/ability-hits.mjs';
/* one letter a palette color (art/world/palette.json) */
const INK = Object.freeze({ k: '#17141a', d: '#4a4d54', i: '#6e727a', s: '#969aa1', S: '#c4ccd2', w: '#e6dcbc', W: '#c9bfa0', g: '#c49a5c', G: '#ffd36a', y: '#e8c547', o: '#f2a03a', O: '#a8743a', n: '#7a4f26', N: '#4a2e18',
  r: '#c23a2a', R: '#8e1f1f', c: '#5e1a1f', b: '#4fa8e8', B: '#a8e4ff', q: '#2b4a6a', v: '#7ccf4a', l: '#73944c', L: '#3d6234', D: '#2c4a2c', e: '#8a6440', E: '#553a26', t: '#aaa49a', T: '#6a6865', a: '#4f4e52' });
const RGB = Object.fromEntries(Object.entries(INK).map(([k, h]) => [k, [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))]));
const TAU = Math.PI * 2, rad = (a) => (a * Math.PI) / 180;
const spot = (i) => { const v = Math.sin(i * 127.1 + 3.7) * 43758.5453; return v - Math.floor(v); };   // the i-th of a fixed scatter, 0 to 1

/** One frame: solid pieces, outlined together, then loose sparks. (0, 0) is the middle of the struck body; y grows downward. */
class Frame {
  constructor() { this.solid = new Map(); this.loose = new Map(); this.haze = 16; }   // haze: how many of 16 pixels a cloud keeps, so what stands in it shows through
  put(x, y, ink, loose = false) { x = Math.round(x) + C; y = Math.round(y) + C; if (ink && x > 0 && y > 0 && x < N - 1 && y < N - 1) (loose ? this.loose : this.solid).set(y * N + x, ink); return this; }
  spark(x, y, ink) { return this.put(x, y, ink, true); }
  /** A straight stroke, `w0` wide at its start and `w1` at its end; `inks` across it, the lit side first. */
  bar(x0, y0, x1, y1, w0, w1, inks) {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2) || 1, h = Math.hypot(x1 - x0, y1 - y0) || 1, sx = -(y1 - y0) / h, sy = (x1 - x0) / h, up = sy > 0 || (sy === 0 && sx > 0) ? -1 : 1;
    for (let i = 0; i <= n; i++) { const k = i / n, w = w0 + (w1 - w0) * k; for (let j = 0; j < Math.max(1, w * 2); j++) { const u = w <= 1 ? 0 : j / (w * 2 - 1) - 0.5; this.put(x0 + (x1 - x0) * k + sx * u * (w - 1) * -up, y0 + (y1 - y0) * k + sy * u * (w - 1) * -up, inks[Math.min(inks.length - 1, Math.floor((u + 0.5) * inks.length * 0.999))]); } }
    return this;
  }
  /** A stroke thin at both ends and `w` wide in its middle, from `k0` to `k1` of its way. */
  slash(x0, y0, x1, y1, w, inks, k0 = 0, k1 = 1, bow = 0) {
    const h = Math.hypot(x1 - x0, y1 - y0), sx = -(y1 - y0) / h, sy = (x1 - x0) / h, n = Math.ceil(h * 2);
    for (let i = 0; i <= n; i++) {
      const k = i / n; if (k < k0 || k > k1) continue;
      const q = (k - k0) / Math.max(0.01, k1 - k0), f = Math.max(0.8, w * Math.sin(Math.PI * Math.min(1, 0.08 + q * 0.9))), b = bow * Math.sin(Math.PI * k);
      for (let j = 0; j < f * 2; j++) { const u = j / 2 - f / 2; this.put(x0 + (x1 - x0) * k + sx * (u + b), y0 + (y1 - y0) * k + sy * (u + b), inks[Math.min(inks.length - 1, Math.floor((j / (f * 2)) * inks.length))]); }
    }
    return this;
  }
  /** An arc of an ellipse from angle a0 to a1 (degrees), fattest at `fat` of the way; `inks` from its outer edge in. */
  arc(cx, cy, rx, ry, a0, a1, w, inks, fat = 0.5) {
    for (let a = Math.min(a0, a1); a <= Math.max(a0, a1); a += 1) {
      const k = (a - a0) / (a1 - a0 || 1), f = Math.max(1, w * Math.sin(Math.PI * (k < fat ? (k / fat) * 0.5 : 0.5 + ((k - fat) / (1 - fat)) * 0.5)));
      for (let j = 0; j < f; j += 0.5) this.put(cx + Math.cos(rad(a)) * (rx - j), cy + Math.sin(rad(a)) * (ry - j * (ry / rx)), inks[Math.min(inks.length - 1, Math.floor((j / Math.max(1, w)) * inks.length))]);
    }
    return this;
  }
  /** A filled shape by its corners; `ink(x, y)` or one letter. */
  shape(pts, ink) {
    const ys = pts.map((p) => p[1]), f = typeof ink === 'function' ? ink : () => ink;
    for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) {
      const xs = [];
      pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; if ((p[1] <= y && q[1] > y) || (q[1] <= y && p[1] > y)) xs.push(p[0] + ((y - p[1]) / (q[1] - p[1])) * (q[0] - p[0])); });
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.round(xs[i]); x <= Math.round(xs[i + 1]); x++) this.put(x, y, f(x, y));
    }
    return this;
  }
  disc(cx, cy, r, inks, ry = r) { for (let y = -Math.ceil(ry); y <= ry; y++) for (let x = -Math.ceil(r); x <= r; x++) { const d = Math.hypot(x / r, y / ry); if (d <= 1.04) this.put(cx + x, cy + y, inks[Math.min(inks.length - 1, Math.floor(d * inks.length * 0.98))]); } return this; }
  /** A ball lit from the upper left: `inks` from its lit side to its far edge. */
  ball(cx, cy, r, inks, ry = r) { for (let y = -Math.ceil(ry); y <= ry; y++) for (let x = -Math.ceil(r); x <= r; x++) if (Math.hypot(x / r, y / ry) <= 1.04) this.put(cx + x, cy + y, inks[Math.min(inks.length - 1, Math.floor((Math.hypot(x / r + 0.45, y / ry + 0.5) / 1.6) * inks.length))]); return this; }
  /** A star of `n` points: the long ones at `r`, the notches at `r * deep`. */
  star(cx, cy, r, n, deep, turn, inks) {
    for (let y = -Math.ceil(r); y <= r; y++) for (let x = -Math.ceil(r); x <= r; x++) {
      const d = Math.hypot(x, y), u = (((Math.atan2(y, x) - rad(turn)) / TAU) * n % 1 + 1) % 1, k = Math.abs(u - 0.5) * 2, edge = r * (deep + (1 - deep) * k * k);
      if (d <= edge) this.put(cx + x, cy + y, inks[Math.min(inks.length - 1, Math.floor((d / edge) * inks.length * 0.98))]);
    }
    return this;
  }
  /** A small drawing by rows of letters, its middle at (cx, cy); `swap` recolors it, `flip` mirrors it. */
  stamp(rows, cx, cy, swap = {}, flip = false) {
    const w = rows[0].length, x0 = Math.round(cx - (w - 1) / 2), y0 = Math.round(cy - (rows.length - 1) / 2);
    rows.forEach((line, y) => [...line].forEach((c, x) => { if (c !== '.') this.put(x0 + (flip ? w - 1 - x : x), y0 + y, swap[c] || c); }));
    return this;
  }
  /** `n` sparks thrown from (cx, cy), `far` px out, inside `from`..`to` degrees, sinking by `drop`. */
  sparks(n, cx, cy, far, inks, seed = 0, from = 0, to = 360, drop = 0) {
    for (let i = 0; i < n; i++) { const a = rad(from + (to - from) * ((i + 0.2 + 0.6 * spot(i + seed)) / n)), r = far * (0.65 + 0.5 * spot(i * 3 + seed + 1)); this.spark(cx + Math.cos(a) * r, cy + Math.sin(a) * r + drop * (0.6 + spot(i + 9)), inks[i % inks.length]); }
    return this;
  }
  image() {
    const im = createImage(N, N), dot = (i, ink) => im.data.set([...RGB[ink], 255], i * 4);
    for (const i of this.solid.keys()) for (const o of [1, -1, N, -N]) if (!this.solid.has(i + o)) dot(i + o, 'k');
    for (const [i, ink] of this.loose) if (!this.solid.has(i)) dot(i, ink);
    for (const [i, ink] of this.solid) dot(i, ink);
    if (this.haze < 16) for (let i = 0; i < N * N; i++) if (ORDER[((i / N | 0) % 4) * 4 + (i % N) % 4] >= this.haze) im.data.fill(0, i * 4, i * 4 + 4);
    return im;
  }
}

/* the inks a piece goes through as it cools */
const STEEL = ['w', 'S', 's', 'i'], ICE = ['w', 'B', 'b', 'q'], HOT = ['w', 'G', 'o', 'r'], GOLD = ['w', 'G', 'y', 'O'], BLOOD = ['r', 'R', 'c'];
const FLAME = Object.freeze([['...o..', '..oo..', '.oGo.o', '.oGGoo', 'oGwGGo', 'oGwwGr', '.rGGr.'], ['..o...', '..oo.o', 'o.oGo.', 'ooGGo.', 'oGGwGo', 'rGwwGo', '.rGGr.'], ['......', '..o...', '..oo..', '.oGo..', '.oGGo.', '.rGGr.', '..rr..'], ['......', '......', '...r..', '..rr..', '..ror.', '..rr..', '......']]);
const DROP = Object.freeze(['.r.', '.r.', 'rwr', 'rrR', '.R.']);
const LEAFLET = Object.freeze(['..vv', '.vwl', 'vvlL', 'lL..']);
const flames = (f, at, k) => at.forEach(([x, y, d = 0]) => { const s = k - d; if (s >= 0 && s < 6) f.stamp(FLAME[[2, 0, 1, 0, 2, 3][s]], x, y); });
/** An icicle or a rock standing on the ground at (x, foot), `tall` high and `wide` across its base, leaning `lean`. */
const spike = (f, x, foot, tall, wide, lean, inks) => { if (tall >= 2) f.shape([[x - wide / 2, foot], [x + lean, foot - tall], [x + wide / 2, foot]], (px, py) => { const mid = x + lean * ((foot - py) / tall); return px < mid - 0.4 ? inks[0] : px < mid + 0.8 ? inks[1] : inks[2]; }); };
/** An arrow by its point, flying at `a` degrees, `long` px. */
function arrow(f, x, y, a, long, head = ['w', 'S', 's'], shaft = ['e', 'E'], fletch = 'r') {
  const c = Math.cos(rad(a)), s = Math.sin(rad(a)), at = (u, v) => [x - c * u - s * v, y - s * u + c * v];
  f.bar(...at(long, 0), ...at(4, 0), 2, 2, shaft);
  for (const u of [0, 1.5, 3]) if (long > 8) { f.put(...at(long - u, 2), fletch); f.put(...at(long - u, -2), fletch); }
  f.shape([at(0, 0), at(6, -3), at(5, 0), at(6, 3)], (px, py) => ((px - x) * -s + (py - y) * c < 0 ? head[0] : head[1]));
}
const make = (n, draw, out = 1) => () => thinned(Array.from({ length: n }, (_, k) => { const f = new Frame(); draw(f, k); return f.image(); }), out);
/* the i-th of a list, its last for any later */
const at = (list, k) => list[Math.min(k, list.length - 1)];

/* THE HITS. A row: [its frames, its fps, what it shows]. */
export const ABILITY_HITS = Object.freeze({
  // ---- Sword and Shield
  fx_hit_flame_strike: [make(6, (f, k) => {
    const a1 = at([30, -60, -110, -120], k), a0 = at([80, 75, 40, -10, -60], k);
    if (k < 5) f.arc(-4, 4, 20, 22, a0, a1, at([4, 8, 7, 5, 3], k), k < 3 ? HOT : ['G', 'o', 'r', 'R'], 0.65);
    flames(f, [[13, 4, 1], [15, -6, 1], [8, -16, 2]], k); f.sparks(7, 6, -4, 6 + k * 4, ['G', 'o', 'r'], 4, -120, 40, -k);
  }), 15, 'Flame Strike: a sword of fire swung upward, tongues of flame left along its way.'],
  fx_hit_rime_strike: [make(6, (f, k) => {
    if (k < 4) f.slash(-14, -20, 10, 14, at([3, 6, 4, 2], k), ICE, at([0, 0, 0.35, 0.65], k), at([0.55, 1, 1, 1], k), -5);
    const h = at([0, 5, 12, 14, 11, 7], k); if (k) { spike(f, 9, 17, h, 6, 2, ['w', 'B', 'b']); spike(f, 3, 17, h * 0.65, 5, -2, ['B', 'b', 'q']); spike(f, 15, 17, h * 0.6, 5, 3, ['B', 'b', 'q']); }
    f.sparks(6, 8, 8, 5 + k * 3, ['w', 'B', 'b'], 7, 180, 360, k);
  }), 15, 'Rime Strike: a cold blade comes down and ice stands up where it lands.'],
  fx_hit_shield_throw: [make(6, (f, k) => {
    if (k < 4) f.star(0, 0, at([9, 16, 14, 9], k), 8, at([0.45, 0.35, 0.3, 0.25], k), k * 11, k < 2 ? ['w', 'w', 'G', 'y'] : ['w', 'G', 'O']);
    if (k > 0) f.arc(0, 0, 9 + k * 3, 6 + k * 2, 0, 360, k < 3 ? 2 : 1, k < 3 ? ['w', 'S'] : ['s', 'i']); f.sparks(9, 0, 0, 10 + k * 3, ['w', 'r', 'S', 'G'], 12, 0, 360, k);
  }), 14, 'Shield Throw: the rim rings on what it strikes (the shield in the air is drawn by src/hunt-view/big-moves.js).'],
  fx_hit_give_it_back: [make(6, (f, k) => {
    const r = at([5, 11, 16, 20, 22, 23], k), w = at([5, 5, 4, 3, 2, 1], k), corner = (i) => [Math.cos(rad(22.5 + i * 45)) * r, Math.sin(rad(22.5 + i * 45)) * r];
    for (let i = 0; i < 8; i++) if (k < 4 || i % 2 === k % 2) f.bar(...corner(i), ...corner(i + 1), w, w, k < 3 ? ['w', 'G', 'r'] : ['y', 'O', 'R']);
    for (let i = 0; i < 8; i++) if (k > 0 && k < 5) { const a = rad(i * 45), p = r + 2, q = r + at([0, 8, 7, 5, 3], k); f.bar(Math.cos(a) * p, Math.sin(a) * p, Math.cos(a) * q, Math.sin(a) * q, 3, 1, k < 3 ? ['w', 'G'] : ['y', 'O']); }
    if (k < 2) f.disc(0, 0, 4 - k, ['w', 'G']);
  }), 14, 'Give It Back: eight sides of gold break outward with every blow the shield took.'],
  fx_hit_frost_slam: [make(6, (f, k) => {
    const h = at([4, 13, 16, 15, 10, 5], k), foot = 15;
    [[-13, 0.55, -4, 5], [-6, 0.85, -2, 6], [7, 0.9, 2, 6], [14, 0.6, 4, 5]].forEach(([x, t, lean, w], i) => spike(f, x, foot + (i % 3 ? 1 : 0), h * t, w, lean, i % 2 ? ['w', 'B', 'b'] : ['B', 'b', 'q']));
    f.arc(0, foot + 1, 19, 5, 10, 170, k < 3 ? 2 : 1, ['w', 'B']); f.sparks(7, 0, foot - 4, 8 + k * 3, ['w', 'B', 'b'], 3, 190, 350, k);
  }), 14, 'Frost Slam: ice bursts out of the ground round the feet.'],
  // ---- Sword
  fx_hit_lunge: [make(5, (f, k) => {
    const tip = at([4, 14, 16, 16, 16], k), tail = at([-22, -16, -6, 4, 10], k);
    f.shape([[tail, -at([2, 3, 2, 1, 0], k)], [tip - 8, -at([2, 3, 2, 1, 1], k)], [tip + 3, 0], [tip - 8, at([2, 3, 2, 1, 1], k)], [tail, at([2, 3, 2, 1, 0], k)]], (x, y) => (y < 0 ? 'w' : y < 1 ? 'S' : 's'));
    if (k > 0 && k < 4) { const r = at([0, 9, 7, 4], k); f.bar(15, -r, 15, r, 1, 1, ['w']); f.bar(15 - r * 0.6, -r * 0.6, 15 + r * 0.6, r * 0.6, 1, 1, ['G']); f.bar(15 - r * 0.6, r * 0.6, 15 + r * 0.6, -r * 0.6, 1, 1, ['G']); f.disc(15, 0, 2, ['w', 'w']); }
    if (k < 3) for (const y of [-8, 8]) f.bar(tail - 2, y, tail + 12, y * 0.7, 1, 1, ['S']);
    f.sparks(6, 15, 0, 5 + k * 3, ['w', 'G'], 5, -60, 60);
  }), 15, 'Lunge: a straight thrust that ends in one bright point.'],
  fx_hit_kindled_edge: [make(6, (f, k) => {
    if (k < 4) f.slash(-17, 15, 17, -17, at([3, 5, 3, 2], k), k < 2 ? ['w', 'G', 'o'] : ['G', 'o', 'r'], at([0, 0, 0.2, 0.5], k), at([0.6, 1, 1, 1], k));
    flames(f, [[-11, 5, 0], [-3, -3, 1], [5, -11, 1], [13, -19, 2]], k - 1); f.sparks(5, 0, -4, 6 + k * 3, ['G', 'o'], 21, 200, 340, -k);
  }), 15, 'Kindled Edge: one cut upward, its line taking fire from end to end.'],
  fx_hit_reprisal: [make(6, (f, k) => {
    if (k < 4) f.arc(-6, 2, 19, 19, at([80, 78, 30, -20], k), at([20, -80, -88, -90], k), at([3, 6, 5, 3], k), ['w', 'S', 'r', 'R'], 0.6);
    [[8, 8], [13, -1], [9, -11]].forEach(([x, y], i) => { const s = k - 1 - i * 0.5; if (s >= 0 && k < 6) f.stamp(DROP, x - s * 4.5, y - s * 2.4 + s * s * 0.5); });
    f.sparks(6, 8, 0, 5 + k * 2.5, ['r', 'R', 'S'], 31, -90, 90);
  }), 14, 'Reprisal: a cut with a red edge, the blood drawn back toward the blade.'],
  fx_hit_press_on: [make(6, (f, k) => {
    for (let i = 0; i < 3; i++) { const x = -19 + i * 9 + k * 3.4, on = k >= i && k < i + 4, h = 9 - Math.abs(1 - i); if (on) { const inks = k - i < 2 ? ['w', 'G', 'y'] : ['y', 'O', 'n']; f.bar(x - 6, -h, x + 2, 0, 2, 4, inks); f.bar(x - 6, h, x + 2, 0, 2, 4, inks); } }
    if (k > 2 && k < 5) f.bar(19, -10 + k, 19, 10 - k, 2, 2, ['w', 'S']); f.sparks(5, 16, 0, 4 + k * 2, ['w', 'G'], 8, -70, 70);
  }), 15, 'Press On: three gold points drive forward, one after another.'],
  fx_hit_rimed_edge: [make(6, (f, k) => {
    if (k < 4) f.slash(17, 14, -17, -14, at([3, 5, 3, 2], k), ['w', 'B', 'b'], at([0, 0, 0.2, 0.5], k), at([0.6, 1, 1, 1], k), 3);
    [[12, 5, 0], [4, -2, 1], [-4, -7, 1], [-12, -12, 2]].forEach(([x, y, d], i) => { const s = k - 1 - d, t = at([4, 9, 9, 7, 4], s); if (s >= 0 && s < 5) f.shape([[x - 2.5, y + 1], [x + 2 + (i % 2), y - t], [x + 3, y + 2]], (px) => (px < x + 0.5 ? 'w' : px < x + 2 ? 'B' : 'b')); });
    f.sparks(6, 0, 2, 7 + k * 3, ['w', 'B', 'b'], 14, 20, 160, k);
  }), 15, 'Rimed Edge: a cut that grows a row of ice along its line.'],
  fx_hit_half_moon: [make(5, (f, k) => {
    f.arc(0, 8, 22, 22, at([-172, -172, -150, -110, -70], k), at([-120, -30, -8, -8, -8], k), at([4, 7, 6, 4, 2], k), k < 3 ? STEEL : ['S', 's', 'i'], 0.7);
    if (k > 0 && k < 4) f.arc(0, 8, 13, 13, at([0, -160, -130, -90], k), at([0, -50, -25, -20], k), 1, ['s']); f.sparks(4, 16, -4, 3 + k * 3, ['w', 'S'], 2, -60, 50);
  }), 14, 'Half Moon: a wide half circle of steel passes over the head.'],
  // ---- Warhammer
  fx_hit_sweeping_blow: [make(6, (f, k) => {
    f.arc(0, 4, 23, 9, at([200, 190, 130, 80, 40, 10], k), at([120, 20, -20, -40, -50, -50], k), at([4, 8, 8, 6, 4, 2], k), k < 3 ? ['w', 'W', 'g', 'O'] : ['W', 'g', 'O', 'n'], 0.75);
    if (k > 0 && k < 4) f.star(at([0, 15, 19, 20], k), 5, at([0, 7, 8, 5], k), 4, 0.25, 45, ['w', 'G']); f.sparks(6, 12, 8, 4 + k * 3, ['g', 'e', 'w'], 17, -40, 120, k);
  }), 15, 'Sweeping Blow: the hammer goes round low and flat, heavy at its front.'],
  fx_hit_sunder_armor: [make(7, (f, k) => {
    const P = ['..SSS......SSS..', '.wSSSS....SSSss.', 'wSSSSSSSSSSSSSss', 'wSSSSSSSSSSSSSss', 'wSSSsSSSSSSsSSss', '.SSSSssssssSSss.', '.wSSSSSSSSSSSss.', '..SSSSSSSSSSss..', '..wSSSssssSSss..', '..SSSSSSSSSsss..', '..wSSSSSSSSsss..', '.SSSssssssssssi.', '.ssssssssssiiii.'];
    const cut = [8, 7, 8, 9, 8, 7, 6, 7, 8, 9, 8, 7, 8], gap = at([0, 0, 1, 3, 5, 7, 9], k), fall = at([0, 0, 0, 1, 3, 6, 10], k), dim = k > 4 ? { w: 's', S: 's', s: 'i' } : {};
    if (k === 1) f.star(0, 0, 20, 8, 0.45, 12, ['w', 'G', 'y']);
    f.stamp(P.map((l, y) => l.slice(0, cut[y]).padEnd(16, '.')), -gap, fall, dim); f.stamp(P.map((l, y) => '.'.repeat(cut[y]) + l.slice(cut[y])), gap, fall * 0.7, dim);
    if (k > 0 && k < 3) cut.forEach((x, y) => f.put(x - 8, y - 6, 'G').put(x - 7, y - 6, 'w')); f.sparks(8, 0, 0, 8 + k * 3, ['S', 'G', 's'], 6, 0, 360, k * 1.5);
  }), 14, 'Sunder Armor: a breastplate cracks down the middle and falls in two.'],
  fx_hit_anvil_drop: [make(7, (f, k) => {
    const A = ['...wwwwwwwwwwwwwww.', 'wwSSSSSSSSSSSSSSSs.', '.wSSSSSSSSSSSSSSSs.', '..sSSSSSSSSSSSssi..', '....sssssssssii....', '......SSSssi.......', '......SSSssi.......', '.....SSSSsssi......', '....SSSSSssssi.....', '...wSSSSSSssssi....', '...ssssssssiiii....'], y = at([-22, -8, 6, 3, 6, 6, 6], k);
    if (k < 2) for (const x of [-7, 0, 7]) f.bar(x, y - 14, x, y - 8, 1, 1, ['s']);
    if (k > 1 && k < 6) for (const s of [-1, 1]) f.ball(s * (10 + (k - 1) * 3.4), 13 - (k > 3 ? 1 : 0), at([0, 0, 3, 4, 3, 2], k), ['w', 'W', 'g', 'e'], at([0, 0, 2, 3, 2, 1], k));
    f.stamp(A, 0, y, k > 5 ? { w: 's', S: 's', s: 'i' } : {}); if (k > 1) f.sparks(9, 0, 10, 11 + (k - 2) * 4, ['w', 'G', 'o'], 11, 195, 345, k);
  }), 14, 'Anvil Drop: an anvil falls on the target and throws up dust.'],
  fx_hit_quake_line: [make(6, (f, k) => {
    [[-13, 0.5, 6], [-5, 0.75, 7], [5, 1, 8], [13, 0.6, 6]].forEach(([x, t, w], i) => { const h = at([3, 12, 17, 15, 9, 4], k - (i >> 1)) || 0; if (k >= i >> 1) spike(f, x, 16, h * t, w, 2, ['g', 'e', 'E']); });
    f.bar(-18, 17, at([-6, 10, 18], k), 17, 1, 2, k < 3 ? ['G', 'o'] : ['O', 'n']);
    [[-9, 3], [1, 5], [9, 4]].forEach(([x, v], i) => { if (k > 0) f.disc(x + (i - 1) * k * 2, 4 - v * k + k * k * 1.3, 1, ['e']); }); f.sparks(6, 0, 12, 6 + k * 3, ['g', 'e', 'W'], 19, 200, 340, k);
  }), 14, 'Quake Line: the ground breaks into brown stone teeth.'],
  fx_hit_topple: [make(7, (f, k) => {
    const S5 = ['...w...', '...G...', 'wGGGGGy', '.GGGGy.', '.GGyGy.', '.G...y.'], r = at([7, 13, 17, 20, 22, 23, 24], k);
    if (k < 6) f.arc(0, 13, r, r * 0.32, 0, 360, k < 3 ? 3 : 1, k < 3 ? ['w', 'W', 'g'] : ['g', 'e']);
    if (k < 3) for (const s of [-1, 1]) for (const [u, v] of [[8, -2], [5, -7]]) f.bar(s * (r - 4), 10 + v * 0.5, s * (r - 4 + u), 10 + v, 3, 1, ['W', 'g']);
    for (let i = 0; i < 3; i++) { const a = rad(i * 120 + k * 42); if (k > 0) f.stamp(S5, Math.cos(a) * 15, -16 + Math.sin(a) * 4); } f.sparks(6, 0, 10, 8 + k * 3, ['W', 'g', 'e'], 47, 195, 345, k);
  }), 14, 'Topple: the ground jumps under the target and stars go round over its head (the hero and the maul are drawn by src/hunt-view/big-moves.js).'],
  fx_hit_stagger: [make(6, (f, k) => {
    for (const [r0, d] of [[6, 0], [6, 2]]) { const s = k - d; if (s >= 0 && s < 5) { const r = r0 + s * 4.5; for (let i = 0; i < 18; i++) { const p = (j) => { const a = rad(j * 20), q = r + (j % 2 ? -2 : 2); return [Math.cos(a) * q, Math.sin(a) * q * 0.8]; }; if (s < 3 || i % 3) f.bar(...p(i), ...p(i + 1), s < 2 ? 2 : 1, s < 2 ? 2 : 1, at([['w', 'S'], ['w', 'S'], ['S'], ['s'], ['i']], s)); } } }
    if (k < 2) f.star(0, 0, 7 + k * 2, 5, 0.4, -90, ['w', 'w', 'G']);
  }), 14, 'Stagger: two jagged rings of shock go out through the body.'],
  // ---- Dual Axes
  fx_hit_rend: [make(6, (f, k) => {
    for (let i = 0; i < 3; i++) { const s = k - i * 0.5, x = -9 + i * 9, y = -2 + i * 2; if (s >= 0) f.slash(x + 6, y - 15, x - 7, y + 14, at([3, 5, 5, 4, 3, 2], Math.floor(s)), k < 2 ? ['w', 'r', 'R'] : BLOOD, at([0, 0, 0, 0.2, 0.45, 0.65], Math.floor(s)), at([0.6, 1, 1, 1, 1, 1], Math.floor(s))); }
    if (k > 1) for (const [x, v] of [[-14, 1], [-4, 1.6], [6, 1.2]]) f.put(x, 12 + (k - 2) * v * 1.4, 'r').put(x, 13 + (k - 2) * v * 1.4, 'R');
  }), 14, 'Rend: three red claw marks torn down through the body.'],
  fx_hit_gash: [make(6, (f, k) => {
    const turn = at([0, 40, 70, 85, 92, 96], k), w = at([4, 7, 6, 5, 3, 2], k), span = at([50, 105, 105, 85, 60, 40], k), r = at([12, 15, 16, 17, 18, 19], k);
    for (const h of [0, 180]) f.arc(0, 0, r, r * 0.9, turn + h - span / 2, turn + h + span / 2, w, k < 2 ? ['w', 'r', 'R'] : BLOOD, 0.6);
    f.sparks(6, 0, 0, 6 + k * 4, ['r', 'R'], 26, 0, 360, k);
  }), 15, 'Gash: two curved red cuts turn round each other.'],
  fx_hit_harrow: [make(6, (f, k) => {
    const x = at([12, 8, 3, -4, -8, -11], k), w = at([3, 5, 5, 4, 2, 1], k), i = k < 3 ? STEEL : ['S', 's', 'i'];
    f.arc(-x, 0, 14, 15, 118, 242, w, i); f.arc(x, 0, 14, 15, -62, 62, w, i);
    if (k > 1 && k < 5) f.star(0, 0, at([0, 0, 8, 6, 3], k), 4, 0.2, 0, ['w', 'w', 'S']); f.sparks(4, 0, 0, 4 + k * 3, ['w', 'S', 'r'], 13, 60, 420);
  }), 15, 'Harrow: two axe cuts close from both sides and pass through each other.'],
  fx_hit_red_harvest: [make(7, (f, k) => {
    if (k < 5) f.arc(-2, 8, 23, 23, at([-170, -165, -140, -90, -50], k), at([-120, -25, 10, 20, 22], k), at([5, 9, 9, 6, 3], k), k < 2 ? ['w', 'r', 'r', 'R'] : ['r', 'r', 'R', 'c'], 0.6);
    [[-12, 0], [0, 1], [11, 0.5]].forEach(([x, d]) => { const s = k - 1 - d; if (s >= 0) f.stamp(DROP, x * (1 - s * 0.12), 10 - s * 5.4); });
  }), 14, 'Red Harvest: a broad red cut, the blood rising out of it.'],
  fx_hit_butchers_cut: [make(6, (f, k) => {
    const K = ['..............ee', '...........eeEE.', 'kSSSSSSSSSeEE...', 'wSSSSSSSSSsk....', 'wSSSkSSSSsik....', 'wSSSSSSSSsik....', 'wSSSSSSSsiik....', 'wwwwwwwwwwwk....'], y = at([-18, -5, 0, -1, -5, -11], k);
    if (k > 0) f.slash(-17, 5, 13, 9, at([0, 3, 5, 5, 4, 2], k), ['r', 'R', 'c'], 0, 1); if (k < 5) f.stamp(K, 0, y, k > 3 ? { w: 's', S: 's', s: 'i' } : {});
    if (k > 1) for (const [x, v] of [[-12, 1], [-3, 2], [6, 1.4]]) f.put(x, 9 + (k - 2) * v, 'r').put(x, 10 + (k - 2) * v, 'R'); f.sparks(6, -2, 5, 6 + k * 3, ['r', 'R'], 41, 190, 350, k * 2);
  }), 14, 'Butcher’s Cut: a cleaver chops down and leaves one deep wound.'],
  fx_hit_windrow: [make(6, (f, k) => {
    f.slash(-22, 9, 22, 6, at([3, 5, 5, 3, 2, 1], k), k < 3 ? ['w', 'S', 'r'] : ['S', 's', 'R'], at([0, 0, 0.3, 0.6, 0.8, 0.9], k), at([0.5, 0.95, 1, 1, 1, 1], k), -3);
    [[-13, 0], [-5, 0], [4, 1], [12, 1]].forEach(([x, d], i) => { const s = k - d; if (s >= 0 && s < 5) { const a = (i - 1.5) * 9 * s, y = 2 - s * 4 + s * s * 0.9, c = Math.sin(rad(a)), q = Math.cos(rad(a)); f.bar(x + s * 2, y + 6, x + s * 2 + c * 7, y + 6 - q * 7, 1, 1, ['g']); f.disc(x + s * 2 + c * 9, y + 6 - q * 9, 1.5, ['G', 'y']); } });
  }), 14, 'Windrow: a low level cut that throws up the stalks it mows.'],
  // ---- Bow
  fx_hit_precision_shot: [make(6, (f, k) => {
    const r = at([19, 13, 9, 11, 14, 17], k), i = k < 3 ? ['w', 'G'] : ['y', 'O'];
    for (const q of [0, 90, 180, 270]) { f.arc(0, 0, r, r, q + 18, q + 72, k < 4 ? 2 : 1, i); f.bar(Math.cos(rad(q)) * (r - 3), Math.sin(rad(q)) * (r - 3), Math.cos(rad(q)) * (r + 3), Math.sin(rad(q)) * (r + 3), 1, 1, [i[0]]); }
    if (k > 0) arrow(f, at([0, -3, 3, 2, 2, 2], k), 0, 0, 20, ['w', 'S']); if (k === 2) f.star(3, 0, 6, 4, 0.2, 0, ['w', 'w']);
  }), 15, 'Precision Shot: a ring closes on the mark and the arrow stands in its center.'],
  fx_hit_raking_shot: [make(5, (f, k) => {
    const p = at([-8, 8, 20, 26, 30], k); if (k < 3) arrow(f, p, -p * 0.55, -29, 18, ['w', 'S'], ['e', 'E'], 'w');
    for (const [o, d] of [[-6, 0], [6, 1]]) { const s = k - d; if (s >= 0) f.slash(-20 + o, 11 + o, 16 + o, -9 + o, at([1, 2, 2, 1], s), ['w', 'S'], at([0, 0.1, 0.4, 0.7], s), at([0.4, 0.9, 1, 1], s)); }
    f.sparks(7, 2, 0, 4 + k * 4, ['G', 'y', 'w'], 23, -80, 40);
  }), 15, 'Raking Shot: the arrow passes clean through and leaves its streaks.'],
  fx_hit_barbed_arrow: [make(6, (f, k) => {
    const d = at([-8, 2, 1, 0, -1, -2], k), a = -40, c = Math.cos(rad(a)), s = Math.sin(rad(a)), q = (u, v) => [d * c + c * u - s * v, d * s + s * u + c * v];
    f.bar(...q(-22, 0), ...q(-3, 0), 2, 2, ['e', 'E']); f.shape([q(8, 0), q(-2, -7), q(-1, -2), q(-6, -6), q(-3, 0), q(-6, 6), q(-1, 2), q(-2, 7)], (x, y) => ((x - d * c) * -s + (y - d * s) * c < 0 ? 'w' : 's'));
    if (k > 0) [[9, 2], [2, 8], [13, -5]].forEach(([x, y], i) => f.stamp(DROP, x + k * (i - 0.4), y + (k - 1) * 2 + (i === 1 ? k : 0))); if (k > 0) f.sparks(5, 4, -3, 5 + k * 3, ['r', 'R'], 29, -90, 60, k);
  }), 14, 'Barbed Arrow: a hooked head stays in and the wound runs.'],
  fx_hit_arrowfall: [make(6, (f, k) => {
    [[-11, 13, 0], [1, 16, 1], [11, 12, 2]].forEach(([x, y, d]) => { const s = k - d; if (s < 0) return; const yy = s === 0 ? y - 16 : y; arrow(f, x, yy, 90, 17, ['w', 'S'], ['e', 'E'], 'r'); if (s === 1) { f.bar(x - 5, y + 1, x + 5, y + 1, 1, 1, ['g']); f.sparks(4, x, y, 6, ['g', 'W'], x + 50, 200, 340); } if (s === 0) f.bar(x, yy - 26, x, yy - 20, 1, 1, ['S']); });
  }), 14, 'Arrowfall: three arrows come down out of the sky and stand in the ground.'],
  fx_hit_rime_volley: [make(6, (f, k) => {
    const r = at([4, 10, 14, 15, 15, 16], k), inks = k < 3 ? ['w', 'B'] : ['B', 'b'];
    for (let i = 0; i < 6; i++) { const a = rad(i * 60 + 30), p = (u, v) => [Math.cos(a) * u - Math.sin(a) * v, Math.sin(a) * u + Math.cos(a) * v], from = at([0, 0, 0, 4, 8, 11], k); f.bar(...p(from, 0), ...p(r, 0), 2, 1, inks); if (k > 0 && k < 5) { f.bar(...p(r * 0.6, 0), ...p(r * 0.85, 4), 1, 1, [inks[0]]); f.bar(...p(r * 0.6, 0), ...p(r * 0.85, -4), 1, 1, [inks[0]]); } }
    if (k < 2) arrow(f, 1, 1, 45, 17, ['w', 'B'], ['e', 'E'], 'B'); f.sparks(6, 0, 0, 8 + k * 3, ['w', 'B', 'b'], 33, 0, 360, k);
  }), 14, 'Rime Volley: a flake of frost opens round the arrow’s point.'],
  fx_hit_all_together: [make(7, (f, k) => {
    const four = [[-1, -1, ['w', 'S', 's']], [1, -1, ['w', 'G', 'y']], [1, 1, ['w', 'B', 'b']], [-1, 1, ['w', 'v', 'L']]], near = at([18, 9, 1, 5, 10, 15, 19], k), far = at([26, 22, 15, 25, 26, 26, 26], k), w = at([4, 5, 5, 7, 5, 3, 2], k);
    for (const [x, y, i] of four) f.slash(x * far, y * far * 0.8, x * near, y * near * 0.8, w, k < 5 ? i : i.slice(1));
    if (k > 1 && k < 5) f.star(0, 0, at([0, 0, 10, 13, 8], k), 8, 0.35, 0, k < 4 ? ['w', 'w', 'w', 'G'] : ['w', 'G']); if (k > 2) f.sparks(12, 0, 0, 12 + (k - 3) * 4, ['S', 'G', 'B', 'v'], 9);
  }), 15, 'All Together: four strikes of four colors meet in one point and burst.'],
  // ---- Crossbow
  fx_hit_siege_bolt: [make(6, (f, k) => {
    if (k > 0 && k < 3) f.star(2, 0, at([0, 17, 21], k), 9, 0.45, k * 7, ['w', 'G', 'o']);
    if (k > 2 && k < 5) for (let i = 0; i < 9; i++) { const a = rad(i * 40 + 21), r = 8 + k * 2; f.bar(2 + Math.cos(a) * r, Math.sin(a) * r, 2 + Math.cos(a) * (r + 9 - k), Math.sin(a) * (r + 9 - k), 3, 1, ['o', 'O']); }
    if (k < 4) { const x = at([-6, 2, 4, 4], k); f.bar(x - 22, 0, x - 6, 0, 4, 4, ['e', 'e', 'E']); f.shape([[x + 3, 0], [x - 8, -5], [x - 6, 0], [x - 8, 5]], (_, y) => (y < 0 ? 'w' : 's')); }
    for (let i = 0; i < 6; i++) if (k > 1) { const a = rad(i * 60 + 20), r = 9 + k * 3; f.disc(2 + Math.cos(a) * r, Math.sin(a) * r + (k - 2) * 1.6, 1.4, ['S', 'i']); }
  }), 15, 'Siege Bolt: a thick bolt breaks through and throws iron scraps.'],
  fx_hit_skewer: [make(6, (f, k) => {
    const x = at([-12, 6, 18, 22, 22, 22], k), t = at([-26, -20, -12, -4, 6, 14], k);
    for (const [cx, d] of [[-7, 1], [7, 2]]) { const s = k - d; if (s >= 0 && s < 4) f.arc(cx, 0, 2 + s, 6 + s * 2.6, 0, 360, 1, [at(['w', 'S', 's', 'i'], s)]); }
    f.bar(t, 0, x - 5, 0, 3, 3, ['e', 'e', 'E']); f.shape([[x + 5, 0], [x - 5, -4], [x - 5, 4]], (_, y) => (y < 0 ? 'w' : 's')); f.sparks(5, x, 0, 3 + k * 2, ['w', 'r'], 15, -50, 50);
  }), 15, 'Skewer: one long bolt runs in at one side and out at the other.'],
  fx_hit_firepot: [make(7, (f, k) => {
    if (k === 0) f.disc(0, 2, 6, ['O', 'O', 'n']).bar(-3, -6, 3, -6, 3, 3, ['O', 'n']); else {
      if (k < 3) f.star(0, 4, at([0, 13, 11], k), 7, 0.55, -90, ['w', 'G', 'o']);
      for (let i = 0; i < 5; i++) { const a = rad(195 + i * 37), r = 8 + k * 4; if (k < 6) f.shape([[0, -2], [3, 1], [-2, 2]].map(([u, v]) => [Math.cos(a) * r + u, 2 + Math.sin(a) * r + v + k * k * 0.7]), i % 2 ? 'O' : 'n'); }
      flames(f, [[-12, 12, 0], [-4, 10, 0], [5, 11, 1], [13, 12, 0]], k - 1); f.bar(-17, 16, 17, 16, 1, 1, [k < 5 ? 'o' : 'R']);
    }
  }), 14, 'Firepot: the clay pot breaks and its fire runs along the ground.'],
  fx_hit_caltrops: [make(6, (f, k) => {
    const T = ['...w...', '...S...', '...S...', '..wSs..', '.wS.ss.', 'wS...ss'];
    [[-12, 12, 0], [0, 15, 1], [12, 11, 0]].forEach(([x, y, d]) => { const s = k - d; if (s >= 0) f.stamp(T, x, y - at([14, 4, 0, 2, 0], s), k === 5 ? { w: 's', S: 's', s: 'i' } : {}); if (s === 2) f.bar(x - 3, y - 5, x + 3, y - 5, 1, 1, ['w']).bar(x, y - 9, x, y - 2, 1, 1, ['w']); });
    f.sparks(5, 0, 12, 7 + k * 2, ['r', 'S'], 37, 200, 340, k);
  }), 13, 'Caltrops: three iron points drop, bounce and lie glinting underfoot.'],
  fx_hit_limepot: [make(7, (f, k) => {
    if (k === 0) f.disc(0, 2, 6, ['T', 'T', 'a']).bar(-3, -6, 3, -6, 3, 3, ['T', 'a']); else {
      const P = [[-10, 11, 6], [-3, 8, 7], [6, 9, 7], [12, 12, 5], [1, 13, 7]], big = at([0, 0.7, 0.95, 1, 1, 0.9, 0.8], k);
      for (const [x, y, r] of P) f.disc(x * (0.8 + k * 0.1), y + 1 - (k - 1) * 0.6, r * big, k < 3 ? ['w', 'w', 'v'] : ['w', 'v', 'l'], r * big * 0.7);
      f.haze = at([16, 15, 13, 10, 7, 5, 3], k); f.sparks(8, 0, 8, 12 + k * 3, ['w', 'v', 'l'], 24, 180, 360, k);
      if (k < 4) for (const s of [-1, 1]) f.shape([[s * (8 + k * 4), 12], [s * (12 + k * 4), 10], [s * (11 + k * 4), 15]], 'T');
    }
  }, 0), 13, 'Limepot: the pot breaks in a low, burning pale green powder.'],
  // ---- Chain Scythe
  fx_hit_full_circle: [make(5, (f, k) => {
    const t = at([190, 120, 60, 20, -10], k);
    f.arc(0, 2, 20, 11, t, t + at([90, 190, 170, 120, 70], k), at([3, 5, 5, 3, 2], k), k < 3 ? STEEL : ['s', 'i', 'd'], 0.25); f.sparks(5, 0, 2, 10 + k * 3, ['w', 'S', 'r'], 16);
  }), 14, 'Full Circle: a flat ring of steel goes round the body.'],
  fx_hit_far_hook: [make(6, (f, k) => {
    const H = ['wSSSSSSs....', '.ssssSSSs...', '......SSSs..', '.......wSSs.', '........SSs.', '........SSs.', '.......wSSs.', '.w.....SSs..', '.wS...wSSs..', '..wSSSSSs...', '...sSSss....'], x = at([10, 4, 0, -3, -7, -12], k);
    for (let i = 0; i < 6; i++) { const lx = x - 6 - i * 4; if (lx > -27) f.stamp(i % 2 ? ['sss'] : ['.S.', 'S.S', '.s.'], lx, -5 + (k < 2 ? Math.sin(i * 1.4 + k) * 3 : 0)); }
    f.stamp(H, x + 3, 0, k > 4 ? { w: 's', S: 's', s: 'i' } : {});
    if (k === 1 || k === 2) f.star(x - 1, 4, 7, 4, 0.22, 45, ['w', 'w', 'S']); f.sparks(6, x + 8, 2, 5 + k * 2, ['w', 'r'], 28, -80, 80);
  }), 14, 'Far Hook: a hook bites and the chain pulls it back.'],
  fx_hit_harvest_ring: [make(6, (f, k) => {
    const t = at([200, 150, 90, 40, 10, -10], k), E = ['.G.', 'GwG', '.G.', 'GyG', '.y.', '.O.'];
    f.arc(0, 6, 21, 9, t, t + at([90, 170, 160, 120, 80, 50], k), at([3, 5, 5, 4, 2, 1], k), k < 3 ? GOLD : ['G', 'y', 'O'], 0.25);
    [[-12, 0], [0, 1], [12, 0]].forEach(([x, d]) => { const s = k - d; if (s >= 1 && s < 6) f.stamp(E, x * (1 + s * 0.08), 6 - s * 6 + s * s * 0.6); });
  }), 14, 'Harvest Ring: a gold ring goes round and ears of wheat fly up.'],
  // ---- Wand
  fx_hit_ember_dart: [make(6, (f, k) => {
    if (k < 2) f.slash(-20 + k * 8, 14 - k * 6, 2 + k * 2, -1 - k, 5, ['w', 'G', 'o'], 0, 1); if (k > 0 && k < 4) f.disc(3, -2, at([0, 6, 5, 3], k), ['w', 'w', 'G', 'o']);
    if (k > 0) for (let i = 0; i < 7; i++) { const a = rad(-95 + i * 21), r0 = 5 + (k - 1) * 4, r1 = r0 + at([0, 8, 7, 5, 3, 2], k); f.bar(3 + Math.cos(a) * r0, -2 + Math.sin(a) * r0, 3 + Math.cos(a) * r1, -2 + Math.sin(a) * r1, 2, 1, k < 3 ? ['G', 'o'] : ['o', 'r']); } f.sparks(6, 3, -2, 8 + k * 4, ['G', 'o', 'r'], 43, -100, 40, k);
  }), 15, 'Ember Dart: a small dart of fire strikes and fans out behind the target.'],
  fx_hit_hailfall: [make(7, (f, k) => {
    [[-10, 10, 0, 4], [3, 14, 1, 5], [12, 9, 2, 4]].forEach(([x, y, d, r]) => { const s = k - d; if (s === 0) { f.ball(x - 3, y - 17, r, ['w', 'B', 'b', 'b']); f.bar(x - 6, y - 28, x - 5, y - 23, 1, 1, ['B']); } if (s === 1) f.ball(x, y - 2, r, ['w', 'B', 'b', 'b'], r - 1);
      if (s > 0 && s < 5) for (let i = 0; i < 4; i++) { const a = rad(200 + i * 47), q = s * 3.6; f.shape([[0, -2], [2, 1], [-1, 1]].map(([u, v]) => [x + Math.cos(a) * q + u, y + Math.sin(a) * q + v + s * s * 0.5]), i % 2 ? 'B' : 'b'); } });
  }), 14, 'Hailfall: three hailstones fall and break on the ground.'],
  fx_hit_ember_bed: [make(7, (f, k) => {
    for (let i = 0; i < 7; i++) f.disc(-15 + i * 5, 16 + (i % 2), 2, k < 5 ? ['G', 'o', 'r'] : ['r', 'R'], 1.5); flames(f, [[-13, 11, 0], [0, 9, 1], [12, 11, 0], [-6, 11, 2], [6, 11, 2]], k); f.sparks(5, 0, 8, 6 + k * 3, ['G', 'o'], 36, 215, 325, -k);
  }), 12, 'Ember Bed: coals glow underfoot and small flames stand on them.'],
  fx_hit_hoarfrost: [make(6, (f, k) => {
    [[0, 1, 5, 0], [-9, 0.62, 5, -4], [9, 0.68, 5, 4], [-15, 0.35, 4, -4], [15, 0.4, 4, 4]].forEach(([x, t, w, lean]) => { const h = at([5, 14, 20, 21, 21, 21], k) * t; if (k < 4) spike(f, x, 16, h, w, lean, ['w', 'B', 'b']); else for (let j = 0; j < 3; j++) f.shape([[-2, 1], [1, -2], [2, 2]].map(([u, v]) => [x + lean * (j / 2) + u + (k - 3) * (x / 7 + j - 1) * 1.6, 13 - (h * j) / 3 + v + (k - 4) * 2]), j % 2 ? 'B' : 'b'); });
    if (k === 2) f.star(0, -4, 5, 4, 0.2, 0, ['w', 'w']); f.sparks(7, 0, 4, 9 + k * 3, ['w', 'B'], 38, 180, 360, k * 1.5);
  }), 14, 'Hoarfrost: a cluster of crystal grows through the target and breaks.'],
  // ---- Staff
  fx_hit_nettle_field: [make(7, (f, k) => {
    [[-13, 0.7, 0, -1], [-4, 1, 0, 1], [5, 0.8, 1, -1], [13, 0.95, 0, 1]].forEach(([x, t, d, lean]) => {
      const s = k - d, h = at([5, 14, 21, 22, 21, 14, 7], s) * t, sway = (u) => x + lean * Math.sin(u * 0.16) * 2.4; if (s < 0) return;
      for (let u = 0; u <= h; u++) f.put(sway(u), 17 - u, u % 2 ? 'L' : 'l');
      for (let j = 0, u = 4; u < h - 1; u += 4, j++) f.stamp(LEAFLET, sway(u) + (j % 2 ? 3 : -3), 16 - u, {}, j % 2 === 0); f.stamp(['.v.', 'vwv', '.l.'], sway(h), 16 - h);
    });
    if (k > 1 && k < 6) f.sparks(8, 0, 4, 11 + k * 2, ['v', 'w'], 44, 190, 350);
  }), 13, 'Nettle Field: nettles shoot up round the legs and sting.'],
  // ---- the Ultimate Abilities of Deep Frost, Bloodletting and Reckoning
  fx_hit_white_out: [make(7, (f, k) => {
    const r = at([5, 11, 16, 19, 21, 23, 24], k), turn = k * 34;
    for (let i = 0; i < 3; i++) f.arc(0, 10, r, r * 0.42, turn + i * 120, turn + i * 120 + at([80, 85, 80, 70, 55, 40, 25], k), at([3, 4, 4, 3, 3, 2, 1], k), k < 4 ? ['w', 'B', 'b'] : ['B', 'b'], 0.7);
    if (k > 0 && k < 6) [[-10, -4, 0], [9, -9, 1], [1, 2, 2]].forEach(([x, y, d]) => { if (k >= d) f.stamp(['..w..', 'w.B.w', '.BwB.', 'w.B.w', '..w..'], x + (k - d) * 2, y - (k - d)); });
    f.sparks(9, 0, 6, 8 + k * 3, ['w', 'B'], 61, 170, 370, -k);
  }), 14, 'White Out: snow whirls round the legs and flakes blow past the face.'],
  fx_hit_bleed_them_dry: [make(7, (f, k) => {
    const c = at([13, 11, 8, 4, 0, 0, 0], k);
    if (k < 4) for (let i = 0; i < 6; i++) { const a = rad(i * 60 + 15 + k * 12), r1 = 8 + c, r0 = c; f.slash(Math.cos(a) * r1 * 1.2, Math.sin(a) * r1, Math.cos(a) * r0, Math.sin(a) * r0, 3.4, ['w', 'r', 'R'], 0, 1, 3); }
    if (k >= 3 && k < 6) f.ball(0, 0, at([0, 0, 0, 4, 7, 4], k), ['w', 'r', 'r', 'R', 'c']);
    if (k >= 4) [[-1, -0.7], [1, -0.8], [-0.6, 0.5], [0.7, 0.4], [0, -1.1]].forEach(([x, y], i) => { const s = k - 3; f.stamp(DROP, x * s * 6, y * s * 6 + s * s * 1.6, {}, i % 2 === 0); });
    f.sparks(6, 0, 0, k < 4 ? 22 - k * 5 : k * 4, ['r', 'R'], 67, 0, 360, k > 3 ? k * 2 : 0);
  }), 15, 'Bleed Them Dry: the blood is pulled in from all round and bursts.'],
  fx_hit_nothing_wasted: [make(7, (f, k) => {
    [[0, 1, 0], [-7, 0.6, 1], [7, 0.66, 1]].forEach(([x, t, d]) => { const h = at([12, 27, 32, 28, 18, 8, 0], k - d) * t; if (k >= d && h) spike(f, x, 16, h, at([5, 9, 10, 9, 7, 4, 0], k - d) * (0.5 + t / 2), x * 0.5, k < 4 ? ['w', 'w', 'v', 'l'] : ['w', 'v', 'l', 'L']); });
    if (k > 0) f.arc(0, 15, 5 + k * 3, (5 + k * 3) * 0.38, 0, 360, at([0, 4, 4, 3, 2, 2, 1], k), k < 4 ? ['w', 'v', 'l'] : ['v', 'l']);
    if (k > 1 && k < 6) [[-13, 0], [12, 1]].forEach(([x, d]) => { const s = k - 1 - d; if (s >= 0) f.stamp(['..v..', '..v..', 'vvwvv', '..v..', '..v..'], x, 6 - s * 5); });
    f.sparks(7, 0, 4, 7 + k * 3, ['G', 'w', 'v'], 71, 190, 350, -k * 1.5);
  }), 14, 'Nothing Wasted: the stored healing bursts up as light and spreads along the ground.'],
  // ---- the Ultimate Abilities of v0.3.58
  fx_hit_dead_weight: [make(7, (f, k) => {
    const L = [['.SSS.', 'SS.ss', 'Ss.ss', '.sii.'], ['wSs', 'S.s', 'S.i', 'ssi']], r = at([7, 12, 16, 18, 20, 21, 22], k), up = at([0, 6, 9, 7, 2, 0, 0], k);
    if (k < 5) for (const [x, y] of [[-1, 0.2], [1, 0.25], [-0.55, 0.5], [0.6, 0.48]]) f.slash(x * 4, 14 + y * 3, x * (8 + k * 4), 14 + y * (6 + k * 2), 2, k < 2 ? ['w', 'g', 'E'] : ['e', 'E']);
    for (let i = 0; i < 8; i++) { const a = rad(i * 45 + 20 + k * 6); f.stamp(L[i % 2], Math.cos(a) * r, 11 + Math.sin(a) * r * 0.36 - up * (i % 3 === 0 ? 1.2 : 0.7), k > 5 ? { w: 's', S: 's', s: 'i' } : {}); }
    if (k < 2) f.star(0, 12, 8 + k * 3, 6, 0.3, -90, ['w', 'w', 'G']); f.sparks(8, 0, 12, 7 + k * 3, ['W', 'g', 'e'], 83, 195, 345, k);
  }), 14, 'Dead Weight: the thrown enemy lands, the ground cracks and the chain jumps off it in a ring of links.'],
  // ---- the rest of the thirty Ultimate Abilities (Tyler's yes 2026-12-28)
  fx_hit_battering_ram: [make(6, (f, k) => {
    const x = at([-14, -2, 5, 6, 4, 1], k), inks = k < 4 ? ['w', 'G', 'r', 'R'] : ['y', 'O', 'R'];
    if (k < 5) f.shape([[x - 6, -13], [x + 3, -11], [x + 7, 0], [x + 3, 11], [x - 6, 13], [x - 3, 0]], (px, py) => inks[Math.min(inks.length - 1, Math.max(0, Math.floor((x + 7 - px) / 3)))]);
    if (k > 0) for (const s of [-1, 0, 1]) f.bar(x + 9 + k, s * (5 + k * 2), x + 14 + k * 2, s * (8 + k * 3), 2, 1, k < 3 ? ['w', 'G'] : ['g', 'O']);
    for (const y of [-7, 0, 7]) if (k < 3) f.bar(x - 20 + k * 3, y, x - 9, y, 1, 1, ['W']); f.sparks(6, 6, 12, 5 + k * 3, ['g', 'e'], 87, 180, 350, k);
  }), 15, 'Battering Ram: the shield drives in edge first and the air breaks before it.'],
  fx_hit_hammerfall: [make(7, (f, k) => {
    const r = at([4, 12, 17, 20, 22, 23, 24], k);
    for (let i = 0; i < 6; i++) { const a = rad(i * 60 + 12), c = Math.cos(a), q = Math.sin(a) * 0.38; f.bar(c * 3, 14 + q * 3, c * r * 0.6, 14 + q * r * 0.6 + (i % 2 ? 1 : -1), 3, 2, k < 3 ? ['w', 'G', 'o'] : ['o', 'n', 'N']); f.bar(c * r * 0.6, 14 + q * r * 0.6 + (i % 2 ? 1 : -1), c * r, 14 + q * r, 2, 1, k < 3 ? ['G', 'o'] : ['n', 'N']); }
    [[-14, 0.6], [-7, 1], [8, 0.9], [15, 0.55]].forEach(([x, t], i) => { const h = at([0, 9, 15, 13, 8, 4, 0], k) * t; f.shape([[x - 3, 14], [x - 2 + (i > 1 ? 2 : -2), 14 - h], [x + 3, 13 - h * 0.8], [x + 4, 14]], (px) => (px < x ? 'g' : px < x + 2 ? 'e' : 'E')); });
    f.sparks(9, 0, 10, 8 + k * 3, ['w', 'g', 'e'], 91, 195, 345, k * 1.6);
  }), 14, 'Hammerfall: the floor cracks open in six lines and its slabs tip up.'],
  fx_hit_straight_through: [make(6, (f, k) => {
    f.slash(-24, 1, 24, -1, at([3, 5, 4, 3, 2, 1], k), k < 3 ? ['w', 'w', 'G'] : ['w', 'y', 'O'], at([0, 0, 0.25, 0.5, 0.7, 0.85], k), at([0.55, 1, 1, 1, 1, 1], k));
    for (const [x, d] of [[-13, 0], [0, 1], [13, 2]]) { const s = k - d; if (s >= 0 && s < 4) f.arc(x, 0, 2 + s * 0.8, 5 + s * 3, 0, 360, s < 2 ? 2 : 1, s < 2 ? ['w', 'G'] : ['y', 'O']); }
    f.sparks(6, 14, 0, 4 + k * 3, ['w', 'G'], 95, -40, 40);
  }), 16, 'Straight Through: one line of light passes through the body and three rings open on it.'],
  fx_hit_short_fuse: [make(7, (f, k) => {
    if (k < 2) { f.bar(-9, -9, 2, 2, 2, 2, ['e', 'E']); f.star(-9 + k * 5, -10 + k * 5, 5, 4, 0.3, k * 30, ['w', 'G', 'o']); }
    if (k > 1 && k < 6) { f.star(0, 0, at([0, 0, 15, 17, 14, 9], k), 7, 0.5, k * 13, k < 4 ? ['w', 'G', 'o', 'r'] : ['o', 'r', 'R']); f.ball(0, 0, at([0, 0, 6, 4, 0, 0], k), ['w', 'w', 'G']); }
    if (k > 3) for (const [x, y] of [[-9, -5], [8, -7], [1, 7]]) f.disc(x * (1 + (k - 4) * 0.25), y - (k - 4) * 2, at([0, 0, 0, 0, 4, 3, 2], k), ['T', 'a']); f.sparks(8, 0, 0, k < 2 ? 4 : 10 + k * 3, ['G', 'o', 'r'], 99, 0, 360, k);
  }), 16, 'Short Fuse: the fuse spits down the arrow, then it bursts.'],
  fx_hit_sentry_turret: [make(5, (f, k) => {
    for (const [y, d] of [[-7, 0], [0, 1], [7, 0]]) { const s = k - d; if (s < 0) continue; const x = at([-6, 4, 6, 6, 6], s); if (s < 4) { f.bar(x - 13, y, x - 3, y, 2, 2, ['e', 'E']); f.shape([[x + 3, y], [x - 4, y - 3], [x - 4, y + 3]], (_, py) => (py < y ? 'w' : 's')); } if (s === 1) f.star(x + 3, y, 6, 4, 0.25, 45, ['w', 'G']); }
    f.sparks(6, 9, 0, 3 + k * 3, ['w', 'S'], 103, -60, 60);
  }), 15, 'Sentry Turret: three short bolts land in a row, one above another.'],
  fx_hit_powder_keg: [make(7, (f, k) => {
    if (k < 6) for (let i = 0; i < 8; i++) { const a = rad(i * 45 + 10 + k * 5), r = at([3, 9, 13, 16, 18, 19], k); f.disc(Math.cos(a) * r, 3 + Math.sin(a) * r * 0.75, at([5, 6, 5, 4, 3, 2], k), k < 2 ? ['w', 'G', 'o'] : k < 4 ? ['G', 'o', 'r'] : ['a', 'd']); }
    if (k < 2) f.ball(0, 3, 8 + k * 2, ['w', 'w', 'G', 'o']);
    if (k > 0) for (let i = 0; i < 5; i++) { const a = rad(205 + i * 33), r = 7 + k * 4, x = Math.cos(a) * r, y = 2 + Math.sin(a) * r + k * k * 0.6, t = rad(i * 50 + k * 40); f.bar(x - Math.cos(t) * 4, y - Math.sin(t) * 4, x + Math.cos(t) * 4, y + Math.sin(t) * 4, 3, 3, ['g', 'O', 'n']); }
    f.sparks(8, 0, 4, 12 + k * 3, ['G', 'o'], 107, 0, 360, k);
  }), 15, 'Powder Keg: fire rolls outward in a ring and the staves fly.'],
  fx_hit_bowled_over: [make(6, (f, k) => {
    const x = at([-15, -3, 7, 13, 17, 20], k), r = at([7, 8, 7, 6, 4, 3], k); if (k < 5) f.ball(x, 7 - at([0, 3, 4, 2, 0], k), r, ['w', 'T', 'a', 'd'], r - 2);
    if (k > 0 && k < 5) f.star(x - r, 4, at([0, 9, 10, 7, 4], k), 5, 0.3, k * 20, ['w', 'G', 'y']);
    for (const [y, l] of [[2, 10], [8, 14], [13, 9]]) if (k < 4) f.bar(x - r - l, y, x - r - 3, y, 1, 1, ['W']); f.sparks(7, 0, 13, 6 + k * 3, ['g', 'e', 'T'], 111, 190, 350, k * 1.4);
  }), 15, 'Bowled Over: a heavy stone rolls through the legs and on.'],
  fx_hit_dont_let_go: [make(6, (f, k) => {
    const p = at([-16, -4, 3, 3, 1, -2], k); f.bar(p - 22, 10, p - 5, 1, 3, 3, ['g', 'e', 'E']); f.shape([[p + 7, -5], [p - 6, -3], [p - 3, 1], [p - 2, 6]], (px, py) => (py < 0 ? 'w' : 's'));
    if (k > 0 && k < 5) for (let i = 0; i < 3; i++) { const q = 6 + i * 5 + k * 2; f.arc(p + 2, -2, q, q, -75, 20, i ? 1 : 2, k < 3 ? ['w', 'S'] : ['s', 'i']); }
    f.sparks(7, p - 6, 14, 5 + k * 3, ['g', 'e', 'W'], 115, 150, 260, k);
  }), 15, 'Don’t Let Go: the spear point drives in and pushes on, dust behind it.'],
  fx_hit_tear_loose: [make(7, (f, k) => {
    const out = k > 2 ? (k - 2) * 5 : 0; if (k < 6) for (const [x, y, a] of [[-6, -5, 40], [6, -6, 140], [0, 7, 270]]) { const c = Math.cos(rad(a)), s = Math.sin(rad(a)), t = k === 0 ? 7 : out; f.bar(x - c * (15 + t), y - s * (15 + t), x - c * (3 + t), y - s * (3 + t), 2, 2, ['e', 'E']); f.shape([[x + c * 3 - c * t, y + s * 3 - s * t], [x - c * (4 + t) - s * 4, y - s * (4 + t) + c * 4], [x - c * (4 + t) + s * 4, y - s * (4 + t) - c * 4]], (px, py) => ((px - x) * -s + (py - y) * c < 0 ? 'w' : 's')); }
    if (k === 3) f.star(0, 0, 11, 6, 0.3, 0, ['w', 'r']); if (k > 2) f.sparks(9, 0, 0, 4 + (k - 2) * 5, ['r', 'R', 'w'], 119, 0, 360, k);
  }), 15, 'Tear Loose: three javelins stand in the body, then rip out the way they came.'],
  fx_hit_scarecrow: [make(7, (f, k) => {
    for (let i = 0; i < 9; i++) { const a = rad(i * 40 + k * 14), r = at([3, 9, 14, 17, 20, 22, 23], k), x = Math.cos(a) * r, y = Math.sin(a) * r * 0.8 + k * k * 0.2, t = rad(i * 70 + k * 55), l = i % 3 ? 4 : 6; if (k < 6 || i % 2) f.bar(x - Math.cos(t) * l, y - Math.sin(t) * l, x + Math.cos(t) * l, y + Math.sin(t) * l, 2, 1, k < 4 ? ['w', 'G', 'y'] : ['y', 'g', 'O']); }
    if (k < 3) f.star(0, 0, 9 + k * 3, 6, 0.3, k * 15, ['w', 'G', 'y']); if (k > 0 && k < 5) f.stamp(['OO..OO', 'OnO.OO', '.OOOO.', 'OOnOO.', '.OO.OO'], (k - 2) * 5, -8 - k * 2);
  }), 14, 'Scarecrow: straw and a scrap of sacking burst out in every direction.'],
  fx_hit_crossed_out: [make(6, (f, k) => {
    f.slash(-17, -14, 17, 13, at([3, 6, 6, 5, 3, 2], k), k < 2 ? ['r', 'R', 'k'] : ['R', 'c', 'k'], 0, at([0.7, 1, 1, 1, 1, 1], k), 2);
    if (k > 0) f.slash(16, -13, -16, 14, at([0, 4, 6, 5, 3, 2], k), k < 3 ? ['r', 'R', 'k'] : ['R', 'c', 'k'], 0, at([0, 0.7, 1, 1, 1, 1], k), -2);
    for (const [x, y] of [[-9, 9], [2, 7], [11, 12]]) if (k > 1) f.bar(x, y, x, y + (k - 1) * 2, 2, 1, ['R', 'c']); f.sparks(7, 0, 0, 7 + k * 3, ['r', 'k', 'R'], 123, 0, 360, k);
  }), 15, 'Crossed Out: two strokes of red ink cross the name out and run.'],
  fx_hit_loose_binding: [make(7, (f, k) => {
    const PAGE = [['.WWWW', 'wwkkW', 'wwwwW', 'wkkkW', 'wwww.'], ['..Ww.', '.WwkW', 'WwwwW', 'wkwW.', '.ww..'], ['ww...', 'WwWww', '.wkkW', '..www']];
    for (let i = 0; i < 7; i++) { const a = rad(i * 51 - k * 24), r = at([4, 10, 15, 18, 20, 22, 23], k); if (k < 6 || i % 2) f.stamp(PAGE[(i + k) % 3], Math.cos(a) * r, Math.sin(a) * r * 0.75 - k, {}, i % 2 === 0); }
    if (k < 4) f.arc(0, 2, 7 + k * 4, 5 + k * 3, k * 40, k * 40 + 250, at([4, 4, 3, 2], k), ['k', 'c', 'R']); f.sparks(6, 0, 0, 6 + k * 3, ['k', 'R'], 127, 0, 360, k);
  }), 14, 'Loose Binding: torn pages whirl round a turn of dark ink.'],
  fx_hit_living_flame: [make(7, (f, k) => {
    flames(f, [[-10, 9, 0], [9, 10, 0], [-4, 2, 1], [5, -1, 1], [0, -9, 2]], k); if (k < 5) f.arc(0, 4, 13, 15, 100 + k * 50, 190 + k * 60, at([3, 5, 5, 3, 2], k), k < 3 ? HOT : ['o', 'r', 'R'], 0.7);
    f.sparks(8, 0, 2, 7 + k * 3, ['w', 'G', 'o'], 131, 200, 340, -k * 1.8);
  }), 14, 'Living Flame: fire climbs the body in a turn and leaps off the top.'],
});

export const hitsOf = (id) => { const [frames, fps, notes] = ABILITY_HITS[id]; return packed(id, frames(), { sits: 'mid', fps, loop: false, drawn: DRAWN, notes, middle: [C, C] }); };

if (isMain(import.meta.url)) {
  const check = process.argv.includes('--check'), drift = [];
  for (const id of Object.keys(ABILITY_HITS)) {
    const m = hitsOf(id), png = join(DIR, id + '.png'), json = join(DIR, id + '.json');
    if (!check) { writeFileSync(png, m.png); writeFileSync(json, m.json); continue; }
    let same = false;
    try { same = readFileSync(json, 'utf8').replace(/\r\n/g, '\n') === m.json && Buffer.compare(readFileSync(png), m.png) === 0; } catch { same = false; }
    if (!same) drift.push(id);
  }
  if (drift.length) { console.error('ability-hits: differs from a fresh drawing: ' + drift.join(', ')); process.exit(1); }
  console.log('ability-hits: ' + Object.keys(ABILITY_HITS).length + ' effects ' + (check ? 'match' : 'written'));
}
