// ════════════════════════════════════════════════════════════════════════
// src/data/clan-requests.js — SUPPLY REQUESTS: A MEMBER ASKS THE CLAN FOR GOODS, AND CLAN MATES SEND THEM FROM STORAGE (3903-clan-requests.sql).
//
// One open request an account. Goods are what the Market sells that is not gear, a cache or an Imbuement: materials, food, drinks and whetstones.
// Worth is the item's book value, or the Shop's price where the Shop sells it for more. The day's worth is counted for the account that sends and for the one that receives, in whatever clan.
// tests/clan-requests-db.mjs holds the server's row to these numbers.
// ════════════════════════════════════════════════════════════════════════
export const CLAN_REQUESTS = Object.freeze({
  switch: 'clan_requests',
  hours: 48,          // a request stands this long
  dayValue: 30000,    // gp of book value an account sends in a day, and gp it receives; also the most one request asks for
  bookMax: 1250,      // the dearest single item that can be asked for
  qtyMax: 2000,
  asksDay: 4,         // requests an account posts in a day
  rareHours: 4,       // a find rarer than one in this many hunted hours cannot be asked for: `never` lists them, held by tests/clan-requests-db.mjs
  never: Object.freeze(['hall_key', 'rooks_whistle', 'seam_jasper', 'alpha_fang', 'verdigris_cake', 'road_carnelian', 'bear_claw', 'mosslight_clump', 'crown_shard', 'rat_kings_knot', 'den_knot', 'queens_comb']),
  youngDays: 3,       // an account sends nothing until this long after its first hero was made; it may ask from the start
});
/** The amounts the page offers; the server takes any whole number up to the limits. */
export const REQUEST_AMOUNTS = Object.freeze([10, 25, 50, 100, 250, 500, 1000]);
