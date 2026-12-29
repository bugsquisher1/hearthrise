// src/hunt-view/pack-hold.js — WHICH TANK HOLDS THE PACK, read from the engine's own rules (live-engine.js hands both on; display only). Pure.
import { twoParties } from '../core/hunt/two-parties.js';
import { holderTank, roleOf, engaged, challengeable } from '../core/hunt/targeting.js';
import { HELP } from '../data/hunt-roles.js';
import { cheb, dist2 } from '../core/hunt/grid.js';
import { couldHelp, frontOf, huntersOf, isSetFor } from '../core/hunt/help.js';
import { rowOf } from '../core/hunt/monster-roles.js';
import { isAlly } from '../core/hunt/sides.js';
import { livingHeroesOf } from '../core/hunt/unit-index.js';

const isInt = (v) => Number.isSafeInteger(v);

/**
 * WHO HOLDS THE PACK, LAP BY LAP (display only; bug #59, Andy 10-22: "the lead tank doesn't hold
 * aggro"). With two or more tanks ONE holds a lap: the leader's pick every lap (Tyler 2026-10-22,
 * "One tank holds"), else the tanks take turns, less any far weaker than the strongest
 * (src/core/hunt/targeting.js holderTank, every rule). Answers Map(unit -> turn) for every living
 * tank of `world`: 'every' (holds this lap and every lap after), 'now' (this lap only),
 * 'later-every' (every lap from the next: the leader's pick waits for the lap to end), a whole
 * number (laps until its turn), 'guard' (another tank is the leader's pick) or 'weak' (out of the
 * turns: too weak). Read by asking the engine's own holderTank of this lap and of the laps after it
 * (the pending pick, world.holdNext, in force from the next), never a second copy of its rules.
 */
export function tankTurnsOf(world) {
  const out = new Map();
  if (!world || !Array.isArray(world.units) || twoParties(world)) return out;   // two parties: each party's tank holds, no turns
  const tanks = world.units.filter((u) => u.alive && roleOf(u) && roleOf(u).tank);
  const runs = isInt(world.runs) && world.runs > 0 ? world.runs : 0;
  const laps = [];
  for (let lap = 0; lap <= tanks.length; lap++) {
    const h = holderTank({ world: lap === 0 ? world : Object.assign({}, world, { runs: runs + lap, hold: world.holdNext }) });
    laps.push(h ? h.id : null);
  }
  const later = laps.slice(1);
  const picked = tanks.some((u) => u.id === world.holdNext);
  for (const u of tanks) {
    const now = laps[0] === u.id, every = later.length > 0 && later.every((id) => id === u.id), next = later.indexOf(u.id);
    out.set(u.id, now && every ? 'every' : now ? 'now' : every ? 'later-every' : next >= 0 ? next + 1 : picked ? 'guard' : 'weak');
  }
  return out;
}

/**
 * DOES TANK `unit` HOLD THE PACK (display only; bug #61, Andy 10-22: "Challenge never procs")? Every engaged
 * foe of it (targeting.js engaged: in a hunt, every engaged monster) of `world` is on it, so its Challenge has nothing to take (the engine's own challengeable, the
 * reach the auto-cast and the bar slot share). False with nothing engaged, or for a hero that is no tank.
 */
export function holdsPackOf(world, unit) {
  const inst = { world };
  const u = world && Array.isArray(world.units) ? world.units.find((x) => x.id === unit) : null;
  if (!u || !u.alive || !roleOf(u) || !roleOf(u).tank) return false;
  const on = engaged(inst, u);
  return on.length > 0 && on.every((m) => m.target === unit) && challengeable(inst, u).length === 0;
}

/** { hero, helper }, or null: a hunted back-row hero help.js HE-3 would send somebody to, with nobody set to go, and the nearest front hero that could be set. */
export function unhelped(inst) {
  const all = livingHeroesOf(inst);
  for (const t of all) {
    const k = rowOf(t) === 'back' && !(roleOf(t) || {}).leads ? frontOf(inst, t) : null;
    if (!k || HELP.far >= cheb(t, k) || !huntersOf(inst, t).length) continue;
    const could = all.filter((o) => o !== t && isAlly(o, t) && couldHelp(o, k));
    if (!could.length || could.some((o) => isSetFor(inst, o, t))) continue;
    return { hero: t, helper: could.reduce((a, b) => (dist2(b, t) < dist2(a, t) ? b : a)) };
  }
  return null;
}

/**
 * A BACK-ROW HERO IS CUT OFF AND NOBODY IS SET TO HELP IT (display only), in the world a prediction runs (`p`: live-engine.js
 * peek): { hero, helper }, their units, or null.
 */
export function cutOffIn(p) {
  if (!p) return null;
  const { st, monsters } = p;
  const heroes = Object.fromEntries(st.sides.map((x) => [x.member.unitId, { slots: x.member.hero.slots, skills: x.member.state && x.member.state.skills }]));
  const at = unhelped({ world: st.world, grid: st.where.grid, ground: st.where.ground, monsters, heroes });
  return at && { hero: at.hero.id, helper: at.helper.id };
}
