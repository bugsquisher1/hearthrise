// ════════════════════════════════════════════════════════════════════════
// src/core/hunt/drag.js — THE CHAIN SCYTHE'S PULL, ITS LINK AND WHAT ITS NEXT SWING BRINGS (owner's yes 2026-12-24)
//
// A PULL (src/data/abilities.js `drags`, Reap) sets a monster down on a free tile beside the hero, in one step. It takes the ones that
// shoot and cast first, then the farthest. It never takes a boss, a Brute or a Warder, what already stands beside the hero, what the
// hero has no clear line to, or what is not in the fight; and never out of the monster's own area (leash.js). A pulled monster holds `pulled` for a
// while (statuses.js; status-effects.js wasPulled is the one question for it).
// A HOOK (`hooks`, Far Hook; owner 2026-12-24: "hook you to the enemy and stun for a second or something") goes the other way: the HERO lands on a free
// tile beside the monster, any monster, a boss too. A hero with Chase off holds its position, and one whose leader is still walking its pull in
// takes only what stands beside it.
// A LINK (statuses.js `linkPm`, Shackle) and A READIED SWING (statuses.js `feedsPm`, `shellsPm`, `stallsMs`: Gather In, Last Sheaf, Tangle).
//
// PURE ESM, dual-runtime. No DOM, no clock, no Math.random: nothing here draws a die.
// ════════════════════════════════════════════════════════════════════════
import { isBossRow } from '../../data/bosses.js';
import { MONSTERS } from '../../data/monsters.js';
import { STATUSES, SWING_MAX } from '../../data/statuses.js';
import { makeEvent, trackStep } from './events.js';
import { cheb, dist2, los, tileKey } from './grid.js';
import { healTaken } from './heal-cut.js';
import { roleIdOf } from './monster-roles.js';
import { landable, occupancy, setDown, standable, unitById } from './movement.js';
import { roadShare } from './road-rows.js';
import { offerShield } from './shields.js';
import { isFoe, isAlly, turnOf } from './sides.js';
import { applyStatus, statusRow } from './status.js';
import { engaged } from './targeting.js';

const HEAVY = Object.freeze(['brute', 'warder']);
const FAR = Object.freeze(['shooter', 'caster']);
const is = (inst, m, roles) => roles.includes(roleIdOf(inst, m));
const isBoss = (inst, m) => isBossRow((inst.monsters || MONSTERS)[m.kind]);
/** May a pull or a gather move monster `m` at all: never a boss, a Brute or a Warder. */
export const movable = (inst, m) => !isBoss(inst, m) && !is(inst, m, HEAVY);
const int = (v) => Math.floor(Number(v) || 0);

/** The monsters a pull of `row` by hero `u` may take, in the order it takes them; `skip(m)`: what its slot leaves alone. */
export function pullable(inst, u, row, skip) {
  return engaged(inst, u).filter((m) => m.alive && !(skip && skip(m)) && movable(inst, m)
    && cheb(u, m) > 1 && dist2(u, m) <= row.reach * row.reach && los(inst.grid, u, m))
    .sort((a, b) => (+is(inst, b, FAR) - +is(inst, a, FAR)) || (dist2(b, u) - dist2(a, u)) || (a.id - b.id));
}

/** Monster `m` onto the free tile nearest it beside hero `u` (two tiles out when all eight are taken), marked `pulled`. False when no tile is free.
    `from`: the ally it was after, for a pull that peels: the free tile farthest from that ally instead. */
export function dragTo(inst, u, m, sc, from = null) {
  const { mon, hero } = occupancy(inst);
  let best = null; const turn = turnOf(inst, u), sx = turn & 1 ? -1 : 1, sy = turn & 2 ? -1 : 1;
  for (let r = 1; r <= 2 && !best; r++) for (let j = 0 - r; j <= r; j++) for (let i = 0 - r; i <= r; i++) {
    const x = u.x + sx * i, y = u.y + sy * j;
    if (cheb({ x, y }, u) !== r || !landable(inst, m, x, y) || !los(inst.grid, u, { x, y })) continue;
    const k = tileKey(inst.grid, x, y);
    if ((mon.get(k) && mon.get(k) !== m) || (hero.get(k) || 0) > 0) continue;
    const d = from ? -dist2({ x, y }, from) : dist2({ x, y }, m);
    if (!best || d < best.d) best = { x, y, d };
  }
  if (!best) return false;
  pullOnto(inst, u, m, best, sc);
  return true;
}

/** Monster `m` set down on tile `at` by hero `u`'s pull, marked `pulled`: the screen slides it there. The caller asked that the tile is free. */
export function pullOnto(inst, u, m, at, sc) {
  setDown(inst, m, at.x, at.y); m.queued = false;
  applyStatus(inst, m, statusRow('pulled'), { u: u.id, maxHit: 1, runeTier: 1 }, sc);
  sc.track(trackStep(m.id, m.x, m.y, sc.atMs));
}

/** The monster a hook of `row` by hero `u` takes: the one it fights when that stands off, else one that shoots or casts and stands off, else the
    nearest that stands off, else what stands beside it; null for none. `skip(m)`: what its slot leaves alone. */
export function hookAim(inst, u, row, skip) {
  const lead = unitById(inst, inst.world.leader), waits = !!lead && lead !== u && lead.alive === true && lead.path.length > 0;
  const off = (m) => cheb(u, m) > 1;
  const at = engaged(inst, u).filter((m) => m.alive && !(skip && skip(m)) && (!off(m) || (!waits && dist2(u, m) <= row.reach * row.reach && los(inst.grid, u, m))));
  const rank = (m) => (off(m) ? (m.id === u.target ? 0 : is(inst, m, FAR) ? 1 : 2) : m.id === u.target ? 3 : 4);
  return at.sort((a, b) => (rank(a) - rank(b)) || (dist2(a, u) - dist2(b, u)) || (a.id - b.id))[0] || null;
}

/** Hero `u` onto the free tile nearest it beside monster `m`, which it fights from there. False when it stands beside it, holds its position or no tile is free. */
export function hookTo(inst, u, m, sc) {
  if (cheb(u, m) <= 1 || u.chase !== true) return false;
  occupancy(inst);
  let best = null; const turn = turnOf(inst, u), sx = turn & 1 ? -1 : 1, sy = turn & 2 ? -1 : 1;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const x = m.x + sx * i, y = m.y + sy * j;
    if (!standable(inst, u, m.pocket, x, y) || !los(inst.grid, u, { x, y })) continue;
    const d = dist2({ x, y }, u);
    if (!best || d < best.d) best = { x, y, d };
  }
  if (!best) return false;
  setDown(inst, u, best.x, best.y); u.target = m.id;
  sc.track(trackStep(u.id, u.x, u.y, sc.atMs));
  return true;
}

/** The living monster chained to `m` by the same hero (statuses.js `linkPm`), and the share that crosses, from the hero that chained them: { to, pm, by }, or null. */
export function linkOf(inst, m) {
  const linked = (o) => (Array.isArray(o.statuses) ? o.statuses.find((s) => s.left > 0 && STATUSES[s.s] && STATUSES[s.s].linkPm > 0) : null);
  const st = linked(m);
  if (!st) return null;
  const to = inst.world.units.find((o) => { const s = o !== m && o.alive === true && isFoe(o) && isAlly(o, m) ? linked(o) : null; return !!s && s.src === st.src; });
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
