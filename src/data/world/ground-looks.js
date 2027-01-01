// ════════════════════════════════════════════════════════════════════════
// src/data/world/ground-looks.js — A HUNTING GROUND'S OTHER LOOKS: the same place on another day (display only).
//
// Tyler, 2026-12-27, on Wickstead: "making this a rare environmental variation that occasionally appears during hunts." Most of the time the farm is as it is; now and
// then the wheat is on fire, cut, left to rot, or under rain. It is the world's own day: picked from the server's clock (lookOf), so every party there sees the same one.
// A look changes no tile a hero walks, no monster and no number.
//   of       how many stretches of LOOK_MS in a hundred have it; the rest have none
//   paint    [terrain, its part of the ground's sheet]: painted by the ground's own painter (LOOK_BOX is where it lies, in tiles: x, y, width, height)
// What moves and what lights it: a row under the look's key, `<map>:<look>`, in hunt-stir.js, pool-light.js LIT_SPOTS and hunt-light.js; without one it has the ground's own.
// PURE ESM. Data, and the pick.
// ════════════════════════════════════════════════════════════════════════

/** The part of a ground's sheet its looks paint again, in tiles: x, y, width, height. */
export const LOOK_BOX = Object.freeze({ wickstead: Object.freeze([21, 12, 7, 15]) });

const look = (id, of, o = {}) => Object.freeze({ id, of, paint: null, ...o });

export const GROUND_LOOKS = Object.freeze({
  wickstead: Object.freeze([
    look('burning', 7, { paint: 'wickstead_burning' }),
    look('harvested', 8, { paint: 'wickstead_harvested' }),
    look('abandoned', 6, { paint: 'wickstead_abandoned' }),
    look('rain', 9),
  ]),
});

/** How long a ground keeps one look (two hours). */
export const LOOK_MS = 7200000;

/** `map`'s look at server time `at` (ms): '<map>:<look>', or `map` itself on an ordinary day. */
export function lookOf(map, at, looks = GROUND_LOOKS) {
  if (!Object.hasOwn(looks, map) || !(at > 0)) return map;
  let h = 2166136261;
  for (const c of map + Math.floor(at / LOOK_MS)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  h ^= h >>> 15; h = Math.imul(h, 2246822519); h ^= h >>> 13;
  let n = (h >>> 0) % 100;
  for (const l of looks[map]) { if (n < l.of) return map + ':' + l.id; n -= l.of; }
  return map;
}

/** Map row `row` as each of its looks: { '<map>:<look>': row }. Its grid, monsters and paths are the row's own, and its props still wait to be read (dressing/index.js). */
export function lookRows(row, looks = GROUND_LOOKS) {
  return Object.fromEntries((looks[row.id] || []).map((l) => [row.id + ':' + l.id, Object.freeze(Object.defineProperties({}, {
    ...Object.getOwnPropertyDescriptors(row), look: { value: row.id + ':' + l.id, enumerable: true },
    patches: { value: l.paint ? [{ terrain: l.paint, rect: LOOK_BOX[row.id] }] : [], enumerable: true } }))]));
}
