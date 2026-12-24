// ════════════════════════════════════════════════════════════════════════
// src/world/core/look-light.js — WHERE THE LOOK EXAMPLES' LIGHT AND WEATHER FALL (display only; rows: src/data/world/look.js).
//
// PURE. No canvas and no server value: the same map, clock and view give the same picture on every client.
//   poolLevels(o)      a light's rings as a grid of steps 0..steps, its edge wandering a px or three, stopped at walls
//   litProps(map)      the lights of a map's lit props that cast none in the map itself
//   weatherOf(...)     the clouds and specks of a view at clock t
//   flashesOf(fx, t)   the effects that light the ground now
// ════════════════════════════════════════════════════════════════════════
import { POOL, LIT_PROPS, WEATHER, FLASH } from '../../data/world/look.js';

const RAYS = 720;

/** An integer hash of three numbers, the same on every client. */
export function hash3(a, b, c) {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 1440662683);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

/**
 * A pool's steps over a (2r+1) x (2ry+1) grid about its middle: `steps` at the middle, 0 outside. `wall(px, py)` says whether an offset from
 * the middle (art px) is rock (1) or rock with no floor beside it (2); a ray goes `deep` px into the first and stops at the second, so the face
 * of a wall is lit and what is behind it is not. `from`: how far under the middle the rays start (a torch hangs on the wall it lights from).
 */
export function poolLevels({ r, steps = POOL.steps, rag = POOL.rag, squash = POOL.squash, seed = 0, wall = null, deep = 0, from = 0 }) {
  const ry = Math.round(r / squash), w = 2 * r + 1, h = 2 * ry + 1, out = new Uint8Array(w * h);
  const reach = new Float32Array(RAYS), wander = new Float32Array(RAYS), knots = 24;
  for (let i = 0; i < RAYS; i++) {
    /* the ragged edge: a wandering line through 24 hashed knots round the pool, never a dotted one */
    const q = (i / RAYS) * knots, k = Math.floor(q), f = q - k, at = (j) => (hash3(seed, j % knots, 77) % 1000) / 500 - 1;
    wander[i] = (at(k) * (1 - f) + at(k + 1) * f) * rag;
    reach[i] = Infinity;
    if (!wall) continue;
    const a = (i / RAYS) * Math.PI * 2 - Math.PI, dx = Math.cos(a), dy = Math.sin(a);
    for (let d = 4, into = 0; d <= r + from + 2; d += 4) {
      const m = wall(dx * d, from + dy * d);
      if (m) into += 4; else if (into) { reach[i] = d; break; }
      if (m === 2 || into > deep) { reach[i] = d; break; }
    }
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = x - r, dy = y - ry, ey = dy - from, flat = Math.hypot(dx, ey), d = Math.hypot(dx, dy * squash);
    if (d > r + rag) continue;
    const turn = (v) => Math.floor(((Math.atan2(v, dx) + Math.PI) / (Math.PI * 2)) * RAYS) % RAYS, i = turn(dy);
    if (flat > reach[from ? turn(ey) : i]) continue;
    const s = Math.ceil(steps * (1 - (d + wander[i]) / r));
    out[y * w + x] = Math.max(0, Math.min(steps, s));
  }
  return { w, h, r, ry, at: out };
}

const props = new WeakMap();
/** The lights of `map`'s lit props, in tiles: { x, y, radius, tint }. */
export function litProps(map) {
  let out = props.get(map);
  if (!out) {
    out = (map.objects || []).filter((o) => LIT_PROPS[o.id]).map((o) => ({ x: o.x + (o.fw || 1) / 2, y: o.y + (o.fh || 1) / 2, radius: LIT_PROPS[o.id][0], tint: LIT_PROPS[o.id][1] }));
    props.set(map, out);
  }
  return out;
}

const wrap = (v, n) => ((v % n) + n) % n;

/**
 * The weather over `view` at clock `t`: { shades: [{x, y, i, rgb, a, mist}], specks: [{x, y, w, h, rgb, a}] } in art px of the world.
 * Pieces hang on the world and wrap round the view, so they never swim with the camera; each kind turns on its own beat.
 */
export function weatherOf(key, t, view, rows = WEATHER) {
  const out = { shades: [], specks: [] }, clock = Math.max(0, t);
  for (const w of rows[key] || []) {
    const at = (Math.floor(clock / w.beat) * w.beat) / 1000, n = Math.min(w.max, Math.max(1, Math.round((w.n * view.w * view.h) / (640 * 360))));
    const flat = w.kind === 'cloud' || w.kind === 'mist', pad = flat ? 340 : 16, W = view.w + 2 * pad, H = view.h + 2 * pad;
    for (let k = 0; k < n; k++) {
      const h = hash3(k, w.max, 5), own = 0.75 + (h % 100) / 200;
      const wx = (h % 4093) + w.vx * own * at, wy = (hash3(k, 9, w.max) % 4093) + w.vy * own * at;
      let x = Math.round(view.ox - pad + wrap(wx - view.ox + pad, W)), y = Math.round(view.oy - pad + wrap(wy - view.oy + pad, H));
      if (flat) { out.shades.push({ x, y, i: k % 3, rgb: w.rgb, a: w.a, mist: w.kind === 'mist' }); continue; }
      const p = { x, y, w: 1, h: 1, rgb: w.rgb, a: w.a };
      if (w.kind === 'rain') { out.specks.push(Object.assign({}, p, { h: 4 }), Object.assign({}, p, { x: x - 1, y: y + 4, h: 4 })); continue; }
      if (w.kind === 'snow') { p.x += Math.round(Math.sin(at * 0.9 + k) * 4); if (k % 3 === 0) p.w = p.h = 2; }
      if (w.kind === 'mote') { p.x += Math.round(Math.sin(at * 1.3 + k) * 3); if (k % 2 === 0) p.w = p.h = 2; if ((Math.floor(at * 3) + k) % 5 === 0) p.a = w.a * 0.5; }
      if (w.kind === 'firefly') { p.x += Math.round(Math.sin(at * 0.4 + k) * 14); p.y += Math.round(Math.cos(at * 0.31 + 2 * k) * 9); if ((Math.floor(at * 2) + h) % 6 < 2) continue; p.w = 2; }
      out.specks.push(p);
    }
  }
  return out;
}

/** The effects that light the ground now, newest first: [{ x, y in tiles, tint, r in tiles, k: its share }]. */
export function flashesOf(fx) {
  const out = [];
  for (const e of fx || []) {
    if (!e.id || !(e.age >= 0) || e.age > FLASH.ms) continue;
    const row = FLASH.tints.find((r) => /** @type {RegExp} */ (r[0]).test(e.id));
    if (!row) continue;
    /* three steps, no fade: full, then smaller, then a last low one */
    const q = e.age / FLASH.ms, step = q < 0.45 ? 0 : q < 0.75 ? 1 : 2;
    out.push({ x: e.x + 0.5, y: e.y + 0.8, tint: row[1], r: FLASH.r * [1, 0.9, 0.7][step], k: [0.85, 0.55, 0.3][step] * (e.alpha == null ? 1 : e.alpha), age: e.age });
  }
  return out.sort((a, b) => a.age - b.age).slice(0, FLASH.max).map(({ age, ...o }) => o);
}
