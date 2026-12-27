// ════════════════════════════════════════════════════════════════════════
// src/world/core/ground-paint.js — A TOWN'S GROUND, PAINTED PIXEL BY PIXEL FROM A FEW DRAWN TEXTURES.
//
// Tyler 2026-12-25: "an intentional road network", "avoid obvious repeating textures and abrupt borders between terrain types". Wang tiles meet on
// one line and repeat every tile; here each pixel asks how far inside each surface it is and the surface's own drawing decides the edge:
//   cobble   lies STONE BY STONE: a stone is laid whole or not at all, by where its middle falls, so a street frays out in single stones
//   grass    grows over the dirt clump by clump (its light clumps reach further than its dark ones) and shades the dirt under its edge
//   water    has a cut bank, wet gravel along it and a shallow margin where the river's stones show
// Broad slow noise shifts each surface a shade up or down in patches, so a texture never reads as a repeat.
// Buildings stand IN the ground: a dark footing along their walls and one cast shadow down-right (shadows.js SHEAR's light).
//
// PURE: typed arrays in, typed arrays out; the same pixels for the same plan in every browser. No DOM, no G.
//   surface(indexed, w, h, pal)  a texture made ready: its shades by rank and, for stones, which stone each pixel belongs to
//   createGroundPainter({ plan, surfaces, pal, water, keep, w, h, T })  -> { paint(x0, y0, size, out), steps(...) }   out: Uint32Array, 0xAABBGGRR;
//     steps is paint in short slices (a generator). A tile `keep` names, and all outside plan.area, stays clear: the map's own tiles show there
// ════════════════════════════════════════════════════════════════════════

import { hash, noise, rounded, softAt, waterDepth } from './ground-edge.js';

const STEP = 8;   // px between two looks at the fields; between them they are straight lines

const lumOf = (rgb) => 0.3 * (rgb & 255) + 0.59 * ((rgb >> 8) & 255) + 0.11 * ((rgb >> 16) & 255);

/**
 * A drawn texture made ready. `stones`: it is laid stone by stone; `joint`: the luminance under which a pixel is the joint between two.
 * @returns {{w: number, h: number, px: Uint8Array, lum: Float32Array, stone: Int32Array|null, mid: Float32Array|null}}
 */
export function surface(px, w, h, pal, { stones = false, joint = 60 } = {}) {
  const n = w * h, lum = new Float32Array(n);
  let mean = 0;
  for (let i = 0; i < n; i++) mean += lum[i] = lumOf(pal[px[i]]);
  mean /= n;
  for (let i = 0; i < n; i++) lum[i] -= mean;
  if (!stones) return { w, h, px, lum, stone: null, mid: null };
  /* every bright run of pixels is a stone; a joint's pixel goes with the stone nearest to it, so a stone keeps its own dark edge */
  const stone = new Int32Array(n).fill(-1), mids = [], line = new Int32Array(n);
  let head = 0, tail = 0;
  for (let s = 0; s < n; s++) {
    if (stone[s] !== -1 || lum[s] + mean < joint) continue;
    const id = mids.length / 2, sx = s % w, sy = (s / w) | 0, from = tail;
    let mx = 0, my = 0;
    const off = [0, 0];
    stone[s] = id; line[tail++] = s;
    for (let q = from; q < tail; q++) {
      const i = line[q], x = i % w, y = (i / w) | 0;
      off[0] = x - sx; off[1] = y - sy;
      if (off[0] > w / 2) off[0] -= w; else if (off[0] < -w / 2) off[0] += w;
      if (off[1] > h / 2) off[1] -= h; else if (off[1] < -h / 2) off[1] += h;
      mx += off[0]; my += off[1];
      for (const j of [y * w + (x + 1) % w, y * w + (x + w - 1) % w, ((y + 1) % h) * w + x, ((y + h - 1) % h) * w + x]) {
        if (stone[j] === -1 && lum[j] + mean >= joint) { stone[j] = id; line[tail++] = j; }
      }
    }
    mids.push(sx + mx / (tail - from), sy + my / (tail - from));
  }
  for (; head < tail; head++) {
    const i = line[head], x = i % w, y = (i / w) | 0;
    for (const j of [y * w + (x + 1) % w, y * w + (x + w - 1) % w, ((y + 1) % h) * w + x, ((y + h - 1) % h) * w + x]) if (stone[j] === -1) { stone[j] = stone[i]; line[tail++] = j; }
  }
  return { w, h, px, lum, stone, mid: Float32Array.from(mids) };
}

/** Every palette entry's neighbor: the entry nearest to its color scaled by `k` (and warmed by `warm`). */
export function shift(pal, k, warm = 0, only = null) {
  return Uint8Array.from(pal, (c) => {
    const r = Math.min(255, (c & 255) * k + warm), g = Math.min(255, ((c >> 8) & 255) * k + warm / 3), b = Math.max(0, ((c >> 16) & 255) * k - warm);
    let best = 0, near = Infinity;
    for (let i = 0; i < pal.length; i++) {
      if (only && !only.includes(i)) continue;
      const q = pal[i], d = ((q & 255) - r) ** 2 + (((q >> 8) & 255) - g) ** 2 + (((q >> 16) & 255) - b) ** 2;
      if (d < near) { near = d; best = i; }
    }
    return best;
  });
}

/** How far (x, y) lies from the line p-q, px. */
function toLine(x, y, p, q) {
  const dx = q[0] - p[0], dy = q[1] - p[1], l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((x - p[0]) * dx + (y - p[1]) * dy) / l)) : 0;
  return Math.hypot(x - p[0] - dx * t, y - p[1] - dy * t);
}

/** Depth inside a rounded box, px (negative outside). */
function inBox(x, y, [x0, y0, w, h], r) {
  const qx = Math.abs(x - x0 - w / 2) - w / 2 + r, qy = Math.abs(y - y0 - h / 2) - h / 2 + r;
  return r - Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) - Math.min(Math.max(qx, qy), 0);
}

/** How far apart two canvas pixels are, all three channels summed; under SHADE they are one color, shifted by a browser that guards what is read from a canvas. */
export const apart = (a, b) => Math.abs((a & 255) - (b & 255)) + Math.abs(((a >> 8) & 255) - ((b >> 8) & 255)) + Math.abs(((a >> 16) & 255) - ((b >> 16) & 255));
export const SHADE = 13;

const GRASS = 1, DIRT = 2, COBBLE = 3, GRAVEL = 4, WATER = 5, BANK = 6, SAND = 7, ROCK = 8, FACE = 9;
const CLIFF = 26, LEDGE = 15;   // px: how tall a peak's face stands, and the low edge of the rock below it
/* what a square between four looks can hold (steps) */
const WET = 1, STONES = 2, PLOWED = 4, PEBBLES = 8, ROCKY = 16, SANDY = 32, SHORE = 64, NEEDS_WET = WET | PEBBLES | SHORE | SANDY;

/**
 * @param {object} o
 * @param {{roads: any[], yards: any[], walls: any[], plots?: number[][], area?: number[], by?: (x: number, y: number) => string|null}} o.plan  whole tiles (src/data/world/town/streets.js; walls: the buildings', ground-chunks.js)
 *   plan.by(x, y): the ground the map itself lays on a tile ('dirt', 'cobble', 'gravel', 'sand', 'rock', 'peak' or null), for all that no street or yard names
 *   plan.plots: the plowed beds [x, y, w, h]
 * @param {number} o.w  @param {number} o.h  the map, tiles
 * @param {number} [o.T]  px a tile
 * @param {{grass, dirt, cobble, gravel, water, sand, rock, field}} o.surfaces  surface()
 * @param {Uint32Array} o.pal  the palette, 0xAABBGGRR
 * @param {(x: number, y: number) => boolean} o.water  is tile (x, y) water
 * @param {(x: number, y: number) => boolean} [o.keep]  is tile (x, y) drawn by the map's own tiles
 */
export function createGroundPainter({ plan, surfaces: S, pal, water, keep = () => false, w, h, T = 32 }) {
  const dark = shift(pal, 0.72), deep = shift(pal, 0.52), lit = shift(pal, 1.16), dry = shift(pal, 1.1, 6), wet = shift(pal, 0.8, -8), earthy = shift(pal, 0.82, 14);
  const px = (p) => [p[0] * T, p[1] * T];
  const lines = (what) => plan.roads.filter((r) => r.of === what).flatMap((r) => r.pts.slice(1).map((q, i) => ({ p: px(r.pts[i]), q: px(q), half: r.w * T / 2 })));
  const boxes = (what) => plan.yards.filter((y) => y.of === what).map((y) => ({ box: y.rect.map((v) => v * T), r: (y.round ?? 1.5) * T }));
  const laid = { cobble: { lines: lines('cobble'), boxes: boxes('cobble') }, dirt: { lines: lines('dirt'), boxes: boxes('dirt') }, gravel: { lines: lines('gravel'), boxes: boxes('gravel') } };
  const plots = (plan.plots || []).map((r) => ({ box: r.map((v) => v * T), r: 9 }));   // plowed beds: a spade's straight edge
  const mostOf = (lum) => lum.reduce((a, v) => Math.max(a, Math.abs(v)), 0);
  const most = { sand: mostOf(S.sand.lum), dirt: mostOf(S.dirt.lum) };
  const walls = plan.walls.map((b) => ({ box: b.rect.map((v) => v * T), cast: b.cast ?? 60 }));
  const river = waterDepth(water, w, h, T), by = plan.by ? Object.fromEntries(['dirt', 'cobble', 'gravel', 'sand', 'rock', 'peak'].map((k) => [k, rounded((x, y) => plan.by(x, y) === k || (k === 'rock' && plan.by(x, y) === 'peak'), w, h)])) : null;
  /* rock blocks a step: each tile's middle is drawn as what it is, so no hero stands on it and no gap in it looks closed */
  if (by) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const what = plan.by(x, y), i = y * w + x; by.rock[i] = (by.rock[i] + (what === 'rock' || what === 'peak' ? 2 : 0)) / 3; }
  function depth({ lines: L, boxes: B }, x, y) {
    let d = -400;
    for (const l of L) d = Math.max(d, l.half - toLine(x, y, l.p, l.q));
    for (const b of B) d = Math.max(d, inBox(x, y, b.box, b.r));
    return d;
  }
  /* ...and how deep inside the map's own `what` (px, `thin` px of it given to the grass), where no street is drawn by hand */
  const tiled = (what, x, y, thin) => (by ? (softAt(by[what], w, h, T, x, y) - 0.5) * 2.1 * T - thin : -400);
  const fields = [
    river,
    (x, y, L) => Math.max(depth(L.cobble, x, y), tiled('cobble', x, y, 0)) + (noise(x, y, 110, 5) - 0.5) * 48 + (noise(x, y, 34, 6) - 0.5) * 16,
    (x, y, L) => Math.max(depth(L.dirt, x, y), depth(L.cobble, x, y) - 2, tiled('dirt', x, y, 6), tiled('cobble', x, y, 2)) + (noise(x, y, 64, 7) - 0.5) * 38 + (noise(x, y, 22, 8) - 0.5) * 14,
    (x, y, L) => Math.max(depth(L.gravel, x, y), tiled('gravel', x, y, 0)) + (noise(x, y, 52, 9) - 0.5) * 30,
    (x, y) => noise(x, y, 150, 11) + (noise(x, y, 40, 12) - 0.5) * 0.5,   // how lush the grass, how damp the dirt
    (x, y) => noise(x, y, 90, 13),   // where a street has lost its stones, where the bank is stony
    (x, y) => tiled('sand', x, y, 0) + (noise(x, y, 70, 21) - 0.5) * 30 + (noise(x, y, 24, 22) - 0.5) * 12,
    (x, y) => tiled('rock', x, y, 5) + (noise(x, y, 80, 23) - 0.5) * 16 + (noise(x, y, 26, 24) - 0.5) * 8,
    (x, y) => tiled('peak', x, y, 0) + (noise(x, y, 60, 25) - 0.5) * 20 + (noise(x, y, 18, 26) - 0.5) * 12,
    (x, y, L) => depth(L.plots, x, y) + (noise(x, y, 40, 27) - 0.5) * 7 + (noise(x, y, 12, 28) - 0.5) * 6,
  ];

  /* the lines and boxes near enough to a painted square to lay a px of it: past FAR every look at a field reads the same, nothing there */
  const FAR = 200;
  function nearby(x0, y0, x1, y1) {
    const box = ({ box: [x, y, w, h] }) => x < x1 + FAR && y < y1 + FAR && x + w > x0 - FAR && y + h > y0 - FAR;
    const line = ({ p, q, half }) => Math.min(p[0], q[0]) - half < x1 + FAR && Math.min(p[1], q[1]) - half < y1 + FAR && Math.max(p[0], q[0]) + half > x0 - FAR && Math.max(p[1], q[1]) + half > y0 - FAR;
    const of = (lines, boxes) => ({ lines: lines.filter(line), boxes: boxes.filter(box) });
    return { cobble: of(laid.cobble.lines, laid.cobble.boxes), dirt: of(laid.dirt.lines, laid.dirt.boxes), gravel: of(laid.gravel.lines, laid.gravel.boxes), plots: of([], plots) };
  }

  /* the walls whose footing or shadow reaches into a box: a chunk's few, then a row's (asked of all of them for every px, this was 7 parts in 10 of a chunk) */
  const reach = (among, x0, y0, x1, y1) => among.filter(({ box: [bx, by, bw, bh], cast }) => x1 >= bx - 8 && y1 >= by - 8 && x0 <= bx + bw + cast + 2 && y0 <= by + bh + cast * 0.44 + 10);
  function shaded(near, x, y) {
    let s = 0;
    for (let k = 0; k < near.length; k++) {
      const { box, cast } = near[k], bx = box[0], by = box[1], bw = box[2], bh = box[3];
      if (x < bx - 8 || y < by - 8 || x > bx + bw + cast + 2 || y > by + bh + cast * 0.44 + 10) continue;
      const over = inBox(x, y, box, 2);
      if (over > -4 && y > by + bh - 14) return 2;   // the footing: damp dark ground along the wall
      /* the wall's shadow: its footprint swept down-right, so some stretch of the sweep has the box over (x, y) */
      const far = Math.max(0, (x - bx - bw) / cast, (y - by - bh) / (cast * 0.44)), ragged = 0.98 - noise(x, y, 26, 31) * 0.22;   // eaves, not a slab's edge
      if (far <= Math.min(ragged, (x - bx) / cast, (y - by) / (cast * 0.44)) && Math.max(0, x - bx - bw) / cast + Math.max(0, y - by - bh) / (cast * 0.44) < ragged * 1.55) s = 1;
    }
    return s;
  }

  const area = plan.area ? plan.area.map((v) => v * T) : null;
  function* steps(x0, y0, size, out) {
      const M = 4, n = Math.ceil((size + 2 * M) / STEP) + 3, side = size + 2 * M, grid = [], L = nearby(x0 - M, y0 - M, x0 + size + M + 2 * STEP, y0 + size + M + 2 * STEP);
      for (const f of fields) {
        const a = new Float32Array(n * n);
        for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) a[j * n + i] = f(x0 - M + i * STEP, y0 - M + j * STEP, L);
        grid.push(a);
        yield;
      }
      const at = (a, lx, ly) => {   // lx, ly: from the painted square's corner, margin included
        const gx = Math.max(0, Math.min(n - 1.001, lx / STEP)), gy = Math.max(0, Math.min(n - 1.001, ly / STEP)), ix = gx | 0, iy = gy | 0, fx = gx - ix, fy = gy - iy, i = iy * n + ix;
        return a[i] + (a[i + 1] - a[i]) * fx + (a[i + n] - a[i]) * fy + (a[i] - a[i + 1] - a[i + n] + a[i + n + 1]) * fx * fy;
      };
      const [fw, fc, fd, fg, fl, fm, fs, fr, fp, ff] = grid, kind = new Uint8Array(side * side), col = new Uint8Array(side * side), laidStone = new Map(), lastKey = [-1, -1, -1], lastHeld = [false, false, false];
      const spot = (s, x, y) => (((y % s.h) + s.h) % s.h) * s.w + ((x % s.w) + s.w) % s.w;
      /* is the stone under (x, y) laid? asked of the field at its middle, once a stone */
      const holds = (s, f, i, x, y, tag, less) => {
        const id = s.stone[i], tx = i % s.w, ty = (i / s.w) | 0;
        let mx = s.mid[2 * id] - tx, my = s.mid[2 * id + 1] - ty;
        if (mx > s.w / 2) mx -= s.w; else if (mx < -s.w / 2) mx += s.w;
        if (my > s.h / 2) my -= s.h; else if (my < -s.h / 2) my += s.h;
        const cx = Math.round(x + mx), cy = Math.round(y + my), key = ((Math.floor(cy / s.h) + 1) * 64 + Math.floor(cx / s.w) + 1) * 65536 + id * 4 + tag;
        if (key === lastKey[tag]) return lastHeld[tag];   // most px lie on the stone of the px before
        let v = laidStone.get(key);
        if (v === undefined) laidStone.set(key, v = f(cx, cy) > less + (hash(cx, cy, 17) - 0.5) * 14);
        lastKey[tag] = key; lastHeld[tag] = v;
        return v;
      };
      const X = x0 - M, Y = y0 - M;
      const streetAt = (cx, cy) => { const c = Math.max(-30, at(fc, cx - X, cy - Y)), m = noise(cx, cy, 90, 13), lost = m > 0.7 ? (m - 0.7) * 420 : 0; return c - lost; };
      const stonyAt = (cx, cy) => { const wv = at(fw, cx - X, cy - Y); return Math.max(at(fg, cx - X, cy - Y), 4 - Math.abs(at(fr, cx - X, cy - Y) + 3) + at(fm, cx - X, cy - Y) * 16 - 8, wv + (at(fs, cx - X, cy - Y) > 0 ? -22 : 8) + at(fm, cx - X, cy - Y) * 46 - 20); };
      /* `at` on the row being laid: where each px falls between two looks, worked out once */
      const cell = new Int32Array(side), part = new Float64Array(side);
      for (let i = 0; i < side; i++) { const g = Math.max(0, Math.min(n - 1.001, i / STEP)); cell[i] = g | 0; part[i] = g - cell[i]; }
      let base = 0, down = 0;
      const rowAt = (j) => { const g = Math.max(0, Math.min(n - 1.001, j / STEP)); base = (g | 0) * n; down = g - (g | 0); };
      const on = (a, i) => { const k = base + cell[i], fx = part[i], p = a[k], q = a[k + 1], r = a[k + n]; return p + (q - p) * fx + (r - p) * down + (p - q - r + a[k + n + 1]) * fx * down; };
      /* what each square between four looks can hold at all: a field runs in straight lines there, so it is nowhere above its highest corner */
      const can = new Uint16Array(n * n), high = (a, k) => Math.max(a[k], a[k + 1], a[k + n], a[k + n + 1]) + 0.01;
      for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
        const k = j * n + i, wet = high(fw, k), rock = high(fr, k);
        can[k] = (wet > 0 ? WET : 0) | (high(fc, k) > -40 ? STONES : 0) | (high(ff, k) > 0 ? PLOWED : 0)
          | (wet > -60 || rock > -44 || high(fg, k) > -30 ? PEBBLES : 0) | (rock > 0 ? ROCKY : 0) | (high(fs, k) + most.sand * 0.1 > 0 ? SANDY : 0) | (wet > -5 - most.dirt * 0.05 ? SHORE : 0);
      }
      yield;
      /* `spot` on the row being laid, worked out once a texture */
      const cols = /** @type {Record<string, Int32Array>} */ ({}), rows = /** @type {Record<string, number>} */ ({}), names = Object.keys(S);
      for (const k of names) cols[k] = Int32Array.from({ length: side }, (_, i) => spot(S[k], X + i, 0));
      const { water: xWater, cobble: xCobble, gravel: xGravel, grass: xGrass, dirt: xDirt, sand: xSand, rock: xRock, field: xField } = cols;
      for (let j = 0; j < side; j++) {
        if (j % 8 === 7) yield;
        rowAt(j);
        for (const k of names) rows[k] = spot(S[k], 0, Y + j);
        const { water: yWater, cobble: yCobble, gravel: yGravel, grass: yGrass, dirt: yDirt, sand: ySand, rock: yRock, field: yField } = rows;
        for (let i = 0; i < side; i++) {
          const x = X + i, y = Y + j, o = j * side + i, may = can[base + cell[i]], wv = may & NEEDS_WET ? on(fw, i) : -99, lush = on(fl, i);
          if (may & WET && wv > 0) {
            const q = yWater + xWater[i], g = yGravel + xGravel[i], sandy = on(fs, i) > -34;
            let c = S.water.px[q];
            if (sandy && wv < 30) { const d = wv + S.water.lum[q] * 0.25 + (noise(x, y, 14, 33) - 0.5) * 9; c = d < 3 ? lit[lit[lit[c]]] : d < 13 ? lit[lit[c]] : d < 24 ? lit[c] : c; kind[o] = WATER; col[o] = c; continue; }
            if (wv < 26 && S.gravel.stone && holds(S.gravel, (cx, cy) => 24 - at(fw, cx - X, cy - Y), g, x, y, 0, 6 + on(fm, i) * 16) && S.gravel.lum[g] > -8) c = wet[wet[S.gravel.px[g]]];
            else if (wv < 15 + S.water.lum[q] * 0.5) c = lit[c];
            kind[o] = WATER; col[o] = wv < 2.2 ? deep[c] : c;
            continue;
          }
          const ci = yCobble + xCobble[i];
          if (may & STONES && on(fc, i) > -40 && holds(S.cobble, streetAt, ci, x, y, 1, 0)) { kind[o] = COBBLE; col[o] = lush > 0.78 ? lit[S.cobble.px[ci]] : S.cobble.px[ci]; continue; }
          const fv = may & PLOWED ? on(ff, i) : 0;
          if (fv > 0) { const c = S.field.px[yField + xField[i]]; kind[o] = DIRT; col[o] = fv < 3 ? deep[c] : lush < 0.3 ? dark[c] : c; continue; }
          const rv = may & (PEBBLES | ROCKY) ? on(fr, i) : -99, gi = yGravel + xGravel[i];
          if (may & PEBBLES && rv <= 0 && Math.max(on(fg, i), wv + 30, rv + 14) > -30 && holds(S.gravel, stonyAt, gi, x, y, 2, 0)) { kind[o] = GRAVEL; const c = S.gravel.px[gi]; col[o] = on(fm, i) + (noise(x, y, 20, 36) - 0.5) * 0.4 + (noise(x, y, 5, 37) - 0.5) * 0.3 > 0.62 ? earthy[c] : c; continue; }
          if (rv > 0) {
            const pv = on(fp, i), q = yRock + xRock[i], c = S.rock.px[q], up = at(fp, i, j - CLIFF);
            if (pv > 0) { kind[o] = ROCK; col[o] = pv < 3 + S.rock.lum[q] * 0.1 ? lit[lit[c]] : lit[c]; }
            else if (up > 0) { const f = S.rock.px[spot(S.rock, x, y >> 1)]; kind[o] = FACE; col[o] = up > CLIFF - 5 || noise(x, y >> 2, 7, 29) > 0.72 ? deep[f] : dark[f]; }
            /* rock blocks a step, so it stands up from the floor: a lit rim behind, a face in front (its foot is the last px of the rock: open ground is never covered) */
            else if (at(fr, i, j + LEDGE) <= 0) { const foot = at(fr, i, j + 3) <= 0, f = S.rock.px[spot(S.rock, x, y >> 1)]; kind[o] = FACE; col[o] = foot || noise(x, y >> 2, 7, 29) > 0.74 ? deep[f] : dark[f]; }
            else { kind[o] = ROCK; col[o] = at(fr, i, j + LEDGE + 3) <= 0 || at(fr, i, j - 3) <= 0 ? lit[lit[c]] : c; }
            continue;
          }
          const sv = may & SANDY ? on(fs, i) : -99;
          if (may & SANDY && sv + S.sand.lum[ySand + xSand[i]] * 0.1 > 0) {
            const q = ySand + xSand[i], c = S.sand.px[q], damp = wv + 16 + S.sand.lum[q] * 0.2 + (noise(x, y, 30, 34) - 0.5) * 14;
            if (sv - 12 * noise(x, y, 26, 35) > 0 || S.grass.lum[yGrass + xGrass[i]] < 2) { kind[o] = SAND; col[o] = damp > 0 ? dark[c] : c; continue; }
          }
          if (may & SHORE && wv > -5 + S.dirt.lum[yDirt + xDirt[i]] * 0.05) { kind[o] = BANK; col[o] = deep[S.dirt.px[yDirt + xDirt[i]]]; continue; }
          const ri = yGrass + xGrass[i], grass = -on(fd, i) + S.grass.lum[ri] * 0.35;
          if (grass > 0) {
            const c = S.grass.px[ri];
            kind[o] = GRASS; col[o] = lush + S.grass.lum[ri] * 0.011 > 0.72 ? dry[c] : lush - S.grass.lum[ri] * 0.011 < 0.3 ? dark[c] : c;
          } else {
            const di = yDirt + xDirt[i], c = S.dirt.px[di];
            kind[o] = DIRT; col[o] = lush + S.dirt.lum[di] * 0.009 > 0.74 ? lit[c] : lush - S.dirt.lum[di] * 0.009 < 0.28 ? dark[c] : c;
          }
        }
      }
      const HIGH = [0, 3, 1, 2, 2, 0, 0, 1, 2, 4];   // what stands over what: grass over stone over dirt
      const near = reach(walls, x0, y0, x0 + size, y0 + size);
      for (let j = 0; j < size; j++) {
        if (j % 16 === 15) yield;
        let stays = false;
        const here = reach(near, x0, y0 + j, x0 + size, y0 + j);
        for (let i = 0; i < size; i++) {
          const wx = x0 + i, wy = y0 + j;
          if (i === 0 || wx % T === 0) stays = keep((wx / T) | 0, (wy / T) | 0);
          if (stays || (area && (wx < area[0] || wy < area[1] || wx >= area[0] + area[2] || wy >= area[1] + area[3]))) { out[j * size + i] = 0; continue; }
          const o = (j + M) * side + i + M, k = kind[o];
          let c = col[o];
          if (k === DIRT || k === GRAVEL || k === SAND) { if (HIGH[kind[o - side - 1]] > HIGH[k] || HIGH[kind[o - 2 * side - 1]] > HIGH[k]) c = dark[c]; }
          else if (k === COBBLE && kind[o - side] === GRASS) c = dark[c];
          else if (k === GRASS && kind[o + side] !== GRASS) c = dark[c];   // the blades' own dark foot
          const s = k === WATER ? 0 : here.length ? shaded(here, x0 + i, y0 + j) : 0;
          out[j * size + i] = pal[s === 2 ? deep[c] : s ? dark[c] : c];
        }
      }
      return out;
  }
  return {
    steps,
    paint(x0, y0, size, out) { const it = steps(x0, y0, size, out); while (!it.next().done); return out; },
  };
}
