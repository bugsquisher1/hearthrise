// src/hunt-view/pack-life.js — WHAT A PACK DOES BEFORE ANYONE COMES (Tyler 2026-12-26: "they're always standing in a circle of 8 ... lets have them
// doing something around the maps").
//
// Looks only. The engine stands a pack in a ring round the tile it is fought on, and that is where every blow, mark and target stays; this draws each
// of it at a place of its own in the room (pack-spots.js), at something (src/data/world/pack-scenes.js), and home on its own tile when the fight opens:
//   PL1 HOME IN TIME: a melee leader opens the fight OPENS tiles from the ring's middle. Once the nearest hero is as long from there as the pack
//       needs to get home, at the pace he comes (NOTICE tiles off at the most, CLOSE at the least), the furthest leaves first and the rest as each
//       must (`needs`), at RUN tiles a second at the most, all home as he arrives. What was lying gets up first. Until its own first blow or step each stands a
//       little wide of its tile (`stand`), so a leader who walks round them meets a crowd, never a ring.
//   PL2 THE CAMERA LOOKS TO THE NEXT PACK: on the way to one at rest the view leans to it (`ahead`, scene-pose.js fightOf), or it came on screen
//       half a second before it was up (seen on film, walking up or down).
//   PL3 THE FIGHT IS THE ENGINE'S: one that walks, fights or stands off its own tile is drawn where the engine has it, but for what is left of its run
//       (an archer opens from further off), and that closes at RUN tiles a second (the last of it at DRIFT).
//   PL4 heroes who only passed: the pack walks back to what it was doing.
//
// Pure but for its own state: places in tiles, `now` the scene's clock in ms.
import { groundOfHunt, pullRows, leashMarginOf, FULL_BOX } from '../data/hunt-grounds.js';
import { freeNear } from '../core/hunt/grid.js';
import { huntGroundOf } from '../core/hunt-ground.js';
import { PLACED } from '../data/world/pack-scenes.js';
import { spotsOf } from './pack-spots.js';

const OPENS = 2.4, CLOSE = 3.6, NOTICE = 8.6, LEAVE = 10, PACE_MS = 400, HOME_MS = 500, EARLY_MS = 120, RISE_MS = 300, RUN = 5.8, DRIFT = 2.4, BACK = 1.8, PACE = 1.4, END_MS = 2600, DOWN_FPS = 8, STALE_MS = 400, AHEAD = 16, WAY_MS = 700;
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

/** How far from its tile the `i`th of pocket `p` waits (tiles): out from the middle, under one, each its own. */
const standOf = (home, mid, p, i) => {
  const a = Math.atan2(home.y - mid.y, home.x - mid.x) + (((i * 5 + p * 3) % 7) - 3) * 0.22, far = 0.2 + (((i * 3 + p) % 5) * 0.14);
  return { dx: Math.cos(a) * far, dy: Math.sin(a) * far };
};

const lies = (spot) => spot.what === 'lie' || spot.what === 'graze';
/** How long one at `spot` needs to be up and at its waiting place (ms), from the far end of its walk if it paces. */
const needOf = (home, stand, spot) => {
  const from = (dx, dy) => Math.hypot(spot.x + dx - home.x - stand.dx, spot.y + dy - home.y - stand.dy);
  return (lies(spot) ? RISE_MS : 0) + Math.max(HOME_MS, (Math.max(from(0, 0), spot.what === 'pace' ? from(spot.dx, spot.dy) : 0) * 1000) / RUN);
};

/** The tiles pocket `p`'s pack stands on at its fullest, in its order, as the engine places it (pull-cycle.js placeRow): a smaller pack is its first few. */
function homesOf({ ground, grid }, p) {
  const out = [], on = new Set(), [x0, y0, x1, y1] = ground.pockets[p].room, m = leashMarginOf(ground);
  for (const s of pullRows(ground, p, FULL_BOX)) {
    const [x, y] = freeNear(grid, s.x, s.y, 3, (a, b) => on.has(a + ',' + b) || a < x0 - m || a > x1 + m || b < y0 - m || b > y1 + m) || [s.x, s.y];
    on.add(x + ',' + y);
    out.push({ monster: s.monster, x, y });
  }
  return out;
}

/* hunt -> its pockets' places, worked out once a page: [{ mid, pack, spots, stand, needs, need } or null] */
const PLACES = new Map();
/** Where every pack of `huntId`'s ground rests, by pocket: { mid: { x, y }, pack, spots, stand } or null for one that rests on its own tiles. */
export function placesOf(huntId) {
  if (PLACES.has(huntId)) return PLACES.get(huntId);
  const at = huntGroundOf(huntId), own = at && PLACED[at.ground.map];
  const open = (x, y) => x >= 0 && y >= 0 && x < at.grid.w && y < at.grid.h && at.grid.walk[y * at.grid.w + x] === 1;
  const out = !at || at.ground.rooms === true ? [] : at.ground.pockets.map((pk, i) => {
    const pack = homesOf(at, i), mine = own && own[i];
    const spots = mine ? mine.map(([x, y, what, a, b]) => (what === 'pace' ? { x, y, what, dir: sideOf(a, b), dx: a, dy: b } : { x, y, what, dir: a })) : spotsOf(pk, pack, open, i + 1);
    const mid = pk.pull ? { x: pk.pull[0], y: pk.pull[1] } : { x: pack.reduce((n, s) => n + s.x, 0) / pack.length, y: pack.reduce((n, s) => n + s.y, 0) / pack.length };
    if (!spots) return null;
    const stand = pack.map((h, k) => standOf(h, mid, i, k)), needs = spots.map((s, k) => needOf(pack[k], stand[k], s));
    return { mid, pack, spots, stand, needs, need: Math.max(...needs) + EARLY_MS };
  });
  PLACES.set(huntId, out);
  return out;
}

export function createPackLife() {
  let hunt = null, places = [], at = new Map(), way = [];   // at: a home tile -> { p, i }; way: where the viewed hero stood these last WAY_MS
  const packs = new Map();   // pocket -> { near: heroes are at it, since, down: since when it rests, asked, trail: how far the nearest was of late }
  const units = new Map();   // unit -> { dx, dy: how far from its tile it was last drawn, at, run: { dx, dy } it began its run from, own: it came up at home }
  const read = (huntId) => {
    if (hunt === huntId) return;
    hunt = huntId; at = new Map(); packs.clear(); units.clear(); way = [];
    places = huntId && groundOfHunt(huntId) ? placesOf(huntId) : [];
    places.forEach((pl, p) => { if (pl) pl.pack.forEach((s, i) => at.set(s.x + ',' + s.y, { p, i })); });
  };
  /* PL1, asked once a frame a pocket */
  const packOf = (p, heroes, now) => {
    const had = packs.get(p);
    if (had && had.asked === now) return had;
    const { mid, need } = places[p], live = had && now >= had.asked && now - had.asked <= STALE_MS;
    const far = heroes.reduce((n, h) => Math.min(n, Math.hypot(mid.x - h.x, mid.y - h.y)), Infinity);
    /* how fast the nearest comes on (tiles a ms), off where it was PACE_MS ago; first seen, he may be at a full walk */
    const trail = live ? had.trail : [];
    trail.push({ far, at: now });
    while (now - trail[0].at > PACE_MS) trail.shift();
    const comes = trail.length > 1 && trail[0].far < NOTICE * 2 ? (trail[0].far - far) / (now - trail[0].at) : 0;
    const near = live && had.near ? far <= LEAVE : far <= CLOSE || (far <= NOTICE && (!live || (far - OPENS) <= comes * need));
    const pack = live && had.near === near ? had : { near, since: live ? now : -Infinity, down: near && had ? had.down : live ? now : -Infinity, asked: now, trail };   // first seen with heroes at it: it is home already
    pack.asked = now;
    packs.set(p, pack);
    return pack;
  };
  /* what one at `spot` does at `now`, `i` in its pack: { dx, dy (from the spot), dir, anim, frame } */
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
  /* a walk drawn over (dx, dy), `left` tiles of it to go at `speed` */
  const stride = (dx, dy, left, speed, clips) => ({ dir: sideOf(dx, dy), anim: clips.walk ? 'walk' : 'idle', frame: clips.walk ? Math.floor(800 - (left * (clips.walk.fps || 10)) / Math.min(speed, 3)) : 0 });
  return {
    /**
     * Monster `u` at its place `p`: null (the scene draws it as ever), or how far from it to draw it (dx, dy) and its pose { dir, anim, frame } or
     * the hero it turns to ({ hx, hy }). `o`: { huntId, heroes (drawn this frame), clips, frames(anim, dir), fights }.
     */
    of(u, p, now, o) {
      read(o.huntId);
      if (!at.size) return null;
      const last = units.get(u), was = last && now >= last.at && now - last.at <= STALE_MS ? last : null;
      const own = p.moving || o.fights ? null : at.get(p.x + ',' + p.y);
      const keep = (r, run) => { units.set(u, { dx: r.dx, dy: r.dy, at: now, run }); return r; };
      const pack = own && packOf(own.p, o.heroes, now);
      if (!own || (was && was.met && pack.near)) {   // PL3, and once met it stands where the engine has it
        const far = was ? Math.hypot(was.dx, was.dy) : 0, left = far - (was ? ((far < 1 && (p.moving || o.fights) ? DRIFT : RUN) * (now - was.at)) / 1000 : 0);
        if (left <= 0) { units.delete(u); return null; }
        const r = { dx: (was.dx * left) / far, dy: (was.dy * left) / far };
        units.set(u, { ...r, at: now, met: true });
        return p.moving || o.fights ? r : { ...r, ...stride(-r.dx, -r.dy, left, RUN, o.clips) };
      }
      const { spots, needs, need, stand: stands } = places[own.p], spot = spots[own.i], sx = spot.x - p.x, sy = spot.y - p.y;
      const lay = lies(spot) ? RISE_MS : 0, mine = now - pack.since - (need - EARLY_MS - needs[own.i]), run = was && !was.own ? was.run || was : null;
      if (!pack.near || (run && mine < 0)) {   // at rest, or not yet its turn to go
        const d = doing(spot, own.i, pack.down, now, o.clips, o.frames), to = { dx: sx + d.dx, dy: sy + d.dy };
        const gx = was ? to.dx - was.dx : 0, gy = was ? to.dy - was.dy : 0, gap = Math.hypot(gx, gy), step = was ? (BACK * (now - was.at)) / 1000 : 0;
        if (gap <= step + 0.05) return keep({ ...d, ...to });
        const r = { dx: was.dx + (gx * step) / gap, dy: was.dy + (gy * step) / gap };   // PL4
        return keep({ ...r, ...stride(gx, gy, gap, BACK, o.clips) });
      }
      const f = o.heroes.reduce((m, h) => (!m || Math.hypot(h.x - p.x, h.y - p.y) < Math.hypot(m.x - p.x, m.y - p.y) ? h : m), null);
      const face = f ? { hx: f.x - p.x, hy: f.y - p.y } : {};
      const stand = stands[own.i], home = () => { const r = { ...(run ? stand : { dx: 0, dy: 0 }), ...face }; units.set(u, { dx: r.dx, dy: r.dy, at: now, run, own: !run }); return r; };
      if (!run) return home();
      if (mine <= lay) {
        const n = o.clips.death ? o.frames('death', spot.dir) : 0, up = lay && n >= 4 ? Math.min(spot.what === 'graze' ? 2 : n - 3, Math.floor((1 - mine / lay) * n)) : 0;
        return keep({ dx: run.dx, dy: run.dy, ...(up > 0 ? { dir: spot.dir, anim: 'death', frame: up } : face) }, run);
      }
      const all = needs[own.i] - lay, k = 1 - Math.min(1, (mine - lay) / all);
      if (k <= 0) return home();
      const gx = run.dx - stand.dx, gy = run.dy - stand.dy, far = Math.hypot(gx, gy);
      if (far < 0.05) return keep({ dx: run.dx, dy: run.dy, ...face }, run);
      return keep({ dx: stand.dx + gx * k, dy: stand.dy + gy * k, ...stride(-gx, -gy, far * k, (far * 1000) / all, o.clips) }, run);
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
