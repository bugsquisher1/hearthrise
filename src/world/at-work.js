// ════════════════════════════════════════════════════════════════════════
// src/world/at-work.js — A HERO AT WORK FACES ITS WORK AND DOES IT: TOOLS, RODS, TRAINING SWINGS (display only).
//
// The server gives a hero at work its stand; which way it looks there is drawn here, from the stand alone (town/at-work.js), so every player
// sees the same. The last step of its walk never decides it: a miner that came up from the south stood with its back to the rock.
//
//   createAtWork(map)  -> { face(at, station), swing(at, station, clock, look), pose(at, station, clock), struck() }
//   face([x, y], 'mine')   -> { dir, diag, aim: [x, y]|null }, or null for a tile that is no stand of that station
//   swing(...)             -> { anim, age } while its attack clip plays, else null. A pure function of the stand and the server's clock
//   pose(...)              -> a hero at a trade: { dir, diag, x, y, lean, arms: where its hands are (render/bare-hands.js), still: hold its breath, units: its tool and what flies }
//   createStance()         -> { to(shift, now) } one hero's shuffle up to its work and back, eased
//   struck()               -> { 'x,y': ms into its shake } for the things struck since the last call, or null
// PURE: no DOM, no window, no G.
// ════════════════════════════════════════════════════════════════════════
import { STATION_BY_ID } from '../data/world/stations.js';
import { FACES, STRIKES, BLOW_FRAME, TRADES, MOTIONS, SHUFFLE, GRIPS, BOTH, SECOND, BIG, TURNED, FISHING } from '../data/world/town/at-work.js';
import { GRIDS } from '../data/world/art-budget.js';
import { diagonalOf } from './core/facing.js';

/* a target shakes for at most this long: its longest `hit` clip and a beat */
const SHAKE_MS = 500;
/* two heroes at work stand at least this far apart, tiles */
const ROOM = 0.85;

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

/** A stand's own number, the same in every browser. @param {number[]} at */
const seedOf = ([x, y]) => ((x * 73856093) ^ (y * 19349663)) >>> 0;
/* where a tool worked against a thing beside the hero lands (its `side` clip), art px from its feet */
const BESIDE = Object.freeze([23, 13]);
/** The way a hero at its work looks: half away from the camera, also at a thing right beside it. */
const looks = (job) => job.face || ({ dir: 'n', diag: job.side > 0 ? 'ne' : 'nw', aim: null });

/** One hero's shuffle from its stand up to its work and back again: whole art px, never a jump. */
export function createStance() {
  let x = 0, y = 0, at = null;
  return {
    /** Its place off its stand now, on its way to `shift` (null: back on its stand). `there`: it has arrived. */
    to(shift, now) {
      const [tx, ty] = shift || [0, 0], far = Math.hypot(tx - x, ty - y), step = at === null ? 0 : (Math.max(0, now - at) / 1000) * SHUFFLE.perS;
      at = now;
      if (far <= step || !far) { x = tx; y = ty; } else { x += ((tx - x) / far) * step; y += ((ty - y) / far) * step; }
      return { x: Math.round(x), y: Math.round(y), there: x === tx && y === ty };
    },
  };
}

export function createAtWork(map) {
  const T = map.T || GRIDS.base.T, jobs = new Map();   // 'station:x,y' -> how the hero there works

  const faces = new Map();   // 'station:x,y' -> its face, made once a stand
  let hits = null;

  function plan(station) {
    const s = STATION_BY_ID[station];
    if (!s || s.map !== map.id) return;
    const rule = FACES[station] || {}, things = rule.toward || s.props.map((p) => [p.x, p.y]);
    s.stands.forEach((at) => {
      const way = rule.way || (rule.westOf ? (at[0] < rule.westOf ? 'w' : 'e') : null) || (rule.ways && rule.ways[(at[0] >> 1) % rule.ways.length]), to = way ? null : nearest(at, things);
      if (way || to) faces.set(station + ':' + at[0] + ',' + at[1], Object.freeze(way ? { dir: way, diag: null, aim: null } : toward(at, to)));
    });
  }
  const planned = new Set();
  function ready(station) { if (!planned.has(station)) { planned.add(station); plan(station); planJobs(station); } }
  function face(at, station) {
    if (!at || !station) return null;
    ready(station);
    const job = jobOf(at, station);
    if (job) return looks(job);
    return faces.get(station + ':' + at[0] + ',' + at[1]) || null;
  }

  /** How every stand of a station works, made once, in stand order: never a hero in one already placed. A hero whose work is out of
      reach, or taken, stands with its tool in its hands. */
  function planJobs(station) {
    const base = TRADES[station], s = STATION_BY_ID[station], spots = [];
    if (!base || !s || s.map !== map.id) return;
    const things = map.objects.filter((o) => s.props.some((p) => p.x === o.x && p.y === o.y && p.id === o.id && (!base.only || p.id === base.only)));
    s.stands.forEach((at) => {
      const key = station + ':' + at[0] + ',' + at[1];
      if (base.shift) { jobs.set(key, { row: base, side: 1, shift: base.shift, clip: base.clip, tip: base.tip, hit: null, beside: false }); return; }
      let best = null;
      for (const o of things) {
        /* where its foot stands from the hero's, art px; it is worked from the hero's own side of it, and one straight ahead from either */
        const row = { ...base, ...base.by[o.id] }, dx = (o.x + (o.fw - 1) / 2 - at[0]) * T, dy = (o.y + o.fh - 1 - at[1]) * T, beside = dy > -T / 2;
        if (dy > T / 2) continue;   // behind it: it would turn to the camera
        const clip = beside ? 'side' : row.clip, tip = beside ? BESIDE : row.tip;
        for (const side of dx > 4 ? [1] : dx < -4 ? [-1] : base.left || at[0] & 1 ? [1, -1] : [-1, 1]) {
          const want = [dx - side * tip[0], beside ? 0 : dy + tip[1] - row.reach], far = Math.hypot(...want), spot = [at[0] + want[0] / T, at[1] + want[1] / T],
            cost = far + Math.abs(dx) / 2;   // the thing ahead of it before its neighbor's
          if ((beside && base.clip !== 'up') || (beside && station !== 'smithy_forges') || spots.some((q) => Math.hypot(q[0] - spot[0], q[1] - spot[1]) < ROOM) || far > row.far + SHUFFLE.short || (best && best.cost <= cost)) continue;
          best = { row, side, shift: want.map((v) => Math.round(v * Math.min(1, row.far / (far || 1)))), clip, tip, hit: [o.x, o.y], beside, cost, spot };
        }
      }
      if (best) { spots.push(best.spot); jobs.set(key, best); return; }
      const f = faces.get(key), side = f && /w/.test(f.diag || f.dir) ? -1 : 1;
      if (f) jobs.set(key, { row: { ...base, strokes: 0 }, side, shift: [0, 0], clip: base.clip, tip: base.tip, hit: null, beside: false, face: f });
    });
  }
  const jobOf = (at, station) => { ready(station); return jobs.get(station + ':' + at[0] + ',' + at[1]) || null; };

  /** A part of a hero's work, a unit of its own, [across, up] art px from the hero's feet and drawn over it by `over` art px.
   * @param {string} id @param {number[]} at @param {{x: number, y: number}} off @param {number[]} spot @param {number} over @param {object} more @returns {any} */
  const part = (id, at, off, [x, up], over, more) => ({ id, x: at[0] + (off.x + x) / T, y: at[1] + (off.y + over) / T, dir: 's', hop: up + over, ...more });

  /** A tool in a hero's hands and the hero's own arms, which reach for the same places: `lean` is how far the body leans into it.
   * @param {string} id @param {string} clip @param {number} frame @param {number[]} at @param {{x: number, y: number}} off @param {string} dir @param {number} lean @param {any} big */
  function held(id, clip, frame, at, off, dir, lean, big) {
    const [deg, x, up] = GRIPS[id][clip][frame], side = dir === 'w' ? -1 : 1, a = (deg * Math.PI) / 180, out = big ? big.out : 0, lift = big ? big.up : 0;
    const hand = [x + out, up + lift], far = BOTH.includes(id) ? [Math.round(hand[0] + SECOND * Math.cos(a)), Math.round(hand[1] + SECOND * Math.sin(a))] : null;
    return { tool: part(id, at, off, [side * (x + lean), up], 1 + lift, { anim: clip, dir, frame }), arms: { hand, far, side, up: lift } };
  }

  function trade(at, clock, off, job, big) {
    const { row, side, tip } = job, m = MOTIONS[row.moves], turn = m.ms * row.strokes + row.restMs, t = ((clock + (seedOf(at) % turn)) % turn + turn) % turn;
    const dir = side > 0 ? 'e' : 'w', units = [];
    let frame = 0, lean = 0;
    if (t < m.ms * row.strokes) {
      const n = Math.floor(t / m.ms), u = t - n * m.ms;
      for (let k = 0, at0 = 0; k < m.steps.length; k++) { at0 += m.steps[k][1]; if (u < at0) { [frame, , lean] = m.steps[k]; break; } }
      const since = u - m.lands;
      if (since >= 0) {
        if (row.chips) units.push(part(row.chips, at, off, [side * tip[0], tip[1]], T / 2, { anim: 'play', age: since }));
        if (row.shake && off.there && since < SHAKE_MS && job.hit) (hits = hits || {})[job.hit[0] + ',' + job.hit[1]] = since;
      }
    }
    const h = held(row.tool, job.clip, frame, at, off, dir, lean, big);
    units.unshift(h.tool);
    return { ...looks(job), lean: side * lean, arms: { ...h.arms, back: !job.face }, still: t < m.ms * row.strokes, units: units.filter((u) => u.id !== row.chips || u.age < row.chipsMs) };
  }

  function fish(at, station, clock, off, side, big) {
    const s = STATION_BY_ID[station];
    const F = FISHING, bank = F.at[station], seed = seedOf(at), [lo, hi] = F.waitMs, wait = lo + (seed % (hi - lo));
    const turn = F.backMs + F.castMs + wait + F.biteMs + F.pullMs + F.flyMs + F.holdMs, on = clock + (seed % turn), t = ((on % turn) + turn) % turn, dir = side > 0 ? 'e' : 'w';
    const [bx, down] = F.bob[bank], water = [side * bx, -down], units = [];
    let frame = 7, lean = 0, u = t;
    const during = (ms) => { if (u < ms) return true; u -= ms; return false; };
    if (s.stands.findIndex((q) => q[0] === at[0] && q[1] === at[1]) >= s.primary) { const h = held(F.tool, bank, frame, at, off, dir, 0, big); return { dir, diag: null, lean: 0, arms: h.arms, still: false, units: [h.tool] }; }
    if (during(F.backMs)) { frame = 3; lean = -1; }
    else if (during(F.castMs)) { frame = 4; lean = 1; }
    else if (during(wait)) { frame = Math.floor(u / F.bobMs) % 2; if (u < 400) units.push(part(F.splash, at, off, water, T, { anim: 'play', age: u })); }
    else if (during(F.biteMs)) frame = 2;
    else if (during(F.pullMs)) { frame = 5; lean = -1; }
    else {
      /* up it comes, over the water and into the hand */
      const caught = (Math.floor(on / turn) * 31 + seed) % F.bootIn === 0 ? F.boot : F.fish, k = Math.min(1, u / F.flyMs), hand = [side * 13, 21];
      frame = k < 1 ? 6 : 7;
      units.push(part(caught, at, off, [Math.round(water[0] + (hand[0] - water[0]) * k), Math.round(water[1] + (hand[1] - water[1]) * k + 60 * k * (1 - k))], 2, { anim: 'play', age: u < F.flyMs + 900 ? u : 0 }));
      if (u < 400) units.push(part(F.splash, at, off, water, T, { anim: 'play', age: u }));
    }
    const h = held(F.tool, bank, frame, at, off, dir, lean, big);
    units.unshift(h.tool);
    return { dir, diag: null, lean: side * lean, arms: h.arms, still: false, units };
  }

  return {
    face,
    /** A hero at its trade now, its tool in its hands and `stance` its shuffle up to its work. Null where there is no tool to it: it only faces it. */
    pose(at, station, clock, stance, now, look = '') {
      if (!Number.isFinite(clock)) return null;
      const f = face(at, station), job = FISHING.at[station] ? null : jobOf(at, station);
      if (!f || (!job && !FISHING.at[station])) return null;
      const off = stance.to(job && job.shift, now), big = BIG.looks.test(look) ? BIG : null, p = job ? trade(at, clock, off, job, big) : fish(at, station, clock, off, f.dir === 'w' ? -1 : 1, big);
      /* stepping up to it, its hands empty */
      if (!off.there) return { ...p, units: [], arms: null, still: false, lean: 0, walk: clock, x: at[0] + off.x / T, y: at[1] + off.y / T };
      if (p.diag === 'nw' && TURNED.includes(look)) Object.assign(p, { diag: 'ne', arms: { ...p.arms, over: true } });
      /* a big body stands back from its tool, which lands where everyone's does */
      return { ...p, x: at[0] + (off.x - (big ? p.arms.side * big.out : 0)) / T, y: at[1] + (off.y + (big ? big.up : 0)) / T };
    },
    /** How a stand's hero works, or null (a test probe). */
    jobOf,
    swing(at, station, clock, look) {
      const r = STRIKES[station], f = r && face(at, station), clip = look && look.anims && look.anims.attack;
      if (!f || !f.aim || !clip || !Number.isFinite(clock)) return null;
      const frames = clip.dirs[f.diag] || clip.dirs[f.dir];
      if (!frames) return null;
      const seed = (at[0] * 7919 + at[1] * 104729) % r.everyMs, t = (((clock + seed) % r.everyMs) + r.everyMs) % r.everyMs;
      const lands = ((Number.isInteger(clip.hit) ? clip.hit : BLOW_FRAME) * 1000) / clip.fps + r.reachMs * Math.hypot(f.aim[0] - at[0], f.aim[1] - at[1]);
      if (t >= lands && t < lands + SHAKE_MS) (hits = hits || {})[f.aim[0] + ',' + f.aim[1]] = t - lands;
      return t < (frames.length * 1000) / clip.fps ? { anim: 'attack', age: t } : null;
    },
    /** What was struck since the last call: read once a frame, after everyone has swung. */
    struck() { const h = hits; hits = null; return h; },
  };
}
