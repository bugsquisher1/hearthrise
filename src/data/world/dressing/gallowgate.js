// src/data/world/dressing/gallowgate.js — GALLOWGATE: the body-takers dig at night and drag what they find to the Shaft Head.
// Rows read by ./dress.js. The standing pieces and the lights are the map row's own (src/data/grounds/gallowgate/map.js); this lies at the foot of the banks.
export default Object.freeze([
  /* what the banks have let go of */
  { ids: ['pebbles', 'pebbles', 'bones'], where: 'edge', clusters: 7, per: [2, 3], spread: 1, gap: 8, seed: 1 },
  /* where they went up and down with it */
  { ids: ['gg_footprints', 'gg_footprints', 'gg_rope_coil'], where: 'edge', clusters: 6, per: [2, 3], spread: 1, gap: 10, seed: 2 },
  /* and what was not worth the carrying */
  { ids: ['bones', 'skull'], where: 'edge', clusters: 4, per: [2, 2], spread: 1, gap: 14, seed: 3 },
]);
