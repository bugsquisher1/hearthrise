// ════════════════════════════════════════════════════════════════════════
// src/world/at-work.js — A HERO AT WORK FACES ITS WORK, AND ONE IN TRAINING SWINGS AT IT (display only).
//
// The server gives a hero at work its stand; which way it looks there is drawn here, from the stand alone (town/at-work.js), so every player
// sees the same. The last step of its walk never decides it: a miner that came up from the south stood with its back to the rock.
//
//   createAtWork(map)  -> { face(at, station), swing(at, station, clock, look), struck() }
//   face([x, y], 'mine')   -> { dir, diag, aim: [x, y]|null }, or null for a tile that is no stand of that station
//   swing(...)             -> { anim, age } while its attack clip plays, else null. A pure function of the stand and the server's clock
//   struck()               -> { 'x,y': ms into its shake } for the dummies and butts the swings since the last call have hit, or null
// PURE: no DOM, no window, no G.
// ════════════════════════════════════════════════════════════════════════
import { STATION_BY_ID } from '../data/world/stations.js';
import { FACES, STRIKES, BLOW_FRAME } from '../data/world/town/at-work.js';
import { diagonalOf } from './core/facing.js';
import { createJobCues } from './job-cues.js';

/* a target shakes for at most this long: its longest `hit` clip and a beat */
const SHAKE_MS = 500;

/** The cardinal and diagonal of the way from `at` to `to`. */
function toward([x, y], [tx, ty]) {
  const dx = tx - x, dy = ty - y;
  return { dir: Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'e' : 'w') : dy > 0 ? 's' : 'n', diag: diagonalOf(dx, dy), aim: [tx, ty] };
}

/** The nearest of `things` to a stand: one behind it (south, where it would turn to the camera) only when there is no other. */
function nearest([x, y], things) {
  let best = null, bd = Infinity;
  for (const t of things) {
    const d = (t[0] - x) ** 2 + (t[1] - y) ** 2 + (t[1] > y ? 1e6 : 0);
    if (d > 0 && d < bd) { bd = d; best = t; }
  }
  return best;
}

export function createAtWork(map) {
  const faces = new Map();   // 'station:x,y' -> its face, made once a stand
  let hits = null;
  const cues = createJobCues();   // what `ear`, the hero on screen's tile, hears of it

  function plan(station) {
    const s = STATION_BY_ID[station];
    if (!s || s.map !== map.id) return;
    const rule = FACES[station] || {}, things = rule.toward || s.props.map((p) => [p.x, p.y]);
    s.stands.forEach((at) => {
      const way = rule.way || (rule.ways && rule.ways[(at[0] >> 1) % rule.ways.length]), to = way ? null : nearest(at, things);
      if (way || to) faces.set(station + ':' + at[0] + ',' + at[1], Object.freeze(way ? { dir: way, diag: null, aim: null } : toward(at, to)));
    });
  }
  const planned = new Set();
  function face(at, station) {
    if (!at || !station) return null;
    if (!planned.has(station)) { planned.add(station); plan(station); }
    return faces.get(station + ':' + at[0] + ',' + at[1]) || null;
  }

  return {
    face,
    swing(at, station, clock, look) {
      const r = STRIKES[station], f = r && face(at, station), clip = look && look.anims && look.anims.attack;
      if (!f || !f.aim || !clip || !Number.isFinite(clock)) return null;
      const frames = clip.dirs[f.diag] || clip.dirs[f.dir];
      if (!frames) return null;
      const seed = (at[0] * 7919 + at[1] * 104729) % r.everyMs, t = (((clock + seed) % r.everyMs) + r.everyMs) % r.everyMs;
      const lands = ((Number.isInteger(clip.hit) ? clip.hit : BLOW_FRAME) * 1000) / clip.fps + r.reachMs * Math.hypot(f.aim[0] - at[0], f.aim[1] - at[1]);
      if (t >= lands && r.sound) cues.stroke(r.sound, at, Math.floor((clock + seed) / r.everyMs), t - lands);
      if (t >= lands && t < lands + SHAKE_MS) (hits = hits || {})[f.aim[0] + ',' + f.aim[1]] = t - lands;
      return t < (frames.length * 1000) / clip.fps ? { anim: 'attack', age: t } : null;
    },
    /** What was struck since the last call: read once a frame, after everyone has swung. */
    struck(ear, now) { const h = hits; hits = null; cues.flush(ear, now); return h; },
  };
}
