// ════════════════════════════════════════════════════════════════════════
// src/data/supply-perks.js — WHAT A CRAFTED SUPPLY DOES BESIDE ITS OWN JOB (Tyler 2026-12-25: "lets make crafted drinks more unique. Like some
// also grant movement speed or a short attack speed buff etc. double dip so it's not the same food that can be purchased", "food too",
// "arrows and shit too", "make it all worth crafting").
//
// One row an item: the status it leaves (src/data/statuses.js: its numbers and its time are there, never here). A SHOP SUPPLY HAS NONE: the
// engine asks which line a use was paid from (src/core/hunt/supply-perks.js), so Thin Carrot Juice on a slot whose hero carries Carrot Juice
// drinks the crafted one and gets its effect, and the same slot gets none once the Shop pays.
//
//   DRINKS  a short effect, good for the pace of a fight    MEALS  a minute's effect, good for staying in it
//   One drink effect and one meal effect a hero at a time: another drink's replaces it, the same one starts its time again.
//   CHARGES (arrows, bolts, whetstones) by metal: each basic attack that lands with one leaves it, on the monster or on the hero.
// RUNES HAVE NONE: a crafted rune already hits a third harder than the Shop's (supply-basics.js BASIC_EFFECT_SHARE), measured at +10 to +16%
// XP for a party, and that is their reason to be made.
//
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════

const row = (status, o) => Object.freeze({ status, ...(o || {}) });

/* item id -> { status, party? } (`party`: every living hero of the party gets it) */
export const MEAL_PERKS = Object.freeze({
  /* drinks */
  turnip_juice: row('quick_step', { party: true }),
  carrot_juice: row('limber'),
  tomato_juice: row('high_color'),
  pumpkin_cider: row('good_cheer'),
  goldenroot_tea: row('clear_head'),
  emberfruit_cordial: row('fire_in_hand'),
  /* meals */
  cooked_shrimp: row('well_fed'),
  roast_rat: row('scurry'),
  roast_wolf: row('wolfish'),
  cooked_trout: row('light_supper'),
  bear_steak: row('thick_set'),
  cooked_pikeperch: row('bristle_bones'),
  cooked_goldgill: row('clear_broth'),
  cooked_lobster: row('hard_shelled'),
  cooked_swordfish: row('sword_arm'),
  cooked_frostfin: row('cold_hands'),
  cooked_shark: row('blood_up'),
  cooked_moonfish: row('moonlit'),
});

/* metal -> the status a landed basic attack leaves (`on`: the monster struck, or the hero who struck it) */
const METALS = Object.freeze({
  iron: row('iron_barbs', { on: 'target' }),
  steel: row('steel_edge', { on: 'target' }),
  mithril: row('mithril_light', { on: 'self' }),
  rune: row('rune_mark', { on: 'target' }),
  ember: row('ember_heads', { on: 'target' }),
  dawn: row('first_light', { on: 'self' }),
});
const CHARGES = Object.freeze({
  iron: ['iron_arrows', 'iron_bolts', 'iron_whetstone'], steel: ['steel_arrows', 'steel_bolts', 'steel_whetstone'],
  mithril: ['mithril_arrows', 'mithril_bolts', 'mithril_whetstone'], rune: ['rune_arrows', 'rune_bolts', 'rune_whetstone'],
  ember: ['emberhead_arrows', 'emberhead_bolts', 'ember_whetstone'], dawn: ['dawnpoint_arrows', 'dawnpoint_bolts', 'dawn_whetstone'],
});
/* item id -> { status, on } */
export const CHARGE_PERKS = Object.freeze(Object.fromEntries(Object.entries(CHARGES).flatMap(([m, ids]) => ids.map((id) => [id, METALS[/** @type {keyof typeof METALS} */ (m)]]))));

const own = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
/** The perk row of item `id`, or null (a Shop supply, a rune, the free rung). */
export const perkOf = (id) => (own(MEAL_PERKS, id) ? MEAL_PERKS[id] : own(CHARGE_PERKS, id) ? CHARGE_PERKS[id] : null);
