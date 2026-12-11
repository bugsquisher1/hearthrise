// src/data/world/dressing/burning_tower.js — THE BURNING TOWER: the Great Hearth's chimney, black with a hundred years of ash. Rows read by ./dress.js.
export default Object.freeze([
  { id: 'tower_ash_heap', where: 'floor', clusters: 2, per: [1, 2], spread: 2, gap: 4, seed: 1 },
  { id: 'tower_ash_heap', where: 'corner', clusters: 3, per: [1, 1], spread: 1, gap: 5, seed: 2 },
  /* the flue's walls: the climbing irons the sweeps hung, soot doors, the Hold's banners faded black */
  { ids: ['tower_climbing_irons', 'tower_soot_door', 'kh_banner_hung'], where: 'wall', clusters: 10, per: [1, 1], spread: 1, gap: 2, seed: 3 },
  /* the sweeps who climbed it (lane/art-gen-1210b): a dropped brush and cap, sooty prints, a tipped cinder bucket, a snapped ladder */
  { ids: ['tower_soot_prints', 'tower_dropped_brush', 'tower_sweep_cap', 'tower_cinder_bucket', 'tower_broken_ladder'], where: 'edge', clusters: 3, per: [1, 1], spread: 1, gap: 7, seed: 32 },
  /* the leavings of who came before (lane/art-gen-1210b, p2) */
  { ids: ['tower_fallen_bricks', 'tower_scorch_mark', 'tower_dropped_rods', 'tower_soot_sack_torn', 'tower_burnt_glove'], where: 'open', clusters: 1, per: [1, 2], spread: 2, gap: 6, seed: 41 },
]);
