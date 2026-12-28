// ============================================================
// src/core/hunt/movement.js — EVERY STEP ANY UNIT TAKES (spec §3.1; parity MV-01..12)
//
// The only writer of a unit's tile. A unit stands on (x, y) when it is at
// rest (fx, fy) === (x, y); while stepping it rolls from (fx, fy) onto (x, y),
// `prog` millitiles along a step of length HUNT_TUNING.stepCost, and it spends
// its whole budget each sub-step, rolling straight into the next tile with no
// stop at the centre (MV-02). Positions persist as integers only.
//
// COLLISION (Tyler 2026-10-16): heroes pass through heroes — no swap, no
// queue, no wait (MV-04 and MV-06 are not rebuilt). A monster blocks everyone;
// a hero blocks monsters. A blocked unit waits, then re-plans round the
// blocker (MV-05).
//
// THE LEASH: every plan and every step asks leash.leashAllows (a monster and
// the hero holding a pack). This file is its only importer.
//
// Also here, because they are claims on tiles: the leader's trail and
// follow-the-leader (MV-08/09), and the SPOT a hero claims to stand on in a
// fight (a ranged hero's shooting spot with hysteresis, RO-07/08; the holding
// tank's open ground, roles.js plantOpen) plus the hard pack-area filter every
// hero tile search uses (RO-13). roles.js scores tiles; this file decides which
// may be stood on.
//
// PURE ESM, dual-runtime. No DOM, no clock, no Math.random.
// ============================================================

import { HUNT_TUNING } from '../../data/hunt-tuning.js';
import { walkable, astar, bfsTo, bfsWithin, cheb, dist2, stepCost, tileKey } from './grid.js';
import { leashAllows, inArea } from './leash.js';
import { trackStep } from './events.js';
import { isHero, isMonster, isPlaced, sideOf, turnOf } from './sides.js';
import { hasEffect, paceOf } from './status-effects.js';

/* What this module keeps on the persisted world (world-state.js encodes it). */
export const PERSISTED = Object.freeze({
  unit: Object.freeze([['fx', 'int'], ['fy', 'int'], ['prog', 'int'], ['speed', 'int'], ['dir', 'int'],
    ['goal', 'tile'], ['path', 'tiles'], ['waitMs', 'int'], ['repathMs', 'int'], ['spot', 'tile']]),
  world: Object.freeze([['trail', 'tiles']]),
  pack: Object.freeze([]),
});

/* 8-way facing (MV-07): a unit's `dir` indexes this list. */
export const DIRS = Object.freeze(['south', 'south-east', 'east', 'north-east', 'north', 'north-west', 'west', 'south-west']);
const DIR_OF = Object.freeze({ '0,1': 0, '1,1': 1, '1,0': 2, '1,-1': 3, '0,-1': 4, '-1,-1': 5, '-1,0': 6, '-1,1': 7 });

/** The facing of a move or a look by (dx, dy); standing still faces south. */
export function dirOf(dx, dy) {
  const k = Math.sign(dx) + ',' + Math.sign(dy);
  return k in DIR_OF ? DIR_OF[k] : 0;
}

export const atRest = (u) => u.fx === u.x && u.fy === u.y;
/* (a plain loop: the settle runs on a cold worker, where a callback a unit is what it costs, lane/engine-cold-cost) */
export function unitById(inst, id) {
  const us = inst.world.units;
  for (let i = 0; i < us.length; i++) if (us[i].id === id) return us[i];
  return null;
}
/** WHO HERO `u` FOLLOWS: the pull leader; in an arena, whose two sides each have one, its own side's (`inst.leads`, src/core/arena/fight.js). */
export const leaderFor = (inst, u) => (isPlaced(u) ? (inst.leads && inst.leads[sideOf(u)]) || null : leaderOf(inst));

export const leaderOf = (inst) => {
  const k = Number.isInteger(inst.world.leader) ? unitById(inst, inst.world.leader) : null;
  return k && k.alive ? k : null;
};

/** Rebuild the occupancy maps from the living units: monsters by tile, hero counts by tile. */
export function occupancy(inst) {
  const mon = new Map(); const hero = new Map();
  for (const u of inst.world.units) {
    if (!u.alive) continue;
    const k = tileKey(inst.grid, u.x, u.y);
    if (isMonster(u)) mon.set(k, u); else hero.set(k, (hero.get(k) || 0) + 1);
  }
  inst.occ = { mon, hero };
  return inst.occ;
}

/** Does something stop `u` stepping onto (x, y)? A monster stops everyone; a hero stops monsters. */
function blocks(inst, u, x, y) {
  const k = tileKey(inst.grid, x, y);
  const m = inst.occ.mon.get(k);
  if (m && m !== u) return true;
  return isMonster(u) && (inst.occ.hero.get(k) || 0) > 0;
}

/** Plan a path for `u`; the leash vetoes every tile a monster may not stand on. */
function plan(inst, u, gx, gy, avoid) {
  const veto = (x, y) => !leashAllows(inst, u, x, y) || (avoid ? avoid(x, y) : false);
  return astar(inst.grid, u.x, u.y, gx, gy, veto, HUNT_TUNING.pathNodeCap, turnOf(inst, u));
}

/** Is there a way to (gx, gy) for `u` round every monster standing now (occupancy fresh)? */
export function reachable(inst, u, gx, gy) {
  return !!plan(inst, u, gx, gy, (x, y) => blocks(inst, u, x, y));
}

/**
 * Aim `u` at the NEAREST tile `goal(x, y)` accepts that it can reach round every
 * monster standing now (occupancy fresh; grid.bfsTo). Answers that tile (its own
 * when it already stands on one: the goal is cleared) or null, leaving `u` as it was.
 * `veto(x, y)` (optional) refuses more tiles on the way, as the leash does. `slack` (optional) refuses a way more than that many
 * tiles longer than the straight one: a corridor a monster fills is waited out, never walked round the map (as wayRound, below).
 */
export function goToNearest(inst, u, goal, veto, slack) {
  const p = bfsTo(inst.grid, u.x, u.y, goal, (x, y) => blocks(inst, u, x, y) || !leashAllows(inst, u, x, y) || (veto ? veto(x, y) : false), HUNT_TUNING.pathNodeCap, turnOf(inst, u));
  if (!p) return null;
  if (!p.length) { clearGoal(u); return [u.x, u.y]; }
  const end = p[p.length - 1];
  if (p.length > slack && p.length > slack + (plan(inst, u, end[0], end[1]) || p).length) return null;
  u.goal = [end[0], end[1]];
  u.path = p;
  return u.goal;
}

/**
 * Every tile `u` can reach within `steps` moves round every monster standing now (occupancy fresh),
 * `veto(x, y)` refusing more (grid.bfsWithin): { tiles: [[x, y, moves], …] fewest moves first, pathTo(x, y) }.
 */
export function reachWithin(inst, u, steps, veto) {
  return bfsWithin(inst.grid, u.x, u.y, steps, (x, y) => blocks(inst, u, x, y) || !leashAllows(inst, u, x, y) || (veto ? veto(x, y) : false), turnOf(inst, u));
}

/** THE WAY ROUND (pull-cycle.js travel): aim `u` at (gx, gy) round every monster standing when that is at most `slack` steps longer than
    the plain way, else the plain way (a pack closing a corridor is met, never walked round the map). The same goal keeps its path (MV-01). */
export function wayRound(inst, u, gx, gy, slack) {
  if (u.goal && u.goal[0] === gx && u.goal[1] === gy && (u.path.length || (u.x === gx && u.y === gy))) return;
  const plain = plan(inst, u, gx, gy) || [];
  const round = plan(inst, u, gx, gy, (x, y) => blocks(inst, u, x, y));
  u.goal = [gx, gy];
  u.path = round && round.length <= plain.length + slack ? round : plain;
}

/** Unit `u` set down on tile (x, y) in one step, its walk forgotten (drag.js: a pull, a hook). The caller asked that the tile is free and in its area. */
export function setDown(inst, u, x, y) {
  u.x = u.fx = x; u.y = u.fy = y; u.prog = 0;
  clearGoal(u); occupancy(inst);
}

/** Aim `u` at (gx, gy). The same goal keeps its path (MV-01); no path = stand. `avoid(x, y)` (optional) refuses more tiles on the
    way (roles.js: a ranged hero's walk keeps off the tiles beside a monster), at most `slack` steps longer than the plain way: a doorway the
    pack fills is waited out, never walked round the map (2026-12-27: a healer left a Wickstead barn's fight for a walk of 90 tiles). */
export function setGoal(inst, u, gx, gy, avoid = null, slack = Infinity) {
  if (u.goal && u.goal[0] === gx && u.goal[1] === gy && (u.path.length || (u.x === gx && u.y === gy))) return;
  u.goal = [gx, gy];
  u.path = plan(inst, u, gx, gy, avoid) || [];
  if (u.path.length <= slack) return;
  const plain = plan(inst, u, gx, gy) || [];
  if (u.path.length > plain.length + slack) u.path = plain;
}

/** Does somebody else than `u` stand on (x, y), as of the last occupancy()? */
export const takenBy = (inst, u, x, y) => { const k = tileKey(inst.grid, x, y), m = inst.occ.mon.get(k); return (!!m && m !== u) || (inst.occ.hero.get(k) || 0) > 0; };

/** May monster or hero `u` be set down on (x, y): open ground its leash allows. */
export const landable = (inst, u, x, y) => walkable(inst.grid, x, y) && leashAllows(inst, u, x, y);

export function clearGoal(u) {
  u.goal = null;
  u.path = [];
}

/* Try to start the next step of the path. True when a step began. */
function tryNextStep(inst, u, sc) {
  if (!u.path.length) return false;
  const [nx, ny] = u.path[0];
  /* A stale path is dropped, never walked: off the grid, not adjacent, or out of the leash. */
  if (!walkable(inst.grid, nx, ny) || cheb({ x: nx, y: ny }, u) !== 1 || !leashAllows(inst, u, nx, ny)) {
    u.path = [];
    return false;
  }
  if (blocks(inst, u, nx, ny)) {
    u.waitMs += sc.dtMs;
    if (u.waitMs >= HUNT_TUNING.blockedRepathMs && u.goal) {
      const R = HUNT_TUNING.blockedAvoidRadius;
      const p = plan(inst, u, u.goal[0], u.goal[1], (x, y) => cheb({ x, y }, u) <= R && blocks(inst, u, x, y));
      if (p && p.length) u.path = p;
      u.waitMs = 0;
    }
    return false;
  }
  u.waitMs = 0;
  u.path.shift();
  const from = tileKey(inst.grid, u.x, u.y); const to = tileKey(inst.grid, nx, ny);
  if (isMonster(u)) {
    if (inst.occ.mon.get(from) === u) inst.occ.mon.delete(from);
    inst.occ.mon.set(to, u);
  } else {
    const n = (inst.occ.hero.get(from) || 0) - 1;
    if (n > 0) inst.occ.hero.set(from, n); else inst.occ.hero.delete(from);
    inst.occ.hero.set(to, (inst.occ.hero.get(to) || 0) + 1);
  }
  u.dir = dirOf(nx - u.x, ny - u.y);
  u.fx = u.x; u.fy = u.y; u.x = nx; u.y = ny; u.prog = 0;
  sc.track(trackStep(u.id, nx, ny, sc.atMs));
  return true;
}

/** Spend one sub-step of `u`'s travel budget (MV-02). Answers whether it moved. */
export function stepUnit(inst, u, sc) {
  let budget = Math.floor((paceOf(u) * sc.dtMs) / 1000);
  let moved = false;
  for (let guard = 0; guard < 4 && budget > 0; guard++) {
    if (!atRest(u)) {
      const len = stepCost(u.fx, u.fy, u.x, u.y);
      const use = Math.min(len - u.prog, budget);
      u.prog += use; budget -= use; moved = true;
      if (u.prog >= len) { u.fx = u.x; u.fy = u.y; u.prog = 0; }
      continue;
    }
    if (!tryNextStep(inst, u, sc)) break;
  }
  return moved;
}

/** The movement sub-step: every living unit, in id order. */
export function moveAll(inst, sc) {
  occupancy(inst);
  for (const u of inst.world.units) {
    if (!u.alive) continue;
    if (u.repathMs > 0) u.repathMs = Math.max(0, u.repathMs - sc.dtMs);
    /* A goal with no path yet (a reset walk home, a plan that found nothing) is
       planned again, at most once per blockedRepathMs. */
    if (u.goal && !u.path.length && !(u.x === u.goal[0] && u.y === u.goal[1]) && u.repathMs === 0) {
      u.path = plan(inst, u, u.goal[0], u.goal[1]) || [];
      u.repathMs = HUNT_TUNING.blockedRepathMs;
    }
    /* (STUNNED: statuses.js `stuns`) */
    if (u.statuses && hasEffect(u, 'stuns')) continue;
    /* A MONSTER WINDING UP A SPELL stands until it lands (monster-spells.js: it starts only at rest). */
    if (u.cast) continue;
    stepUnit(inst, u, sc);
  }
}

/** The trail sub-step: the leader's tile joins its trail when it changes (MV-08). */
export function recordTrail(inst) {
  const k = leaderOf(inst);
  if (!k) return;
  const t = inst.world.trail;
  const last = t[t.length - 1];
  if (!last || last[0] !== k.x || last[1] !== k.y) {
    t.push([k.x, k.y]);
    if (t.length > HUNT_TUNING.trailLen) t.shift();
  }
}

/**
 * FOLLOW THE LEADER UNTIL A NEW TARGET (spec §3.1 #8, MV-09). Follower i (by
 * id, among the leader's party) aims at the trail tile trailSpacing·i back. A
 * hero holding a target of its own is not a follower this sub-step: roles.js
 * moves it. A follower NEARER the leader than its trail tile, on a tile of its
 * own, waits where it is until the leader is farther from it than that tile: it
 * never walks back down the trail to line up and then forward again (QA
 * 2026-12-06 #5: a Melee DPS that fought ahead of the tank walked three tiles
 * back to its slot after every kill, then turned and followed him on). It waits
 * only inside the regroup's reach: standing past it, the pull cycle waited for the
 * follower and the follower for the leader, until the hunt ended (2026-12-22, a
 * healer eight tiles out on the Slake, its slot nine tiles off round a corner).
 * A TRAIL THAT DOES NOT LEAD TO THE LEADER: a slot is at most trailSpacing·i tiles off along it, so one out of the regroup's
 * reach is on another leader's trail (the tank left mid-hunt and came back in at the entrance). The party stood on those slots, the
 * regroup waited for it, and the hunt ended no_fight (2026-12-23). It walks to the leader himself until it is in reach.
 */
export function followTrail(inst) {
  const k = leaderOf(inst);
  if (!k) return;
  const t = inst.world.trail;
  let i = 0;
  for (const u of inst.world.units) {
    if (!isHero(u) || u === k) continue;
    i++;
    if (!u.alive || Number.isInteger(u.target)) continue;
    const idx = t.length - 1 - i * HUNT_TUNING.trailSpacing;
    /* (no slot yet on a short trail, 2026-12-26: past the leader's reach it walks to him) */
    if (idx < 0 && cheb(u, k) <= HUNT_TUNING.regroupRadius) continue;
    const [tx, ty] = t[Math.max(0, idx)];
    const cut = idx < 0 || cheb({ x: tx, y: ty }, k) > HUNT_TUNING.regroupRadius;
    if (!cut && u.x === tx && u.y === ty) continue;
    if (cheb(u, k) <= HUNT_TUNING.regroupRadius && dist2(u, k) < dist2({ x: tx, y: ty }, k) && !heroHolds(inst, u, u.x, u.y)) { if (u.path.length) clearGoal(u); continue; }
    if (u.repathMs > 0 && u.path.length) continue;
    if (cut) setGoal(inst, u, k.x, k.y); else setGoal(inst, u, tx, ty);
    u.repathMs = HUNT_TUNING.followRepathMs;
  }
}

/** Has another living hero claimed (x, y) as its spot? (RO-07) */
export function spotTaken(inst, hero, x, y) {
  return inst.world.units.some((v) => v !== hero && v.alive && isHero(v) && v.spot && v.spot[0] === x && v.spot[1] === y);
}

/* THE TILE ANOTHER HERO HOLDS (QA 2026-12-06 #4: a Melee DPS walked onto the tile the tank stood on, and the two drew as one sprite
   for seconds at the Glade): the tile it walks to (its goal, a path left), else the tile it stands on. Heroes still pass through
   heroes on the way (Tyler 2026-10-16); only the tile a hero CHOOSES to stop on is nobody else's. */
const heldTile = (v) => (v.goal && v.path.length ? v.goal : [v.x, v.y]);

/** Does another living hero hold (x, y): stand on it, or walk to it? (A claimed spot is spotTaken's.) */
export function heroHolds(inst, hero, x, y) {
  for (const v of inst.world.units) {
    if (v === hero || !v.alive || !isHero(v)) continue;
    const t = heldTile(v);
    if (t[0] === x && t[1] === y) return true;
  }
  return false;
}
/*
 * ONE CLAIM A TILE (lane/ring-dance, HANDOFFS 2026-12-09 "a dance, older than props"). The tile a walker is walking to is its own: no
 * other walker, hero or monster, chooses it to stop on, and the first to choose a tile keeps it. A hero's choices read it in standable,
 * a monster's (its ring slot, its queue tile, a shooter's tile) in roles.js and shooters.js. Before it a monster walking to its target's
 * ring took the nearest free slot by straight line, the Melee hero chasing it took the tile beside it, which was that slot, and arrived
 * first. The monster turned to the slot the hero had just left, the hero followed it there, and the two traded those two tiles for
 * minutes without a blow (the fixture hall's named add, 53,20 and 52,21). Two monsters sent to one slot traded the same way.
 * A monster's walk never binds the hero it comes for: its slot is a tile beside him and moves when he does (a tank planting on open
 * ground steps onto the tiles his own pack walks to, roles.mjs tank-plants-on-open-ground).
 */
const boundFor = (v, u) => (v.goal && v.path.length && !(isMonster(v) && v.target === u.id) ? v.goal : null);
/** Is (x, y) the tile another living unit (`u` aside), hero or monster, is walking to, as a claim on `u`? */
export function walkedTo(inst, u, x, y) {
  for (const v of inst.world.units) {
    if (v === u || !v.alive) continue;
    const b = boundFor(v, u);
    if (b && b[0] === x && b[1] === y) return true;
  }
  return false;
}
/* a tile another living hero has claimed, stands on or walks to, or a monster walks to */
const taken = (inst, hero, x, y) => spotTaken(inst, hero, x, y) || heroHolds(inst, hero, x, y) || walkedTo(inst, hero, x, y);

/* THE TILES THE OTHER LIVING UNITS HOLD (taken's list: the heroes' spots, the tiles they stand on or walk to, the tiles monsters walk to),
   read once for a whole tile search: candidateTiles asks standable of up to (2r + 1)^2 tiles, and spotTaken walked every unit for each
   (lane/r-engine-profile: a tenth of a party's engine time). Nothing a search asks moves a spot or a unit, so the answer is taken's. */
function claimsOf(inst, hero) {
  const out = [];
  for (const v of inst.world.units) if (v.alive && isMonster(v) && boundFor(v, hero)) out.push(v.goal);
  for (const v of inst.world.units) if (v !== hero && v.alive && isHero(v) && v.spot) out.push(v.spot);
  for (const v of inst.world.units) if (v !== hero && v.alive && isHero(v)) out.push(heldTile(v));
  return out;
}
const claimed = (claims, x, y) => { for (const s of claims) if (s[0] === x && s[1] === y) return true; return false; };

/**
 * May `hero` choose (x, y) to stand on while fighting pocket `pocket`? Walkable,
 * no monster on it, INSIDE THE PACK AREA (the hard filter of spec §3.1 #9 —
 * nothing deals damage from outside the leash), nobody else's spot, no tile
 * another hero stands on or walks to and no tile a monster walks to (`claims`:
 * the other units' as claimsOf read them, else taken asks).
 */
export function standable(inst, hero, pocket, x, y, claims = null) {
  if (!inst.occ) occupancy(inst);
  if (inst.ground.arena === true && stacked(inst, hero, x, y)) return false;
  return walkable(inst.grid, x, y) && !inst.occ.mon.has(tileKey(inst.grid, x, y))
    && inArea(inst, pocket, x, y) && !(claims ? claimed(claims, x, y) : taken(inst, hero, x, y));
}

/* AN ARENA'S HEROES STAND APART: none chooses a tile right above or below one another hero stands on or walks to, so no name or Health bar is
   drawn over another hero (2026-12-26: six of eight stood in one column). Eight heroes always leave a tile free beside a target. */
function stacked(inst, hero, x, y) {
  return inst.world.units.some((v) => { if (v === hero || !v.alive) return false; const t = heldTile(v); return t[0] === x && Math.abs(t[1] - y) === 1; });
}

/**
 * Every standable tile within Chebyshev r of (cx, cy), in scan order: the only kite / spot candidates.
 * `keep(x, y)`, when given, is the caller's own pure test of a tile, asked first: a tile it refuses is not a
 * candidate, so a caller that would refuse it anyway (roles.js rangedPos: off its distance band) skips the
 * standable test of most of the square, and the list is exactly the old one filtered by `keep`.
 */
export function candidateTiles(inst, hero, pocket, cx, cy, r, keep = null) {
  const claims = claimsOf(inst, hero), turn = turnOf(inst, hero);
  const out = [];
  for (let j = 0 - r; j <= r; j++) {
    for (let i = 0 - r; i <= r; i++) {
      const x = cx + (turn & 1 ? 0 - i : i), y = cy + (turn & 2 ? 0 - j : j);
      if ((!keep || keep(x, y)) && standable(inst, hero, pocket, x, y, claims)) out.push([x, y]);
    }
  }
  return out;
}

/**
 * THE RANGED SPOT (spec §3.1 #10, RO-07/08). roles.js scores the candidates
 * (lower is better) and passes:
 *   { pocket, best: [x, y] | null, bestScore, curScore, hysteresis, valid(x, y) }
 * A held spot that stays valid (roles' band / line of sight / no adjacent
 * monster, plus `standable`) is KEPT while the hero walks to it — never
 * re-picked en route — and, once there, given up only for a tile that scores
 * better by at least `hysteresis`. Answers the spot now held (or null).
 */
export function chooseSpot(inst, hero, pick) {
  const cur = hero.spot;
  const holds = !!cur && standable(inst, hero, pick.pocket, cur[0], cur[1]) && pick.valid(cur[0], cur[1]);
  if (holds) {
    const enRoute = hero.x !== cur[0] || hero.y !== cur[1];
    if (enRoute || !pick.best || pick.bestScore + pick.hysteresis > pick.curScore) {
      if (enRoute) setGoal(inst, hero, cur[0], cur[1]);
      return cur;
    }
  }
  const b = pick.best;
  if (!b || !standable(inst, hero, pick.pocket, b[0], b[1]) || !pick.valid(b[0], b[1])) {
    if (!holds) hero.spot = null;
    return hero.spot;
  }
  hero.spot = [b[0], b[1]];
  setGoal(inst, hero, b[0], b[1]);
  return hero.spot;
}
