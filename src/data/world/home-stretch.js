// src/data/world/home-stretch.js — HOW EACH PROPERTY RUNG'S HOME GROWS OUT OF THE COTTAGE (data; lane/art-gen 2026-12-07).
//
// A bigger home is the cottage map stretched: `cols[c] = n` repeats the cottage's 32 px column c n more times, `rows[r] = n` its row r.
// Column 6 runs through the house's floor and its north and south walls, column 19 through open grass and the yard's dirt, column 0
// through the west grass; row 5 through the house's floor, the lane and the grass. Rows 0 and 13 grow the map's own edges: a window taller
// than the home repeats its two outermost rows (canvas-backend.js edgeFill), so those are open ground, never the roof or a verge. The painted ground (tools/world-art/home-grounds.mjs),
// the map rows (./maps/home_<tier>.js) and the room layouts (./house-layouts.js) all read this one table, so a cottage tile lands on
// the same painted cell in every home. Each rung is visibly bigger than the last: a wider, deeper house and a wider yard.
// The Manor and the Keep are not stretched: each has its own painted ground (tools/world-art/home-grounds.mjs HOME_PAINTED).
// Display data only. PURE ESM.

export const HOME_STRETCH = Object.freeze([
  Object.freeze({ tier: 'homestead', cols: Object.freeze({ 0: 1, 6: 3, 19: 3 }), rows: Object.freeze({ 0: 2, 5: 2, 13: 2 }) }),
  Object.freeze({ tier: 'farmstead', cols: Object.freeze({ 0: 2, 6: 6, 19: 6 }), rows: Object.freeze({ 0: 2, 5: 4, 13: 2 }) }),
]);

/** The cottage index each cell of a stretched axis of `n` cells shows: [0, 0, 1, 2, ...] when cell 0 is repeated once. */
export function stretchAxis(n, dup) {
  const out = [];
  for (let i = 0; i < n; i++) for (let k = 0; k <= (dup[i] || 0); k++) out.push(i);
  return out;
}

/** Where cottage index `i` lands on a stretched axis (its first copy). */
export function stretched(i, dup) {
  let d = i;
  for (const [c, n] of Object.entries(dup)) if (Number(c) < i) d += n;
  return d;
}

/** A cottage tile [x, y] on a tier's home. */
export const homeTile = (spec, x, y) => [stretched(x, spec.cols), stretched(y, spec.rows)];
