// ════════════════════════════════════════════════════════════════════════
// src/core/strength-part.js: STRENGTH, WHAT EACH POINT OF IT ADDS ON A HUNTING GROUND (Tyler 2026-12-25).
//
// The amount pipeline (src/core/hunt/amount.js) reads a kit by its item Levels, so the Strength on a sword, a cape or a robe added nothing
// anywhere but against a called boss. An item Level already pays for the Strength a piece of its kind usually has, so this part is the
// difference: a point more than usual is worth AMOUNT.strengthSteps / a whole kit's points at the hero's Level, a point less costs the same.
// Two pieces of one slot and one item Level are therefore told apart by their Strength, and a kit in its weapon's own gear hits as it did.
//
//   WHICH STRENGTH    the worn weapon's kind: Magic Strength under a magic weapon, Ranged Strength under a ranged one, Strength under any
//                     other. The other two add nothing.
//   WHAT IS USUAL     the weapon's own family, uncut (so Heavy hits harder and True lighter by the Strength on their cards). A magic weapon's
//                     off-hand is a spellbook and its armor cloth, so a mage in plate or behind a shield gives that Magic Strength up.
//   WHAT IT NEVER READS  Temper and a Rare's added item Levels (they raise the item Level, never the Strength on the card), and ammo, whose
//                     steps are its own (AMOUNT.ammoSteps).
//
// The card's own Strength is read (statsOfRow), never the one a scale ground's view re-derives (gear-stats.js scaleItems), so what a card
// says is what counts. PURE ESM, dual-runtime. No DOM, no clock, no Math.random.
// ════════════════════════════════════════════════════════════════════════
import { AMOUNT } from '../data/amount.js';
import { GEAR_STEPS } from '../data/danger.js';
import { ARMOUR_WEIGHT } from '../data/core-model.js';
import { baseOf, budgetOf, gearStats } from './gear-stats.js';

const own = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);

/** The Strength field a hero with `weapon` (its row, or none) fights with. */
export const strengthField = (weapon) => (weapon && weapon.weaponType === 'magic' ? 'magicStrB' : weapon && weapon.weaponType === 'ranged' ? 'rangeStrB' : 'strB');

/* the profile a hero fighting with `field` usually wears where row `it` sits */
const usualProfile = (it, profile, field) => (field !== 'magicStrB' ? profile : it.slot === 'shield' ? 'spellbook' : own(ARMOUR_WEIGHT, it.armourClass) ? 'cloth' : profile);

const EXTRA = new WeakMap();
/** The points of Strength row `it` has over what a piece of its slot and item Level usually has (under: negative), for a hero fighting with `field`; a row
    no formula sizes has no usual, so all of its Strength counts. */
export function strengthOver(it, field, items) {
  if (!it) return 0;
  let row = EXTRA.get(it);
  if (!row) EXTRA.set(it, (row = {}));
  if (row[field] === undefined) {
    const base = baseOf(it, undefined, items);
    row[field] = !base ? Math.trunc(Number(it[field]) || 0) : (gearStats(base)[field] || 0)
      - (gearStats({ slot: base.slot, iL: base.iL, twoHanded: base.twoHanded, rarity: base.rarity, profile: usualProfile(it, base.profile, field) })[field] || 0);
  }
  return row[field];
}

/** What one point of Strength is worth to a hero of `level`, in thousandths of a step of the offense rating (unrounded). */
export const strengthPointPm = (level) => (1000 * AMOUNT.strengthSteps) / budgetOf('offense', level);

/** A HERO'S STRENGTH PART, whole thousandths of a step (member.js heroSnapshot adds it to the gear part): 0 for a kit with the usual Strength. */
export function strengthPartPm(equipment, items, level) {
  const eq = equipment || {}, at = (slot) => (eq[slot] && items ? items[eq[slot]] : null), weapon = at('weapon'), field = strengthField(weapon);
  const carried = weapon && weapon.twoHanded === true ? GEAR_STEPS.twoHand : [];
  let points = 0;
  for (const slot of Object.keys(eq)) if (slot === 'weapon' || (slot !== 'ammo' && !carried.includes(slot))) points += strengthOver(at(slot), field, items);
  return points ? Math.round(points * strengthPointPm(level)) : 0;
}
