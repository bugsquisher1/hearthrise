// src/hunt-view/pack-life.js — WHAT A PACK DOES BEFORE ANYONE COMES (Tyler 2026-12-26: "they're always standing in a circle of 8 ... lets have them
// doing something around the maps").
//
// The engine stands each of a pack on a tile of its own round the room (src/data/grounds/dens.js) and runs it at the hero in front when the first of them is
// near (src/core/hunt/pull-cycle.js travel). This only draws what each is at until then (src/data/world/pack-scenes.js):
//   PL1 THE PACK SEES THEM TOGETHER: a hero within SEES tiles of one of it and in its sight, or one of it already off to the fight, and all of it is up and turned to
//       him, each a moment after the last. The engine's pull comes a few steps later, and they run.
//   PL2 THE CAMERA LOOKS TO THE NEXT PACK: on the way to one at rest the view leans to it (`ahead`, scene-pose.js fightOf), or it came on screen
//       half a second before it was up (seen on film, walking up or down).
//   PL3 THE FIGHT IS THE ENGINE'S: one that walks, fights or stands off its own tile is drawn where the engine has it. Only a pacer caught on its way has a
//       few steps to close, at BACK tiles a second (DRIFT once it moves).
//   PL4 heroes who only passed: the pack goes back to what it was doing.
//
// Pure but for its own state: places in tiles, `now` the scene's clock in ms.
import { groundOfHunt } from '../data/hunt-grounds.js';
import { los } from '../core/hunt/grid.js';
import { huntGroundOf } from '../core/hunt-ground.js';
import { scenesOf } from '../data/world/pack-scenes.js';

const SEES = 4.6, STAGGER_MS = 60, UP_FPS = 14, DOWN_FPS = 8, BACK = 3, DRIFT = 2.4, PACE = 1.4, END_MS = 2600, STALE_MS = 400, ROUSED_MS = 3000, AHEAD = 16, WAY_MS = 700;
const VEC = Object.freeze({ n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0], ne: [1, -1], nw: [-1, -1], se: [1, 1], sw: [-1, 1] });
const NEXT = Object.freeze({ s: 'sw', sw: 'w', w: 'nw', nw: 'n', n: 'ne', ne: 'e', e: 'se', se: 's' });
const GRAZE = Object.freeze([1, 2, 2, 1, 2, 2, 2, 1, 0, 0]);   // frames of the fall: down on its front legs and up again, never on its side

/** The side (dx, dy) goes to. */
const sideOf = (dx, dy) => Object.keys(VEC).reduce((m, d) => { const dot = (q) => (VEC[q][0] * dx + VEC[q][1] * dy) / Math.hypot(...VEC[q]); return dot(d) > dot(m) + 1e-9 ? d : m; }, 's');

/** A pacer's way at `t` ms: { k: 0..1 along it, on: walking, out: outward }. */
function paceAt(len, t) {
  const walk = (len / PACE) * 1000, lap = 2 * (walk + END_MS), at = t % lap;
  if (at <= END_MS) return { k: 0, on: false, out: true };
  if (at < END_MS + walk) return { k: (at - END_MS) / walk, on: true, out: true };
  if (at <= 2 * END_MS + walk) return { k: 1, on: false, out: false };
  return { k: 1 - (at - 2 * END_MS - walk) / walk, on: true, out: false };
}

const lies = (spot) => spot.what === 'lie' || spot.what === 'graze';
const PAIRS = Object.freeze({ talk: true, spar: true });   // the other of a pair stands a tile or two off, east or west (tools/packs-at-rest.mjs)

/* hunt -> its pockets' places, worked out once a page: [{ mid, spots } or null] */
const PLACES = new Map();
/** What every pack of `huntId`'s ground is at, by pocket: { mid: { x, y }, spots: [{ x, y, what, dir, dx, dy, mate }] } in the pack's order (dx, dy: a pacer's
    far end; mate: the other of a pair), or null for a pack that only stands. */
export function placesOf(huntId) {
  if (PLACES.has(huntId)) return PLACES.get(huntId);
  const g = groundOfHunt(huntId), own = g ? huntRows(g) : [];
  const out = own.map((rows, p) => {
    if (!rows) return null;
    const pk = g.pockets[p], spots = pk.pack.map((s, i) => ({ x: s.x, y: s.y, dir: '', dx: 0, dy: 0, mate: -1, ...rows[i] }));
    for (const s of spots) {
      if (s.what === 'pace') s.dir = sideOf(s.dx, s.dy);
      const way = s.dir === 'e' ? 1 : -1;
      if (PAIRS[s.what]) s.mate = spots.findIndex((o) => o.what === s.what && o.y === s.y && o.dir !== s.dir && (o.x - s.x) * way >= 1 && (o.x - s.x) * way <= 2);
    }
    return { mid: { x: pk.pull[0], y: pk.pull[1] }, spots };
  });
  PLACES.set(huntId, out);
  return out;
}
/* the map's rows by pocket of `g`: a wing's rooms are its map's own, in the wing's order (src/data/catacomb-wings.js) */
function huntRows(g) {
  const rows = scenesOf(g.map), all = groundOfHunt(g.map);
  return g.pockets.map((pk) => (pk.spread && all && rows[all.pockets.indexOf(pk)]) || null);
}

export function createPackLife() {
  let hunt = null, places = [], grid = null, at = new Map(), way = [];   // at: a tile -> { p, i }; way: where the viewed hero stood these last WAY_MS
  const packs = new Map();   // pocket -> { near: heroes are at it, since, asked, roused: one of it was off to the fight, stood: each one's last frame on its tile }
  const units = new Map();   // unit -> { dx, dy: how far from its tile it was last drawn, at, p: the pocket it rests in }
  const read = (huntId) => {
    if (hunt === huntId) return;
    hunt = huntId; at = new Map(); packs.clear(); units.clear(); way = [];
    places = huntId && groundOfHunt(huntId) ? placesOf(huntId) : [];
    grid = places.some(Boolean) ? huntGroundOf(huntId).grid : null;   // once a hunt: it is a pass over the whole map (PK-ONCE)
    places.forEach((pl, p) => { if (pl) pl.spots.forEach((s, i) => at.set(s.x + ',' + s.y, { p, i })); });
  };
  /* PL1, asked once a frame a pocket */
  const packOf = (p, heroes, now) => {
    const had = packs.get(p);
    if (had && had.asked === now) return had;
    const { spots } = places[p], live = had && now >= had.asked && now - had.asked <= STALE_MS;
    const near = (live && now - had.roused < ROUSED_MS) || heroes.some((h) => spots.some((s) => Math.hypot(s.x - h.x, s.y - h.y) <= SEES && los(grid, { x: Math.round(h.x), y: Math.round(h.y) }, s)));
    const pack = live && had.near === near ? had : { near, since: live ? now : -Infinity, asked: now, roused: live ? had.roused : -Infinity, stood: live ? had.stood : [] };
    pack.asked = now;
    packs.set(p, pack);
    return pack;
  };
  /* what one at `spot` does at `now`, `i` in its pack: { dx, dy, dir, anim, frame } */
  const doing = (spot, i, since, now, clips, frames) => {   // standing: the scene's own idle, breath and all
    const { what, dir } = spot, falls = clips.death ? frames('death', dir) : 0, t = now + i * 1370;
    const idle = (d) => ({ dx: 0, dy: 0, dir: d, anim: 'idle', frame: 0 });
    if (what === 'pace') {
      const len = Math.hypot(spot.dx, spot.dy), { k, on, out } = paceAt(len, t), s = out === on ? 1 : -1, d = sideOf(s * spot.dx, s * spot.dy);
      const pose = on && clips.walk ? { dir: d, anim: 'walk', frame: Math.floor((k * len * clips.walk.fps) / PACE * (out ? 1 : -1) + 800) } : idle(d);
      return { ...pose, dx: spot.dx * k, dy: spot.dy * k };
    }
    if (what === 'watch') return idle(Math.floor(t / 3800) % 2 ? NEXT[dir] : dir);
    if ((what === 'spar' || what === 'work') && clips.attack) {
      const n = frames('attack', dir), lap = what === 'spar' ? 1800 : 2300, turn = what === 'spar' ? (dir === 'w' ? 900 : 0) : i * 610;   // of a pair, the one facing west answers
      const f = Math.floor((((now + turn) % lap) * (clips.attack.fps || 10)) / 1000);
      return f < n && (t % 9000 < 5400 || what === 'work') ? { dx: 0, dy: 0, dir, anim: 'attack', frame: f } : idle(dir);
    }
    if (lies(spot) && falls >= 4) {
      if (what === 'graze') return { dx: 0, dy: 0, dir, anim: 'death', frame: GRAZE[Math.floor(t / 210) % GRAZE.length] };
      const down = Math.floor(((now - since) * DOWN_FPS) / 1000), low = falls - 3;   // down once, its head up and nodding now and then: never the fall's last frame, which is a body
      return { dx: 0, dy: 0, dir, anim: 'death', frame: down < low ? Math.max(0, down) : low + (t % 2700 < 900 ? 1 : 0) };
    }
    return idle(dir);
  };
  /* a walk drawn over (dx, dy), `left` tiles of it to go */
  const stride = (dx, dy, left, clips) => ({ dir: sideOf(dx, dy), anim: clips.walk ? 'walk' : 'idle', frame: clips.walk ? Math.floor(800 - (left * (clips.walk.fps || 10)) / BACK) : 0 });
  return {
    /**
     * Monster `u` at its place `p`: null (the scene draws it as ever), or how far from it to draw it (dx, dy) and its pose { dir, anim, frame } or
     * the hero it turns to ({ hx, hy }). `o`: { huntId, heroes (drawn this frame), clips, frames(anim, dir), fights }.
     */
    of(u, p, now, o) {
      read(o.huntId);
      if (!at.size) return null;
      const last = units.get(u), was = last && now >= last.at && now - last.at <= STALE_MS ? last : null;
      const own = p.moving || o.fights ? null : at.get(p.x + ',' + p.y), far = was ? Math.hypot(was.dx, was.dy) : 0;
      if (!own) {   // PL3
        const left = far - (was ? (DRIFT * (now - was.at)) / 1000 : 0);
        if (was && was.p >= 0 && packs.get(was.p)) packs.get(was.p).roused = now;
        if (left <= 0) { units.delete(u); return null; }
        const r = { dx: (was.dx * left) / far, dy: (was.dy * left) / far };
        units.set(u, { ...r, at: now, p: -1 });
        return r;
      }
      const keep = (r) => { units.set(u, { dx: r.dx, dy: r.dy, at: now, p: own.p }); return r; };
      const pack = packOf(own.p, o.heroes, now), spot = places[own.p].spots[own.i], mine = now - pack.since - own.i * STAGGER_MS;
      pack.stood[own.i] = now;
      const step = was ? (BACK * (now - was.at)) / 1000 : 0;
      if (!pack.near || mine < 0) {
        const alone = spot.mate >= 0 && !(now - (pack.stood[spot.mate] ?? -Infinity) <= STALE_MS);   // a small pull may bring one of a pair
        const d = doing(alone ? { ...spot, what: 'watch' } : spot, own.i, pack.near ? -Infinity : pack.since, now, o.clips, o.frames);
        const gx = was ? d.dx - was.dx : 0, gy = was ? d.dy - was.dy : 0, gap = Math.hypot(gx, gy);
        return keep(gap <= step + 0.05 ? d : { dx: was.dx + (gx * step) / gap, dy: was.dy + (gy * step) / gap, ...stride(gx, gy, gap, o.clips) });   // PL4
      }
      if (far > step) return keep({ dx: was.dx * (1 - step / far), dy: was.dy * (1 - step / far), ...stride(-was.dx, -was.dy, far - step, o.clips) });   // a pacer comes back to its tile
      const n = lies(spot) && o.clips.death ? o.frames('death', spot.dir) : 0, up = n >= 4 ? (spot.what === 'graze' ? 2 : n - 3) - Math.floor((mine * UP_FPS) / 1000) : 0;
      if (up > 0) return keep({ dx: 0, dy: 0, dir: spot.dir, anim: 'death', frame: up });
      const f = o.heroes.reduce((m, h) => (!m || Math.hypot(h.x - p.x, h.y - p.y) < Math.hypot(m.x - p.x, m.y - p.y) ? h : m), null);
      return keep({ dx: 0, dy: 0, ...(f ? { hx: f.x - p.x, hy: f.y - p.y } : {}) });
    },
    /** The tiles of the pack at rest the viewed hero (tiles) is walking to at `now`, the nearest within AHEAD of the way it goes; null with none (PL2). */
    ahead(hero, now) {
      if (!hero || !at.size) return null;
      if (way.length && (now < way[way.length - 1].at || now - way[way.length - 1].at > STALE_MS)) way = [];
      way.push({ x: hero.x, y: hero.y, at: now });
      while (now - way[0].at > WAY_MS) way.shift();
      const vx = hero.x - way[0].x, vy = hero.y - way[0].y;
      if (Math.hypot(vx, vy) < 0.5) return null;
      let best = null, far = AHEAD;
      for (const [p, pack] of packs) {
        if (pack.near || now - pack.asked > STALE_MS) continue;
        const { mid, spots } = places[p], d = Math.hypot(mid.x - hero.x, mid.y - hero.y);
        if (d < far && (mid.x - hero.x) * vx + (mid.y - hero.y) * vy > 0) { best = spots; far = d; }
      }
      return best && best.map((s) => ({ x: s.x, y: s.y }));
    },
    /* the per-unit face scene.js prunes (S4) */
    delete: (u) => units.delete(u), keys: () => units.keys(), get size() { return units.size; },
  };
}
