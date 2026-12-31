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
  /* the new weapon types' own heroes (art/chain-scythe-hero 2026-12-24): each drawn with its one weapon (OUTFIT_VERSIONS), hero set `wardrobe10` */
  reaper: 'outfit_reaper',
  javelin: 'outfit_javelin',
  grimoire: 'outfit_grimoire',
  /* Spirit Blades' own hero (2026-12-27, tools/world-art/bladecaller.mjs): empty hands, the blades are drawn round it (src/hunt-view/blade-dance.js); hero set `wardrobe18` */
  bladecaller: 'outfit_bladecaller',
  /* a second plate look beside the knight, which stays (owner 2026-12-30): sword and shield, every hero's; hero set `wardrobe19` */
  veteran: 'outfit_veteran',
  /* the woman knight (owner 2026-12-30: "we need female versions"): the same plate and shield, every hero's; hero set `wardrobe20` */
  shieldmaiden: 'outfit_shieldmaiden',
  /* the other four starting heroes as women: berserker, ranger, sorcerer, druid; hero sets `wardrobe21`..`wardrobe24` */
  wolfmane: 'outfit_wolfmane',
  wayfarer: 'outfit_wayfarer',
  stargazer: 'outfit_stargazer',
  wildwood: 'outfit_wildwood',
  /* and the javelin's woman, beside the Wolf Pelt; hero set `wardrobe25` */
  ridgerunner: 'outfit_ridgerunner',
  /* the Christmas gift (owner 2026-12-25): the sword-and-shield version; the other six are OUTFIT_VERSIONS'; hero sets `wardrobe12`..`wardrobe17` */
  santa: 'outfit_santa',
  krampus: 'outfit_krampus',
  snowman: 'outfit_snowman',
});

/* role (src/data/hunt-roles.js) → the outfit it wears when the server names none. */
export const ROLE_OUTFIT = Object.freeze({
  tank: 'knight',
  skirmisher: 'javelin',
  melee_dps: 'berserker',
  ranger: 'ranger',
  mage: 'sorcerer',
  healer: 'druid',
});

/* THE LOOKS A NEW HERO PICKS FROM (owner 2026-12-30: "we need female versions"): the outfit its first weapon wears -> that look, its woman, then any other
   drawn for it. The first is what a hero with no pick wears. An outfit with no entry is its weapon's only one. Each is free (outfits.js path `base`), so the
   pick is the one free verb, hr_outfit_set, sent once the hero is made (src/session/start-look.js). */
export const STARTER_LOOKS = Object.freeze({
  knight: Object.freeze(['knight', 'shieldmaiden', 'veteran']),
  berserker: Object.freeze(['berserker', 'wolfmane']),
  ranger: Object.freeze(['ranger', 'wayfarer']),
  sorcerer: Object.freeze(['sorcerer', 'stargazer']),
  druid: Object.freeze(['druid', 'wildwood']),
  javelin: Object.freeze(['javelin', 'ridgerunner']),
});
/** The looks a new hero may start in where its weapon wears `outfit`. Pure. */
export const starterLooks = (outfit) => (Object.hasOwn(STARTER_LOOKS, outfit) ? STARTER_LOOKS[outfit] : [outfit]);
/** The one at place `at` (the pick is kept as a place, so the woman picked stays a woman whatever the weapon), else the weapon's own. Pure. */
export const starterLook = (outfit, at) => starterLooks(outfit)[at] || outfit;

/* THE WEAPON VERSIONS OF A LOOK (owner 2026-12-14: every shop look gets a version for each weapon type). outfit id -> { role: sprite id },
   the roles of src/data/hunt-roles.js. A look is drawn holding one weapon, so it is worn and drawn only by a hero whose role (the server's,
   from the worn weapon) has a version; with another weapon the hero draws its role's default outfit (never a wrong weapon) and the look stays
   saved. An outfit with NO entry here is every role's (the base outfits: any hero may wear any outfit, Tyler 10-15/10-16). A new version is a
   new sprite and one more pair here; src/data/outfits.js rows carry these as `versions`, tools/gen-outfits.mjs gives the server the roles
   (hr_outfits.roles), and hr_outfit_set refuses `no_version` (1265-outfit-versions.sql). The sixteen looks of 2026-12-14 have the one version each was drawn
   with, mapped by its swing: sword (and the sword-and-shield) the tank, the two-handed sword, the axe and the hammer melee damage, the bow
   the ranger, the staff the mage and the healer. */
const drawn = (id, ...roles) => Object.freeze(Object.fromEntries(roles.map((r) => [r, OUTFITS[id]])));
/* a look drawn in four weapon types (tools/world-art/skin-looks.mjs): sword and shield, two-hander, bow, staff; `more`: its versions for a weapon with a look
   of its own (WEAPON_OUTFIT). Spirit Blades wear every look a staff hero wears, its staff in hand and the blades circling it (2026-12-27): a bought look is
   never hidden for a drawing with empty hands. A javelin hero wears none of them yet: no version holds a javelin. */
const allWeapons = (id, more) => Object.freeze({ tank: OUTFITS[id], melee_dps: OUTFITS[id] + '_twohand', ranger: OUTFITS[id] + '_bow', mage: OUTFITS[id] + '_staff', healer: OUTFITS[id] + '_staff', spirit_blades: OUTFITS[id] + '_staff', ...more });
/* the Christmas looks: a version for every weapon drawing there is */
const everyWeapon = (id) => allWeapons(id, { skirmisher: OUTFITS[id] + '_javelin', scythe: OUTFITS[id] + '_scythe', grimoire: OUTFITS[id] + '_grimoire' });
const scythed = (id) => allWeapons(id, { scythe: OUTFITS[id] + '_scythe' });
export const OUTFIT_VERSIONS = Object.freeze({
  grave_warden: drawn('grave_warden', 'mage', 'healer', 'spirit_blades'),
  copper_delver: drawn('copper_delver', 'melee_dps'),
  harvest_reeve: drawn('harvest_reeve', 'melee_dps'),
  bargeman_oilskins: drawn('bargeman_oilskins', 'mage', 'healer', 'spirit_blades'),
  pine_feller: drawn('pine_feller', 'melee_dps'),
  salt_boiler_garb: drawn('salt_boiler_garb', 'mage', 'healer', 'spirit_blades'),
  bellstone_quarryman: drawn('bellstone_quarryman', 'melee_dps'),
  pyre_stoker: drawn('pyre_stoker', 'mage', 'healer', 'spirit_blades'),
  roost_drakehide: drawn('roost_drakehide', 'tank'),
  /* the import list: "two-handed sword swing" */
  bellstone_champion: drawn('bellstone_champion', 'melee_dps'),
  muster_warlord: drawn('muster_warlord', 'melee_dps'),
  glade_staghunter: drawn('glade_staghunter', 'ranger'),
  hold_captain: drawn('hold_captain', 'tank'),
  barrow_graveknight: drawn('barrow_graveknight', 'tank'),
  slake_corsair: drawn('slake_corsair', 'tank'),
  hearth_flamewarden: drawn('hearth_flamewarden', 'mage', 'healer', 'spirit_blades'),
  barrow_king: scythed('barrow_king'),
  bellfounder: allWeapons('bellfounder'),
  pyre_sworn: scythed('pyre_sworn'),
  mosslight_stalker: scythed('mosslight_stalker'),
  frost_reaver: allWeapons('frost_reaver'),
  reaper: drawn('reaper', 'scythe'),
  javelin: drawn('javelin', 'skirmisher'),
  grimoire: drawn('grimoire', 'grimoire'),
  bladecaller: drawn('bladecaller', 'spirit_blades'),
  santa: everyWeapon('santa'),
  krampus: everyWeapon('krampus'),
  snowman: everyWeapon('snowman'),
});

/* A WEAPON WITH A LOOK OF ITS OWN: role key (src/data/hunt-roles.js ROLE_KEYS) -> the outfit its hero wears when it chose none, or chose a look with no
   version for that weapon. Such a look is drawn under that key in OUTFIT_VERSIONS, beside the roles. A javelin needs no row: its role
   is its own (ROLE_OUTFIT). WEAPON_ROLE: the role each of these weapons plays, for the server, which keys a look by role (outfits.js versionRoles). */
export const WEAPON_OUTFIT = Object.freeze({ scythe: 'reaper', grimoire: 'grimoire', spirit_blades: 'bladecaller' });
export const WEAPON_ROLE = Object.freeze({ scythe: 'melee_dps', grimoire: 'mage', spirit_blades: 'melee_dps' });

/** Does outfit `outfit` have a version for role `role`, or for the weapon `weapon` where that weapon has a look of its own (WEAPON_OUTFIT)? An
 *  outfit with no versions is every role's. Pure.
 *  @param {string} outfit  @param {string|null} role  @param {string|null} [weapon]  the hero's role key, when known */
export function hasVersion(outfit, role, weapon) {
  const vs = OUTFIT_VERSIONS[outfit], key = typeof weapon === 'string' && Object.hasOwn(WEAPON_OUTFIT, weapon) ? weapon : role;
  return !vs || (typeof key === 'string' && Object.hasOwn(vs, key));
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
