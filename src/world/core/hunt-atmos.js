// ════════════════════════════════════════════════════════════════════════
// src/world/core/hunt-atmos.js — A HUNTING GROUND'S AIR AS HARD PIXELS (display only; rows: src/data/world/hunt-atmos.js).
//
// PURE. Laid once per compiled map (atmosOf, kept by the map object) and drawn per frame (atmosDraws) as rectangles in art
// px, each { x, y, w, h, tone, n }: `tone` names a --world-atmos-* token, `n` the 4 x 4 ordered dither's density (16 solid).
// The canvas fills a rect with that density's pattern anchored to the world (it never swims as the camera walks); the null
// backend's tests read exactly what the canvas paints. Three layers, by where they sit in the light:
//   floor  the water's shimmer and the drips' splash: on the ground, under every actor, lit by the light mask
//   air    dust and pollen: over the actors, under the light (dust in a torch's pool shows, dark air hides it)
//   glow   the torches' breathing halos and the rats' eyes: after the light, their own light
// Nothing here reads a server value, spends or gates a step; every client draws the same ground. Every piece turns on
// ATMOS_BEAT_MS, so a frame where several move is one paint. `still` (the viewer's Idle animations off) draws none of it.
// ════════════════════════════════════════════════════════════════════════
import { HUNT_ATMOS, ATMOS_BEAT_MS } from '../../data/world/hunt-atmos.js';

/** An integer hash of three numbers, the same on every client. */
function hash3(a, b, c) {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 1440662683);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

const kept = new WeakMap();

/** Is cell (x, y) a wall (solid and not flat water or a chasm)? `flat` names the solid materials that are not walls. */
const wallAt = (map, flat, x, y) => x >= 0 && y >= 0 && x < map.w && y < map.h && map.mask[y * map.w + x] === 1 && !flat.has(map.ground[y * map.w + x]);

/**
 * The map's air, laid once: its static pieces and the spots the moving ones turn on. Null when its row names none.
 * @param {{id: string, w: number, h: number, mask: Uint8Array, ground: string[], lights: {x: number, y: number, radius: number, tint: string}[]}} map
 * @param {number} T
 * @param {object} [rows]  the table (a test plants its own)
 */
export function atmosOf(map, T, rows = HUNT_ATMOS) {
  if (!map || !map.mask) return null;
  const at = kept.get(map);
  if (at && at.T === T && at.rows === rows) return at.air;
  const r = rows[map.id] || null;
  let air = null;
  if (r) {
    const flat = new Set((r.still && r.still.on) || []);
    if (r.drips && r.drips.from) flat.add(r.drips.from);
    const open = (x, y) => x >= 0 && y >= 0 && x < map.w && y < map.h && map.mask[y * map.w + x] === 0;
    const lights = (map.lights || []).map((l) => ({ x: l.x * T, y: l.y * T, r: l.radius * T, tint: l.tint }));
    const inPool = (px, py, share) => lights.some((l) => (px - l.x) ** 2 + ((py - l.y) * 1.15) ** 2 <= (l.r * share) ** 2);
    const still = [], drips = [], glints = [], cells = [];
    for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) {
      const i = y * map.w + x;
      if (r.still && r.still.on.includes(map.ground[i]) && hash3(x, y, 0x5711) % r.still.every === 0) still.push({ x: x * T, y: y * T + 3 + (hash3(x, y, 2) % Math.max(1, T - 6)), p: hash3(x, y, 3) });
      if (!open(x, y)) continue;
      cells.push([x, y]);
      if (!wallAt(map, flat, x, y - 1)) continue;
      if (r.drips && hash3(x, y, 0xd1) % r.drips.every === 0) drips.push({ x: x * T + 4 + (hash3(x, y, 4) % Math.max(1, T - 8)), y: y * T, p: hash3(x, y, 5) % 24 });
      if (r.glints && hash3(x, y, 0x61) % r.glints.every === 0 && !inPool((x + 0.5) * T, (y + 0.5) * T, 1)) glints.push({ x: x * T + 6 + (hash3(x, y, 6) % Math.max(1, T - 14)), y: y * T + 4, p: hash3(x, y, 7) % r.glints.every });
    }
    /* dust or pollen: `n` per hundred open cells, each in its own cell; a lit row keeps only those inside a pool */
    const motes = [];
    if (r.motes) {
      const want = Math.round((cells.length * r.motes.n) / 100);
      for (let k = 0; k < cells.length && motes.length < want * 4; k++) {
        const [x, y] = cells[hash3(k, 0x3d, cells.length) % cells.length];
        const m = { x: x * T + (hash3(x, y, k) % T), y: y * T + (hash3(y, x, k) % T), p: hash3(k, x, y) % 64 };
        if (!r.motes.lit || inPool(m.x, m.y, 0.7)) motes.push(m);
        if (motes.length >= want) break;
      }
    }
    const halos = r.flicker ? lights.filter((l) => r.flicker.tints.includes(l.tint)).map((l, k) => Object.assign({ p: hash3(l.x, l.y, k) }, l)) : [];
    air = { row: r, still, drips, glints, motes, halos };
  }
  kept.set(map, { T, rows, air });
  return air;
}

/* One row's half-width of an ellipse (rx, ry) dy rows from its middle, or -1 past it. */
const halfAt = (rx, ry, dy) => (ry > 0 && Math.abs(dy) <= ry ? Math.floor(rx * Math.sqrt(1 - (dy * dy) / (ry * ry))) : -1);

/**
 * The air in view at clock `t` (ms): { floor, air, glow } lists of rects in art px.
 * @param {object} map  compiled map
 * @param {number} t
 * @param {{ox: number, oy: number, w: number, h: number}} view
 * @param {number} T
 * @param {{still?: boolean, rows?: object}} [o]
 */
export function atmosDraws(map, t, view, T, o = {}) {
  const out = { floor: [], air: [], glow: [] };
  const a = atmosOf(map, T, o.rows);
  if (!a) return out;
  const m = T;   // a tile round the view: a piece just off it costs nothing and never pops in at the edge
  const near = (x, y, w = 1, h = 1) => x + w > view.ox - m && y + h > view.oy - m && x < view.ox + view.w + m && y < view.oy + view.h + m;
  if (o.still) return out;
  const beat = Math.floor(Math.max(0, t) / ATMOS_BEAT_MS);
  /* the water's sheen: a 3 px dash sliding a pixel a beat across its cell, then a lighter pixel at its head */
  for (const s of a.still) {
    if (!near(s.x, s.y, T, 1)) continue;
    const k = (beat + s.p) % (T - 3);
    out.floor.push({ x: s.x + k, y: s.y, w: 3, h: 1, tone: 'atmos-shimmer', n: 16 });
  }
  /* a drip: falls four beats from the wall foot, splashes one, then rests (a 24-beat round from its own place) */
  const fall = a.row.drips ? a.row.drips.fall : 0;
  for (const d of a.drips) {
    if (!near(d.x, d.y, 1, fall + 2)) continue;
    const k = (beat + d.p) % 24;
    if (k < 4) out.floor.push({ x: d.x, y: d.y + Math.round((fall * k) / 4), w: 1, h: 2, tone: 'atmos-drip', n: 16 });
    else if (k === 4) out.floor.push({ x: d.x - 2, y: d.y + fall + 1, w: 1, h: 1, tone: 'atmos-drip', n: 16 }, { x: d.x + 2, y: d.y + fall + 1, w: 1, h: 1, tone: 'atmos-drip', n: 16 });
  }
  /* a mote rises `rise` px a beat through a 24 px column and sways a pixel every four beats */
  const rise = a.row.motes ? a.row.motes.rise : 0, tone = 'atmos-' + (a.row.motes ? a.row.motes.tone : 'mote');
  for (const p of a.motes) {
    const k = (beat + p.p) % 24;
    const x = p.x + (((beat + p.p) >> 2) & 1), y = p.y - rise * k;
    if (near(x, y)) out.air.push({ x, y, w: 1, h: 1, tone, n: 16 });
  }
  /* a torch's halo breathes between two radii, on its own hashed beat */
  for (const l of a.halos) {
    if (!near(l.x - T, l.y - T, 2 * T, 2 * T)) continue;
    const big = (hash3(beat, l.p, 9) & 3) !== 0, cx = Math.round(l.x), cy = Math.round(l.y - T / 4);
    /* a soft breath round the flame, a little above the light's middle (the flame sits on the torch's top): three stacked rings, each a
       faint solid wash on the glow layer (canvas-backend.js pixels `soft`), brightest at the flame */
    for (const [share, n] of [[big ? 0.36 : 0.3, 2], [big ? 0.25 : 0.21, 2], [big ? 0.14 : 0.12, 3]]) {
      const rx = Math.round(T * share), ry = Math.round(rx * 0.85);
      for (let dy = -ry; dy <= ry; dy++) {
        const w = halfAt(rx, ry, dy);
        if (w >= 0) out.glow.push({ x: cx - w, y: cy + dy, w: 2 * w + 1, h: 1, tone: 'atmos-flame', n });
      }
    }
  }
  /* eyes in the dark: open `open` beats in `every`, from each spot's own place */
  const open = a.row.glints ? a.row.glints.open : 0, every = a.row.glints ? a.row.glints.every : 1;
  for (const g of a.glints) {
    if (!near(g.x, g.y, 4, 1) || (beat + g.p) % every >= open) continue;
    out.glow.push({ x: g.x, y: g.y, w: 1, h: 1, tone: 'atmos-glint', n: 16 }, { x: g.x + 3, y: g.y, w: 1, h: 1, tone: 'atmos-glint', n: 16 });
  }
  return out;
}
