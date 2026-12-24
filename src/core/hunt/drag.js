// ════════════════════════════════════════════════════════════════════════
// src/core/hunt/drag.js — THE CHAIN SCYTHE'S PULL, ITS LINK AND WHAT ITS NEXT SWING BRINGS (owner's yes 2026-12-24)
//
// A PULL (src/data/abilities.js `drags`, Reap and Far Hook) sets a monster down on a free tile beside the hero, in one step. It takes the ones that
// shoot and cast first, then the farthest. It never takes a boss, a Brute or a Warder, what already stands beside the hero, what the
// hero has no clear line to, or what is not in the fight; and never out of the monster's own area (leash.js). A pulled monster holds `pulled` for a
// while (statuses.js; status-effects.js wasPulled is the one question for it).
// A LINK (statuses.js `linkPm`, Shackle) and A READIED SWING (statuses.js `feedsPm`, `shellsPm`, `stallsMs`: Gather In, Last Sheaf, Tangle).
//
// PURE ESM, dual-runtime. No DOM, no clock, no Math.random: nothing here draws a die.
// ════════════════════════════════════════════════════════════════════════
import { isBossRow } from '../../data/bosses.js';
import { MONSTERS } from '../../data/monsters.js';
import { STATUSES, SWING_MAX } from '../../data/statuses.js';
import { makeEvent, trackStep } from './events.js';
import { cheb, dist2, los, tileKey, walkable } from './grid.js';
import { healTaken } from './heal-cut.js';
import { leashAllows } from './leash.js';
import { roleIdOf } from './monster-roles.js';
import { clearGoal, occupancy } from './movement.js';
import { roadShare } from './road-rows.js';
import { offerShield } from './shields.js';
import { isMonster } from './sides.js';
import { applyStatus, statusRow } from './status.js';
import { engaged } from './targeting.js';

const HEAVY = Object.freeze(['brute', 'warder']);
const FAR = Object.freeze(['shooter', 'caster']);
const is = (inst, m, roles) => roles.includes(roleIdOf(inst, m));
const isBoss = (inst, m) => isBossRow((inst.monsters || MONSTERS)[m.kind]);
const int = (v) => Math.floor(Number(v) || 0);

/** The monsters a pull of `row` by hero `u` may take, in the order it takes them; `skip(m)`: what its slot leaves alone. */
export function pullable(inst, u, row, skip) {
  return engaged(inst, u).filter((m) => m.alive && !(skip && skip(m)) && !isBoss(inst, m) && !is(inst, m, HEAVY)
    && cheb(u, m) > 1 && dist2(u, m) <= row.reach * row.reach && los(inst.grid, u, m))
    .sort((a, b) => (+is(inst, b, FAR) - +is(inst, a, FAR)) || (dist2(b, u) - dist2(a, u)) || (a.id - b.id));
}

/** Monster `m` onto the free tile nearest it beside hero `u` (two tiles out when all eight are taken), marked `pulled`. False when no tile is free. */
export function dragTo(inst, u, m, sc) {
  const { mon, hero } = occupancy(inst);
  let best = null;
  for (let r = 1; r <= 2 && !best; r++) for (let y = u.y - r; y <= u.y + r; y++) for (let x = u.x - r; x <= u.x + r; x++) {
    if (cheb({ x, y }, u) !== r || !walkable(inst.grid, x, y) || !leashAllows(inst, m, x, y) || !los(inst.grid, u, { x, y })) continue;
    const k = tileKey(inst.grid, x, y);
    if ((mon.get(k) && mon.get(k) !== m) || (hero.get(k) || 0) > 0) continue;
    const d = dist2({ x, y }, m);
    if (!best || d < best.d) best = { x, y, d };
  }
  if (!best) return false;
  m.x = m.fx = best.x; m.y = m.fy = best.y; m.prog = 0; m.queued = false;
  clearGoal(m); occupancy(inst);
  applyStatus(inst, m, statusRow('pulled'), { u: u.id, maxHit: 1, runeTier: 1 }, sc);
  sc.track(trackStep(m.id, m.x, m.y, sc.atMs));
  return true;
}

/** The living monster chained to `m` by the same hero (statuses.js `linkPm`), and the share that crosses, from the hero that chained them: { to, pm, by }, or null. */
export function linkOf(inst, m) {
  const linked = (o) => (Array.isArray(o.statuses) ? o.statuses.find((s) => s.left > 0 && STATUSES[s.s] && STATUSES[s.s].linkPm > 0) : null);
  const st = linked(m);
  if (!st) return null;
  const to = inst.world.units.find((o) => { const s = o !== m && o.alive === true && isMonster(o) ? linked(o) : null; return !!s && s.src === st.src; });
  return to ? { to, pm: STATUSES[st.s].linkPm, by: st.src } : null;
}

/** The readied stack of hero `u` whose row carries `field`, taken off it: the row, or null (a readied swing is spent by the cast that uses it). */
export function takeReadied(u, field, sc) {
  const st = (Array.isArray(u.statuses) ? u.statuses : []).find((s) => s.left > 0 && STATUSES[s.s] && STATUSES[s.s][field] !== undefined);
  if (!st) return null;
  u.statuses = u.statuses.filter((s) => s !== st);
  sc.emit(makeEvent('status_off', sc.atMs, { t: u.id, status: st.s }));
  return STATUSES[st.s];
}

/** GATHER IN and LAST SHEAF: the swing of hero `u` that hit `n` monsters feeds (or shells) every hero of `party` a share of its own max Health for each. */
export function bringIn(u, party, n, sc) {
  const count = Math.min(SWING_MAX, n);
  if (!(count > 0)) return;
  const more = u.roads ? roadShare(u, 'recov') : 1;
  const share = (a, pm) => Math.floor((int(a.maxHp) * pm * count * more) / 1000);
  const feeds = takeReadied(u, 'feedsPm', sc), shells = takeReadied(u, 'shellsPm', sc);
  for (const a of party) {
    if (a.alive !== true) continue;
    if (feeds) {
      const got = Math.max(0, Math.min(healTaken(a, share(a, feeds.feedsPm)), int(a.maxHp) - int(a.hp)));
      if (got) { a.hp = int(a.hp) + got; sc.emit(makeEvent('heal', sc.atMs, { u: u.id, t: a.id, amount: got, ability: feeds.id })); }
    }
    if (shells) offerShield(sc, u, a, share(a, shells.shellsPm));
  }
}
