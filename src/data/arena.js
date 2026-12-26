// ============================================================
// src/data/arena.js — THE ARENA'S NUMBERS AND ITS LOANED GEAR (src/core/arena/fight.js plays them)
//
// THE EVEN ARENA. Four heroes of one account against four of another's. Every hero fights at ARENA_LEVEL in the kit of its weapon type
// (ARENA_KITS), so a week-old account and a year-old one meet on the same ground: what decides is who comes, with which weapon, on which
// Talents and Action Bar, against whom. Nothing a hero owns is read or spent.
//
// PURE ESM. Data only.
// ============================================================

/** The Level every hero fights at, with its Talent points and its skills. */
export const ARENA_LEVEL = 40;
/** Heroes a side. */
export const ARENA_HEROES = 4;

/** THE FIGHT'S OWN RULES (src/core/arena/fight.js, src/core/hunt/amount.js rivalBlow, targeting.js). */
export const ARENA_FIGHT = Object.freeze({
  /* a hero's blow at a hero: its weapon's share of the target's reference health, times this */
  pressurePm: 1500,
  /* how long a Challenge, or a throw that turns, keeps an enemy hero on the hero that used it */
  challengeMs: 4000,
  /* healing and shields hold whole until `fadeFromMs`, then lose `fadePerSecPm` a second down to `fadeMostPm` gone */
  fadeFromMs: 10000, fadePerSecPm: 16, fadeMostPm: 1000,
  /* a fight nobody has won by now goes to the side with the larger share of its health left */
  limitMs: 180000,
});

/** THE FLOOR: the pit's map (src/data/world/maps/arena.grid.js), its sand as a room [x0, y0, x1, y1], and the four spots of each side, the front hero first. */
export const ARENA_FIELD = Object.freeze({ map: 'arena', room: Object.freeze([11, 8, 29, 18]),
  left: Object.freeze([[15, 13], [14, 11], [14, 15], [13, 13]].map(Object.freeze)),
  right: Object.freeze([[25, 13], [26, 11], [26, 15], [27, 13]].map(Object.freeze)) });

const HEAVY = { helmet: 'steel_helm', body: 'steel_platebody', pants: 'steel_platelegs', boots: 'steel_boots', gloves: 'steel_gauntlets', belt: 'steel_belt' };
const MEDIUM = { helmet: 'boarhide_helmet', body: 'boarhide_body', pants: 'boarhide_pants', boots: 'boarhide_boots', gloves: 'boarhide_gloves', belt: 'boarhide_belt' };
const LIGHT = { helmet: 'scholar_helmet', body: 'scholar_body', pants: 'scholar_pants', boots: 'scholar_boots', gloves: 'scholar_gloves', belt: 'scholar_belt' };
const kit = (role, armor, held) => Object.freeze({ role, equipment: Object.freeze({ ...armor, ...held }) });

/** THE LOANED KITS, one a weapon type (abilities.js DISCIPLINES): steel and what goes with it, no Trait, no Rare. */
export const ARENA_KITS = Object.freeze({
  shield: kit('tank', HEAVY, { weapon: 'steel_sword', shield: 'coppercap_shield' }),
  sword: kit('melee_dps', HEAVY, { weapon: 'steel_sword' }),
  club: kit('melee_dps', HEAVY, { weapon: 'steel_warhammer' }),
  dual_axe: kit('melee_dps', HEAVY, { weapon: 'steel_hatchets' }),
  scythe: kit('melee_dps', HEAVY, { weapon: 'steel_scythe' }),
  javelin: kit('skirmisher', MEDIUM, { weapon: 'steel_javelin', shield: 'coppercap_shield' }),
  ranged: kit('ranger', MEDIUM, { weapon: 'willow_longbow', ammo: 'bronze_arrows' }),
  crossbow: kit('ranger', MEDIUM, { weapon: 'willow_crossbow', ammo: 'bronze_bolts' }),
  destruction: kit('mage', LIGHT, { weapon: 'willow_wand', shield: 'willow_spellbook' }),
  grimoire: kit('mage', LIGHT, { weapon: 'willow_grimoire' }),
  restoration: kit('healer', LIGHT, { weapon: 'willow_staff' }),
});
/** ARENA DAMAGE, permille of what the same blow is worth on a hunt: hunts pay weapons for packs, four heroes are no pack, so each weapon type has its own.
    Set by tools/arena/table.mjs --weapons: every damage weapon wins about half its fights. The page shows it beside the weapon. */
export const ARENA_DEALT = Object.freeze({ shield: 1000, sword: 1150, club: 1340, dual_axe: 1070, scythe: 980, javelin: 1130, ranged: 1060, crossbow: 880, destruction: 670, grimoire: 850, restoration: 500 });
export const ARENA_WEAPONS = Object.freeze(Object.keys(ARENA_KITS));

/** WHO A HERO GOES FOR FIRST: `tmode` the Target setting it plays (rule-subjects.js TARGET_MODES), `first` the role it takes before any other. */
export const ARENA_TARGETS = Object.freeze({
  leader: Object.freeze({ tmode: 'follow' }),
  nearest: Object.freeze({ tmode: 'nearest' }),
  weakest: Object.freeze({ tmode: 'weakest' }),
  healer: Object.freeze({ tmode: 'nearest', first: 'healer' }),
});
