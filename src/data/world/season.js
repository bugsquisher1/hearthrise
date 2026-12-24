// ════════════════════════════════════════════════════════════════════════
// src/data/world/season.js — WHAT STANDS IN HAVORA FOR A FEW DAYS OF THE YEAR (display only).
//
// Tyler 2026-12-23: "we should put a christmas tree with some presents on the left side of the hearth for the next week or so."
// A row stands between its two instants on the viewer's clock and is gone after, with no release (src/world/town-season.js). It is drawn, never
// placed in the map: it blocks no step, opens nothing, and the walk mask, the stands and the server know nothing of it.
//   from, until  the first instant it stands and the first it does not
//   props        [sprite, x, y] in plan coordinates (town/plan.js), fractions of a tile allowed; the first is the one that fades when it hides your hero
// THE TREE's foot is on the Hearth's west log stack (stations.js HEARTH_PROPS, x111 y46, a tile nobody walks) between the wing's end and the
// square's west stands (x107-109), so no hero at a stand is behind it. Its art: tools/world-art/season-art.mjs.
//   snow         snow lying on the town's open ground (src/world/town-snow.js lays it), drawn flat under everything that stands: how much of
//                each ground it covers (0 none, 1 all; a ground not named carries none), and where a fire has melted it: [x, y, clear], none
//                within `clear` tiles and only the last flakes just past it
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════
export const SEASONS = Object.freeze([
  Object.freeze({ id: 'christmas', set: 'season', from: '2026-12-23T00:00:00Z', until: '2027-01-02T06:00:00Z',   // through January 1, US Central
    props: Object.freeze([Object.freeze(['season_tree', 110.1875, 46]), Object.freeze(['season_gifts', 110.3125, 46.5])]),
    snow: Object.freeze({ cover: Object.freeze({ '.': 0.86, '=': 0.7, ':': 0.72, _: 0.7 }), melt: Object.freeze([Object.freeze([118, 47, 9.5])]) }) }),
]);
