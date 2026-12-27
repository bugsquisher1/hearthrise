// ============================================================
// src/core/hunt/arena-flags.js — CAPTURE THE FLAG: WHERE EACH FLAG IS, AND WHO RUNS WHERE FOR IT (arena-step.js opens every sub-step with it)
//
// `world.arena.flags`, one a side: { home: [x, y], at: [x, y], by: unit id | null, downMs: the fight's ms it was dropped at | null }.
//
//   TAKEN      a hero beside the enemy's flag picks it up, wherever it lies, and carries it slower than it runs (ARENA_FLAG.carryPm)
//   DROPPED    it falls where its carrier does. A hero of its own party beside it sends it home; so does ARENA_FLAG.lieMs
//   CAPTURED   carried to the carrier's own stand while its own flag is there
//
//   THE JOBS   (data/arena.js ARENA_JOBS, a pick's own)  `run` goes for the enemy's flag and leaves every fight for it; `guard` keeps near its own stand;
//              `fight` fights. Whoever carries runs home. A hero with somewhere to be holds an `errand`, a tile, and roles.js walks it there; it strikes
//              what comes in reach on the way. The rest go first for the enemy hero that carries their flag (`inst.prey`, targeting.js).
//
// `world.arena.told` is what happened, in order: { atMs, side: whose flag, what: 'take' | 'drop' | 'home' | 'score', u, x, y }.
//
// PURE ESM, dual-runtime. No DOM, no clock, no Math.random. No draw.
// ============================================================

import { ARENA_FLAG } from '../../data/arena.js';
import { cheb } from './grid.js';
import { sideOf } from './sides.js';

const tile = ([x, y]) => ({ x, y });
const beside = (u, at) => cheb(u, tile(at)) <= 1;

/** The flags as a fight begins: each on its party's stand. */
export const flagsAt = (sides, stands) => Object.fromEntries(sides.map((s, i) => [s, { home: stands[i], at: stands[i], by: null, downMs: null }]));

function goHome(f) { f.at = f.home; f.by = null; f.downMs = null; }

/* the nearest of `list` beside `at`, the lower id where two are as near */
const first = (list, at) => list.filter((u) => beside(u, at)).sort((a, b) => cheb(a, tile(at)) - cheb(b, tile(at)) || a.id - b.id)[0] || null;

/* one flag, `side`'s: dropped, sent home, taken or brought in */
function turnFlag(a, side, foe, up, sc, ms) {
  const f = a.flags[side], own = up[side], foes = up[foe];
  const tell = (what, u) => a.told.push({ atMs: sc.atMs, side, what, u: u ? u.id : null, x: f.at[0], y: f.at[1] });
  if (f.by !== null) {
    const u = foes.find((v) => v.id === f.by);
    if (u) {
      f.at = [u.x, u.y];
      if (beside(u, a.flags[foe].home) && a.flags[foe].by === null && a.flags[foe].downMs === null) { a.caps[foe] += 1; tell('score', u); u.speed = u.runs; goHome(f); }
      return;
    }
    f.by = null; f.downMs = ms; tell('drop', null);
  }
  const lies = f.downMs !== null, saved = lies ? first(own, f.at) : null;
  if (saved || (lies && ms - f.downMs >= ARENA_FLAG.lieMs)) { goHome(f); tell('home', saved); return; }
  const u = first(foes, f.at);
  if (!u) return;
  f.by = u.id; f.downMs = null; f.at = [u.x, u.y];
  u.runs = u.speed; u.speed = Math.floor((u.speed * ARENA_FLAG.carryPm) / 1000);
  tell('take', u);
}

/* where hero `u` has to be, or null while it fights */
function errandOf(a, u, side, foe) {
  const mine = a.flags[side], theirs = a.flags[foe], far = (at) => cheb(u, tile(at));
  if (theirs.by === u.id) return mine.home;
  if (mine.downMs !== null && u.job !== 'run' && far(mine.at) <= ARENA_FLAG.saveTiles) return mine.at;
  if (u.job === 'run' && theirs.by === null) return theirs.at;
  if (u.job === 'guard' && mine.by === null && far(mine.home) > ARENA_FLAG.guardTiles) return mine.home;
  return null;
}

/** The sub-step's flags: `up`, each side's living heroes. */
export function flagStep(inst, sc, up) {
  const a = inst.world.arena, sides = inst.ground.sides, ms = sc.atMs - inst.ground.fromMs, other = (s) => sides[1 - sides.indexOf(s)];
  /* (each side's turn to be first is the other's the next sub-step: both flags can change hands at once) */
  const turn = (ms / sc.dtMs) % 2 ? sides.slice().reverse() : sides;
  for (const s of turn) turnFlag(a, s, other(s), up, sc, ms);
  inst.prey = {};
  for (const s of sides) {
    if (a.flags[s].by !== null) inst.prey[s] = a.flags[s].by;
    for (const u of up[s]) u.errand = errandOf(a, u, s, other(s));
  }
}
