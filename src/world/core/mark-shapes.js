// ════════════════════════════════════════════════════════════════════════
// src/world/core/mark-shapes.js — A DANGER MARK AS HARD PIXELS (the area spells' warning, design §5 and §6).
//
// PURE. The hunt scene's marks (src/hunt-view/spell-marks.js) in tiles become rectangles in art px, so the
// canvas draws them with fillRect alone: whole pixels, no smoothing, no glow (ART_DIRECTION §2, §3), and the
// null backend's tests read exactly what the canvas paints. A mark sits ON THE GROUND, under every actor
// (canvas-backend.js draws it after the shadows and before the sprites): it never hides a unit.
//   ground  a marked spell's tiles: a FINISHED TELEGRAPH, never a debug box (lane/hunt-atmosphere 2026-12-06: the old even
//           wash under a diagonal hazard hatch read as a developer overlay). The shape's tiles are an ordered dither of the
//           mark's colour (the pixels set are the density, so it reads translucent with no alpha), and the windup FILLS IT
//           FROM THE MIDDLE OUT: a tile is `reached` once the windup's share passes its distance from the shape's middle, and
//           a reached tile is denser; the whole shape thickens again in the last quarter. The outer edge is a solid 1 art px
//           line (2 in the last quarter), its convex corners cut by a pixel (the cut-corner standard every wall edge keeps).
//           A one-tile hole the shape closes round (a ring's caster stands in it) is drawn filled: one shape, never a box
//   group   a group spell on one hero: a 2:1 ground ring at its feet that closes in from 1.5 tiles across to half a
//           tile as the windup fills, solid, the dither inside it deepening with the windup
// A fill rect is [x, y, w, h, n]: n of 16 pixels of the 4 x 4 Bayer order set. Colours are the canvas's (--world-mark-fill
// the dither, --world-mark-line the edge, in tokens.css). The Danger marks slider (src/data/fx-alpha.js, 0.5..1) thins
// the dither; the line is always solid. A mark never blinks (design §5): it only steps with the windup's eighths.
// ════════════════════════════════════════════════════════════════════════

/* The dither densities (of 16): a tile the fill has not reached, one it has, and every tile in the last quarter (heavyFrom).
   The ring: its half-width at an empty windup and at the landing, in tiles. */
export const MARK_LOOK = Object.freeze({ restN: 4, reachN: 8, heavyN: 10, heavyFrom: 0.75, ringFrom: 0.75, ringTo: 0.3 });

/** A density scaled by the Danger marks slider, never under one pixel in 16. */
const dens = (n, a) => Math.max(1, Math.min(16, Math.round(n * a)));

function groundShape(m, T) {
  const on = new Set(m.tiles.map(([x, y]) => x + ',' + y));
  const has = (x, y) => on.has(x + ',' + y);
  /* a one-tile hole the shape closes round on all four sides is part of its look */
  const tiles = m.tiles.slice();
  for (const [x, y] of m.tiles) for (const [hx, hy] of [[x + 1, y], [x, y + 1]]) {
    if (!has(hx, hy) && has(hx - 1, hy) && has(hx + 1, hy) && has(hx, hy - 1) && has(hx, hy + 1)) { on.add(hx + ',' + hy); tiles.push([hx, hy]); }
  }
  const heavy = m.fill >= MARK_LOOK.heavyFrom, th = heavy ? 2 : 1, a = Math.max(0, Math.min(1, m.alpha));
  /* the middle the fill grows from, and each tile's share of the way to the shape's farthest tile */
  const mx = tiles.reduce((s, [x]) => s + x, 0) / tiles.length, my = tiles.reduce((s, [, y]) => s + y, 0) / tiles.length;
  const far = Math.max(1e-9, ...tiles.map(([x, y]) => Math.hypot(x - mx, y - my)));
  const fill = [], line = [];
  for (const [x, y] of tiles) {
    const px = x * T, py = y * T;
    const reached = Math.hypot(x - mx, y - my) / far <= m.fill + 1e-9;
    fill.push([px, py, T, T, dens(heavy ? MARK_LOOK.heavyN : reached ? MARK_LOOK.reachN : MARK_LOOK.restN, a)]);
    const L = !has(x - 1, y), R = !has(x + 1, y), U = !has(x, y - 1), D = !has(x, y + 1);
    const l = L ? th : 0, r = R ? th : 0, u = U ? th : 0, d = D ? th : 0;
    if (U) line.push([px + l, py, T - l - r, th]);
    if (D) line.push([px + l, py + T - th, T - l - r, th]);
    if (L) line.push([px, py + u, th, T - u - d]);
    if (R) line.push([px + T - th, py + u, th, T - u - d]);
  }
  return { fill, line };
}

/* One row's half-width of a 2:1 ellipse of half-width rx and half-height ry, dy rows from its middle. */
const halfAt = (rx, ry, dy) => (ry > 0 && Math.abs(dy) <= ry ? Math.floor(rx * Math.sqrt(1 - (dy * dy) / (ry * ry))) : -1);

function groupShape(m, T) {
  const cx = Math.round((m.x + 0.5) * T), cy = Math.round((m.y + 1) * T) - Math.round(T / 5);
  const rx = Math.max(4, Math.round(T * (MARK_LOOK.ringFrom - (MARK_LOOK.ringFrom - MARK_LOOK.ringTo) * m.fill)));
  const ry = Math.max(2, Math.round(rx / 2));
  const n = dens(m.fill >= MARK_LOOK.heavyFrom ? MARK_LOOK.heavyN : MARK_LOOK.restN + Math.round((MARK_LOOK.reachN - MARK_LOOK.restN) * m.fill), Math.max(0, Math.min(1, m.alpha)));
  const fill = [], line = [];
  for (let dy = -ry; dy <= ry; dy++) {
    const wo = halfAt(rx, ry, dy), wi = halfAt(rx - 2, ry - 1, dy);
    if (wo < 0) continue;
    if (wi < 0) { line.push([cx - wo, cy + dy, 2 * wo + 1, 1]); continue; }
    line.push([cx - wo, cy + dy, wo - wi, 1], [cx + wi + 1, cy + dy, wo - wi, 1]);
    fill.push([cx - wi, cy + dy, 2 * wi + 1, 1, n]);
  }
  return { fill, line };
}

/**
 * The scene's marks as rectangles in art px: [{ fill: [[x, y, w, h, n]], line: [[x, y, w, h]] }] (n: the fill's dither density).
 * @param {{kind: string, tiles?: number[][], x?: number, y?: number, fill: number, alpha: number}[]} marks
 * @param {number} T  the map's tile size in art px
 */
export function markShapes(marks, T) {
  const out = [];
  for (const m of marks || []) {
    const s = m.kind === 'group' ? groupShape(m, T) : m.kind === 'ground' && Array.isArray(m.tiles) ? groundShape(m, T) : null;
    if (s) out.push(s);
  }
  return out;
}
