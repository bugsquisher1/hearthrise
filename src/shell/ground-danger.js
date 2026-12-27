// ════════════════════════════════════════════════════════════════════════
// src/shell/ground-danger.js — HOW FAR A GROUND STANDS ABOVE THIS PARTY, FOR THE HUNTS WINDOW'S WARNING (?ui=iron).
//
//   lossPct(hunt, hero)    the percent of its damage and healing a hero under the ground's lowest Level loses there, by the engine's own rule
//                          (src/core/hunt/amount.js underEntrySteps): its gear and combat skill against what a company starting there brings, or,
//                          on an engine without that rule (depth-math.js judgesByKit), its Levels under. Null where its gear is not known
//   kitOf(cs, level)       { gearPm, skillPm } of an own hero, from the server's worn gear, Temper ranks and skills
//   threatOf(r, seats)     { gap, worst, tier, losses } for a party with a hero under ground `r`, else null
//
// The numbers are read for a warning: nothing here gates a press, and the server's own fight decides. Pure over the sections.
// ════════════════════════════════════════════════════════════════════════
import { DANGER, DANGER_GROUNDS, POWER } from '../data/danger.js';
import { ITEMS } from '../data/items.js';
import { gearPartPm } from '../core/hunt/danger.js';
import { strengthPartPm } from '../core/strength-part.js';
import { wornRarityOf } from '../session/piece-sections.js';
import { skillLevelPm } from '../core/bands.js';
import { deriveProfile } from '../core/member.js';
import { equipmentOf, skillsOf, temperStepsOf } from '../session/item-sections.js';
import { judgesByKit, readyPmOf } from './depth-math.js';

/* the parts of the rule an older engine has no lever for (depth-math.js judgesByKit says which rule stands) */
const KIT = /** @type {any} */ (POWER);

export function kitOf(cs, level) {
  const worn = equipmentOf(cs), skills = skillsOf(cs);
  if (!worn || !skills) return null;
  const ranks = temperStepsOf(cs) || {}, seated = Object.fromEntries(Object.entries(ranks).filter(([, x]) => x.seated).map(([slot, x]) => [slot, x.rank]));
  const weapon = ITEMS[worn.weapon], skill = deriveProfile(weapon && weapon.weaponType).damageSkill;
  return { gearPm: gearPartPm(worn, ITEMS, seated, wornRarityOf(cs)) + strengthPartPm(worn, ITEMS, level || 1), skillPm: skillLevelPm(skill, skills[skill] ? skills[skill].level : 1) };
}

/** `hero`: { level, kit (kitOf, or null) }. */
export function lossPct(hunt, hero) {
  const row = DANGER_GROUNDS[hunt], under = row && Number.isInteger(hero.level) ? row.entryLevel - hero.level : 0;
  if (under <= 0) return 0;
  let steps = under * POWER.underEntrySteps;
  if (judgesByKit()) {
    if (!hero.kit) return null;
    const short = readyPmOf(hunt) - (hero.kit.gearPm + hero.kit.skillPm) / 2 - 1000 * KIT.underKitFree;
    steps = Math.min(steps, Math.max(0, Math.round(short * KIT.underKitSteps / 1000)));
  }
  return Math.round((1 - (1 + DANGER.powerStep) ** -steps) * 100);
}

/* the loss from which the warning turns red, and from which it says the worst of it */
const DANGEROUS = 10, EXTREME = 35;

/**
 * `seats`: [{ name, level, kit }], the party's. `gap`: the lowest hero's Levels under the ground; `losses`: [{ name, pct }] of the heroes whose gear is known;
 * `worst` the highest of them, null when none is known, or when it is small and a hero's gear is not; `tier`: 'extreme' | 'dangerous' | 'above'.
 */
export function threatOf(r, seats) {
  const known = seats.filter((s) => Number.isInteger(s.level)), gap = known.length ? r.band[0] - Math.min(...known.map((s) => s.level)) : 0;
  if (gap <= 0) return null;
  const losses = known.map((s) => ({ name: s.name, pct: lossPct(r.hunt, s) })).filter((x) => x.pct !== null);
  /* a hero whose gear this page can't read (a friend's) may be the weakest: the known ones' small loss says nothing of the party then */
  const top = losses.length ? Math.max(...losses.map((x) => x.pct)) : null, worst = losses.length < known.length && top < DANGEROUS ? null : top;
  return { gap, losses, worst, tier: worst >= EXTREME ? 'extreme' : worst >= DANGEROUS ? 'dangerous' : 'above' };
}
