// ════════════════════════════════════════════════════════════════════════
// src/world/town-moments.js — SMALL FUNNY THINGS THAT HAPPEN TO A HERO IN TOWN (display only; the rows: src/data/world/town/moments.js).
//
// Tyler 2026-12-26: a hero sometimes trips over a dog on the bridge, falls in the river and has to walk out, "without actually slowing a
// player down". So nothing here moves a hero: its own feet (steer-local.js) or its trip (town-trips.js) walk on untouched, its place, its
// job and everything sent stay theirs, and this only draws it elsewhere for some seconds. Then it runs, over the very ground its real walk
// covered meanwhile, until it is back in its own footsteps. Steered by the player it is theirs at once, from where it is seen (skip).
// WHO: a hash of the hero and the server's minute, so two screens watching the same crossing mostly see the same fall. One at a time.
//
//   createTownMoments(map, sprites, rows)
//     .open(now, clock, calm)   once a frame, before anyone: calm (less motion) starts none
//     .over(key, at, now)       -> null, or what to draw in place of `at`: { x, y, dir, diag, anim, age, hop?, wade?, gone?, adrift? }
//     .skip(key, now)           -> null, or the [x, y] it goes on from; its moment is over
//     .units() / .fx()          what a moment adds to the town: the dog, the splash
//   wade: art px of it under the water (compose.js draws the rest); gone: under altogether; adrift: where the load off its back floats
// A NEW MOMENT is a row and a scene here: { idle(q), meets(at), start(at), pose(act, t), props(act, t), exit(t) }.
// PURE: no DOM, no window, no G.
// ════════════════════════════════════════════════════════════════════════
import { MOMENTS } from '../data/world/town/moments.js';
import { FOLK_TICK_HZ, FOLK_WALK_FPS } from '../data/world/town/folk.js';
import { WALK_TILES_PER_S } from './steer-local.js';
import { createTownFolk } from './town-folk.js';
import { findPath } from './core/path.js';
import { diagonalOf } from './core/facing.js';
import { breathFrame } from '../render/motion.js';

const TICK = 1000 / FOLK_TICK_HZ, JUMP_TILES = 3, MINUTE = 60000;
const lerp = (a, b, k) => a + (b - a) * Math.max(0, Math.min(1, k));
const faceOf = (dx, dy) => (Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'e' : 'w') : dy > 0 ? 's' : 'n');

/** 0..1, the same in every browser for the same words. */
function luck(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

/** Points walked at `speed` tiles a second: where it is `ms` in, and whether it has got to the end. */
function runner(pts) {
  const p = pts.map((q) => [q[0], q[1]]);
  let i = 1, x = p[0][0], y = p[0][1], dir = 's', diag = null, walked = 0;
  return {
    add: (q) => { p.push([q[0], q[1]]); },
    step(tiles) {
      while (tiles > 0 && i < p.length) {
        const dx = p[i][0] - x, dy = p[i][1] - y, d = Math.hypot(dx, dy);
        if (d > 0.01) { dir = faceOf(dx, dy); diag = Math.min(Math.abs(dx), Math.abs(dy)) > 0.4 * Math.max(Math.abs(dx), Math.abs(dy)) ? diagonalOf(dx, dy) : null; }
        if (d <= tiles) { x = p[i][0]; y = p[i][1]; i++; tiles -= d; walked += d; } else { x += (dx / d) * tiles; y += (dy / d) * tiles; walked += tiles; tiles = 0; }
      }
      return { x, y, dir, diag, walked, done: i >= p.length };
    },
  };
}

/* ── THE DOG ON THE BRIDGE ── ms: it runs under the hero's feet, the hero stumbles to the rail, goes over it, is under, wades out, drips */
const TRIP = Object.freeze({ dart: 1000, stumble: 480, over: 640, under: 620, drip: 1100 });
const WADE_TILES_PER_S = 1.7, DEEP_PX = 21, SHALLOW_PX = 7, OVER_RAIL_PX = 30;

function dogTrip(map, sprites, row) {
  const folk = createTownFolk(map, sprites, [row.dog]);
  const [gx0, gy0, gx1, gy1] = row.gate, legs = {};
  for (const way of ['e', 'w']) legs[way] = (Math.hypot(row.banks[way][0] - row.splash[0], row.banks[way][1] - row.splash[1]) / WADE_TILES_PER_S) * 1000;
  const T1 = TRIP.stumble, T2 = T1 + TRIP.over, T3 = T2 + TRIP.under;
  let home = null;   // the dog on its own day

  /* how long until a hero walking at `at` is on the dog's column */
  const eta = (at) => (((row.at - at.x) * (at.dir === 'e' ? 1 : -1)) / WALK_TILES_PER_S) * 1000;
  const dogAt = (x, y, moving, dir, q, walked) => ({ id: row.dog.body, ref: Object.freeze({ folk: row.dog.id }), x, y, dir: dir[0], diag: dir.length === 2 ? dir : null, anim: moving ? 'walk' : 'idle',
    frame: moving ? Math.floor((walked * FOLK_WALK_FPS) / 1000) % 6 : breathFrame(sprites[row.dog.body], q, 1) || 0 });

  return {
    idle(q) { home = folk.frame(q)[0]; return [home]; },
    inGate: (at) => at.x >= gx0 && at.x <= gx1 && at.y >= gy0 && at.y <= gy1,
    /** This hero, now: walking over the bridge, on foot, as far off as the dog needs, and the dog at rest near by. */
    meets(at) {
      const t = eta(at);
      return at.moving && (at.dir === 'e' || at.dir === 'w') && !at.diag && home.anim === 'idle' && Math.abs(home.x - row.at) <= row.near && t <= TRIP.dart && t > TRIP.dart * 0.6;
    },
    start: (at) => ({ way: at.dir, y: at.y, from: [home.x, home.y], lead: eta(at), end: T3 + legs[at.dir] + TRIP.drip }),
    /** Still walking onto the dog? A hero that stops or turns first never falls. */
    holds: (act, at) => at.moving && at.dir === act.way && Math.abs(at.y - act.y) < 0.3,
    pose(act, t) {
      const ahead = act.way === 'e' ? 1 : -1, [sx, sy] = row.splash, [bx, by] = row.banks[act.way];
      if (t < T1) {   // over the dog and across the deck to the rail, arms out
        const k = t / T1;
        return { x: lerp(row.at, row.at + 0.35 * ahead, k), y: lerp(act.y, row.rail, k * k), dir: act.way, diag: null, anim: 'hit', age: Math.min(330, t * 0.8), hop: Math.round(3 * Math.abs(Math.sin(k * Math.PI * 2))) };
      }
      if (t < T2) {   // over the rail
        const k = (t - T1) / TRIP.over;
        return { x: lerp(row.at + 0.35 * ahead, sx, k), y: lerp(row.rail, sy, k * k), dir: act.way, diag: null, anim: 'death', age: Math.min(390, 120 + k * 300), hop: Math.max(1, Math.round(OVER_RAIL_PX * Math.sin(Math.PI * Math.min(1, k * 1.02)))) };
      }
      if (t < T3) return { x: sx, y: sy, dir: act.way, diag: null, anim: 'idle', age: 0, wade: DEEP_PX, gone: true, adrift: [sx + 0.7 * ahead, sy] };
      const w = t - T3, ms = legs[act.way];
      if (w < ms) {   // out to the bank it was walking to, the river shallower as it goes
        const k = w / ms, bob = Math.floor(t / 250) % 2;
        return { x: lerp(sx, bx, k), y: lerp(sy, by, k), dir: act.way, diag: null, anim: 'walk', age: w, wade: Math.round(lerp(DEEP_PX, SHALLOW_PX, (k - 0.45) / 0.35)) + bob, adrift: k < 0.6 ? [lerp(sx, bx, k) - 0.9 * ahead, lerp(sy, by, k) + 0.1] : null };
      }
      return { x: bx, y: by, dir: 'n', diag: null, anim: 'idle', age: 0, drips: true };   // on the bank, looking back up at the dog
    },
    /** Where a player who takes over goes on from. */
    exit: (act, t) => (t < T1 ? [row.at, Math.round(act.y)] : row.banks[act.way]),
    /** The dog while it is in it (t < 0: on its way under the hero's feet). */
    props(act, t, q) {
      const ahead = act.way === 'e' ? 1 : -1, [fx, fy] = act.from, mx = row.at + 0.3 * ahead, my = act.y - 0.1;
      const face = (dx, dy) => faceOf(dx, dy);
      if (t < 0) { const k = 1 + t / act.lead; return [dogAt(lerp(fx, mx, k), lerp(fy, my, k), true, face(mx - fx, my - fy), q, k * act.lead * 1.6)]; }
      if (t < T1) return [dogAt(mx, my, false, act.way === 'e' ? 'w' : 'e', q, 0)];
      const k = (t - T1) / 700;
      if (k < 1) return [dogAt(lerp(mx, row.at - 0.5 * ahead, k), lerp(my, row.rail - 0.5, k), true, 's', q, t)];
      return [dogAt(row.at - 0.5 * ahead, row.rail - 0.5, false, act.way === 'e' ? 'se' : 'sw', q, 0)];   // tail going, watching it wade
    },
    water: { at: row.splash, from: T2, until: (act) => T3 + legs[act.way] },
  };
}

const SCENES = Object.freeze({ dog_trip: dogTrip });

/* THE WATER, one palette pixel at a time (compose.js fx `pixels`): the crown it throws up, the rings after it, the ring round a wader, drips */
function ring(out, cx, cy, r, tone, gap = 0) {
  const n = Math.max(8, Math.round(r * 5));
  for (let i = 0; i < n; i++) {
    if (gap && Math.floor(i / 3) % gap === 0) continue;
    const a = (i / n) * Math.PI * 2;
    out.push({ x: cx + Math.round(Math.cos(a) * r), y: cy + Math.round(Math.sin(a) * r * 0.45), tone });
  }
}
const dab = (out, x, y, w, h, tone) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) out.push({ x: x + i, y: y + j, tone }); };
function splash(out, cx, cy, ms) {
  const k = ms / 760;
  /* foam where it went in: broken dabs thrown outward, thinning */
  if (k < 1.1) for (let i = 0; i < 34; i++) {
    const a = luck('a' + i) * Math.PI * 2, r = 3 + (6 + 9 * luck('r' + i)) * Math.min(1, k * 1.6);
    if (luck('g' + i) < k - 0.25) continue;
    dab(out, cx + Math.round(Math.cos(a) * r), cy + Math.round(Math.sin(a) * r * 0.45), 2 + (i % 2), 1, i % 3 ? 'frost' : 'spark');
  }
  /* the crown: sheets of water flung up and out, each a head and the drops it trails, falling back */
  if (k < 1) for (let i = 0; i < 20; i++) {
    const a = ((i + luck('t' + i)) / 20) * Math.PI * 2, out1 = 9 + 13 * luck('w' + i), up = 16 + 20 * luck('u' + i);
    for (let j = 0; j < 4; j++) {
      const q = k * 1.05 - j * 0.045;
      if (q <= 0 || q >= 1) continue;
      const x = cx + Math.round(Math.cos(a) * (4 + out1 * q)), y = cy + Math.round(Math.sin(a) * (2 + out1 * 0.4 * q) - up * 4 * q * (1 - q));
      dab(out, x, y, j < 2 ? 2 : 1, j < 2 && q < 0.7 ? 2 : 1, j === 0 ? 'spark' : j < 3 ? 'frost' : 'steel');
    }
  }
  for (const d of [80, 330, 600]) { const t = (ms - d) / 950; if (t > 0 && t < 1) ring(out, cx, cy + 1, 7 + 19 * t, t < 0.45 ? 'frost' : 'steel', t < 0.25 ? 0 : t < 0.65 ? 4 : 2); }
}

export function createTownMoments(map, sprites, rows = MOMENTS[map.id] || []) {
  const all = rows.map((row) => ({ row, scene: SCENES[row.id](map, sprites, row), act: null, last: -Infinity, back: null, asked: new Set(), units: [] }));
  const runs = new Map();   // hero -> { m, t0, crumbs, run, last }: in a moment, or running back from it
  let tick = 0, clockNow = 0, still = false;

  function letGo(m, now, props) {
    m.act = null; m.last = now;
    const p = props && props[0];
    m.back = p ? { x: p.x, y: p.y, at: now } : null;   // the dog trots back to its own day
  }

  return {
    open(now, clock, calm) {
      tick = Math.floor(now / TICK) * TICK; clockNow = Number.isFinite(clock) ? clock : NaN; still = calm === true;
      for (const m of all) {
        const idle = m.scene.idle(Number.isFinite(clock) ? clock : now);
        if (m.act && now - m.act.seen > 1000) { runs.delete(m.act.key); letGo(m, now, m.units); }   // its hero left the town
        if (m.act) m.units = m.scene.props(m.act, tick - m.act.t0, tick);
        else if (m.back) {
          const h = idle[0], dx = h.x - m.back.x, dy = h.y - m.back.y, d = Math.hypot(dx, dy), go = ((now - m.back.at) / 1000) * m.row.dog.speed * 1.5;
          if (d <= go || d < 0.05) { m.back = null; m.units = idle; } else {
            m.back.x += (dx / d) * go; m.back.y += (dy / d) * go; m.back.at = now;
            m.units = [Object.assign({}, h, { x: m.back.x, y: m.back.y, anim: 'walk', dir: faceOf(dx, dy), diag: null, frame: Math.floor((tick * FOLK_WALK_FPS) / 1000) % 6 })];
          }
        } else m.units = idle;
      }
    },

    over(key, at, now) {
      let r = runs.get(key);
      if (!r) {
        for (const m of all) {
          if (!m.scene.inGate(at)) { m.asked.delete(key); continue; }
          if (m.act || still || at.ride || !Number.isFinite(clockNow) || m.asked.has(key) || !m.scene.meets(at)) continue;
          m.asked.add(key);   // asked once a crossing
          if (now - m.last < m.row.restMs || luck(m.row.id + key + Math.floor(clockNow / MINUTE)) * m.row.oneIn >= 1) continue;
          const act = m.scene.start(at);
          m.act = Object.assign(act, { key, t0: now + act.lead, seen: now });
          runs.set(key, r = { m, act, crumbs: [], run: null, last: [at.x, at.y], ran: now });
          break;
        }
        if (!r) return null;
      }
      const { m, act } = r, t = now - act.t0;
      if (Math.hypot(at.x - r.last[0], at.y - r.last[1]) > JUMP_TILES) { runs.delete(key); if (m.act === act) letGo(m, now, m.units); return null; }   // the server set it down elsewhere
      r.last = [at.x, at.y];
      if (m.act === act) act.seen = now;
      if (t < 0) {
        if (!m.scene.holds(act, at)) { runs.delete(key); letGo(m, now, m.units); m.last = -Infinity; }
        return null;
      }
      const c = r.crumbs[r.crumbs.length - 1];
      if (!c || Math.hypot(at.x - c[0], at.y - c[1]) >= 0.25) { r.crumbs.push([at.x, at.y]); if (r.run) r.run.add([at.x, at.y]); }
      if (t < act.end) return m.scene.pose(act, t);
      if (!r.run) {
        letGo(m, now, m.units);
        /* from the bank to where its real walk first stood clear of the bridge (or stands now), then in its own footsteps */
        const [bx, by] = m.scene.exit(act, t), [gx0, , gx1] = m.row.gate, clear = r.crumbs.findIndex(([x]) => x > gx1 - 2 || x < gx0 + 2), from = clear < 0 ? r.crumbs.length - 1 : clear;
        const to = r.crumbs[from].map(Math.round), way = findPath(map.mask, map.w, map.h, [bx, by], to);
        if (!way) { runs.delete(key); return null; }
        r.run = runner([...way, ...r.crumbs.slice(from)]);
        r.ran = now;
      }
      const p = r.run.step(((now - r.ran) / 1000) * WALK_TILES_PER_S * m.row.catchUp);
      r.ran = now;
      if (p.done) { runs.delete(key); return null; }
      return { x: p.x, y: p.y, dir: p.dir, diag: p.diag, moving: true, walked: p.walked, far: false };
    },

    skip(key, now) {
      const r = runs.get(key);
      if (!r) return null;
      runs.delete(key);
      const { m, act } = r, t = now - act.t0;
      if (m.act === act) letGo(m, now, m.units);
      if (t < 0) return null;
      if (r.run) { const p = r.run.step(0); return [p.x, p.y]; }
      return m.scene.exit(act, t);
    },
    /** Is this hero drawn away from its own feet? */
    busy: (key) => { const r = runs.get(key); return !!r && tick >= r.act.t0; },
    units: () => all.flatMap((m) => m.units),
    fx(now) {
      const out = [];
      for (const m of all) {
        const a = m.act, w = m.scene.water;
        if (!a || !w) continue;
        const t = Math.floor((now - a.t0) / TICK) * TICK;
        if (t < w.from || t > a.end) continue;
        const p = m.scene.pose(a, t), beat = Math.floor(t / 125);
        out.push({ x: p.x, y: p.y, lift: 0, age: 0, pixels: (at) => {
          const px = [], [sx, sy] = at(w.at[0], w.at[1]), [hx, hy] = at(p.x, p.y);
          splash(px, sx, sy, t - w.from);
          if (p.wade && !p.gone) { ring(px, hx, hy, 9 + (beat % 4), 'frost', 3); ring(px, hx, hy + 1, 13 + (beat % 4), 'steel', 2); }
          if (p.drips) for (let i = 0; i < 7; i++) { const f = (beat * 3 + i * 5) % 17; px.push({ x: hx - 8 + ((i * 5) % 17), y: hy - 24 + f + (i % 4) * 2, tone: i % 2 ? 'frost' : 'steel' }); }
          return px;
        } });
      }
      return out;
    },
  };
}
