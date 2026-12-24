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
  /* the five all-weapon looks (2026-12-15): the sprite here is the sword-and-shield version; the others are OUTFIT_VERSIONS'; hero sets `wardrobe5`..`wardrobe9` */
  barrow_king: 'outfit_barrow_king',
  bellfounder: 'outfit_bellfounder',
  pyre_sworn: 'outfit_pyre_sworn',
  mosslight_stalker: 'outfit_mosslight_stalker',
  frost_reaver: 'outfit_frost_reaver',
});

/* role (src/data/hunt-roles.js) → the outfit it wears when the server names none. */
export const ROLE_OUTFIT = Object.freeze({
  tank: 'knight',
  skirmisher: 'knight',
  melee_dps: 'berserker',
  ranger: 'ranger',
  mage: 'sorcerer',
  healer: 'druid',
});

/* THE WEAPON VERSIONS OF A LOOK (owner 2026-12-14: every shop look gets a version for each weapon type). outfit id -> { role: sprite id },
   the roles of src/data/hunt-roles.js. A look is drawn holding one weapon, so it is worn and drawn only by a hero whose role (the server's,
   from the worn weapon) has a version; with another weapon the hero draws its role's default outfit (never a wrong weapon) and the look stays
   saved. An outfit with NO entry here is every role's (the base outfits: any hero may wear any outfit, Tyler 10-15/10-16). A new version is a
   new sprite and one more pair here; src/data/outfits.js rows carry these as `versions`, tools/gen-outfits.mjs gives the server the roles
   (hr_outfits.roles), and hr_outfit_set refuses `no_version` (1265-outfit-versions.sql). The sixteen looks of 2026-12-14 have the one version each was drawn
   with, mapped by its swing: sword (and the sword-and-shield) the tank, the two-handed sword, the axe and the hammer melee damage, the bow
   the ranger, the staff the mage and the healer. */
const drawn = (id, ...roles) => Object.freeze(Object.fromEntries(roles.map((r) => [r, OUTFITS[id]])));
/* a look drawn in all four weapon types (tools/world-art/skin-looks.mjs): sword and shield, two-hander, bow, staff */
const allWeapons = (id) => Object.freeze({ tank: OUTFITS[id], skirmisher: OUTFITS[id], melee_dps: OUTFITS[id] + '_twohand', ranger: OUTFITS[id] + '_bow', mage: OUTFITS[id] + '_staff', healer: OUTFITS[id] + '_staff' });
export const OUTFIT_VERSIONS = Object.freeze({
  grave_warden: drawn('grave_warden', 'mage', 'healer'),
  copper_delver: drawn('copper_delver', 'melee_dps'),
  harvest_reeve: drawn('harvest_reeve', 'melee_dps'),
  bargeman_oilskins: drawn('bargeman_oilskins', 'mage', 'healer'),
  pine_feller: drawn('pine_feller', 'melee_dps'),
  salt_boiler_garb: drawn('salt_boiler_garb', 'mage', 'healer'),
  bellstone_quarryman: drawn('bellstone_quarryman', 'melee_dps'),
  pyre_stoker: drawn('pyre_stoker', 'mage', 'healer'),
  roost_drakehide: drawn('roost_drakehide', 'tank', 'skirmisher'),
  /* the import list: "two-handed sword swing" */
  bellstone_champion: drawn('bellstone_champion', 'melee_dps'),
  muster_warlord: drawn('muster_warlord', 'melee_dps'),
  glade_staghunter: drawn('glade_staghunter', 'ranger'),
  hold_captain: drawn('hold_captain', 'tank', 'skirmisher'),
  barrow_graveknight: drawn('barrow_graveknight', 'tank', 'skirmisher'),
  slake_corsair: drawn('slake_corsair', 'tank', 'skirmisher'),
  hearth_flamewarden: drawn('hearth_flamewarden', 'mage', 'healer'),
  barrow_king: allWeapons('barrow_king'),
  bellfounder: allWeapons('bellfounder'),
  pyre_sworn: allWeapons('pyre_sworn'),
  mosslight_stalker: allWeapons('mosslight_stalker'),
  frost_reaver: allWeapons('frost_reaver'),
});

/* A WEAPON WITH A LOOK OF ITS OWN: role key (src/data/hunt-roles.js ROLE_KEYS) -> the outfit its hero wears when it chose none, or chose a look with no
   version for that weapon. Such a look is drawn under that key in OUTFIT_VERSIONS, beside the roles. The scythe's row lands with its art. */
export const WEAPON_OUTFIT = Object.freeze({});

/** Does outfit `outfit` have a version for role `role`? An outfit with no versions is every role's. Pure. */
export function hasVersion(outfit, role) {
  const vs = OUTFIT_VERSIONS[outfit];
  return !vs || (typeof role === 'string' && Object.hasOwn(vs, role));
}

/** The sprite id a hero is drawn with: its named outfit's version for its role when known (a look with no version for the role draws
 *  the role's own outfit, never a wrong weapon), else its role's, else the tank's. With no role known a look draws as it was drawn.
 *  `weapon`, the hero's role key when known: one with a look of its own (WEAPON_OUTFIT) is read before the role. */
export function outfitSprite(outfit, role, weapon, looks = WEAPON_OUTFIT, versions = OUTFIT_VERSIONS) {
  const vs = Object.hasOwn(versions, outfit) ? versions[outfit] : null;
  if (typeof weapon === 'string' && Object.hasOwn(looks, weapon) && (vs || !OUTFITS[outfit])) return (vs && vs[weapon]) || OUTFITS[looks[weapon]];
  if (vs && Object.hasOwn(ROLE_OUTFIT, role)) return vs[role] || OUTFITS[ROLE_OUTFIT[role]];
  return OUTFITS[outfit] || OUTFITS[ROLE_OUTFIT[role]] || OUTFITS.knight;
}
