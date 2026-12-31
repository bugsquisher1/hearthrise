// ════════════════════════════════════════════════════════════════════════
// src/world/core/pool-light.js — WHERE A LIGHT FALLS (display only; rows: src/data/world/pool-light.js).
//
// PURE. No canvas and no server value: the same map, clock and view give the same picture on every client.
//   poolLevels(o)   a light's rings as a grid of steps 0..steps, its edge wandering a px or three, stopped at walls
//   rockAt(...)     how deep in rock a tile is: what a pool stops at
//   litProps(map)   the lights of a map's lit props that cast none in the map itself, and its lit spots
//   flashesOf(fx)   the effects that light the ground now
//   poolsOf(...)    every pool of a frame, in art px
//   boxesOf(...)    the parts of a view its pools touch
// ════════════════════════════════════════════════════════════════════════
import { POOL, FLASH, LIT_PROPS, LIT_SPOTS, PANES } from '../../data/world/pool-light.js';

const RAYS = 720;
/* a shadow's edge on the floor: the rays to each side that share it, so it fades over an angle */
const SOFT = 40, BIN = 4;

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
 * On open floor a wall's shadow has a soft edge: a px there gets the share of the rays round its own that reach it (a torch low on a wall that
 * sticks out left the floor beside it dark to a line as straight as the wall, 2026-12-31).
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
  /* how many of a ray's neighbours get as far as each BIN px of its way */
  const bins = Math.ceil((r + from + rag) / BIN) + 2, some = wall ? new Uint8Array(RAYS * bins) : null;
  if (some) for (let b = 0; b < bins; b++) {
    let n = 0;
    const lit = (i) => (reach[(i + RAYS) % RAYS] > b * BIN ? 1 : 0);
    for (let i = -SOFT; i <= SOFT; i++) n += lit(i);
    for (let i = 0; i < RAYS; i++) { some[i * bins + b] = n; n += lit(i + SOFT + 1) - lit(i - SOFT); }
  }
  /* a view opens on several pools at once, so a px costs a root and an angle, no more */
  const far = (r + rag) * (r + rag), turn = (dy, dx) => Math.floor(((Math.atan2(dy, dx) + Math.PI) / (Math.PI * 2)) * RAYS) % RAYS;
  const level = (d) => Math.max(0, Math.min(steps, Math.ceil(steps * (1 - d / r))));
  /* most px lie so far from a step's edge that no wander, and from the walls that no ray, tells them apart: only the rest ask for their angle */
  let least = Infinity, most = -Infinity, near = Infinity;
  for (let i = 0; i < RAYS; i++) { least = Math.min(least, wander[i]); most = Math.max(most, wander[i]); near = Math.min(near, reach[i]); }
  for (let y = 0; y < h; y++) {
    const dy = y - ry, ey = dy - from, sy = dy * squash;
    for (let x = 0; x < w; x++) {
      const dx = x - r, q = dx * dx + sy * sy;
      if (q > far) continue;
      const d = Math.sqrt(q), n = level(d + least), away = wall ? Math.sqrt(dx * dx + ey * ey) : 0;
      if (away <= near && n === level(d + most)) { out[y * w + x] = n; continue; }
      const i = turn(dy, dx);
      if (away > near && some) {
        const j = from ? turn(ey, dx) : i, share = some[j * bins + Math.floor(away / BIN)] / (2 * SOFT + 1);
        if (share > 0 && share < 1 && !wall(dx, dy)) { out[y * w + x] = Math.max(0, Math.ceil(steps * (1 - (d + wander[i]) / r) * share - 0.5 * (1 - share))); continue; }
        if (away > reach[j]) continue;
      }
      out[y * w + x] = level(d + wander[i]);
    }
  }
  return { w, h, r, ry, at: out };
}

/** Tile (tx, ty) of compiled `map`: 0 open or flat (water), 1 a wall with floor beside it, 2 rock behind it. Past the map it is the edge's own
 *  tile again, as the canvas draws the ground there: a pool by the edge carries on over it. */
export function rockAt(map, materials, tx, ty) {
  const solid = (x, y) => {
    const i = Math.max(0, Math.min(map.h - 1, y)) * map.w + Math.max(0, Math.min(map.w - 1, x)), m = materials[map.ground[i]];
    return map.mask[i] === 1 && !!(m && m.wall);
  };
  if (!solid(tx, ty)) return 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (!solid(tx + i, ty + j)) return 1;
  return 2;
}

const props = new WeakMap();
/** The lights of `map`'s lit props, in tiles: { x, y, radius, tint }. */
export function litProps(map) {
  let out = props.get(map);
  if (!out) {
    out = (map.objects || []).filter((o) => LIT_PROPS[o.id]).map((o) => ({ x: o.x + (o.fw || 1) / 2, y: o.y + (o.fh || 1) / 2, radius: LIT_PROPS[o.id][0], tint: LIT_PROPS[o.id][1] })).concat((LIT_SPOTS[map.look] || LIT_SPOTS[map.id] || []).map(([x, y, radius, tint]) => ({ x, y, radius, tint })));
    props.set(map, out);
  }
  return out;
}

/** The effects that light the ground now, newest first (`calm`: Flashing Effects is off, so it lights none): [{ x, y in tiles, tint, r in tiles, k: its share }]. */
export function flashesOf(fx) {
  const out = [];
  for (const e of fx || []) {
    if (!e.id || e.calm || !(e.age >= 0) || e.age > FLASH.ms) continue;
    const row = FLASH.tints.find((r) => /** @type {RegExp} */ (r[0]).test(e.id));
    if (!row) continue;
    /* three steps, no fade: full, then smaller, then a last low one */
    const q = e.age / FLASH.ms, step = q < 0.45 ? 0 : q < 0.75 ? 1 : 2;
    out.push({ x: e.x + 0.5, y: e.y + 0.8, tint: row[1], r: FLASH.r * [1, 0.9, 0.7][step], k: [0.85, 0.55, 0.3][step] * (e.alpha == null ? 1 : e.alpha), age: e.age });
  }
  return out.sort((a, b) => a.age - b.age).slice(0, FLASH.max).map(({ age, ...o }) => o);
}

/* a cap or a candle burns steady */
const STEADY = new Set(['bluecap', 'candle']);

/**
 * The pools of a frame: [{ x, y, r in art px, tint, seed, walls, k: its share, flame: the fire's own spot from there, breath: the two sizes it burns at }]. The town's burn only as far as it is dark (`dusk` 0..1); a hunt's
 * and a home's always. `points`: the frame's own lights (compose.js: the map's, and yours in a cave). `dim`: the ground is dark enough for heroes
 * to carry a light.
 */
export function poolsOf({ map, state, sprites, points, view, T, dusk = 0, dim = false }) {
  const out = [], hunt = map.kind === 'hunt', town = map.kind === 'town', still = state.stillIdle === true, beat = Math.floor((state.t || 0) / POOL.flickerMs);
  const add = (p) => { if (out.length < POOL.max && p.x + p.r > view.ox && p.x - p.r < view.ox + view.w && p.y + p.r > view.oy && p.y - p.r < view.oy + view.h) out.push(p); };
  if (hunt) for (const f of flashesOf(state.fx)) add({ x: Math.round(f.x * T), y: Math.round(f.y * T), r: Math.round(f.r * T), tint: f.tint, seed: 2, walls: false, k: f.k });
  if (town && !(dusk > 0)) return out;
  const k = town ? dusk : hunt ? 1 : POOL.home;
  /* a hero's light steps by two px, so a walk does not make it again every frame */
  const own = (x, y, r) => add({ x: 2 * Math.round(x / 2), y: 2 * Math.round(y / 2), r: Math.round(r), tint: 'hero', seed: 1, walls: false, k: 1 });
  let yours = false;
  for (const l of points.concat(litProps(map).map((p) => ({ x: p.x * T, y: p.y * T, r: p.radius * T, tint: p.tint })))) {
    if (l.tint === 'hero') { yours = true; own(l.x, l.y, l.r); continue; }
    const x = Math.round(l.x), y = Math.round(l.y), seed = hash3(x, y, 3) % 997;
    /* a flame's whole pool breathes by two px, on its own hashed beat */
    const breathes = !still && !STEADY.has(l.tint), r = Math.round(l.r);
    add({ x, y, r: breathes && hash3(beat, seed, 9) % 3 === 0 ? r - 2 : r, tint: l.tint, seed, walls: hunt, k, flame: l.flame, breath: breathes ? [r, r - 2] : null });
  }
  if (hunt && dim) for (const u of [yours ? null : state.hero].concat(state.units || [])) if (u && /^outfit_/.test(u.id || '') && !u.under) own((u.x + 0.5) * T, (u.y + 1) * T - 18, POOL.hero * T);
  if (town) for (const d of sprites) {
    const w = PANES[d.id];
    if (w) for (const [x, y, pw, ph] of (w.dark || []).concat(w.lit || [])) add({ x: Math.round(d.x + x + pw / 2), y: Math.round(d.y + y + ph / 2 + 4), r: POOL.pane + Math.round(ph / 2), tint: 'window', seed: 5, walls: false, k });
  }
  return out;
}

/** The parts of `view` its pools touch, [x, y, w, h] in whole view px: every pass keeps to them, so a small light costs a small light. Pools that meet
 * share a part and no two parts meet, so nothing is lit twice; one box round them all was the whole screen for five small mushrooms (2026-12-26).
 * @param {{x: number, y: number, r: number}[]} ps @param {{ox: number, oy: number, w: number, h: number}} view @returns {number[][]} */
export function boxesOf(ps, view) {
  const out = [];
  for (const p of ps) {
    let l = Math.max(0, Math.floor(p.x - p.r - view.ox)), t = Math.max(0, Math.floor(p.y - p.r - view.oy));
    let r = Math.min(view.w, Math.ceil(p.x + p.r + 1 - view.ox)), b = Math.min(view.h, Math.ceil(p.y + p.r + 1 - view.oy));
    if (!(r > l && b > t)) continue;
    for (let i = 0; i < out.length;) {   // grown by one it meets, it may now meet one it passed: from the start again
      const [x, y, w, h] = out[i];
      if (x >= r || y >= b || x + w <= l || y + h <= t) { i++; continue; }
      l = Math.min(l, x); t = Math.min(t, y); r = Math.max(r, x + w); b = Math.max(b, y + h);
      out.splice(i, 1); i = 0;
    }
    out.push([l, t, r - l, b - t]);
  }
  return out;
}
