// ════════════════════════════════════════════════════════════════════════
// src/data/world/dressing/dress.js — A GROUND'S DRESSING ROWS, LAID ON ITS MAP.
//
// A hunting ground's floor is one painted tile and a handful of hand-placed props, so a long hunt shows the same cobble and the
// same gravel for hours (Tyler 2026-12-06). Dressing is the floor's own wear and the ground's story, written as ROWS in
// ./<ground>.js and laid here, never as code in the map: scattered litter that gathers where litter gathers (against a wall, at the
// water, in a corner, along a lane), explicit runs (a drain, a line of grates) and story props placed by hand.
//
// Only OPEN classes are dressed: a decal lies flat, a hung sprite hangs on a wall face. Neither blocks a step, so a ground's mask
// hash, its pull tiles and its packs never move (tests/ground-dressing.mjs DR-4). Same rows, same map: a pure function of the
// map's grid and objects, the rows and a seed per row, no clock and no Math.random.
//
// A ROW (one object per rule; `id` or `ids` names the sprite, an `ids` list picks per placement):
//   scatter   { ids|id, where, clusters, per: [min, max], spread, gap, seed, box?, near?: { id, r } }
//             `clusters` seeds of `per` pieces within `spread` tiles of the seed, seeds at least `gap` tiles apart, every piece on a
//             cell the `where` allows:
//               floor | edge (a wall or a thicket beside it) | wallrow (the floor row under a wall face) | shore (water or a chasm
//               beside it) | open (all eight neighbours floor) | lane (a floor run one tile wide) | corner (two walls meeting)
//               | wall (a hung sprite: the wall cell over floor)
//             `box` [x0, y0, x1, y1] limits it; `near` limits it to a radius round every placed object of that id.
//   clear     { clear: [[x, y], ...] }             lays nothing, and keeps those tiles and the eight round each bare; last, so no row's seed moves
//   line      { ids|id, line: [x0, y0, x1, y1], every? }   a straight or diagonal run (a drain, a row of grates)
//   at        { ids|id, at: [[x, y], …] }                   story props, by hand
//   beneath   { ids|id, beneath: 'pipe_outflow', dy? }      under every placed object of that id (a stain under an outflow)
// PURE ESM. Data only: no DOM, no state.
// ════════════════════════════════════════════════════════════════════════
import { MATERIALS } from '../terrain.js';

/** An integer hash of (x, y, seed): uint32. */
function h32(x, y, seed) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul((seed | 0) ^ 0x5bd1e995, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  return (h ^ (h >>> 15)) >>> 0;
}

/* floors a piece of litter is never laid on: a bridge's deck */
const NEVER_ON = Object.freeze(['planks']);

/**
 * The dressing of `row` under `rules`: [{ id, x, y }] in (y, x) order.
 * @param {{ rows: readonly string[], legend: Object<string, string>, objects: readonly {id: string, x: number, y: number}[],
 *   spawns?: readonly (readonly number[])[], start?: readonly number[], exits?: readonly {x: number, y: number}[], path?: readonly (readonly number[])[] }} row
 * @param {readonly object[]} rules
 * @returns {{ id: string, x: number, y: number }[]}
 */
export function dressObjects(row, rules) {
  const H = row.rows.length, W = row.rows[0].length;
  const mat = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? null : MATERIALS[row.legend[row.rows[y][x]]]);
  const solid = (x, y) => { const m = mat(x, y); return !m || m.solid === true; };
  const wallish = (x, y) => { const m = mat(x, y); return !!m && m.solid === true && m.flat !== true; };
  const flat = (x, y) => { const m = mat(x, y); return !!m && m.solid === true && m.flat === true; };
  const floor = (x, y) => !solid(x, y) && !NEVER_ON.includes(row.legend[row.rows[y][x]]);
  const N4 = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  const N8 = [...N4, [1, -1], [1, 1], [-1, 1], [-1, -1]];
  const WHERE = {
    floor: (x, y) => floor(x, y),
    edge: (x, y) => floor(x, y) && N4.some(([dx, dy]) => wallish(x + dx, y + dy)),
    wallrow: (x, y) => floor(x, y) && wallish(x, y - 1),
    shore: (x, y) => floor(x, y) && N4.some(([dx, dy]) => flat(x + dx, y + dy)),
    open: (x, y) => floor(x, y) && N8.every(([dx, dy]) => !solid(x + dx, y + dy)),
    lane: (x, y) => floor(x, y) && ((solid(x, y - 1) && solid(x, y + 1)) || (solid(x - 1, y) && solid(x + 1, y))),
    corner: (x, y) => floor(x, y) && [[0, -1, -1, 0], [0, -1, 1, 0], [0, 1, -1, 0], [0, 1, 1, 0]].some(([ax, ay, bx, by]) => solid(x + ax, y + ay) && solid(x + bx, y + by)),
    wall: (x, y) => wallish(x, y) && !solid(x, y + 1) && floor(x, y + 1),
  };
  /* cells nothing is laid on: the hero's start, the exits, every spawn tile, a `clear` row's tiles with the eight round each, and the patrol path */
  /* the patrol path's corners are joined by straight 8-way legs, closed: every cell of the loop is kept */
  const loop = [];
  (row.path || []).forEach(([x0, y0], i, p) => {
    const [x1, y1] = p[(i + 1) % p.length], n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let k = 0; k <= n; k++) loop.push(x0 + Math.sign(x1 - x0) * k + ',' + (y0 + Math.sign(y1 - y0) * k));
  });
  const kept = new Set([...(row.spawns || []).map(([x, y]) => x + ',' + y), ...rules.flatMap((r) => r.clear || []).flatMap(([x, y]) => [-1, 0, 1].flatMap((a) => [-1, 0, 1].map((b) => (x + a) + ',' + (y + b)))), ...(row.exits || []).map((e) => e.x + ',' + e.y), ...(row.start ? [row.start[0] + ',' + row.start[1]] : []), ...loop]);
  const taken = new Set(row.objects.map((o) => o.x + ',' + o.y));
  const out = [];
  const put = (id, x, y) => { out.push({ id, x, y }); taken.add(x + ',' + y); };
  const ok = (x, y, where) => WHERE[where](x, y) && !taken.has(x + ',' + y) && !kept.has(x + ',' + y);
  const pickId = (r, x, y, seed) => (r.ids ? r.ids[h32(x, y, seed + 17) % r.ids.length] : r.id);

  rules.forEach((r, ri) => {
    const seed = ((r.seed | 0) * 7919 + ri * 104729 + 13) | 0;
    if (r.clear) return;
    if (r.at) { for (const [x, y] of r.at) put(pickId(r, x, y, seed), x, y); return; }
    if (r.line) {
      const [x0, y0, x1, y1] = r.line, n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)), every = r.every || 1;
      for (let i = 0; i <= n; i += every) {
        const x = x0 + Math.round(((x1 - x0) * i) / (n || 1)), y = y0 + Math.round(((y1 - y0) * i) / (n || 1));
        if (floor(x, y) && !taken.has(x + ',' + y)) put(pickId(r, x, y, seed), x, y);
      }
      return;
    }
    if (r.beneath) {
      for (const o of row.objects.filter((q) => q.id === r.beneath)) {
        const dy = (r.dy || 1), x = o.x, y = o.y + dy;
        if (floor(x, y) && !taken.has(x + ',' + y)) put(pickId(r, x, y, seed), x, y);
      }
      return;
    }
    const where = r.where || 'floor';
    const anchors = r.near ? row.objects.filter((q) => q.id === r.near.id) : null;
    const inBox = (x, y) => !r.box || (x >= r.box[0] && y >= r.box[1] && x <= r.box[2] && y <= r.box[3]);
    const nearOk = (x, y) => !anchors || anchors.some((q) => Math.max(Math.abs(q.x - x), Math.abs(q.y - y)) <= r.near.r);
    const allowed = (x, y) => inBox(x, y) && nearOk(x, y) && ok(x, y, where);
    const cells = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (allowed(x, y)) cells.push([x, y, h32(x, y, seed)]);
    cells.sort((a, b) => a[2] - b[2] || a[1] - b[1] || a[0] - b[0]);
    const gap = r.gap == null ? 5 : r.gap, spread = r.spread == null ? 2 : r.spread, [lo, hi] = r.per || [1, 1];
    const seeds = [];
    for (const [x, y] of cells) {
      if (seeds.length >= (r.clusters || 1)) break;
      if (seeds.some(([sx, sy]) => Math.max(Math.abs(sx - x), Math.abs(sy - y)) < gap)) continue;
      seeds.push([x, y]);
    }
    seeds.forEach(([sx, sy], si) => {
      /* an earlier seed's piece may have taken this seed's tile */
      if (taken.has(sx + ',' + sy)) return;
      put(pickId(r, sx, sy, seed), sx, sy);
      const n = lo + (h32(sx, sy, seed + 5) % (hi - lo + 1)) - 1;
      for (let k = 0; k < n; k++) {
        for (let tries = 0; tries < 8; tries++) {
          const hh = h32(si * 31 + k, tries, seed + 9);
          const x = sx + (hh % (2 * spread + 1)) - spread, y = sy + ((hh >>> 8) % (2 * spread + 1)) - spread;
          if (!allowed(x, y)) continue;
          put(pickId(r, x, y, seed), x, y);
          break;
        }
      }
    });
  });
  return out.sort((a, b) => a.y - b.y || a.x - b.x || (a.id < b.id ? -1 : 1));
}
