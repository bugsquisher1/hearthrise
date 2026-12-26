// ════════════════════════════════════════════════════════════════════════
// src/world/town-trips.js — A HERO AT WORK CARRIES ITS GOODS WHERE THEY BELONG (display only).
//
// Tyler 2026-12-25: "make sure that players see each other as often as possible". A job runs for hours on one stand, so a working town
// stood still. Each hero at work now shoulders a load every few minutes, walks to the place round the Great Hearth where it belongs (logs to
// the wood pile, ore to the ore pile, fish and crops to the cook fires: town/trips.js), sets it down, warms up at the fire and walks back to
// the same stand.
// Where it is is a pure function of ITS STAND and the server's clock: one hero a stand, so every player sees the same hero at the same
// step, a reload changes nothing, and nothing is sent or kept. The server's stand, the job, its pay and its time never read this.
//
//   createTownTrips(map)          -> { at(stand, station, clock) }
//   at([x, y], 'mine', ms)        -> null while it works at its stand, else { x, y, dir, diag, moving, walked, load }
// PURE: no DOM, no window, no G.
//
//   createTripFeet(trips, map)   -> { at(stand, station, clock), out(), land(steer, now), load() }   one hero's trips over its own feet:
//                                   a trip never moves the feet, and they take over where it was seen when it ends early
// `load`: the load's sprite while it carries, null on the way back. A walker with a load goes on foot (far: false: core/riding.js).
// It rides on the hero's BACK (CARRY): behind it when it faces you, over its back when it walks away, never over its head (Tyler
// 2026-12-26: a miner drawn whole under its basket).
// ════════════════════════════════════════════════════════════════════════
import { findPath, walkable } from './core/path.js';
import { diagonalOf } from './core/facing.js';
import { facingFor, WALK_TILES_PER_S } from './steer-local.js';
import { GRIDS } from '../data/world/art-budget.js';
import { TRIPS } from '../data/world/town/trips.js';

/* Where a load hangs on a hero, by the way it faces: [across, up] from its feet, art px, and whether it is drawn over the hero. */
const CARRY = Object.freeze({
  s: [0, 18, false], se: [-8, 14, false], e: [-11, 14, false], ne: [-8, 5, true],
  n: [0, 5, true], nw: [8, 5, true], w: [11, 14, false], sw: [8, 14, false],
});

/* How much of a load afloat is under the water, art px. */
const ADRIFT_PX = 5;

/** A stand's own number, the same in every browser. */
const seedOf = ([x, y]) => ((x * 73856093) ^ (y * 19349663)) >>> 0;

/** The walk between two tiles: its corners, how far along each lies, its heading. Null when there is no way. */
function walkOf(map, from, to) {
  const pts = findPath(map.mask, map.w, map.h, from, to);
  if (!pts || pts.length < 2) return null;
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { pts, cum, trip: [to[0] - from[0], to[1] - from[1]], ms: (cum[cum.length - 1] / WALK_TILES_PER_S) * 1000 };
}

/** Where a walk is `ms` into it. */
function along(walk, ms) {
  const { pts, cum } = walk, d = Math.min(cum[cum.length - 1], (ms / 1000) * WALK_TILES_PER_S);
  let lo = 1, hi = pts.length - 1;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (cum[mid] < d) lo = mid + 1; else hi = mid; }
  const [x0, y0] = pts[lo - 1], [x1, y1] = pts[lo], k = (d - cum[lo - 1]) / (cum[lo] - cum[lo - 1]);
  return { x: x0 + (x1 - x0) * k, y: y0 + (y1 - y0) * k, dir: facingFor(x1 - x0, y1 - y0, walk.trip, 's'), diag: diagonalOf(x1 - x0, y1 - y0), moving: true, walked: d, far: false };
}

export function createTownTrips(map, rules = TRIPS[map.id]) {
  const loops = new Map();
  let made = -1;   // the clock's ms a loop was last planned on: one a frame, so a full town opening plans no pile of walks in one

  function plan(stand, station) {
    const s = seedOf(stand), { load, to } = rules.goods[station], place = rules.places[to];
    const pick = (list, by) => { const open = list.filter(([x, y]) => walkable(map.mask, map.w, map.h, x, y)); return open[Math.floor(s / by) % open.length]; };
    const drop = pick(place.at, 7), warm = pick(rules.fire, 13), by = place.past && pick(place.past, 1);
    if (!drop || !warm || (place.past && !by)) return null;
    const stops = by ? [stand, by, drop] : [stand, drop], there = stops.slice(1).map((p, i) => walkOf(map, stops[i], p));
    const back = [walkOf(map, drop, warm), walkOf(map, warm, stand)];
    if (![...there, ...back].every(Boolean)) return null;
    const rest = (at, dir, ms) => ({ rest: { x: at[0], y: at[1], dir, diag: null, moving: false, walked: 0, far: false }, ms });
    const steps = [...there.map((walk) => ({ walk, ms: walk.ms, load: true })), { ...rest(drop, drop[2], rules.dropMs), load: true },
      { walk: back[0], ms: back[0].ms }, rest(warm, 'n', rules.warmMs), { walk: back[1], ms: back[1].ms }];
    const away = steps.reduce((n, l) => n + l.ms, 0), work = Math.max(rules.workMs, away * rules.workShare) + (s % rules.spreadMs);
    return { steps, work, loop: work + away, phase: s % 7919 / 7919, load, to };
  }

  return {
    at(stand, station, clock) {
      if (!rules || !rules.goods[station] || !Number.isFinite(clock)) return null;
      const key = stand[0] + ',' + stand[1] + ',' + station;
      let l = loops.get(key);
      if (l === undefined) {
        if (made === clock) return null;
        made = clock;
        loops.set(key, l = plan(stand, station));
      }
      if (!l) return null;
      let t = (clock + l.phase * l.loop) % l.loop - l.work;
      if (t < 0) return null;
      for (const s of l.steps) {
        if (t < s.ms) return Object.assign(s.walk ? along(s.walk, t) : { ...s.rest }, { load: s.load ? l.load : null });
        t -= s.ms;
      }
      return null;
    },
    /** A stand's loop once planned (a test probe). */
    loopOf: (stand, station) => loops.get(stand[0] + ',' + stand[1] + ',' + station) || null,
  };
}

/** One hero's trips over its own feet (steer-local.js): where it is drawn while it is out. */
export function createTripFeet(trips, map) {
  const T = map.T || GRIDS.base.T, onPixel = (v) => Math.round(v * T) / T;
  let out = null;
  return {
    /** Its place on a trip now, or null: its feet stand at their work. `stand`: the tile its feet hold, null when it isn't at work there. */
    at: (stand, station, clock) => (out = stand ? trips.at(stand, station, clock) : null),
    /** Out on a trip as last drawn. */
    out: () => !!out,
    /** Its feet take over from where it is seen (the job ended, its stand moved, the player steers it). True when it was out. */
    land(steer, now) {
      if (!out) return false;
      steer.setAt(out.x, out.y, now);
      out = null;
      return true;
    },
    /** The load on its back, a unit of its own (`hop`: how high it hangs), or null. `seen`: drawn somewhere else just now (town-moments.js), its load
        with it, afloat beside it in the river and nowhere while both are under. */
    load(seen) {
      if (!out || !out.load || (seen && seen.gone)) return null;
      if (seen && seen.wade) return seen.adrift ? { id: out.load, x: onPixel(seen.adrift[0]), y: onPixel(seen.adrift[1]), dir: 's', wade: ADRIFT_PX } : null;
      const p = seen || out, [across, up, over] = CARRY[p.diag || p.dir];
      return { id: out.load, x: onPixel(p.x) + across / T, y: onPixel(p.y) + (over ? 1 : -1) / T, dir: 's', hop: up + (p.hop || 0) };
    },
  };
}
