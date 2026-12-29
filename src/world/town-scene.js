// ════════════════════════════════════════════════════════════════════════
// src/world/town-scene.js — THE COMMON: who else is here, walking where they walk.
//
// The people come from the character's TownPresence (src/session/
// town-presence.js): each walker as the server last placed it — the tile it
// stands on, the tile it walks to, its facing, its name, level and role. The
// server is a second or two behind a real walker, so a peer is never moved by
// teleporting it onto each answer: each peer has its OWN FEET (steer-local.js
// createSteer, the same planner and speed the local hero walks with), and a new
// goal from the server re-aims those feet mid-stride. The walk clip is played
// by distance (walkClip), so a re-aimed walk never restarts its animation, and
// a peer that arrives turns to the facing the server named. Only a peer drawn
// more than TOWN_PRESENCE.snapTiles from where the server says it is (an exit,
// a long gap) jumps. A walker the server stops naming is gone on the next
// answer; a reported tile inside a hedge or a building stands on the nearest
// open tile instead (the server does not hold the collision mask).
// Each peer wears the outfit its character chose (the server's walker.outfit,
// else its role's style-1 outfit; src/data/hunt-outfits.js, the one
// the hunt draws it in), carries a nameplate (name · level) and is stamped
// ref.player so a right-click opens the shared player menu for that account.
// PURE: no DOM, no window, no G — the caller passes the walkers and the clock.
// ════════════════════════════════════════════════════════════════════════
import { TOWN_PRESENCE } from '../data/town-presence.js';
import { outfitSprite } from '../data/hunt-outfits.js';
import { createSteer, standOn, walkClip } from './steer-local.js';
import { extras } from './extras-door.js';
import { rideOf } from './core/riding.js';
import { pickFacing } from './core/facing.js';
import { breathOffset } from '../render/motion.js';
import { GRIDS } from '../data/world/art-budget.js';
import { say } from '../data/lang.js';

/** A tile coordinate on the whole art pixel of a `T` px grid. */
const onPixelOf = (T) => (v) => Math.round(v * T) / T;
/** The same report as before (the server re-sends a walker unchanged until it moves). */
const sameSpot = (a, b) => a.x === b.x && a.y === b.y && a.gx === b.gx && a.gy === b.gy && a.dir === b.dir;
/** A peer's plate, from what the server said: "Marlow · 18" with "the Wolfer" under it (Tyler 2026-11-08). A Game Master's
    plate says GM in words (once: "GM Tyler" already does), and its gold repeats it (ART_DIRECTION: color is never the only cue). */
export const plateOf = (w) => ({ text: (w.gm && !/^GM\b/.test(w.name) ? say('GM') + ' ' : '') + w.name + (w.level !== null ? ' (' + w.level + ')' : ''), title: w.title || null, kind: w.gm ? 'gm' : 'peer' });

const STILL = Object.freeze({ at: () => null, land: () => false, load: () => null });   // a hero with no trips (extras-door.js: the late half lost)

/** What a moment changes in how a hero is drawn: in the air, in the water, under it. */
export const drawnIn = (seen) => (seen ? { hop: seen.hop || 0, wade: seen.wade || 0, ...(seen.gone ? { alpha: 0 } : null) } : null);

/**
 * The town's people, frame by frame, for ONE map. frame(walkers, now) → units.
 * @param {object} map  compileMap() output for a town map
 * @param {{sprites: object, limits?: object, trips?: any, atWork?: any, ready?: (id: string) => boolean, moments?: () => any}} o  the atlas book's sprites (for the walk clip's length)
 */
export function createTownCast(map, o) {
  const limits = o.limits || TOWN_PRESENCE;
  const onPixel = onPixelOf(map.T || GRIDS.base.T);   // a map compiled without a grid is the base grid's
  const people = new Map();   // id -> { steer, goal: [x, y], dir, w, seat (its place in the breath), feet }
  const late = extras(), trips = o.trips || (late && late.createTownTrips(map)), atWork = o.atWork || (late && late.createAtWork(map));

  function place(w, now) {
    const at = standOn(map, [w.x, w.y]);
    const steer = createSteer(map, at);
    const p = { steer, goal: null, dir: w.dir, w, seat: people.size, feet: late ? late.createTripFeet(trips, map) : STILL, stance: late && late.createStance() };
    aim(p, w, now);
    return p;
  }
  function aim(p, w, now) {
    const goal = standOn(map, [w.gx, w.gy]);
    if (!p.goal || p.goal[0] !== goal[0] || p.goal[1] !== goal[1]) { p.goal = goal; p.steer.walkTo(goal, now, false); }
    p.dir = w.dir;
    p.w = w;
  }

  return {
    /**
     * @param {object[]} walkers  TownPresence.walkers()
     * @param {number} now  ms
     * @param {number} [clock]  the server's clock, ms: when each hero at work carries its goods (town-trips.js); absent, none does
     * @param {string[]} [apart]  'id:slot' of the walkers drawn elsewhere (the viewed hero's own party behind it): no moment is theirs
     * @returns {object[]} the units to draw
     */
    frame(walkers, now, clock, apart) {
      const live = new Set();
      for (const w of walkers || []) {
        /* a person is a CHARACTER (its user and slot): one account's two characters are two people */
        const key = w.id + ':' + w.slot;
        live.add(key);
        let p = people.get(key);
        if (p && !sameSpot(p.w, w)) {
          /* a NEW report: re-aim from where the peer is drawn, unless that is too far from it (jump) */
          const out = p.feet.land(p.steer, now), c = p.steer.cell();
          if (out) p.goal = null;   // out with its goods: it walks on from where it is seen, never jumps
          if (!out && Math.hypot(c[0] - w.x, c[1] - w.y) > limits.snapTiles) p = null;
          else aim(p, w, now);
        } else if (p) {
          p.w = w;
          if (w.work !== true && p.feet.land(p.steer, now)) { p.goal = null; aim(p, w, now); }   // its job ended on the way
        }
        if (!p) { p = place(w, now); people.set(key, p); }
      }
      for (const id of Array.from(people.keys())) if (!live.has(id)) people.delete(id);
      const units = [], moments = o.moments && o.moments();
      for (const [key, p] of people) {
        const step = p.steer.step(now), works = p.w.work === true && !step.moving && p.w.x === p.w.gx && p.w.y === p.w.gy;
        const trip = p.feet.at(works ? p.goal : null, p.w.station, clock), real = trip || step;
        /* a small moment of its own (town-moments.js): drawn there, its feet and everything the server said untouched */
        const seen = moments && !(apart && apart.includes(key)) ? moments.over(key, { ...real, ride: rideOf(p.w.mount, real) }, now) : null, at = seen || real, load = p.feet.load(seen);
        if (load && o.sprites[load.id]) units.push(load);
        const id = outfitSprite(p.w.outfit, p.w.role, p.w.weapon);
        /* at its work it faces it (at-work.js), whatever way it walked up; the server's facing is only its last step's */
        const cell = p.w.work === true && atWork && !seen && !trip && !step.moving ? p.steer.cell() : null, face = cell && atWork.face(cell, p.w.station);
        /* ...and does it, a tool in its hands (pose): off its stand by a step, eased back as it leaves */
        const pose = face && atWork.pose(cell, p.w.station, clock, p.stance, now, id, o.ready), draw = pose && pose.draw, off = pose || !p.stance ? null : p.stance.to(null, now), T = map.T || GRIDS.base.T;
        if (pose) units.push(...pose.units.filter((x) => o.sprites[x.id]));
        const { anim, age } = (pose && pose.walk && { anim: 'walk', age: pose.walk }) || (face && atWork.swing(cell, p.w.station, clock, o.sprites[id])) || (at.anim ? at : null) || walkClip(o.sprites[id], at, p.steer.restMs(now), pickFacing);
        units.push({
          id: draw ? draw.id : id, x: pose ? pose.x : onPixel(at.x) + (off ? off.x / T : 0), y: pose ? pose.y : onPixel(at.y) + (off ? off.y / T : 0), bare: draw ? draw.bare : pose && pose.walk ? true : null, frame: draw ? draw.frame : null,
          dir: draw ? 'e' : pose ? pose.dir : face ? face.dir : seen || trip || at.moving ? at.dir : p.dir, diag: pose ? pose.diag : face ? face.diag : at.moving ? at.diag : null, ...drawnIn(seen), anim: draw ? 'attack' : anim, age: anim === 'idle' ? age + breathOffset(p.seat) : age,
          /* its own colors, as the server's walker named them (dye indices, src/world/hero-dye.js draws them) */
          dye: p.w.dye,
          /* its weapon glow, as the server's walker named it (src/world/weapon-glow-door.js draws it) */
          glow: p.w.glow,
          /* the mount the server's walker named, ridden while it walks (core/riding.js) */
          mount: p.w.mount, ride: rideOf(p.w.mount, at), pup: p.w.pup,
          plate: seen && seen.gone ? { ...plateOf(p.w), alpha: 1 } : plateOf(p.w),
          /* who this is, for the player menu: the server's account id and slot */
          ref: { player: { id: p.w.id, name: p.w.name, slot: p.w.slot, gm: p.w.gm === true }, work: p.w.work === true },
        });
      }
      return units;
    },
    /** How many people this cast holds (a test probe). */
    size: () => people.size,
  };
}
