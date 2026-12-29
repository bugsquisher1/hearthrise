// ============================================================
// src/core/hunt/leash.js — THE ONE LEASH (spec §3.1 #5-7, #9; parity LE-01..08)
//
// A pack lives in its pocket's room rect plus the ground's leash margin
// (hunt-grounds.js leashMarginOf). `inArea` is the ONE definition of that
// area: the monster leash, the kite / ranged tile filter and the "holder left"
// test all ask it, so there is nowhere a second, slightly different area can
// grow.
//
// `leashAllows` is imported ONLY by movement.js, which calls it for every
// path plan and every step (tests/hunt-core/leash.mjs greps for that and plants
// a bypass that must go red).
//
// PURE ESM, dual-runtime. No DOM, no clock, no Math.random.
// ============================================================

import { leashMarginOf } from '../../data/hunt-grounds.js';
import { CALLERS } from '../../data/foe-attacks.js';
import { makeEvent } from './events.js';
import { staleIndex } from './unit-index.js';
import { isMonster } from './sides.js';

/** Is (x, y) inside pocket `pocket`'s pack area (its room plus the ground's margin)? */
export function inArea(inst, pocket, x, y) {
  const p = inst.ground.pockets[pocket];
  if (!p) return false;
  const m = leashMarginOf(inst.ground);
  const r = p.room;
  return x >= r[0] - m && y >= r[1] - m && x <= r[2] + m && y <= r[3] + m;
}

/* The pocket of the pack `hero` holds in a fight, or -1 (a world with no phase is a walker world its caller drives). */
const heldPocket = (inst, hero) => (inst.world.phase === 'fight' ? inst.world.packs.findIndex((p) => p.aggro && p.holder === hero.id) : -1);

/**
 * May `unit` stand on (x, y)? A monster only inside its own pack's area; a
 * monster with no known pocket may not move at all (fail closed: a leash that
 * cannot be read holds). A hero holding a pack in a fight only inside that pack's
 * area: its walk, not just where the walk ends, or a retreat round the pack steps
 * out and resets it (Tyler 10-17: kiters never kite outside the area). Any other
 * hero goes anywhere walkable.
 */
export function leashAllows(inst, unit, x, y) {
  if (!isMonster(unit)) {
    const held = heldPocket(inst, unit);
    return held < 0 || inArea(inst, held, x, y);
  }
  if (!Number.isInteger(unit.pocket)) return false;
  /* (one the fight drew from the next pack, pull-cycle.js nextPackHears, walks in from outside: held once it is there) */
  return inArea(inst, unit.pocket, x, y) || !inArea(inst, unit.pocket, unit.x, unit.y);
}

/** Has the hero holding pocket `pocket`'s aggro left its pack area? */
export function holderOutside(inst, pocket) {
  const pack = inst.world.packs[pocket];
  if (!pack || !pack.aggro || !Number.isInteger(pack.holder)) return false;
  const h = inst.world.units.find((u) => u.id === pack.holder);
  if (!h || !h.alive) return false;
  return !inArea(inst, pocket, h.x, h.y);
}

/**
 * AN ADD: a monster a boss's line brought into his pocket for the fight (pull-cycle.js spawnAdds, boss-phases.js), not one of
 * the pack it spawned with. It is placed with NO HOME, the tile a reset walks a monster back to: every monster spawnPack places
 * has one. Only a pocket that names `adds` (hunt-grounds.js), or stands a monster whose attack calls (foe-attacks.js CALLERS), can hold one, so a world built without homes elsewhere is never
 * read as a wave. The engine's one test of an add: the guard reads it (boss-guard.js guardPmOf) and so does the reset below.
 */
export function isAdd(inst, u) {
  const p = Number.isInteger(u.pocket) && inst.ground ? inst.ground.pockets[u.pocket] : null;
  return isMonster(u) && !u.home && !!p && ((Array.isArray(p.adds) && p.adds.length > 0) || (p.spawns || []).some((s) => CALLERS.includes(s.monster)));
}

/**
 * THE LEASH RESET (spec §3.1 #7, LE-06): the pack drops its targets, heals to
 * full and walks home. The walk is a goal; movement.js takes every step of it
 * (it is the only writer of a monster's tile).
 * A BOSS'S ADDS LEAVE (a ground's boss with `phases`: the leader died, or his holder walked out). They came for that try and
 * have no home to walk to, so they go with it: off the world, no kill, nothing paid. He heals with his pack, so the next try
 * crosses his lines again and brings ONE fresh wave, never a second on top of the first (boss-phases.js stores nothing).
 * A FALL BACK KEEPS THE WOUNDS (the designer 2026-11-30, 12-targets.md section 10 NK-1): `until` (pull-cycle.js breakOff, the fall back's
 * instant plus DANGER.woundsMs) turns the pack home now and leaves its heal to that instant (healPack, from pull-cycle.js respawnPacks),
 * so a pull on it before then fights it where it stood: his HP as it was, his adds still standing (they stand where they are: no home),
 * his lines already crossed. The leash and a leader's death heal at once (no `until`).
 */
export function resetPack(inst, pocket, sc, until = 0) {
  const pack = inst.world.packs[pocket];
  /* A CALLED ROOM NEVER RESETS: a death ends the whole fight at its next boundary, and his HP only falls (boss-phases.js reads no flag, the fight's record reads where he stood). */
  if (!pack || (inst.ground && inst.ground.call)) return;
  /* NOR DOES A KEYED HALL (boss-room.js): one fight, his HP only falls, his adds stay until they fall. */
  if (inst.ground && inst.ground.hall) return;
  pack.aggro = false;
  pack.holder = null;
  for (const u of inst.world.units) {
    if (!isMonster(u) || u.pocket !== pocket || !u.alive) continue;
    u.target = null;
    u.path = [];
    u.goal = u.home ? [u.home[0], u.home[1]] : null;
  }
  /* (a window that is already over, DANGER.woundsMs 0, is the reset as it was: the heal at once) */
  const held = until > sc.atMs;
  if (held) pack.woundsUntil = until; else healPack(inst, pocket);
  staleIndex(inst);
  sc.emit(makeEvent('pack_reset', sc.atMs, held ? { pocket, until } : { pocket }));
}

/** THE RESET'S HEAL: pocket `pocket`'s living monsters to full HP and its adds off the world (off below: not alive now, so a loop still
    walking this swing's list passes them by), its held wounds done. At once in a reset, at the window's end after a fall back. */
export function healPack(inst, pocket) {
  inst.world.packs[pocket].woundsUntil = 0;
  const gone = new Set();
  for (const u of inst.world.units) {
    if (!isMonster(u) || u.pocket !== pocket || !u.alive) continue;
    if (isAdd(inst, u)) { u.alive = false; u.hp = 0; u.goal = null; gone.add(u.id); continue; }
    u.hp = u.maxHp;
  }
  if (gone.size) {
    inst.world.units = inst.world.units.filter((u) => !gone.has(u.id));
    for (const u of inst.world.units) if (gone.has(u.target)) u.target = null;
  }
  staleIndex(inst);
}
