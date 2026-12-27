// ════════════════════════════════════════════════════════════════════════
// src/core/hunt/group-up.js — AN OFF-TANK BRINGS WHAT IT TAUNTS TO THE TANK (Tyler, 2026-12-26: "the taunt should drag the enemy and the off-tank
// should try and find an open spot next to the tank to group the enemies up")
//
//   GU-1 WHO     an off-tank is a javelin hero (hunt-roles.js skirmisher) or a tank whose lap it isn't, while the lap's holding tank stands
//                (targeting.js holderTank). With no such tank it leads, and nothing here applies.
//   GU-2 DRAG    its taunt (Pinning Throw, Shield Throw, a second tank's Challenge) sets what it turned down on a free tile beside the tank, one the
//                off-tank also touches first, else within two tiles. With room left in the cast it brings STRAYS the same way: enemies already after the
//                tank that shoot or cast from a distance, or stand more than two tiles off. A stray keeps its target. It walks as before when no tile is
//                free, when the tank has no clear line to it, and when it is a boss, a Brute or a Warder (drag.js movable).
//   GU-3 STAND   in the fight the off-tank stands on the nearest free tile beside the tank, while enemies leave one: with eight or more to come, every
//                tile there is theirs. Only the javelin steps up: a second sword and shield beside the first, 64 hunts at Depth 35, lost a hero in 9 against 3, and
//                where it stood before, dragging all the same, in 3. A Distance other than 1 or its role's own, the back row, Chase off or keeping away: it stands where it would have (roles.js).
//   MEASURED (tools/real-parties, Bold, 2026-12-26; results in the commit): without the strays it earned nothing. The holding tank's Challenge has taken
//                nearly all an off-tank could, and what stood off was the shooters and casters that one holds.
//
// PURE ESM, dual-runtime. No DOM, no clock, and it draws no die.
// ════════════════════════════════════════════════════════════════════════
import { AI_REPATH_MS, SURROUND } from '../../data/hunt-roles.js';
import { cheb, dist2, los, tileKey } from './grid.js';
import { movable, pullOnto } from './drag.js';
import { atRest, clearGoal, goToNearest, heroHolds, landable, occupancy, standable } from './movement.js';
import { rangeOf } from './shooters.js';
import { wasPulled } from './status-effects.js';
import { engaged, holderTank, inRange, roleOf } from './targeting.js';

/* the tiles beside a tank */
const AROUND_TANK = 8;
/* how far round its mark (the enemy a throw struck, the off-tank for a Challenge) a taunt brings strays in, and how many a Challenge brings */
const GROUP_TILES = 6;
export const CHALLENGE_GROUPS = 2;

/** The tank off-tank `u` groups enemies up for, or null: `u` is no off-tank, or no other tank holds the lap. */
export function tankFor(inst, u) {
  const r = roleOf(u);
  if (!r || !(r.tank || r.leads)) return null;
  const k = holderTank(inst, u);
  return k && k !== u ? k : null;
}

/** GU-2: the enemies off-tank `u` may bring to the tank though they are after it already: what shoots or casts from a distance, or stands more than two tiles off, near
    `at` (the enemy a throw strikes; the off-tank itself for a Challenge or for whom to throw at), nearest first. */
export function strays(inst, u, at) {
  const k = tankFor(inst, u);
  return k ? engaged(inst, u).filter((m) => m.alive && cheb(m, k) > (rangeOf(inst, m) ? 1 : 2) && !wasPulled(m) && movable(inst, m) && cheb(m, at) <= GROUP_TILES && los(inst.grid, k, m))
    .sort((a, b) => dist2(a, at) - dist2(b, at) || a.id - b.id) : [];
}

/** GU-2: `took`, what `u`'s taunt just turned, and the strays nearest `at`, `n` in all, each set down beside the tank. */
export function groupUp(inst, sc, u, took, at, n) {
  const k = tankFor(inst, u);
  if (!k) return;
  const more = strays(inst, u, at).filter((m) => !took.includes(m));
  for (const m of [...took, ...more].slice(0, Math.max(n, took.length))) {
    if (!m.alive || cheb(m, k) <= 1 || !movable(inst, m) || !los(inst.grid, k, m)) continue;
    const { mon, hero } = occupancy(inst);
    let best = null;
    for (let y = k.y - 2; y <= k.y + 2; y++) for (let x = k.x - 2; x <= k.x + 2; x++) {
      const t = tileKey(inst.grid, x, y), at = { x, y };
      if (mon.has(t) || hero.has(t) || !landable(inst, m, x, y) || !los(inst.grid, k, at)) continue;
      const s = (cheb(at, k) > 1 ? 2000 : 0) + (cheb(at, u) > 1 ? 1000 : 0) + dist2(at, m);
      if (!best || s < best.s) best = { x, y, s };
    }
    if (best && cheb(best, k) < cheb(m, k)) pullOnto(inst, u, m, best, sc);
  }
}

/** GU-3: off-tank `h` beside its tank (roles.js positionHeroes). True while it walks there or stands there (`marked`: a tile under a wind-up, which a hero that throws leaves). */
export function standByTank(inst, h, mons, marked) {
  const k = h.nearTank === true && h.chase && roleOf(h).leads ? tankFor(inst, h) : null;
  if (!k) return false;
  const ok = (x, y) => cheb({ x, y }, k) <= 1 && !(marked && !roleOf(h).melee && marked(x, y));
  /* an open spot is one no enemy needs: with eight or more on the way in, each tile beside the tank is one of theirs */
  if (mons.filter((m) => cheb(m, k) <= 2 || !rangeOf(inst, m)).length + 1 > AROUND_TANK) return false;
  const strikes = mons.some((m) => inRange(inst, h, m));
  if (atRest(h) && ok(h.x, h.y) && !heroHolds(inst, h, h.x, h.y)) {
    if (!strikes) return false;
    h.spot = [h.x, h.y]; clearGoal(h);
    return true;
  }
  if (h.goal && h.path.length && ok(h.goal[0], h.goal[1])) return true;
  if (h.aiMs > 0) return false;
  const free = (x, y) => ok(x, y) && standable(inst, h, mons[0].pocket, x, y);
  let any = false;
  for (let y = k.y - 1; y <= k.y + 1 && !any; y++) for (let x = k.x - 1; x <= k.x + 1 && !any; x++) any = free(x, y);
  const to = any ? goToNearest(inst, h, free, null, SURROUND.wayRound) : null;
  if (!to) return false;
  h.aiMs = AI_REPATH_MS.melee; h.spot = [to[0], to[1]];
  return true;
}
