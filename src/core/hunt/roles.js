// ============================================================
// src/core/hunt/roles.js — PER-ROLE POSITIONING (spec §3.2 #2-10; parity RO-01..19)
//
// Where every unit WANTS to stand in a fight. This file only sets goals
// (movement.setGoal / clearGoal / chooseSpot); movement.js takes every step.
//
//   monsters   surround their target, nearest first; extras queue on ring 2 (RO-02); a SHOOTER stands where it can shoot
//              its target instead and takes no slot (shooters.js)
//   tank       holds with a monster on him, on open ground (a step or two off a wall
//              while a full box walks in); else steps toward the nearest (RO-01)
//   Melee DPS  a free slot by the tank's target; never pulls or holds (RO-03)
//   ranged     a claimed spot at its distance from its OWN target (RO-04..08); at distance 1 a tile beside it (closeQuarters)
//   healer     as any ranged hero, on a tile it can also reach the pull leader from (KEEPS THE LEADER IN REACH, below)
//   kiters     chase off AND distance > 1 (RO-09): step off a monster in melee, away
//              from the pack, close in when nothing is in range (RO-10..13)
//   STOP TO SHOOT (Coordinator 2026-12-06, the combat-movement QA: Tyler, "some of the movements of the characters in combat don't
//              make sense"): a ranged hero in range of its target stands and shoots. It moves only to regain its range or to step
//              off a monster in melee with it, walks that move to its end (its claimed spot) unless the spot goes bad, and stops
//              again. A pinning monster still holds it where it was caught (the close, below)
//   ONE HERO A TILE: the tile a hero chooses to stop on is no other hero's (movement.js standable); heroes still walk through heroes
//   a MARK     (a monster's spell winding up, marks.js; the area-spells design: "melee hold, ranged step off"): a
//              ranged hero or a caster never picks a marked tile to stand on and steps off one it stands on or walks to,
//              if it can (stepOff); every Melee hero, the tank too, holds its tile and takes it. A group strike marks no
//              ground, so nobody moves for it
//
// The hero's settings (role, distance, chase, target mode) are persisted on its
// unit: the settle writes them when the hero joins and at every boundary, the
// character's own settings over its role's defaults for the party standing in
// the world then (settingsOf); a window never reads them from elsewhere.
//
// PURE ESM, dual-runtime. No DOM, no clock, no Math.random.
// ============================================================

import { HUNT_ROLES, heldDistance, ROLE_ORDER, SPOT, KITE, SURROUND, AI_REPATH_MS, OPEN_GROUND, BOSS_FRONT } from '../../data/hunt-roles.js';
import { ROLE_DEFAULTS, HERO_DISTANCE, DEFAULT_TARGET_MODE } from '../../data/rule-subjects.js';
import { MONSTERS } from '../../data/monsters.js';
import { pullRows } from '../../data/hunt-grounds.js';
import { walkable, cheb, dist2, los, ringFree, tileKey } from './grid.js';
import { inArea } from './leash.js';
import { wayRound, atRest, unitById, leaderOf, leaderFor, setGoal, clearGoal, candidateTiles, chooseSpot, standable, goToNearest, reachWithin, heroHolds, walkedTo } from './movement.js';
import { roleOf, engaged, inRange, pickTargets } from './targeting.js';
import { standByTank } from './group-up.js';
import { backUp, helpFor, keepsTo, strayCost } from './help.js';
import { anyMark, markedAt } from './marks.js';
import { foesOf, engagedMonstersOf, livingHeroesOf } from './unit-index.js';
import { sideOf, isHero, isAlly, isPlaced, turnOf } from './sides.js';
import { rangeOf, placeShooter } from './shooters.js';
import { runAway, runs } from './lasting-ultimates.js';
import { pinsOf, closeHolds, rowOf } from './monster-roles.js';

/* role/dist/chase/tmode: the hero's settings. queued: a monster with no surround slot.
   aiMs: ms until the unit re-picks its goal. */
export const PERSISTED = Object.freeze({
  unit: Object.freeze([['role', 'str'], ['dist', 'int'], ['chase', 'bool'], ['tmode', 'str'], ['queued', 'bool'], ['aiMs', 'int']]),
  world: Object.freeze([]),
  pack: Object.freeze([]),
});

/** KITING = chase off AND distance > 1; distance 1 with chase off holds (spec §3.2 #5, RO-09). */
export const kites = (u) => !u.chase && u.dist > 1;

/** Does hero `h`, no tank, stand in front now: a role that `leads` (hunt-roles.js), pulling for a party with no tank. */
export const standsFront = (inst, h) => { const r = roleOf(h); return !!r && r.leads === true && (isPlaced(h) ? leaderFor(inst, h) === h : inst.world.leader === h.id); };

/** The pull leader: the first hero by role order, ties by id (spec §3.2 #3). Null with no hero that has a role. */
export function pickLeader(units) {
  let best = null; let rank = Infinity;
  for (const u of units) {
    const r = isHero(u) ? ROLE_ORDER.indexOf(u.role) : -1;
    if (r >= 0 && (r < rank || (r === rank && u.id < best.id))) { best = u; rank = r; }
  }
  return best ? best.id : null;
}

/**
 * A hero's default settings for its role in this party (RO-15). A party with no
 * Melee hero kites: its ranged heroes start with chase off (RO-14). A party of one
 * has no leader to follow, so "follow" becomes the default mode.
 */
export function defaultSettings(role, partyRoles) {
  const d = ROLE_DEFAULTS[role];
  if (!d || !HUNT_ROLES[role]) throw new Error('roles: no defaults for role ' + role);
  /* (an off-tank in front is a front: its party stands and shoots) */
  const noMelee = !partyRoles.some((r) => HUNT_ROLES[r] && (HUNT_ROLES[r].melee || HUNT_ROLES[r].leads));
  const dist = Math.min(HERO_DISTANCE.max, Math.max(HERO_DISTANCE.min, d.dist));
  return {
    dist,
    chase: HUNT_ROLES[role].melee ? d.chase : (noMelee ? false : d.chase),
    tmode: partyRoles.length === 1 && d.tmode === 'follow' ? DEFAULT_TARGET_MODE : d.tmode,
    stance: d.stance,
  };
}

/**
 * THE SETTINGS A HERO FIGHTS WITH NOW: its own picks (`own`, hunt-spawn.js heroSetup `settings`: only the keys the player
 * set) over its role's defaults for the party STANDING IN THE WORLD at this instant (`partyRoles`: every hero with a unit
 * whose hunt has not ended, itself included). The engine asks it at every boundary (combat-sim.js syncUnit) and when a hero
 * joins (hunt-spawn.js heroUnit), so a partner's end or arrival moves a default at that very boundary, the same however the
 * settles are cut (KNOWN-F1, 2026-11-18: the read once froze the party it saw, so a survivor's defaults moved at whichever
 * settle came after its partner's end).
 */
export function settingsOf(role, own, partyRoles) {
  const s = defaultSettings(role, partyRoles.length ? partyRoles : [role]);
  if (own && typeof own === 'object') for (const k of SETTING_KEYS) if (own[k] !== undefined && own[k] !== null) s[k] = own[k];
  /* a Distance saved with a Bow never holds a melee weapon out of its own reach (hunt-roles.js heldDistance) */
  s.dist = heldDistance(role, s.dist);
  return s;
}
/** Does an off-tank of `role` with its own picks `own` step up beside the tank (group-up.js GU-3)? At Distance 1 and at its role's own number, which the screen shows
    picked or not; any other Distance, or the back row, is the player's and keeps it where it is. */
export const nearTankOf = (role, own) => !own || (own.row !== 'back' && [undefined, null, 1, ROLE_DEFAULTS[role] && ROLE_DEFAULTS[role].dist].includes(own.dist));
const SETTING_KEYS = Object.freeze(['dist', 'chase', 'tmode', 'stance']);

const occupiedBy = (inst, x, y) => {
  const k = tileKey(inst.grid, x, y);
  return { mon: inst.occ.mon.get(k) || null, heroes: inst.occ.hero.get(k) || 0 };
};
const meanOf = (mons) => [mons.reduce((a, m) => a + m.x, 0) / mons.length, mons.reduce((a, m) => a + m.y, 0) / mons.length];
const nearestTo = (list, u) => list.slice().sort((a, b) => dist2(a, u) - dist2(b, u) || a.id - b.id)[0] || null;

/* ── MONSTERS (RO-02) ─────────────────────────────────────── */

/* May a monster of `pocket` stand at (tx + dx, ty + dy) and hit (tx, ty)? Walkable, no corner cut, inside
   its pack area: the ground's half of a surround slot, whoever stands there now. The ONE definition the
   surround and the tank's open ground (roomAt) both read. */
function hitsFrom(inst, pocket, tx, ty, dx, dy) {
  const x = tx + dx; const y = ty + dy;
  if (!walkable(inst.grid, x, y)) return false;
  if (dx && dy && (!walkable(inst.grid, tx + dx, ty) || !walkable(inst.grid, tx, ty + dy))) return false;
  return inArea(inst, pocket, x, y);
}

/* The 8 neighbours, in the order a box's slots are numbered (bit i of a slot mask). */
const AROUND = Object.freeze([[0, -1], [1, 0], [0, 1], [-1, 0], [1, -1], [1, 1], [-1, 1], [-1, -1]]);
const bits = (n) => { let c = 0; for (let v = n; v; v &= v - 1) c++; return c; };

/**
 * THE ROOM ROUND (x, y) for a pack of `pocket`: how full a box the pack can make round a tank on it.
 * A slot counts (hitsFrom) only if a monster can step into it from OUTSIDE the box; the tiles outside
 * the box, within OPEN_GROUND.wayRound of it, inside the pack area, fall into the stretches of ground a
 * monster can walk between without crossing the box (a wall that cuts the ring two away, a corridor
 * mouth, splits them). A pack walks in from one side, so the box it can fill is the slots ONE stretch
 * feeds: room = BOX_ROOM x the most slots one stretch feeds + the slots any stretch feeds. Terrain and
 * the leash only (no unit), so it is the same tile's same number every time it is asked. Full: ROOM_MAX.
 * (Measured on the Sewer's slime room, density 8: a tank on the corridor mouth has eight slots, but the
 * walls cut its ring in two and the pack, walking in from the south-west, filled five: room 5.)
 */
const BOX_ROOM = 16;
/** A full box's room: every one of the eight slots fed by one stretch of ground. */
export const ROOM_MAX = 8 * BOX_ROOM + 8;
export function roomAt(inst, pocket, x, y) {
  const g = inst.grid;
  const R = OPEN_GROUND.wayRound; const W = 2 * R + 1;
  const label = new Int16Array(W * W);   // 0 unseen, else 1 + the stretch's index
  const idx = (ax, ay) => (ay - y + R) * W + (ax - x + R);
  /* a tile of the ground round the box: in the window, off the box, walkable, inside the pack area */
  const outside = (ax, ay) => { const r = Math.max(Math.abs(ax - x), Math.abs(ay - y)); return r >= 2 && r <= R && walkable(g, ax, ay) && inArea(inst, pocket, ax, ay); };
  const legal = (ax, ay, dx, dy) => !(dx && dy) || (walkable(g, ax + dx, ay) && walkable(g, ax, ay + dy));
  const feeds = [];
  const flood = (fx, fy) => {
    const id = feeds.push(0);
    label[idx(fx, fy)] = id;
    const q = [fx, fy];
    for (let h = 0; h < q.length; h += 2) {
      const ax = q[h]; const ay = q[h + 1];
      for (const [dx, dy] of AROUND) {
        const nx = ax + dx; const ny = ay + dy;
        if (!outside(nx, ny) || label[idx(nx, ny)] || !legal(ax, ay, dx, dy)) continue;
        label[idx(nx, ny)] = id;
        q.push(nx, ny);
      }
    }
    return id;
  };
  let any = 0;
  AROUND.forEach(([dx, dy], i) => {
    if (!hitsFrom(inst, pocket, x, y, dx, dy)) return;
    const sx = x + dx; const sy = y + dy;
    for (const [ex, ey] of AROUND) {
      const fx = sx + ex; const fy = sy + ey;
      if (!outside(fx, fy) || !legal(sx, sy, ex, ey)) continue;
      const id = label[idx(fx, fy)] || flood(fx, fy);
      feeds[id - 1] |= 1 << i;
      any |= 1 << i;
    }
  });
  return BOX_ROOM * feeds.reduce((m, f) => Math.max(m, bits(f)), 0) + bits(any);
}

/* The free tile next to `t` nearest `m`: walkable, in m's pack area, nobody on it, nobody walking to it (movement.js ONE CLAIM A
   TILE: a hero's walk to it, another monster's slot), no slot already handed out, no corner cut. */
function surroundSlot(inst, m, t, taken) {
  let best = null; let bd = Infinity;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const x = t.x + dx; const y = t.y + dy;
      if ((!dx && !dy) || taken.has(tileKey(inst.grid, x, y)) || !hitsFrom(inst, m.pocket, t.x, t.y, dx, dy)) continue;
      const o = occupiedBy(inst, x, y);
      if ((o.mon && o.mon !== m) || o.heroes || walkedTo(inst, m, x, y)) continue;
      const d = dist2({ x, y }, m);
      if (d < bd) { bd = d; best = [x, y]; }
    }
  }
  return best;
}

function positionMonsters(inst, sc) {
  const taken = new Set();
  /* (the monsters' own AI, by kind: unit-index.js) */
  const mons = engagedMonstersOf(inst).map((m) => [m, unitById(inst, m.target)]).filter(([, t]) => t && t.alive)
    .sort(([a, ta], [b, tb]) => dist2(a, ta) - dist2(b, tb) || a.id - b.id);
  for (const [m, t] of mons) {
    /* (one running from the party, Short Fuse: lasting-ultimates.js) */
    if (runs(m)) { runAway(inst, m, SURROUND.repathMs); continue; }
    /* A SHOOTER takes no slot: it stands where it can shoot (shooters.js) */
    if (rangeOf(inst, m)) { placeShooter(inst, m, t); continue; }
    if (cheb(m, t) <= 1 && atRest(m)) { taken.add(tileKey(inst.grid, m.x, m.y)); clearGoal(m); m.queued = false; continue; }
    if (m.aiMs > 0 && m.path.length) continue;
    m.aiMs = SURROUND.repathMs;
    const slot = surroundSlot(inst, m, t, taken);
    if (slot) { taken.add(tileKey(inst.grid, slot[0], slot[1])); setGoal(inst, m, slot[0], slot[1]); m.queued = false; continue; }
    m.queued = true;
    const q = ringFree(inst.grid, t, SURROUND.queueRing, m, (x, y) => {
      const o = occupiedBy(inst, x, y);
      return (o.mon && o.mon !== m) || o.heroes > 0 || walkedTo(inst, m, x, y) || !inArea(inst, m.pocket, x, y);
    });
    if (q) setGoal(inst, m, q[0], q[1]);
  }
}

/* ── HEROES ───────────────────────────────────────────────── */

/* The tank (RO-01): a monster on him → hold, on open ground (plantOpen); none, chase on, and
   the nearest farther than dist + 1.5 → step to a free tile beside it. The monsters come to him. */
function tankPos(inst, h, mons) {
  if (kites(h)) { h.spot = null; keepDistance(inst, h, mons); return; }
  if (!h.chase) { h.spot = null; clearGoal(h); return; }
  /* A tank no monster is on (a second tank: the pack is on the other one) walks to its own target
     like any melee, whatever else stands beside it on the way. The hold below is for the tank the
     pack walks to; without this a second tank within dist + 1.5 of the fight never moved and hit
     only what wandered next to it (live v0.2.20, ~30% of the leader's blows). */
  /* (a SHOOTER on him never comes to his box: shooters.js. With only shooters on him he walks out to them) */
  const onMe = mons.filter((m) => m.target === h.id && !rangeOf(inst, m));
  if (!onMe.length) { h.spot = null; closeIn(inst, h, unitById(inst, h.target) || nearestTo(mons, h)); return; }
  const near = nearestTo(mons, h);
  const zone = (2 * h.dist + 3) * (2 * h.dist + 3);
  if (plantOpen(inst, h, onMe, near, zone)) return;
  if (mons.some((m) => cheb(m, h) <= 1)) { clearGoal(h); return; }
  if (4 * dist2(near, h) <= zone || h.aiMs > 0) return;
  h.aiMs = AI_REPATH_MS.melee;
  h.spot = null;   // walking out to meet the pack gives up the open ground he claimed
  const t = ringFree(inst.grid, near, 1, h, (x, y) => !standable(inst, h, near.pocket, x, y), turnOf(inst, h));
  if (t) setGoal(inst, h, t[0], t[1]);
}

/*
 * THE OPEN GROUND (Tyler + Andy 2026-10-25: "fix pathing so that the tank doesn't stand next to the wall.
 * During an 8 box it ruins the whole point"). A full box is eight monsters on the eight tiles round the
 * tank, so his area blows and Challenge reach them all; with his back to a wall, a corner or the pack
 * area's edge only three to seven tiles take a monster and the rest queue out of reach. Before 2026-10-25
 * the tank planted wherever the pull left him: within pullDist of the pack's centre, or on the ring's edge
 * of a full box (pull-cycle.js travel), whatever stood beside that tile.
 *
 * While his pack is still walking in (one of the monsters on him is not beside him) and more of it than his
 * box can take (roomAt: the slots one stretch of ground round him can feed), he looks at every tile he can reach within
 * OPEN_GROUND.steps moves round the monsters standing now, inside the pack area (never out of it: that
 * resets the pack), standable, and close enough to the nearest monster that he would hold there rather than
 * walk out to meet it (the hold zone, dist + 1.5, so the walk-out below never undoes the step). The tile with
 * the most room wins, ties to the fewest moves, then breadth-first order; only a tile with STRICTLY more room
 * than his own, so he never walks into worse ground and every step he takes leaves him with more room (at
 * most a few per pull, never back and forth). The tile is his claimed SPOT (movement.js: no other hero
 * claims it) until he stands on it, a monster takes it or the fight ends. Chase off holds where he stands
 * and a kiting tank keeps its distance, as before. Answers true while he walks to it.
 */
function plantOpen(inst, h, onMe, near, zone) {
  if (!onMe.length) return false;
  const pocket = onMe[0].pocket;
  const coming = onMe.some((m) => cheb(m, h) > 1);
  const s = h.spot;
  const walking = !!s && (s[0] !== h.x || s[1] !== h.y);
  /* Planted (his spot is his own tile): he looks again only every AI_REPATH_MS.melee, with the pack on him. */
  if (!walking && (!coming || (s && (h.aiMs > 0 || !onMe.some((m) => cheb(m, h) <= 1))))) return false;
  if (s && !walking) h.aiMs = AI_REPATH_MS.melee;
  const here = roomAt(inst, pocket, h.x, h.y);
  /* he needs room while the pack walks in and more of it is on him than his box takes */
  const needs = coming && here < ROOM_MAX && onMe.length > Math.floor(here / BOX_ROOM);
  if (walking) {
    const next = h.path[0];
    if (needs && standable(inst, h, pocket, s[0], s[1]) && roomAt(inst, pocket, s[0], s[1]) > here && (!next || inArea(inst, pocket, next[0], next[1]))) {
      if (!h.goal || h.goal[0] !== s[0] || h.goal[1] !== s[1]) setGoal(inst, h, s[0], s[1]);
      return true;
    }
    clearGoal(h);
  }
  let best = null; let room = here;
  if (needs) {
    const reach = reachWithin(inst, h, OPEN_GROUND.steps, (x, y) => !inArea(inst, pocket, x, y));
    for (const [x, y] of reach.tiles) {
      if (4 * dist2({ x, y }, near) > zone || !standable(inst, h, pocket, x, y)) continue;
      const r = roomAt(inst, pocket, x, y);
      if (r > room) { room = r; best = [x, y, reach.pathTo(x, y)]; }
    }
  }
  if (!best) { h.spot = [h.x, h.y]; return false; }
  h.spot = [best[0], best[1]];
  h.goal = [best[0], best[1]];
  h.path = best[2];
  return true;
}

/* Melee DPS (RO-03): beside its own mark (targeting.js; its default Target, "follow", is the
   leader's target), never the puller. */
/*
 * HE WALKS ON IN (2026-12-27): a pack spread round its room (grounds/shape.js spreadOut) sees the hero in front at the door. Fought there, his archers and
 * mage stood out in the tunnel, and the pack turned on whoever was inside. So he goes on to the room's open ground while the pack runs at him, round the
 * ones that step in his way, until there is no short way or one of them falls. Never with a boss who is met from the south (boss-front).
 */
const WALK_ON = 6;
export function walksOn(inst, h) {
  if (h.id !== inst.world.leader || !h.goal || !h.path.length || kites(h)) return false;
  const i = inst.ground.pockets.findIndex((pk, n) => pk.spread === true && inst.world.packs[n].aggro && cheb({ x: h.goal[0], y: h.goal[1] }, { x: pk.pull[0], y: pk.pull[1] }) <= 2);
  if (i < 0) return false;
  const mons = engagedMonstersOf(inst).filter((m) => m.pocket === i);
  if (mons.length !== pullRows(inst.ground, i, inst.world.density).length || mons.some((m) => metInFront(inst, m))) return false;
  const shut = () => mons.some((m) => m.x === h.path[0][0] && m.y === h.path[0][1]);
  if (!shut()) return true;
  if (!atRest(h)) return false;
  const [x, y] = h.goal;
  clearGoal(h);
  wayRound(inst, h, x, y, WALK_ON);
  return h.path.length > 0 && h.path.length <= WALK_ON && !shut();
}

function meleePos(inst, h, mons) {
  if (kites(h)) { keepDistance(inst, h, mons); return; }
  if (!h.chase) { clearGoal(h); return; }
  closeIn(inst, h, unitById(inst, h.target));
}

/*
 * A BOSS IS FOUGHT FROM THE FRONT (owner 2026-12-25; tests/hunt-core/boss-front.mjs). Alone with him, the hero he is after walks at most BOSS_FRONT.step
 * steps, never leaving his side, to a free corner south of him, so he faces the player. Another Melee hero beside him comes out from behind him and stays
 * within a tile of that one: his swing and his marks still reach both, so a boss with no pack (called, Clan, World) is as hard as he was. With his pack up
 * nobody moves for it. True while it walks. metInFront: not a boss with helpers still to call into a pack (the far one would strike a shooter: Captain
 * Hask), nor in a hall, whose boss faces south already.
 */
export const metInFront = (inst, m) => {
  const row = (inst.monsters || MONSTERS)[m.kind];
  if (!row || row.boss !== true || inst.ground.hall) return false;
  const line = row.phases && row.phases.addsPm > 0 ? row.phases.addsPm : 0;
  return !line || m.hp * 1000 <= m.maxHp * line || inst.ground.pockets[m.pocket].spawns.length === 1;
};
const corner = (b, x, y) => y === b.y + 1 && Math.abs(x - b.x) === 1;
const aloneBoss = (inst, mons) => (mons.length === 1 && metInFront(inst, mons[0]) ? mons[0] : null);
function stepToFront(inst, h, mons) {
  const b = aloneBoss(inst, mons);
  if (!b || cheb(h, b) > 1) return false;
  const f = unitById(inst, b.target);
  const good = !f || f === h ? (x, y) => corner(b, x, y) : (x, y) => y >= b.y && (x !== b.x || y !== b.y) && cheb({ x, y }, f) <= 1;
  if (h.goal && h.path.length && good(h.goal[0], h.goal[1])) return true;
  if (good(h.x, h.y) || !atRest(h) || h.aiMs > 0) return false;
  h.aiMs = AI_REPATH_MS.melee;
  const way = reachWithin(inst, h, BOSS_FRONT.step, (x, y) => cheb({ x, y }, b) > 1);
  const to = way.tiles.find(([x, y]) => good(x, y) && standable(inst, h, b.pocket, x, y));
  if (!to) return false;
  h.spot = null; h.goal = [to[0], to[1]]; h.path = way.pathTo(to[0], to[1]);
  return true;
}

/*
 * THE WALK EVERY MELEE HERO TAKES TO ITS MARK (Tyler 2026-10-16: heroes pass through
 * heroes, a footprint is one tile). The nearest free tile beside `tgt` it can REACH
 * round the monsters standing now; when the mark has none, the nearest tile beside
 * any other engaged monster it can reach, and that monster (the first in its own
 * Target order the tile touches) becomes its target; when nothing is reachable, the
 * mark's queue ring. Re-aimed every AI_REPATH_MS.melee, and at once on a new target
 * (targeting.js zeroes aiMs). Before 2026-10-21 it walked to the nearest free tile
 * by straight-line distance, reachable or not, and a hero whose tile sat behind the
 * pack (a diagonal past a corner, the far side after a kill) stood still all pull.
 * A way more than SURROUND.wayRound tiles longer than the straight one is no way (2026-12-23): with a monster
 * in the Catacombs' corridor for a moment a hero set out on a lap of 120 tiles, turned back when it moved on,
 * and went to and fro without a blow.
 */
function closeIn(inst, h, tgt) {
  if (!tgt) return;
  /* beside it on a tile of its own, it stands; a tile another hero holds it leaves at its next re-aim (QA 2026-12-06 #4: the Melee DPS
     stood on the tank's tile, the two drawn as one sprite) */
  if (cheb(h, tgt) <= 1 && atRest(h) && !heroHolds(inst, h, h.x, h.y)) { clearGoal(h); return; }
  if (h.aiMs > 0) return;
  h.aiMs = AI_REPATH_MS.melee;
  const beside = (list) => (x, y) => list.some((m) => cheb(m, { x, y }) <= 1 && (m.x !== x || m.y !== y) && standable(inst, h, m.pocket, x, y));
  if (goToNearest(inst, h, beside([tgt]), null, SURROUND.wayRound)) return;
  const others = pickTargets(inst, h).filter((m) => m !== tgt);
  const at = others.length ? goToNearest(inst, h, beside(others), null, SURROUND.wayRound) : null;
  if (at) {
    const m = others.find((o) => cheb(o, { x: at[0], y: at[1] }) <= 1);
    if (m) h.target = m.id;
    return;
  }
  const q = ringFree(inst.grid, tgt, SURROUND.queueRing, h, (x, y) => !standable(inst, h, tgt.pocket, x, y));
  if (q) setGoal(inst, h, q[0], q[1]);
}

/*
 * IS (x, y) BESIDE ONE OF `mons` (Chebyshev 1, its own tile included), for many tiles round `c`? The answer
 * `mons.some((m) => cheb(m, { x, y }) <= 1)` gives, with the monsters too far from `c` set aside once: a tile within `r` of `c`
 * has every monster beside it within r + 1 of `c` (Chebyshev distance is a metric), so for such a tile the near list's answer
 * is the whole list's; a tile farther out asks the whole list. rangedPos asked every living monster on the ground (six packs
 * at density 8) of every candidate, each sub-step a monster stands beside a ranged hero (lane/r-engine-profile).
 */
function besideNear(mons, c, r) {
  const near = mons.filter((m) => cheb(m, c) <= r + 1);
  return (x, y) => {
    for (const m of (Math.max(Math.abs(x - c.x), Math.abs(y - c.y)) <= r ? near : mons)) if (Math.abs(m.x - x) <= 1 && Math.abs(m.y - y) <= 1) return true;
    return false;
  };
}

/* A ranged hero's distance d from its target must lie in [want - below, want + above] (tenths). */
function inBand(d2, want) {
  const lo = want * 10 - SPOT.bandBelowTenths; const hi = want * 10 + SPOT.bandAboveTenths;
  return 100 * d2 >= Math.max(0, lo) * Math.max(0, lo) && 100 * d2 <= hi * hi;
}

/* HELD IN MELEE: a monster beside hero `h` has it as its target (`by`: only a monster it accepts). It is in contact, as a Melee hero is. */
const heldInMelee = (h, mons, by) => mons.some((m) => m.target === h.id && cheb(m, h) <= 1 && (!by || by(m)));

/* IS A HERO UP IN THE FRONT ROW? Both rules of 2026-12-23 below (the leader kept in reach, the way round his ring) are for a party whose front
   holds the pack. With nobody in front the pack catches whom it reaches (THE CLOSE), and three Mages and a healer must not walk clear of it
   (tests/lineup-v4.mjs V4-3: they out-earned every party with a front on two grounds). */
const fronted = (inst, h) => livingHeroesOf(inst).some((x) => rowOf(x) === 'front' && isAlly(x, h));

/*
 * KEEPS THE LEADER IN REACH (2026-12-23, the outside combat review section 3.4). A healer chose its tile by the monster it attacks alone, so
 * it could stop to shoot with a wall between it and the tank and cast no heal on him for the whole pull. Which tile it first shot from
 * came from its place on the leader's trail (movement.js followTrail, unit id order), so the same four heroes earned a quarter less Level XP
 * at Mosslight Glade in the eight seat orders that walk the healer between the other two: the tank was out of its sight 32% of the fight,
 * Greater Mend landed half as often and the party held 70 steps shallower.
 * A role that `tends` (hunt-roles.js) stands where it can shoot its target AND reach the pull leader (its range, in sight: abilities.js
 * inReach, the rule its heals land by). With no such tile it stands and shoots, as before. Answers a test of a tile, or null: no such
 * role, the leader itself, a leader down, nobody in front.
 */
function leaderInReach(inst, h) {
  const row = roleOf(h);
  const k = row.tends && fronted(inst, h) ? leaderFor(inst, h) : null;
  if (!k || k === h || !k.alive) return null;
  return (x, y) => dist2({ x, y }, k) <= row.range * row.range && los(inst.grid, { x, y }, k);
}

/* Ranged (RO-04..08): a spot at `dist` from its OWN target, claimed once, held with hysteresis.
   THE CLOSE (12-targets 8.9.1): held in melee by a role that pins (monster-roles.js pinsOf: a brute, a swarm, a warder, on the scale), it
   fights where it was caught, as under a mark (stepOff): it gives up its spot and walks to no other. A stalker it walks clear of, as before.
   A Ranger hunting alone slips it (monster-roles.js closeHolds, data CLOSE): it walks clear of a brute as of a stalker. */
function rangedPos(inst, h, mons, marked) {
  if (heldInMelee(h, mons, (m) => pinsOf(inst, m)) && closeHolds(inst, h)) { clearGoal(h); h.spot = null; return; }
  if (!Number.isInteger(h.target)) return;
  if (kites(h)) { keepDistance(inst, h, mons, marked); return; }
  if (!h.chase) { clearGoal(h); return; }
  const tgt = unitById(inst, h.target);
  if (!tgt) return;
  const want = h.dist;
  const living = foesOf(inst, sideOf(h));
  if (h.dist === 1) { closeQuarters(inst, h, tgt, marked); return; }
  /* (an enemy that hunts it: it backs up to its front, never off into a corner alone: help.js) */
  const home = keepsTo(inst, h);
  if (home && backUp(inst, h, home, tgt.pocket, (x, y) => !(marked && marked(x, y)) && !living.some((m) => m.target !== h.id && cheb(m, { x, y }) <= 1))) return;
  /* STOP TO SHOOT: not walking to a spot, its target in range and no farther than its band's far edge, no monster beside it, no
     mark under it and the tile its own, it stands there and claims the tile. A target come nearer moves it no more (only a monster
     beside it does): its band is where it walks to, never a reason to walk (QA 2026-12-06 #5: a follower backed off at every pull and
     walked back as the pack ran to the tank). One that tends the leader and can't reach him from there looks, once a re-aim, for a tile
     it can. */
  const far = want * 10 + SPOT.bandAboveTenths;
  const shoots = !walkingToSpot(h) && inRange(inst, h, tgt) && 100 * dist2(h, tgt) <= far * far && !living.some((m) => cheb(m, h) <= 1)
    && !(marked && marked(h.x, h.y)) && !heroHolds(inst, h, h.x, h.y);
  const stand = () => { h.spot = [h.x, h.y]; clearGoal(h); };
  if (shoots && h.aiMs > 0) { stand(); return; }
  const front = fronted(inst, h);
  const reaches = leaderInReach(inst, h);
  if (shoots && (!reaches || reaches(h.x, h.y))) { stand(); return; }
  const on = mons.filter((m) => cheb(m, h) <= 1);
  /* (a monster beside it: it looks at once, unless it found no way off a moment ago) */
  if (h.aiMs > 0 && (!on.length || (front && !h.spot && !h.path.length))) return;
  h.aiMs = AI_REPATH_MS.ranged;
  const beside = besideNear(living, tgt, SPOT.searchRadius);
  const valid = (x, y) => inBand(dist2({ x, y }, tgt), want) && los(inst.grid, { x, y }, tgt) && !beside(x, y)
    && !(marked && marked(x, y));
  /* (the distances written out: every candidate tile of every re-search, lane/engine-cold-cost) */
  const far2 = (x, y, o) => Math.sqrt((x - o.x) * (x - o.x) + (y - o.y) * (y - o.y));
  const score = (x, y) => {
    let s = Math.abs(far2(x, y, tgt) - want) * SPOT.weightOffDistance + far2(x, y, h) * SPOT.weightWalk + (home ? strayCost(home, x, y) : 0);
    for (const m of mons) s -= Math.min(far2(x, y, m), SPOT.roomCap) * SPOT.weightRoomPerMonster;
    return s;
  };
  let best = null; let bestScore = Infinity;
  /* (the best of the tiles it also reaches the leader from: taken before any other) */
  let near = null; let nearScore = Infinity;
  /* `valid`'s first and cheapest term, asked of the square before candidateTiles' standable test (a tile off the band is never
     valid, so the candidates that reach `valid` are the same tiles in the same order): the square is (2 x searchRadius + 1)^2
     tiles and the band a ring of a few dozen, re-searched every sub-step a monster stands beside the hero (lane/r-engine-profile). */
  const onBand = (x, y) => inBand((x - tgt.x) * (x - tgt.x) + (y - tgt.y) * (y - tgt.y), want);
  for (const [x, y] of candidateTiles(inst, h, tgt.pocket, tgt.x, tgt.y, SPOT.searchRadius, onBand)) {
    if (!valid(x, y)) continue;
    const s = score(x, y);
    if (s < bestScore) { bestScore = s; best = [x, y]; }
    if (reaches && s < nearScore && reaches(x, y)) { nearScore = s; near = [x, y]; }
  }
  if (!near && shoots) { stand(); return; }
  const curScore = h.spot ? score(h.spot[0], h.spot[1]) : Infinity;
  const good = near && reaches ? (x, y) => valid(x, y) && reaches(x, y) : valid;
  const spot = chooseSpot(inst, h, { pocket: tgt.pocket, best: near || best, bestScore: near ? nearScore : bestScore, curScore, hysteresis: SPOT.hysteresis, valid: good });
  /* ITS WAY KEEPS OUT OF MELEE (2026-12-23, the Sewer's seat orders): it passes beside no monster but, on its way out, the ones beside it
     already and any its first step can't avoid. It walked the straight way, through the tank and the ring round him, and stood boxed in
     there under every splash on him. */
  if (!front) return;
  const others = besideNear(living.filter((m) => !on.includes(m)), tgt, SPOT.searchRadius);
  const off = (x, y) => others(x, y) && !(on.length && cheb(h, { x, y }) <= 1);
  const free = (x, y) => standable(inst, h, tgt.pocket, x, y) && !(marked && marked(x, y));
  const range2 = roleOf(h).range * roleOf(h).range;
  const attacks = (x, y) => dist2({ x, y }, tgt) <= range2 && !beside(x, y) && free(x, y) && los(inst.grid, { x, y }, tgt);
  if (!h.path.some(([x, y]) => off(x, y))) return;
  const way = reachWithin(inst, h, h.path.length + SPOT.wayRound, off);
  const find = (ok) => way.tiles.find(([x, y]) => ok(x, y)) || null;
  /* the tile it chose, else the nearest good one; a healer that can't reach the leader from here, the nearest it does both from (Bellstone
     Cut's corridors: it stood in range of its target alone and the tank went unhealed). Else it stands where it attacks from; out of range
     or beside a monster, the nearest tile it can attack from at all. With none it goes straight in, out of range or out of the leader's reach */
  const holds = inRange(inst, h, tgt); const lost = !!reaches && !reaches(h.x, h.y);
  let to = (spot && find((x, y) => x === spot[0] && y === spot[1])) || find((x, y) => good(x, y) && free(x, y));
  if (!to && lost) to = find((x, y) => attacks(x, y) && reaches(x, y));
  if (!to && (!holds || on.length)) to = find(attacks);
  if (!to && holds && !(lost && near)) { h.spot = null; clearGoal(h); return; }
  if (!to) return;
  h.spot = [to[0], to[1]];
  h.goal = [to[0], to[1]];
  h.path = way.pathTo(to[0], to[1]);
}

/*
 * DISTANCE 1 IS NEXT TO ITS TARGET (Tyler 2026-12-26: a javelin and shield set to 1 was "still at a distance"). Every other Distance keeps a ranged
 * hero off every monster (rangedPos `valid`), so 1 stood where 3 did. At 1 it walks in as a Melee hero does (closeIn), to a free tile beside its
 * target. Crowded out, it attacks from where it stands in range, else from the nearest tile that is. Chase off holds, as before.
 */
function closeQuarters(inst, h, tgt, marked) {
  const free = (x, y) => !(marked && marked(x, y)) && standable(inst, h, tgt.pocket, x, y);
  const own = !heroHolds(inst, h, h.x, h.y) && !(marked && marked(h.x, h.y));
  const stand = () => { h.spot = [h.x, h.y]; clearGoal(h); };
  if (own && atRest(h) && cheb(h, tgt) <= 1) { stand(); return; }
  if (h.aiMs > 0) return;
  h.aiMs = AI_REPATH_MS.melee;
  const range2 = roleOf(h).range * roleOf(h).range;
  let to = goToNearest(inst, h, (x, y) => cheb(tgt, { x, y }) <= 1 && free(x, y), null, SURROUND.wayRound);
  if (!to && own && inRange(inst, h, tgt)) { stand(); return; }
  if (!to) to = goToNearest(inst, h, (x, y) => free(x, y) && dist2({ x, y }, tgt) <= range2 && los(inst.grid, { x, y }, tgt), null, SURROUND.wayRound);
  h.spot = to ? [to[0], to[1]] : null;
}

/* WALKING TO ITS SPOT: a ranged hero part way through a move it chose (STOP TO SHOOT, the header): it walks the move to its end. */
const walkingToSpot = (h) => !!h.spot && (h.spot[0] !== h.x || h.spot[1] !== h.y) && h.path.length > 0;

/**
 * KEEP THE DISTANCE, STOP TO SHOOT (spec §3.2 #5, #7-9; RO-10..13; the Coordinator's rule 2026-12-06, the header). A kiter moves only
 * to step off a monster in melee with it or to regain its range, walks the move to its end (its claimed spot), and stops:
 *   a move it chose      walked to the end while its spot stays good (standable, unmarked, beside no monster) and its next step keeps
 *                        clear (`clear`, below); out of melee and out of range it walks on to regain its range (QA 2026-12-06 #3: a
 *                        shooter stepped into the pack charging it)
 *   in melee             a monster nearer than min(dist, KITE.minGap), one beside it: it STEPS OFF (stepAway)
 *   its target in range  it stands and shoots; a monster walking at it is no reason to move until it is in melee
 *   out of range         (leashed monsters cannot come out) it closes in to the nearest standable tile from which the nearest
 *                        monster is in range and every monster at least min(dist, KITE.minGap) away, `dist` if it can, inside the area
 */
function keepDistance(inst, h, mons, marked) {
  const row = roleOf(h);
  const want = h.dist;
  const pocket = mons[0].pocket;
  const gap = (x, y) => Math.min(...mons.map((m) => cheb(m, { x, y })));
  const minGap = Math.min(want, KITE.minGap);
  const inMelee = (x, y) => gap(x, y) < minGap;
  const tgt = unitById(inst, h.target);
  const reaches = leaderInReach(inst, h);
  const shooting = !!tgt && inRange(inst, h, tgt);
  const here = gap(h.x, h.y);
  /* A TILE ITS WAY KEEPS CLEAR ON: out of every monster's melee; or, its first step out of a melee it is in, beside the monster on it
     still (a flank in a narrow way) but into no other's. Its way never runs beside a monster after that, so it never walks back past the
     one chasing it (QA 2026-12-06 #1: along a two-wide corridor the way back runs beside it) */
  const clear = (x, y) => mons.every((m) => {
    const c = cheb(m, { x, y });
    return c >= minGap || (c > 0 && cheb(m, h) < minGap && cheb(h, { x, y }) <= 1);
  });
  if (walkingToSpot(h)) {
    const [sx, sy] = h.spot; const [nx, ny] = h.path[0];
    const steps = clear(nx, ny) || (here >= minGap && !shooting);
    if (steps && standable(inst, h, pocket, sx, sy) && !inMelee(sx, sy) && !(marked && marked(sx, sy))) return;
    h.spot = null; clearGoal(h);
  }
  if (here < minGap) {
    /* (cornered a moment ago: it looks again at the re-aim, not every sub-step) */
    if (h.aiMs > 0 && !h.path.length) return;
    stepAway(inst, h, mons, marked, gap, minGap, clear);
    return;
  }
  if (shooting) {
    /* (on a mark it leaves the walk off it to stepOff) */
    if (marked && marked(h.x, h.y)) return;
    const shootsFrom = (x, y) => standable(inst, h, pocket, x, y) && !inMelee(x, y) && !(marked && marked(x, y))
      && dist2({ x, y }, tgt) <= row.range * row.range && los(inst.grid, { x, y }, tgt);
    const waits = h.aiMs > 0;
    /* it can't reach the leader it tends from here (leaderInReach): the nearest tile it shoots from and can, looked for once a re-aim */
    if (reaches && !reaches(h.x, h.y)) {
      if (!(h.aiMs > 0)) {
        h.aiMs = AI_REPATH_MS.kite;
        const to = goToNearest(inst, h, (x, y) => reaches(x, y) && shootsFrom(x, y), (x, y) => inMelee(x, y) || !inArea(inst, pocket, x, y), SURROUND.wayRound);
        if (to && h.goal) { h.spot = [to[0], to[1]]; return; }
      }
    }
    if (!heroHolds(inst, h, h.x, h.y)) {
      if (!reaches || reaches(h.x, h.y)) h.aiMs = 0;
      h.spot = [h.x, h.y]; clearGoal(h); return;
    }
    /* another hero holds its tile: the nearest tile of its own it shoots from. None a moment ago (or only by a way round the map): it shoots from where
       it is and looks again at the re-aim, not every sub-step (security 2026-12-27: four Rangers cost the server up to three times as much) */
    if (waits && !h.path.length) return;
    const at = goToNearest(inst, h, shootsFrom, (x, y) => inMelee(x, y), SURROUND.wayRound);
    h.spot = at && h.goal ? [at[0], at[1]] : null;
    if (!h.spot) h.aiMs = AI_REPATH_MS.kite;
    return;
  }
  if (h.aiMs > 0 && h.path.length) return;
  h.aiMs = AI_REPATH_MS.kite;
  const n = nearestTo(mons, h);
  let best = null; let bd = Infinity;
  for (const [x, y] of candidateTiles(inst, h, pocket, n.x, n.y, want)) {
    const p = { x, y };
    if ((marked && marked(x, y)) || gap(x, y) < minGap || dist2(p, n) > row.range * row.range || !los(inst.grid, p, n)) continue;
    const d = dist2(p, h) + (gap(x, y) >= want ? 0 : 1000) + (reaches && !reaches(x, y) ? 2000 : 0);
    if (d < bd) { bd = d; best = [x, y]; }
  }
  if (!best) return;
  h.spot = best;
  /* the way there keeps off the tiles beside a monster when it can */
  setGoal(inst, h, best[0], best[1], inMelee, SURROUND.wayRound);
  if (!h.path.length) setGoal(inst, h, best[0], best[1]);
}

/*
 * STEP OFF (keepDistance, in melee): to the tile within KITE.searchRadius moves it can reach on a clear way (keepDistance `clear`),
 * never toward a monster beside it, standable, unmarked and out of melee, AWAY from the pack centre (KITE.awayMin) when it can (else
 * along a wall), that best restores its distance (`dist` + 1, KITE.shortPenalty a tile short), sees a monster (KITE.noSightPenalty) and
 * leads on (KITE.deadEndPenalty), nearest first. It claims the tile (its spot) and walks there. With no such tile (a dead end, the area's
 * edge, a monster on each side) it stands and fights where it is: it never runs back past the monster chasing it (QA 2026-12-06 #1: a lone
 * shooter shuttled up and down a corridor past its chaser, re-aiming every sub-step, and at every dead end the best tile flipped to the
 * far side, through the monster).
 */
const LOOK = 2;
function stepAway(inst, h, mons, marked, gap, minGap, clear) {
  const want = h.dist;
  const pocket = mons[0].pocket;
  const off = (x, y) => !clear(x, y);
  const [cx, cy] = meanOf(mons);
  /* Math.sqrt, never Math.hypot: the spec leaves hypot's last bit to each JS engine (V8 differs from the rounded root
     on a third of integer pairs), and this comparison must come out the same on the edge and in any browser. */
  const fromMean = (x, y) => Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy));
  const here = fromMean(h.x, h.y);
  /* never toward a monster in melee with it: a tile on its far side is past it */
  const on = mons.filter((m) => cheb(m, h) < minGap);
  /* the tiles it can reach, LOOK moves past the search: a tile with none of them beyond it (farther from where it stands, within LOOK) is
     a dead end, a corridor mouth or the area's edge, where the next step off has nowhere to go (KITE.deadEndPenalty) */
  const reach = reachWithin(inst, h, KITE.searchRadius + LOOK, off);
  const moves = new Map(reach.tiles.map(([x, y, n]) => [tileKey(inst.grid, x, y), n]));
  const leadsOn = (x, y, n) => {
    for (let dy = -LOOK; dy <= LOOK; dy++) for (let dx = -LOOK; dx <= LOOK; dx++) if ((moves.get(tileKey(inst.grid, x + dx, y + dy)) || 0) > n) return true;
    return false;
  };
  /* away from the pack centre when it can; else (its back to a wall or a corner) along it, away from the monsters on it */
  let best = null; let bs = Infinity; let away = false;
  for (const [x, y, n] of reach.tiles) {
    if (n > KITE.searchRadius) break;
    const out = fromMean(x, y) - here > KITE.awayMin;
    if (away && !out) continue;
    if (on.some((m) => (x - h.x) * (m.x - h.x) + (y - h.y) * (m.y - h.y) > 0)) continue;
    const g = gap(x, y);
    if (g < minGap || (marked && marked(x, y)) || !standable(inst, h, pocket, x, y)) continue;
    const p = { x, y };
    const s = Math.sqrt(dist2(p, h)) + (g >= want + 1 ? 0 : (want + 1 - g) * KITE.shortPenalty)
      + (mons.some((m) => los(inst.grid, p, m)) ? 0 : KITE.noSightPenalty) + (leadsOn(x, y, n) ? 0 : KITE.deadEndPenalty);
    if (s < bs || (out && !away)) { bs = s; best = [x, y]; away = out; }
  }
  if (!best) { h.spot = [h.x, h.y]; clearGoal(h); h.aiMs = AI_REPATH_MS.kite; return; }
  h.spot = best;
  setGoal(inst, h, best[0], best[1], off);
  if (!h.path.length) h.path = reach.pathTo(best[0], best[1]) || [];
}

/*
 * STEP OFF A MARK (the area-spells design, Tyler 2026-11-08): a ranged hero or a caster whose tile, or the tile it is
 * walking to, lies under a monster's ground mark walks to the nearest tile it can reach round the monsters that no mark
 * covers, standable in its fight's pack area (movement.js goToNearest: the leash's area, nobody else's spot). It gives up
 * its spot (a spot under a mark is no spot; its next re-aim picks one off every mark). With no such tile in reach it
 * stays and takes the hit: it steps off only if it can. Answers whether it was under a mark.
 */
function stepOff(inst, h, mons, marked) {
  const end = h.goal && h.path.length ? h.goal : [h.x, h.y];
  if (!marked(end[0], end[1])) return false;
  /* HELD IN MELEE (a monster beside it has it as its target): it is in contact, as a Melee hero is, and holds ("step off
     when no monster is holding them in melee", the design's rule as the wiki prints it). */
  if (heldInMelee(h, mons)) return false;
  const pocket = (unitById(inst, h.target) || mons[0]).pocket;
  h.spot = null;
  goToNearest(inst, h, (x, y) => !marked(x, y) && standable(inst, h, pocket, x, y), null, SURROUND.wayRound);
  return true;
}

/**
 * Phase-AI hook, every sub-step: engaged monsters take their surround slots, then
 * (in a fight) every hero with a role is placed by its role. Out of a fight a
 * ranged hero gives up its claimed spot.
 */
export function positionHeroes(inst, sc) {
  for (const u of inst.world.units) if (u.aiMs > 0) u.aiMs = Math.max(0, u.aiMs - sc.dtMs);
  positionMonsters(inst, sc);
  const fighting = inst.world.phase === 'fight';
  /* The ground marks standing now (marks.js), asked only while one stands: with none, every hero is placed as before. */
  const marked = anyMark(inst) ? (x, y) => markedAt(inst, x, y) : null;
  /* (only a living hero is placed: unit-index.js, in list order; placing one kills nobody) */
  for (const h of livingHeroesOf(inst)) {
    const row = roleOf(h);
    if (!row || !h.alive) continue;
    /* (an arena's hero with a flag to reach or bring home: arena-flags.js) */
    if (h.errand) { h.spot = null; setGoal(inst, h, h.errand[0], h.errand[1]); continue; }
    /* (what it fights: its foes in the fight, sides.js; in a hunt the engaged monsters, one list for every hero) */
    const mons = engaged(inst, h);
    if (!fighting || !mons.length) { h.spot = null; continue; }
    if ((row.tank || row.melee || standsFront(inst, h)) && h.chase && !kites(h) && stepToFront(inst, h, mons)) continue;
    if (walksOn(inst, h)) continue;
    if (!kites(h) && !(row.leads && helpFor(inst, h)) && standByTank(inst, h, mons, marked)) continue;
    if (row.tank || standsFront(inst, h)) tankPos(inst, h, mons);
    else if (row.melee) meleePos(inst, h, mons);
    else {
      rangedPos(inst, h, mons, marked);
      if (marked) stepOff(inst, h, mons, marked);
    }
  }
}
