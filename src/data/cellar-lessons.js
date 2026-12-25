// ============================================================
// src/data/cellar-lessons.js — THE MILL CELLAR'S LESSONS (The First Adventure, Tyler 2026-12-25): what each room asks of the action bar.
//
// A lone new hero meets five rooms in order (hunt-grounds.js mill_cellar `rooms`). Before a room with a `lesson` the hero waits for the player
// to answer it (src/core/hunt/pull-cycle.js): nobody is hurried, and the next room's monsters come only then (Tyler 2026-12-25). A player who
// walked away is waited for LESSON_WAIT_MS of hunt time, half an hour; then the hunt goes on.
//   talents    the first Talent Point spent, or auto-spend on (asked of the hero's Talents, pull-cycle.js pointWaits)
//   food       a food slot on the bar
//   crowd      the weapon's crowd ability on the bar (3 monsters or more)
//   interrupt  the weapon's interrupt on the bar, waiting for a wind-up
// WEAPON_LESSONS names each discipline's three abilities: `start` is on a new hero's bar, `crowd` and `stop` are the ones it adds.
//
// PURE ESM, dual-runtime. No DOM, no clock, no Math.random.
// ============================================================
export const LESSON_WAIT_MS = 1800000;
const row = (start, crowd, stop) => Object.freeze({ start, crowd, stop });
export const WEAPON_LESSONS = Object.freeze({
  shield: row('flame_strike', 'stand_fast', 'power_strike'),
  sword: row('lunge', 'cross_cut', 'parry'),
  club: row('crack_plate', 'turning_cut', 'stagger'),
  dual_axe: row('rend', 'harrow', 'red_harvest'),
  ranged: row('hunters_mark', 'flame_volley', 'precision_shot'),
  crossbow: row('take_cover', 'firepot', 'siege_bolt'),
  javelin: row('impale', 'spear_volley', 'pinning_throw'),
  scythe: row('reap', 'full_circle', 'long_cut'),
  destruction: row('arcane_barrier', 'fireball', 'frost_lance'),
  grimoire: row('slow_rot', 'turn_the_page', 'unwrite'),
  restoration: row('greater_mend', 'green_sickness', 'green_sickness'),
});

const isOn = (s) => !!s && s.enabled !== false && !!s.action;
const CROWD = new Set(Object.values(WEAPON_LESSONS).map((r) => r.crowd)), STOP = new Set(Object.values(WEAPON_LESSONS).map((r) => r.stop));
/* `slots` the bar's rules in either shape: the engine's rows' slots or the server's stored ones */
const MET = Object.freeze({
  food: (slots, heals) => slots.some((s) => isOn(s) && s.action.type === 'consume' && heals(s.action.id)),
  crowd: (slots) => slots.some((s) => isOn(s) && s.action.type === 'ability' && CROWD.has(s.action.id)),
  interrupt: (slots) => slots.some((s) => isOn(s) && s.action.type === 'ability' && STOP.has(s.action.id)
    && (s.conditions || []).some((c) => c.metric === 'target_winding_up')),
});
/** Does the bar `slots` answer `lesson`? `heals(id)`: is that supply a food. */
export const lessonMet = (lesson, slots, heals) => (MET[lesson] ? MET[lesson](slots || [], heals) : true);
