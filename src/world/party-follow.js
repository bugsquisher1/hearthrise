// ════════════════════════════════════════════════════════════════════════
// src/world/party-follow.js — THE PARTY WALKS AS ONE (Tyler's playtest 2026-12-07: "it's not obvious to me here that i'm in a party").
//
// In town and at home, this account's other heroes in the viewed hero's party stand and walk in a FORMATION behind it: two at its
// shoulders a step back, the next one behind them, and so on. Display only: Town and Home places are the display's own (the town's
// walker list is where the server last saw each body, and nothing here is sent). Each follower walks on its own feet (steer-local.js,
// the same planner and speed the hero walks with), so a turn or a stop re-aims it mid-stride and its walk clip never restarts.
// Another player's hero is never pulled along: that player walks it. Nor is a hero at work in town: it stays at its station.
//
//   formationOf(lead, n)        the n tiles behind a lead { x, y, dir } (pure)
//   partyFollowKeys(cs)         'account:slot' of this account's other heroes in cs's party, from the server's party section (pure)
//   placesOf(map, lead, n)      formationOf with every follower on an open tile of its own (the new interface; pure)
//   createPartyFollow(o)        .frame(map, lead, bodies, sprites, now) -> units on their formation tiles
// ════════════════════════════════════════════════════════════════════════
import { createSteer, standOn, walkClip } from './steer-local.js';
import { pickFacing } from './core/facing.js';
import { breathOffset } from '../render/motion.js';
import { rideOf } from './core/riding.js';
import { GRIDS } from '../data/world/art-budget.js';
import { partyMembershipOf, partyPeopleOf } from '../session/party-sections.js';
import { plateOf } from './town-scene.js';

/* [back, side] steps from the lead, in seat order: the shoulders first, then the rear */
const SLOTS = Object.freeze([[1, -1], [1, 1], [2, 0], [2, -2], [2, 2], [3, -1], [3, 1]]);
/* the step BEHIND a lead facing each way, and the step to its side */
const BACK = Object.freeze({ s: [0, -1], n: [0, 1], e: [-1, 0], w: [1, 0] });
/* a follower drawn farther than this from its place (a map change, a long gap) stands there at once */
const JUMP_TILES = 8;

/** The `n` tiles behind a lead standing at { x, y } facing `dir` (n e s w), shoulders first. Pure. */
export function formationOf(lead, n) {
  const b = BACK[lead.dir] || BACK.s, side = [-b[1], b[0]];
  const x = Math.round(lead.x), y = Math.round(lead.y);
  return SLOTS.slice(0, Math.max(0, n)).map(([k, s]) => [x + b[0] * k + side[0] * s, y + b[1] * k + side[1] * s]);
}

/* where a follower stands whose own place is built over: the rest of the formation, then the lead's two sides, then a step ahead of them.
   Never the tile right before or behind the lead: the one covers the other */
const SPARE = Object.freeze([...SLOTS, [0, -2], [0, 2], [-1, -2], [-1, 2], [0, -3], [0, 3]]);

/** formationOf on `map`, each follower on an open tile of its own (town review: before the Great Hearth, whose stone lies behind a hero facing
    south, the nearest open tile to a follower's place was the hero's own). Pure. */
export function placesOf(map, lead, n) {
  const b = BACK[lead.dir] || BACK.s, side = [-b[1], b[0]], x = Math.round(lead.x), y = Math.round(lead.y);
  const taken = new Set(), at = ([k, s]) => [x + b[0] * k + side[0] * s, y + b[1] * k + side[1] * s];
  const free = (p) => { const o = standOn(map, p); return o[0] === p[0] && o[1] === p[1] && !taken.has(p.join()); };
  return formationOf(lead, n).map((p) => {
    const to = free(p) ? p : SPARE.map(at).find(free) || standOn(map, p);
    taken.add(to.join());
    return to;
  });
}

/** This account's other heroes in `cs`'s party, as 'account:slot' keys (the town walkers' and the peers'), from the server's
    party section and its `party_people`. Another player's seat is not one. Empty outside a party. Pure. */
export function partyFollowKeys(cs) {
  const p = cs ? partyMembershipOf(cs) : null;
  if (!p) return [];
  const people = partyPeopleOf(cs), me = people.get(p.me);
  if (!me) return [];
  const out = [];
  for (const s of p.seats) {
    const who = people.get(s.seat);
    if (s.seat !== p.me && who && who.id === me.id && Number.isInteger(who.slot)) out.push(who.id + ':' + who.slot);
  }
  return out;
}

const onPixelOf = (T) => (v) => Math.round(v * T) / T;

/**
 * THE FRAME'S PARTY (world-boot.js walkState): walk frame `f` with this account's other party heroes moved into formation behind the
 * viewed hero. In town they are the town's walkers (their look and plate as the server named them), taken off the cast; at home,
 * where no walker is listed, they are the account's open heroes (`peers`) not out hunting, in their own looks (`look(o)`).
 * @param {{frame: Function}} follow  createPartyFollow()
 * `early` (the new interface): a hero the town has not named yet (its first word there is up to 20 s after sign-in, TOWN_PRESENCE.keepaliveMs) is
 * drawn from the account's open heroes until it is, so a party stands together from the first frame. `busy(o)`: at a job, it stands elsewhere.
 * @param {{map: object, f: object, character: object, early?: boolean, busy?: (o: object) => boolean, peers?: () => object[], sprites: object, now: number,
 *          look: (o: object) => {id: string, dye: any, glow: any}, hunting: (o: object) => boolean, nameOf: (o: object) => string, levelOf?: (o: object) => number|null}} o
 */
export function followInto(follow, o) {
  const keys = partyFollowKeys(o.character);
  if (!keys.length) { follow.frame(o.map, o.f.hero, [], o.sprites, o.now); return o.f; }
  const want = new Set(keys), took = new Map();
  let bodies;
  const peers = typeof o.peers === 'function' ? o.peers() : [], own = keys[0].split(':')[0], named = new Set();
  const peerOf = (k) => peers.find((p) => p && own + ':' + p.slot === k && p.status !== 'closed' && !o.hunting(p));
  const bodyOf = (p) => ({ ...o.look(p), key: own + ':' + p.slot, plate: plateOf({ name: o.nameOf(p), level: o.map.kind === 'town' && o.levelOf ? o.levelOf(p) : null }), ref: { player: { id: own, name: o.nameOf(p), slot: p.slot } } });
  if (o.map.kind === 'town') {
    o.f.units = o.f.units.filter((u) => {
      const r = u.ref && u.ref.player, k = r ? r.id + ':' + r.slot : null;
      if (k) named.add(k);
      if (u.ref && u.ref.work) return true;   // at its job or the yard: it stays at its station, where the server stands it
      if (k && want.has(k)) { took.set(k, u); return false; }
      return true;
    });
    const early = (k) => { const p = o.early && !named.has(k) ? peerOf(k) : null; return p && !(o.busy && o.busy(p)) ? bodyOf(p) : null; };
    bodies = keys.map((k) => (took.has(k) ? { ...took.get(k), key: k } : early(k))).filter(Boolean);
  } else bodies = keys.map(peerOf).filter(Boolean).map(bodyOf);
  o.f.units = o.f.units.concat(follow.frame(o.map, o.f.lead || o.f.hero, bodies, o.sprites, o.now));
  return o.f;
}

/** @param {{apart?: () => boolean}} [o]  apart: every follower on a tile of its own (placesOf: the new interface) */
export function createPartyFollow(o = {}) {
  let onMap = null, placed = null, places = [];   // the lead's tile, facing and party the places were worked out for
  const feet = new Map();   // key -> { steer, goal: [x, y] }
  return {
    /**
     * @param {object} map  the compiled town or home map
     * @param {{x: number, y: number, dir: string, riding?: boolean}} lead  the viewed hero as drawn
     * @param {{key: string, id: string, dye?: any, glow?: any, mount?: string|null, pup?: number|null, plate?: object, ref?: object}[]} bodies  the followers' looks, in seat order
     * @param {object} sprites  the map's sprite book (the walk clip's length)
     * @param {number} now  ms
     * @returns {object[]} the units to draw
     */
    frame(map, lead, bodies, sprites, now) {
      if (onMap !== map) { feet.clear(); onMap = map; placed = null; }
      const onPixel = onPixelOf(map.T || GRIDS.base.T);
      const apart = !!(o.apart && o.apart()), key = [Math.round(lead.x), Math.round(lead.y), lead.dir, bodies.length].join();
      if (apart && key !== placed) { places = placesOf(map, lead, bodies.length); placed = key; }
      const spots = apart ? places : formationOf(lead, bodies.length);
      const live = new Set(), units = [];
      bodies.forEach((b, i) => {
        live.add(b.key);
        const to = apart ? spots[i] : standOn(map, spots[i]);
        let f = feet.get(b.key);
        const c = f && f.steer.cell();
        if (!f || Math.hypot(c[0] - to[0], c[1] - to[1]) > JUMP_TILES) { f = { steer: createSteer(map, to), goal: to }; feet.set(b.key, f); }
        else if (f.goal[0] !== to[0] || f.goal[1] !== to[1]) { f.goal = to; f.steer.walkTo(to, now, false); }
        const at = f.steer.step(now);
        const { anim, age } = walkClip(sprites[b.id], at, f.steer.restMs(now), pickFacing);
        /* standing, a follower faces the way the party faces; it rides for as long as its lead's walk, so a turn's short pause never
           drops it off its mount for a blink */
        units.push({ id: b.id, x: onPixel(at.x), y: onPixel(at.y), dir: at.moving ? at.dir : lead.dir, diag: at.moving ? at.diag : null, anim, age: at.moving ? age : age + breathOffset(i + 1),
          dye: b.dye == null ? null : b.dye, glow: b.glow == null ? null : b.glow, plate: b.plate || null, ref: b.ref || null, party: true, pup: b.pup || null,
          ride: map.kind === 'town' ? rideOf(b.mount, lead.riding ? { ...at, moving: true, far: true } : at) : null });
      });
      for (const k of Array.from(feet.keys())) if (!live.has(k)) feet.delete(k);
      return units;
    },
  };
}
