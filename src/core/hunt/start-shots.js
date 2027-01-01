// src/core/hunt/start-shots.js — HOW MANY SHOTS A START PACKS FOR A HERO: ten minutes of the most its Action Bar can spend.
// The server's own amount for a hero with no record of a hunt (hr_hunt_restock_items' pace over hr_hunt_restock_need's fill mark): one a swing, and each
// ability's ammo once a cooldown. tests/hunt-restock-storage.mjs RS-AMMO holds the two together. PURE ESM.
import { ABILITIES, ABILITY_LANES } from '../../data/abilities.js';
import { COMBAT_BALANCE } from '../combat.js';

const HOUR = 3600000;
/** @param {any} set the server's hunt_settings (`discipline`, `slots`), or null: the swings alone @returns {number} */
export function startShots(set) {
  let perHour = Math.ceil(HOUR / COMBAT_BALANCE.tickMs);
  const seen = new Set();
  for (const s of (set && Array.isArray(set.slots) && set.slots) || []) {
    const id = s && s.enabled !== false && s.action && s.action.type === 'ability' ? s.action.id : null, a = id && !seen.has(id) ? ABILITIES[id] : null;
    if (!a || !a.active || !(a.ammo > 0) || !a.disciplines.includes(set.discipline)) continue;
    seen.add(id);
    perHour += Math.ceil((HOUR * a.ammo) / Math.max(a.cdMs, ABILITY_LANES[a.lane]));
  }
  return Math.ceil(perHour / 6) + 1;
}
