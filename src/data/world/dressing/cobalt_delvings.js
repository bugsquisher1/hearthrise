// src/data/world/dressing/cobalt_delvings.js — THE COBALT DELVINGS: kobolds dig blue ore in the dark and spill a good part of it on the way out.
// Rows read by ./dress.js; the boxes are the pack's pockets (src/data/grounds/cobalt_delvings/pack.js). The standing pieces are the map row's own.
export default Object.freeze([
  /* the way in: blue ore spilled off the trams */
  { ids: ['cd_spill_decal', 'cw_rubble', 'cd_rope_ladder'], box: [3, 25, 18, 37], where: 'floor', clusters: 2, per: [2, 3], spread: 2, gap: 5, seed: 1 },
  /* the cutting floor: snapped picks and loose stone */
  { ids: ['cw_snapped_pick', 'cw_rubble', 'cd_spill_decal'], box: [19, 25, 37, 35], where: 'floor', clusters: 2, per: [2, 3], spread: 2, gap: 5, seed: 2 },
  /* the caps' galleries: ladders nobody climbs back up */
  { ids: ['cd_rope_ladder', 'mushrooms', 'cw_rubble'], box: [40, 23, 56, 37], where: 'floor', clusters: 2, per: [2, 3], spread: 2, gap: 5, seed: 3 },
  /* the lampers' turn: candle ends and a dropped lantern */
  { ids: ['cw_candle_stubs', 'mh_lantern_dropped', 'cd_spill_decal'], box: [22, 3, 38, 15], where: 'floor', clusters: 2, per: [2, 3], spread: 2, gap: 5, seed: 4 },
  /* the creepers' props: stone the roots pulled down */
  { ids: ['cw_rubble', 'pebbles', 'cd_rope_ladder'], box: [40, 3, 57, 11], where: 'floor', clusters: 2, per: [2, 3], spread: 2, gap: 5, seed: 5 },
  /* Gaffer Nibb's shrine: his candles and his ore */
  { ids: ['cw_candle_stubs', 'cd_spill_decal', 'skull'], box: [6, 4, 20, 11], where: 'floor', clusters: 1, per: [2, 3], spread: 2, gap: 5, seed: 6 },
  /* the ground: what gathers against the bank */
  { ids: ['pebbles', 'cw_rubble', 'cd_spill_decal'], where: 'edge', clusters: 4, per: [2, 3], spread: 2, gap: 8, seed: 7 },
]);
