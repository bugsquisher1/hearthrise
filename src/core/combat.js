// ============================================================
// src/core/combat.js — combat balance constants and every roll derived
// from them. AUTHORITATIVE; legacy.js delegates here.
//
// SIGNATURE DISCIPLINE (server-authority design §4.3): nothing in this
// file reads a free variable. State arrives as arguments:
//
//   equipment  — { slot: itemId | null }        (client: G.equipment)
//   items      — the ITEMS catalogue            (src/data/items.js)
//   skills     — { skillId: xp }                (client: G.skills)
//   bonus(key) — the perk-stack reader. On the client this is the
//                wrapped getBonus chain; on the server it is the
//                server-side perk sum. Either way it is INJECTED, so
//                core never has an opinion about where perks come from.
//   rng        — src/core/rng.js contract (only for the roll* helpers)
//
// PURE ESM. No DOM, no window, no timers, no Math.random.
// ============================================================

import { levelOf } from './xp.js';
import {
  baneIndex, baneMultFor, classOfMonster, MAX_COMBINED_DAMAGE_MULT,
} from './bane.js';
import { elementMultFor, MAX_TOTAL_DAMAGE_MULT, resistProfile } from './elements.js';
import { ARMOUR_WEIGHT, SKILL_PLUS_FIELDS } from '../data/core-model.js';
import { TO_HIT, toHitRatio, heldToHit } from '../data/to-hit.js';
import { ammoStrength } from './ammo.js';
/* The bestiary CHARM and TROPHY combat multipliers are gone (closed rebuild,
   demolition safety review item 9: trophies stay as claims and display; the
   ladders no longer price a fight). A monster's drops are its own row's. */

export const WEAKNESS_BONUS = { damage: 1.25, accuracy: 1.15, resist: 0.80 };

/* TO-HIT IS A RATIO OF TWO RATINGS (src/data/to-hit.js, the one source of its rule and constants; balance program 21-combat.md B2,
   Tyler 2026-11-20): a hero's blow is TO_HIT.base + its weapon skill + worn accuracy against the monster's `evasion`; a monster's is its
   `aim` against TO_HIT.base + Defense + guard. Both are held to TO_HIT.min..max. The straight lines it replaced (0.55 + 1% a point,
   0.50 + 2% a point, each with its own clamp) went with ACC_DEF_MUL. */
export const COMBAT_BALANCE = {
  strengthLevelScale: 0.35,
  strengthBonusScale: 0.60,
  playerBaseMaxHit: 2,
  monsterDefenseDamageReduction: 0.03,
  /* x12 with every food heal (CORE_NUMBERS_2026-10-19 Q3): HP is on the
     150 + 10 per Level scale, so a blow and a meal move together and uses per
     hour, and so the economy, stay where they were. */
  monsterAttackDamageScale: 5.4,
  /* PER-TIER DAMAGE SCALE (Game Designer, CORE_NUMBERS 2026-10-19 addendum). HP grows 10 a Level
     while monster atk grows about one a Level, so one flat 5.4 put a tier-6 blow at ~50% of an
     in-band hero's HP (a boss two-shot the Level-90 hearthfind hero). Tiers 1-3 (the EA grounds)
     keep 5.4; tiers 4-6 flatten so an in-band blow stays ~20-30% of max HP (bosses <= ~35%).
     Damage only: a monster's to-hit is its `aim` (src/data/to-hit.js), never its `atk`. A tier missing here uses monsterAttackDamageScale.
     TIER 3 at 4.0 (designer 2026-10-21/22, armour weights K7 + CONFLICTS item 2): the same rule at the
     Warrens' floor. At 5.4 a Hobgoblin's 162 was 35% of a Level-32 hero's 460 HP, past the 30% the
     rule allows a regular; 4.0 makes it 120 (26%), level with tier 4. Measured on six seeds with real
     store-by-slot bills (the tank eats Salted Lobster under 60% HP): the floor party's ladder kit is
     +77% at its worst seed (4.4 left it at -10%; 5.4 at -61%). */
  monsterDamageScaleByTier: Object.freeze({ 3: 4.0, 4: 4.0, 5: 3.0, 6: 2.2 }),
  /* THE UNIVERSAL BASIC-ATTACK INTERVAL (Tyler, 2026-10-15: "2.0 s for every
     player and monster basic attack"). The ONE source, with no speed modifier
     of any kind (no gear speed, no weapon-family speed, no style speed): the
     hunt engine (src/core/hunt/damage.js), the edge settle and the generated
     `swing_interval_ms` limits row all read this number;
     tests/basic-attack-interval.mjs proves no second copy. */
  tickMs: 2000,
  critMult: 1.5,
  critCap: 0.60,
};

export function clamp(n, min, max) { return Math.max(min, Math.min(max, n)); }

/* The melee stat profile (a sword, a hammer, an axe or bare hands): Melee is the
   skill both its accuracy and its max hit read (CORE_MODEL.md §4; there is no
   Attack or Strength skill). */
export const DEFAULT_PROFILE = {
  type: 'sword', accuracySkill: 'melee', damageSkill: 'melee',
  accuracyBonusField: 'atkB', strengthBonusField: 'strB',
};


/* ── +SKILL ON WORN GEAR (Tyler 2026-11-14, the Burning Tower's weapons: "+ respective combat skill. bronze +1, silver +2, gold +3,
   plat +4", and "correct, it functions like it does in tibia": the mechanic only). An item's `<skill>Plus` field (a whole number above 0)
   raises the hero's level in that combat skill WHILE IT IS WORN, wherever a fight reads that skill: a blow's accuracy and max hit
   (playerCombatRolls), a monster's chance to land (the snapshot's `def`, member.js heroSnapshot), a spell's or heal's output and a bleed's
   strength (hunt/abilities.js powerLevel). It is never skill XP or a skill level: a rune's version, an ability's unlock, an item's
   requirement, a task, a title and the boards read the BASE level (levelOf), so they never see it. Summed over every worn piece.
   The field names are an item row's vocabulary, so they live in src/data/core-model.js (src/data/chests.js writes them). */
export { SKILL_PLUS_FIELDS };

/** The worn +skill to `skill` in an equipmentStats result (0 with none). Pure. */
export function skillPlusOf(eq, skill) {
  const p = eq && eq.skillPlus;
  const n = p && Object.prototype.hasOwnProperty.call(p, skill) ? p[skill] : 0;
  return Number.isInteger(n) && n > 0 ? n : 0;
}

/* The summed +skill of a worn set, { skill: n }, or null when no piece carries one (so every other hero's stats are what they were). */
function skillPlusWorn(equipment, items) {
  /** @type {Record<string, number>} */
  const out = {};
  let any = false;
  for (const id of Object.values(equipment || {})) {
    const it = id && items && Object.prototype.hasOwnProperty.call(items, id) ? items[id] : null;
    if (!it) continue;
    for (const [skill, field] of Object.entries(SKILL_PLUS_FIELDS)) {
      const n = it[field];
      if (Number.isInteger(n) && n > 0) { out[skill] = (out[skill] || 0) + n; any = true; }
    }
  }
  return any ? out : null;
}

// ── Derived equipment state ──────────────────────────────────────────────

/* ══════════════════════════════════════════════════════════════════════════
   ⚠ EQUIPPED DOES NOT IMPLY HELD. `equipment[slot]` NAMES AN ITEM; IT IS NOT
     A CLAIM THAT THE CHARACTER STILL OWNS ONE.

   This function reads the equipment MAP and nothing else — it never consults
   an inventory, and it must not start to without a ruling (see below). So a
   slot can name an item the bag no longer contains, and every stat on that
   item still counts.

   THAT STATE USED TO BE UNREACHABLE THROUGH PLAY and became ordinary on
   2026-08-31 (design item E1, src/core/ammo.js). The `ammo` slot is a POINTER
   by ruling — consumable-economy.md §2.2: the slot names WHICH stack is in use
   and the quiver stays in `inventory` — and the fight now SPENDS that stack. An
   archer who looses their last arrow, or a swordsman whose whetstone wears
   through, ends the swing with a populated slot and an empty bag. Nothing
   unequips them: neither the engine nor `hr_apply` writes an equipment key on a
   consumption, deliberately, because an engine that silently rearranged a
   player's loadout overnight would be a worse surprise than the one it fixed.

   WHAT THIS MEANS FOR ANYONE WRITING CODE AGAINST THIS FUNCTION:
     · `equipment.ammo === 'steel_arrows'` does NOT license
       `inventory.steel_arrows > 0`. Ask the inventory.
     · `src/core/ammo.js readAmmo` is the ONE reader that answers both at once —
       `{ id, stock, dry }` — and every consumer should go through it rather
       than re-deriving "am I supplied?" from the equipment map.
     · The stat consequence is DOCUMENTED, not accidental: a burnt-out whetstone
       still pays its `strB`. For ranged/magic the x0.25 dry penalty dwarfs it;
       for melee, which by R5 takes no penalty, it means one stone buys a
       lasting bonus. That is an open DESIGN question (CONFLICTS.md 2026-08-31
       item 3), and closing it is precisely "teach this function about stock" —
       a change to the one function both engines share, every loadout's numbers
       run through, and both AWAY-1 columns read. It wants its own commit and a
       Designer ruling, not a quiet parameter.

   Pinned by tests/accrual-engine.mjs AMMO-E5, which asserts this state ARISES
   from an ordinary span and is stable — so code that assumes equipped ⇒ held
   goes red with this note attached instead of being quietly wrong.
   ══════════════════════════════════════════════════════════════════════════ */

/**
 * @param equipment { slot: itemId | null }
 * @param items     the ITEMS catalogue
 *
 * Enchant v1 is gone (closed rebuild): no third argument stamps an element,
 * so `eq.element` stays null until the imbue design binds one.
 */
export function equipmentStats(equipment, items) {
  const s = {
    atkB: 0, strB: 0, defB: 0, critB: 0, weaponType: 'neutral',
    /* THE TO-HIT DEFENCE OF WORN GEAR (ruling K7): the defB of every piece OUTSIDE the armour
       weights (a shield, a cape, an offhand). Weighted armour's defB feeds its weight's line of
       the chain instead (src/core/mitigation.js), never the monster's to-hit roll. */
    guardB: 0,
    steadyPm: 0,
    /* class → best bane multiplier, or null when no bane gear is worn. Derived
       here (rather than in weaknessInfo) because this is the ONE function that
       already walks the equipped set, and because both engines — the live tick
       and the Edge accrual — take this object as their equipment input. See
       src/core/bane.js for why a `getBonus` key would have read as zero away. */
    bane: null,
    /* the element bound to the weapon, or null. Its twin `bane` above. */
    element: null,
  };
  if (!equipment) return s;
  Object.entries(equipment).forEach(([slot, id]) => {
    const it = items && items[id];
    if (!it) return;
    s.atkB += it.atkB || 0; s.strB += it.strB || 0; s.defB += it.defB || 0;
    if (!ARMOUR_WEIGHT[it.armourClass]) s.guardB += it.defB || 0;
    s.steadyPm += it.steadyPm || 0;
    s.critB += it.critB || 0;
    if (slot === 'weapon' && it.weaponType) s.weaponType = it.weaponType;
  });
  s.bane = baneIndex(equipment, items);
  /* CRAFTED JEWELRY'S PERKS (src/data/jewelry.js): present only on a hero that wears one, so every other hero's stats are what they were. */
  const jewel = jewelPerksOf(equipment, items);
  if (jewel) Object.assign(s, { jewel });
  /* RESISTANCE (Tyler 2026-11-08: gear and imbuements answer a monster's group spell; 2026-11-14: "maybe the legs have a %
     physical resistance"): the worn pieces' `resistPm` { element | physical: permille less taken }, summed and bounded, each
     key under its own cap (elements.js resistProfile); present only on a hero whose gear carries any (Krell's Tollgate and the
     Banded Legguards are the first), so every other hero's stats are what they were. */
  const resist = resistOf(equipment, items);
  if (resist) Object.assign(s, { resistPm: resist });
  /* +SKILL (SKILL_PLUS_FIELDS above): present only on a hero whose gear carries any, so every other hero's stats are what they were. */
  const plus = skillPlusWorn(equipment, items);
  if (plus) Object.assign(s, { skillPlus: plus });
  /* THE OWN HEAL (itemization plan §7, the fist line's sustain; src/data/fists.js): a worn piece's `selfHealPm`, permille of max HP back
     every second while hurt (src/core/hunt/pull-cycle.js tickHeroes). The largest worn, never a sum, so a second piece carrying one adds
     nothing; present only on a hero that wears one, so every other hero's stats are what they were. */
  const selfHeal = selfHealWorn(equipment, items);
  if (selfHeal) Object.assign(s, { selfHealPm: selfHeal });
  /* DAMAGE AND HEALING ON A WORN PIECE (`mightPm`, the Catacombs' helmets: src/data/catacomb-armor.js), permille, summed as `steadyPm` is; present
     only on a hero that wears one, so every other hero's stats are what they were. */
  const might = mightWorn(equipment, items);
  if (might) Object.assign(s, { mightPm: might });
  return s;
}

/* The summed whole `mightPm` (> 0) of a worn set, or 0. */
function mightWorn(equipment, items) {
  let sum = 0;
  for (const id of Object.values(equipment || {})) {
    const it = id && items && Object.prototype.hasOwnProperty.call(items, id) ? items[id] : null;
    const n = it ? it.mightPm : 0;
    if (Number.isInteger(n) && n > 0) sum += n;
  }
  return sum;
}

/* The largest whole `selfHealPm` (> 0) of a worn set, or 0. */
function selfHealWorn(equipment, items) {
  let best = 0;
  for (const id of Object.values(equipment || {})) {
    const it = id && items && Object.prototype.hasOwnProperty.call(items, id) ? items[id] : null;
    const n = it ? it.selfHealPm : 0;
    if (Number.isInteger(n) && n > best) best = n;
  }
  return best;
}

/* The summed `resistPm` of a worn set, normalised (elements.js resistProfile), or null. */
function resistOf(equipment, items) {
  /** @type {Record<string, number>} */
  const sum = {};
  let any = false;
  for (const id of Object.values(equipment || {})) {
    const p = id && items && Object.prototype.hasOwnProperty.call(items, id) && items[id] ? items[id].resistPm : null;
    if (!p || typeof p !== 'object') continue;
    for (const k of Object.keys(p)) { sum[k] = (sum[k] || 0) + (Math.trunc(Number(p[k])) || 0); any = true; }
  }
  return any ? resistProfile(sum) : null;
}

/**
 * The jewelry perks a worn set plays, { perk: permille }, or null with none. EACH PERK COUNTS ONCE PER HERO (the designer's
 * rule): two rings of Keen play the larger Keen, never the sum, so a perk can't be stacked past its row's number.
 */
export function jewelPerksOf(equipment, items) {
  /** @type {Record<string, number>} */
  const out = {};
  let any = false;
  for (const id of Object.values(equipment || {})) {
    const p = id && items && items[id] ? items[id].jewelPerks : null;
    if (!p) continue;
    for (const k of Object.keys(p)) {
      const pm = Math.floor(Number(p[k]) || 0);
      if (pm > 0 && !(out[k] >= pm)) { out[k] = pm; any = true; }
    }
  }
  return any ? out : null;
}

/* Wave 5c / b283: a SET is 5+ pieces of the same material tier AND the same
   armour archetype. Derived from item.tier — no per-item authoring. */
export function armorSetBonus(equipment, items) {
  if (!equipment) return null;
  const counts = {};
  Object.values(equipment).forEach((id) => {
    const it = items && items[id];
    if (it && it.type === 'armor' && it.tier) {
      const cls = it.armourClass || 'plate';
      const k = it.tier + '|' + cls;
      counts[k] = (counts[k] || 0) + 1;
    }
  });
  let bestKey = null; let bestCount = 0;
  for (const k in counts) { if (counts[k] > bestCount) { bestCount = counts[k]; bestKey = k; } }
  if (bestCount >= 5 && bestKey) {
    const [t, cls] = bestKey.split('|');
    return { tier: +t, armourClass: cls, pieces: bestCount, critB: (+t) * 0.01 };
  }
  return null;
}

/**
 * The one place a monster's defensive profile meets the player's loadout.
 *
 * THREE concerns, merged in b356 from two workstreams that each rewrote this
 * function. Read all three before touching it.
 *
 * 1. THE WEAPON TYPE — +25% damage (and +15% accuracy on a basic) for the type
 *    the monster is weak to, -20% for one it resists, on EVERY hit: a hunt lands
 *    it on abilities and ticks too (src/core/hunt/amount.js weaponSteps).
 * 2. BANE — a class multiplier carried by an ITEM (`item.bane`), clamped by
 *    `MAX_BANE_MULT` inside src/core/bane.js. It lives here rather than in
 *    `getBonus` precisely so that away accrual sees it; read that file's
 *    header before moving it. The product of (1) and (2) is clamped to
 *    `MAX_COMBINED_DAMAGE_MULT`, so the ceiling is a property of THIS
 *    expression and not of the item table.
 * 3. `neutral` IS RETIRED (DEC-NEUT-01). Every monster in the taxonomy now
 *    answers a real weapon, so `weaponWeak === 'neutral'` can no longer be
 *    true. The 7 monsters that used to opt out were paid a x1.15 drop rate
 *    for it; deleting `neutral` would have silently cut their drops 13% —
 *    including the Green Dragon. The bonus is RE-HOMED as an explicit
 *    per-monster `dropBonus` field on exactly those 7 rows, so drop identity
 *    is DATA rather than a side effect of having no weakness (1.15 on each).
 *
 * `weak` may still be falsy if a caller passes a monster from outside the
 * roster — it then never matches, the safe direction (no bonus, not a free one).
 *
 * `baneMult`/`baneClass` are returned so the away card and the monster panel
 * can SAY why a night went the way it did without recomputing anything.
 *
 */
export function weaknessInfo(monster, eq) {
  const weak = (monster && monster.weaponWeak) || null;
  const matched = !!(weak && eq && eq.weaponType === weak);
  const resisted = !matched && !!(eq && eq.weaponType && monster && Array.isArray(monster.weaponResist) && monster.weaponResist.includes(eq.weaponType));
  const weaponMult = matched ? WEAKNESS_BONUS.damage : resisted ? WEAKNESS_BONUS.resist : 1;

  const baneClass = classOfMonster(monster);
  const baneMult = baneMultFor(baneClass, eq && eq.bane);

  /* ELEMENT — the third damage factor, the twin of bane. A weapon-slot enchant
     (`eq.element`, stamped by equipmentStats) pays what the monster's `elements`
     profile says when it takes MORE from that element, and nothing otherwise
     (pure upside: a resisted element reads like a neutral one). Read here, inside the ONE expression
     both the live tick and the Edge accrual call, so an enchanted weapon pays
     away nights identically to awake ones with no second code path. See
     src/core/elements.js. */
  const element = (eq && eq.element) || null;
  const elementMult = elementMultFor(monster, element);
  const elementMatched = elementMult > 1;


  /* THE CEILING IS THE FORMULA'S. weapon × bane × element, clamped to
     MAX_TOTAL_DAMAGE_MULT so a later factor cannot quietly stack past the
     stated ceiling — the same invariant bane.js states for its pair. */
  const damageMult = Math.min(weaponMult * baneMult * elementMult, MAX_TOTAL_DAMAGE_MULT);


  const bonus = Number(monster && monster.dropBonus);
  const monsterDrop = Number.isFinite(bonus) && bonus > 0 ? bonus : 1;
  return {
    weak,
    matched,
    resisted,
    weaponMult,
    damageMult,
    /* what the weapon itself carries (its bane and its enchant), without its type: a hunt lands the type on every hit by itself (typePmOf) */
    itemMult: Math.min(baneMult * elementMult, MAX_TOTAL_DAMAGE_MULT),
    accuracyMult: matched ? WEAKNESS_BONUS.accuracy : 1,
    dropMult: monsterDrop,
    /* Bane readout — 1 and null when no bane gear applies. */
    baneClass: baneMult > 1 ? baneClass : null,
    baneMult,
    /* Element readout — the enchanted element, whether it MATCHED this monster,
       and the factor. null/false/1 when no enchant applies, so the away card
       and the monster panel can SAY why a night went the way it did. */
    element,
    elementMatched,
    elementMult,
  };
}

/** What a hit of weapon type `type` lands on `monster` for its type alone, permille: 1250 weak, 800 resisted, else 1000 (weaknessInfo's rule). */
export const typePmOf = (monster, type) => Math.round(weaknessInfo(monster, { weaponType: type }).weaponMult * 1000);

// ── The rolls ────────────────────────────────────────────────────────────

/**
 * @param monster the MONSTERS row
 * @param ctx { eq, skills, equipment, items, profile, bonus, setBonus, ammoShare }
 *        `setBonus` may be omitted — it is then derived from equipment+items.
 *        `bonus` may be omitted — it then contributes 0 (the inert case).
 *        `ammoShare` (0..1, default 1): the share of the equipped AMMO's typed
 *        bonuses this swing gets — a shop shot fires at supply-basics.js
 *        BASIC_EFFECT_SHARE of its crafted partner.
 */
export function playerCombatRolls(monster, ctx) {
  const c = ctx || {};
  const items = c.items || {};
  const eq = c.eq || equipmentStats(c.equipment, items);
  const skills = c.skills || {};
  const bonus = typeof c.bonus === 'function' ? c.bonus : () => 0;
  const profile = c.profile || DEFAULT_PROFILE;
  const weak = weaknessInfo(monster, eq);

  /* Sum typed bonuses from equipment (the profile decides WHICH fields —
     a staff reads magic bonuses, a bow reads ranged). */
  let accBonus = 0; let strBonus = 0;
  const ammoShare = Number.isFinite(c.ammoShare) ? Math.max(0, Math.min(1, c.ammoShare)) : 1;
  Object.entries(c.equipment || {}).forEach(([slot, id]) => {
    const it = items[id];
    if (!it) return;
    const share = slot === 'ammo' ? ammoShare : 1;
    accBonus += (it[profile.accuracyBonusField] || 0) * share;
    strBonus += (slot === 'ammo' ? ammoStrength(it, c.equipment, items, profile) : it[profile.strengthBonusField] || 0) * share;
  });
  /* the skill a blow reads, with what the worn gear adds to it (+SKILL, above) */
  const accLvl = levelOf(skills, profile.accuracySkill) + skillPlusOf(eq, profile.accuracySkill);
  const dmgLvl = levelOf(skills, profile.damageSkill) + skillPlusOf(eq, profile.damageSkill);

  /* THE RATIO (src/data/to-hit.js): the hero's rating against the monster's evasion, the weapon weakness on top, held to the rails.
     A foe with no evasion (the snapshot's neutral foe) is the easiest there is. */
  let accuracy = heldToHit(toHitRatio(TO_HIT.base + accLvl + accBonus, monsterEvasion(monster)) * weak.accuracyMult);
  /* STEADY (src/data/jewelry.js): that share of the basic blows that would miss land anyway, taken off the miss AFTER the rails, so it
     reads for every way to fight (a bow or a wand at the ceiling still misses) and is worth most where misses are many (a ground
     above the hero's own stats). Only a basic blow reads accuracy (damage.js roll); a spell never misses. No draw: the same one roll. */
  const steady = eq.jewel && eq.jewel.steady > 0 ? Math.min(1000, eq.jewel.steady) / 1000 : 0;
  if (steady) accuracy += (1 - accuracy) * steady;

  let maxHit = Math.floor((dmgLvl * 0.35) + (strBonus * 0.6) + 2);
  /* ⚠ `- Math.floor(defScore * 0.03)`, NOT `Math.floor(maxHit - defScore*0.03)`.
     b495 (balance audit) — THE TRUNCATION TAX. `maxHit` is ALREADY an integer
     on the line above, so `floor(int - 0.03)` is `int - 1`: ANY monster with
     def >= 1 cost a full point of max hit, and armour reduction only reached
     its second point at defScore > 33. The damage was therefore a step
     function of nothing — the intended 3%-per-defence-point curve never ran;
     what ran was a flat -1 across the whole tier-1..tier-3 band.

     It is worst exactly where it hurts most. Measured against the shipped
     formula (full tier-matched plate + that tier's sword, combat levels at the
     gear gate):

       fresh char vs Goblin (def 1)     3 -> 4   +33%
       Iron   vs Wolf       (def 3)     9 -> 10  +11%
       Steel  vs Dire Wolf  (def 7)    17 -> 18   +6%
       Mithril vs Bear      (def 16)   25 -> 26   +4%
       Rune   vs Giant Boar (def 33)   33 -> 34   +3%
       Ember  vs Revenant   (def 50)   41 -> 42   +2%
       Dawn   vs Revenant   (def 50)   50 -> 51   +2%

     Self-scaling by construction: the correction is one point everywhere, so
     it is a 33% buff to the character who has 3 max hit and a 2% buff to the
     one who has 50. That is precisely the shape the first hour needed and the
     endgame did not, which is why the fix is this expression rather than a
     tuned constant. A def-0 monster (Slime, Giant Rat, Imp…) is UNCHANGED —
     floor(0 * 0.03) is 0 either way — so AWAY-HONEST-3's Slime acceptance
     window does not move.

     One expression, both engines: supabase/functions/hr-accrue/accrual.js
     imports THIS file, so the away replay follows with no second edit. */
  maxHit = Math.max(1, maxHit - defenceReduction(monster));
  maxHit = Math.max(1, Math.floor(maxHit * (weak.damageMult || 1)));

  const dmgBuff = bonus('damage') || 0;
  if (dmgBuff) maxHit = Math.max(1, Math.floor(maxHit * (1 + dmgBuff)));

  const critBuff = bonus('crit') || 0;
  const set = (c.setBonus !== undefined) ? c.setBonus : armorSetBonus(c.equipment, items);
  /* KEEN (src/data/jewelry.js): more critical basic blows. Only a basic blow reads critChance (damage.js roll); a spell never crits. */
  const keen = eq.jewel && eq.jewel.keen ? eq.jewel.keen / 1000 : 0;
  const critChance = clamp((eq.critB || 0) + critBuff + (set ? set.critB : 0) + keen, 0, COMBAT_BALANCE.critCap);

  return { accuracy, maxHit, critChance, weak, profile };
}

/* (A monster's swing at a hero is the unit's: src/core/member.js heroSnapshot `def` (Defense level, worn + Defense, guardB) against
   monsterAccuracy below, and monsterMaxHit. Its old twin here, monsterCombatRolls, lost its last reader with the weapon line's power read,
   lane/retire-dawnsteel-lines.) */

/* ── THE PIECES OF A MONSTER'S DEFENCE AND SWING ──
   One expression each, shared by the rolls above and the party hunt's one
   hurt() (src/core/hunt/damage.js), so the two cannot price a blow differently. */

/* A monster's two to-hit ratings (src/data/to-hit.js) as its row writes them (balance-sheet.js formulaStats, or a hand row's own). A tier's
   or an enrage's harder blow raises `aim` the way it raises `atk` (src/core/hunt/dial.js atTier, boss-phases.js swingRow). A foe with none (the
   snapshot's neutral foe) reads 0: the rails hold the chance. Every MONSTERS row carries both (tests/balance-sheet.mjs). */
const monsterEvasion = (monster) => (monster && Number.isFinite(monster.evasion) && monster.evasion > 0 ? monster.evasion : 0);
const monsterAim = (monster) => (monster && Number.isFinite(monster.aim) && monster.aim > 0 ? monster.aim : 0);

/** Whole points of damage a monster's defence takes off every blow it is dealt. */
export function defenceReduction(monster) {
  return Math.floor(((monster && monster.def) || 0) * COMBAT_BALANCE.monsterDefenseDamageReduction);
}

/** A monster's chance to land a blow on a hero of `playerDefense` (its Defense level, worn +Defense and guard): its aim against
    TO_HIT.base + that, held to the rails. */
export function monsterAccuracy(monster, playerDefense) {
  return heldToHit(toHitRatio(monsterAim(monster), TO_HIT.base + (Number(playerDefense) || 0)));
}

/** A monster's largest blow. */
export function monsterMaxHit(monster) {
  const b = COMBAT_BALANCE;
  const scale = (monster && b.monsterDamageScaleByTier[monster.tier]) || b.monsterAttackDamageScale;
  return Math.max(1, Math.floor(((monster && monster.atk) || 1) * scale));
}

// ── Seeded resolution helpers (the pieces combatTick spends RNG on) ──────

/** One swing: miss → 0, hit → uniform 1..maxHit. Two draws max, in order. */
export function rollAttack(rng, accuracy, maxHit) {
  if (!rng.chance(accuracy)) return 0;
  return rng.int(1, maxHit);
}

/** Crit is rolled only on a landed hit, matching the live loop's draw order. */
export function rollCrit(rng, critChance) {
  return rng.chance(critChance || 0);
}

export function applyCrit(damage, critMult) {
  return Math.max(damage + 1, Math.floor(damage * (critMult || COMBAT_BALANCE.critMult)));
}
