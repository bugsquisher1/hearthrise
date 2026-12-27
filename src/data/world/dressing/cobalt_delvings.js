// src/data/world/dressing/cobalt_delvings.js — THE COBALT DELVINGS: the kobolds took the mine back, and blue caps grow where the props are wet.
// Rows read by ./dress.js. The standing pieces and the lights are the map row's own (src/data/grounds/cobalt_delvings/map.js); this lies at the foot of the rock.
export default Object.freeze([
  /* ore that never got to the tub */
  { ids: ['cd_spill_decal', 'cd_spill_decal', 'pebbles'], where: 'edge', clusters: 7, per: [2, 3], spread: 1, gap: 8, seed: 1 },
  /* what comes down off the roof */
  { ids: ['pebbles', 'pebbles', 'cd_rope_ladder'], where: 'edge', clusters: 6, per: [2, 3], spread: 1, gap: 8, seed: 2 },
  /* caps, wherever it drips */
  { ids: ['cd_cap_cluster', 'cd_cap_cluster', 'cd_cap_cluster'], where: 'edge', clusters: 5, per: [2, 3], spread: 1, gap: 10, seed: 3 },
  /* and the ones the kobolds blamed on somebody else */
  { ids: ['bones', 'skull'], where: 'edge', clusters: 3, per: [2, 2], spread: 1, gap: 14, seed: 4 },
]);
