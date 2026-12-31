// ════════════════════════════════════════════════════════════════════════
// src/data/text/perk.js — WHAT A CRAFTED DRINK, MEAL OR CHARGE DOES BESIDE ITS OWN JOB (src/shell/supply-says.js; the effects: src/data/supply-perks.js).
//
// One row per label or value, read by t('perk.<key>'). The hunt's effect icons read them, so they are in the town's table (./text-table.js).
// ════════════════════════════════════════════════════════════════════════

export const PERK_TEXT = Object.freeze({
  effect: 'Crafted Effect',
  applies: 'Applies To',
  applies_party: 'Whole Party',
  trigger: 'Triggers On',
  trigger_hit: 'Basic Attack Hit',
  duration: 'Duration',
  speed: 'Movement Speed',
  quick: 'Attack Speed',
  deals: 'Damage',
  takes: 'Damage Taken',
  heals: 'Healing',
  gains: 'Healing Received',
  cools: 'Cooldowns',
  costs: 'Mana Costs',
  wards: 'Elemental Damage Taken',
  thorns: 'Damage to Attackers',
  thorns_v: '{pct}% of Basic Attack',
  leech: 'Health Restored',
  leech_v: '{pct}% of Damage Dealt',
  mends: 'Heals Most Wounded Hero',
  mends_v: '{pct}% of Max HP',
  foe_deals: 'Enemy Damage',
  foe_takes: 'Enemy Damage Taken',
  burn: 'Burning on Hit',
  bleed: 'Bleeding on Hit',
  tick_v: '{pct}% of Basic Attack over {secs}s',
  chill: 'Weaken on Hit',
  chill_v: '{pct} Enemy Damage',
  /* a weapon that feeds on meals (src/data/tuning-spork.js) */
  fed: 'After a Cooked Meal',
  fed_level: 'Weapon Level',
  fed_effect: 'Meal Effect',
  fed_shop: 'Shop Food',
  fed_none: 'No Effect',
});
