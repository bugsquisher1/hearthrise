// tests/_role-wear.mjs — THE SKILL A ROLE TRAINS AND THE PIECES THAT COST ITS STYLE NOTHING, for the tests that dress a hero (recruits,
// start-kits, core-loop, character-window, hunt-core/sewer). They were the coach's until 2026-12-23, when "Next Steps" stopped naming gear of a
// later Level (src/data/hunt-tutorial.js nextGoal). Never a gate: any hero wears any piece (Tyler 2026-10-14).
import { ITEMS } from '../src/data/items.js';
import { isShield } from '../src/data/shields.js';
import { roleWeaponOf, SHIELD_ARM, WEAPON_ROLES } from '../src/data/hunt-roles.js';
import { deriveProfile } from '../src/core/member.js';

/* The skill the role's weapon trains (Tyler 2026-10-14: classless Melee / Ranged / Magic). */
export const ROLE_SKILL = Object.freeze({ tank: 'melee', melee_dps: 'melee', ranger: 'ranged', mage: 'magic', healer: 'magic' });

/** A weapon the role plays (or its shield arm's), a shield for the tank, a spellbook for its discipline's role, and armor or jewelry with no
 *  accuracy or damage penalty for the role's own style (deriveProfile: plate costs a caster and a Ranger accuracy, cloth a Melee). */
export function wornByRole(id, role) {
  const it = ITEMS[id], skill = ROLE_SKILL[role];
  if (!it || !it.slot || !skill) return false;
  const plays = (k) => [k, SHIELD_ARM[k]].some((x) => x && (WEAPON_ROLES[x] || []).includes(role));
  if (it.slot === 'weapon') return plays(roleWeaponOf(it));
  if (isShield(it)) return role === 'tank';
  if (it.slot === 'shield' && it.discipline) return plays(roleWeaponOf({ weaponType: 'magic', discipline: it.discipline }));
  const p = deriveProfile(skill === 'melee' ? 'sword' : skill);
  return !(Number(it[p.accuracyBonusField]) < 0) && !(Number(it[p.strengthBonusField]) < 0);
}
