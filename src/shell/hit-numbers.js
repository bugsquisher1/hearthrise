// ════════════════════════════════════════════════════════════════════════
// src/shell/hit-numbers.js — WHAT THIS HERO'S ATTACKS LAND, in health (owner 2026-12-25: "showing min/max hits and stuff so people can truly theorycraft").
//   heroUnit(hero)            the engine's own unit for { level, levelXp, xp, equipment } (core/member.js heroSnapshot)
//   hitTable(hero, skillUp)   [{ id, kind: 'hit' | 'heal' | 'shield', min, max, avg, everyMs, perSec, tier }], the basic attack ('basic') first, then
//                             every ability the worn weapon has at its skill level; `skillUp` adds that many levels to the weapon's skill
// THE TARGET is a creature of the hero's own Level with no armor, weakness or resistance: what the sheet's Damage row is read against.
// Every amount is the engine's (core/hunt/amount.js blowAmount, healAmount) asked for its least and its most roll, never a second copy of the rule. A
// critical hit is averaged into every blow there, so there is no critical number of its own. `perSec` is an ability used each time it is ready.
// PURE: no DOM. Display only, nothing here is a gate.
// ════════════════════════════════════════════════════════════════════════
import { ITEMS } from '../data/items.js';
import { ABILITIES, abilitySkill, castAmount, landsBlow, versionOf } from '../data/abilities.js';
import { RUNE_TIERS, versionLevel } from '../data/runes.js';
import { STAT_FORMULA } from '../data/balance-sheet.js';
import { evasionFor } from '../data/to-hit.js';
import { disciplineOf, wornRoleKey } from '../data/hunt-roles.js';
import { skillXpForLevel } from '../core/xp.js';
import { COMBAT_BALANCE, playerCombatRolls } from '../core/combat.js';
import { combatWorn, heroSnapshot, loadoutOf } from '../core/member.js';
import { vitalsOf } from '../core/vitals.js';
import { blowAmount, healAmount } from '../core/hunt/amount.js';
import { SIDE } from '../core/hunt/sides.js';

const TOP = 1000;   // a hero's top blow on the scale, in thousandths (core/hunt/damage.js PIPE_TOP)
const none = () => 0;
/* the engine's one draw, asked for its least and its most */
const LEAST = Object.freeze({ int: (lo) => lo }), MOST = Object.freeze({ int: (lo, hi) => hi });

export function heroUnit(hero) {
  const equipment = combatWorn(hero.equipment, ITEMS), { eq, setBonus, profile } = loadoutOf(equipment, ITEMS);
  const c = { eq, equipment, items: ITEMS, bonus: none, setBonus, profile }, foe = { evasion: evasionFor(STAT_FORMULA.heroHit, hero.level) };
  return { ...heroSnapshot({ skills: hero.xp, levelXp: hero.levelXp }, c), id: 1, side: SIDE.company, heroLv: hero.level, maxHp: vitalsOf({ levelXp: hero.levelXp, equipment, items: ITEMS }).maxHp,
    accuracy: playerCombatRolls(foe, { ...c, skills: hero.xp }).accuracy, skill: profile.damageSkill };
}

export function hitTable(hero, skillUp = 0) {
  const bare = heroUnit(hero), level = Object.fromEntries(Object.entries(hero.levels).map(([k, n]) => [k, n + (k === bare.skill ? skillUp : 0)]));
  const u = skillUp ? heroUnit({ ...hero, xp: { ...hero.xp, [bare.skill]: skillXpForLevel(bare.skill, level[bare.skill]) } }) : bare;
  const foe = { id: 2, side: SIDE.ground, heroLv: hero.level }, inst = { ground: { id: '', hall: 'own_level' }, world: { units: [u, foe], risk: 'steady' } };
  const blow = (mean, mult) => [LEAST, MOST].map((rng) => blowAmount(inst, { source: u, target: foe, mean, mult, el: 1000, critMult: COMBAT_BALANCE.critMult, rng, tag: null }));
  const row = (id, kind, [min, max], everyMs, times, tier) => ({ id, kind, min, max, avg: (min + max) / 2, everyMs, perSec: ((min + max) / 2) * times * (1000 / everyMs), tier });
  const out = [row('basic', 'hit', blow((TOP + 1) / 2, 1000), COMBAT_BALANCE.tickMs, u.accuracy, 0)];
  const d = disciplineOf(wornRoleKey(hero.equipment, ITEMS));
  for (const r of Object.values(ABILITIES)) {
    const at = level[abilitySkill(r)] || 1;
    if (!r.active || !r.disciplines.includes(d) || r.unlock > at) continue;
    const tier = r.rune ? RUNE_TIERS.filter((x) => versionLevel(x.tier, abilitySkill(r)) <= at).length : 0, pm = versionOf(r, tier || 1).outPm, a = castAmount(r, TOP, u.maxHp, pm);
    if (!a) continue;
    if (landsBlow(r)) out.push({ ...row(r.id, 'hit', blow((a.hit[0] + a.hit[1]) / 2, pm), r.cdMs, r.hits || 1, tier), hits: r.hits || 1 });
    else out.push(row(r.id, a.heal ? 'heal' : 'shield', [LEAST, MOST].map((rng) => healAmount(inst, u, a.heal || a.shield, { hp: !Number.isInteger(r.healPm) && Number.isInteger(r.healHpPm), rng, to: u })), r.cdMs, 1, tier));
  }
  return out;
}
