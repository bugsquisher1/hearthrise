// ============================================================================
// src/core/member.js — THE CHARACTER AS THE HUNT ENGINE READS IT.
//
// ONE assembly of a hunt member (its state, its value sinks, its rolls) for the
// two places a hunt instance runs: the edge settle (supabase/functions/hr-accrue
// accrual.js accrueHunt, the authority) and the browser's live view of the
// VIEWED character's instance (src/hunt-view/live-engine.js, prediction only:
// nothing it computes is spent or credited; the server's commit is the truth).
// Moved here from accrual.js (2026-10-19, option B) so the two cannot drift.
// Also the bonus chain (perks + companion + timed buffs) every engine path prices
// with, and the weapon family's stat profile.
//
// PURE ESM, Node + Deno + browser.
// ============================================================================

import { DEFAULT_PROFILE, equipmentStats, armorSetBonus, playerCombatRolls, weaknessInfo, skillPlusOf } from './combat.js';
import { makeBonus, EMPTY_PERKS } from './perks.js';
import { companionBonus } from './companion-perk.js';
import { buffQueueFromServer, buffBonusFor } from './buffs.js';
import { grantXp, normaliseXpFrac } from './progression.js';
import { charLevelFromXp, levelsOf, levelOf, skillXpForLevel } from './xp.js';
import { vitalsOf, wearsArmour, holdsShield } from './vitals.js';
import { newHuntSession, takeLine } from './action-rules.js';
import { makeGoalCounter, makeBestiaryCounter, makeCollectionCounter } from './goals.js';
import { makeWinCounter } from './attack-lore.js';
import { MONSTERS } from '../data/monsters.js';
import { honeOf, honeWornAt, ammoPerShot, ammoStrength } from './ammo.js';
import { shotArmOf } from '../data/hunt-roles.js';
import { armourValues, steadyPmOf } from './mitigation.js';
import { isRune } from '../data/runes.js';
import { ABILITIES, abilitySkill } from '../data/abilities.js';
import { BASIC_EFFECT_SHARE } from '../data/supply-basics.js';
import { LANE_OF } from './hunt/conditions.js';
import { gearPartPm } from './hunt/danger.js';
import { strengthPartPm } from './strength-part.js';
import { defenseGearPm, ammoStepsOf, emptyBpOf, realArmOf } from './hunt/amount.js';
import { AMOUNT } from '../data/amount.js';
import { skillLevelPm, usualSkillPm, skillPartPm } from './bands.js';
import { resistProfile } from './elements.js';
import { SPIRIT_BLADES } from '../data/spirit-blades.js';

/* A finite, non-negative number or the fallback (every number that crosses in from a row). */
function nat(v, fallback) {
  const n = Number(v);
  return (Number.isFinite(n) && n >= 0) ? n : fallback;
}

/* The engine's bonus function for a given perk state. `null`/absent state →
   EMPTY_PERKS → 0 for every key.

   ⚠ TWO LAYERS, SUMMED — mirroring the client's getBonus chain exactly.
   `makeBonus` is LAYER 0 (rooms/plots/property/renown), clamped by the
   PERMANENT_CAP fuse because on the server that IS the whole layer-0 chain.
   `companionBonus` is LAYER 1 — the equipped companion, added ON TOP of the
   fused number precisely as src/features/companions.js wraps window.getBonus
   with `v += cb[key]` AFTER the base returned. Folding the companion into
   layer 0 would clamp (rooms + companion) together and disagree with the
   client near the cap; keeping it a separate additive layer keeps the two
   byte-identical. companionBonus draws NO rng and pays on AWAY_SCOPE.permanent
   (true), so away and live share every seeded draw and AWAY-1 stays byte-for-
   byte — a companion changes the totals, but away==live for the same setup.
   EMPTY_PERKS carries no `companion`, so companionBonus returns 0 for every
   key and this degrades to the pre-companion behaviour exactly. */
/* The account bestiary's largest relic multiplier (stage 4, x1.25; lane c-bestiary). */
const RELIC_MULT_MAX = 1.25;

export function bonusFor(perkState, buffHost, away) {
  const base = makeBonus(perkState || EMPTY_PERKS);
  const comp = companionBonus(perkState || EMPTY_PERKS);
  /* ── LAYER 2 — THE TIMED CONSUMABLE QUEUE (2026-09-13) ───────────────────
     A third additive layer, mirroring the client's getBonus chain, which asks
     the buff queue after rooms and companions. It is read LIVE, through
     `buffHost.buffs`, and that is the load-bearing part: the simulators DRAIN
     the queue tick by tick (combat-sim `simulateSpan`, skill/artisan
     `sliceSpan`) and REASSIGN `state.buffs` when they prune, so a captured
     array would go stale exactly where a buff expires mid-absence — the b326
     bug in reverse, paying a dead buff instead of freezing a live one.

     `away` defaults to TRUE because every caller here is the accrual engine and
     the accrual engine is the away path; `AWAY_SCOPE.buff` is open (a buff is
     PERSONAL — Tyler, 2026-08-14), so the channel pays, and it drains in the
     same breath because the two halves are one rule.

     `buffHost` absent → this term is 0 for every key, which is byte-for-byte the
     pre-2026-09-13 behaviour and the reason an Edge deployed against a database
     with no `buffs` column pays nobody. */
  const buffCtx = { away: away !== false };
  if (!buffHost) return (key) => base(key) + comp(key);
  return (key) => base(key) + comp(key) + buffBonusFor(buffHost.buffs, key, buffCtx);
}

/* THE LIVE VIEW a `bonusFor` layer-2 reads through. A getter, not the array:
   see the reassignment note above. One idiom for all three activity builders so
   the combat path and the gather/artisan paths cannot drift — and it works in
   the two orders the builders happen to have (combat builds `state` before its
   bonus, gather and artisan build the bonus first), because the getter is not
   evaluated until the simulation asks for a key. */
export function liveBuffHost(get) {
  return { get buffs() { return get(); } };
}

/** The stat profile, derived from the equipped weapon family. Mirrors
    legacy.js:7906 getCombatStatProfile, which reads the same weapon type. */
export function deriveProfile(weaponType) {
  if (weaponType === 'magic') {
    return { type: 'magic', accuracySkill: 'magic', damageSkill: 'magic',
             accuracyBonusField: 'magicAtkB', strengthBonusField: 'magicStrB' };
  }
  if (weaponType === 'ranged') {
    return { type: 'ranged', accuracySkill: 'ranged', damageSkill: 'ranged',
             accuracyBonusField: 'rangeAtkB', strengthBonusField: 'rangeStrB' };
  }
  return Object.assign({}, DEFAULT_PROFILE, { type: weaponType || 'sword' });
}

/* THE COMBAT SNAPSHOT a hero's unit carries (src/core/hunt/damage.js reads it):
   accuracy (permille) and max hit against a ZERO-defence foe — the target's own
   defence, element and stance are applied by damage.js hurt() at the blow —
   and the hero's defence as a monster swing reads it. From server-owned gear
   and skills, through the SAME combat.js functions every fight is priced by. */
const NEUTRAL_FOE = Object.freeze({});
/* WHAT THE WORN SET ALONE DECIDES of a snapshot, worked out once per set and not on every swing: a set only changes by a new
   `equipment` object (unhone, below), and the last one asked is kept on the member's own `c`. Nothing a swing changes (skills,
   buffs, XP) may be read here. Readers never write to what it answers (`armour` is frozen). */
function wornPartsOf(c) {
  const kept = c.worn;
  if (kept && kept.equipment === c.equipment && kept.items === c.items && kept.temperSteps === c.temperSteps && kept.wornRarity === c.wornRarity) return kept;
  const itemsPm = gearPartPm(c.equipment, c.items, c.temperSteps, c.wornRarity), dg = defenseGearPm(c.equipment, c.items, c.temperSteps, c.wornRarity);
  const bare = defenseGearPm(c.equipment, c.items, null, false);
  c.worn = { equipment: c.equipment, items: c.items, temperSteps: c.temperSteps, wornRarity: c.wornRarity, itemsPm, dg,
    temperPm: Object.freeze({ offense: itemsPm - gearPartPm(c.equipment, c.items, null, false), armor: dg.armorPm - bare.armorPm, ward: dg.wardPm - bare.wardPm }),
    armour: Object.freeze(armourValues(c.equipment, c.items)), shielded: holdsShield(c.equipment, c.items), emptyBp: emptyBpOf(c.equipment) };
  return c.worn;
}
export function heroSnapshot(state, c) {
  const worn = wornPartsOf(c);
  const roll = playerCombatRolls(NEUTRAL_FOE, { eq: c.eq, equipment: c.equipment, items: c.items, skills: state.skills,
    bonus: c.bonus, setBonus: c.setBonus, profile: c.profile });
  /* `def` is the monster's TO-HIT roll: the Defense skill and the gear outside the armour weights
     (combat.js guardB: a shield). `armour` is what each weight wears; a blow prices it against its attacker (ruling K7, src/core/mitigation.js). */
  const levels = levelsOf(state.skills);
  const def = Math.floor((Number(levels.defense) || 1) + skillPlusOf(c.eq, 'defense') + (Number(c.eq.guardB) || 0));
  /* THE STEADY CUT (src/core/mitigation.js steadyPmOf: a cape's steadyPm and a steady meal), only on a hero that carries one. Temper is the
     gear part's (src/core/temper-steps.js: seated ranks are item Levels below), never a number on the unit. */
  const armorPm = steadyPmOf(c.eq, c.bonus);
  /* the gear's own part of it (a cape, boots), which the scale counts whole beside a meal's (src/core/hunt/amount.js) */
  const wornCutPm = steadyPmOf(c.eq, null);
  /* CRAFTED JEWELRY (src/data/jewelry.js), the same way: Follow-through, Surge and Focus ride the unit as numbers, only on a hero that wears
     them (Keen and Steady are already in the rolls' crit chance and accuracy). */
  const jewel = (c.eq && c.eq.jewel) || null;
  const followPm = jewel && jewel.follow > 0 ? jewel.follow : 0, surgePm = jewel && jewel.surge > 0 ? jewel.surge : 0;
  const focusPm = jewel && jewel.focus > 0 ? jewel.focus : 0;
  /* RESISTANCE (Tyler 2026-11-08; physical 2026-11-14), the same: { element | physical: permille less taken } from the resolved gear (combat.js
     equipmentStats), only on a hero whose gear carries any; damage.js hurt takes it at the armour chain's resistances step (targeting.js elementOn). */
  const resistPm = resistProfile(c.eq && c.eq.resistPm);
  /* +SKILL ON WORN GEAR (combat.js SKILL_PLUS_FIELDS), the same: the rolls above already read it; it rides the snapshot so a peer's
     spells grow with it in the browser as on the server (frozenOf), only on a hero whose gear carries any. */
  const skillPlus = (c.eq && c.eq.skillPlus) || null;
  /* THE OWN HEAL (combat.js equipmentStats selfHealPm, the fist line's), the same: a number on the unit, only on a hero that wears one. */
  const selfHealPm = c.eq && c.eq.selfHealPm > 0 ? c.eq.selfHealPm : 0;
  /* DAMAGE AND HEALING ON WORN GEAR (combat.js equipmentStats mightPm, a Catacombs helmet's), the same (src/core/hunt/amount.js mightSteps). */
  const mightPm = c.eq && c.eq.mightPm > 0 ? c.eq.mightPm : 0;
  /* THE GEAR PART (src/core/hunt/danger.js gearPartPm, the gear table's): what the power step reads on the Danger scale, only there, with what its Strength adds
     (strength-part.js; added once the Level is known) */
  const { itemsPm, dg, temperPm, emptyBp, shielded } = worn;
  /* THE SKILL OF THE STYLE IN USE, as the Level the reference career reaches it, over the hero's own Level, in thousandths: what a hero under a
     ground's entry is measured by (src/core/hunt/amount.js underEntrySteps, on the Danger scale only) */
  const level = charLevelFromXp(state.levelXp), styleSkill = (c.profile || DEFAULT_PROFILE).damageSkill;
  const gearPm = itemsPm + strengthPartPm(c.equipment, c.items, level);
  const skillLv = skillLevelPm(styleSkill, levels[styleSkill]);
  const skillGapPm = skillLv === null ? 0 : skillLv - 1000 * level;
  /* THE SKILL PARTS of the two ratings (src/core/bands.js skillPartPm, owner 2026-12-24): the weapon's skill on what the hero deals and heals, its
     Defense on what it takes, each against the usual one for its Level and its hands, with the worn +skill; on the Danger scale only */
  const partOf = (kind, skill) => skillPartPm(Math.max(1, Math.floor(Number(levels[skill]) || 1)), usualSkillPm(kind, level, shielded), skillPlusOf(c.eq, skill));
  const skillOffPm = partOf('weapon', styleSkill), skillDefPm = partOf('defense', 'defense');
  /* THE AMOUNT PIPELINE'S READS (src/core/hunt/amount.js, on the Danger scale only; lane/stage3-pipeline): the gear part split into the
     armor and ward ratings by weight, the weapon's top share of a reference health (data/amount.js blowTopBp), the crit chance and a
     damage food's bonus, each turned into conditional steps there. Every hero carries them; off the scale nothing reads them. */
  /* THE AMMO'S STEPS on the scale (data/amount.js ammoSteps), and TEMPER'S AND RARITY'S OWN PART of the three ratings for the grounds off it (amount.js
     chainSteps: they read no item Level), each only on a hero that has it */
  const ammo = c.equipment && c.equipment.ammo, ammoRow = ammo && c.items ? c.items[ammo] : null;
  /* (ammo the worn weapon has no use for, a whetstone on a bow, adds nothing, as its typed bonus does not) */
  const ammoSt = ammoRow && ammoStrength(ammoRow, c.equipment, c.items, c.profile || DEFAULT_PROFILE) > 0 ? ammoStepsOf(ammo) : 0;
  /* (`emptyBp`: what its empty first slots leave of the starting grounds' bonus, amount.js firstBonus, only on a hero with one empty) */
  const wt = (c.eq && c.eq.weaponType) || 'neutral';
  /* a grimoire is a magic weapon with a smaller blow of its own (its curses are the rest of its damage); a scythe an axe with a heavier one */
  const held = c.equipment && c.equipment.weapon && c.items ? c.items[c.equipment.weapon] : null, blowKey = held && ['grimoire', 'scythe', SPIRIT_BLADES.key].includes(held.discipline) ? held.discipline : wt;
  const blowBp = Object.prototype.hasOwnProperty.call(AMOUNT.blowTopBp, blowKey) ? AMOUNT.blowTopBp[blowKey] : AMOUNT.blowTopBp.neutral;
  const critPm = Math.round((Number(roll.critChance) || 0) * 1000);
  const buffDmgPm = Math.round((Number(typeof c.bonus === 'function' ? c.bonus('damage') : 0) || 0) * 1000);
  return { acc: Math.round(roll.accuracy * 1000), maxHit: Math.max(1, Math.floor(roll.maxHit)), def, armour: worn.armour, level,
    gearPm,
    skillGapPm, skillOffPm, skillDefPm,
    /* (the weapon's type, what a monster is weak to or resists on every hit: damage.js) */
    armorGearPm: dg.armorPm, wardPm: dg.wardPm, blowBp, weaponType: wt, critPm, buffDmgPm,
    ...(ammoSt ? { ammoSt } : {}), ...(temperPm.offense + temperPm.armor + temperPm.ward > 0 ? { temperPm } : {}), ...(armorPm ? { armorPm } : {}), ...(wornCutPm ? { wornCutPm } : {}), ...(followPm ? { followPm } : {}), ...(surgePm ? { surgePm } : {}), ...(focusPm ? { focusPm } : {}), ...(resistPm ? { resistPm } : {}),
    /* THE BANE (src/core/bane.js baneIndex), the same: what its moves read (damage.js moveBanePm; a swing's is in its rolls), only on a hero that wears one */
    ...(c.eq && c.eq.bane ? { bane: { ...c.eq.bane } } : {}),
    ...(skillPlus ? { skillPlus } : {}), ...(selfHealPm ? { selfHealPm } : {}), ...(mightPm ? { mightPm } : {}), ...(emptyBp ? { emptyBp } : {}), ...(realArmOf(held) ? { realArm: 1 } : {}), ...(blowKey === SPIRIT_BLADES.key ? { blades: SPIRIT_BLADES.count } : {}) };
}

/* THE SET A FIGHT IS PRICED BY (Tyler 2026-10-23: runes fuel SPELLS only, caster basics cost mana): the
   worn set with a RUNE in the ammo slot taken out, so a loaded rune adds nothing to any blow, the snapshot
   or the character sheet (src/data/runes.js isRune). Every other occupant stays. */
export function combatWorn(equipment, items) {
  const e = equipment || {};
  if (!e.ammo || !isRune(items && items[e.ammo])) return e;
  const o = Object.assign({}, e);
  delete o.ammo;
  return o;
}

/* THE LOADOUT a hero fights with: the worn set's stats, its armour-set bonus
   and the stat profile its weapon family reads, from server state. One assembly
   for the hunt member and the character sheet (./character-sheet.js), so the
   sheet shows the numbers a fight is priced by (both pass combatWorn's set). There
   is no combat style to pick: the weapon family is the style (CORE_MODEL.md §4). */
export function loadoutOf(equipment, items) {
  const eq = equipmentStats(equipment, items);
  return { eq, setBonus: armorSetBonus(equipment, items), profile: deriveProfile(eq.weaponType) };
}

/* A member's vitals at its state NOW (src/core/vitals.js), into the state the engine reads. */
function applyVitals(state, equipment, items) {
  const v = vitalsOf({ levelXp: state.levelXp, equipment, items });
  state.playerMaxHp = Math.max(state.playerMaxHp || 0, v.maxHp);
  state.playerMaxMana = Math.max(state.playerMaxMana || 0, v.maxMana);
  state.regenPm = v.regenPm;
}

/* ONE MEMBER'S SIDE OF THE SPAN: its state, its value sinks and the counters
   its delta is built from. The fx handlers are the ONE set every fight's value
   flows through (tests/goal-counters.mjs anchors them). */
export function memberSide(mi, ctx) {
  const items = ctx.items;
  /* `let`: a spent whetstone swaps the loadout mid-hunt (the hone, below); the seam reads these live.
     The set a fight prices: a loaded rune is no ammo (combatWorn), so the hero's `ammo` is never a rune. */
  let equipment = combatWorn(mi.equipment, items);
  let { eq, setBonus, profile } = loadoutOf(equipment, items);
  const skills0 = {};
  for (const k in (mi.skills || {})) skills0[k] = nat(mi.skills[k], 0);
  const levelXp0 = Math.floor(nat(mi.levelXp, 0));
  const xpFrac0 = normaliseXpFrac(mi.xpFrac);
  const state = {
    playerHp: 0,
    playerMaxHp: 0,
    playerMaxMana: 0,
    regenPm: 1000,
    levelXp: levelXp0,                       // the character's Level XP (a COPY the death debits)
    gold: 0,                                 // a DELTA accumulator (hr_apply's gold is a delta)
    skills: { ...skills0 },                  // a COPY: grantXp mutates it
    xpFrac: xpFrac0 ? { ...xpFrac0 } : undefined,
    stats: {},
    /* THE TIMED BUFF QUEUE, re-measured at every swing boundary (buffsAt below)
       from the server's absolute rows, so a buff pays exactly while it runs
       however the windows are cut (TICK-1). A hunt FIRES no buff (buff foods are
       parked; food is HP, drink is mana): it only reads the queue. */
    buffs: [],
  };
  applyVitals(state, equipment, items);
  state.playerHp = Math.min(state.playerMaxHp, Math.max(0, nat(mi.hp, state.playerMaxHp)));
  let levelGained = 0;
  const buffRows = Array.isArray(mi.buffs) ? mi.buffs : [];
  const bonus = bonusFor(mi.perks, liveBuffHost(() => state.buffs));
  const goals = makeGoalCounter();
  const bestiary = makeBestiaryCounter();
  const bossWins = makeWinCounter();
  const collection = makeCollectionCounter();
  const itemDelta = Object.create(null);
  const events = [];
  const xpGained = Object.create(null);
  const finds = [];
  const hs = newHuntSession(Object.assign({}, mi.huntSession, { tally: null, endedReason: null, endedAtMs: null,
    /* THE PURSE a store supply is paid from: the character's gold as the server
       projected it at the window start; kill coins join it as they drop. */
    purse: nat(mi.gold, 0) }));
  /* THE BAG'S ROOM (lane/b-bag-cap, 2026-11-29; audit pass 2 B-05: "122 of 100 spaces" and loot kept arriving; the redesign's rule,
     docs/design/redesign/10-premium.md section 4: "a full bag can end a hunt"). The bag is counted in kinds, as the database counts it
     (hr_apply's stack fuse: player_inventory rows against player_state.bank_cap). `bagCap` is the server's own column through the
     settle's read (hunt-settle.js memberInput); absent (the browser's prediction, a database before 1094-bag-full-ends-hunt.sql) the bag
     has no cap here, as that database has none for a hunt. A kind takes a space while the bag holds some of it, as the database will
     hold it at that instant: the bag at the window's start (`mi.inventory`, the same read) plus this window's loot less what it sold to
     cover a store charge (action-rules.js sellToCover: a stack sold out frees its space, however the windows are cut), or while a
     hunt-bag supply line still holds units (hr_hunt_close sends those home, so a full bag stays full after the walk home). An id the
     catalogue does not hold never lands (accrual.js memberDelta drops it), so it takes no space. */
  const bagCap = Number.isSafeInteger(mi.bagCap) && mi.bagCap >= 0 ? mi.bagCap : null;
  const inv0 = (bagCap !== null && mi.inventory) || {};
  const kinds = new Set(Object.keys(inv0));
  const qtyOf = (id) => Math.floor(Number(inv0[id]) || 0) + (itemDelta[id] || 0) - Math.floor(Number(hs.tally.covered && hs.tally.covered[id]) || 0);
  const lineHome = (id) => !!(hs.bag[id] && Math.floor(Number(hs.bag[id].left) || 0) > 0);
  const roomLeft = () => {
    let used = 0;
    for (const id of kinds) if (qtyOf(id) > 0) used++;
    for (const id of Object.keys(hs.bag)) if (lineHome(id) && !(kinds.has(id) && qtyOf(id) > 0)) used++;
    return bagCap - used;
  };
  const fx = {
    /* SKILL XP through the SHARED grant (perks, the carried remainder). No skill moves a vital (the old Inner Flame regen is
       retired, src/core/vitals.js), so a grant never re-reads them. */
    addXp(skillId, amt) {
      const before = Number(state.skills[skillId]) || 0;
      grantXp(state, skillId, amt, { bonus, authored: false });
      const applied = (Number(state.skills[skillId]) || 0) - before;
      if (applied > 0) xpGained[skillId] = (xpGained[skillId] || 0) + applied;
      hs.tally.xp[skillId] = (hs.tally.xp[skillId] || 0) + (Number(amt) || 0);
    },
    /* TRAINING'S FIXED RATE (src/core/hunt/training.js trainingTick; Tyler 2026-11-14, the same rate for every hero): skill XP through
       the same carry, with no XP perk, buff or pace dial, so an hour of training pays exactly its skill's rate (trainingXpPerHour). */
    addFixedXp(skillId, amt) {
      const before = Number(state.skills[skillId]) || 0;
      grantXp(state, skillId, amt, { bonus: null, authored: true });
      const applied = (Number(state.skills[skillId]) || 0) - before;
      if (applied > 0) xpGained[skillId] = (xpGained[skillId] || 0) + applied;
      hs.tally.xp[skillId] = (hs.tally.xp[skillId] || 0) + (Number(amt) || 0);
    },
    /* LEVEL XP: the kill share xp-share.js already split, whole (Level comes from
       kills only). A Level raises max HP and max mana from the next swing. */
    addLevelXp(amt, raw, ev) {
      const n = Math.max(0, Math.floor(Number(amt) || 0));
      if (!n) return;
      /* A LIVE EVENT'S PART (xp-share.js `ev`): Level XP like the rest, kept apart so a personal best leaves it out (accrual.js xp_event). */
      const e = Math.min(n, Math.max(0, Math.floor(Number(ev) || 0)));
      if (e > 0) hs.tally.xpEvent = (hs.tally.xpEvent || 0) + e;
      /* "Before bonuses": the kill's even share (xp-share.js `raw`), before the party factor and the hero's multiplier. */
      hs.tally.rawLevelXp = (hs.tally.rawLevelXp || 0) + Math.max(0, Math.floor(Number(raw ?? n) || 0));
      const lv0 = charLevelFromXp(state.levelXp);
      state.levelXp += n;
      levelGained += n;
      hs.tally.xp.level = (hs.tally.xp.level || 0) + n;
      if (charLevelFromXp(state.levelXp) > lv0) applyVitals(state, equipment, items);
    },
    /* One drop into the bag. Answers false when it does not land. More of a kind the bag holds always lands. A new kind takes a free
       space; the one that takes the last space lands and ends the hunt `bag_full` at the next boundary, and one that finds none is left
       on the ground and ends it the same way (THE BAG'S ROOM above). */
    addItem(id, qty) {
      const n = Math.floor(Number(qty) || 0);
      if (!id || n <= 0) return false;
      if (bagCap !== null && items && Object.prototype.hasOwnProperty.call(items, id) && !(qtyOf(id) > 0 || lineHome(id))) {
        const room = roomLeft();
        if (room <= 0) { hs.bagFull = true; return false; }
        if (room === 1) hs.bagFull = true;
        kinds.add(id);
      }
      itemDelta[id] = (itemDelta[id] || 0) + n;
      hs.tally.loot[id] = (hs.tally.loot[id] || 0) + n;
      /* Loot the session may sell to cover a store charge joins the pool as it drops. */
      if (hs.cover[id]) hs.cover[id].avail += n;
      collection.record(id, n);
      return true;
    },
    /* The coins a kill drops are in the purse at once: a store use later in the
       same window may spend them (the database credits them in the same settle,
       before the buys are debited). */
    onLoot(gp) {
      const g = Math.max(0, Math.floor(Number(gp) || 0));
      hs.tally.coins += g;
      hs.purse = Math.max(0, Math.floor(Number(hs.purse) || 0)) + g;
    },
    onDrop(ev) { if (ev && ev.rare) events.push({ type: 'rare_drop', item: ev.id }); },
    /* THE HEARTHFIND: a CLAIM; hr_apply re-derives everything about it. */
    onHearthfind(f) { if (f && f.item) finds.push({ item: f.item, source_kind: f.kind, source_id: f.id }); },
    /* THE GOAL / BESTIARY COUNTERS, fed from the kill seams (kept separate:
       one aggregate, one per-monster count, never double-counted). */
    updateQuest(type, amt, meta) {
      goals.quest(type, amt == null ? 1 : amt);
      bestiary.record(type, amt == null ? 1 : amt, meta);
      bossWins.record(type, amt == null ? 1 : amt, meta);
    },
  };
  const h = mi.hero || {};
  const snapCtx = { eq, equipment, items, bonus, setBonus, profile,
    /* TEMPER ON STEPS (src/core/temper-steps.js): the server's seated ranks by slot (hr_perks_of temperSteps; empty while its switch is off) */
    temperSteps: mi.perks && mi.perks.temperSteps ? mi.perks.temperSteps : null,
    /* THE RARITY EACH SLOT WEARS (src/core/gear-level.js), from the same read; none: every slot's is its item row's own */
    wornRarity: mi.perks && mi.perks.wornRarity ? mi.perks.wornRarity : null };
  /* THE HONE (src/core/ammo.js honeOf, lane c-work-fixes 2026-10-22): a whetstone is worn by this
     hero's swing clock (honeWornAt over the persisted swing index) from the hunt's own stock, and it
     pays its bonus only while the hunt still carries one: a spent or unpacked stone is the bare
     loadout from that swing on. Both paths build the member here, so the server's settle and the
     browser's live view wear the same stone on the same swing. */
  const hone = honeOf(equipment, items);
  const honePer = hone ? ammoPerShot(items[hone]) : 0;
  const honeLeft = () => (hone && hs.bag[hone] ? Math.max(0, Math.floor(Number(hs.bag[hone].left) || 0)) : 0);
  const unhone = () => {
    equipment = Object.assign({}, equipment);
    delete equipment.ammo;
    ({ eq, setBonus, profile } = loadoutOf(equipment, items));
    Object.assign(snapCtx, { eq, equipment, setBonus, profile });
  };
  if (hone && honeLeft() <= 0) unhone();
  const wear = (atMs) => {
    if (!hone || equipment.ammo !== hone) return;
    const n = Math.min(honeLeft(), honeWornAt(hs.swingIndex, honePer));
    for (let i = 0; i < n; i++) takeLine(hs, { id: hone, source: 'own' }, atMs);
    if (honeLeft() <= 0) unhone();
  };
  /* THE ENGINE SEAM a blow is priced through (tests/trophy-call-sites.mjs lifts
     and executes these two lines): the hero's rolls AGAINST the monster it
     swings at — accuracy over the monster's defence and the weapon weakness —
     and the weakness the drops and damage read. */
  const rollsVs = (m) => playerCombatRolls(m, { eq, equipment, items, skills: state.skills, bonus, setBonus, profile });
  const weakness = (m) => weaknessInfo(m, eq);
  /* ⟦end engine seam⟧ */
  /* THE ITEM A SHOT SPENT PRICES ITS BLOW (src/core/hunt/damage.js blow): the same rolls with `ammo` in
     the ammo slot instead of the loaded one (null = none: a caster's bare swing once its runes are
     spent). `m` null = the neutral foe, the snapshot's max hit. One loadout per ammo id, rebuilt when the
     worn set changes (a spent whetstone, unhone above); skills and buffs are read live, as rollsVs reads them. */
  /* `sharePm` (permille, default 1000): the share of the ammo's bonus the shot gets — a STORE shot is its
     crafted partner's basic version (supply-basics.js BASIC_EFFECT_SHARE; combat.js ammoShare). */
  let shotSet = null; let shotLoadouts = null;
  const shotRolls = (m, ammo, sharePm) => {
    if (shotSet !== equipment) { shotSet = equipment; shotLoadouts = new Map(); }
    const k = typeof ammo === 'string' ? ammo : '';
    let l = shotLoadouts.get(k);
    if (!l) {
      const e = Object.assign({}, equipment);
      if (k) e.ammo = k; else delete e.ammo;
      l = Object.assign({ equipment: e }, loadoutOf(e, items));
      shotLoadouts.set(k, l);
    }
    const share = Number.isInteger(sharePm) && sharePm >= 0 && sharePm < 1000 ? { ammoShare: sharePm / 1000 } : {};
    return playerCombatRolls(m || NEUTRAL_FOE, Object.assign({ eq: l.eq, equipment: l.equipment, items, skills: state.skills, bonus, setBonus: l.setBonus, profile: l.profile }, share));
  };
  return {
    mi, hs, state, fx, eq, skills0, levelXp0, levelGained: () => levelGained, xpFrac0, catalogue: items, goals, bestiary, bossWins, collection, itemDelta, events, xpGained, finds,
    member: {
      key: mi.key, seat: mi.seat, unitId: Number.isInteger(mi.unitId) ? mi.unitId : null, hs, state, fx,
      /* WHAT IT WEARS (the server's equipment): the Trait roller draws a found piece's base of the kind worn in its slot (trait-roll.js) */
      worn: mi.equipment || null,
      /* Wears the whetstone at this member's boundary (combat-sim, before the unit re-reads its snapshot). */
      wear,
      /* THE XP ROUTE INPUTS (hunt-rewards.js): the weapon family, whether any armour
         is worn (Defense trains only then; a shield counts) and whether the hero holds a
         shield in its off-hand (its blocks train extra), whatever its role: a Mage
         behind a shield blocks too (Tyler 2026-10-23). */
      family: equipment && items && equipment.weapon && items[equipment.weapon] && items[equipment.weapon].discipline === SPIRIT_BLADES.key ? SPIRIT_BLADES.key : eq.weaponType,
      armoured: wearsArmour(equipment, items),
      shield: holdsShield(equipment, items),
      buffsAt: (atMs) => { state.buffs = buffQueueFromServer(buffRows, atMs); },
      bonus, weakness, rollsVs, shotRolls,
      /* THE WORN +SKILL ({ skill: n } or null, combat.js SKILL_PLUS_FIELDS), live like rollsVs (the loadout can change mid-hunt: unhone).
         The engine reads it through the blow (rollsVs and the snapshot's maxHit: a spell is a share of it, the spell rule); this copy is
         what the tools show reached the hero (tools/balance-sim/gear.mjs engineView, uniques-proof.mjs U4). */
      get skillPlus() { return /** @type {any} */ (eq).skillPlus || null; },
      /* THE RELIC MULTIPLIER (lane c-bestiary): the member's OWN account_bestiary.relic_mult
         { monster kind: mult } (mi.relicMults, server-side only: drops are never rolled for the
         browser), read by hunt-rewards.js as lead.relicMult(kind); 1 when absent, clamped to
         [1, RELIC_MULT_MAX]. */
      relicMult: (kind) => {
        const r = mi.relicMults && typeof mi.relicMults === 'object' ? mi.relicMults : null;
        const v = r && Object.prototype.hasOwnProperty.call(r, kind) ? Number(r[kind]) : NaN;
        return Number.isFinite(v) ? Math.min(RELIC_MULT_MAX, Math.max(1, v)) : 1;
      },
      /* A KEYED HALL'S DAILY PRIZE (src/data/boss-halls.js): the server's own read says this hero has today's still to take
         (hr_hunt_instance_read `prize_left`: no hr_boss_loot_day row for today). Anything but an explicit true rolls nothing: the
         browser's prediction, an older server, any other ground. hunt-rewards.js payPrize reads it and clears it once rolled. */
      prizeLeft: mi.prizeLeft === true,
      /* ...and that roll is this hero's FIRST on the boss, ever (hr_hunt_instance_read `prize_first`): the sure roll. Only an explicit true. */
      prizeFirst: mi.prizeFirst === true,
      snapshot: (st) => heroSnapshot(st, snapCtx),
      hero: { role: h.role, element: h.element || '', settings: h.settings || null,
        slots: h.slots || [], stopRules: h.stopRules || [], density: h.density || 0, lead: h.lead === true,
        /* the Danger scale's plan (src/core/hunt/danger.js riskOf), only on a hero whose plan names one: a hunt off the scale reads none */
        ...(typeof h.risk === 'string' && h.risk ? { risk: h.risk, danger: Number.isInteger(h.danger) ? h.danger : 0, ...(Number.isInteger(h.depthLimit) ? { depthLimit: h.depthLimit } : {}) } : {}),
        hold: Number.isInteger(h.hold) ? h.hold : null,
        leaveTogether: h.leaveTogether === true,
        fallTogether: h.fallTogether === true,
        /* THE TALENTS (src/core/roads.js; hunt-spawn.js heroSetup): only on a hero handed them */
        ...(h.roads && typeof h.roads === 'object' ? { roads: h.roads } : {}),
        /* THE LEVEL ITS BAR WAS PLACED AT and its source (hunt-spawn.js heroAtLevel), only on a hero a Level decides */
        ...(Number.isInteger(h.barLevel) && h.barSource && typeof h.barSource === 'object' ? { barLevel: h.barLevel, barSource: h.barSource } : {}),
        /* THE TRAITS IT WEARS (src/core/hunt/trait-rules.js; hunt-spawn.js heroSetup): DARK, only on a hero handed them */
        ...(Array.isArray(h.wornTraits) && h.wornTraits.length ? { wornTraits: h.wornTraits } : {}),
        /* THE IMBUEMENTS IT WEARS (src/core/imbue.js wornImbuesOf; hunt-spawn.js heroSetup): DARK, only on a hero handed them */
        ...(Array.isArray(h.wornImbues) && h.wornImbues.length ? { wornImbues: h.wornImbues } : {}),
        /* THE SIGNATURE IT PLAYS (src/core/hunt/signature-rules.js; hunt-spawn.js heroSetup): DARK, only on a hero handed one */
        ...(typeof h.wornSignature === 'string' && h.wornSignature ? { wornSignature: h.wornSignature } : {}),
        actionSet: h.actionSet || 'hunt', range: h.range || 1, ammo: equipment.ammo || null,
        /* THE WEAPON THAT SHOOTS (hunt-roles.js shotArmOf): a crossbow fires bolts alone, a bow arrows alone; null shoots nothing */
        arm: shotArmOf(items && equipment.weapon ? items[equipment.weapon] : null) },
    },
  };
}


/* ── ONE PURSE PER ACCOUNT (Tyler 2026-10-23; 2026-12-15-account-gold.sql) ──────
   Gold is the ACCOUNT's, so the heroes of one account in one instance spend ONE purse,
   in time order: the coins any of them loots, a sale any of them makes and a store use
   any of them buys move the same gold, and each use keeps the purse at its OWN hero's
   floor (action-rules.js floorOf). The settle reads every member's state in one
   statement, so their start purses agree; the first side's is kept. The database pays
   the window's store bills after every member's credits (hr_hunt_apply_instance), which
   this time order keeps payable. Links each grouped side's session purse to one box. */
export function sharePurses(sides) {
  const byUser = new Map();
  for (const s of sides || []) {
    const u = s && s.mi && s.mi.user != null ? String(s.mi.user) : null;
    if (u === null || !s.hs) continue;
    if (!byUser.has(u)) byUser.set(u, []);
    byUser.get(u).push(s);
  }
  for (const group of byUser.values()) {
    if (group.length < 2) continue;
    const box = { gold: Math.max(0, Math.floor(Number(group[0].hs.purse) || 0)) };
    for (const s of group) {
      Object.defineProperty(s.hs, 'purse', { get: () => box.gold, set: (v) => { box.gold = v; }, enumerable: true, configurable: true });
    }
  }
  return sides;
}

/* ── A PARTY MEMBER AS THE VIEWER'S BROWSER SEES IT (Tyler 2026-10-20) ──────────
   hunt_live gives the viewer its OWN member's full setup, but every OTHER member only
   the numbers the engine needs to simulate and draw it, frozen at the block's boundary:
   its vitals, its blow and defence (the snapshot), its rolls against each monster
   kind the ground fields (snap: acc, maxHit, def and its armour's mitigation, mitigation.js),
   its weapon family / armour / shield, its hunt setup (role,
   settings, bar, range) and its supply session (bag counts, the store catalogue, its
   pending ends). Never its skills, gear, perks, buffs, premium, purse, cover list,
   stamina or bestiary. FROZEN_KEYS / FROZEN_SESSION_KEYS are the allowlist
   (tests/hunt-live.mjs LV-P).
   EVERY INPUT THE ENGINE READS OFF A HERO, AS A NUMBER (Andy #64/#65, live v0.2.45: match 0 in a
   4-hero party, every commit re-seeded): `lv` is the LEVEL (never the XP) of each skill its bar's
   abilities are gated by (abilitySkill: a spell's unlock and rune version, Tyler 10-23; what a cast lands is
   a share of the unit's own maxHit, THE SPELL RULE), so a peer's Fireball lands as hard in the browser as on the server; `shots` is its
   blow priced by every item its attack lane can spend other than the worn ammo as worn (a bar's
   other arrows, and any store shot at the store's share: member shotRolls), so a peer shooting
   store arrows hits as it does on the server. Without them a peer cast at Magic 1 and shot at its
   worn arrows' strength, and the prediction left the server's world at nearly every commit. */
export const FROZEN_KEYS = Object.freeze(['hp', 'maxHp', 'maxMana', 'regenPm', 'snap', 'vs', 'family', 'armoured', 'shield', 'hero', 'session', 'lv', 'shots']);
export const FROZEN_SESSION_KEYS = Object.freeze(['huntFromMs', 'nextSwingAtMs', 'swingIndex', 'bag', 'basics', 'shop',
  'supplySource', 'onEmpty', 'goldFloor', 'leaveAtMs', 'changeAtMs', 'stopAtMs', 'kicked']);
/* A frozen row's state AT its boundary (its HP, its bag and clocks): the engine carries these on by itself from there. */
const FROZEN_STATE_KEYS = Object.freeze(['hp', 'session']);

/** THE KEY OF A FROZEN ROW: FNV-1a 32 over every FROZEN_KEYS field but the boundary's state, in FROZEN_KEYS order. Two rows
    with one key fight the same. A peer's key moves when the server's hero fights otherwise from then on (a skill or Level
    gained, a buff run out, a setup changed), which the browser cannot foresee: it never holds a peer's XP (Tyler 2026-10-20).
    Each commit names every member's key at its window's start (hunt-settle.js huntPeerKeys, hunt_check.peers) and a
    prediction running another restarts from a start point (live-engine.js peersStale, live-link.js). Null for no row. */
export function frozenKey(f) {
  if (!f || typeof f !== 'object') return null;
  const text = JSON.stringify(FROZEN_KEYS.filter((k) => !FROZEN_STATE_KEYS.includes(k)).map((k) => f[k] ?? null));
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
}
const finiteOr = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
/* The store's share of a shot's bonus, permille (damage.js BASIC_SHOT_PM: a store shot is its partner's basic version). */
const STORE_SHOT_PM = Math.round(BASIC_EFFECT_SHARE * 1000);
/* A shot's key in the frozen `shots` table: the item it spent and its share (1000 = carried, whole). */
const shotKey = (ammo, sharePm) => String(ammo) + '|' + (Number.isInteger(sharePm) && sharePm >= 0 && sharePm < 1000 ? sharePm : 1000);
/* One roll against a monster, as the frozen row keeps it (frozenSide gives it back in playerCombatRolls' shape). */
const vsRow = (r) => ({ accuracy: finiteOr(r.accuracy, 0), critChance: finiteOr(r.critChance, 0), damageMult: finiteOr(r.weak && r.weak.damageMult, 1), itemMult: finiteOr(r.weak && r.weak.itemMult, 1),
  ...(r.weak && r.weak.baneMult > 1 ? { baneMult: r.weak.baneMult } : {}) });

/** The skills whose LEVEL the engine reads for a hero running `slots` (heroSlots rows): each ability's own skill (its unlock and rune version;
    a status's tick is a share of the caster's blow, statuses.js blowPm, and reads no skill). */
export function engineSkillsOf(slots) {
  const out = new Set();
  for (const r of Array.isArray(slots) ? slots : []) {
    const a = r && r.slot && r.slot.action;
    const row = a && a.type === 'ability' ? ABILITIES[a.id] : null;
    if (!row) continue;
    out.add(abilitySkill(row));
  }
  return Array.from(out).sort();
}

/** The items a hero's attack lane can price a blow by (every attack slot's item and the worn ammo), sorted. */
function shotItemsOf(hero) {
  const out = new Set();
  for (const r of Array.isArray(hero.slots) ? hero.slots : []) {
    const a = r && r.slot && r.slot.action;
    if (a && LANE_OF[a.type] === 'attack' && typeof a.id === 'string') out.add(a.id === 'loaded' ? hero.ammo : a.id);
  }
  if (hero.ammo) out.add(hero.ammo);
  out.delete(null); out.delete(undefined);
  return Array.from(out).sort();
}

/* A peer's jewelry perks, as numbers like its rungs (combat-sim.js syncUnit), so the browser lands its blows and casts as the server does;
   its own heal (selfHealPm), so its HP climbs in the browser as on the server, and what its gear adds to every blow and heal (mightPm). */
const jewelSnap = (snap) => ({ ...(snap.bane ? { bane: snap.bane } : {}), ...(snap.selfHealPm ? { selfHealPm: snap.selfHealPm } : {}), ...(snap.blades ? { blades: snap.blades } : {}), ...(snap.mightPm ? { mightPm: snap.mightPm } : {}), ...(snap.emptyBp ? { emptyBp: snap.emptyBp } : {}), ...(snap.realArm ? { realArm: 1 } : {}),
  ...(snap.followPm ? { followPm: snap.followPm } : {}), ...(snap.surgePm ? { surgePm: snap.surgePm } : {}), ...(snap.focusPm ? { focusPm: snap.focusPm } : {}),
  ...(snap.resistPm ? { resistPm: snap.resistPm } : {}), ...(snap.skillPlus ? { skillPlus: snap.skillPlus } : {}) });

/** The frozen numbers of an assembled member side at server instant `atMs`, against the monster `kinds` as the instance plays them
    (`monsters`: the instance's table, combat-sim.js huntPlayOf; the catalogue when absent). */
export function frozenOf(side, kinds, atMs, monsters) {
  const rows = monsters || MONSTERS;
  const m = side.member;
  if (typeof m.buffsAt === 'function') m.buffsAt(atMs);
  const snap = m.snapshot(m.state);
  const vs = {};
  for (const k of kinds) {
    const row = rows[k];
    const r = row ? m.rollsVs(row) : null;
    if (r) vs[k] = vsRow(r);
  }
  const lv = {};
  for (const k of engineSkillsOf(m.hero.slots)) lv[k] = levelOf(m.state.skills, k);
  /* damage.js blow: a shot spending the worn ammo whole is the worn rolls (snap / vs); every other is shotRolls'. */
  const shots = {};
  if (typeof m.shotRolls === 'function') {
    for (const id of shotItemsOf(m.hero)) {
      for (const pm of [1000, STORE_SHOT_PM]) {
        if (pm === 1000 && id === m.hero.ammo) continue;
        const share = pm < 1000 ? pm : undefined;
        const base = m.shotRolls(null, id, share);
        const per = {};
        for (const k of kinds) if (rows[k]) per[k] = vsRow(m.shotRolls(rows[k], id, share));
        shots[shotKey(id, share)] = { maxHit: finiteOr(base && base.maxHit, 1), vs: per };
      }
    }
  }
  const hs = side.mi.huntSession || {};
  const session = {};
  for (const k of FROZEN_SESSION_KEYS) if (hs[k] !== undefined) session[k] = hs[k];
  return { hp: m.state.playerHp, maxHp: m.state.playerMaxHp, maxMana: m.state.playerMaxMana, regenPm: m.state.regenPm,
    snap: { ...(snap.ammoSt ? { ammoSt: snap.ammoSt } : {}), ...(snap.temperPm ? { temperPm: snap.temperPm } : {}), ...(snap.armorPm ? { armorPm: snap.armorPm } : {}), ...(snap.wornCutPm ? { wornCutPm: snap.wornCutPm } : {}), ...jewelSnap(snap), gearPm: snap.gearPm || 0,
      skillGapPm: snap.skillGapPm || 0, skillOffPm: snap.skillOffPm || 0, skillDefPm: snap.skillDefPm || 0,
      armorGearPm: snap.armorGearPm || 0, wardPm: snap.wardPm || 0, blowBp: snap.blowBp || 0, weaponType: snap.weaponType || 'neutral', critPm: snap.critPm || 0,
      buffDmgPm: snap.buffDmgPm || 0,
      acc: snap.acc, maxHit: snap.maxHit, def: snap.def, armour: snap.armour || null, level: snap.level }, vs, family: m.family, armoured: m.armoured === true,
    shield: m.shield === true, hero: m.hero, session, lv, shots };
}

/* A monster ROW back to its kind, for a caller that hands only the row (damage.js hands its kind too: an instance's row need not be the catalogue's). */
const KIND_OF = new Map(Object.entries(MONSTERS).map(([k, row]) => [row, k]));

/** The engine member of a frozen row (the browser's peer): its numbers, an inert fx, an unbounded purse. */
export function frozenSide(row) {
  const f = row.frozen || {};
  /* Each frozen LEVEL back as the XP that reaches it (levelOf gives the level back exactly): the engine reads levels only. */
  const skills = {};
  for (const [k, lv] of Object.entries(f.lv && typeof f.lv === 'object' ? f.lv : {})) if (Number.isInteger(lv) && lv >= 1) skills[k] = skillXpForLevel(k, lv);
  const state = { playerHp: f.hp, playerMaxHp: f.maxHp, playerMaxMana: f.maxMana, regenPm: f.regenPm,
    levelXp: 0, gold: 0, skills, stats: {}, buffs: [] };
  const hs = newHuntSession(Object.assign({}, f.session, { purse: Number.MAX_SAFE_INTEGER, cover: {}, staminaMs: null,
    tally: null, endedReason: null, endedAtMs: null }));
  const snap = f.snap || { acc: 0, maxHit: 1, def: 0, armour: null };
  const vs = f.vs || {};
  const shots = f.shots && typeof f.shots === 'object' ? f.shots : {};
  const rolled = (v) => ({ accuracy: v.accuracy, critChance: v.critChance, weak: { damageMult: v.damageMult, itemMult: v.itemMult || 1, baneMult: v.baneMult || 1 } });
  const member = {
    key: row.key, seat: row.seat, unitId: Number.isInteger(row.unitId) ? row.unitId : null, hs, state, fx: {},
    family: f.family, armoured: f.armoured === true, shield: f.shield === true,
    bonus: () => 0, weakness: () => ({ dropMult: 1, damageMult: 1 }), relicMult: () => 1,
    rollsVs: (r, kind) => {
      const v = vs[kind || KIND_OF.get(r)];
      return v ? rolled(v) : null;
    },
    /* A blow priced by a shot the frozen row holds (frozenOf `shots`); one it does not hold is the worn
       rolls, as before (the server's commit then reconciles it). `m` null = the neutral foe: the max hit. */
    shotRolls: (m, ammo, sharePm, kind) => {
      const s = shots[shotKey(ammo, sharePm)];
      if (m === null || m === undefined) return { maxHit: s ? s.maxHit : snap.maxHit };
      const k = kind || KIND_OF.get(m);
      const v = s ? s.vs[k] : vs[k];
      return v ? rolled(v) : { accuracy: snap.acc / 1000, critChance: 0, weak: { damageMult: 1, itemMult: 1 } };
    },
    snapshot: () => snap,
    /* its worn +skill, from the frozen snapshot (heroSnapshot): its blow (snap.maxHit) already carries it, so its spells grow with it as on the server */
    skillPlus: snap.skillPlus || null,
    hero: f.hero || {},
  };
  return { mi: row, hs, state, member };
}
