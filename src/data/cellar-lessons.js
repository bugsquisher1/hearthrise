// ============================================================
// src/data/cellar-lessons.js — THE ABILITIES A NEW HERO'S ACTION BAR IS TAUGHT, a weapon at a time (hunt-tutorial.js crowd_ability, king_ahead).
//   crowd      the weapon's crowd ability on the bar (3 monsters or more), taught in town
//   interrupt  the weapon's interrupt on the bar, waiting for a wind-up, taught before the Rat King
// WEAPON_LESSONS names each discipline's three abilities: `start` is on a new hero's bar, `crowd` and `stop` are the ones it adds.
//
// PURE ESM, dual-runtime. No DOM, no clock, no Math.random.
// ============================================================
import { SPIRIT_BLADES, SWORD_ALONE } from './spirit-blades.js';

const row = (start, crowd, stop) => Object.freeze({ start, crowd, stop });
export const WEAPON_LESSONS = Object.freeze({
  shield: row('flame_strike', 'stand_fast', 'power_strike'),
  ...(SWORD_ALONE.archived ? {} : { sword: row('lunge', 'cross_cut', 'parry') }),
  club: row('crack_plate', 'turning_cut', 'stagger'),
  dual_axe: row('rend', 'harrow', 'red_harvest'),
  ranged: row('hunters_mark', 'flame_volley', 'precision_shot'),
  crossbow: row('take_cover', 'firepot', 'siege_bolt'),
  javelin: row('impale', 'spear_volley', 'pinning_throw'),
  scythe: row('reap', 'full_circle', 'long_cut'),
  destruction: row('arcane_barrier', 'fireball', 'frost_lance'),
  grimoire: row('slow_rot', 'turn_the_page', 'unwrite'),
  ...(SPIRIT_BLADES.live ? { [SPIRIT_BLADES.key]: row('there_and_back', 'called_home', 'there_and_back') } : {}),
  restoration: row('greater_mend', 'green_sickness', 'green_sickness'),
});

const isOn = (s) => !!s && s.enabled !== false && !!s.action;
const CROWD = new Set(Object.values(WEAPON_LESSONS).map((r) => r.crowd)), STOP = new Set(Object.values(WEAPON_LESSONS).map((r) => r.stop));
/* `slots` the bar's rules in either shape: the engine's rows' slots or the server's stored ones */
const MET = Object.freeze({
  crowd: (slots) => slots.some((s) => isOn(s) && s.action.type === 'ability' && CROWD.has(s.action.id)),
  interrupt: (slots) => slots.some((s) => isOn(s) && s.action.type === 'ability' && STOP.has(s.action.id)
    && (s.conditions || []).some((c) => c.metric === 'target_winding_up')),
});
/** Does the bar `slots` answer `lesson`? */
export const lessonMet = (lesson, slots) => (MET[lesson] ? MET[lesson](slots || []) : true);
