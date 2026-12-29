// ════════════════════════════════════════════════════════════════════════
// src/hunt-view/ground-marks.js — WHAT A DEEP GROUND'S MONSTERS ARE DOING, MARKED ON WHOM IT CONCERNS (src/data/ground-danger.js; Tyler 2026-12-28).
//
//   picked   the hero the ground's archers and casters have all picked: a red arrow beside the name
//   guard    the monster that protects its pack until it falls: a shield beside its bar; `pct` is what it spares the others, percent
//
//   groundMarks({ hunt, playing }, units, targetOf, isHero, kindOf, inFight) -> Map of unit -> { kind, pct? }
//
// THE ENGINE'S OWN RULE over what stands on screen (src/core/hunt/ground-danger.js focusOf, protectorOf): each monster's target is its latest `target` event, and the
// monsters in the fight are one pack: those with a target, and those that have struck or been struck (`inFight`: a pack just pulled has no `target` event). The Risk and the step are the server's (danger-sections.js `playing`). Display only. PURE.
// ════════════════════════════════════════════════════════════════════════
import { focusOf, protectorOf, sparedPm } from '../core/hunt/ground-danger.js';
import { SIDE } from '../core/hunt/sides.js';
import { groundDangerOf } from '../data/ground-danger.js';

const NONE = new Map();

/** Keep in `set` the monsters that have struck or been struck, from one event `ev` of the fight; none once a pack goes back to its place. */
export function seeFight(set, ev, isHero) {
  if (ev.type === 'pack_reset') set.clear();
  else if (ev.type === 'dmg' || ev.type === 'miss') for (const u of [ev.u, ev.t]) if (Number.isInteger(u) && !isHero(u)) set.add(u);
}

export function groundMarks({ hunt, playing }, units, targetOf, isHero, kindOf, inFight = (_unit) => false) {
  if (!groundDangerOf(hunt) || !playing || playing.hunt !== hunt) return NONE;
  const seen = units.filter((d) => d && !d.under && Number.isInteger(d.unit)).sort((a, b) => a.unit - b.unit)
    .map((d) => (isHero(d.unit) ? { id: d.unit, side: SIDE.company, alive: true, hp: 1, maxHp: 1 } : { id: d.unit, side: SIDE.ground, kind: kindOf(d.unit), alive: true, pocket: 0, target: targetOf(d.unit) }))
    .filter((u) => u.side === SIDE.company || Number.isInteger(u.target) || inFight(u.id));   // a pack waiting its turn has neither
  const inst = { ground: { id: hunt }, world: { risk: playing.risk, danger: playing.step, units: seen } }, out = new Map();
  const hero = focusOf(inst), guard = protectorOf(inst, 0);
  if (hero) out.set(hero.id, { kind: 'picked' });
  if (guard && seen.some((u) => u.side === SIDE.ground && u !== guard)) out.set(guard.id, { kind: 'guard', pct: Math.round(sparedPm(inst) / 10) });   // alone, it protects nobody
  return out;
}
