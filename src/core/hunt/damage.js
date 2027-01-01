// ============================================================
// src/core/hunt/damage.js — ONE hurt() (spec §2 damage; parity DM-*)
//
// Every blow any unit lands goes through `hurt`: element (permille, never 0: no immunities),
// the target's defence, the dealer's and the target's stance, minimum 1, the
// target's shield first, then HP, and the kill hand-off. A blow AT A HERO takes
// the armour chain of ruling K7 instead of a monster's defence: dodge (landHit),
// absorb, resistances, ward, under one total cap (src/core/mitigation.js, the
// profile the settle writes on the unit as `mit`). The pieces of the
// arithmetic are src/core/combat.js's (defenceReduction, monsterAccuracy,
// monsterMaxHit, elementPermille, rollAttack): this file adds no second copy.
//
// `resolveAttacks` swings every unit whose swing is due, on the universal
// COMBAT_BALANCE.tickMs (the one basic-attack interval). A hero swings with the combat snapshot on its unit
// (acc permille, maxHit, element, def), which the settle writes from the
// character's own gear and skills; a monster swings from its row (rowOf: the instance's table or the catalogue).
// Melee swing only standing on a tile; ranged also while moving (RO-19).
// Dice: the swing's `s` stream, units in id order (engine contract #3).
//
// A blow of an element with a FIXED RULE (data/elements.js ELEMENT_ON_HERO: Necrotic, Storm) that took a hero's HP
// brings that rule too, in landHit: the Withered status, or mana burned beside the HP.
//
// An ability passes its own multiplier as `ability.mult` (permille); landHit folds
// a target's mark (`markPm` until `markUntil`, abilities.js) into it. A shield is the
// target's `shield`, persisted by abilities.js; hurt only spends it.
//
// PURE ESM, dual-runtime. No DOM, no clock, no Math.random.
// ============================================================

import { MONSTERS, monsterLevelOf } from '../../data/monsters.js';
import { atTier, levelAtTier } from './dial.js';
import { HUNT_TUNING } from '../../data/hunt-tuning.js';
import { HUNT_STANCES, DEFAULT_STANCE } from '../../data/rule-subjects.js';
import { COMBAT_BALANCE, rollAttack, rollCrit, applyCrit, defenceReduction, monsterAccuracy, monsterMaxHit, typePmOf } from '../combat.js';
import { cheb } from './grid.js';
import { atRest, unitById } from './movement.js';
import { makeEvent } from './events.js';
import { roleOf, elementOn, bared, inRange, peel, engaged } from './targeting.js';
import { fallen } from './pull-cycle.js';
import { shareKillXp } from './xp-share.js';
import { payBasic, shotLine, pickedLine } from './abilities.js';
import { slotsFor, shotPasses, attackOrder, bestAim, footprintOf, inFootprint, itemRow, DEFAULT_ATTACK_ROW, freeAmmoOf } from './conditions.js';
import { shootsItem } from '../../data/hunt-roles.js';
import { mitigate, mitigationOf, NO_MITIGATION } from '../mitigation.js';
import { BASIC_EFFECT_SHARE } from '../../data/supply-basics.js';
import { HERO_CUT_CAP_PM, STATUSES, BURST_TILES } from '../../data/statuses.js';
import { swingRow, crossLines, rampTick } from './boss-phases.js';
import { guardPmOf } from './boss-guard.js';
import { dummyBlow, dummyStands, trainingBasic } from './training.js';
import { heldBlow, standsAgain } from './practice.js';
import { trialPm } from './trial-rows.js';
import { reaches } from './shooters.js';
import { harderBy, guardedBy } from './ground-danger.js';
import { splashOn, roleMaxHit, rowOf as standsIn } from './monster-roles.js';
import { monsterArmorPm } from './monster-formula.js';
import { elementOnHeroOf } from '../../data/elements.js';
import { applyStatus, deepen, gather, thornsOf, statusRow, spendFlag, spendOnce } from './status.js';
import { effectPm, isHeld, keptPmOf } from './status-effects.js';
import { bladeGuardPm } from './spirit-blades.js';
import { hiding } from './marks.js';
import { thrownBack } from './foe-attacks.js';
import { noteHurt, breaksOff, stanceSave } from './danger.js';
import { roadDealt, roadTaken, roadShare } from './road-rows.js';
import { stepsOn, blowAmount, manaOn, chainSteps, ratioAt, ammoStepsOf, SOURCE_MOST_PM } from './amount.js';
import { traitsField } from './trait-rules.js';
import { baneMultFor, classOfMonster } from '../bane.js';
import { AMOUNT } from '../../data/amount.js';
import { sideOf, isEnemy, isAlly, isHero, isMonster, isFoe, isFoeOf, isRival, inFight } from './sides.js';
import { queueOn, reactorsOf, reactsOn } from './react-queue.js';
import { linkOf } from './drag.js';
import { healTaken } from './heal-cut.js';
import { nearFall } from './talent-rows.js';
import { leechOn } from './imbue-leech.js';
import { noteImbuedBlow, noteLeech, noteMove } from './imbue-tally.js';
import { growShield } from './shields.js';
import { actOf, countTo, countOff, shareOf } from './trait-acts.js';
import { shotCredit, noteShot } from './signature-costs.js';
import { auraEffects } from './signature-auras.js';
import { saversOf, saveFall, fallBackNow } from './fall-save.js';
import { roomSave, roomHurt } from './room-fall.js';
import { biteBack, notYet, stackWith, sweptBy } from './last-ultimates.js';
import { blowFuse } from './lasting-ultimates.js';
import { strikes, grantShot, honeLine } from './supply-perks.js';
import { blowKeg, crossOut, fillKeg, sentBack, supperOn } from './late-ultimates.js';
import { coverOf, spreadFlame } from './ultimates.js';

/* what a meal takes off a blow with an element at its hero (statuses.js wardPm, under 0) */
const wardPmOf = (t, element) => (element && element !== 'physical' && isHero(t) ? effectPm(t, 'wardPm') : 0);


/* A store shot's share of its partner's ammo bonus, permille. */
const BASIC_SHOT_PM = Math.round(BASIC_EFFECT_SHARE * 1000);
/* A HERO'S TOP ON THE SCALE: a move's share is thousandths of it (src/core/hunt/amount.js blowAmount: the weapon's blowTopBp of a reference
   health); a basic blow's mean is half of it, as the old 1-to-max roll's */
export const PIPE_TOP = 1000;

/* stance: the hero's setting. acc (permille), maxHit, def, element: its combat snapshot.
   swingLeftMs: ms until the unit may swing again.
   fightAt (world): the instant a blow last landed on a monster, the no-fight end's clock (action-rules.js `no_fight`):
   stored with the world, so every settle cut reads the same boundary. */
export const PERSISTED = Object.freeze({
  unit: Object.freeze([['stance', 'str'], ['acc', 'int'], ['maxHit', 'int'], ['def', 'int'], ['element', 'str'], ['swingLeftMs', 'int']]),
  world: Object.freeze([['fightAt', 'int']]),
  pack: Object.freeze([]),
});

/* WHAT A UNIT'S STATUSES DO TO A BLOW AND A CLOCK (status-effects.js effectPm, by stacking key): takenPm (Sickness +, a hero's guard -),
   dealtPm (Weakened -, a hero's boon +), armorPm (Armor Break: a monster's defence), slowPm (Chill, at the rune tier it landed with). */
/* (lane/signatures-batch-4) on a hero, beside its stacks, the party's worn Signature auras (signature-auras.js: Gatekeeper's Plate, Lead Rein), in Guarded's key */
/* (on the Danger scale each status and mark adds what its card says, SOURCE_MOST_PM at the most, and several add up) */
const mostOn = (inst) => (stepsOn(inst) ? SOURCE_MOST_PM : Infinity);
/* (a hero's cuts together never pass HERO_CUT_CAP_PM: Stand Fast, Guarded and Braced each have a key of their own) */
const takenPmOf = (u, inst) => (isHero(u) ? Math.max(-HERO_CUT_CAP_PM, effectPm(u, 'takenPm', auraEffects(inst, u, 'takenPm'), undefined, mostOn(inst)) - bladeGuardPm(u, inst.atMs)) : effectPm(u, 'takenPm', null, undefined, mostOn(inst)));
/* THE PART OF IT THE PARTY GAVE (Guarded and the worn auras), apart from the hero's own Stand Fast or Braced: what the Talents' party cut stands
   beside (road-rows.js `got`). Read only for a hero with such a cut. */
const guardedPm = (u, inst) => (u.roads && u.roads.party.taken ? effectPm(u, 'takenPm', auraEffects(inst, u, 'takenPm'), 'hero_takes_less') : 0);
/* A MONSTER A HERO OPENED UP (abilities.js `opens`, Lunge): everything that hero lands on it is that much more, until the move lands on
   another monster. Answers the permille more, 0 for any other target or dealer. */
const openPmOn = (source, target) => (source && source.openPm > 0 && source.openOn === target.id && isFoe(target) ? source.openPm : 0);
const slowPmOf = (u) => effectPm(u, 'slowPm');

/** A clock of `ms` that unit `u` starts NOW, slowed by its live slowing statuses (a wiki formula, Chill's slowPm 300 = 30%):
      slowed = ceil(ms x (1000 + slowPm) / 1000 / stepMs) x stepMs   (stepMs: hunt-tuning.js, 100 ms),
    so a chilled 2 s swing waits 2.6 s and a chilled 1.6 s windup 2.1 s. Fixed as it starts: a slow that lands later
    stretches the next one. Unslowed it is `ms`. */
export function slowed(u, ms, inst) {
  /* ON THE SCALE (`inst` given and the pipeline on) a slow is conditional steps off the slowed unit's blows (src/core/hunt/amount.js), so
     no clock stretches */
  const pm = inst && stepsOn(inst) ? 0 : slowPmOf(u);
  if (!pm) return ms;
  const step = HUNT_TUNING.stepMs;
  return Math.ceil((ms * (1000 + pm)) / (1000 * step)) * step;
}

/** A WIND-UP of `ms` that monster `u` starts now (monster-spells.js begin): slowed as `slowed` stretches a swing, by its slowing stacks'
    wind-up share (status-effects.js windupSlowPm: a stack's own, or a branch's `wu`, Slowing Frost). ON THE SCALE a plain slow is steps
    off the unit's blows and stretches no clock, so only a stack that names a wind-up share stretches it (windupStepsPm). */
export function slowedWindup(u, ms, inst) {
  const pm = effectPm(u, inst && stepsOn(inst) ? 'windupStepsPm' : 'windupSlowPm');
  if (!(pm > 0)) return ms;
  const step = HUNT_TUNING.stepMs;
  return Math.ceil((ms * (1000 + pm)) / (1000 * step)) * step;
}

const stanceOf = (u) => HUNT_STANCES[u && u.stance] || HUNT_STANCES[DEFAULT_STANCE];
/* A MONSTER'S ROW, through the instance's one door (world-step.js inst.monsters, combat-sim.js huntPlayOf), the catalogue for a bare caller. */
export const rowOf = (inst, kind) => (inst.monsters || MONSTERS)[kind];

/* WHAT THE HERO'S ARMOUR DOES TO THIS BLOW (mitigation.js): its values against the attacker's own level, the swing's dial on it (dial.js levelAtTier). A status tick whose dealer has left the world has no level to read: 1. */
const armourVs = (inst, target, source) => (target.armour
  ? mitigationOf(target.armour, isMonster(source) ? levelAtTier(monsterLevelOf(rowOf(inst, source.kind)), inst.tier) : 1) : NO_MITIGATION);

/* A monster's element permille `el` for a hit tagged `ability`: a weakness (over 1000) at the tag's `weakPm` share, else `el` itself. */
const weakShare = (el, ability) => (el > 1000 && ability && Number.isInteger(ability.weakPm) ? 1000 + Math.floor(((el - 1000) * ability.weakPm) / 1000) : el);

/* A TICK THAT GOES THROUGH ARMOR (statuses.js `pierces`, the bow's Barbed Arrow): the monster's defence and its role's armor are not read */
const pierces = (ability) => !!ability && ability.pierces === true;
/* A MONSTER'S DEFENCE AGAINST A BLOW (combat.js defenceReduction), moved by its statuses' armorPm (status-effects.js: Armor Break -250
   keeps three quarters): floor(reduction x (1000 + armorPm) / 1000), never under 0. Unmoved, the reduction itself. */
function defenceKept(inst, target) {
  const red = defenceReduction(rowOf(inst, target.kind));
  const pm = red > 0 ? effectPm(target, 'armorPm') : 0;
  return pm ? Math.max(0, Math.floor((red * (1000 + pm)) / 1000)) : red;
}

/* A FORMULA MONSTER'S ARMOR NOW: its role armor (monsterArmorPm), x (1000 + its statuses' armorPm) / 1000, never under 0 */
function armorKept(inst, target) {
  const arm = monsterArmorPm(inst, target);
  const pm = arm > 0 ? effectPm(target, 'armorPm') : 0;
  return pm ? Math.max(0, Math.floor((arm * (1000 + pm)) / 1000)) : arm;
}

/**
 * Apply `amount` from `source` to `target`; answers what landed:
 * { dmg (HP removed), absorbed (shield spent), killed }.
 */
export function hurt(inst, target, amount, source, element, ability, rng) {
  if (!target || !target.alive) return { dmg: 0, killed: false };
  /* NO IMMUNITIES (Tyler 2026-11-06): the target's element profile is a percentage, never 0 (core/elements.js). */
  /* AN EXACT AMOUNT (an engine piece's: a second hit, an overkill carried; its HP already taken from a blow that
     went through the chain) lands as it is, the shield first, never through the chain again */
  if (ability && ability.exact === true) return landOn(inst, target, source, Math.max(1, Math.floor(amount)), true);
  const el = elementOn(target, element);
  /* ON THE DANGER SCALE, THE AMOUNT PIPELINE (src/core/hunt/amount.js): `amount` is the move's MEAN in its source's units, and the one
     pipeline lands it (base share, the step contest with every conditional step, one roll, the reference health), rounded once. The
     monster's flat defence, the armor chain and its cap, the steady cut's draw and the after-the-chain power step are not read there. */
  if (stepsOn(inst)) {
    const c = /** @type {any} */ (pipedBlow(inst, target, amount, source, element, ability, el, rng));
    const r = landOn(inst, target, source, blowAmount(inst, c));
    if (c.crit) Object.assign(r, { crit: true });
    if (c.raw) Object.assign(r, { raw: c.raw });
    /* the worn Traits that held on it (src/core/hunt/trait-rules.js withTraits): its `dmg` event names them */
    return c.traits ? Object.assign(r, { traits: c.traits }) : r;
  }
  /* A monster's defence comes off a hero's blow after its element. A blow AT A HERO keeps its
     element for the armour chain below (ruling K7). */
  let n = Math.max(0, Math.floor(amount));
  /* A HIT THAT LANDS PART OF A WEAKNESS (`weakPm`, abilities.js: the fist line's strikes, half): the monster's bonus over 1000 at that
     share, a resistance in full (a wiki formula: weak = 1000 + floor((el - 1000) x weakPm / 1000) when el > 1000). */
  if (isMonster(target)) n = Math.floor((n * weakShare(el, ability)) / 1000) - (pierces(ability) ? 0 : defenceKept(inst, target));
  /* A FORMULA MONSTER'S ARMOR (monster-formula.js monsterArmorPm, its role's armor): a share of the blow, moved by the same statuses'
     armorPm as its defence (Armor Break -250 keeps three quarters); 0 on a hand row */
  const arm = isMonster(target) && !pierces(ability) ? armorKept(inst, target) : 0;
  if (arm > 0 && n > 0) n = Math.floor((n * (1000 - arm)) / 1000);
  if (ability && Number.isInteger(ability.mult)) n = Math.floor((n * ability.mult) / 1000);
  /* A CALLED BOSS BEHIND HIS ADDS takes his guard's share of every blow (boss-phases.js); any other monster all of it. */
  if (isMonster(target)) n = Math.floor((n * guardPmOf(inst, target)) / 1000);
  const kept = isMonster(target) ? keptPmOf(target) : 1000;
  if (kept < 1000) n = Math.floor((n * kept) / 1000);
  n = Math.floor((n * stanceOf(source).dealt) / 1000);
  n = Math.floor((n * stanceOf(target).taken) / 1000);
  /* THE WORN TRAITS, IMBUEMENTS, TALENT ROWS AND TEMPER of the hero on either side (amount.js chainSteps), 0 for a hero with none */
  const cc = { source, target, el, ward: !!element && element !== 'physical', element: element || null, weaponPm: typePm(inst, source, target), tag: ability || null, traits: /** @type {string[] | undefined} */ (undefined) };
  const by = isHero(source) && isMonster(target) ? chainSteps(inst, source, 'offense', cc, target) : isHero(target) ? -chainSteps(inst, target, 'defense', cc, isMonster(source) ? source : null) : 0;
  /* (a fraction of a point lands that often: on a blow of 40 two steps are a quarter of a point, and any rounding makes it nothing. Only a
     hero with steps draws, so every other fight draws what it drew) */
  if (by) { const at = n * ratioAt(by); n = Math.floor(at) + (rng && rng.chance(at - Math.floor(at)) ? 1 : 0); }
  /* THE TALENTS of the hero on either side (road-rows.js), the same share as on the scale and landed the same way */
  const k = roadsOff(inst, source, target, cc);
  if (k !== 1) { const at = n * k; n = Math.floor(at) + (rng && rng.chance(at - Math.floor(at)) ? 1 : 0); }
  /* THE HERO'S ARMOUR, in the fixed order (dodge was rolled by landHit): absorb, resistances,
     ward, never past the total cap (src/core/mitigation.js), then the shield below and HP.
     Every landed blow deals at least 1. */
  n = isHero(target) ? mitigate(n, el, armourVs(inst, target, source), target.armorPm, rng) : Math.max(1, n);
  const r = landOn(inst, target, source, n);
  return cc.traits ? Object.assign(r, { traits: cc.traits }) : r;
}

/* THE TALENTS' SHARE OF A BLOW OFF THE SCALE (road-rows.js), 1 on a blow no hero with a build deals or takes; the statuses there are plain
   permille (landHit folds them into the blow's `mult`). */
function roadsOff(inst, source, target, cc) {
  const pm = (v) => (1000 + v) / 1000;
  if (isMonster(target)) return isHero(source) && source.roads ? roadDealt(inst, source, target, cc, pm(Math.max(0, effectPm(source, 'dealtPm')))) : 1;
  return target.roads ? roadTaken(inst, target, { party: pm(guardedPm(target, inst)), foes: source ? pm(Math.min(0, effectPm(source, 'dealtPm'))) : 1 }) : 1;
}

/* A MOVE'S BANE, permille: a worn bane is damage to that kind of monster, so an ability or a tick reads it as a swing does (a swing's comes in
   its own `banePm`, on the basic blow's tag). Undefined for a hero with none. */
const moveBanePm = (inst, source, target) => (source && source.bane && isMonster(target)
  ? Math.round(baneMultFor(classOfMonster(rowOf(inst, target.kind)), source.bane) * 1000) : undefined);

/* THE WEAPON TYPE'S ANSWER, permille: a hero's every hit on a monster (a swing, an ability, a tick) is worth more from the type it is weak to and
   less from one it resists (combat.js typePmOf). 1000 for any other blow. */
const typePm = (inst, source, target) => (isHero(source) && isMonster(target) && source.weaponType ? bared(target, typePmOf(rowOf(inst, target.kind), source.weaponType)) : 1000);

/* THE PIPELINE'S BLOW (src/core/hunt/amount.js blowAmount), its context from what hurt was handed: the move's multipliers (its version or
   store share, the dealer's stance, the target's stance, a called boss's guard) as one base-share permille, the element answer as steps,
   the mark and the slow that landHit and the dealer carry (`ability.markPm`, the source's slowPm), and the hit's tag (`tag`: the move a
   worn Trait's `move` reads, src/core/hunt/trait-rules.js). */
function pipedBlow(inst, target, mean, source, element, ability, el, rng) {
  let mult = ability && Number.isInteger(ability.mult) ? ability.mult : 1000;
  if (isMonster(target)) mult = (mult * guardPmOf(inst, target)) / 1000;
  else if (isMonster(source)) mult = (mult * trialPm(inst)) / 1000;
  /* A HARD SHELL (statuses.js keepPm) keeps a share of the blow, as the guard does: a plain factor, never a capped step */
  const kept = isMonster(target) ? keptPmOf(target) : 1000;
  if (kept < 1000) mult = (mult * kept) / 1000;
  /* a formula monster's role armor (monsterArmorPm, Armor Break moving it: armorKept) is a share of the blow on the scale too: the monster
     formula wrote its health net of it, so secondsToKill holds and an answer that strips it is a real gain in kill time */
  const arm = isMonster(target) && !pierces(ability) ? armorKept(inst, target) : 0;
  if (arm > 0) mult = (mult * (1000 - arm)) / 1000;
  mult = (mult * stanceOf(source).dealt * stanceOf(target).taken) / 1000000;
  return { source, target, mean: Math.max(0, mean), mult, el: isMonster(target) ? weakShare(el, ability) : el, ward: !!element && element !== 'physical', element: element || null, weaponPm: typePm(inst, source, target),
    answerPm: ability && ability.answerPm, banePm: (ability && ability.banePm) || moveBanePm(inst, source, target), ammoSt: ability && ability.ammoSt, markPm: ability && ability.markPm, dealerPm: ability && ability.dealerPm, slowPm: source ? effectPm(source, 'slowPm', null, undefined, SOURCE_MOST_PM) : 0, guardedPm: isHero(target) ? guardedPm(target, inst) : 0,
    critMult: COMBAT_BALANCE.critMult, rng, tag: ability || null, traits: /** @type {string[] | undefined} */ (undefined), crit: false };
}
/* WHAT A BLOW DOES ONCE ITS AMOUNT IS KNOWN (both chains): the target's shield first, then HP. */
function landOn(inst, target, source, n, exact) {
  /* GET BEHIND ME (ultimates.js coverOf): the covering hero's share of a monster's blow never reaches this one */
  const guard = isHero(target) && isMonster(source) && !exact ? coverOf(inst, target, n) : null;
  if (guard) n -= guard.n;
  const absorbed = Number.isInteger(target.shield) && target.shield > 0 ? Math.min(target.shield, n) : 0;
  if (absorbed) target.shield -= absorbed;
  /* A TRAINING DUMMY (src/core/hunt/training.js): its blow never takes a hero under the floor, and it never falls (whole again before anyone reads a kill). */
  const dmg = heldBlow(inst, target, dummyBlow(isMonster(source) ? rowOf(inst, source.kind) : null, target, Math.min(target.hp, n - absorbed)));
  target.hp -= dmg;
  if (isMonster(target)) dummyStands(rowOf(inst, target.kind), target);
  /* A PRACTICE FIGHT (src/core/hunt/practice.js): a monster brought down stands again at once; `felled` keeps the moment for what answers a kill */
  const felled = standsAgain(inst, target);
  /* `over`: what the blow had past the HP it took (an overkill, reactions.js carry) */
  return { dmg, absorbed, killed: target.hp <= 0, ...(felled ? { felled } : {}), ...(guard ? { guard } : {}), over: Math.max(0, n - absorbed - dmg) };
}

/** The key, among a hero's cooldowns, of the monster its cast of an `again` row struck last (abilities.js, Press On): this and the row's id. */
export const AGAIN = '~again:';

/**
 * Land a blow and tell the client: the one place a `dmg` / `kill` event
 * is made, and the kill hand-off (pull-cycle.fallen, then xp-share.shareKillXp for a
 * monster). `dmg` names its ability ('basic' for a swing) and element (null for none),
 * which the analyzer tally reads. abilities.js lands its hits here too.
 */
export function landHit(inst, sc, source, target, amount, element, ability, crit) {
  /* (a boss room's party that fell back: no blow after it, room-fall.js) */
  if (!target || !target.alive || inst.fell) return { dmg: 0, absorbed: 0, killed: false };
  /* WHAT THIS GROUND'S MONSTERS DO DEEP ON BOLD (ground-danger.js): some hit harder, and a protector spares the rest of its pack. An exact amount was
     taken from a blow this already moved (the share a tank takes under Get Behind Me, a second hit), so it is not moved twice */
  if (!(ability && ability.exact === true)) {
    if (isMonster(target)) amount *= guardedBy(inst, target);
    else if (source && isMonster(source)) amount *= harderBy(inst, source);
  }
  /* A HIDING MONSTER can't be hit (marks.js hiding; src/data/foe-attacks.js `hides`): a blow at it is a miss that says so, a tick nothing.
     Draws nothing. */
  if (hiding(target)) {
    if (!(ability && ability.dot)) sc.emit(makeEvent('miss', sc.atMs, { u: source ? source.id : null, t: target.id, hidden: true }));
    return { dmg: 0, absorbed: 0, killed: false };
  }
  if (isHero(target) && isMonster(source) && sentBack(inst, sc, source, target, ability)) return { dmg: 0, absorbed: 0, killed: false };
  if (isMonster(target) && thrownBack(inst, sc, source, target, element, ability)) return { dmg: 0, absorbed: 0, killed: false };
  /* DODGE, the chain's first step (ruling K7): a BLOW at a hero wearing medium armour misses
     outright on its dodge chance — one draw on the `s` stream, made only when the chance is above
     zero, so a hero with no dodge draws nothing. A status tick is not a blow (`dot`). */
  const piped = stepsOn(inst);
  const open = openPmOn(source, target);
  if (open) ability = Object.assign({}, ability, { mult: Math.floor(((ability && Number.isInteger(ability.mult) ? ability.mult : 1000) * (1000 + open)) / 1000) });
  /* (the Talents' Dodge, Armor Expertise, is on every ground) */
  const dodgePm = isHero(target) && !(ability && ability.dot) ? (piped ? 0 : armourVs(inst, target, source).dodgePm) + (target.roads ? target.roads.dodge / 10 : 0) : 0;
  if (dodgePm > 0 && sc.rng.chance(dodgePm / 1000)) {
    sc.emit(makeEvent('miss', sc.atMs, { u: source ? source.id : null, t: target.id, dodge: true }));
    return { dmg: 0, absorbed: 0, killed: false, dodged: true };
  }
  /* A MARKED target (abilities.js: Hunter's Mark) takes markPm permille more from every blow until
     markUntil, and a target under a status that moves what it takes (status-effects.js takenPm: Pestilence +, a hero's guard -)
     that much more or less, added together and folded into the one multiplier hurt applies (`ability.mult`). A DEALER under a status
     that moves what it deals (dealtPm: Weakened -, a boon +) moves it after, its own factor (never under 1 permille). */
  const markPm = wardPmOf(target, element) + (Number.isInteger(target.markPm) && target.markPm > 0 && target.markUntil > sc.atMs ? Math.min(mostOn(inst), target.markPm) : 0) + takenPmOf(target, inst);
  const dealtPm = source ? effectPm(source, 'dealtPm', null, undefined, mostOn(inst)) : 0;
  const base = ability && Number.isInteger(ability.mult) ? ability.mult : 1000;
  let mult = markPm ? Math.floor((base * Math.max(1, 1000 + markPm)) / 1000) : base;
  if (dealtPm) mult = Math.floor((mult * Math.max(1, 1000 + dealtPm)) / 1000);
  const before = target.hp;
  const shieldBy = Number.isInteger(target.shield) && target.shield > 0 ? target.shieldBy : undefined;
  /* ON THE SCALE a mark and a dealer's status are conditional steps (src/core/hunt/amount.js), never a multiplier */
  const tag = piped ? (markPm || dealtPm ? Object.assign({}, ability, { markPm, dealerPm: dealtPm }) : ability)
    : markPm || dealtPm ? Object.assign({}, ability, { mult }) : ability;
  /** @type {{ dmg: number, killed: boolean, felled?: boolean, absorbed?: number, raw?: number, guard?: { u: any, n: number }, kept?: string, traits?: string[], crit?: boolean }} */
  const r = hurt(inst, target, amount, source, element, tag, sc.rng);
  /* (on the scale the pipeline rolled it: amount.js critChancePm; a Surge, and the old chain's roll, come in as `crit`) */
  if (r.crit) crit = true;
  roomSave(inst, target, r);
  /* POWDER KEG, CROSSED OUT (late-ultimates.js): what a monster just lost, and what it had left */
  if (isMonster(target) && r.dmg > 0 && Array.isArray(target.statuses) && target.statuses.length) { fillKeg(inst, target, r.dmg); crossOut(inst, target, r); }
  /* NOT YET (last-ultimates.js), before a stance's own save: that hero fights on */
  const refuses = isHero(target) && notYet(inst, sc, target, r);
  /* (Careful and Steady: a hero never dies, it falls back at 1 HP. Before a worn save, whose clock it leaves alone) */
  stanceSave(inst, target, r);
  /* A FALL-BACK SAVE (fall-save.js, lane/signatures-batch-4: Hearth Mason's Cloak): a blow that would kill a hero, with a worn save ready on
     its side, leaves it at 1 HP and breaks the pull off below; a hunt with no such Signature reads one empty list */
  const saved = r.killed && isHero(target) && saversOf(inst).length ? saveFall(inst, sc, target, r) : null;
  /* A status tick whose source has left the world lands with no dealer (u null). */
  const u = source ? source.id : null;
  if (isMonster(target)) inst.world.fightAt = sc.atMs;
  /* THE DANGER SCALE'S MARGIN (danger.js): the lowest HP a hero reached in this pull and the monster whose blow took it there, read where
     HP falls (a hunt off the scale reads nothing) */
  if (!isMonster(target) && r.dmg > 0 && !refuses) noteHurt(inst, target, source);
  /* AN ELEMENT'S FIXED RULE ON A HERO (data/elements.js ELEMENT_ON_HERO, itemization plan Appendix B1), when the blow took HP: a storm
     blow also burns half the HP it took from the hero's mana (`burn` on the dmg event, never past what it holds), a necrotic one
     Withers the hero (statuses.js: every heal it takes is cut for 6 s; status.js applyStatus emits it). Nothing else has a rule, so
     every other blow lands exactly as before. */
  const rule = isHero(target) && r.dmg > 0 ? elementOnHeroOf(element) : null;
  const burn = rule && rule.manaBurnPm ? Math.min(Math.max(0, Math.floor(Number(target.mana) || 0)), Math.floor((r.dmg * rule.manaBurnPm) / 1000)) : 0;
  if (burn > 0) target.mana = Math.floor(Number(target.mana)) - burn;
  /* A BLOW AT A HERO says the HP it left and the hero's max (the hunt report's lowest health and close calls, src/core/hunt/report.js):
     a reading of the unit, never a played number. */
  const vit = isHero(target) ? { hp: Math.max(0, Math.floor(Number(target.hp) || 0)), max: Math.max(0, Math.floor(Number(target.maxHp) || 0)) } : null;
  /* A WORN LEECH (imbue-leech.js, 21 D-18): the dealer's own blow at a foe pays back its share of the HP it took, the remainder carried to
     its next blow; its mana rides this event (`back`), its HP is a heal after it. A tick, any `dot` piece and any blow a Trait or a
     Signature set off (`inst.reacting`) is no blow of its own. Dark: none worn. */
  /* (`extra`, a `repeat` shot, trait-acts.js: a blow an act looses pays nothing back and builds nothing) */
  const plain = !(ability && (ability.dot || ability.extra));
  const lee = source && source.imbues && plain && !inst.reacting && r.dmg > 0 ? leechOn(source, target, r.dmg) : null;
  sc.emit(makeEvent('dmg', sc.atMs, { u, t: target.id, amount: r.dmg,
    ability: (ability && ability.id) || 'basic', element: element || null, ...(crit ? { crit: true } : {}), ...(ability && ability.follow ? { follow: true } : {}),
    ...(ability && ability.dot ? { dot: true } : {}), ...(burn > 0 ? { burn } : {}), ...(r.raw ? { raw: r.raw, held: r.absorbed || 0, by: shieldBy === undefined ? null : shieldBy } : {}), ...(lee && lee.mana ? { back: lee.mana } : {}), ...(vit || {}), ...traitsField(ability && ability.act ? [...(r.traits || []), ability.act] : r.traits), ...(saved ? { saved: saved.id } : r.kept ? { saved: r.kept } : {}) }));
  if (r.dmg > 0) roomHurt(inst, sc, target, source);
  /* (the Hunt Report's count of each worn imbuement, imbue-tally.js: only a blow priced on the scale read them) */
  if (piped && !(ability && ability.exact) && ((source && source.imbues) || target.imbues)) noteImbuedBlow(inst, source, target, r.dmg + (r.absorbed || 0), element);
  if (lee && lee.hp) noteLeech(inst, source, lee.id, lee.hp);
  /* A WORN `crust` (trait-acts.js): a share of the blow kept as the dealer's own shield */
  const crust = plain && r.dmg > 0 && isFoe(target) && !inst.reacting ? actOf(source, 'crust') : null;
  if (crust && crust.n && source.alive === true) growShield(sc, source, shareOf(source, 'crust', r.dmg, crust.n), (source.maxHp * crust.cap) / 100, crust.id);
  if (lee && lee.hp) sc.emit(makeEvent('heal', sc.atMs, { u, t: u, amount: lee.hp, ability: lee.id }));
  /* (lane/signatures-batch-5) A ONE-BLOW CUT ON THE TARGET (statuses.js `once` on the taken side, Braced: Teamster's Mitts) held for this
     blow, shell or not, and is spent now; a tick is no blow. A GRUDGE (`gathers`) counts the same blow */
  if (isHero(target) && !(ability && ability.dot) && Array.isArray(target.statuses) && target.statuses.length) { spendOnce(target, sc, 'takenPm'); gather(target, sc); }
  /* A CRAFTED MEAL'S OR DRINK'S HITS (supply-perks.js): a blow or an ability of its hero's that took HP, never a tick or an extra piece */
  if (plain && r.dmg > 0 && isMonster(target) && isHero(source) && !inst.reacting && Array.isArray(source.statuses) && source.statuses.length) strikes(inst, sc, source, target, r.dmg, piped ? PIPE_TOP : source.maxHit);
  /* A WOUND THIS HERO LAID deepens on each of its blows (statuses.js `deepens`) */
  if (isFoe(target) && u !== null && isHero(source) && !(ability && ability.dot) && Array.isArray(target.statuses) && target.statuses.length) deepen(target, u, sc);
  /* A SHIELD THAT BROKE (it held before this blow and is spent now): `shield_break` names the hero who cast it (`by`) and the blow's
     dealer (`u`), so the bar's triggers and the report read one event (abilities.js offerShield writes every shield). */
  if (shieldBy !== undefined && r.absorbed > 0 && !(target.shield > 0)) {
    sc.emit(makeEvent('shield_break', sc.atMs, { u, t: target.id, by: Number.isInteger(shieldBy) ? shieldBy : null }));
  }
  if (rule && rule.withers) applyStatus(inst, target, statusRow(rule.withers), { u }, sc);
  if (isMonster(target)) crossLines(inst, sc, target, before);
  if (r.killed) {
    sc.emit(makeEvent('kill', sc.atMs, { u, t: target.id }));
    fallen(inst, target, sc);
    if (isMonster(target)) { const row = rowOf(inst, target.kind); shareKillXp(inst, { t: target.id, u, xp: Math.round(atTier(row, inst.tier).xp) }, sc); focusBack(source, target); } else if (isFoe(target)) { target.fellAtMs = sc.atMs; target.fellTo = source ? sideOf(source) : null; focusBack(source, target); }
  }
  if (r.felled) focusBack(source, target);
  if ((r.killed || r.felled) && isFoe(target)) { blowKeg(inst, sc, target); blowFuse(inst, sc, target); burstOf(inst, sc, target); spreadFlame(inst, sc, target, source, element); supperOn(inst, sc, target); }
  if (r.dmg > 0 && isFoe(target) && !(ability && ability.link)) crossLink(inst, sc, source, target, r.dmg);
  if (ability && ability.dot && r.dmg > 0 && isHero(source)) drinkBack(source, ability.id, r.dmg, sc);
  /* READY AGAIN (abilities.js `again`, Press On): the hero whose cast struck this monster last may cast it at once, whoever felled it */
  if (r.killed || r.felled) for (const h of inst.world.units) if (h.cds && isHero(h)) for (const k in h.cds) if (k.startsWith(AGAIN) && h.cds[k] === target.id) { h.cds = Object.assign({}, h.cds, { [k.slice(AGAIN.length)]: sc.atMs }); delete h.cds[k]; }
  /* THORNS (statuses.js `thorns`, Bristle and Thorn Ward): what struck the hero takes each one's hit from the hero who cast it, after the blow, shell or not */
  if (isHero(target) && target.alive === true && source && isFoeOf(target, source) && !(ability && ability.dot) && Array.isArray(target.statuses) && target.statuses.length) {
    for (const th of thornsOf(target)) {
      const by = inst.world.units.find((x) => x.id === th.by) || target;
      if (source.alive === true) landHit(inst, sc, by, source, stepsOn(inst) ? th.amount : Math.max(1, Math.floor(th.amount)), th.type, { id: th.id, dot: true });
    }
  }
  /* THE GUARD'S SHARE (landOn `guard`, Get Behind Me): what it took off this blow lands on the guard as it is, after it */
  if (r.guard && r.guard.u.alive === true) noteMove(inst, r.guard.u, 'get_behind_me', landHit(inst, sc, source, r.guard.u, r.guard.n, element, { id: (ability && ability.id) || 'basic', dot: true, exact: true }).dmg);
  if (reactorsOf(inst).length) noteMoments(inst, source, target, before, r, ability, crit, shieldBy !== undefined && r.absorbed > 0 && !(target.shield > 0) ? shieldBy : null, shieldBy);
  /* (the save's fall back: the pull breaks off now, on the scale, in a fight: fall-save.js fallBackNow) */
  if (saved) fallBackNow(inst, sc);
  return r;
}

/* LAST PAGE (statuses.js `burstPm`): a monster that fell under it hurts every monster in the fight near it, by a share of its own max Health, from
   the hero who laid it. An exact amount that sets off no reaction; a neighbor it kills under a page of its own bursts in turn. */
function burstOf(inst, sc, dead) {
  const st = (Array.isArray(dead.statuses) ? dead.statuses : []).find((s) => s.left > 0 && STATUSES[s.s] && STATUSES[s.s].burstPm > 0);
  if (!st) return;
  dead.statuses = dead.statuses.filter((s) => s !== st);
  const by = inst.world.units.find((x) => x.id === st.src) || null, n = Math.floor((dead.maxHp * STATUSES[st.s].burstPm) / 1000);
  if (!(n > 0)) return;
  for (const m of inst.world.units.filter((o) => o !== dead && o.alive === true && isFoe(o) && isAlly(o, dead) && inFight(o) && cheb(o, dead) <= BURST_TILES).sort((a, b) => a.id - b.id)) {
    if (m.alive === true) landHit(inst, sc, by, m, n, null, { id: st.s, dot: true, exact: true });
  }
}

/* SHACKLE (statuses.js `linkPm`): a share of what one chained monster just lost lands on the other, from the hero that chained them. An exact amount that sets
   off no reaction and never crosses back. */
function crossLink(inst, sc, source, m, took) {
  const l = linkOf(inst, m), n = l ? Math.floor((took * l.pm) / 1000) : 0;
  if (n > 0) landHit(inst, sc, inst.world.units.find((x) => x.id === l.by) || source, l.to, n, null, { id: 'shackled', dot: true, exact: true, link: true });
}

/* BLOOD LEDGER (statuses.js `drinksPm`): hero `u` heals a share of what one of its own Afflictions just ticked for */
function drinkBack(u, id, took, sc) {
  if (!u.alive || !STATUSES[id] || STATUSES[id].affliction !== true || !Array.isArray(u.statuses)) return;
  const st = u.statuses.find((s) => s.left > 0 && STATUSES[s.s] && STATUSES[s.s].drinksPm > 0);
  if (!st) return;
  const got = Math.max(0, Math.min(healTaken(u, Math.floor((took * STATUSES[st.s].drinksPm * (u.roads ? roadShare(u, 'recov') : 1)) / 1000)), Math.floor(u.maxHp) - Math.floor(u.hp)));
  if (!got) return;
  u.hp = Math.floor(u.hp) + got;
  sc.emit(makeEvent('heal', sc.atMs, { u: u.id, t: u.id, amount: got, ability: st.s }));
}

/* How many living monsters are on hero `t` as a hit lands on it (a `hit_taken` row's `min`: Quarry Chain's three). */
const attackersOf = (inst, t) => inst.world.units.reduce((n, m) => n + (m.alive === true && isFoeOf(t, m) && m.target === t.id ? 1 : 0), 0);

/* THE MOMENTS A HERO'S REACTIONS READ (react-queue.js), from one landed blow: the dealer's hit, crit and kill (a tick or an exact piece
   is no hit; a kill says what the blow had past the HP it took), the target's hit taken (from beside it: melee), an ally hit by a
   monster, a hero falling across its near-fall line (talent-rows.js nearFall), a shell broken (its caster's), and a monster's blow a
   shell took (its caster's `absorb`: what the shell took and from whom, Drover's Hat). Queued only. */
function noteMoments(inst, source, target, before, r, ability, crit, brokeBy, shellBy) {
  const id = (ability && ability.id) || 'basic';
  /* (an act's blow, trait-acts.js, sets nothing off but the death it causes) */
  const blow = !(ability && (ability.dot || ability.act));
  if (isHero(source)) {
    if (blow && r.dmg > 0) queueOn(inst, source, 'hit', { t: target, dmg: r.dmg, ability: id });
    if (blow && r.dmg > 0 && crit) queueOn(inst, source, 'crit', { t: target, dmg: r.dmg, ability: id });
    if ((r.killed || r.felled) && isFoe(target)) queueOn(inst, source, 'kill', { t: target, over: r.over || 0, ability: id });
  }
  /* (lane/signatures-batch-4) the breaking blow's dealer rides the moment (`src`): a status lands on the monster that broke it, Thrower's Ring */
  if (brokeBy !== null) queueOn(inst, unitById(inst, brokeBy), 'shield_break', { t: target, src: source });
  if (Number.isInteger(shellBy) && r.absorbed > 0 && isHero(target) && isFoeOf(target, source)) queueOn(inst, unitById(inst, shellBy), 'absorb', { t: target, src: source, dmg: r.absorbed });
  const rs = reactorsOf(inst);
  /* A MONSTER'S DEATH, whoever's blow (a Signature's `pass`, Lurcher's Collar): its Mark as it fell rides the moment */
  if ((r.killed || r.felled) && isFoe(target)) for (const h of rs) if (isEnemy(h, target)) queueOn(inst, h, 'death', { t: target, markPm: Number.isInteger(target.markPm) ? target.markPm : 0, markUntil: Number.isInteger(target.markUntil) ? target.markUntil : 0 });
  if (!isHero(target) || !(r.dmg > 0)) return;
  if (blow && reactsOn(target, 'hit_taken')) queueOn(inst, target, 'hit_taken', { src: source, melee: isFoeOf(target, source) && cheb(source, target) <= 1, ability: id, n: attackersOf(inst, target) });
  /* THE HERO'S OWN HEALTH after a blow (a row's line, belowPm, read as it lands: Cairn Belt) */
  if (target.alive) queueOn(inst, target, 'hp_below', { t: target });
  if (blow && isFoeOf(target, source)) for (const h of rs) if (h !== target && isAlly(h, target)) queueOn(inst, h, 'ally_hit', { t: target, src: source });
  if (target.alive && !nearFall(inst, target, before) && nearFall(inst, target, target.hp)) for (const h of rs) if (isAlly(h, target)) queueOn(inst, h, 'near_fall', { t: target });
}

/* FOCUS (src/data/jewelry.js): the hero whose blow fell a monster gets `focusPm` permille of its max mana back (at least 1), never past
   the max. Only a hero that wears the perk; no draw, so every other kill plays what it played before. A training dummy never falls. */
function focusBack(u, t) {
  if (!isHero(u) || !u.alive || !(u.focusPm > 0) || !isFoe(t)) return;
  const max = Math.floor(Number(u.maxMana) || 0);
  if (max <= 0) return;
  u.mana = Math.min(max, Math.floor(Number(u.mana) || 0) + Math.max(1, Math.floor((max * u.focusPm) / 1000)));
}

/* One swing of `u` at `t`: miss → a miss event; a hit → landHit. Two draws at most (rollAttack). */
/* A CRIT is gear (critB + the set bonus + a crit buff, combat.js playerCombatRolls
   critChance): rolled only on a landed hero blow and only when the chance is
   above zero, so a hero with no crit draws no extra number. */
/* A unit that swings waits the one basic-attack interval for its next, slowed by a Chill on it as it swings (slowed), and shorter while it is quick
   (statuses.js quickPm, Dug In): ceil(ms x 1000 / (1000 + quickPm) / stepMs) x stepMs. */
export function restart(u, inst) { u.swingLeftMs = slowed(u, quickened(u, COMBAT_BALANCE.tickMs), inst); }
function quickened(u, ms) {
  const pm = effectPm(u, 'quickPm');
  return pm > 0 ? Math.ceil((ms * 1000) / ((1000 + pm) * HUNT_TUNING.stepMs)) * HUNT_TUNING.stepMs : ms;
}

/* (a monster's swing, its only caller: on the Danger scale its ROLE's share of the blow, monster-roles.js roleMaxHit; the row's off it) */
function swing(inst, sc, u, t, accuracy, maxHit, critChance) {
  restart(u, inst);
  return roll(inst, sc, u, t, accuracy, roleMaxHit(inst, u, maxHit), critChance);
}
/* THE TAG OF A HERO'S BASIC BLOW on the scale: { id, answerPm (its enchant), banePm, ammoSt }, null with nothing to say */
function blowTag(weak, ammoSt) {
  const all = Math.round(((weak && weak.itemMult) || 1) * 1000), bane = Math.round(((weak && weak.baneMult) || 1) * 1000);
  if (all === 1000 && bane === 1000 && ammoSt === undefined) return null;
  return { id: 'basic', answerPm: Math.round((all * 1000) / bane), banePm: bane, ...(ammoSt === undefined ? {} : { ammoSt }) };
}
/* what a hero's own basic blow lands with its axes in the air (statuses.js `barePm`, Let It Fly), permille */
const barePmOf = (u, act) => { const st = act || !u.roads ? null : stackWith(u, 'barePm'); return st ? STATUSES[st.s].barePm : 1000; };
/* The dice of one blow (a swing, or each target of an area shot), clock untouched. */
function roll(inst, sc, u, t, accuracy, maxHit, critChance, weak, ammoSt, act) {
  /* ON THE SCALE (src/core/hunt/amount.js): the roll to hit only while AMOUNT.hitRoll holds (27 K-2), then the blow's MEAN to the pipeline,
     which draws its one roll; and a critical hit's (amount.js critChancePm); the weapon's answer to this monster (`weak`:
     its weakness and enchant, and its bane apart) and the steps of a shot's own ammo ride the tag. The follow-through lands the same mean. */
  if (stepsOn(inst)) {
    if (AMOUNT.hitRoll && !sc.rng.chance(accuracy)) { sc.emit(makeEvent('miss', sc.atMs, { u: u.id, t: t.id })); return null; }
    const mean = ((maxHit + 1) / 2) * barePmOf(u, act) / 1000;
    const tag = act ? Object.assign({ id: 'basic' }, blowTag(weak, ammoSt), { act, extra: true }) : blowTag(weak, ammoSt);
    const r = landHit(inst, sc, u, t, mean, isHero(u) ? u.element : null, tag, false);
    if (!act) followThrough(inst, sc, u, t, mean, false);
    return r;
  }
  let amount = rollAttack(sc.rng, accuracy, maxHit);
  if (amount <= 0) { sc.emit(makeEvent('miss', sc.atMs, { u: u.id, t: t.id })); return null; }
  const crit = critChance > 0 && rollCrit(sc.rng, critChance);
  if (crit) amount = applyCrit(amount, COMBAT_BALANCE.critMult);
  amount = Math.max(1, Math.floor((amount * barePmOf(u, act)) / 1000));
  const r = landHit(inst, sc, u, t, amount, isHero(u) ? u.element : null, act ? { id: 'basic', act, extra: true } : null, crit);
  if (!act) followThrough(inst, sc, u, t, amount, crit);
  return r;
}

/* FOLLOW-THROUGH (src/data/jewelry.js): a hero's basic blow that landed also lands, `followPm` permille of the time, on ONE more
   monster beside its target (the lowest id), the same blow: two numbers. One draw, made only by a hero that wears the perk and
   only when such a monster stands there, so every other blow draws what it drew before. It never follows through again. */
const FOLLOW_TAG = Object.freeze({ id: 'basic', follow: true });
function followThrough(inst, sc, u, t, amount, crit) {
  if (!(u.followPm > 0) || !isHero(u) || !isEnemy(u, t)) return;
  let next = null;
  for (const m of engaged(inst, u)) if (m !== t && m.alive && cheb(m, t) <= 1 && (!next || m.id < next.id)) next = m;
  if (next && sc.rng.chance(u.followPm / 1000)) landHit(inst, sc, u, next, amount, u.element, FOLLOW_TAG, crit);
}

/** Attack hook: every living unit whose swing is due swings, in id order. */
export function resolveAttacks(inst, sc) {
  for (const u of inst.world.units) {
    if (inst.fell) return;
    if (!u.alive) continue;
    /* STUNNED or running (statuses.js `stuns`, Far Hook; `flees`, Short Fuse): it does not swing, and its clock stands until it wears off */
    if (u.statuses && isHeld(u)) continue;
    if (u.swingLeftMs > 0) u.swingLeftMs = Math.max(0, u.swingLeftMs - sc.dtMs);
    /* A BOSS'S RAMP counts his fight (boss-phases.js rampTick: only a row with a ramp, only while he holds a target) */
    if (isMonster(u)) rampTick(u, rowOf(inst, u.kind), sc.dtMs);
    /* A MONSTER WINDING UP A SPELL makes no swing (monster-spells.js: the cast is its blow, and its landing restarts
       the swing clock). */
    if (u.cast) continue;
    if (u.swingLeftMs > 0 || !Number.isInteger(u.target)) continue;
    const t = unitById(inst, u.target);
    if (!t || !t.alive) continue;
    if (isMonster(u)) {
      /* beside its target, or a SHOOTER within its range in sight (shooters.js reaches) */
      if (!reaches(inst, u, t) || !atRest(u)) continue;
      /* THE DANGER SCALE'S FALL BACK (danger.js breaksOff): once a hero is under the stance's line, no monster swings again in this pull;
         the party breaks off at the next sub-step (pull-cycle.js breakOff). Off the scale it never holds. */
      if (breaksOff(inst)) continue;
      /* A PARRIED BLOW (statuses.js `parry`, the sword's Parry): the swing is made and its clock restarts, but it lands nothing, nor its
         splash; the stack is spent on it (status.js spendFlag) and the screen shows a miss. Draws nothing. */
      if (spendFlag(u, 'parry', sc)) { restart(u, inst); sc.emit(makeEvent('miss', sc.atMs, { u: u.id, t: t.id, parried: true })); continue; }
      const row = atTier(rowOf(inst, u.kind), inst.tier);
      /* A called boss under his enrage line swings that row raised (boss-phases.js). */
      const blowRow = swingRow(u, row);
      /* The monster's own stats against the hero's own stats, whatever the hero's Level (Tyler 2026-11-04: "They are just simply harder"). The swing's dial is the monster's stats too (dial.js atTier). */
      swing(inst, sc, u, t, monsterAccuracy(blowRow, t.def), monsterMaxHit(blowRow));
      /* A ROLE THAT HITS AN AREA (monster-roles.js splashOn, the Danger scale only): the same blow on each hero beside its target, a share
         of it, each its own roll; none once a hero is under the stance's line (the fall back stops every blow). Off the scale: none. */
      const sp = splashOn(inst, u, t);
      for (const h of sp.heroes) {
        if (breaksOff(inst)) break;
        if (h.alive) roll(inst, sc, u, h, monsterAccuracy(blowRow, h.def), Math.max(1, Math.floor((roleMaxHit(inst, u, monsterMaxHit(blowRow)) * sp.pm) / 1000)), 0);
      }
      /* A ONE-BLOW STATUS (statuses.js `once`, Blunted) held for this swing and its splash, spent now */
      spendOnce(u, sc);
      continue;
    }
    const row = roleOf(u);
    if (!row || (row.melee && !atRest(u)) || !inRange(inst, u, t)) continue;
    /* (an arena's hero carries what a monster carries: a Parry laid on it takes its swing, a one-blow status is spent by it) */
    if (isRival(u) && spendFlag(u, 'parry', sc)) { restart(u, inst); sc.emit(makeEvent('miss', sc.atMs, { u: u.id, t: t.id, parried: true })); continue; }
    /* THE ATTACK LANE, ONE PATH (conditions.js). The first attack slot whose
       conditions pass and that has a shot picks the item and, by its footprint, the
       aim; the lane's last slot is its default, d_attack: the basic attack at the
       target. A ranged basic looses one shot of the LOADED ammo, own first then the
       store's partner arrow, bought per use (abilities.shotLine, the one supply
       resolver; Tyler 10-23: arrows are bought from the store like anything else):
       a bow with no shot does not swing. A CASTER's basic spends its role's mana
       (hunt-roles.js `basic`; Tyler 10-15 K3, 10-23: runes fuel spells only, never a
       basic) and trains Magic from it: no mana, no swing (AB-12). A melee hero swings
       with nothing to pay. A bare fixture unit (no settle entry) runs the default with
       no supplies at all. ONE unit a shot, whatever it hits, and the blow is priced
       by the item it spent (blow below), never by the ammo merely loaded. */
    const h = (inst.heroes && inst.heroes[u.id]) || null;
    const shot = pickShot(inst, u, h, t, sc);
    if (!shot) continue;
    /* (lane/signatures-batch-4) A SAVED SHOT (signature-costs.js, Brood Bracers): a hero holding its worn Signature's credit looses this shot
       from nowhere (`free`: no arrow taken, none bought) */
    /** @type {BasicCost | null} */
    const cost = shot.pick.mana > 0 ? { mana: shot.pick.mana } : shot.pick.ammo !== null ? { ammo: shot.pick.ammo, ...(typeof u.signature === 'string' && shotCredit(u) ? { free: true } : {}) } : null;
    const paid = cost ? payBasic(inst, u, cost, sc) : true;
    if (!paid) continue;
    /* A STORE SHOT is its crafted partner's BASIC version (supply-basics.js BASIC_EFFECT_SHARE). */
    const sharePm = paid !== true && paid.source === 'store' ? BASIC_SHOT_PM : undefined;
    const aim = shot.pick.aim;
    const hits = [aim].concat(engaged(inst, u).filter((m) => m !== aim && inFootprint(aim, shot.pick.size, m)).sort((a, b) => a.id - b.id));
    /* The decision event: a player's (or role) slot, and every swing that spent mana (its Magic XP is
       paid from it: hunt-rewards.js), never a free default swing every 2 s. */
    if (shot.rule !== DEFAULT_ATTACK_ROW.rule || shot.pick.mana > 0) {
      sc.emit(makeEvent('shot', sc.atMs, { u: u.id, t: aim.id, item: shot.pick.ammo || '', rule: shot.rule, rule_label: shot.label, pass: shot.mask, hits: hits.length,
        ...(shot.pick.mana > 0 ? { mana: shot.pick.mana, magicXpMult: shot.pick.magicXpMult, ...(shot.pick.xpMana !== undefined ? { xpMana: shot.pick.xpMana } : {}) } : {}) }));
    }
    restart(u);
    let landed = false;
    /* (a crafted arrow, bolt or whetstone leaves its metal's own effect on each it lands on: supply-perks.js) */
    const line = row.melee ? honeLine(h) : paid === true ? null : paid;
    for (const m of hits) if (m.alive && landsOn(blow(inst, sc, u, h, m, shot.pick.price, sharePm))) { landed = true; if (u.blades) edgeOf(inst, sc, u, m); if (line) grantShot(inst, u, m, line, stepsOn(inst) ? PIPE_TOP : u.maxHit, sc); }
    /* (TWICE THE SIZE, last-ultimates.js: the same swing on everything near) */
    const wide = row.melee && u.roads ? sweptBy(inst, u, aim) : null;
    if (landed && u.roads) biteBack(inst, u, sc);
    if (wide) for (const m of wide.foes) if (m.alive) { const r = blow(inst, sc, u, h, m, shot.pick.price, sharePm); if (r) noteMove(inst, u, 'twice_the_size', r.dmg); }
    /* (the saved shot's count: a shot that spent the credit back to 0, a shot of an arrow that landed one more) */
    if (cost && cost.ammo && typeof u.signature === 'string') noteShot(u, paid !== true && 'saved' in paid && paid.saved === true, landed);
    if (isRival(u)) spendOnce(u, sc);
    if (landed && shot.pick.ammo !== null) spareShot(inst, sc, u, h, shot.pick, hits);
    if (inst.world.leader === u.id) inst.world.leaderLast = aim.id;
    peel(inst, sc, u);
  }
}

/* BLADES THAT BURN OR FREEZE (statuses.js `edges`): a basic attack that landed lands once more in their damage, lays their status at the rune's
   strength, and one of the raised attacks is spent. Its own number, never a critical hit or a leech of its own. */
function edgeOf(inst, sc, u, t) {
  const st = (Array.isArray(u.statuses) ? u.statuses : []).find((s) => s.left > 0 && STATUSES[s.s] && STATUSES[s.s].edges);
  if (!st) return;
  const row = STATUSES[st.s], top = stepsOn(inst) ? PIPE_TOP : Math.max(1, u.maxHit);
  u.statuses = u.statuses.filter((s) => s !== st);
  if (!u.statuses.some((s) => s.s === st.s)) sc.emit(makeEvent('status_off', sc.atMs, { t: u.id, status: st.s }));
  if (t.alive !== true) return;
  landHit(inst, sc, u, t, stepsOn(inst) ? st.scale / 1000 : Math.max(1, Math.floor(st.scale / 1000)), row.damageType, { id: st.s, dot: true });
  const tier = 1 + row.tierPermille.reduce((best, pm, i) => (Math.abs(top * row.blowPm * pm - st.scale * 1000) < Math.abs(top * row.blowPm * row.tierPermille[best] - st.scale * 1000) ? i : best), 0);
  if (t.alive === true) applyStatus(inst, t, statusRow(row.edges), { u: u.id, maxHit: top, runeTier: tier }, sc);
}

/* A WORN `repeat` (trait-acts.js): a basic shot that landed counts; at the count another is loosed at the same target, on ammo of its
   own. No target standing or no shot to pay for (never a reason to end the hunt): the count waits for the next that lands. It counts toward
   nothing, a saved shot (Brood Bracers) neither. */
function spareShot(inst, sc, u, h, pick, hits) {
  const a = actOf(u, 'repeat');
  if (!a.n || !countTo(u, 'repeat', a.n) || !pick.aim.alive || u.alive !== true) return;
  const line = h ? pickedLine(h, pick.ammo) : null;
  if (!line || !line.id || line.why) return;
  const paid = payBasic(inst, u, { ammo: pick.ammo }, sc);
  if (!paid) return;
  countOff(u, 'repeat');
  for (const m of hits) if (m.alive) blow(inst, sc, u, h, m, pick.price, paid !== true && paid.source === 'store' ? BASIC_SHOT_PM : undefined, a.id);
}

/** a basic swing's price (payBasic): mana, or a shot of ammo, free when saved @typedef {{ mana?: number, ammo?: string | boolean, free?: boolean }} BasicCost */

/* a blow that landed (a roll that missed answers null, a dodge lands nothing) */
const landsOn = (r) => !!r && r.dodged !== true;

/* One hero blow at `t`. AGAINST THIS MONSTER (the settle's rollsVs, combat.js
   playerCombatRolls): the accuracy over its defence with the weapon weakness, and
   the weakness's damage factor on the unit's max hit (its defence is hurt()'s,
   once). A bare fixture unit swings on its snapshot.
   PRICED BY THE ITEM SPENT: `price` is the item the shot spent in the ammo slot,
   undefined = the loadout as worn (melee: its whetstone; a caster: no ammo at all).
   When it is not the loaded ammo, or it came from the store (`sharePm` under 1000:
   the store's basic version, a share of its partner's bonus), the member prices the
   blow with it there instead (member.js shotRolls: a slot naming Barbed Arrows while
   Bronze are loaded hits at Barbed's strength). A peer the browser draws has no
   shotRolls and swings on its frozen numbers until the server's commit lands. */
function blow(inst, sc, u, h, t, price, sharePm, act) {
  const basic = Number.isInteger(sharePm) && sharePm < 1000;
  if (h && isMonster(t) && price !== undefined && (price !== h.ammo || basic) && typeof h.shotRolls === 'function') {
    const base = h.shotRolls(null, price, sharePm), spent = h.shotRolls(rowOf(inst, t.kind), price, sharePm, t.kind);
    /* on the scale the hero's top, its to-hit, its answer and the steps of the ammo it spent (amount.js ammoStepsOf) */
    if (stepsOn(inst)) return roll(inst, sc, u, t, spent.accuracy, PIPE_TOP, 0, spent.weak, ammoStepsOf(price, sharePm), act);
    return roll(inst, sc, u, t, spent.accuracy, Math.max(1, Math.floor(Math.max(1, base.maxHit) * ((spent.weak && spent.weak.itemMult) || 1))),
      Number(spent.critChance) || 0, undefined, undefined, act);
  }
  const vs = h && isMonster(t) && typeof h.rollsVs === 'function' ? h.rollsVs(rowOf(inst, t.kind), t.kind) : null;
  if (stepsOn(inst)) return roll(inst, sc, u, t, vs ? vs.accuracy : u.acc / 1000, PIPE_TOP, 0, vs && vs.weak, undefined, act);
  return roll(inst, sc, u, t, vs ? vs.accuracy : u.acc / 1000,
    vs ? Math.max(1, Math.floor(Math.max(1, u.maxHit) * ((vs.weak && vs.weak.itemMult) || 1))) : Math.max(1, u.maxHit),
    vs ? Number(vs.critChance) || 0 : 0, undefined, undefined, act);
}

/** Hero `u` (its entry `h`) strikes monster `t` with one basic attack outside its own turn: nothing paid, no clock moved (All Together). */
export const strikeWith = (inst, sc, u, h, t) => blow(inst, sc, u, h, t);

/* Why a shot's line cannot pay, in rule_wait's `why` words (events.js). */
const shotWait = (l) => (l.why === 'gold_short' || l.why === 'level' ? l.why : 'no_stock');

/* The attack slot a hero's swing takes now: { pick: { ammo (an item id, or null =
   nothing to pay), price (the item the blow is priced with: blow above), size, aim,
   mana? + magicXpMult? (a caster's basic) }, rule, mask, label } or null. An item slot
   is a shooter's; one with no stock or no aim falls back to the next. THE ORDER (conditions.js attackOrder):
   a bar slot with conditions, then the bar's other ammo, then the worn ammo, each on what the hero carries
   of it and then its store partner before the next row is tried. */
function pickShot(inst, u, h, t, sc) {
  const row = roleOf(u);
  if (!row) return null;
  const rows = attackOrder(h ? slotsFor(h, 'attack') : [DEFAULT_ATTACK_ROW]);
  /* OUT OF GOLD FOR THE BASIC ENDS THE HUNT (Tyler 10-14): when nothing carried can shoot and the purse cannot buy
     the worn ammo's store shot, the swing the hero would take cannot be paid (goldOut), unless another row can. */
  let wornShort = false;
  const got = shotPasses(inst, u, h, rows, (slot, cx) => {
    const id = slot.action.id;
    if (id === 'loaded') {
      /* THE YARD'S BASIC (training.js trainingBasic): free, whatever the hero carries; no mana, no shot. */
      const yard = trainingBasic(inst.ground, t);
      if (yard) return yard;
      /* THE CASTER'S MANA BASIC: never a rune (a loaded rune adds nothing: member.js combatWorn), its
         role's mana a swing; with too little it waits (`mana`) while the pool regenerates. */
      if (row.basic) {
        const mana = manaOn(inst, u, row.basic.mana);
        /* (a Talent's share of the cost never moves what it trains: abilities.js fire) */
        const full = manaOn(inst, u, row.basic.mana, undefined, true);
        return (Number(u.mana) || 0) >= mana ? { ammo: null, price: undefined, size: 1, aim: t, mana, xpMana: full !== mana ? full : undefined, magicXpMult: row.basic.magicXpMult } : { why: 'mana' };
      }
      const shoots = !!h && u.role === 'ranger';
      /* Loaded ammo the worn weapon cannot shoot (hunt-roles.js shootsItem: a whetstone on a bow, arrows on a crossbow) is no shot. */
      const fits = !!h && !!h.ammo && shootsItem(u.role, itemRow(h, h.ammo), h.arm);
      /* The worn ammo's own shot, else its store partner; neither: the lane's LAST row looses the weapon's free ammo
         (freeAmmoOf), so a bow or crossbow always shoots. A store shot the purse can't pay still ends the hunt. */
      const w = !shoots ? null : fits ? shotLine(h, h.ammo) : { why: 'none' };
      if (w && (!w.id || w.why)) {
        if (w.why === 'gold_short') wornShort = true;
        const free = w.why !== 'gold_short' && slot.id === DEFAULT_ATTACK_ROW.rule ? freeAmmoOf(u.role, h) : null;
        return free ? { ammo: free, price: free, size: 1, aim: t } : { why: shotWait(w) };
      }
      return { ammo: shoots ? h.ammo : null, price: shoots ? h.ammo : undefined, size: 1, aim: t };
    }
    /* An item attack slot is a shooter's (a caster's basic spends mana, a melee hero's spends nothing). */
    if (row.melee || row.basic || !h) return null;
    /* AN ITEM THE WORN WEAPON CANNOT SHOOT IS NO SHOT (Andy 2026-10-23): the slot is passed over and the next
       one fires. A bow loosed Copper Whetstones (Melee ammo), one a shot, from a slot ahead of its arrows. */
    if (!shootsItem(u.role, itemRow(h, id), h.arm)) return null;
    const l = shotLine(h, id);
    if (!l.id || l.why) return { why: shotWait(l) };
    const size = footprintOf(slot, h);
    /* A ONE-TARGET item shoots the swing's own target, as the loaded ammo does (a pull's first shot at a pack
       that holds no target yet fell to the loaded ammo); an area item takes its best aim. */
    const aim = cx.aim && cx.aim.alive ? cx.aim : size <= 1 ? t : (bestAim(inst, u, row.range, size, slot) || {}).aim;
    return aim && inRange(inst, u, aim) ? { ammo: id, price: id, size, aim } : { why: 'out_of_range' };
  }, sc);
  if (!got && wornShort) h.hs.goldOut = true;
  return got;
}
