// src/data/world/dressing/wyvern_roost.js — THE WYVERN ROOST: crag shelves where wyverns nest and bring down the hill flocks. Rows read by ./dress.js.
// The standing pieces (the boulders, the stick nests, the fleece on its stone, the pines, the nest ledge) are the map row's own; these
// are what lies on the ground: shells from the nests, the bones of what the wyverns carried up, scree off the crag, dead shrubs, clawed slabs.
export default Object.freeze([
  /* the north-west shelf: the fledglings' nests, shells everywhere */
  { ids: ['wr_eggshells', 'wr_bone_pile', 'wr_eggshells'], box: [4, 2, 23, 9], where: 'floor', clusters: 2, per: [2, 3], spread: 2, gap: 6, seed: 1 },
  /* the north-east shelf: the ledge wyverns' kills */
  { ids: ['wr_bone_pile', 'wr_claw_rock', 'wr_scree'], box: [36, 2, 56, 11], where: 'floor', clusters: 2, per: [2, 3], spread: 2, gap: 6, seed: 2 },
  /* the west shelves: scree off the crag, a dead shrub in the wind */
  { ids: ['wr_scree', 'wr_dead_shrub', 'wr_bone_pile'], box: [6, 13, 21, 25], where: 'floor', clusters: 2, per: [2, 3], spread: 2, gap: 6, seed: 3 },
  /* the east shelf under the nest ledge: the brood's leavings */
  { ids: ['wr_eggshells', 'wr_bone_pile', 'wr_claw_rock'], box: [38, 16, 57, 25], where: 'floor', clusters: 2, per: [2, 3], spread: 2, gap: 5, seed: 4 },
  /* the south shelves: the bulls' and the crags' ground, bones and clawed rock */
  { ids: ['wr_bone_pile', 'wr_claw_rock', 'wr_scree'], box: [4, 29, 57, 37], where: 'floor', clusters: 4, per: [1, 2], spread: 2, gap: 7, seed: 5 },
  /* the ground: scree and dead shrubs along the crag's foot */
  { ids: ['wr_scree', 'wr_dead_shrub'], where: 'edge', clusters: 4, per: [1, 2], spread: 2, gap: 8, seed: 6 },
]);
