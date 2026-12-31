// ════════════════════════════════════════════════════════════════════════
// src/world/walk-scene.js — THE TOWN AND YOUR HOME, ONE FRAME AT A TIME.
//
// The scenes you can walk in (map kinds 'town' and 'home'). Each frame takes
// what the client holds from the server — the town's walkers, your room rungs
// and trophy claims, what your hero is doing — and returns the draw state: your
// hero on its local feet (steer-local.js), the peers walking on theirs
// (town-scene.js), the furniture (home-scene.js), the walk mark and where the
// camera looks, plus `place`: where the hero stands and walks to, for the
// town presence to publish.
// Derived pieces are rebuilt whenever their input changes and REPLACE what was
// there (new rungs re-furnish the home and re-block the hero's mask), never
// merged into it; the peers follow each new walker list (town-scene.js).
// THE HERO NEVER WALKS ON ITS OWN (Tyler 2026-10-19, after "my character
// randomly walks to a random location after I leave a hunt"): it moves only when
// the player steers it (a tap on open ground, the keys), taps a station, which
// walks it there as well as opening that station's screen, or chose something the
// server gives a place (the real town, 2026-10-25: a new activity walks it to that
// activity's stand, goTo). Standing still for any length of time never moves it.
// PURE: no DOM, no window, no G — world-boot.js reads those and passes `env`.
// ════════════════════════════════════════════════════════════════════════
import { TAP_OPENS, SITE_OPENS } from '../data/world/stations.js';
import { SINK_TAPS } from '../data/world/sink-taps.js';

/* what a tap opens: the stations' rows and the sinks' (which stay out of stations.js: the edge bundles it) */
const OPENS = Object.freeze({ ...TAP_OPENS, ...SINK_TAPS });
import { createSteer, tapAction, walkClip } from './steer-local.js';
import { createTownCast, drawnIn } from './town-scene.js';
import { extras } from './extras-door.js';
import { furnish, boughtProps, maskWith } from './home-scene.js';
import { pickFacing } from './core/facing.js';
import { rideOf } from './core/riding.js';
import { GRIDS } from '../data/world/art-budget.js';
import { OUTFITS } from '../data/hunt-outfits.js';

/* How far a walked map's camera leans from the hero toward the map's `focus`:
   halfway keeps the hero on screen anywhere on a town-sized map and the plaza
   in view while it idles at the edge. */
const CAMERA_LEAN = 0.5;

/* THE ARRIVAL (camera.js frameView `arrival`; owner 2026-12-22, "hard to walk south, camera angle sucks"). A hero set down near a showpiece
   sees it framed until the PLAYER steers; over this long the camera is then the hero's, for good. The game's own walk to its stand (goTo: a
   reload) does not count: the showpiece is framed once the hero stands there. */
const ARRIVAL_LEAVE_MS = 900;

/* this hero among a moment's others until the server has named it */
const ME = 'me';

/** A tile coordinate on the whole art pixel of a `T` px grid (the map's: map-compile.js map.T). */
const onPixelOf = (T) => (v) => Math.round(v * T) / T;

/**
 * @param {object} map  compileMap() output (kind 'town' or 'home')
 * @param {{at?: [number, number]|null, sprites: object, openClasses: string[], maps: object, heroSprite?: () => string, ready?: (id: string) => boolean, heroDye?: () => (string|null), heroGlow?: () => (string|null), heroMount?: () => (string|null), held?: object|null, front?: () => boolean, units?: Function, says?: Function, speak?: Function, props?: object[]}} o
 *   at: where the hero stood last on this map; maps: map rows by id (exits);
 *   ready: whether a look's own sheet is in (worn-sets.js), asked for when it is not;
 *   heroSprite: the hero's outfit sprite id (src/session/hero-look.js), read every frame; heroDye: its colors' key, the same;
 *   front: a tap on the tall part of a thing sends the hero before it (the new interface); absent, to the tile tapped;
 *   props: fixed props this scene adds to the map ([{id, x, y, ref, plate?}]: the sandbox signs,
 *   src/world/sandbox-scene.js), drawn like a home's furniture and never blocking a step;
 *   held: the view another hero's screen stood on as this one was picked (camera.js heldAt), or null;
 *   says(now), speak(id, now): what the townsfolk are saying, and a press on one of them (town-folk.js);
 *   units(now): extra display-only units drawn with the scene's people (the sandbox's wanderer)
 */
export function createWalkScene(map, o) {
  const onPixel = onPixelOf(map.T || GRIDS.base.T);   // a map compiled without a grid is the base grid's
  const steer = createSteer(map, o.at || map.start);
  let propsKey = null, props = [];
  let arrived = steer.cell(), sent = false, steered = false;   // its stand; walked there by the game; steered by the player
  let framed = null, framedAt = 0, held = o.held || null;   // the arrival's hold on the camera, 0..1 before easing; the view it was picked in, until it has walked off
  const late = map.kind === 'town' ? extras() : null, trips = late && late.createTownTrips(map), atWork = late && late.createAtWork(map), feet = trips && late.createTripFeet(trips, map), stance = late && late.createStance(), T = map.T || GRIDS.base.T;
  let moments = null;   // the small funny things (town-moments.js), once their code is in
  if (late) late.loadMoments().then((m) => { moments = m.createTownMoments(map, o.sprites); }, () => {});
  const cast = map.kind === 'town' ? createTownCast(map, { sprites: o.sprites, trips, atWork, ready: o.ready, moments: () => moments }) : null;
  /* its goods in hand (town-trips.js), the hero takes a new order from where it is seen */
  const land = (now) => {
    const out = !!feet && feet.land(steer, now), from = moments && moments.skip(ME, now);
    if (from) steer.setAt(from[0], from[1], now);   // fished out: it is the player's at once, from where it is seen
    return out || !!from;
  };

  /* WHERE A TAP ON A THING SENDS THE HERO: to the tile tapped (beside it: the thing blocks). A tap on the tall part of its art lands on a tile
     behind it, so the hero went into the stonework (town review T15); it goes to the row before the thing's foot instead. */
  const opts = { opens: OPENS, sites: SITE_OPENS, maps: o.maps };
  function besideOf(pick, act) {
    const hits = (o.front && o.front() && pick.hits) || [], hit = hits.find((h) => tapAction(map, { tile: pick.tile, hits: [h] }, opts).kind === act.kind);
    if (!hit) return pick.tile;
    /* the fire is a picture of its own on the stonework: what the hero must stand before is the thing under it that blocks the ground */
    const footOf = (h) => (o.sprites[h.id] && o.sprites[h.id].footprint) || [0, 0];
    const under = hits.filter((h) => { const [w, d] = footOf(h); return hit.tx >= h.tx && hit.tx < h.tx + w && hit.ty >= h.ty && hit.ty < h.ty + d; }).sort((a, b) => b.ty + footOf(b)[1] - a.ty - footOf(a)[1])[0];
    if (!under) return pick.tile;
    const [w, d] = footOf(under);
    return pick.tile[1] >= under.ty + d ? pick.tile : [Math.max(under.tx, Math.min(under.tx + w - 1, pick.tile[0])), under.ty + d];
  }

  function furnishing(env) {
    if (map.kind !== 'home') return;
    const t = env.trophies;
    const key = JSON.stringify([env.rooms || {}, t ? t.rows.map((r) => r.stage) : null, env.bought || null]);
    if (key === propsKey) return;
    propsKey = key;
    props = furnish(map.id, env.rooms, t, env.roomName).concat(boughtProps(map.id, env.bought));
    steer.setMask(maskWith(map, props, o.sprites, o.openClasses));
  }

  return {
    map,
    /**
     * @param {{kind: string, rooms?: object, trophies?: {rows: object[]}|null, roomName?: Function,
     *          walkers?: object[], me?: object|null, clock?: number, calm?: boolean, apart?: string[]}} env  walkers: the town's people (TownPresence.walkers());
     *          me: this hero's own stand (TownPresence.me()); clock: the server's, ms (town-trips.js); calm: less motion, apart: its party's keys (town-moments.js)
     * @param {number} now  ms
     */
    frame(env, now) {
      furnishing(env);
      if (moments) moments.open(now, env.clock, env.calm);
      const units = cast ? cast.frame(env.walkers, now, env.clock, env.apart) : [];
      if (o.units) units.push(...o.units(now));
      const me = env.me, stood = steer.step(now), on = steer.cell();
      /* AT ITS WORK it carries its goods past the Hearth like everyone else at a job; display only: `place` stays its stand */
      const works = !!me && me.work && !stood.moving && !steer.goal() && on[0] === me.at[0] && on[1] === me.at[1];
      if (feet && feet.out() && !works && feet.land(steer, now) && me) steer.walkTo(me.at, now, false);   // its job ended on the way
      const trip = feet && feet.at(works ? me.at : null, works ? me.station : null, env.clock), real = trip || steer.step(now);
      const seen = moments && moments.over(ME, { ...real, ride: o.heroMount ? rideOf(o.heroMount(), real) : null }, now), at = seen || real, load = feet && feet.load(seen);
      if (load && o.sprites[load.id]) units.push(load);
      const goal = steer.goal();
      if (sent && !goal && !at.moving) sent = false;
      if (!framed && !sent) arrived = steer.cell();
      const here = steer.cell(), hold = steered || sent || trip || here[0] !== arrived[0] || here[1] !== arrived[1] ? 0 : 1, by = Math.max(0, now - framedAt) / ARRIVAL_LEAVE_MS;
      framed = framed === null ? hold : hold ? Math.min(1, framed + by) : Math.max(0, framed - by);
      framedAt = now;
      if (!framed) held = null;
      const f = map.focus;
      /* The hero is drawn on whole art pixels and the camera is led by THAT
         pixel, not by the fraction, so the hero and the ground under it move
         in the same frames. Led by the fraction, the camera crept a device
         pixel at a time while the hero jumped a whole art pixel (z device px):
         on screen the hero stepped 0, 1, 3, 4 px on alternate frames. */
      const hx = onPixel(at.x), hy = onPixel(at.y);
      const heroId = (o.heroSprite && o.heroSprite()) || OUTFITS.knight;
      if (moments) units.push(...moments.units());
      /* at its work it faces it (at-work.js), and in training it swings; `place` says the same facing to everyone else */
      const face = works && !seen && !trip && atWork ? atWork.face(on, me.station) : null, dir = face ? face.dir : at.dir;
      const pose = face && atWork.pose(on, me.station, env.clock, stance, now, heroId, o.ready), draw = pose && pose.draw, off = pose || !stance ? null : stance.to(null, now);
      if (pose) units.push(...pose.units.filter((u) => o.sprites[u.id]));
      const { anim, age } = (pose && pose.walk && { anim: 'walk', age: pose.walk }) || (face && atWork.swing(on, me.station, env.clock, o.sprites[heroId])) || (at.anim ? at : null) || walkClip(o.sprites[heroId], at, steer.restMs(now), pickFacing);
      return {
        hero: { id: draw ? draw.id : heroId, dye: o.heroDye ? o.heroDye() : null, glow: o.heroGlow ? o.heroGlow() : null, x: pose ? pose.x : hx + (off ? off.x / T : 0), y: pose ? pose.y : hy + (off ? off.y / T : 0),
          bare: draw ? draw.bare : pose && pose.walk ? true : null, frame: draw ? draw.frame : null, dir: draw ? 'e' : pose ? pose.dir : dir, diag: pose ? pose.diag : face ? face.diag : at.diag, ...drawnIn(seen), anim: draw ? 'attack' : anim, age,
          riding: at.moving && !!at.far,   // the party behind it mounts and dismounts with it (party-follow.js)
          ride: map.kind === 'town' && o.heroMount ? rideOf(o.heroMount(), at) : null },
        camera: f ? { x: hx + (f[0] - hx) * CAMERA_LEAN, y: hy + (f[1] - hy) * CAMERA_LEAN } : null,
        arrival: framed > 0 ? { x: arrived[0], y: arrived[1], w: framed * framed * (3 - 2 * framed), held } : null,
        units, fx: moments ? moments.fx(now) : [],
        /* where its own feet are when a moment draws it elsewhere: its party walks on with them */
        lead: seen ? { x: onPixel(real.x), y: onPixel(real.y), dir: real.dir, riding: false } : null,
        bubbles: o.says ? o.says(now) : [], props: o.props && o.props.length ? props.concat(o.props) : props,
        mark: goal && goal.byTap ? { x: goal.x, y: goal.y } : null,
        /* where the hero stands and is walking to, in whole tiles, for the town presence */
        place: { map: map.id, x: here[0], y: here[1], gx: goal ? goal.x : here[0], gy: goal ? goal.y : here[1], dir: seen ? real.dir : dir },
        struck: atWork ? atWork.struck([hx, hy], now) : null,   // the dummies and butts the heroes in training have just hit (core/compose.js)
      };
    },
    /** A tap ({tile, hits}) → the action it means; a walk is started here. */
    tap(pick, now) {
      const act = tapAction(map, pick, opts);
      if (act.kind === 'folk') { if (o.speak) o.speak(act.who, now); return act; }   // they speak; the hero stays where it is
      if (act.kind === 'walk' || act.kind === 'skill' || act.kind === 'window') { steered = true; sent = false; }
      if (act.kind === 'walk' || act.kind === 'skill' || act.kind === 'window') land(now);
      if (act.kind === 'walk') steer.walkTo(act.to, now, true);
      /* a station tapped: its screen opens AND the hero walks to it (next to it: the station blocks) */
      else if (act.kind === 'skill') steer.walkTo(besideOf(pick, act), now, true);
      /* a keeper tapped (Tamsin at her board): her window opens AND the hero walks over */
      else if (act.kind === 'window') steer.walkTo(besideOf(pick, act), now, true);
      return act;
    },
    /**
     * The keys: hold direction v ([dx, dy], each -1..1; null lets go). The same
     * feet as a tap (steer-local.js drive), so nothing a key does is sent either.
     */
    drive(v, now) {
      if (v && (v[0] || v[1])) { steered = true; sent = false; land(now); }
      steer.drive(v, now);
    },
    /**
     * Walk to the tile the SERVER gave this hero to stand on (its new stand: a new activity, back from a hunt,
     * a counter; world-boot.js from the town presence). The same feet, display only, no mark: nothing is sent.
     */
    goTo(to, now) {
      sent = !steered;
      land(now);
      steer.walkTo(to, now, false);
    },
    /** What a tap here would do, without doing it (the pointer's hover cue). */
    peek: (pick) => tapAction(map, pick, opts),
    /** Where the hero stands (or is stepping onto). */
    cell: () => steer.cell(),
  };
}
