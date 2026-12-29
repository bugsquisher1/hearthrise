// ============================================================
// src/core/hunt/targeting.js — TARGET CHOICE (spec §3.2 #11-15; parity TG-01..09)
//
// Who each unit is after. A hero picks from the ENGAGED monsters (a monster is
// engaged while it holds a target) in the order its Target setting gives, a kind it
// names first (kindOf: the kind-first Target)
// (no monster is immune to an element, Tyler 2026-11-06, so no element skips one). A monster keeps its target until that target falls
// (it then turns on the pull leader, TG-05/06; a SHOOTER on the hero farthest from it, shooters.js), a hero's attack peels it
// (TG-07), or a tank Challenges it (TG-08).
//
// A MELEE hero no monster is on walks to its MARK, the first monster its
// Target setting names (roles.js closeIn takes the walk), and keeps a target
// it stands beside until that target falls; a hero monsters ARE on (the
// holding tank) hits the best of what stands beside it. A ranged hero shoots
// the best it can reach.
//
// A unit with no role row (src/data/hunt-roles.js) is not driven here: it is
// a walker the caller moves (the movement fixtures). A solo hunt is a party of
// one: its hero is the leader, and "follow" is its own nearest.
//
// PURE ESM, dual-runtime. No DOM, no clock, no Math.random.
// ============================================================

import { HUNT_ROLES, CHALLENGE } from '../../data/hunt-roles.js';
import { MONSTERS } from '../../data/monsters.js';
import { ARENA_FIGHT } from '../../data/arena.js';
import { DEFAULT_TARGET_MODE } from '../../data/rule-subjects.js';
import { elementPermille, heroElementPermille } from '../elements.js';
import { cheb, dist2, los } from './grid.js';
import { unitById, leaderOf, leaderFor } from './movement.js';
import { makeEvent } from './events.js';
import { engagedFoesOf, engagedMonstersOf, livingMonstersOf, livingHeroesOf, heroUnitsOf, staleIndex } from './unit-index.js';
import { sideOf, isEnemy, isAlly, isHero, isMonster, isPlaced, inFight } from './sides.js';
import { rangeOf, aimOf } from './shooters.js';
import { reaimOf, wanders } from './monster-roles.js';
import { helpFor } from './help.js';
import { queueOn } from './react-queue.js';
import { hasEffect, isBare } from './status-effects.js';
import { guardPmOf } from './boss-guard.js';
import { twoParties } from './two-parties.js';

/* holdMs: ms a Challenged monster stays on its challenger (no other Challenge takes it meanwhile).
   The Challenge's cooldown is the ability's own clock (abilities.js `cds`). leaderLast: the leader's last target (TG-04).
   hold: the tank the party leader picked to hold the pack every lap (its unit; null = the tanks take turns), in
   force this lap. holdNext: the leader's pick as the settle last read it (combat-sim.js), in force from the next
   lap (pull-cycle.js nextPocket turns it at the lap boundary, never mid-pull). */
export const PERSISTED = Object.freeze({
  unit: Object.freeze([['holdMs', 'int']]),
  world: Object.freeze([['leaderLast', 'int?'], ['hold', 'int?'], ['holdNext', 'int?']]),
  pack: Object.freeze([]),
});

/** The role row a unit plays, or null (a monster, or a hero with no role). */
export const roleOf = (u) => (isHero(u) && HUNT_ROLES[u.role]) || null;

/** The living FOES of unit `u` that hold a target, in list order: what it can fight now (sides.js; unit-index.js: a frozen list, read
    once a sub-step in a swing). In a hunt a hero's foes are the monsters. */
export const engaged = (inst, u) => engagedFoesOf(inst, sideOf(u));

/** A monster's answer `pm` to a blow, permille, its resistance gone while it is bare (statuses.js `bares`); a weakness stays. */
export const bared = (unit, pm) => (pm < 1000 && isBare(unit) ? 1000 : pm);

/** What a blow of `element` is worth against `unit`, in permille (core/elements.js; never 0). A hero takes it less by
    its own resistance to it (`resistPm`, from its gear: combat-sim.js syncUnit), in full with none (every hero today). */
export const elementOn = (unit, element) => (isMonster(unit) ? bared(unit, elementPermille(MONSTERS[unit.kind], element)) : heroElementPermille(unit.resistPm, element));

/** Can hero `u` hit monster `m` from where it stands? Melee: adjacent. Ranged: range + line of sight (TG-02). */
export function inRange(inst, u, m) {
  const row = roleOf(u);
  if (!row || !m || !m.alive) return false;
  if (row.melee) return cheb(u, m) <= 1;
  return dist2(u, m) <= row.range * row.range && los(inst.grid, u, m);
}

/* Target modes (rule-subjects.js TARGET_MODES). Each compares two monsters for hero `u`;
   ties fall to the NEARER, then to unit id, so the order is total and the same on every
   runtime. (Ties went straight to id until 2026-10-21: a pack of one kind at full life
   put the same first-spawned monster first for "Strongest" whoever stood where.) */
const ORDER = Object.freeze({
  nearest: () => () => 0,
  weakest: () => (a, b) => a.hp - b.hp,
  /* Highest % life first, compared as integers (b.hp / b.maxHp vs a.hp / a.maxHp, cross-multiplied). */
  highest_pct: () => (a, b) => b.hp * a.maxHp - a.hp * b.maxHp,
  strongest: () => (a, b) => b.maxHp - a.maxHp,
  /* The monster the leader fights first (followed, TG-04), then nearest. (In an arena the leader itself goes for the lowest HP: its nearest is always the
     other side's shield hero, and a party that followed it there lost to every one that went past.) */
  follow: (inst, u) => {
    if (isPlaced(u) && leaderFor(inst, u) === u) return ORDER.weakest();
    const lt = followed(inst, u);
    return (a, b) => Number(b.id === lt) - Number(a.id === lt);
  },
});
/* THE KIND FIRST (the Krell's Hold design's engine piece 4: "Target set to take them first", remembered per ground, so it is set
   once). A hero's `tkind` names a monster kind (a MONSTERS id; null or absent, none): every engaged monster of that kind comes
   before every other, and within each the Target setting's own order holds. The settle writes it on the hero's unit from its
   settings at every boundary (combat-sim.js syncUnit; hunt-spawn.js heroSetup reads the server's `target_kind`); never persisted.
   A kind nothing in the fight is changes nothing. `settings.tkind` overrides the unit's own, as `settings.tmode` does. */
const kindOf = (u, settings) => {
  const k = settings && settings.tkind !== undefined ? settings.tkind : u.tkind;
  return typeof k === 'string' && k ? k : null;
};
const orderOf = (inst, u, mode, kind) => {
  const own = (ORDER[mode] || ORDER[DEFAULT_TARGET_MODE])(inst, u);
  /* (an arena of three parties or more: the party this one is after, before every other hero: arena-step.js) */
  const mark = inst.marks && isPlaced(u) ? inst.marks[sideOf(u)] : undefined;
  /* (and where flags are carried, the hero that carries this side's: arena-flags.js) */
  const prey = inst.prey && isPlaced(u) ? inst.prey[sideOf(u)] : undefined;
  if (prey !== undefined) return (a, b) => Number(b.id === prey) - Number(a.id === prey) || own(a, b);
  const cmp = mark === undefined ? own : (a, b) => Number(sideOf(b) === mark) - Number(sideOf(a) === mark) || own(a, b);
  return kind ? (a, b) => ((a.kind === kind ? 0 : 1) - (b.kind === kind ? 0 : 1)) || cmp(a, b) : cmp;
};

/* THE MODES THE FIGHT DOES NOT REORDER: a kind's max HP, the leader's choice. A melee hero beside a target
   turns to its mark when one of these ranks the mark strictly ahead (outranked); under nearest, lowest HP
   and highest % every blow reorders the pack, so it keeps the one it fights until that one falls. */
const STEADY_MODES = Object.freeze(['strongest', 'follow']);

/**
 * THE MONSTER A "FOLLOW" HERO FOLLOWS (TG-04): the one the leader is on NOW, else the one its last blow
 * hit; null for the leader itself (it has no one to follow). Until 2026-10-23 only the last blow's: at
 * every pull that named a monster of the pack before, so a follower opened on its own nearest and a
 * melee follower kept it until it fell (Andy a08: "Follow seems to just target the first creature").
 */
export function followed(inst, u) {
  const k = isPlaced(u) ? leaderFor(inst, u) : unitById(inst, inst.world.leader);
  if (k === u || (!isPlaced(u) && inst.world.leader === u.id)) return null;
  const on = k && Number.isInteger(k.target) ? unitById(inst, k.target) : null;
  return on && on.alive && isEnemy(u, on) ? on.id : isPlaced(u) ? null : inst.world.leaderLast;
}

/* HOW FAR monster `m` counts from `u` when a Target setting ties: the squared distance, but A SHIELDED BOSS STANDS BEHIND HIS ADDS
   (boss-guard.js guardPmOf): he counts at the corner of his ring of tiles, and an add as near goes first. Without it one tile decided a
   fight: Captain Hask beside a tank that stood at Krell's corner was fought or ignored to the end by which tile he had stopped on. */
const farOf = (inst, u, m) => (isMonster(m) && guardPmOf(inst, m) < 1000 ? 2 * cheb(m, u) ** 2 + 1 : dist2(m, u));

/** Ordered targets for `unit` by its Target setting (TG-01). `settings.tmode` overrides the unit's own. */
export function pickTargets(inst, unit, settings) {
  if (!unit || !roleOf(unit)) return [];
  const cmp = orderOf(inst, unit, (settings && settings.tmode) || unit.tmode, kindOf(unit, settings));
  return engaged(inst, unit).slice().sort((a, b) => cmp(a, b) || farOf(inst, unit, a) - farOf(inst, unit, b) || a.id - b.id);
}

/**
 * Does melee hero `u`'s Target setting rank another engaged monster STRICTLY ahead of `cur` (a stronger
 * kind under "Strongest", the leader's monster under "Follow"; never a tie, so the nearer/id tie-break
 * never moves it)? Asked only when its re-aim clock is due (aiMs, roles.js closeIn): a mark with no free
 * tile beside it is tried once a re-aim, never a path search every sub-step.
 */
function outranked(inst, u, cur) {
  /* the kind first is steady under every mode (a monster's kind never changes): its kind engaged and this one not of it */
  const kind = kindOf(u);
  if (kind && !(u.aiMs > 0) && cur.kind !== kind && engaged(inst, u).some((m) => m.kind === kind)) return true;
  if (u.aiMs > 0 || !STEADY_MODES.includes(u.tmode)) return false;
  const cmp = orderOf(inst, u, u.tmode, kind);
  return engaged(inst, u).some((m) => m !== cur && cmp(m, cur) < 0);
}

/** The basic attack's target: the first in order it can hit. */
export function basicTarget(inst, u) {
  /* THE FIRST IN pickTargets' ORDER THAT IS IN RANGE, picked without sorting the pack (lane/r-engine-profile part 2: every hero,
     every sub-step). That order is a strict total order (its mode's key, then the distance, then the id, which no two units
     share), so the first in range is the least of the monsters in range: take the least, and only if it is out of range set
     it aside and take the next. inRange is pure, and no line of sight is traced past the answer. */
  if (!u || !roleOf(u)) return null;
  const cmp = orderOf(inst, u, u.tmode, kindOf(u));
  const left = engaged(inst, u).slice();
  while (left.length) {
    let bi = 0;
    for (let i = 1; i < left.length; i++) {
      const a = left[i]; const b = left[bi];
      if ((cmp(a, b) || farOf(inst, u, a) - farOf(inst, u, b) || a.id - b.id) < 0) bi = i;
    }
    const m = left[bi];
    if (inRange(inst, u, m)) return m;
    left[bi] = left[left.length - 1]; left.pop();
  }
  return null;
}

/** THE ONE WRITER OF A MONSTER'S TARGET (every turn below; a test drives it): a held turn away is a taunt lost. */
export function retarget(inst, m, id, sc) {
  if (m.target === id) return;
  const was = isMonster(m) && Number.isInteger(m.target) ? unitById(inst, m.target) : null;
  /* A TAUNT LOST EARLY: a monster still held on its challenger turns away (a Stalker breaking off, a peel): the challenger's reactions */
  if (was && m.holdMs > 0 && isHero(was) && was.alive === true) queueOn(inst, was, 'taunt_lost', { m });
  m.target = id;
  staleIndex(inst);
  if (Number.isInteger(id)) sc.emit(makeEvent('target', sc.atMs, { u: m.id, t: id }));
}

/**
 * A HERO'S ATTACK CAN DRAW A QUEUED MONSTER ONTO IT (spec §3.2 #13, TG-07). The
 * role's peel chance (permille) is drawn only when a monster could be drawn: one
 * that is queued behind the leader and not touching him. Answers the drawn monster.
 */
export function peel(inst, sc, hero) {
  const row = roleOf(hero);
  const k = leaderFor(inst, hero);
  if (!row || !row.peel || !k || k === hero || hasEffect(hero, 'unseen')) return null;
  const free = engaged(inst, hero).filter((m) => m.target === k.id && m.queued && !(m.holdMs > 0) && cheb(m, k) > 1);
  if (!free.length || sc.rng.int(1, 1000) > row.peel) return null;
  retarget(inst, free[0], hero.id, sc);
  return free[0];
}

/* ── THE CHALLENGE (spec §3.2 #14, TG-08; Tyler 2026-10-16) ─────────────────
   "The tank holds and auto-casts Challenge whenever an engaged on-screen monster
   is not targeting him. Monsters can switch targets." ONE Challenge, for EVERY
   tank in the party: the `challenge` ability (src/data/abilities.js), FIRED BY THE
   ONE ABILITY PATH (abilities.js castAbilities, roadmap p12 / audit c18): its
   SUPPORT lane, its cooldown and its slot's conditions apply as for any ability;
   this module only says what it may take (challengeable) and takes it
   (challengeFrom). The tank's default bar holds it (rule-subjects.js ROLE_RULES).
   It takes every engaged monster within CHALLENGE.radius that is not on the tank
   and not HELD by another tank's Challenge; each one it takes is held
   CHALLENGE.holdMs. A hold on a hero that is NO tank (Pinning Throw, Hammerfall)
   does not keep the holding tank off it (security, 2026-12-25).
   ONE HOLDER A LAP (designer 2026-10-21, Option A; live v0.2.24: "monsters are
   retargeting onto the secondary member often, until the primary uses Challenge",
   the two tanks traded the pack every 8 s): the lap's HOLDING tank (holderTank)
   takes anything not on it; every other tank takes only a monster on a hero that
   is NOT a tank (the overflow: a peel off the Healer), never one already on a tank.
   The holder rotates once a lap of the route (pull-cycle.js `runs`, which moves only
   after the last pocket's regroup, never mid-pull): the first tank by seat (unit id)
   first, then the next, so over laps every tank holds and trains Defense. The lap's
   holder also PULLS its lap (pull-cycle.js pullLeader; bug #61, Andy 10-22: the
   off-tank yanked every pack the leader had just pulled).
   ONE TANK HOLDS (Tyler 2026-10-22, the party's "One tank holds"): the tank the
   leader picked (world.hold) holds every lap while it stands in the hunt, whatever
   the floor below; the others take only the overflow. With no pick, or once the
   picked tank has left or fallen, the tanks still standing take turns. */
const isTank = (u) => !!(roleOf(u) && roleOf(u).tank);

/**
 * Is tank `u` too weak to take a turn: its maxHp under CHALLENGE.holderMinHpPm of the strongest
 * of the living tanks `living`'s (designer 2026-10-21: an L9 holding for an L19 died)?
 */
export const underHoldFloor = (u, living) => u.maxHp * 1000 < living.reduce((n, x) => Math.max(n, x.maxHp), 0) * CHALLENGE.holderMinHpPm;

/** The leader's pick in force (world.hold) while it stands as a living tank, else null ("One tank holds"). */
export function pickInForce(inst) {
  const id = inst.world.hold;
  return Number.isInteger(id) ? inst.world.units.find((u) => u.id === id && u.alive && isTank(u)) || null : null;
}

/** THE TANKS THAT TAKE TURNS: the living tanks in seat (unit id) order, less any under the floor (underHoldFloor). */
export function turnTanks(inst, u) {
  /* (a tank is a hero: the living heroes, unit-index.js, in list order; the party's own by kind, hunt structure: sides.js) */
  const living = livingHeroesOf(inst).filter((h) => isTank(h) && (!u || !isPlaced(u) || isAlly(u, h)));
  return living.filter((u) => !underHoldFloor(u, living)).sort((a, b) => a.id - b.id);
}

/**
 * THE LAP'S HOLDING TANK: the leader's pick (world.hold) while it stands; else the tanks that
 * take turns (turnTanks), the first by seat on the first lap, rotated by the laps run. Never
 * read from the pull leader (that one follows the holder: pull-cycle.js pullLeader). Null with
 * no tank. (A tank joining mid-lap, or levelling past the floor, changes the turns' length and
 * can move the holder at once: rare, and the next lap settles it.)
 * `u`: in an arena each side has its own, so the hero asking says whose; a hunt has one, whoever asks.
 */
export function holderTank(inst, u) {
  const pick = pickInForce(inst);
  if (pick) return pick;
  const tanks = turnTanks(inst, u);
  if (!tanks.length) return null;
  const runs = Number.isInteger(inst.world.runs) && inst.world.runs > 0 ? inst.world.runs : 0;
  return tanks[runs % tanks.length];
}

/**
 * THE TANKS THAT HOLD NOW. One party: the lap's holding tank. TWO PARTIES (two-parties.js): the lap's holding tank and the first tank of the
 * other party, each keeping its half of the pull. None with no tank.
 */
export function holdersOf(inst, u) {
  const first = holderTank(inst, u);
  if (!first || isPlaced(first) || !twoParties(inst.world)) return first ? [first] : [];
  const other = turnTanks(inst).find((t) => t.acct && t.acct !== first.acct);
  return other ? [first, other] : [first];
}
/** The holding tank hero `u` stands with: its own party's where two hold (holdersOf), else the lap's. */
export function holderFor(inst, u) {
  const all = holdersOf(inst, u);
  return all.find((t) => t.acct === u.acct) || all[0] || null;
}
/* With two holders, what the Challenge of `k` may take off the other one: the nearest, until each has half (never one each way in turn). */
function halfOff(inst, k, holders) {
  if (holders.length < 2) return [];
  const other = holders.find((h) => h !== k), all = engaged(inst, k);
  const theirs = all.filter((m) => m.target === other.id), mine = all.filter((m) => m.target === k.id).length;
  const n = Math.floor((theirs.length - mine) / 2);
  return n < 1 ? [] : theirs.filter((m) => cheb(m, k) <= CHALLENGE.radius).sort((a, b) => dist2(a, k) - dist2(b, k) || a.id - b.id).slice(0, n);
}

/** The monsters a Challenge by tank `k` would take now (none when `k` is not a living tank). */
export function challengeable(inst, k) {
  return inReachOf(inst, k);
}
/** THE CHALLENGE HOLDS ON: the monsters tank `k` already holds in its reach whose hold ends before its next Challenge could land, and that would turn
    away then (monster-roles.js wanders: a Shooter, a Caster). The Challenge renews them, so what it holds never leaves for a moment and comes back.
    The Talents of v0.3.44 dropped the old Hold Fast, and one party's monsters turned 1,860 times an hour. A Stalker still breaks off halfway,
    and only the holding tank renews: what a second tank picked up goes to the holder when its hold ends. */
export const renewable = (inst, k) => (!isTank(k) || !k.alive || !holdersOf(inst, k).includes(k) ? []
  : engaged(inst, k).filter((m) => m.target === k.id && m.holdMs > 0 && m.holdMs <= CHALLENGE.renewMs && CHALLENGE.radius >= cheb(m, k) && wanders(inst, m)));
/* the monsters tank `k`'s Challenge reaches and may take by the one-holder rule */
function inReachOf(inst, k) {
  if (!isTank(k) || !k.alive) return [];
  const holders = holdersOf(inst, k), holds = holders.includes(k);
  /* a non-holder takes only what is on a hero that is not a tank */
  const onNonTank = (m) => { const t = unitById(inst, m.target); return !!t && isAlly(k, t) && !isTank(t); };
  /* the holding tank also takes what a hero that is no tank holds: what a leap or Pinning Throw pulled off a shooter is waiting for it. (A Stalker that broke
     off a Challenge halfway is held by nobody it is after: it has its time, as its role says.) */
  const lent = (m) => holds && onNonTank(m) && heldThere(m, unitById(inst, m.target));
  const two = holders.length > 1 && holds, half = two ? halfOff(inst, k, holders) : [];
  return engaged(inst, k).filter((m) => m.target !== k.id && (half.includes(m)
    || ((!(m.holdMs > 0) || lent(m)) && cheb(m, k) <= CHALLENGE.radius && (two ? onNonTank(m) : holds || onNonTank(m)))));
}

/**
 * THE CHALLENGE'S EFFECT, the one writer of a taunt: every monster `challengeable`
 * names turns on `k`, leaves its queue and is held. Answers how many it took.
 * Emits `target` per monster and one `challenge`; the cast, its clocks and its
 * `cast` event are the ability path's (abilities.js fire).
 */
export function challengeFrom(inst, sc, k) {
  const took = challengeable(inst, k);
  const hold = CHALLENGE.holdMs;
  /* (an enemy hero is held for less, data/arena.js) */
  for (const m of took) { retarget(inst, m, k.id, sc); m.queued = false; m.holdMs = isPlaced(m) ? ARENA_FIGHT.challengeMs : hold; }
  for (const m of renewable(inst, k)) m.holdMs = hold;
  if (took.length) sc.emit(makeEvent('challenge', sc.atMs, { u: k.id }));
  if (took.length) queueOn(inst, k, 'taunt', { n: took.length, list: took });
  return took.length;
}

/**
 * SLIP AWAY'S EFFECT (abilities.js `sheds`): every engaged monster on hero `u` that no Challenge holds turns on whom it
 * would take without `u` (its role's reach, else the holding tank, else the nearest hero standing). Alone, nothing turns. Answers how many turned.
 */
export function shedFrom(inst, sc, u) {
  const others = livingHeroesOf(inst).filter((h) => h !== u && isAlly(u, h));
  if (!others.length) return 0;
  const tank = holderTank(inst, u);
  let n = 0;
  for (const m of engaged(inst, u)) {
    if (m.target !== u.id || m.holdMs > 0) continue;
    const near = tank && tank !== u ? tank : others.reduce((a, b) => (dist2(b, m) < dist2(a, m) ? b : a));
    const id = aimOf(inst, m, near.id);
    if (id === null || id === u.id) continue;
    retarget(inst, m, id, sc); m.queued = false; n++;
  }
  return n;
}

/** Hero `h` is knocked down (knockdown.js KD-4): the `n` nearest monsters on it turn on `to`, the hero who steps up, no longer held. */
export function turnOff(inst, sc, h, n, to) {
  const on = engagedMonstersOf(inst).filter((m) => m.target === h.id).sort((a, b) => dist2(a, h) - dist2(b, h) || a.id - b.id);
  for (const m of on.slice(0, n)) { retarget(inst, m, to.id, sc); m.holdMs = 0; m.queued = false; }
}

/** Is monster `m` held where it is: its hold runs, and `on`, the hero it is after, is the one who holds it. A Stalker that broke off a Challenge halfway
    (monster-roles.js heldPm) is after somebody else with that hold still running, so it is loose. */
export const heldThere = (m, on) => m.holdMs > 0 && !!on && (isTank(on) || on.role === 'skirmisher' || (m.statuses || []).some((st) => st.s === 'kept' && st.src === on.id && st.left > 0));

/** Is monster `m` loose on an ally of hero `u` that is no tank (abilities.js `turnsMs`: what Pinning Throw and Shield Throw take first)? */
export function looseOnAlly(inst, u, m) {
  const to = m.target === u.id ? null : unitById(inst, m.target), on = heldThere(m, to) ? null : to;
  return !!on && on.alive === true && isAlly(u, on) && !isTank(on);
}

const TURN_TILES = 3;
/** PINNING THROW'S EFFECT (abilities.js `turnsMs`, `turns`): the monster it hit, loose on an ally that is no tank, turns on `u` and is held `ms`;
    so do the nearest loose ones within TURN_TILES of it that `may` be turned, up to `n` in all. Answers those that turned.
 * @param {(m: any) => boolean} [may] */
export function turnFrom(inst, sc, u, m, ms, n, may = () => true) {
  const loose = (o) => o.alive && looseOnAlly(inst, u, o) && may(o);
  const more = engaged(inst, u).filter((o) => o !== m && loose(o) && cheb(o, m) <= TURN_TILES).sort((a, b) => cheb(a, m) - cheb(b, m) || a.id - b.id);
  const took = [...(loose(m) ? [m] : []), ...more].slice(0, n || 1);
  for (const o of took) { retarget(inst, o, u.id, sc); o.queued = false; o.holdMs = isPlaced(o) ? Math.min(ms, ARENA_FIGHT.challengeMs) : ms; }
  return took;
}

/* Is any engaged monster on hero `u` (it holds them: a tank's hold, a peeled healer)? A SHOOTER on it is not held: it shoots
   from where it stands (shooters.js), so a Melee hero it shoots still walks to its mark. */
const holding = (inst, u) => !isPlaced(u) && engaged(inst, u).some((m) => m.target === u.id && !rangeOf(inst, m));

/**
 * Phase-AI hook, every sub-step: holds run down, monsters whose target fell turn
 * on the leader (TG-05/06), then every hero with a role picks its target (a
 * tank's Challenge is cast on the attack hook, abilities.js castAbilities):
 *   a MELEE hero no monster is on (a second tank, a Melee DPS) keeps the target it
 *   stands beside until it falls, else takes its MARK, the first its Target
 *   setting names, wherever it stands (roles.js closeIn walks it there);
 *   any other hero hits the best it can reach, else keeps one to walk to.
 * A hero with nothing to hit while the leader is on the move follows him instead
 * (RO-05, movement.followTrail follows a hero with no target).
 */
export function chooseTargets(inst, sc) {
  const k = leaderOf(inst);
  for (const m of inst.world.units) if (m.holdMs > 0) m.holdMs = Math.max(0, m.holdMs - sc.dtMs);
  /* (the monsters' own AI, by kind: unit-index.js) */
  for (const m of engagedMonstersOf(inst)) {
    const t = unitById(inst, m.target);
    /* (a SHOOTER turns on the hero farthest from it instead: shooters.js aimOf) */
    if (!t || !t.alive) { retarget(inst, m, aimOf(inst, m, k && k !== t ? k.id : null), sc); m.holdMs = 0; }
  }
  /* A monster whose target walked out (leaveHero clears it; a death stops the swing first, so the turn above never ran) turns the same
     way while its pack is in the fight, else no hero can pick it and the pocket never clears (a no-fight stall). */
  for (const m of livingMonstersOf(inst)) {
    if (Number.isInteger(m.target) || !(inst.world.packs[m.pocket] && inst.world.packs[m.pocket].aggro)) continue;
    retarget(inst, m, aimOf(inst, m, k ? k.id : null), sc); m.holdMs = 0;
  }
  /* A ROLE KEEPS TO ITS REACH (monster-roles.js reaimOf; the Danger scale only, nothing off it): unheld, it turns to the hero its reach asks for
     (blinded, White Out, to the holding tank) */
  const tank = holderTank(inst);
  for (const m of engagedMonstersOf(inst)) { const id = hasEffect(m, 'blinds') && tank && !(m.holdMs > 0) ? tank.id : reaimOf(inst, m); if (id !== null) retarget(inst, m, id, sc); }
  const fighting = inst.world.phase === 'fight';
  const moving = !!k && k.path.length > 0;
  /* (only a hero has a role: the hero units, unit-index.js, in list order; nothing below changes who is one) */
  for (const u of heroUnitsOf(inst)) {
    if (!roleOf(u)) continue;
    if (!u.alive || !fighting) { u.target = null; continue; }
    /* (an arena: a hero a Challenge or a throw turned stays on who turned it while the hold runs) */
    if (isPlaced(u) && u.holdMs > 0) { const on = unitById(inst, u.target); if (on && on.alive && isEnemy(u, on)) continue; u.holdMs = 0; }
    const leaderMoving = !isPlaced(u) && moving;
    /* (a back-row hero with enemies on it, away from the front: a front hero set to help goes to them: help.js) */
    const at = helpFor(inst, u);
    if (at) {
      if (u.target !== at.id) u.aiMs = 0;
      u.target = at.id;
      continue;
    }
    const marks = roleOf(u).melee && u.chase && !holding(inst, u);
    const cur = marks ? unitById(inst, u.target) : null;
    /* Kept while it stands beside it or walks a path that ends beside it (roles.js closeIn's pick). */
    const enRoute = !!cur && !!u.goal && u.path.length > 0 && cheb({ x: u.goal[0], y: u.goal[1] }, cur) <= 1;
    if (cur && cur.alive && inFight(cur) && (inRange(inst, u, cur) || enRoute) && !outranked(inst, u, cur)) continue;
    const b = marks ? null : basicTarget(inst, u);
    const all = !b && (u === k || !leaderMoving) ? pickTargets(inst, u) : [];
    const first = b || all[0] || null;
    const id = first ? first.id : null;
    /* A new mark is walked to at once, not after the last walk's re-aim clock (roles.js closeIn). */
    if (marks && id !== u.target) u.aiMs = 0;
    u.target = id;
  }
}
