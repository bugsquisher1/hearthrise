// ════════════════════════════════════════════════════════════════════════
// src/world/at-work.js — A HERO AT WORK FACES ITS WORK AND DOES IT: TOOLS, RODS, TRAINING SWINGS (display only).
//
// The server gives a hero at work its stand; which way it looks there is drawn here, from the stand alone (town/at-work.js), so every player
// sees the same. The last step of its walk never decides it: a miner that came up from the south stood with its back to the rock.
//
//   createAtWork(map)  -> { face(at, station), swing(at, station, clock, look), pose(at, station, clock), struck() }
//   face([x, y], 'mine')   -> { dir, diag, aim: [x, y]|null }, or null for a tile that is no stand of that station
//   swing(...)             -> { anim, age } while its attack clip plays, else null. A pure function of the stand and the server's clock
//   pose(...)              -> a hero at a trade: { dir, diag, x, y, units: its tool and what flies }, and at its work { draw }: the frame of its own attack
//                             clip it is drawn in, seen from the side, and how (render/bare-hands.js)
//   createStance()         -> { to(shift, now) } one hero's shuffle up to its work and back, eased
//   struck(ear, now)       -> { 'x,y': ms into its shake } for the things struck since the last call, or null; and the strokes that landed are heard
//                             from `ear`, the hero on screen's tile (job-cues.js)
// PURE: no DOM, no window, no G.
// ════════════════════════════════════════════════════════════════════════
import { STATION_BY_ID } from '../data/world/stations.js';
import { FACES, STRIKES, BLOW_FRAME, TRADES, MOTIONS, SHUFFLE, TOOLS, HIGH, HAND, ROD, FISHING } from '../data/world/town/at-work.js';
import { bodyOf, sway, FEET } from '../data/world/town/work-bodies.js';
import { GRIDS } from '../data/world/art-budget.js';
import { diagonalOf } from './core/facing.js';
import { createJobCues } from './job-cues.js';

/* a target shakes for at most this long: its longest `hit` clip and a beat */
const SHAKE_MS = 500;
/* two heroes at work stand at least this far apart, tiles */
const ROOM = 0.85;

/** The cardinal and diagonal of the way from `at` to `to`. */
function toward([x, y], [tx, ty]) {
  const dx = tx - x, dy = ty - y;
  return { dir: Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'e' : 'w') : dy > 0 ? 's' : 'n', diag: diagonalOf(dx, dy), aim: [tx, ty] };
}

/** The nearest of `things` to a stand. */
function nearest([x, y], things) {
  let best = null, bd = Infinity;
  for (const t of things) {
    const d = (t[0] - x) ** 2 + (t[1] - y) ** 2;
    if (d > 0 && d < bd) { bd = d; best = t; }
  }
  return best;
}

/** A stand's own number, the same in every browser. @param {number[]} at */
const seedOf = ([x, y]) => ((x * 73856093) ^ (y * 19349663)) >>> 0;
const RODS = Object.freeze(Object.keys(ROD));
/** A hero at its work is seen from the side, its work beside it. */
const looks = (job) => ({ dir: job.side > 0 ? 'e' : 'w', diag: null, aim: null });
/** Where a body's hand is once it leans, art px from the feet of a hero facing right: [across, up]. */
export function handOf(part, lean = 0, down = 0) {
  const [x, y] = part.hand, [dx, dy] = sway(y, lean, down);
  return [x + dx - FEET[0], FEET[1] - y - dy];
}
const rad = (deg) => (deg * Math.PI) / 180;
/** The moment of its tool a hero of body `b` takes for a step: its own for hands that stay low, or high (town/at-work.js ANGLES). */
export function momentOf(id, s, b) {
  const { angles } = TOOLS[id], up = FEET[1] - b[s.body].hand[1], own = s.at + (s.body === 'up' ? (up < HIGH.up ? 'Low' : '') : up >= HIGH.hit ? 'High' : '');
  return Object.hasOwn(angles, own) ? own : s.at;
}
/* where a tool lands for the hand the works are laid out for: [across, up] */
const tipOf = (row) => { const m = MOTIONS[row.moves].steps.find((s) => s.at === 'blow'), a = rad(TOOLS[row.tool].angles.blow), n = TOOLS[row.tool].len; return [Math.round(HAND[0] + m.lean + n * Math.cos(a)), Math.round(HAND[1] + n * Math.sin(a))]; };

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
  const cues = createJobCues();   // what `ear`, the hero on screen's tile, hears of it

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
      if (base.shifts) { jobs.set(key, { row: base, side: 1, shift: base.shifts[at[0] % base.shifts.length], hit: null, over: 1 }); return; }
      let best = null;
      for (const o of things) {
        /* where its foot stands from the hero's, art px; it is worked from the hero's own side of it, and one straight ahead from either */
        const row = { ...base, ...base.by[o.id] }, tip = tipOf(row), dx = (o.x + (o.fw - 1) / 2 - at[0]) * T, dy = (o.y + o.fh - 1 - at[1]) * T;
        if (dy > T / 2) continue;   // behind it: it would turn to the camera
        for (const side of dx > 4 ? [1] : dx < -4 ? [-1] : base.left || at[0] & 1 ? [1, -1] : [-1, 1]) {
          const want = [dx - side * (tip[0] + row.wide), dy + tip[1] - row.reach], far = Math.hypot(...want), spot = [at[0] + want[0] / T, at[1] + want[1] / T],
            cost = far + Math.abs(dx) / 2;   // the thing ahead of it before its neighbor's
          if (spots.some((q) => Math.hypot(q[0] - spot[0], q[1] - spot[1]) < ROOM) || far > row.far + SHUFFLE.short || (best && best.cost <= cost)) continue;
          best = { row, side, shift: want.map((v) => Math.round(v * Math.min(1, row.far / (far || 1)))), hit: [o.x, o.y], over: Math.max(1, row.reach - tip[1] + 2), cost, spot };   // its tool is over the thing, also from behind it
        }
      }
      if (best) { spots.push(best.spot); jobs.set(key, best); return; }
      const f = faces.get(key), side = f && /w/.test(f.diag || f.dir) ? -1 : 1;
      if (f) jobs.set(key, { row: { ...base, strokes: 0 }, side, shift: [0, 0], hit: null, over: 1 });
    });
  }
  const jobOf = (at, station) => { ready(station); return jobs.get(station + ':' + at[0] + ',' + at[1]) || null; };

  /** A part of a hero's work, a unit of its own, [across, up] art px from the hero's feet and drawn over it by `over` art px.
   * @param {string} id @param {number[]} at @param {{x: number, y: number}} off @param {number[]} spot @param {number} over @param {object} more @returns {any} */
  const part = (id, at, off, [x, up], over, more) => ({ id, x: at[0] + (off.x + x) / T, y: at[1] + (off.y + over) / T, dir: 's', hop: up + over, ...more });

  /** A hero's body at one moment of its work and the tool in its hand: { draw, tool, hand }.
   * @param {any} b its body (bodyOf) @param {'up'|'hit'} body @param {number} lean @param {number} down @param {number} side
   * @param {string} id @param {string} clip @param {number} frame @param {number} deg @param {number[]} at @param {{x: number, y: number}} off @param {number} over */
  function held(b, body, lean, down, side, id, clip, frame, deg, at, off, over = 1) {
    const [x, up] = handOf(b[body], lean, down);
    return { hand: [x, up], draw: { id: b.id, frame: b[body].frame, bare: { part: b[body], lean, down, side } },
      tool: part(id, at, off, [side * x, up], deg > 90 ? -1 : over, { anim: clip, dir: side > 0 ? 'e' : 'w', frame }) };
  }

  function trade(at, clock, off, job, b) {
    const { row, side } = job, m = MOTIONS[row.moves], turn = m.ms * row.strokes + row.restMs, t = ((clock + (seedOf(at) % turn)) % turn + turn) % turn, tool = TOOLS[row.tool], units = [];
    let s = m.steps[0], since = -1;
    if (t < m.ms * row.strokes) {
      const u = t % m.ms;
      for (let k = 0, end = 0; k < m.steps.length; k++) { end += m.steps[k].ms; if (u < end) { s = m.steps[k]; break; } }
      since = u - m.lands;
    }
    const moment = momentOf(row.tool, s, b), h = held(b, s.body, s.lean, s.down, side, row.tool, 'work', tool.at.indexOf(moment), tool.angles[moment], at, off, job.over);
    units.push(h.tool);
    if (since >= 0) {
      const n = Math.floor(t / m.ms);
      if (row.sound && off.there && n % row.each === 0) cues.stroke(row.sound, at, Math.floor((clock + (seedOf(at) % turn)) / turn) * row.strokes + n, since);
      if (row.chips && since < row.chipsMs) {
        const blow = m.steps.find((q) => q.at === 'blow'), a = rad(tool.angles[momentOf(row.tool, blow, b)]), [x, up] = handOf(b[blow.body], blow.lean, blow.down);
        units.push(part(row.chips, at, off, [side * Math.round(x + tool.len * Math.cos(a)), Math.round(up + tool.len * Math.sin(a))], T / 2, { anim: 'play', age: since }));
      }
      if (row.shake && off.there && since < SHAKE_MS && job.hit) (hits = hits || {})[job.hit[0] + ',' + job.hit[1]] = since;
    }
    return { ...looks(job), draw: h.draw, units };
  }

  function fish(at, station, clock, off, side, b) {
    const s = STATION_BY_ID[station];
    const F = FISHING, bank = F.at[station], seed = seedOf(at), [lo, hi] = F.waitMs, wait = lo + (seed % (hi - lo));
    const turn = F.backMs + F.castMs + wait + F.biteMs + F.pullMs + F.flyMs + F.holdMs, on = clock + (seed % turn), t = ((on % turn) + turn) % turn;
    /* the line hangs from its hand, so its bobber is as much higher as that hand is */
    const [bx, down] = F.bob[bank], hand = handOf(b.hit), water = [side * (bx + hand[0] - HAND[0]), hand[1] - HAND[1] - down], units = [];
    let beat = 'hold', u = t;
    const during = (ms) => { if (u < ms) return true; u -= ms; return false; };
    if (s.stands.findIndex((q) => q[0] === at[0] && q[1] === at[1]) >= s.primary) beat = 'hold';   // the row behind: its rod in its hand
    else if (during(F.backMs)) beat = 'back';
    else if (during(F.castMs)) { beat = 'cast'; cues.stroke(F.sounds.cast, at, Math.floor(on / turn), u); }
    else if (during(wait)) { cues.stroke(F.sounds.splash, at, 2 * Math.floor(on / turn), u); beat = Math.floor(u / F.bobMs) % 2 ? 'dip' : 'wait'; if (u < 400) units.push(part(F.splash, at, off, water, T, { anim: 'play', age: u })); }
    else if (during(F.biteMs)) beat = 'bite';
    else if (during(F.pullMs)) beat = 'pull';
    else {
      /* up it comes, over the water and into the hand */
      const caught = (Math.floor(on / turn) * 31 + seed) % F.bootIn === 0 ? F.boot : F.fish, k = Math.min(1, u / F.flyMs), to = [side * (hand[0] + 5), hand[1] + 6];
      beat = k < 1 ? 'lift' : 'hold';
      cues.stroke(F.sounds.splash, at, 2 * Math.floor(on / turn) + 1, u);
      units.push(part(caught, at, off, [Math.round(water[0] + (to[0] - water[0]) * k), Math.round(water[1] + (to[1] - water[1]) * k + 60 * k * (1 - k))], 2, { anim: 'play', age: u < F.flyMs + 900 ? u : 0 }));
      if (u < 400) units.push(part(F.splash, at, off, water, T, { anim: 'play', age: u }));
    }
    const r = ROD[beat], h = held(b, r.body, r.lean, 0, side, F.tool, bank, RODS.indexOf(beat), r.deg, at, off);
    units.unshift(h.tool);
    return { dir: side > 0 ? 'e' : 'w', diag: null, draw: h.draw, units };
  }

  return {
    face,
    /** A hero at its trade now, its tool in its hands and `stance` its shuffle up to its work. Null where there is no tool to it: it only
        faces it. `ready`: whether the sheet of its body is in (worn-sets.js); until it is, the hero stands there as it is. */
    pose(at, station, clock, stance, now, look = '', ready = null) {
      if (!Number.isFinite(clock)) return null;
      const f = face(at, station), job = FISHING.at[station] ? null : jobOf(at, station);
      if (!f || (!job && !FISHING.at[station])) return null;
      const b = bodyOf(look), side = f.dir === 'w' ? -1 : 1, off = stance.to(job && job.shift, now), can = b && (!ready || ready(b.id));
      if (!off.there || !can) return { dir: f.dir, diag: null, units: [], draw: null, walk: off.there ? null : clock, x: at[0] + off.x / T, y: at[1] + off.y / T };   // stepping up to it, its weapon away
      /* a hand further out than most stands further back, so every tool lands in the same place */
      off.x -= side * (handOf(b.hit)[0] - HAND[0]);
      return { ...(job ? trade(at, clock, off, job, b) : fish(at, station, clock, off, side, b)), walk: null, x: at[0] + off.x / T, y: at[1] + off.y / T };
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
      if (t >= lands && r.sound) cues.stroke(r.sound, at, Math.floor((clock + seed) / r.everyMs), t - lands);
      if (t >= lands && t < lands + SHAKE_MS) (hits = hits || {})[f.aim[0] + ',' + f.aim[1]] = t - lands;
      return t < (frames.length * 1000) / clip.fps ? { anim: 'attack', age: t } : null;
    },
    /** What was struck since the last call: read once a frame, after everyone has swung. */
    struck(ear, now) { const h = hits; hits = null; cues.flush(ear, now); return h; },
  };
}
