// src/data/world/dressing/the_saltings.js — THE SALTINGS: Krell's salt works, brine pans boiled on the Pyre Field's coals. Rows read by ./dress.js.
// The standing pieces and the lights are the map row's own (src/data/grounds/the_saltings/map.js); this lies at the foot of the hills.
export default Object.freeze([
  /* the Cold Pans: a pan that cracked, and the buckets that fill the rest */
  { ids: ['salt_pan_cracked', 'salt_brine_buckets', 'pebbles'], box: [2, 24, 20, 38], where: 'edge', clusters: 3, per: [2, 3], spread: 1, gap: 7, seed: 1 },
  /* the Boiling Shed and the Crust: raked, sacked, and what the gulls leave */
  { ids: ['salt_rake', 'salt_sacks', 'bones'], box: [21, 28, 58, 37], where: 'edge', clusters: 5, per: [2, 3], spread: 1, gap: 7, seed: 2 },
  /* the Coal Stack: what fell off the barrows */
  { ids: ['corner_rubble', 'pebbles', 'salt_rake'], box: [36, 2, 58, 11], where: 'edge', clusters: 3, per: [2, 3], spread: 1, gap: 7, seed: 3 },
  /* the chapel: the salt the priests keep back */
  { ids: ['salt_sacks', 'salt_brine_buckets', 'salt_sacks'], box: [2, 3, 32, 11], where: 'edge', clusters: 3, per: [2, 3], spread: 1, gap: 7, seed: 4 },
]);
