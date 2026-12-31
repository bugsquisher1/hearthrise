// ============================================================
// src/core/hunt/amount.js — THE AMOUNT PIPELINE: EVERY AMOUNT IN A FIGHT, IN STEPS (lane/stage3-pipeline; 27-formula-overhaul.md D-1 to D-8,
// 04-math-strategy.md sections 2, 3 and 12).
//
// One function for a blow and one for a heal, four stages in a fixed order, each traced (src/data/amount.js says why each number is what
// it is):
//   1. base share   the move's share (the caller's `mean`, in the source's units) x the source's top share (a hero: blowTopBp of its weapon;
//                   a monster: its row's blow x pressurePm) x the caller's multipliers (`mult`: a version's step, a store shot's share, the
//                   hero's stance, a called boss's guard)
//   2. x s ^ gap    s = 1 + DANGER.powerStep; gap = the attacker's rating - the defender's (src/core/bands.js ratingPm), in whole steps,
//                   with every active conditional step added (the power ledger, the party's auras, the worn Traits that hold on this blow
//                   or heal, src/core/hunt/trait-rules.js, and each D-8 multiplier as steps)
//   3. x the roll   one draw, (1000 - rollSpreadPm) .. (1000 + rollSpreadPm) permille, on the hunt's own `s` stream
//   4. x reference  the display curve of the Level the amount is read against (refHealth): the ground's refLevel for a monster, the hero's
//                   own Level for a blow at a hero or a heal it casts
// rounded once, at least 1. A ground's reference company sits at a gap of 0 on its reference step (refRatingPm), so the reference fight
// starts where it was and every other company is so many steps from it.
//
//   stepsOn(inst)                    is the pipeline on for this hunt? (on the Danger scale, on a ground that names its reference Level, or atOwnLevel)
//   refHealth(L), refMana(L)         the display curves (core-model.js VITALS with no armor bonus)
//   refRatingPm(ground)              R: the reference company's rating on the ground, thousandths of a Level
//   offensePm(u), defensePm(u, ward) a hero's two ratings (its armor or its ward), thousandths of a Level
//   stepsOf(mult)                    the whole power steps nearest a multiplier, exactly (no logarithm: the browser and the edge agree)
//   ratioOf(steps)                   (1 + powerStep) ^ steps, exactly
//   blowAmount(inst, c)              one blow on the scale (damage.js hurt), with its trace when c.trace is an object
//   healAmount(inst, u, mean, c)     one heal or shell on the scale (abilities.js)
//   manaOn(inst, u, n), supplyOn(inst, u, stat, n)  a typed mana cost, a food's or a drink's restore, as shares of the reference
//   defenseGearPm(equipment, items)  { armorPm, wardPm }: the gear part split by armor weight (data/amount.js defenseSplit)
//   THE REFERENCE OUTPUT stage 4 (monster-formula) reads: a basic blow of weapon type w at a gap of 0 against a monster of Level L lands
//   AMOUNT.blowTopBp[w] / 10000 x refHealth(L) / 2 HP on its mean (its top over the old 1-to-max roll), every move a share of that
//
// A CALLED BOSS'S ROOM AND A TRAINING DUMMY still play the old chain (damage.js, abilities.js, status.js, monster-spells.js).
// PURE ESM, dual-runtime. No DOM, no clock, no Math.random, no Math.log or Math.pow: multiplications, one division and Math.round.
// ============================================================

import { DANGER, DANGER_GROUNDS, scaleRowOf, GEAR_STEPS, POWER } from '../../data/danger.js';
import { AMOUNT } from '../../data/amount.js';
import { ARENA_FIGHT } from '../../data/arena.js';
import { runRulesOf } from '../../data/tower.js';
import { VITALS, ARMOUR_WEIGHT, refHealthOf } from '../../data/core-model.js';
import { powSquare } from '../../data/wage.js';
import { ratingPm, bandAbs, entryReadyPm } from '../bands.js';
import { ledgerSteps, clampLedger } from '../power-ledger.js';
import { temperLevelsOn } from '../temper-steps.js';
import { plusLevelsOn } from '../gear-level.js';
import { auraRowsOn } from './auras.js';
import { withTraits } from './trait-rules.js';
import { familyOf } from './monster-roles.js';
import { imbueRows, bellyPm, stepsForPm } from '../imbue.js';
import { COMBAT_BALANCE } from '../combat.js';
import { dangerOn, stanceOf, itemLevelOf } from './danger.js';
import { sideOf, isHero, isMonster, isFoe, isRival } from './sides.js';
import { effectPm, isFed, sureCrit } from './status-effects.js';
import { disciplineOf, wornRoleKey } from '../../data/hunt-roles.js';
import { roadDealt, roadTaken, roadHeal, roadShare } from './road-rows.js';

const own = (o, k) => !!o && typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
const int = (v) => { const n = Math.floor(Number(v)); return Number.isFinite(n) ? n : 0; };
const lvOf = (u) => (u && Number.isInteger(u.heroLv) && u.heroLv >= 1 ? u.heroLv : 1);
const S = 1 + DANGER.powerStep;
const CAP = GEAR_STEPS.conditionalStepsMax;

/** The display curve of health at Level `level` (VITALS, no armor bonus): what a share of health is read against. Its one home is the data
    (core-model.js refHealthOf), which the skill clock counts in too. */
export const refHealth = refHealthOf;
/** The display curve of mana at Level `level`, the same. */
export const refMana = (level) => VITALS.manaBase + VITALS.manaPerLevel * (Math.max(1, Math.floor(Number(level) || 1)) - 1);

const groundRow = (ground) => (ground ? scaleRowOf(ground.id) : null);
const refLevelOf = (ground) => { const g = groundRow(ground); return g && Number.isInteger(g.refLevel) ? g.refLevel : null; };
/** THE STEPS UNDER THE ENTRY (data/danger.js POWER; owner 2026-12-22, "we shouldn't be giving people DR because their level is lower"): a hero under its
    ground's entryLevel is measured by its gear and its skill, the middle of the two, against what a company starting there brings (bands.js
    entryReadyPm). The first underKitFree Levels short are free, each one past them is underKitSteps; never more than underEntrySteps a Level under
    the entry, so the rule meets 0 at the entry and is never harder than the Level rule it replaced. 0 at or over the entry.
    On every stance its blows, heals and shields land that many steps weaker (12-targets 11); on Bold alone the blows at it land harder
    (underEntryTaken: Careful and Steady fall back before a death, C-3). */
export function underEntrySteps(inst, u) {
  const g = inst ? groundRow(inst.ground) : null;
  if (!g || !Number.isInteger(g.entryLevel) || !isHero(u)) return 0;
  const under = g.entryLevel - lvOf(u), ready = under > 0 ? entryReadyPm(inst.ground.id) : null;
  if (ready === null) return 0;
  const short = ready - (gearOf(u) + skillPmOf(u)) / 2 - 1000 * POWER.underKitFree;
  return Math.min(under * POWER.underEntrySteps, Math.max(0, Math.round((short * POWER.underKitSteps) / 1000)));
}
const underEntryTaken = (inst, u) => (stanceOf(inst) === 'bold' ? underEntrySteps(inst, u) : 0);

/** A ROOM READ AT EVERYONE'S OWN LEVEL (Tyler 2026-12-24): the Burning Tower, the Catacombs' descent (both `tower`) and a keyed hall (`hall`)
    and an arena (`arena`, src/core/arena/fight.js) and a boss trial (`trial`, trial-rows.js) stand on no Danger step, so no reference company stands between the two sides. A hero's blow is its weapon's share of its OWN Level's reference
    health, moved by its rating over its Level (as a heal is everywhere), and a monster's blow is its row's own number, which the hero's health and
    rating answer: a floor or a boss is as hard as its row says, for every Level. Mana, food and drink are the item's own numbers there. */
export const atOwnLevel = (ground) => !!ground && (ground.tower === true || typeof ground.hall === 'string' || ground.arena === true || ground.trial === true);
const onScale = (inst) => dangerOn(inst.world) && refLevelOf(inst.ground) !== null;
/** Is the pipeline on for `inst`? On the Danger scale, on a ground whose row names the Level it was built for, and in a room read at own Levels. */
export const stepsOn = (inst) => !!inst && (atOwnLevel(inst.ground) || onScale(inst));

const R_PM = new Map();
/** R: the reference company's rating on `ground` (src/core/bands.js bandAbs refPm: the ground's refLevel in its base kit), thousandths. */
export function refRatingPm(ground) {
  const id = ground && ground.id;
  if (R_PM.has(id)) return R_PM.get(id);
  const g = groundRow(ground), b = g ? bandAbs(id) : null;
  const r = b ? b.refPm : g && Number.isInteger(g.refLevel) ? ratingPm({ levelPm: 1000 * g.refLevel, gearPm: 1000 * (g.gearLevel || g.refLevel) }) : null;
  R_PM.set(id, r);
  return r;
}

/* the skill Level a hero under a ground's entry is measured by (underEntrySteps; member.js heroSnapshot skillGapPm over its Level), thousandths */
const skillPmOf = (u) => 1000 * lvOf(u) + (Number.isInteger(u.skillGapPm) ? u.skillGapPm : 0);
/* THE GEAR PART NOW: a weapon that feeds on meals (`fedGearPm`, data/tuning-spork.js) adds its own while one is at work */
const gearOf = (u) => int(u.gearPm) + (u.fedGearPm > 0 && isFed(u) ? u.fedGearPm : 0);
/** A hero's OFFENSE rating: its Level, its gear part and its weapon skill's part (src/core/bands.js ratingPm), thousandths of a Level. */
export const offensePm = (u) => ratingPm({ levelPm: 1000 * lvOf(u), gearPm: gearOf(u), skillPm: int(u.skillOffPm) });
/** A hero's DEFENSE rating against a plain blow (its armor) or an elemental one (`ward`), with its Defense skill's part, thousandths of a Level. */
export const defensePm = (u, ward) => ratingPm({ levelPm: 1000 * lvOf(u), gearPm: int(ward ? u.wardPm : u.armorGearPm), skillPm: int(u.skillDefPm) });

/** THE GEAR PART, COUNTED AGAIN: the steps a hero's gear part (`gearPm`) adds beyond the once its rating counts it.
    In a run's rooms (Tyler 2026-12-24; src/data/tower.js `gearPm`) against its own Level: a floor grows by more than three steps, so a tier counted once
    moved a climb by about five floors, inside one landing. On a hunting ground (Tyler 2026-12-25; data/danger.js POWER groundGearPm) against the kit the
    ground is built for, so a Level gained in the same gear never costs a hero anything. 0 everywhere else (an event's room, a hall). */
export function gearAgainSteps(ground, u, gearPm) {
  const run = runRulesOf(ground.id), L = 1000 * lvOf(u);
  if (run) return ((run.gearPm - 1000) / 1000) * (ratingPm({ levelPm: L, gearPm: int(gearPm) }) - L) / 1000;
  /* (a room that is no ground names its own kit: the Damage tab's, src/shell/hit-numbers.js) */
  const row = own(DANGER_GROUNDS, ground.id) ? DANGER_GROUNDS[ground.id] : ground;
  /* (a boss trial counts it again and again, `gearTimes`: a contest is worth dressing for, src/data/trials.js) */
  return Number.isInteger(row.gearLevel) ? gearTwice(gearPm, row.gearLevel) * (row.gearTimes || 1) : 0;
}
const gearTwice = (gearPm, L) => ((POWER.groundGearPm - 1000) * (int(gearPm) - 1000 * L)) / 1000 / 1000;

/* ── exact ratios ── */
const RATIO = new Map();
/** (1 + powerStep) ^ steps for a whole `steps`, either sign, by squaring (the same last bit on every engine). */
export function ratioOf(steps) {
  const n = Math.max(-DANGER.stepMax, Math.min(DANGER.stepMax, Math.round(steps)));
  let r = RATIO.get(n);
  if (r === undefined) {
    r = n >= 0 ? powSquare(S, n) : 1 / powSquare(S, -n);
    if (RATIO.size < 8192) RATIO.set(n, r);
  }
  return r;
}
/** The same between two whole steps: a straight line from ratioOf(n) to ratioOf(n + 1), read to a thousandth of a step (plain arithmetic, so the
    browser and the edge agree to the last bit). WHAT A BLOW READS. It was rounded to whole steps until 2026-12-22, and one Temper rank on a
    whole kit is under half a step, so the first rank a player paid for did nothing (systems audit item 16). */
export function ratioAt(steps) {
  const m = Math.round(steps * 1000), n = Math.floor(m / 1000), f = m - n * 1000;
  return f ? ratioOf(n) * (1 + (f / 1000) * (S - 1)) : ratioOf(n);
}
const STEPS = new Map();
/** THE WHOLE STEPS NEAREST A MULTIPLIER `mult` (> 0): the n whose ratioOf(n) is closest to it, by bisection on the exact ratios (no
    logarithm, so the browser and the edge agree). 0 for 1 or for anything that is not a positive number. */
export function stepsOf(mult) {
  if (!(mult > 0) || mult === 1) return 0;
  const hit = STEPS.get(mult);
  if (hit !== undefined) return hit;
  let lo = -Number(DANGER.stepMax), hi = Number(DANGER.stepMax);
  while (hi - lo > 1) { const mid = Math.floor((lo + hi) / 2); if (ratioOf(mid) <= mult) lo = mid; else hi = mid; }
  /* nearest of lo and hi, compared without a division: mult / r(lo) against r(hi) / mult */
  const n = mult * mult <= ratioOf(lo) * ratioOf(hi) ? lo : hi;
  if (STEPS.size < 4096) STEPS.set(mult, n);
  return n;
}
/* ONE SOURCE's gain held to the conditional ceiling; a cost whole. Every card of such a source says the held number (heldMorePct), and several
   sources ADD UP (Tyler 2026-12-25, "all these %'s should add up"): a limit on their sum took back what the cards promised */
const held = (n) => (n > CAP ? CAP : n);
/** The most ONE status or mark adds to a blow, permille: the ceiling above, for the readers that add sources up (damage.js, status-effects.js). */
export const SOURCE_MOST_PM = Math.round((ratioOf(CAP) - 1) * 1000);
/** WHAT A MARK, A SICKNESS AND A CHILL REALLY DO in a hunt, for the words beside them (src/shell/action-facts.js): the whole percent a blow
    moves once the row's permille is held steps, as blowAmount applies it. A Mark of 200 and a Sickness of 100 both answer 7. */
export const heldMorePct = (pm) => Math.round((ratioOf(held(stepsOf(1 + pm / 1000))) - 1) * 100);
export const heldLessPct = (slowPm) => Math.round((1 - 1 / ratioOf(held(stepsOf(1 + slowPm / 1000)))) * 100);

/* An armor piece's cut in item Levels on both defense ratings (data/amount.js cutSteps): Reinforced adds them, Fitted takes them. */
const armorCutSteps = (it) => {
  const n = AMOUNT.cutSteps.armor[ARMOUR_WEIGHT[it.armourClass]] || 0;
  return it.cut === 'reinforced' ? n : it.cut === 'fitted' ? -n : 0;
};
/** WHAT A HERO'S GEAR REALLY KEEPS OFF IT in a hunt, for the hero sheet (hr-accrue character-sheet.js): the percent less a plain hit does, or an
    elemental one (`ward`), than the same hero with nothing on takes. `snap` is its combat snapshot (member.js): armor or ward rating, and the
    cape's and a meal's cut, each as blowAmount counts it. Resistances to one element are their own lines on the piece. */
export function protectionPct(snap, ward) {
  const u = { ...snap, heroLv: snap.level };
  const again = gearTwice(ward ? u.wardPm : u.armorGearPm, 0);
  const gap = (defensePm(u, ward) - defensePm({ ...u, armorGearPm: 0, wardPm: 0 }, ward)) / 1000 + again;
  const steps = gap + cutStepsOf(int(u.wornCutPm)) + clampLedger([{ slice: 'meal', raises: 'defense', steps: stepsForPm(int(u.armorPm) - int(u.wornCutPm), true), key: 'steady' }], u.heroLv).defense;
  return Math.max(0, (1 - 1 / ratioAt(steps)) * 100);
}
/** ONE BASIC ATTACK, for the hero sheet, before the monster's armor: `ground` { min, max } on a hunting ground at a monster of the hero's Level,
    as blowAmount counts it; `hall` on the old chain (a called boss). Both before a critical hit (x COMBAT_BALANCE.critMult). Traits and Talents are not in either. */
export function damageRange(snap) {
  const u = { ...snap, heroLv: snap.level }, L = u.heroLv, might = mightSteps(u);
  const base = 0.5005 * (topBpOf(u) / 10000) * refHealth(L);
  /* (against its own Level, not that Level's tier of gear: the line never falls because a hero gained a Level) */
  const again = gearTwice(u.gearPm, L);
  const steps = (offensePm(u) - 1000 * L) / 1000 + again + clampLedger(heroRows(u, 'offense', {}, null, null), L).offense + (u.ammoSt || 0) + might;
  const at = (pm) => Math.max(1, Math.round(base * (pm / 1000) * ratioAt(steps)));
  const top = Math.max(1, int(u.maxHit)) * ratioAt((u.temperPm ? u.temperPm.offense / 1000 : 0) + might);
  return { ground: { min: at(1000 - AMOUNT.rollSpreadPm), max: at(1000 + AMOUNT.rollSpreadPm) }, hall: { min: 1, max: Math.ceil(top) } };
}
/* a damage meal's steps for +`pm` permille, whole: 4% on the card is 4% on every hit, beside any imbuement (Tyler 2026-12-25) */
const mealSteps = (pm) => stepsForPm(pm);
/** The percent a meal's buff of `magnitude` percent really moves in a hunt: `defense` off every hit, `damage` on every
    hit. Null for any other buff, which pays its own number. */
export function mealPct(type, magnitude) {
  if (type !== 'defense' && type !== 'damage') return null;
  const defense = type === 'defense', pm = Math.round(magnitude * 10);
  const row = defense ? { slice: 'meal', raises: 'defense', steps: stepsForPm(pm, true), key: 'steady' } : { slice: 'meal', raises: 'offense', steps: mealSteps(pm), key: 'food' };
  const steps = clampLedger([row], 1)[row.raises];
  return defense ? (1 - 1 / ratioAt(steps)) * 100 : (ratioAt(steps) - 1) * 100;
}

/** THE GEAR PART BY ARMOR WEIGHT (data/amount.js defenseSplit): { armorPm, wardPm }, each piece's item Level plus its weight's split in
    steps (heavy more armor and less ward, more again beside a shield, light the reverse, medium and a piece with no weight neither), x its slot's weight, thousandths.
    ADDITIVE, so a heavy piece is the same steps of armor at item Level 30 and 3,000 (a share of the item Level would grow with it). */
export function defenseGearPm(equipment, items, temperSteps, wornRarity = null) {
  const eq = equipment || {}, W = GEAR_STEPS.slotPm;
  const at = (slot) => (eq[slot] && items ? items[eq[slot]] : null);
  const weapon = at('weapon'), tank = wornRoleKey(eq, items) === 'shield';
  const carried = weapon && weapon.twoHanded === true ? GEAR_STEPS.twoHand : null;
  let armorPm = 0, wardPm = 0;
  for (const slot of Object.keys(W)) {
    const it = carried && carried.includes(slot) ? (slot === 'weapon' ? weapon : null) : at(slot);
    const w = carried && slot === 'weapon' ? carried.reduce((a, s) => a + (W[s] || 0), 0) : carried && carried.includes(slot) ? 0 : W[slot];
    if (!it || !w) continue;
    const split = it.slot && ARMOUR_WEIGHT[it.armourClass] ? AMOUNT.defenseSplit[ARMOUR_WEIGHT[it.armourClass]] : null;
    /* (Temper on steps and a piece's rarity, src/core/temper-steps.js and gear-level.js: item Levels on what the slot wears, as in the gear part) */
    const il = itemLevelOf(it) + temperLevelsOn(temperSteps, slot) + (wornRarity === false ? 0 : plusLevelsOn(eq, items, wornRarity, slot));
    const cut = armorCutSteps(it);
    armorPm += w * (il + (split ? (tank && split.shieldArmorSteps) || split.armorSteps : 0) + cut);
    wardPm += w * (il + (split ? split.wardSteps : 0) + cut);
  }
  return { armorPm, wardPm };
}

/** A hero's TOP SHARE of a basic blow, hundredths of a percent of a reference health (data/amount.js blowTopBp by its weapon type). */
export const topBpOf = (u) => (u && Number.isInteger(u.blowBp) && u.blowBp > 0 ? u.blowBp : AMOUNT.blowTopBp.neutral);

/** THE FIRST REAL WEAPON (data/amount.js firstArm): `realArmOf` is 1 for a worn weapon row of its item Level or later, and `armBonus` what it adds to a blow
    or a heal on ground `g`: 1 on every other ground and past the Levels it fades over. */
const ARM = AMOUNT.firstArm;
export const realArmOf = (it) => (it && itemLevelOf(it) >= ARM.fromLevel ? 1 : 0);
export const armBonus = (g, u) => (u.realArm && g && own(ARM.to, g.id) ? 1 + Math.max(0, Math.min(ARM.bp, ARM.fadeBp * (ARM.to[g.id] - lvOf(u)))) / 10000 : 1);

/** THE STARTING GROUNDS' BONUS (data/amount.js firstBonus): `emptyBpOf` is what a hero's empty helmet, legs and boots slots leave of the first
    set's share, hundredths of a percent (0 with all three on, so a dressed hero carries nothing), and `firstBonus` what the pieces and the first
    Road Talents add to its blows on ground `g`: 1 on every other ground, and never under 1. */
const FIRST = AMOUNT.firstBonus, FIRST_SET = Object.values(FIRST.slots).reduce((a, n) => a + n, 0);
export const emptyBpOf = (equipment) => Object.keys(FIRST.slots).reduce((a, slot) => a + (equipment && equipment[slot] ? 0 : FIRST.slots[slot]), 0);
export const firstBonus = (g, u) => (g && FIRST.grounds.includes(g.id) ? (10000 + FIRST_SET - int(u.emptyBp) + int(u.roads && u.roads.first)) / 10000 : 1);

/** THE STEPS THE AMMO `id` ADDS to its hero's attacks and abilities (data/amount.js ammoSteps; a store shot's share `sharePm`): 0 for the free
    rungs and for no ammo. */
export const ammoStepsOf = (id, sharePm) => (own(AMOUNT.ammoSteps, id) ? (AMOUNT.ammoSteps[id] * (Number.isInteger(sharePm) ? sharePm : 1000)) / 1000 : 0);

/* the D-8 multipliers a hero carries, as ledger rows of the consumable slice (its worn imbuements: src/core/imbue.js, each firing on its own
   condition or waiting and taking its room, 21 D-11) and the meal slice (a damage food's gain and a steady meal's cut, whole; a cape's and boots' own cut is gear, blowAmount below; Temper itself is item Levels in the gear part, defenseGearPm above). `other` is the monster on the
   blow's other side */
/* A cut of `pm` permille off every hit, as whole steps. */
const cutStepsOf = (pm) => stepsOf(1000 / (1000 - Math.min(999, Math.max(0, pm))));
/* WHAT A WORN PIECE ADDS TO EVERY BLOW AND HEAL (`mightPm`, a Catacombs helmet's), in steps: the gear's own, whole and outside every slice's cap, as a
   cape's cut is. On a tight cap a crit build would get nothing from it. */
const mightSteps = (u) => stepsOf(1 + int(u.mightPm) / 1000);
function heroRows(u, channel, c, inst, other) {
  const rows = u.imbues ? imbueRows(u.imbues, channel, { family: other ? familyOf(inst, other) : null, element: c.element || null }, u.heroLv) : [];
  const add = (slice, steps, key) => { if (steps) rows.push({ slice, raises: channel, steps, key }); };
  if (channel === 'offense' || channel === 'heal') {
    add('meal', mealSteps(int(u.buffDmgPm)), 'food');
  }
  if (channel === 'defense') add('meal', stepsForPm(int(u.armorPm) - int(u.wornCutPm), true), 'steady');
  return rows;
}

/* THE WEAPON TYPE'S ANSWER (c.weaponPm, damage.js typePm), in steps, WHOLE both ways (owner 2026-12-23): held to the conditional ceiling, +20%
   and +60% landed the same +7%, on basic attacks alone, so which weapon a hunting ground asked for was never worth a change. */
const weaponSteps = (c) => stepsOf(int(c.weaponPm || 1000) / 1000);
/** A HERO'S CHANCE OF A CRITICAL HIT, permille: its gear, set, ring and food (`critPm`), and its Talents' (hundredths of a percent), held to the
    game's most (COMBAT_BALANCE.critCap). Every blow, ability and tick of the hero's at a monster rolls it (Tyler 2026-12-25): until then its
    mean was folded into every blow and held to 20 steps, so no hit was ever critical and chance past 14% did nothing. */
export const critChancePm = (u) => Math.min(Math.round(1000 * COMBAT_BALANCE.critCap), int(u.critPm) + (u.roads ? int(u.roads.crit) / 10 : 0));
/* THE WEAPON'S ENCHANT AND BANE, each held to the conditional ceiling on its own, as a mark, a slow and an element's answer are (27 D-8). */
const strikeSteps = (c) => Math.max(0, held(stepsOf(int(c.answerPm || 1000) / 1000))) + Math.max(0, held(stepsOf(int(c.banePm || 1000) / 1000)));

/**
 * THE OLD CHAIN'S CONDITIONAL STEPS (damage.js hurt, abilities.js and status.js off the scale: Krell's Hall, the Catacombs, the Burning Tower).
 * That chain reads its own food, crit, weakness, bane, ammo and steady cut; the worn Traits, the imbuements, the talents' and auras' rows and
 * Temper have no other door there and did nothing until 2026-12-22. Steps for hero `u` in `channel`; `c` as blowAmount's (or { to } of
 * a heal), `other` the monster on the blow's other side. 0 for a hero with none of them, so its fight is unchanged.
 */
export function chainSteps(inst, u, channel, c, other) {
  const rows = heroRows(u, channel, c, inst, other).filter((r) => r.key !== 'food' && r.key !== 'steady');
  const t = u.temperPm || null;
  const temper = !t ? 0 : channel !== 'defense' ? t.offense : c.ward ? t.ward : t.armor;
  return ledgerSteps(u, channel, withTraits(rows.concat(auraRowsOn(inst, u)), inst, u, channel, c)) + temper / 1000 + (channel === 'offense' ? weaponSteps(c) : 0) + (channel === 'defense' ? 0 : mightSteps(u));
}
/** `n` moved by those steps (a heal or a shell off the scale), a whole number of at least 1; `n` itself at 0 steps. */
export function chainHeal(inst, u, n, c) {
  if (!(n > 0) || !isHero(u)) return n;
  const steps = chainSteps(inst, u, 'heal', c, null), k = u.roads ? roadHeal(u, c) : 1;
  return steps || k !== 1 ? Math.max(1, Math.round(n * k * ratioAt(steps))) : n;
}

/* THE STEPS OF WHAT SEVERAL STATUSES ADD UP TO (`pm`, a gain or a cost): whole, each source having been held to its own card's number */
const sumSteps = (pm) => stepsOf(Math.max(1, 1000 + pm) / 1000);
/* WHAT THE STATUSES ON A BLOW ALREADY MAKE OF IT on the scale (`pm`: a boon on its dealer, a guard on its target), as the steps
   blowAmount counts: the share the Talents' party limits stand beside (road-rows.js) */
const statusMult = (pm) => (pm ? ratioOf(sumSteps(pm)) : 1);

/* A HERO'S BLOW AT A HERO (an arena, src/core/arena/fight.js): the blow's share of the TARGET's own reference health, at the arena's pressure
   (data/arena.js), moved by one rating against the other and by everything both of them wear, carry and know. A tick whose hero has fallen
   reads the target alone. */
function rivalBlow(inst, c) {
  const { source, target } = c, by = isHero(source) ? source : null;
  let base = (c.mean / 1000) * (topBpOf(source) / 10000) * refHealth(lvOf(target)) * (ARENA_FIGHT.pressurePm / 1000) * ((inst.world.arena.pressed[sideOf(target)] || 1000) / 1000), gap = 0, cond = 0;
  if (by) {
    base *= (by.arenaPm || 1000) / 1000;
    if (by.roads) base *= roadDealt(inst, by, target, c, statusMult(Math.max(0, int(c.dealerPm))));
    gap = (offensePm(by) - defensePm(target, c.ward)) / 1000;
    cond += ledgerSteps(by, 'offense', withTraits(heroRows(by, 'offense', c, inst, target).concat(auraRowsOn(inst, by)), inst, by, 'offense', c)) + strikeSteps(c)
      + (Number.isFinite(c.ammoSt) ? c.ammoSt : by.ammoSt || 0) + mightSteps(by);
  }
  if (target.roads) base *= roadTaken(inst, target, { party: statusMult(int(c.guardedPm)), foes: statusMult(Math.min(0, int(c.dealerPm))) / statusMult(int(c.slowPm)) });
  cond -= ledgerSteps(target, 'defense', withTraits(heroRows(target, 'defense', c, inst, source).concat(auraRowsOn(inst, target)), inst, target, 'defense', c));
  cond -= cutStepsOf(int(target.wornCutPm)) + stepsOf(1000 / Math.max(1, c.el));
  return { base, gap, cond };
}

/**
 * ONE BLOW ON THE SCALE (damage.js hurt): c = { source, target, mean (the move's mean, in the source's units: a hero's thousandths of its top,
 * a monster's row blow), mult (permille: a version's step, a store shot's share, stances, a guard), el (the target's element permille for
 * this blow), ward (the blow has an element: it reads ward), weaponPm (its weapon type's answer), answerPm (its weapon's enchant, permille), banePm (its bane), ammoSt (the steps
 * of the ammo this shot spent, else the worn one's: the unit's `ammoSt`), markPm (the
 * target's mark and marking statuses), slowPm (the source's slow), critMult, rng, trace?, tag? (the hit's tag: the move a worn Trait's `move`
 * reads), guardedPm (what the party's guards take off a blow at this hero, inside markPm already: road-rows.js) }. Answers the whole HP it lands (at least 1); the worn Traits that held on it are left on c.traits (trait-rules.js withTraits), and whether it was a critical hit on c.crit.
 */
export function blowAmount(inst, c) {
  const { source, target } = c;
  /* the hero's side of the blow, read against the ground's reference, or against its own Level (atOwnLevel) */
  const plain = atOwnLevel(inst.ground), hero = isMonster(target) ? source : target;
  const Lh = lvOf(isHero(hero) || !plain ? hero : inst.world.units.find(isHero));
  const R = plain ? 1000 * Lh : refRatingPm(inst.ground), L0 = plain ? Lh : refLevelOf(inst.ground);
  const mult = (Number.isFinite(c.mult) ? c.mult : 1000) / 1000;
  let base, whole = 0, gap = 0, cond = 0;
  if (isRival(target)) ({ base, gap, cond } = rivalBlow(inst, c));
  else if (isMonster(target)) {
    /* a hero's blow at a monster (a source that has left: the reference) */
    base = (c.mean / 1000) * (topBpOf(source) / 10000) * refHealth(L0);
    if (isHero(source)) {
      base *= firstBonus(inst.ground, source) * armBonus(inst.ground, source);
      /* A TAVERN ROUND (combat-sim.js roundPmAt): a plain share of the blow, outside the ledger, so no cap on conditional steps takes it back */
      if (source.roundPm > 0) base *= (1000 + source.roundPm) / 1000;
      /* THE TALENTS (road-rows.js): plain shares, the same way */
      if (source.roads) base *= roadDealt(inst, source, target, c, statusMult(Math.max(0, int(c.dealerPm))));
      gap = (offensePm(source) - R) / 1000 - underEntrySteps(inst, source);
      gap += gearAgainSteps(inst.ground, source, gearOf(source));
      cond += ledgerSteps(source, 'offense', withTraits(heroRows(source, 'offense', c, inst, target).concat(auraRowsOn(inst, source)), inst, source, 'offense', c)) + strikeSteps(c) + weaponSteps(c)
        + (Number.isFinite(c.ammoSt) ? c.ammoSt : source.ammoSt || 0) + mightSteps(source);
    }
    /* the monster's element answer, a weakness or a resistance, whole (as the weapon type's) */
    cond += stepsOf(c.el / 1000);
  } else {
    /* a monster's blow at a hero (a tick whose monster has left: the same, from the reference) */
    base = whole = c.mean * (AMOUNT.pressurePm / 1000) * (refHealth(Lh) / refHealth(L0));
    if (target.roads) base *= roadTaken(inst, target, { party: statusMult(int(c.guardedPm)), foes: statusMult(Math.min(0, int(c.dealerPm))) / statusMult(int(c.slowPm)) });
    gap = (R - defensePm(target, c.ward)) / 1000 + underEntryTaken(inst, target);
    gap -= gearAgainSteps(inst.ground, target, c.ward ? target.wardPm : target.armorGearPm);
    cond -= ledgerSteps(target, 'defense', withTraits(heroRows(target, 'defense', c, inst, source).concat(auraRowsOn(inst, target)), inst, target, 'defense', c));
    /* WHAT A CAPE AND BOOTS TAKE OFF EVERY HIT (`wornCutPm`) is the gear's own, whole: it used to share the meal's cap of 5 steps, so every
       cape from 3% to 31% took off the same 1.7% (owner 2026-12-22) */
    cond -= cutStepsOf(int(target.wornCutPm));
    /* the hero's resistance to this blow's element, every worn piece's added up (elements.js resistProfile), or its weakness: whole both ways */
    cond -= stepsOf(1000 / Math.max(1, c.el));
  }
  /* the marks on the target, the boons and the slows on the source: each source at its card's number, added up (27 section 2.1) */
  /* (a status that lowers what a unit takes or deals is a whole cost the other way: a hero's guard, Weakened) */
  if (c.markPm) cond += sumSteps(c.markPm);
  if (c.dealerPm) cond += sumSteps(c.dealerPm);
  if (c.slowPm > 0) cond -= sumSteps(c.slowPm);
  const steps = gap + cond;
  const sp = AMOUNT.rollSpreadPm;
  const roll = c.rng.int(1000 - sp, 1000 + sp);
  /* A CRITICAL HIT: its own draw, made only by a hero with a chance of one, after the blow's roll */
  const chance = isFoe(target) && isHero(source) ? critChancePm(source) : 0;
  c.crit = (chance > 0 && c.rng.chance(chance / 1000)) || (isFoe(target) && isHero(source) && sureCrit(source, target, c.tag));
  const n = Math.max(1, Math.round(base * mult * (c.crit ? c.critMult : 1) * (roll / 1000) * ratioAt(steps)));
  /* (a boss trial counts a blow before anything the hero wears took from it) */
  if (inst.ground.trial === true) c.raw = Math.round(whole * mult * (roll / 1000));
  if (c.trace && typeof c.trace === 'object') Object.assign(c.trace, { base, mult, gap, cond, steps, ratio: ratioAt(steps), roll, crit: c.crit, n });
  return n;
}

/**
 * ONE HEAL OR SHELL ON THE SCALE (abilities.js): `mean` a share of the caster's top (thousandths: healPm, shieldPm, a version's step folded
 * in) or, with c.hp, whole HP (Mend's share of its own max HP). The caster's offense over its own Level, its heal ledger and Tempering.
 * c.to: the hero it lands on (a worn Trait's per-target condition reads it; none for an estimate), its Traits that held left on c.traits.
 */
export function healAmount(inst, u, mean, c) {
  const L = lvOf(u);
  /* (a shell in an arena wears out as a heal does there: heal-cut.js `fadePm`) */
  const base = (c.hp ? mean : (mean / 1000) * (topBpOf(u) / 10000) * refHealth(L) * armBonus(inst.ground, u)) * (u.roads ? roadHeal(u, c) : 1) * (c.shell && u.fadePm > 0 ? (1000 - u.fadePm) / 1000 : 1);
  const gap = gearAgainSteps(inst.ground, u, gearOf(u)) + (offensePm(u) - 1000 * L) / 1000 - underEntrySteps(inst, u);
  const cond = ledgerSteps(u, 'heal', withTraits(heroRows(u, 'heal', c, inst, null).concat(auraRowsOn(inst, u)), inst, u, 'heal', c)) + mightSteps(u);
  const steps = gap + cond;
  const sp = AMOUNT.rollSpreadPm;
  /* (no stream: the mean, for an estimate that draws nothing, abilities.js landsShield) */
  const roll = c.rng ? c.rng.int(1000 - sp, 1000 + sp) : 1000;
  const n = Math.max(1, Math.round(base * (roll / 1000) * ratioAt(steps)));
  if (c.trace && typeof c.trace === 'object') Object.assign(c.trace, { base, gap, cond, steps, roll, n });
  return n;
}

/** A TYPED MANA COST as a share of the reference (D-6): the row's cost is its share of the mana of the ground's Level, read at the hero's
    Level. Off the pipeline, or at the ground's Level, it is the row's own. `full`: the cost before a talent's saving, so the saving is still at
    least 1 mana once both are rounded at the hero's Level (a cost never falls under 1). `plain`: the cost with no Talent's share, what the
    cast trains Magic on (abilities.js fire). */
export function manaOn(inst, u, n, full, plain) {
  const k = plain ? 1 : (u.roads && u.roads.mana ? roadShare(u, 'mana') : 1) * (1 + effectPm(u, 'costPm') / 1000);
  if (!(n > 0) || !onScale(inst)) return n > 0 && k !== 1 ? Math.max(1, Math.round(n * k)) : n;
  const L0 = refLevelOf(inst.ground);
  const at = (m) => Math.max(1, Math.round((m * k * refMana(lvOf(u))) / refMana(L0)));
  return full > n ? Math.max(1, Math.min(at(n), at(full) - 1)) : at(n);
}
/** A FOOD'S OR A DRINK'S RESTORE as a share of the reference (D-5): HP of the ground's Level's health, mana of its mana, read at the hero's. */
export function supplyOn(inst, u, stat, n) {
  /* (and a worn Full Belly's share, src/core/imbue.js bellyPm) */
  const k = (u.roads && u.roads.food ? roadShare(u, 'food') : 1) * (u.imbues ? 1 + bellyPm(u.imbues, u.heroLv) / 1000 : 1);
  if (!(n > 0) || !onScale(inst)) return n > 0 && k !== 1 ? Math.max(1, Math.round(n * k)) : n;
  const L0 = refLevelOf(inst.ground), L = lvOf(u);
  return Math.max(1, Math.round((stat === 'mana' ? (n * refMana(L)) / refMana(L0) : (n * refHealth(L)) / refHealth(L0)) * k));
}
