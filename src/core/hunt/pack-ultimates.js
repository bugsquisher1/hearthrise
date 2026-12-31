// ════════════════════════════════════════════════════════════════════════
// src/core/hunt/pack-ultimates.js — THE CROSSBOW'S, JAVELIN'S, SCYTHE'S AND GRIMOIRE'S ULTIMATE ABILITIES THAT CHANGED WITH THE ONE PLAN (Tyler, 2026-12-28:
// each changes the fight for a few seconds). Each is a row with a `tree` in src/data/abilities.js and the few lines of its own here.
//
// BOWLED OVER (Firing Line, statuses.js `sureFor`, status-effects.js sureCrit): the pack is in the air. It can't act, and every shot and javelin at it is a Critical Hit.
// TEAR LOOSE (Pinned Down, `pins`): the javelins hold the pack to the ground, then each comes back, hits again and makes the hero's other abilities ready sooner.
// LOOSE BINDING (Spreading Ink, `copies`): everything harmful the party has put on one enemy goes onto all that stand near it, stronger, its time starting over.
// SENTRY TURRET, DEAD WEIGHT: `shoveFrom`, an enemy set down some tiles away from a hero.
// BACK FROM THE PAGE (Red Ledger): the copy fights as its enemy did (INK, by role).
// HARVEST SUPPER (Full Barn, `fills`): kills fill it.
//
// Bosses take the damage and nothing else. PURE ESM, dual-runtime. No DOM, no clock, no Math.random.
// ════════════════════════════════════════════════════════════════════════
import { ABILITIES } from '../../data/abilities.js';
import { STATUSES } from '../../data/statuses.js';
import { FELL, FELLU, FULL, INK, cursesOn, noted, put } from './pack-state.js';
import { trackStep } from './events.js';
import { cheb, dist2, los, tileKey } from './grid.js';
import { movable } from './drag.js';
import { roleIdOf } from './monster-roles.js';
import { landable, occupancy, setDown } from './movement.js';
import { isEnemy, isHero } from './sides.js';
import { applyStatus, tuneStacks } from './status.js';
import { engaged } from './targeting.js';

const int = (v) => Math.floor(Number(v) || 0);
/* ── Tear Loose ── */
/** `n` javelins are back in hero `u`'s hand: each takes `ms` off what its other abilities still wait. */
export function readySooner(u, n, ms, atMs) {
  if (!u.cds || !(n > 0)) return;
  const cds = Object.assign({}, u.cds);
  for (const id in cds) if (ABILITIES[id] && !ABILITIES[id].tree && cds[id] > atMs) cds[id] = Math.max(atMs, cds[id] - n * ms);
  u.cds = cds;
}

/* ── Loose Binding ── */
/** Every harmful stack on `from` lands on each of `units` too, its time starting over, from the hero that laid it. Answers how many enemies took one. */
export function copyCurses(inst, from, units, allies, sc, pm) {
  const list = cursesOn(from, allies);
  if (!list.length) return 0;
  const emit = sc.emit;
  sc.emit = (ev) => emit(ev.type === 'status_on' ? Object.assign({}, ev, { from: from.id }) : ev);
  try { for (const m of units) for (const st of list) { applyStatus(inst, m, STATUSES[st.s], { u: st.src, scale: st.scale }, sc); if (STATUSES[st.s].tick) tuneStacks(m, st.s, st.src, Math.max(Number.isInteger(st.pw) ? st.pw : 1000, pm)); } } finally { sc.emit = emit; }
  return units.length;
}

/* ── Sentry Turret, Dead Weight ── */
/** Monster `m` set down up to `n` tiles straight away from `at`, on the farthest free tile it can be pushed to. False when it stays: a boss, a Brute, a Warder, a wall. */
export function shoveFrom(inst, m, at, n, sc) {
  if (!movable(inst, m) || m.alive !== true) return false;
  const dx = m.x - at.x, dy = m.y - at.y, d = Math.max(Math.abs(dx), Math.abs(dy)) || 1, { mon, hero } = occupancy(inst);
  let to = null;
  for (let i = 1; i <= n; i++) {
    const x = m.x + Math.round((dx * i) / d), y = m.y + Math.round((dy * i) / d), k = tileKey(inst.grid, x, y);
    if (!landable(inst, m, x, y) || !los(inst.grid, m, { x, y })) break;
    if ((mon.get(k) && mon.get(k) !== m) || (hero.get(k) || 0) > 0) continue;
    to = { x, y };
  }
  if (!to) return false;
  setDown(inst, m, to.x, to.y); m.queued = false;
  sc.track(trackStep(m.id, m.x, m.y, sc.atMs));
  return true;
}

/* ── Back From the Page ── */
/* (a hero that fell in an arena is copied as the enemy it fights like) */
const FIGHTS_AS = Object.freeze({ tank: 'warder', melee_dps: 'brute', skirmisher: 'shooter', ranger: 'shooter', mage: 'caster', healer: 'caster' });
const rankOf = (inst, m) => { const role = isHero(m) ? FIGHTS_AS[m.role] : roleIdOf(inst, m), i = INK.findIndex((x) => x.role === role); return i < 0 ? INK.length - 1 : i; };
/** Monster `dead` has just fallen: each hero that could copy it keeps the page of the best one since its last copy. */
export function keepPage(inst, dead, holds) {
  for (const u of inst.world.units) if (u.roads && u.alive === true && isEnemy(u, dead) && holds(u)) { const was = noted(u, FELL), i = rankOf(inst, dead); if (was === null || i <= was) { put(u, FELL, i); put(u, FELLU, dead.id); } }
}
/** What the copy at `at` strikes with its row `k`: the enemies of one blow, the one it aims at first. */
export function inkHits(inst, u, at, k) {
  const foes = engaged(inst, u).filter((m) => m.alive);
  if (!foes.length) return [];
  const near = (a, b) => dist2(a, at) - dist2(b, at) || a.id - b.id, round = (c) => foes.filter((m) => cheb(m, c) <= k.r);
  const aim = k.role === 'caster' ? foes.slice().sort((a, b) => round(b).length - round(a).length || near(a, b))[0]
    : k.low ? foes.slice().sort((a, b) => int(a.hp) - int(b.hp) || a.id - b.id)[0] : foes.slice().sort(near)[0];
  return k.r ? [aim, ...round(aim).filter((m) => m !== aim)] : [aim];
}

/* ── Harvest Supper ── */
/** One more kill for each hero whose bar holds an ability that kills fill (`fills`), up to a full one. */
export function fillUp(inst, dead, row, holds) {
  for (const u of inst.world.units) if (u.roads && u.alive === true && isEnemy(u, dead) && holds(u)) put(u, FULL, Math.min(row.fills, (noted(u, FULL) || 0) + 1));
}
