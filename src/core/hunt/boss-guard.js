// A BOSS HIS ADDS SHIELD: how much of a blow he takes while they stand. Its own small file because target picking (targeting.js) reads it, and the
// town page loads that file; boss-phases.js brings the whole pull with it.
import { MONSTERS } from '../../data/monsters.js';
import { isAdd } from './leash.js';
import { isMonster } from './sides.js';

/** The permille of a blow monster `t` takes: a boss's `phases.guardPm` while an add of his pocket (leash.js isAdd: one his line
    brought) stands, else all of it. Read at each blow from the world, the same on every cut of the windows. */
export function guardPmOf(inst, t) {
  const ph = isMonster(t) ? (MONSTERS[t.kind] || {}).phases : null;
  if (!ph || !Number.isInteger(ph.guardPm)) return 1000;
  return inst.world.units.some((u) => u.alive && isMonster(u) && u !== t && u.pocket === t.pocket && isAdd(inst, u)) ? ph.guardPm : 1000;
}
