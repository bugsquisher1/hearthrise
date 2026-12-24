// LAB ONLY
import { N } from '../../data/new-weapons-lab.js';
import { isHero, isAlly } from './sides.js';
import { cheb } from './grid.js';
const OF = { dealtPm: ['ember', N.ember], takenPm: ['iron', N.iron], regenPm: ['harvest', N.harvest] };
const bearers = (inst) => { if (inst.nwB) return inst.nwB; const out = []; if (inst.heroes) for (const u of inst.world.units) if (isHero(u) && inst.heroes[u.id] && (inst.heroes[u.id].slots || []).some((r) => r && r.slot && r.slot.action.id === 'nb_std')) out.push(u); inst.nwB = out; return out; };
export function supAura(inst, unit, field) {
  if (!inst || !inst.world || !isHero(unit) || !OF[field] || N.std !== OF[field][0]) return 0;
  return bearers(inst).some((w) => w.alive === true && (w === unit || (isAlly(w, unit) && cheb(w, unit) <= N.radius))) ? OF[field][1] : 0;
}
