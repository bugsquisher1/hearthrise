// src/data/world/dressing/burning_tower.js — THE BURNING TOWER: the Great Hearth's chimney, black with a hundred years of ash. Rows read by ./dress.js.
export default Object.freeze([
  { id: 'tower_ash_heap', where: 'floor', clusters: 4, per: [1, 2], spread: 2, gap: 4, seed: 1 },
  { id: 'tower_ash_heap', where: 'corner', clusters: 3, per: [1, 1], spread: 1, gap: 5, seed: 2 },
  /* the flue's walls: the climbing irons the sweeps hung, soot doors, the Hold's banners faded black */
  { ids: ['tower_climbing_irons', 'tower_soot_door', 'kh_banner_hung'], where: 'wall', clusters: 10, per: [1, 1], spread: 1, gap: 2, seed: 3 },
]);
