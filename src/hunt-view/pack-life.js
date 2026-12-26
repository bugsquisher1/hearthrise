// src/hunt-view/pack-life.js — WHAT A PACK DOES BEFORE ANYONE COMES (Tyler 2026-12-26: "lets have them doing something around the maps").
//
// The engine stands a den's eight round their room (src/data/grounds/shape.js den); this says what each is doing there, from the map's rows
// in src/data/world/pack-scenes.js (one list a pocket, one row a monster in its pack's order). Display only, and only with the clips every monster already has:
//   ['lie', dir]          lies down, up through its fall played backward
//   ['eat', dir]          head down at what lies in front of it, pulling at it
//   ['play', dir]         snaps at the one it faces, turn about
//   ['watch', dir, dir]   stands, looking one way and then the other
//   ['pace', dx, dy]      walks to that many tiles off and back, resting at each end
// PL1 THE PACK SEES THEM TOGETHER: a hero within SEES tiles of any of it, in its room or not, and all of it is up and turned to him, each a moment
//     after the last. The engine's pull (hunt-tuning.js packNotice) comes a few steps later, and they run.
// PL2 THE CAMERA LOOKS TO THE NEXT PACK: on the way to one at rest the view leans to it as it leans to a fight (`ahead`, scene-pose.js fightOf), or the
//     tank was on it before it came on screen (seen on film, 2026-12-26: walking up or down, a pack stood in view for half a second).
// PL3 A unit off its own tile, walking, or beside its foe is the scene's as ever: this only gives back the few steps a pacer was drawn from its tile.
//
// Pure but for its own state: places in tiles, `now` the scene's clock in ms.
import { groundOfHunt } from '../data/hunt-grounds.js';

const SEES = 3.6, STAGGER_MS = 90, SLIDE = 4, PACE = 1.4, END_MS = 2600, UP_FPS = 14, DOWN_FPS = 8, STALE_MS = 400, AHEAD = 16, WAY_MS = 700;
const VEC = Object.freeze({ n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0], ne: [1, -1], nw: [-1, -1], se: [1, 1], sw: [-1, 1] });
const EATS = Object.freeze([1, 2, 2, 1, 2, 2, 2, 1, 0, 0]);   // frames of the fall: down on its front legs and up again, never on its side

/** The unit's way there and back at `t` ms: { k: 0..1 along it, on: walking, out: outward }. */
function paceAt(len, t) {
  const walk = (len / PACE) * 1000, lap = 2 * (walk + END_MS), at = t % lap;
  if (at < END_MS) return { k: 0, on: false, out: true };
  if (at < END_MS + walk) return { k: (at - END_MS) / walk, on: true, out: true };
  if (at < 2 * END_MS + walk) return { k: 1, on: false, out: false };
  return { k: 1 - (at - 2 * END_MS - walk) / walk, on: true, out: false };
}

/** @param {readonly (readonly any[])[]} [busy]  the map's rows (pack-scenes.js) */
export function createPackLife(busy) {
  let hunt = null, at = new Map();
  const packs = new Map();   // pocket -> { near: a hero is in sight, since }
  let way = [];              // where the viewed hero stood these last WAY_MS: { x, y, at }
  const units = new Map();   // unit -> { dx, dy, at }: how far from its tile it was last drawn
  const read = (huntId) => {
    if (hunt === huntId) return;
    hunt = huntId; at = new Map(); packs.clear();
    const g = busy && huntId ? groundOfHunt(huntId) : null;
    (busy || []).forEach((rows, p) => rows.forEach((row, i) => { const s = g && g.pockets[p] && g.pockets[p].pack && g.pockets[p].pack[i]; if (s) at.set(s.x + ',' + s.y, { p, i, row }); }));
  };
  /* PL1, asked once a frame a pocket */
  const packOf = (p, heroes, now) => {
    const had = packs.get(p);
    if (had && had.asked === now) return had;
    const g = groundOfHunt(hunt), near = heroes.some((h) => g.pockets[p].pack.some((s) => Math.hypot(s.x - h.x, s.y - h.y) <= SEES));
    const now1 = !had ? { near, since: near ? now : now - 60000, asked: now } : had.near === near ? had : { near, since: now, asked: now };
    now1.asked = now;
    packs.set(p, now1);
    return now1;
  };
  /* what row `row` does at `now`: { dx, dy, dir, anim, frame } */
  const doing = (row, i, u, since, now, clips, frames) => {
    const [what, a, b] = row, falls = clips.death ? frames('death', a) : 0, t = now + i * 1370;
    const idle = (dir) => ({ dx: 0, dy: 0, dir, anim: 'idle', frame: clips.idle && clips.idle.fps ? Math.floor((now * clips.idle.fps) / 1000) + u : 0 });
    if (what === 'pace') {
      const { k, on, out } = paceAt(Math.hypot(a, b), t), s = out === on ? 1 : -1, len = Math.hypot(a, b);
      const dir = Object.keys(VEC).reduce((m, d) => { const dot = (q) => (VEC[q][0] * a + VEC[q][1] * b) / Math.hypot(...VEC[q]); return s * dot(d) > s * dot(m) ? d : m; }, 's');
      const pose = on && clips.walk ? { anim: 'walk', frame: Math.floor((k * len * clips.walk.fps) / PACE * (out ? 1 : -1) + 800) } : idle(dir);
      return { ...pose, dx: a * k, dy: b * k, dir };
    }
    if (what === 'watch') return idle(b && Math.floor(t / 3800) % 2 ? b : a);
    if (what === 'play' && clips.attack) {
      const n = frames('attack', a), f = Math.floor(((now + (VEC[a][0] < 0 ? 900 : 0)) % 1800) * (clips.attack.fps || 10) / 1000);   // the one facing west answers the one facing east
      return f < n && now % 9000 < 5400 ? { dx: 0, dy: 0, dir: a, anim: 'attack', frame: f } : idle(a);
    }
    if (falls < 4) return idle(a);
    if (what === 'eat') return { dx: 0, dy: 0, dir: a, anim: 'death', frame: EATS[Math.floor(t / 210) % EATS.length] };
    /* lying: down once, then a slow breath between the fall's last two frames */
    const down = Math.floor(((now - since) * DOWN_FPS) / 1000);
    return { dx: 0, dy: 0, dir: a, anim: 'death', frame: down < falls - 1 ? Math.max(0, down) : falls - 1 - (t % 3400 < 700 ? 1 : 0) };
  };
  return {
    /**
     * Monster `u` at its place `p`: null (the scene draws it as ever), or how far from it to draw it (dx, dy) and, at rest, its pose
     * { dir, anim, frame } or the hero it turns to ({ hx, hy }). `o`: { huntId, heroes (drawn this frame), clips, frames(anim, dir), fights }.
     */
    of(u, p, now, o) {
      read(o.huntId);
      if (!at.size) return null;
      const was = units.get(u), spot = p.moving || o.fights ? null : at.get(p.x + ',' + p.y);
      let out = null;
      if (spot) {
        const pack = packOf(spot.p, o.heroes, now), mine = now - pack.since - (pack.near ? spot.i * STAGGER_MS : 0);
        if (!pack.near || mine < 0) out = doing(spot.row, spot.i, u, pack.near ? -60000 : pack.since, now, o.clips, o.frames);
        else {
          const f = o.heroes.reduce((m, h) => (!m || Math.hypot(h.x - p.x, h.y - p.y) < Math.hypot(m.x - p.x, m.y - p.y) ? h : m), null);
          const n = spot.row[0] === 'lie' && o.clips.death ? o.frames('death', spot.row[1]) : 0, up = n - 1 - Math.floor((mine * UP_FPS) / 1000);
          out = { dx: 0, dy: 0, ...(up > 0 ? { dir: spot.row[1], anim: 'death', frame: up } : { hx: f.x - p.x, hy: f.y - p.y }) };
        }
      }
      /* PL3: back to its tile a step at a time */
      const w = was && now >= was.at && now - was.at <= STALE_MS ? was : null, want = out || { dx: 0, dy: 0 };
      let { dx, dy } = want;
      if (w && !(out && out.anim)) {
        const far = Math.hypot(w.dx, w.dy), k = far ? Math.max(0, far - (SLIDE * (now - w.at)) / 1000) / far : 0;
        dx = w.dx * k; dy = w.dy * k;
      }
      if (!out && !dx && !dy) { units.delete(u); return null; }
      units.set(u, { dx, dy, at: now });
      return { ...out, dx, dy };
    },
    /** The tiles of the pack at rest the viewed hero (tiles) is walking to at `now`, the nearest within AHEAD of the way it goes; null with none (PL2). */
    ahead(hero, now) {
      if (!hero || !at.size) return null;
      if (way.length && (now < way[way.length - 1].at || now - way[way.length - 1].at > STALE_MS)) way = [];
      way.push({ x: hero.x, y: hero.y, at: now });
      while (now - way[0].at > WAY_MS) way.shift();
      const vx = hero.x - way[0].x, vy = hero.y - way[0].y, g = groundOfHunt(hunt);
      if (Math.hypot(vx, vy) < 0.5) return null;
      let best = null, far = AHEAD;
      for (const [p, pack] of packs) {
        if (pack.near || now - pack.asked > STALE_MS) continue;
        const [x, y] = g.pockets[p].pull, d = Math.hypot(x - hero.x, y - hero.y);
        if (d < far && (x - hero.x) * vx + (y - hero.y) * vy > 0) { best = g.pockets[p].pack; far = d; }
      }
      return best && best.map((s) => ({ x: s.x, y: s.y }));
    },
    /* the per-unit face scene.js prunes (S4) */
    delete: (u) => units.delete(u), keys: () => units.keys(), get size() { return units.size; },
  };
}
