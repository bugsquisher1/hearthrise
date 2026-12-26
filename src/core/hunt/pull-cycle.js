// ============================================================
// src/core/hunt/pull-cycle.js — THE PULL CYCLE (spec §3.2 #16-18; parity PC-01..16)
//
// The phase machine of one instance (solo = a party of one):
//   travel   the leader walks to the next pocket's pack; followers walk his trail
//   fight    the pack is on the party; it ends when the pocket's last monster falls
//   regroup  everyone together within regroupRadius of the leader, at least regroupMs
// A world with no phase ('') is not cycled: a walker world the caller drives.
//
// Death (Tyler 2026-10-19): a hero at 0 HP is dead. It stays a body on the
// world until its member's next boundary, where its hunt ends `died` and the
// unit leaves (src/core/combat-sim.js). There is no knockout and no standing up.
// The LEADER dying resets every pack on the party (leash.resetPack) and the
// living heroes regroup at the entrance under the next leader.
//
// Packs: a cleared pack is back ground.respawnMs after it was cleared, never
// before the lap that cleared it ends (doneThisLap), while its pocket is
// mid-fight (PC-09) or round a party passing through. A new monster takes its spawn tile, or
// the first free one within 3 inside its area (PC-02). Units are made by
// inst.makeUnit (world-state.makeUnit, handed in by world-step), so every
// persisted field is present.
//
// PURE ESM, dual-runtime. No DOM, no clock, no Math.random.
// ============================================================

import { HUNT_TUNING } from '../../data/hunt-tuning.js';
import { VITALS } from '../../data/core-model.js';
import { MONSTERS, monsterSpeedOf } from '../../data/monsters.js';
import { atTier } from './dial.js';
import { AI_REPATH_MS, HUNT_ROLES, BOSS_FRONT } from '../../data/hunt-roles.js';
import { HUNT_GROUNDS, pullRows, monstersOn } from '../../data/hunt-grounds.js';
import { HUNT_INDEX } from '../../data/hunts.js';
import { DANGER } from '../../data/danger.js';
import { monsterMaxHit } from '../combat.js';
import { castsOf, spellHit, spellRow, mends } from '../../data/monster-spells.js';
import { cheb, dist2, freeNear, los, tileKey, walkable } from './grid.js';
import { inArea, resetPack, healPack, isAdd } from './leash.js';
import { atRest, unitById, leaderOf, setGoal, clearGoal, occupancy, reachable, goToNearest, wayRound } from './movement.js';
import { makeEvent, trackStep } from './events.js';
import { staleIndex } from './unit-index.js';
import { pickLeader, kites, metInFront, roomAt, ROOM_MAX } from './roles.js';
import { holderTank, turnTanks, pickInForce, roleOf } from './targeting.js';
import { aimOf } from './shooters.js';
import { towerOf, towerPull, towerCleared } from './tower.js';
import { healTaken } from './heal-cut.js';
import { dangerOn, pullBegins, pullEnds, readyToPull, respawnMsOf, breaksOff, packDown, packWhole } from './danger.js';
import { LESSON_WAIT_MS, lessonMet } from '../../data/cellar-lessons.js';
import { pointsAt, spentRoad } from '../roads.js';
import { SUPPLIES } from '../../data/supplies.js';
import { BASIC_INDEX } from '../../data/supply-basics.js';
import { SIDE, sideOf, isHero, isMonster } from './sides.js';
import { queueOn, reactorsOf } from './react-queue.js';

/* deadMs: a corpse's age. hpMilli: out-of-combat regen carried below one HP.
   phase / routeIdx / phaseMs / regroupNext / runs / nextId: the cycle. alive / respawnAtMs: a pack.
   killAt: the instant a monster last died here (fallen), the no-kill end's clock (action-rules.js `no_kills`).
   woundsUntil: a pack broken off by a fall back holds its HP until this instant (breakOff; 0 = none), then heals (respawnPacks). */
export const PERSISTED = Object.freeze({
  unit: Object.freeze([['deadMs', 'int'], ['hpMilli', 'int']]),
  world: Object.freeze([['phase', 'str'], ['routeIdx', 'int'], ['phaseMs', 'int'], ['regroupNext', 'bool'], ['runs', 'int'], ['nextId', 'int'],
    ['density', 'int'], ['killAt', 'int']]),
  pack: Object.freeze([['alive', 'bool'], ['respawnAtMs', 'int'], ['woundsUntil', 'int']]),
});

export const PHASE = Object.freeze({ TRAVEL: 'travel', FIGHT: 'fight', REGROUP: 'regroup' });

const cycling = (inst) => inst.world.phase !== '';
/* THE ROUTE: every pocket for every party size, a lone hero's too (Tyler 2026-11-08: one difficulty for every group). */
const routeOf = (inst) => inst.ground.route;
const pocketNow = (inst) => { const r = routeOf(inst); return r[inst.world.routeIdx % r.length]; };
/* THE POCKET A FIGHT IS ON: the pulled pack's (its `aggro`, persisted), which is the route's own unless the leader pulled a pack on
   the way (packOnTheWay); with none pulled, the route's (a leash reset ends the fight: runPhase) */
const fightPocket = (inst) => { const i = inst.world.packs.findIndex((pk) => pk.aggro); return i >= 0 ? i : pocketNow(inst); };
const packMonsters = (inst, p) => inst.world.units.filter((u) => isMonster(u) && u.alive && u.pocket === p);
const heroes = (inst) => inst.world.units.filter((u) => isHero(u));


/**
 * THE BIGGEST BLOW A HUNT CAN LAND (designer ruling 2026-10-21): the largest monsterMaxHit (combat.js, the one the engine
 * swings with) of every monster on it: its ground's whole route (hunt-grounds.js monstersOn, the same for every party size
 * since 2026-11-08) plus the hunt's weighted spawns, each monster's swing or its spell's top (castsOf, while SPELL_SWITCH is live), whichever
 * is bigger. Before mitigation: a catalogue fact.
 * On `tier` (a dial, src/core/hunt/dial.js), that dial's blows. { monster, name, hit } or null for an unknown hunt. The Configure action heal warning and the
 * blow-share guard (tests/hunt-core/hunt-data.mjs) both read THIS, never a copy.
 */
export function biggestBlowOn(huntId, tier) {
  const h = HUNT_INDEX[huntId];
  if (!h) return null;
  const ids = new Set(h.spawns.map((s) => s.monster));
  for (const g of Object.values(HUNT_GROUNDS)) if (g.hunt === huntId) for (const id of monstersOn(g)) ids.add(id);
  let best = null;
  for (const id of [...ids].sort()) {
    const row = MONSTERS[id];
    const swing = row ? monsterMaxHit(atTier(row, tier)) : 0;
    /* ...or its spell's top, when the spells are on: a spell lands on every hero it covers with no to-hit roll (monster-spells.js land);
       a mend strikes nobody (data/monster-spells.js mends) */
    const spell = row ? Math.max(0, ...castsOf(row).filter((sid) => !mends(spellRow(sid))).map((sid) => spellHit(swing, spellRow(sid))[1])) : 0;
    const hit = Math.max(swing, spell);
    if (row && (!best || hit > best.hit)) best = { monster: id, name: row.name, hit };
  }
  return best;
}

/* One spawn row as a unit on the first free tile near its spot, at this party's HP on the hunt's tier, or null with no tile: the pack's path and a boss's adds'.
   A pack's monster has its tile as its HOME (a reset walks it back there); an add has none (`add`: leash.js isAdd, it leaves on a reset). */
function placeRow(inst, p, s, sc, add) {
  const w = inst.world;
  const taken = (x, y) => inst.occ.mon.has(tileKey(inst.grid, x, y)) || inst.occ.hero.has(tileKey(inst.grid, x, y)) || !inArea(inst, p, x, y);
  const at = freeNear(inst.grid, s.x, s.y, 3, taken);
  /* the instance's own rows (world-step.js inst.monsters), the catalogue for a bare caller */
  const row = (inst.monsters || MONSTERS)[s.monster];
  if (!at || !row) return null;
  /* THE ROW'S HEALTH ON THE SWING'S DIAL (dial.js hpPm): it pays its row's whole kill. */
  const hp = Math.max(1, atTier(row, inst.tier).hp || 1);
  const u = inst.makeUnit({ id: w.nextId, side: 'mon', kind: s.monster, pocket: p, alive: true, hp, maxHp: hp,
    target: null, home: add ? null : at, x: at[0], y: at[1], fx: at[0], fy: at[1], speed: monsterSpeedOf(row) });
  w.nextId += 1;
  w.units.push(u);
  staleIndex(inst);
  inst.occ.mon.set(tileKey(inst.grid, at[0], at[1]), u);
  if (sc) sc.track(trackStep(u.id, at[0], at[1], sc.atMs));   // a respawn is placed by the track (visual only)
  return u;
}

/**
 * Spawn pocket `p`'s pack (PC-02), each monster at its row's HP for every party size. The DENSITY (world.density, the settle's
 * clamped pick: hunt-grounds.js densityFor) is the pack's SIZE: that many
 * monsters, the rows hunt-grounds.js pullRows gives (the pocket's authored rows,
 * then its non-boss fill rows round again: a boss never repeats inside a pull;
 * 0 = the pocket as built), each on the first free tile near its row's own spot
 * (deterministic). A full box is 8: every tile round the tank.
 */
export function spawnPack(inst, p, sc) {
  const w = inst.world;
  occupancy(inst);
  /* THE BURNING TOWER (tower.js): the room of the floor standing, whatever the density. */
  for (const s of (towerOf(inst.ground) ? towerPull(inst, p) : pullRows(inst.ground, p, w.density))) placeRow(inst, p, s, sc);
  w.packs[p].alive = true;
  w.packs[p].aggro = false;
  w.packs[p].holder = null;
  w.packs[p].woundsUntil = 0;
  /* (the Danger scale's count of its fallen: a pack that stands up stands up whole, danger.js packDown) */
  if (w.packs[p].down) w.packs[p].down = 0;
  if (sc) sc.emit(makeEvent('respawn', sc.atMs, { pocket: p }));
}

/**
 * A BOSS'S ADDS (boss-phases.js; a called room's or a ground's): pocket `p`'s `adds` rows, through the pack's own unit path with no
 * home (leash.js isAdd: a reset sends them away), each on a hero who isn't holding him, in seat order round again (none: the
 * holder). A pick with no dice, so every cut of the windows spawns the same.
 */
export const spawnAdds = (inst, p, sc) => callIn(inst, p, inst.ground.pockets[p].adds || [], sc);

/** The rows `list` stand up in pocket `p` as adds (above): a boss's line, or an attack that calls (src/data/foe-attacks.js `calls`). */
export function callIn(inst, p, list, sc) {
  const w = inst.world;
  /* (the adds stand on the ground's side: they take its foes, sides.js; in a hunt the living heroes) */
  const standing = w.units.filter((h) => h.alive && sideOf(h) !== SIDE.ground).sort((a, b) => a.id - b.id);
  const off = standing.filter((h) => h.id !== w.packs[p].holder && !(HUNT_ROLES[h.role] && HUNT_ROLES[h.role].tank));
  const on = off.length ? off : standing;
  occupancy(inst);
  list.forEach((s, i) => {
    const u = placeRow(inst, p, s, sc, true);
    if (u && on.length) { u.target = on[i % on.length].id; staleIndex(inst); }
  });
}

/**
 * THE KILL HAND-OFF (damage.landHit): a monster becomes a corpse; a hero is dead
 * (its hunt ends at its next boundary); the leader dying resets the packs on the
 * party and the living regroup at the entrance (PC-13).
 */
export function fallen(inst, u, sc) {
  u.alive = false;
  u.hp = 0;
  u.target = null;
  staleIndex(inst);
  clearGoal(u);
  if (isMonster(u)) {
    u.deadMs = 0;
    /* the no-kill clock (action-rules.js `no_kills`): any blow or tick; a leashed add that vanishes is no kill */
    inst.world.killAt = sc.atMs;
    /* ON THE DANGER SCALE a pack row that falls stays down until its pack's own respawn (danger.js packDown; fitPull): a boss's add is no row */
    if (Number.isInteger(u.pocket) && !isAdd(inst, u)) packDown(inst.world, u.pocket);
    return;
  }
  u.spot = null;
  if (inst.world.leader !== u.id) return;
  /* THE DANGER SCALE (danger.js): the leader's death ends the pull here, so the step falls before the packs go home */
  if (cycling(inst) && inst.world.phase === PHASE.FIGHT) pullEnds(inst, sc);
  for (let p = 0; p < inst.world.packs.length; p++) if (inst.world.packs[p].aggro) resetPack(inst, p, sc);
  sc.emit(makeEvent('wipe', sc.atMs, {}));
  if (!cycling(inst)) return;
  inst.world.phase = PHASE.REGROUP;
  inst.world.phaseMs = HUNT_TUNING.regroupMs;
  inst.world.regroupNext = false;
  heroes(inst).filter((h) => h.alive).forEach((h, i) => {
    const s = inst.ground.start[i % inst.ground.start.length];
    h.target = null;
    setGoal(inst, h, s[0], s[1]);
  });
}

/* A living hero on or beside a tile pocket `p`'s pack would take? */
function heroAtPack(inst, p) {
  const standing = heroes(inst).filter((h) => h.alive);
  if (!standing.length) return false;
  const rows = towerOf(inst.ground) ? towerPull(inst, p) : pullRows(inst.ground, p, inst.world.density);
  return rows.some((s) => standing.some((h) => cheb(s, h) <= 1));
}

/* A POCKET THIS LAP IS DONE WITH (Tyler 2026-12-25, Hask's Ford: "this just gets skipped over"): its turn is behind the party and won't come
   round before the next lap. Its pack was back 15 s after it fell, so where the way on crosses a cleared room (Hask's Ford to the High Barrows
   through the Company Stores, and twelve more grounds) the party walked through a full pack nobody fights. It stays down until the lap ends:
   a cleared room is empty when the party comes back through it. Nothing earned moves, for no lap ever pulled one (packOnTheWay). The pocket
   just cleared is done with from its last kill. (Never in the Burning Tower, whose floors are one room each.) */
function doneThisLap(inst, p) {
  if (towerOf(inst.ground)) return false;
  const w = inst.world, route = routeOf(inst), at = w.routeIdx % route.length;
  return route.includes(p) && route.lastIndexOf(p) < (w.phase === PHASE.REGROUP && w.regroupNext ? at + 1 : at);
}

/** Respawn hook: a cleared pack whose timer ran out comes back, never mid-fight (PC-09), nor before the lap that cleared it ends. */
export function respawnPacks(inst, sc) {
  /* (ROOMS IN ORDER, hunt-grounds.js `rooms`: a pack stands up only when the hero reaches it, nextPocket) */
  if (!cycling(inst) || inst.ground.rooms === true) return;
  const w = inst.world;
  for (let p = 0; p < w.packs.length; p++) {
    const pack = w.packs[p];
    /* A FALL BACK'S WOUNDS RUN OUT (breakOff): a pack nobody pulled again inside the window heals whole, as a reset does (a pull takes
       the wounds as its own: startPull ends the window) */
    if (pack.woundsUntil > 0 && sc.atMs >= pack.woundsUntil) healPack(inst, p);
    if (pack.alive || sc.atMs < pack.respawnAtMs || doneThisLap(inst, p)) continue;
    if (w.phase === PHASE.FIGHT && fightPocket(inst) === p) continue;
    /* Not the route's next pull: it waits for a hero on or beside its tiles, else it can ring him with nothing to pull it (a no-fight
       stall). The route's own pocket never waits: a ring on its leader is pulled where it stands (travel's walled rule). */
    if (pocketNow(inst) !== p && heroAtPack(inst, p)) continue;
    /* ON THE DANGER SCALE a pack is down only a moment (danger.js respawnMsOf), so it also waits while the party rests on its own pocket:
       the route moves on when the regroup ends, and nobody is pulling it until then */
    if (w.phase === PHASE.REGROUP && dangerOn(w) && heroAtPack(inst, p)) continue;
    spawnPack(inst, p, sc);
  }
}

/* THE PULL ON THE DANGER SCALE (danger.js): the pack is made at the step in force as the pull starts, whenever it stood up. One
   re-formed at another step's size stands again at this one's (the same rows and spots, deterministic); every monster's health
   moves to this step's dial, its share of a full bar kept. Off the scale nothing here runs.
   A PACK BROKEN OFF WITH MONSTERS DOWN (wave 1's exploit ruling: kill, break off, re-kill) is never re-formed: the ones it lost stay
   dead until the pack is cleared and its normal respawn stands it up whole (spawnPack), and the living are re-pulled at this step. Nor
   is one holding a fall back's wounds (breakOff, danger.js packWhole): its living are re-pulled at this step, each its share kept. */
function fitPull(inst, sc, p) {
  const w = inst.world;
  if (!dangerOn(w)) return;
  let mons = packMonsters(inst, p);
  const size = pullRows(inst.ground, p, inst.world.density).length;
  if (mons.length !== size && packWhole(w.packs[p])) {
    const gone = new Set(mons.map((m) => m.id));
    w.units = w.units.filter((u) => !gone.has(u.id));
    staleIndex(inst);
    spawnPack(inst, p, sc);
    mons = packMonsters(inst, p);
  }
  for (const m of mons) {
    const max = Math.max(1, atTier((inst.monsters || MONSTERS)[m.kind], inst.tier).hp || 1);
    if (max !== m.maxHp) { m.hp = Math.max(1, Math.round((max * m.hp) / Math.max(1, m.maxHp))); m.maxHp = max; }
  }
  pullBegins(w);
}

function startPull(inst, sc, k, p) {
  fitPull(inst, sc, p);
  const pack = inst.world.packs[p];
  /* (a pack a fall back left wounded is fought where it stood: its wounds are this pull's now, never healed under it) */
  pack.woundsUntil = 0;
  pack.aggro = true;
  pack.holder = k.id;
  /* (a SHOOTER aims at the hero farthest from it instead: shooters.js aimOf) */
  for (const m of packMonsters(inst, p)) m.target = aimOf(inst, m, k.id);
  staleIndex(inst);
  clearGoal(k);
  inst.world.phase = PHASE.FIGHT;
  sc.emit(makeEvent('pull', sc.atMs, { pocket: p }));
  /* A PULL BEGINS (a reaction's `pull` moment, lane/signatures-batch-3: Night Carter's Boots), its pack the moment's monsters. Queued
     only, for the heroes whose rows read it (react-queue.js), so a hunt with none queues nothing */
  const rs = reactorsOf(inst);
  if (rs.length) { const list = packMonsters(inst, p); for (const h of rs) queueOn(inst, h, 'pull', { list, n: list.length }); }
}

/**
 * THE PULL LEADER (Coordinator rulings 2026-10-22, bug #61; within Tyler 10-16): THE HOLDER PULLS, in both
 * modes, so no tank yanks a pack another has just pulled: the "One tank holds" pick while it stands as a
 * living tank (targeting.js pickInForce); else, while two or more tanks take turns, the lap's holder
 * (holderTank); else by role order (roles.js pickLeader). Read when the world opens or its pick takes force
 * (combat-sim.js), when a hero joins or leaves, and at the lap boundary (nextPocket), never mid-pull.
 */
export function pullLeader(inst) {
  const pick = pickInForce(inst);
  if (pick) return pick.id;
  const byRole = pickLeader(inst.world.units);
  if (turnTanks(inst).length < 2) return byRole;
  return holderTank(inst).id;
}

/* THE ROOM'S LESSON (hunt-grounds.js `rooms`, src/data/cellar-lessons.js): the wait before the next room, LESSON_WAIT_MS at most, over as soon
   as the leader's bar answers it. phaseMs carries it (a rest longer than regroupMs), so the world holds no new field. */
const HEALS = (id) => (!!SUPPLIES[id] && SUPPLIES[id].kind === 'heal') || (!!BASIC_INDEX[id] && BASIC_INDEX[id].kind === 'heal');
/** How long the heroes rest before the room `pocket`: its lesson's wait on top of a regroup (hunt-spawn.js, a party's first room). */
export const roomRestMs = (pocket) => HUNT_TUNING.regroupMs + (pocket && pocket.lesson ? LESSON_WAIT_MS : 0);
/* the last step of the route these heroes walk: a lone hero's stops short of the party's room, a party never leaves it */
const lastStep = (inst) => { const n = inst.ground.partyRoom, end = routeOf(inst).length - 1; return Number.isInteger(n) && inst.world.routeIdx < n ? n - 1 : end; };
/* the room the rest is before: the next one, or, for a party still at the door of its first, that one (its boss stands there, unpulled) */
function roomAhead(inst) {
  if (inst.ground.rooms !== true) return null;
  const r = routeOf(inst), i = inst.world.routeIdx;
  return inst.world.regroupNext ? (i < lastStep(inst) ? inst.ground.pockets[r[i + 1]] : null) : inst.ground.pockets[r[i]];
}
/** The lesson the heroes of `world` stand at a door for right now ('food', 'crowd', 'interrupt'), or null: the wait is over a regroup's own length only while the bar has no answer. */
export function lessonDoor(ground, world) {
  if (!world || world.phase !== PHASE.REGROUP || !(world.phaseMs > HUNT_TUNING.regroupMs)) return null;
  const room = roomAhead(/** @type {any} */ ({ ground, world }));
  return (room && room.lesson) || null;
}
/* the last room of these heroes' walk, cleared: the lap counts at the kill, so the next save ends the hunt, and the room stays empty until then
   (played 2026-12-25: spiders, then a second Gnawler, stood up before the way home) */
const END_REST_MS = 40000;
const lastCleared = (inst) => inst.ground.rooms === true && inst.world.regroupNext && inst.world.routeIdx === lastStep(inst);
const restMs = (inst) => (lastCleared(inst) ? END_REST_MS : inst.world.regroupNext ? roomRestMs(roomAhead(inst)) : HUNT_TUNING.regroupMs);
/* the first Talent lesson: a hero that never spent a Road Point holds one, and no Road is followed (one followed spends it by itself) */
const pointWaits = (h, k) => !!h && !!h.build && !h.build.follow && spentRoad(h.build) === 0 && pointsAt(k.heroLv).road > 0;
/* the bar a room asks is the party leader's own hero's, never the tank's that pulls */
function lessonAnswered(inst, k) {
  const room = roomAhead(inst), all = inst.heroes || {}, h = Object.values(all).find((x) => x && x.lead === true) || all[k.id];
  if (room && room.lesson === 'talents') return !pointWaits(h, k);
  return (!room && !lastCleared(inst)) || (!!room && !room.lesson) || (!!room && !!h && lessonMet(room.lesson, (h.slots || []).map((r) => r.slot), HEALS));
}

function nextPocket(inst, k, sc) {
  const w = inst.world, last = inst.ground.rooms === true ? lastStep(inst) : -1;
  w.routeIdx += 1;
  /* THE LAP BOUNDARY: the laps run move on, the leader's pending hold pick (targeting.js `holdNext`) takes force,
     and the lap's holder takes the pull (pullLeader) */
  if (w.routeIdx >= routeOf(inst).length || w.routeIdx - 1 === last) { w.routeIdx = 0; if (last < 0) w.runs += 1; w.hold = w.holdNext; w.leader = pullLeader(inst); }
  /* (a lap done with the ground's exit Level not reached: its last room again) */
  if (inst.ground.rooms === true) { if (w.routeIdx === 0) w.routeIdx = last; if (!w.packs[pocketNow(inst)].alive) spawnPack(inst, pocketNow(inst), sc); }
  w.phase = PHASE.TRAVEL;
  if (k) clearGoal(k);
}

/*
 * A PACK ON THE WAY (Tyler 2026-12-06: "On depth 4 of 20 (Sewer) after killing the rat king, the party walked right past the swarm of
 * bats"). The route's walk from one pocket to the next crosses other pockets: the Sewer's from the King back to the drain rats runs
 * through the bats' room, Carter's Rest's past the stable trolls, Hask's Ford's past the bannermen, Muster Barrows' past the pikemen
 * (12 to 20 walk-pasts an hour, a party of four at the band's middle). A living pack of a route pocket still ahead in this lap, nobody's
 * pull, with a monster within HUNT_TUNING.passNotice tiles of the walking leader and in his sight, while he stands inside its area, sees
 * him: he pulls it where he stands, as the route's own pack. Cleared, the route is where it was (runPhase): the party walks on to the
 * pocket it was bound for. Answers that pocket, or -1. (Not in the Burning Tower, whose floors are one room each.)
 */
function packOnTheWay(inst, k, p) {
  if (towerOf(inst.ground) || inst.ground.rooms === true) return -1;
  const w = inst.world;
  const route = routeOf(inst);
  /* only a pocket whose turn in this lap is still ahead: one the lap has already pulled stands up again behind the party (on the Danger
     scale a pack is down only a moment), and pulling it every time the walk passes farmed it (Carter's Rest's troll pickers, passed on
     the way to three later pockets: a Steady four held depth 100 for 64 and earned 1.63x the hours table) */
  for (let i = (w.routeIdx % route.length) + 1; i < route.length; i++) {
    const q = route[i];
    if (q === p || !w.packs[q] || !w.packs[q].alive || w.packs[q].aggro || !inArea(inst, q, k.x, k.y)) continue;
    if (packMonsters(inst, q).some((m) => cheb(m, k) <= HUNT_TUNING.passNotice && los(inst.grid, k, m))) return q;
  }
  return -1;
}

/* TRAVEL (PC-03..06): walk to the pack centre (a melee leader round the monsters standing); pull inside its area within pullDist of the
   centre (or on arriving, or walled); a kiting leader pulls from its distance + 1 instead. A pack on the way is pulled first (packOnTheWay). */
function travel(inst, sc, k) {
  const w = inst.world;
  const p = pocketNow(inst);
  const passed = packOnTheWay(inst, k, p);
  if (passed >= 0) { startPull(inst, sc, k, passed); return; }
  const mons = packMonsters(inst, p);
  if (!w.packs[p].alive || !mons.length) {
    /* A PACK EMPTIED OUTSIDE A PULL (a hurt monster walking home after a fall back dies of a bleed, NK-1; a wave leaves with a heal and none
       of its pack stands): the route clears it here, as a pull's last kill does, so it stands up again (else the route passed it forever) */
    if (w.packs[p].alive && !w.packs[p].aggro) { w.packs[p].alive = false; w.packs[p].woundsUntil = 0; w.packs[p].respawnAtMs = sc.atMs + respawnMsOf(inst); }
    /* (a pack only the lap holds down counts as standing: the route goes on to the lap's end, where it stands up) */
    if (inst.ground.rooms === true || w.packs.some((pk, i) => pk.alive || (sc.atMs >= pk.respawnAtMs && doneThisLap(inst, i)))) nextPocket(inst, k, sc);
    else awaitPack(inst, k, p);
    return;
  }
  /* (a boss with his pack, or one with a room to himself (called, Clan, World), is met from the south, roles.js metInFront: the tile to the side the
     leader comes from. Where the pack's middle is south of him already, a leader coming from there walks to it as ever: a longer walk to a boss who
     faces south anyway cost the Warrens 1% of its kills. Any other boss alone is walked straight up to, and stepToFront turns him. A Melee leader's
     walk only: one who doesn't walk round the monsters (an Off-Tank) went back and forth before a half dead pack) */
  const rounds = !kites(k) && !!roleOf(k) && roleOf(k).melee;
  const own = !!inst.ground.call || inst.ground.worldBoss === true;
  const b = rounds && (own || mons.length > 1) ? mons.find((m) => metInFront(inst, m)) : null;
  const mid = { x: mons.reduce((a, m) => a + m.x, 0) / mons.length, y: mons.reduce((a, m) => a + m.y, 0) / mons.length };
  const c = !b || (k.y > b.y && mid.y > b.y) ? mid : { x: b.x + (k.x <= b.x ? -1 : 1), y: b.y + BOSS_FRONT.south };
  const here = inArea(inst, p, k.x, k.y);
  if (here && kites(k) && Math.min(...mons.map((m) => cheb(m, k))) <= k.dist + 1) { startPull(inst, sc, k, p); return; }
  const arrived = !!k.goal && k.x === k.goal[0] && k.y === k.goal[1] && atRest(k);
  /* WALLED OFF: the pack stands on the leader's next step and no way round it reaches the goal. A melee leader's way (below) goes round
     wherever a short way does, so a pack monster on his next step walls him. A full box (density 8) rings the pull tile, so its centre
     is never reached; a melee leader pulls from the ring's edge (a kiter keeps its range rule above). A ring with a gap is walked round. */
  const step = k.path && k.path[0];
  const walled = !kites(k) && !!step && !!k.goal && atRest(k) && mons.some((m) => m.x === step[0] && m.y === step[1])
    && (rounds || (!!occupancy(inst) && !reachable(inst, k, k.goal[0], k.goal[1])));
  if (here && (dist2(k, c) <= inst.ground.pullDist * inst.ground.pullDist || arrived || walled)) {
    if (walled && !arrived && roomierEdge(inst, k, p, Math.round(c.x), Math.round(c.y))) return;
    startPull(inst, sc, k, p);
    return;
  }
  if (k.goal && k.aiMs > 0) return;
  occupancy(inst);
  const g = freeNear(inst.grid, Math.round(c.x), Math.round(c.y), 2, (x, y) => inst.occ.mon.has(tileKey(inst.grid, x, y)) || !inArea(inst, p, x, y))
    || [mons[0].x, mons[0].y];
  /* A MELEE LEADER'S WAY IN GOES ROUND THE MONSTERS (Tyler 2026-12-07 "the tank zigzags"), never a longer detour than a side-step's
     (movement.js wayRound) */
  if (rounds) wayRound(inst, k, g[0], g[1], 2 * HUNT_TUNING.blockedAvoidRadius);
  else setGoal(inst, k, g[0], g[1]);
  k.aiMs = AI_REPATH_MS.travel;
}

/* A WALLED PULL ON SHORT GROUND (Andy #64, v0.2.45 at the Warrens: "tank would have wanted to stand 1 sqm above"). A full
   ring (density 8) closes round its free centre, so the leader walking to it pulls from wherever the ring first blocks his
   path; on the wrong side of the ring the ground there feeds fewer than eight slots (roles.js roomAt: Warrens pocket 1's
   west edge, room 119, one or two monsters queued out of his reach every pull) while its east edge feeds all eight. Short
   of a full box, he walks on to the free tile within two of the centre, inside the pack area, with the most room he can
   reach (strictly more than his own, the nearest of those) and pulls on arriving; nothing pulls him until then. A walled
   pull that already has a full box is untouched. Answers whether he walks on.
   THE WAY THERE STAYS IN THE PACK AREA (lane/monster-roles-ford-wings, 2026-11-23): an edge he can reach only by leaving the
   area is no edge, so he pulls where the ring stopped him. The Catacombs' Flooded Vault fills a three-wide corridor with its
   full box at the plank bridge's mouth: its far edge was a walk round the whole map, the leader walked it, the party followed
   him back and forth over the bridge, and every Steady hunt there ended `no_fight` within two hours. */
function roomierEdge(inst, k, p, cx, cy) {
  const here = roomAt(inst, p, k.x, k.y);
  if (here >= ROOM_MAX) return false;
  occupancy(inst);
  const byRoom = new Map();
  for (let y = cy - 2; y <= cy + 2; y++) {
    for (let x = cx - 2; x <= cx + 2; x++) {
      if (!walkable(inst.grid, x, y) || inst.occ.mon.has(tileKey(inst.grid, x, y)) || !inArea(inst, p, x, y)) continue;
      const r = roomAt(inst, p, x, y);
      if (r <= here) continue;
      if (!byRoom.has(r)) byRoom.set(r, new Set());
      byRoom.get(r).add(tileKey(inst.grid, x, y));
    }
  }
  for (const r of [...byRoom.keys()].sort((a, b) => b - a)) {
    const tiles = byRoom.get(r);
    const at = goToNearest(inst, k, (x, y) => tiles.has(tileKey(inst.grid, x, y)), (x, y) => !inArea(inst, p, x, y));
    if (at && k.goal) { k.aiMs = AI_REPATH_MS.travel; return true; }
  }
  return false;
}

/* EVERY PACK IS DOWN (report #69, v0.2.63: two L45s at Wickstead clear the ground faster than it respawns): the
   leader walks on to its route's pocket `p` and waits there, just outside the spawn ring at its own pulling distance
   (a kiter's range rule pulls the moment the ring is back; anyone else walks in), never on the pocket it cleared.
   It stood there instead: ~7 s still after the bottom-right pull, then a 10 s walk to a pack already back.
   The spot is the pocket's pull tile, or (a pocket authored without one) the middle of its spawn rows. */
function awaitPack(inst, k, p) {
  const pk = inst.ground.pockets[p];
  const at = pk.pull ? { x: pk.pull[0], y: pk.pull[1] }
    : { x: Math.round(pk.spawns.reduce((a, s) => a + s.x, 0) / pk.spawns.length), y: Math.round(pk.spawns.reduce((a, s) => a + s.y, 0) / pk.spawns.length) };
  const reach = (Number.isInteger(k.dist) && k.dist > 0 ? k.dist : 1) + 2;
  if (cheb(k, at) <= reach && inArea(inst, p, k.x, k.y)) { if (k.goal) clearGoal(k); return; }
  if (k.goal && k.aiMs > 0) return;
  occupancy(inst);
  const g = freeNear(inst.grid, at.x, at.y, 2, (x, y) => inst.occ.mon.has(tileKey(inst.grid, x, y)));
  if (!g) return;
  setGoal(inst, k, g[0], g[1]);
  k.aiMs = AI_REPATH_MS.travel;
}

/* The living heroes regain HP (PC-12): the resting rate out of a fight, the
   in-fight rate during one (CORE_NUMBERS Q6), each times the hero's regen
   rate (`regenPm`, src/core/vitals.js REGEN_BASE_PM). A hero wearing an OWN HEAL (the fist
   line's wraps: `selfHealPm`, written on the unit at every boundary, combat-sim.js syncUnit)
   regains that permille of max HP a second on top, while hurt, in a fight or out of one, never
   multiplied by the regen rate (a wiki formula, per 100 ms sub-step, carried below one HP in hpMilli):
     milli-HP += floor(maxHp x (rate x regenPm + selfHealPm x 1000) x 100 / 1,000,000) */
export function tickHeroes(inst, sc) {
  const rate = inst.world.phase !== PHASE.FIGHT ? HUNT_TUNING.oocRegenPermillePerS : VITALS.inFightRegenPermillePerS;
  for (const h of heroes(inst)) {
    if (!h.alive) continue;
    if (h.hp >= h.maxHp) { h.hpMilli = 0; continue; }
    const pm = Number.isInteger(h.regenPm) && h.regenPm > 0 ? h.regenPm : 1000;
    const worn = Number.isInteger(h.selfHealPm) && h.selfHealPm > 0 ? h.selfHealPm * 1000 : 0;
    /* (the own heal is a heal: a Withered wearer takes it cut, heal-cut.js healTaken; regeneration is none, and is never cut) */
    const own = healTaken(h, worn);
    h.hpMilli += Math.floor((h.maxHp * (rate * pm + own) * sc.dtMs) / 1000000);
    const whole = Math.floor(h.hpMilli / 1000);
    h.hp = Math.min(h.maxHp, h.hp + whole);
    h.hpMilli -= whole * 1000;
  }
}

/* THE FALL BACK INSIDE A PULL (danger.js breaksOff; redesign 02 package 3, Tyler's RD-Q3 a: Careful and Steady fall back and do not die).
   On the Danger scale a hero under the stance's trigger, or dead, ends the pull where it stands: the step falls (pullEnds), every pack on
   the party drops its targets and walks home (leash.js resetPack) KEEPING ITS WOUNDS for DANGER.woundsMs (the designer 2026-11-30,
   12-targets.md section 10 NK-1: a fall back must not erase progress), the heroes drop theirs, and the party rests where it stands until
   it is ready; then it pulls the same pocket again, made at the lower step (fitPull: each monster's share of a full bar kept). What a
   player sees: the party breaks off, the monsters turn and walk back to their spots still hurt, the party catches its breath and comes
   back to finish them. A pack nobody pulls inside the window heals whole at its end (respawnPacks). (Exported for fall-save.js fallBackNow.) */
export function breakOff(inst, sc) {
  const w = inst.world;
  pullEnds(inst, sc);
  for (let p = 0; p < w.packs.length; p++) if (w.packs[p].aggro) resetPack(inst, p, sc, sc.atMs + DANGER.woundsMs);
  for (const h of heroes(inst)) h.target = null;
  w.phase = PHASE.REGROUP; w.phaseMs = HUNT_TUNING.regroupMs; w.regroupNext = false;
}

/** Phase-AI hook: travel, pull, fight, regroup; the pocket route (PC-03..13). */
export function runPhase(inst, sc) {
  if (!cycling(inst)) return;
  const w = inst.world;
  if (!Number.isInteger(w.leader) || !unitById(inst, w.leader)) w.leader = pullLeader(inst);
  tickHeroes(inst, sc);
  const k = leaderOf(inst);
  if (!k) return;
  if (w.phase === PHASE.TRAVEL) { travel(inst, sc, k); return; }
  if (w.phase === PHASE.FIGHT) {
    const p = fightPocket(inst);
    if (!packMonsters(inst, p).length) {
      /* THE BURNING TOWER (tower.js): the room is down, the heroes standing clear the floor and the stair opens (the respawn below). */
      if (towerOf(inst.ground)) towerCleared(inst, sc);
      w.packs[p].alive = false;
      w.packs[p].aggro = false;
      w.packs[p].holder = null;
      /* THE DANGER SCALE (danger.js): the pull's end moves the step (a CLEARED pull, the only kind that can count clean), and the pack is
         down only a moment (the pace is the party's) */
      pullEnds(inst, sc, true);
      w.packs[p].respawnAtMs = sc.atMs + respawnMsOf(inst);
      /* (a pack cleared on the way leaves the route where it was: the party walks on to the pocket it was bound for) */
      w.phase = PHASE.REGROUP; w.regroupNext = p === pocketNow(inst); w.phaseMs = restMs(inst);
      if (lastCleared(inst)) w.runs += 1;
    } else if (!w.packs[p].aggro) {
      /* (a pull the leash took home ends too: its margin is read like any pull's) */
      pullEnds(inst, sc);
      w.phase = PHASE.TRAVEL;
    } else if (breaksOff(inst)) breakOff(inst, sc);
    return;
  }
  if (w.phase === PHASE.REGROUP) {
    w.phaseMs = Math.max(0, w.phaseMs - sc.dtMs);
    /* a lesson's door is a rest: the hero goes on with a full mana bar, so the ability it just added can be used (a Staff walked to the spiders at 10 of 126 and never cast it, 2026-12-25) */
    /* (a door's wait is no quiet hunt: at ten minutes the hero went home from it, action-rules.js no_fight) */
    if (inst.ground.rooms === true && w.phaseMs > HUNT_TUNING.regroupMs) { w.fightAt = sc.atMs; for (const h of heroes(inst)) if (h.alive && h.maxMana > 0) h.mana = h.maxMana; }
    if (w.phaseMs > HUNT_TUNING.regroupMs && lessonAnswered(inst, k)) w.phaseMs = HUNT_TUNING.regroupMs;
    const together = heroes(inst).every((h) => h.alive && cheb(h, k) <= HUNT_TUNING.regroupRadius);
    /* PULLS ON READINESS (danger.js readyToPull): on the Danger scale the next pull waits for the party's HP; off it, always ready */
    if (w.phaseMs === 0 && together && readyToPull(inst, heroes(inst))) {
      if (w.regroupNext) nextPocket(inst, k, sc); else w.phase = PHASE.TRAVEL;
    }
  }
}

/** Corpse hook: corpses older than HUNT_TUNING.corpseMs are removed (PC-16). */
export function clearCorpses(inst, sc) {
  const w = inst.world;
  let gone = false;
  for (const u of w.units) {
    if (!isMonster(u) || u.alive) continue;
    u.deadMs += sc.dtMs;
    if (u.deadMs >= HUNT_TUNING.corpseMs) gone = true;
  }
  if (gone) { w.units = w.units.filter((u) => !isMonster(u) || u.alive || u.deadMs < HUNT_TUNING.corpseMs); staleIndex(inst); }
}

/* WHO HOLDS THE PACK (Tyler 2026-10-22): the seat the party leader's hero names (hunt-spawn.js heroSetup `hold`,
   the server's hunt_parties.hold_seat) as that member's unit, or null (the tanks take turns; that seat is not in
   the hunt). The SAME call on the server's settle and the browser's live view (a peer's `hero` carries `hold`). */
export function holdPick(ms) {
  const lead = ms.find((x) => x.hero.lead === true);
  const seat = lead && Number.isInteger(lead.hero.hold) ? lead.hero.hold : null;
  const m = seat === null ? null : ms.find((x) => x.seat === seat && Number.isInteger(x.unitId));
  return m ? m.unitId : null;
}
