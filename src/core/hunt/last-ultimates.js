// ════════════════════════════════════════════════════════════════════════
// src/core/hunt/last-ultimates.js — THE LAST TREES' ULTIMATE ABILITIES (Tyler, 2026-12-27: "all of the stuff on the roadmap can go"). Each is a row with a
// `tree` in src/data/abilities.js and the few lines of its own here, so one can be taken out without touching another.
//
// TURNED TO A TOAD (Withering, `hexes`): the most dangerous enemy in reach is Stunned and takes more from every hit (statuses.js toad). Never a boss.
// TWICE THE SIZE (Anvil, statuses.js `sweeps`): the hero's basic attack lands on everything within that many tiles.
// REFLECTION (Still Water, statuses.js `echoes`): each attack spell cast under it comes again ECHO_MS later, for no mana and no rune.
// DEAD WEIGHT (Short Chain, `slams`): an enemy on the back line (Tyler, 2026-12-27: a peel), else a Brute or a Warder, is hooked, swung through what stands
//   round the hero, then knocked down beside it, and it is after the hero when it gets up.
// BATTERING RAM (Vanguard, `rams`): the hero runs down its own line and stands at the far end of it.
// STRAIGHT THROUGH (Long Shot, `carries`): what the arrow had left after a kill lands on the next enemy, and on.
//
// PURE ESM, dual-runtime. No DOM, no clock, no Math.random.
// ════════════════════════════════════════════════════════════════════════
import { hitRange } from '../../data/abilities.js';
import { STATUSES } from '../../data/statuses.js';
import { isBossRow } from '../../data/bosses.js';
import { MONSTERS } from '../../data/monsters.js';
import { trackStep } from './events.js';
import { cheb, dist2, los } from './grid.js';
import { roleIdOf } from './monster-roles.js';
import { occupancy, setDown, standable } from './movement.js';
import { engaged, looseOnAlly } from './targeting.js';
import { hasEffect } from './status-effects.js';

const int = (v) => Math.floor(Number(v) || 0);
export const isBoss = (inst, m) => isBossRow((inst.monsters || MONSTERS)[m.kind]);
/** The live stack on unit `u` whose status row carries `field`, or null. */
export const stackWith = (u, field) => (Array.isArray(u.statuses) && u.statuses.length ? u.statuses.find((st) => st.left > 0 && STATUSES[st.s] && STATUSES[st.s][field] !== undefined) || null : null);
const inSight = (inst, u, m, reach) => dist2(u, m) <= reach * reach && los(inst.grid, u, m);

/* The most dangerous first: what strikes several heroes at once, then what strikes from afar */
const FEARED = Object.freeze(['caster', 'brute', 'shooter', 'stalker', 'warder', 'swarm']);
const fear = (inst, m) => { const i = FEARED.indexOf(roleIdOf(inst, m)); return i < 0 ? FEARED.length : i; };

/** The enemy a hex by hero `u` takes within `reach` tiles: one winding up an attack, then the most dangerous, then the healthiest; never a boss or one that is
    held already. Null for none. `skip(m)`: what its slot leaves alone. */
export function hexAim(inst, u, reach, skip) {
  return engaged(inst, u).filter((m) => m.alive && !skip(m) && !isBoss(inst, m) && !hasEffect(m, 'stuns') && inSight(inst, u, m, reach))
    .sort((a, b) => (+!!b.cast - +!!a.cast) || (fear(inst, a) - fear(inst, b)) || (int(b.hp) - int(a.hp)) || (a.id - b.id))[0] || null;
}

/** The enemy Dead Weight hooks: one loose on an ally that is no tank first, then a Brute or a Warder, then the healthiest; a boss only when nothing else is in reach (it is struck where it stands). */
export function weightAim(inst, u, reach, skip) {
  const heavy = (m) => +['brute', 'warder'].includes(roleIdOf(inst, m)), loose = (m) => +looseOnAlly(inst, u, m);
  return engaged(inst, u).filter((m) => m.alive && !skip(m) && inSight(inst, u, m, reach))
    .sort((a, b) => (+isBoss(inst, a) - +isBoss(inst, b)) || (loose(b) - loose(a)) || (heavy(b) - heavy(a)) || (int(b.hp) - int(a.hp)) || (a.id - b.id))[0] || null;
}
/** What enemy `t` is swung through: the others within `r` tiles of hero `u`, in id order (nobody, for a boss: it is not lifted). */
export const swungInto = (inst, u, t, r) => (isBoss(inst, t) ? [] : engaged(inst, u).filter((m) => m !== t && m.alive && cheb(m, u) <= r && los(inst.grid, u, m)).sort((a, b) => a.id - b.id));

/** What hero `u`'s basic attack on `t` also lands on while it is twice its size. */
export function sweptBy(inst, u, t) {
  const st = stackWith(u, 'sweeps');
  if (!st) return null;
  const r = STATUSES[st.s].sweeps;
  return { id: st.s, foes: engaged(inst, u).filter((m) => m !== t && m.alive && cheb(m, u) <= r && los(inst.grid, u, m)).sort((a, b) => a.id - b.id) };
}

/** How long after a spell its reflection casts it again: long enough to see both. */
export const ECHO_MS = 500;
const ECHO = '~echo';
/** Hero `u` has just cast attack spell `row`: under a Reflection it comes again. */
export function echoAfter(u, row, atMs) {
  if (row.tree || !(row.hitPm > 0) || !stackWith(u, 'echoes')) return;
  u.cds = Object.assign({}, u.cds || {}, { [ECHO]: atMs + ECHO_MS });
}
/** Is a reflected cast due on hero `u` at `atMs`? Taken off its clock: { move, pm }, or null. */
export function echoDue(u, atMs) {
  const at = u.cds ? u.cds[ECHO] : undefined;
  if (!Number.isInteger(at) || at > atMs) return null;
  u.cds = Object.assign({}, u.cds);
  delete u.cds[ECHO];
  const move = u.lastMove && u.lastMove.offense;
  return move ? { move, pm: STATUSES.reflected.echoes } : null;
}

/** Battering Ram: hero `u` stands on the free tile farthest along its path `s` (shapes.js place), the one nearest the middle of it. */
export function ramThrough(inst, u, s, covers, len, pocket, sc) {
  occupancy(inst);
  let best = null;
  for (let y = u.y - len; y <= u.y + len; y++) for (let x = u.x - len; x <= u.x + len; x++) {
    if (!covers(s, x, y) || !standable(inst, u, pocket, x, y) || !los(inst.grid, u, { x, y })) continue;
    const rx = x - u.x, ry = y - u.y, d = rx * s.dx + ry * s.dy, past = Math.abs(rx * s.dy - ry * s.dx);
    if (!best || d > best.d || (d === best.d && past < best.past)) best = { x, y, d, past };
  }
  if (!best) return;
  setDown(inst, u, best.x, best.y);
  sc.track(trackStep(u.id, u.x, u.y, sc.atMs));
}

/** The enemy the arrow of hero `u` starts with: of `mons`, the healthiest one an average roll of `row` fells while another stands within `reach` tiles
    of it to fly on to. Undefined for none: the hero's own target then. */
export function pierceAim(inst, u, mons, row, reach) {
  const [low, top] = hitRange(u.maxHit, row), roll = Math.floor((low + top) / 2);
  return mons.filter((m) => int(m.hp) <= roll && carriesTo(inst, u, m, reach, new Set([m.id]))).sort((a, b) => (int(b.hp) - int(a.hp)) || (a.id - b.id))[0];
}

/** The enemy an arrow that felled `from` flies on to: the nearest within `reach` tiles of it, never one it has struck (`hit`). */
export const carriesTo = (inst, u, from, reach, hit) => engaged(inst, u).filter((m) => m.alive && !hit.has(m.id) && inSight(inst, from, m, reach))
  .sort((a, b) => (dist2(a, from) - dist2(b, from)) || (a.id - b.id))[0] || null;
