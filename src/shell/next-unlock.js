// ════════════════════════════════════════════════════════════════════════
// src/shell/next-unlock.js — WHAT THE NEXT LEVELS BRING (blind newcomers, 2026-12-25: four of four met nothing new on their third day, and
// none could say what they were hunting toward).
//
// Two facts, said where a session ends and paid off where the next one starts:
//   the Hunt Analyzer   the nearest hunting ground (or the Tower) by hero Level, and the hero's nearest ability by its skill's Level
//   the Hunt Report     what opened during the hunt it tells
// Never a step to press: Next Steps (src/data/hunt-tutorial.js nextGoal) names presses only. Display only: the Levels are the server's, the
// unlocks the ground's, the Tower's and the ability's own data.
//
//   nextPlace(level, here) · placesOpened(from, to) · nextAbility(cs)
// ════════════════════════════════════════════════════════════════════════
import '../data/text/late/early.js';
import { HUNT_INDEX } from '../data/hunts.js';
import { HUNT_GROUNDS } from '../data/hunt-grounds.js';
import { TOWER_RULES } from '../data/tower.js';
import { ABILITIES, abilitySkill, disciplineAbilities } from '../data/abilities.js';
import { settingsOf } from '../session/hunt-sections.js';
import { skillsOf } from '../session/item-sections.js';
import { t } from '../render/player-text.js';

const PLACES = Object.freeze([...new Set(Object.values(HUNT_GROUNDS).map((g) => g.hunt))].map((id) => HUNT_INDEX[id])
  .filter((h) => h && h.staged !== true).map((h) => ({ hunt: h.id, name: () => h.name, level: h.band[0] }))
  .concat([{ hunt: null, name: () => t('coach.tower_title'), level: TOWER_RULES.minLevel }]).sort((a, b) => a.level - b.level));
const said = (p) => ({ name: p.name(), level: p.level, hunt: p.hunt });

/** The nearest place past hero Level `level`: { name, level }, or null past the last. Pure. */
export function nextPlace(level, here = null) {
  const p = Number.isInteger(level) ? PLACES.find((x) => x.level > level && (!here || x.hunt !== here)) : null;
  return p ? { ...said(p), ground: !!p.hunt } : null;
}

/** The places a hero that rose from Level `from` to `to` may enter now, the highest first. Pure. */
export const placesOpened = (from, to) => (Number.isInteger(from) && Number.isInteger(to) ? PLACES.filter((x) => x.level > from && x.level <= to).map(said).reverse() : []);

/** The hero's nearest ability still locked, by the Levels its skill lacks: { name, skill, level }, or null with none or nothing read. */
export function nextAbility(cs) {
  const st = settingsOf(cs), skills = skillsOf(cs);
  if (!st || !st.discipline || !skills) return null;
  const rows = disciplineAbilities(st.discipline).map((id) => ABILITIES[id]).filter((a) => a.active !== false && Number.isInteger(a.unlock))
    .map((a) => ({ name: a.n, skill: abilitySkill(a), level: a.unlock, short: a.unlock - (skills[abilitySkill(a)] || { level: 1 }).level })).filter((a) => a.short > 0);
  return rows.sort((a, b) => a.short - b.short || a.level - b.level)[0] || null;
}
