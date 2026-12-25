// ════════════════════════════════════════════════════════════════════════
// src/shell/stat-parts.js — WHERE A HERO'S NUMBERS COME FROM: the hero's own part, and what each worn item adds (a player, 2026-12-24: "base + items
// on stats so we can see if we are close to some breakpoint"). Read by the Character window (windows/character/iron-overview.js).
//   skillParts(skill, equipment)     { plus, items: [{ slot, item, n }] }: the +skill worn, piece by piece
//   nextSkillUnlock(skill, level, equipment)   { level, name }: the next ability, rune tier ({ level, runeTier }: every family's at once) or ammunition this skill level opens for the worn weapon, or null
//   statParts(hero, sheet)           { health, mana, defense, hit, crit, damage }, each { base, items, ... } or null
// `hero` is { level, levelXp, xp, defense, equipment, critFood } (xp: every skill's, by id; critFood: a food's critical chance runs), `sheet` the server's own totals (iron-facts.js combatFacts, with hpMax and manaMax).
//
// THE TOTAL IS ALWAYS THE SERVER'S. The parts are the engine's own functions run without the worn set (vitals.js, combat.js, member.js, amount.js), never
// a second copy of a rule, and a stat whose parts do not add up to the server's total has none: its row then shows the total alone.
// PURE: no DOM. Display only, nothing here is a gate.
// ════════════════════════════════════════════════════════════════════════
import { ITEMS } from '../data/items.js';
import { ABILITIES, abilitySkill, moveName } from '../data/abilities.js';
import { RUNE_TIERS, isRune, versionLevel } from '../data/runes.js';
import { STAT_FORMULA } from '../data/balance-sheet.js';
import { TO_HIT, evasionFor } from '../data/to-hit.js';
import { ARMOUR_WEIGHT, SKILL_PLUS_FIELDS } from '../data/core-model.js';
import { disciplineOf, shotArmOf, wornRoleKey } from '../data/hunt-roles.js';
import { nextUnlocks } from '../data/skill-unlocks.js';
import { ammoStrength } from '../core/ammo.js';
import { armourWeights, maxHpFor, maxManaFor } from '../core/vitals.js';
import { COMBAT_BALANCE, equipmentStats, playerCombatRolls, skillPlusOf } from '../core/combat.js';
import { combatWorn, heroSnapshot, loadoutOf } from '../core/member.js';
import { damageRange } from '../core/hunt/amount.js';

const tenth = (n) => Math.round(n * 10) / 10;
/* each worn item `of` reads a number above 0 from */
const pieces = (worn, of) => Object.entries(worn || {}).map(([slot, item]) => ({ slot, item, n: ITEMS[item] ? of(ITEMS[item]) || 0 : 0 })).filter((x) => x.n > 0);

export function skillParts(skill, equipment) {
  return { plus: skillPlusOf(equipmentStats(equipment, ITEMS), skill), items: pieces(equipment, (it) => it[SKILL_PLUS_FIELDS[skill]]) };
}

/** An unlock reads the skill's own level: worn +skill never counts toward one (core/combat.js skillPlusOf). */
export function nextSkillUnlock(skill, level, equipment) {
  const discipline = disciplineOf(wornRoleKey(equipment, ITEMS)), { profile } = loadoutOf(equipment, ITEMS), out = [];
  if (!discipline) return null;
  const rows = Object.values(ABILITIES).filter((r) => r.active && r.disciplines.includes(discipline) && abilitySkill(r) === skill);
  for (const r of rows) if (r.unlock > level) out.push({ level: r.unlock, name: moveName(r.id) });
  const cast = rows.find((r) => r.versions && r.rune && !(r.unlock > level)), tier = cast && RUNE_TIERS.find((x) => versionLevel(x.tier, skill) > level);
  if (tier) out.push({ level: versionLevel(tier.tier, skill), name: '', runeTier: tier.tier });
  const shot = profile.damageSkill === skill && nextUnlocks(skill, level, (id) => !isRune(ITEMS[id]) && ammoStrength(ITEMS[id], equipment, ITEMS, profile) > 0
    && (!ITEMS[id].firedBy || ITEMS[id].firedBy === shotArmOf(ITEMS[equipment.weapon])));
  if (shot) out.push({ level: shot.level, name: shot.all[0].name });
  return out.sort((a, b) => a.level - b.level)[0] || null;
}

export function statParts(hero, sheet) {
  const worn = combatWorn(hero.equipment, ITEMS), { eq, setBonus, profile } = loadoutOf(worn, ITEMS), none = () => 0;
  const whole = (base, total, more) => (total !== null && total >= base ? { base, items: total - base, ...more } : null);
  const weights = armourWeights(hero.equipment, ITEMS);
  /* the worn rings' marks, there only while one is worn (core/combat.js equipmentStats) */
  const jewel = /** @type {{ keen?: number, steady?: number } | undefined} */ (/** @type {any} */ (eq).jewel);
  /* the same hero, its way to fight kept, with nothing on */
  const bare = { eq: { ...equipmentStats(null, ITEMS), weaponType: eq.weaponType }, equipment: {}, items: ITEMS, setBonus: null, profile, bonus: none };
  const foe = Object.freeze({ evasion: evasionFor(STAT_FORMULA.heroHit, hero.level) });
  const hitOf = (c) => tenth(playerCombatRolls(foe, { ...c, skills: hero.xp }).accuracy * 100), hit = hitOf(bare);
  const guards = pieces(worn, (it) => (ARMOUR_WEIGHT[it.armourClass] ? 0 : it.defB || 0) + (it[SKILL_PLUS_FIELDS.defense] || 0)), own = !Number.isInteger(sheet.defence) ? 0 : sheet.defence - guards.reduce((n, x) => n + x.n, 0);
  const crit = { gear: tenth(eq.critB * 100), set: setBonus ? tenth(setBonus.critB * 100) : 0, ring: jewel && jewel.keen ? tenth(jewel.keen / 10) : 0 };
  const food = sheet.critPct === null ? -1 : tenth(sheet.critPct - crit.gear - crit.set - crit.ring);
  return {
    health: maxHpFor(hero.level, weights.heavy) === sheet.hpMax ? whole(maxHpFor(hero.level, 0), sheet.hpMax, { count: weights.heavy }) : null,
    mana: maxManaFor(hero.level, weights.light) === sheet.manaMax ? whole(maxManaFor(hero.level, 0), sheet.manaMax, { count: weights.light }) : null,
    defense: hero.defense === own ? whole(own, sheet.defence, { list: guards }) : null,
    hit: hitOf({ eq, equipment: worn, items: ITEMS, setBonus, profile, bonus: none }) === sheet.accuracyPct && sheet.accuracyPct >= hit ? { base: hit, items: tenth(sheet.accuracyPct - hit), max: jewel && jewel.steady ? null : TO_HIT.max * 100 } : null,
    crit: food === 0 || (food > 0 && hero.critFood) ? { ...crit, gear: tenth(crit.gear + crit.ring), food, max: COMBAT_BALANCE.critCap * 100 } : null,
    damage: sheet.damage && Number.isInteger(hero.levelXp) ? { base: damageRange(heroSnapshot({ skills: hero.xp, levelXp: hero.levelXp }, bare)).ground } : null,
  };
}
