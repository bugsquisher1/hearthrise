// ============================================================
// src/core/worn-effects.js — EVERYTHING A WORN ITEM DOES TO A FIGHT, ONE LIST (code verdict 2026-12-31, repair 9)
//
// A NEW ITEM EFFECT IS ONE ROW HERE, AND ITS READER. The row's `of` works the number out from the worn set; the rest follows the list:
//   member.js heroSnapshot     asks each row once per worn set and puts it in the hero's snapshot
//   combat-sim.js syncUnit     writes it on the hero's unit at every boundary (never persisted)
//   hunt/world-state.js        gives every unit the field from its birth, so units stay one shape to V8
//   member.js frozenOf         sends it to a party mate's browser
// Until this list each of the four spelled every effect by hand, and an effect one of them missed did nothing, or did it on one side only.
//
// A row: name   the field, on the snapshot, the unit and the wire
//        of     (g: gearFacts) => its value; anything falsy is "wears none"
//        none   what the unit reads with none (absent: the field is undefined). A row with a `none` is always on the snapshot and the wire
//        unit   false: the snapshot's alone (the member reads it, not the unit)
//        live   true: a meal moves it too, so `of` is asked at every boundary with the hero's `bonus`
//
// PURE ESM, dual-runtime.
// ============================================================

import { AMOUNT } from '../data/amount.js';
import { SPIRIT_BLADES } from '../data/spirit-blades.js';
import { ammoStrength } from './ammo.js';
import { DEFAULT_PROFILE } from './combat.js';
import { resistProfile } from './elements.js';
import { ammoStepsOf, defenseGearPm, emptyBpOf, realArmOf } from './hunt/amount.js';
import { gearPartPm } from './hunt/danger.js';
import { armourValues, steadyPmOf } from './mitigation.js';
import { holdsShield } from './vitals.js';

/* the weapon types with a blow of their own size inside a wider type: a grimoire is a magic weapon with a smaller one (its curses are the rest
   of its damage), a scythe an axe with a heavier one */
const OWN_BLOW = Object.freeze(['grimoire', 'scythe', SPIRIT_BLADES.key]);
const over = (n) => (n > 0 ? n : 0);
const jewelOf = (g, k) => over(g.eq && g.eq.jewel && g.eq.jewel[k]);

/** @type {ReadonlyArray<{name: string, of: (g: any) => any, none?: any, unit?: false, live?: true}>} */
export const WORN_EFFECTS = Object.freeze(/** @type {any[]} */ ([
  /* THE ARMOR (ruling K7, mitigation.js): what each weight wears; a blow prices it against its attacker */
  { name: 'armour', none: null, of: (g) => Object.freeze(armourValues(g.equipment, g.items)) },
  /* THE GEAR PART split into the armor and ward ratings by weight (hunt/amount.js defenseGearPm) */
  { name: 'armorGearPm', none: 0, of: (g) => g.dg.armorPm },
  { name: 'wardPm', none: 0, of: (g) => g.dg.wardPm },
  /* THE WEAPON: its top share of a reference health (data/amount.js blowTopBp), and its type, what a monster is weak to or resists */
  { name: 'blowBp', none: 0, of: (g) => (Object.prototype.hasOwnProperty.call(AMOUNT.blowTopBp, g.blowKey) ? AMOUNT.blowTopBp[g.blowKey] : AMOUNT.blowTopBp.neutral) },
  { name: 'weaponType', none: 'neutral', of: (g) => g.weaponType },
  /* THE AMMO'S STEPS (data/amount.js ammoSteps); ammo the worn weapon has no use for (a whetstone on a bow) adds nothing, as its typed bonus does not */
  { name: 'ammoSt', of: (g) => { const id = g.equipment && g.equipment.ammo, row = id && g.items ? g.items[id] : null;
    return row && ammoStrength(row, g.equipment, g.items, g.profile || DEFAULT_PROFILE) > 0 ? ammoStepsOf(id) : 0; } },
  /* TEMPER'S AND RARITY'S OWN PART of the three ratings, for the grounds off the Danger scale (amount.js chainSteps: they read no item Level) */
  { name: 'temperPm', of: (g) => { const t = { offense: g.itemsPm - gearPartPm(g.equipment, g.items, null, false), armor: g.dg.armorPm - g.bare.armorPm, ward: g.dg.wardPm - g.bare.wardPm };
    return t.offense + t.armor + t.ward > 0 ? Object.freeze(t) : null; } },
  /* THE STEADY CUT (mitigation.js steadyPmOf): a cape's and boots' with a steady meal's, and the gear's own part, which the scale counts whole */
  { name: 'armorPm', live: true, of: (g) => steadyPmOf(g.eq, g.bonus) },
  { name: 'wornCutPm', of: (g) => steadyPmOf(g.eq, null) },
  /* CRAFTED JEWELRY (data/jewelry.js): Follow-through, Surge and Focus (Keen and Steady are in the rolls' crit chance and accuracy already) */
  { name: 'followPm', of: (g) => jewelOf(g, 'follow') },
  { name: 'surgePm', of: (g) => jewelOf(g, 'surge') },
  { name: 'focusPm', of: (g) => jewelOf(g, 'focus') },
  /* RESISTANCE: { element | physical: permille less taken } (combat.js equipmentStats; targeting.js elementOn) */
  { name: 'resistPm', of: (g) => resistProfile(g.eq && g.eq.resistPm) },
  /* THE BANE (bane.js baneIndex): what its moves read (damage.js moveBanePm); a swing's is in its rolls */
  { name: 'bane', of: (g) => (g.eq && g.eq.bane ? Object.freeze({ ...g.eq.bane }) : null) },
  /* +SKILL (combat.js SKILL_PLUS_FIELDS): the rolls read it already; a party mate's spells grow with it in the browser as on the server */
  { name: 'skillPlus', unit: false, of: (g) => (g.eq && g.eq.skillPlus) || null },
  /* THE OWN HEAL, the fist line's wraps (pull-cycle.js tickHeroes) */
  { name: 'selfHealPm', of: (g) => over(g.eq && g.eq.selfHealPm) },
  /* DAMAGE AND HEALING ON WORN GEAR, a Catacombs helmet's (amount.js mightSteps) */
  { name: 'mightPm', of: (g) => over(g.eq && g.eq.mightPm) },
  /* what its EMPTY FIRST SLOTS leave of the starting grounds' bonus (amount.js firstBonus), and its FIRST REAL WEAPON (armBonus) */
  { name: 'emptyBp', of: (g) => emptyBpOf(g.equipment) },
  { name: 'realArm', of: (g) => (realArmOf(g.held) ? 1 : 0) },
  /* SPIRIT BLADES: how many circle it (spirit-blades.js) */
  { name: 'blades', of: (g) => (g.blowKey === SPIRIT_BLADES.key ? SPIRIT_BLADES.count : 0) },
].map(Object.freeze)));

/** WHAT THE HERO ITSELF BRINGS beside them (member.js heroSnapshot): whole numbers, 0 with none, carried the same way. */
export const HERO_NUMBERS = Object.freeze(['gearPm', 'skillGapPm', 'skillOffPm', 'skillDefPm', 'critPm', 'buffDmgPm']);

/** The unit's fields of both lists (world-state.js gives them to every unit). */
export const CARRIED_FIELDS = Object.freeze(HERO_NUMBERS.concat(WORN_EFFECTS.filter((r) => r.unit !== false).map((r) => r.name)));

const LIVE = WORN_EFFECTS.filter((r) => r.live), SET = WORN_EFFECTS.filter((r) => !r.live), ON_UNIT = WORN_EFFECTS.filter((r) => r.unit !== false);

/* what the rows read of a worn set. `c`: heroSnapshot's */
function gearFacts(c) {
  const { eq, equipment, items } = c, held = equipment && equipment.weapon && items ? items[equipment.weapon] : null, weaponType = (eq && eq.weaponType) || 'neutral';
  return { eq, equipment, items, profile: c.profile, held, weaponType, blowKey: held && OWN_BLOW.includes(held.discipline) ? held.discipline : weaponType,
    itemsPm: gearPartPm(equipment, items, c.temperSteps, c.wornRarity), dg: defenseGearPm(equipment, items, c.temperSteps, c.wornRarity), bare: defenseGearPm(equipment, items, null, false) };
}

/* the rows' values, those it wears and those that always stand */
const valuesOf = (rows, g) => Object.fromEntries(rows.map((r) => [r.name, r.of(g) || r.none]).filter(([, v]) => v !== undefined));

/**
 * WHAT THE WORN SET ALONE DECIDES, worked out once per set and not on every swing: { effects, itemsPm (its gear part), shielded }. A set only
 * changes by a new `equipment` object (member.js unhone), and the last one asked is kept on the member's own `c`. Nothing a swing changes
 * (skills, buffs, XP) may be read here. Readers never write to what it answers.
 */
export function wornPartsOf(c) {
  const kept = c.worn;
  if (kept && kept.equipment === c.equipment && kept.eq === c.eq && kept.profile === c.profile && kept.items === c.items && kept.temperSteps === c.temperSteps && kept.wornRarity === c.wornRarity) return kept;
  const g = gearFacts(c);
  c.worn = { equipment: c.equipment, eq: c.eq, profile: c.profile, items: c.items, temperSteps: c.temperSteps, wornRarity: c.wornRarity,
    effects: Object.freeze(valuesOf(SET, g)), itemsPm: g.itemsPm, shielded: holdsShield(c.equipment, c.items) };
  return c.worn;
}
/** The rows a meal moves too, onto snapshot `snap`. */
export function liveEffects(snap, c) {
  for (const r of LIVE) { const v = r.of(c); if (v) snap[r.name] = v; }
  return snap;
}

/** A snapshot's numbers onto its hero's unit (combat-sim.js syncUnit). Every field stands on the unit already, so no write here adds one. */
export function carryOnto(u, snap) {
  for (const k of HERO_NUMBERS) u[k] = snap[k] || 0;
  for (const r of ON_UNIT) u[r.name] = snap[r.name] || r.none;
}

/** The same numbers for a party mate's browser (member.js frozenOf): what it wears, and the fields that always stand. */
export function carriedOf(snap) {
  return Object.assign(Object.fromEntries(HERO_NUMBERS.map((k) => [k, snap[k] || 0])), Object.fromEntries(WORN_EFFECTS.map((r) => [r.name, snap[r.name] || r.none]).filter(([, v]) => v !== undefined)));
}
