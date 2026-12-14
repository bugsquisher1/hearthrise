// ════════════════════════════════════════════════════════════════════════
// src/data/hunt-outfits.js — WHAT A HERO LOOKS LIKE IN A HUNT (parity VW-13, VW-18).
//
// An OUTFIT is a sprite set, independent of the ROLE (the weapon's): any hero may
// wear any outfit (Tyler 10-15/10-16). The server names a member's outfit when it
// has one (`party.members[].outfit`); until it does, a hero wears its role's
// default. Every outfit ships its own walk: none borrows another's art (VW-13).
// Sprites: the `hunt` atlas set (art/world/hunt, tools/world-art/port-hunt-sim.mjs).
// The druid is the healer's default: a green hooded caster, so the first solo-healer
// hunt reads as a healer (the witch stays a wearable outfit).
//
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════

export const OUTFITS = Object.freeze({
  knight: 'outfit_knight',
  berserker: 'outfit_berserker',
  brute: 'outfit_brute',
  ranger: 'outfit_ranger',
  sorcerer: 'outfit_sorcerer',
  witch: 'outfit_witch',
  dawnward: 'outfit_dawnward',
  druid: 'outfit_druid',
  sweeps_coat: 'outfit_sweeps_coat',
  /* the faction outfits worn (lane/b-farm-house-faction-art 2026-11-18): their own hero set, `factionwear` (src/data/world/atlas-sets.js HERO_SETS) */
  flamebearer: 'outfit_flamebearer',
  emberkeeper: 'outfit_emberkeeper',
  /* the shop's wardrobe looks (lane/wardrobe-art 2026-12-14): the places' own clothes, then the showpieces; their hero sets `wardrobe`..`wardrobe4` */
  grave_warden: 'outfit_grave_warden',
  copper_delver: 'outfit_copper_delver',
  harvest_reeve: 'outfit_harvest_reeve',
  bargeman_oilskins: 'outfit_bargeman_oilskins',
  pine_feller: 'outfit_pine_feller',
  salt_boiler_garb: 'outfit_salt_boiler_garb',
  bellstone_quarryman: 'outfit_bellstone_quarryman',
  pyre_stoker: 'outfit_pyre_stoker',
  roost_drakehide: 'outfit_roost_drakehide',
  bellstone_champion: 'outfit_bellstone_champion',
  muster_warlord: 'outfit_muster_warlord',
  glade_staghunter: 'outfit_glade_staghunter',
  hold_captain: 'outfit_hold_captain',
  barrow_graveknight: 'outfit_barrow_graveknight',
  slake_corsair: 'outfit_slake_corsair',
  hearth_flamewarden: 'outfit_hearth_flamewarden',
});

/* role (src/data/hunt-roles.js) → the outfit it wears when the server names none. */
export const ROLE_OUTFIT = Object.freeze({
  tank: 'knight',
  melee_dps: 'berserker',
  ranger: 'ranger',
  mage: 'sorcerer',
  healer: 'druid',
});

/** The sprite id a hero is drawn with: its named outfit when known, else its role's, else the tank's. */
export function outfitSprite(outfit, role) {
  return OUTFITS[outfit] || OUTFITS[ROLE_OUTFIT[role]] || OUTFITS.knight;
}
