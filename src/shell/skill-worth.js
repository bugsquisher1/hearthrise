// ════════════════════════════════════════════════════════════════════════
// src/shell/skill-worth.js — WHAT A COMBAT SKILL IS WORTH TO A HERO ON A HUNT, by the engine's own rule (src/core/bands.js skillPartPm: owner
// 2026-12-24, ten levels about a tier of gear). The Character window's skill card and the item cards read it.
//   skillWorth(skill, level, hero)   `hero` { level, equipment }: { expected, fullTo, dealt | taken } for a skill this hero's fight reads: the skill level
//                                    expected of its Level and its hands, and the change in what it deals and heals (a weapon's skill) or takes
//                                    (Defense) for its own level and the +skill it wears, as a share; null for a skill its weapon does not use
//                                    `fullTo`: the last level that counts whole, past which each adds less (POWER.skillFullLevels)
//   signedShare(x)                   "+2.1%", "−6.7%", or "0%"
//   plusWorth(field, n)              what `n` levels of worn +skill add: { dealt | taken }, or null for another field
// PURE: no DOM. Display only, nothing here is a gate.
// ════════════════════════════════════════════════════════════════════════
import { ITEMS } from '../data/items.js';
import { dec } from '../data/lang.js';
import { MINUS } from '../render/format.js';
import { DANGER, POWER } from '../data/danger.js';
import { SKILL_PLUS_FIELDS } from '../data/core-model.js';
import { usualSkillPm, skillPartPm } from '../core/bands.js';
import { equipmentStats, skillPlusOf } from '../core/combat.js';
import { holdsShield } from '../core/vitals.js';
import { deriveProfile } from '../core/member.js';

/* a rating's thousandths as the share it moves: more dealt, or less taken */
const shareOf = (skill, pm) => { const x = (1 + DANGER.powerStep) ** (pm / 1000); return skill === 'defense' ? { taken: 1 / x - 1 } : { dealt: x - 1 }; };

export const signedShare = (x) => { const n = Math.round(x * 1000) / 10; return (n > 0 ? '+' : n < 0 ? MINUS : '') + dec(Math.abs(n)) + '%'; };

export function skillWorth(skill, level, hero) {
  const worn = hero.equipment, weapon = worn && worn.weapon ? ITEMS[worn.weapon] : null;
  if (!worn || !Number.isInteger(hero.level) || (skill !== 'defense' && deriveProfile(weapon && weapon.weaponType).damageSkill !== skill)) return null;
  const usual = usualSkillPm(skill === 'defense' ? 'defense' : 'weapon', hero.level, holdsShield(worn, ITEMS));
  return { expected: Math.max(1, Math.round(usual / 1000)), fullTo: Math.floor(usual / 1000) + POWER.skillFullLevels, ...shareOf(skill, skillPartPm(level, usual, skillPlusOf(equipmentStats(worn, ITEMS), skill))) };
}

export function plusWorth(field, n) {
  const skill = Object.keys(SKILL_PLUS_FIELDS).find((k) => SKILL_PLUS_FIELDS[k] === field);
  return skill ? shareOf(skill, n * POWER.weightSkillPm) : null;
}
