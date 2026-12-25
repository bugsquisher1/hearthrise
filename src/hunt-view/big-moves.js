// src/hunt-view/big-moves.js - A LEAP AND A GATHER AS THE SCREEN TIMES THEM (src/core/hunt/big-moves.js; 2026-12-25). Pure, display only.
//
// The engine settles either in one instant: the hero is there, the monsters are bunched, the blow has landed. Drawn so, neither can be seen. So
//   HM-1 THE BLOW WAITS: what a leap or a gather's cast did (its numbers, kills, Stuns, loot) is drawn when it lands on screen, `holdMs` after its
//        cast. Each held event keeps the engine's own instant (`hitMs`), which the timeline keeps its HP by (timeline.js T18).
//   HM-2 THE BODIES MOVE IN IT: the leaping hero slides over the whole flight, up and down (hopOf); a gathered monster waits for the Fireball to
//        arrive (`waitMs`), then slides in before it goes off. Every monster the fire holds is
//        drawn off the ground and carried round it, wherever it stood, and thrown back out onto its own tile as it goes off (heldAt, hopOf).
//   HM-4 THROWN AXES (the Axes' Let Fly): each foe is struck as an axe passes it, once going out and once coming back (throwOf), so the axe is drawn
//        through the very spot each number rises from.
//   HM-3 A FIREBALL SWINGS ONCE: a gather's blow comes from the fire, not from the mage, so its events (`burst`) wind up no second cast.
import { GATHER_MOTION } from '../data/world/motion.js';
import { BIG_MOVE_LOOK, FIRE, HAIL, axePixels, blastPixels, orbPixels, shadePixels, slamPixels } from '../render/big-move-marks.js';

const { flyMs, slideMs, riseMs, boomMs, outMs, up, wide, deep, turn } = GATHER_MOTION, HOP_PX = 34, TAU = Math.PI * 2;

/** How long the blow of cast event `ev` waits for its landing on screen, ms (0: it lands as it is cast). */
export const holdMs = (ev) => (ev.type !== 'cast' || ev.plain ? 0 : ev.leap ? ev.leap : ev.loop ? ev.loop : ev.gather ? boomMs : 0);

/** HM-1: each event a leap or a gather in `events` caused, moved in place to the instant it lands on screen: the run of events after the cast at its
    own instant, up to the next unit's act. A gather that lifts nobody (a boss alone, a pack another fire has just thrown) is `plain`: the ordinary
    Fireball, at once, with no fire turning over monsters that stand still. */
export function holdBlows(events, place) {
  for (let i = 0; i < events.length; i++) {
    const c = events[i], wait = holdMs(c), lifts = [], held = [];
    if (!wait || c.passes) continue;
    if (c.loop) { throwBlows(events, i, place); continue; }
    for (let j = i + 1; j < events.length; j++) {
      const e = events[j];
      if (e.atMs !== c.atMs || e.type === 'cast' || ((e.type === 'dmg' || e.type === 'miss' || e.type === 'eat' || e.type === 'drink' || e.type === 'target' || e.type === 'spell') && e.u !== c.u)) break;
      if (c.gather && e.type === 'status_on' && e.status === 'stunned') lifts.push(e.t);
      if (e.hitMs === undefined) held.push(j);
    }
    if (c.gather && !lifts.length && !c.lifts && held.length) { events[i] = Object.assign({}, c, { plain: true }); continue; }   // (a cast already timed has no run left at its instant)
    for (const j of held) {
      const e = events[j];
      events[j] = Object.assign({}, e, { atMs: e.atMs + wait, hitMs: e.atMs }, c.gather ? { burst: true } : null);
    }
    if (lifts.length && !c.lifts) events[i] = Object.assign({}, c, { lifts });
  }
}

/* the events the cast events[i] caused: the run after it at its own instant, up to another unit's act */
function runOf(events, i) {
  const c = events[i], out = [];
  for (let j = i + 1; j < events.length; j++) {
    const e = events[j];
    if (e.atMs !== c.atMs || e.type === 'cast' || (e.u !== c.u && /^(dmg|miss|eat|drink|target|spell)$/.test(e.type))) break;
    if (e.hitMs === undefined) out.push(j);
  }
  return out;
}

/** WHEN EACH FOE IS PASSED (HM-4): `foes`, unit ids, split down the middle of what the thrower at `by` faces, one half an axe, each from the middle out.
    Answers [{ t, side, out, back }], ms after the throw. */
export function throwOf(foes, by, place, ms) {
  const at = foes.map((t) => ({ t, p: place(t) })).filter((f) => f.p).map((f) => ({ t: f.t, x: f.p.x - by.x, y: f.p.y - by.y }));
  const a0 = Math.atan2(at.reduce((n, f) => n + f.y, 0), at.reduce((n, f) => n + f.x, 0)), off = (f) => { const a = Math.atan2(f.y, f.x) - a0; return Math.atan2(Math.sin(a), Math.cos(a)); };
  const row = at.map((f) => ({ t: f.t, a: off(f) })).sort((p, q) => p.a - q.a || p.t - q.t), half = Math.ceil(row.length / 2);
  return [row.slice(0, half).reverse(), row.slice(half)].flatMap((side, s) => side.map(({ t }, i) => {
    const k = side.length > 1 ? i / (side.length - 1) : 0.5;
    return { t, side: s, out: Math.round(ms * (0.14 + 0.28 * k)), back: Math.round(ms * (0.88 - 0.28 * k)) };
  }));
}

function throwBlows(events, i, place) {
  const c = events[i], run = runOf(events, i), struck = (e) => e.type === 'dmg' || e.type === 'miss';
  const foes = [...new Set(run.map((j) => events[j]).filter(struck).map((e) => e.t))], by = place && place(c.u);
  if (!by || !foes.length) { events[i] = Object.assign({}, c, { plain: true }); return; }
  const passes = throwOf(foes, by, place, c.loop), when = new Map(passes.map((p) => [p.t, p])), n = new Map();
  let wait = 0;
  for (const j of run) {
    const e = events[j], p = when.get(e.t);
    if (p) { if (struck(e)) n.set(e.t, (n.get(e.t) || 0) + 1); wait = n.get(e.t) > 1 ? p.back : p.out; }
    events[j] = Object.assign({}, e, { atMs: e.atMs + wait, hitMs: e.atMs, burst: true });
  }
  events[i] = Object.assign({}, c, { passes });
}

/** Where axe `side` of the throw `ev` is at `age` ms: from the hero's hand (`by`) through every foe it passes, round past the last, and back. Null for an
    axe with nobody to pass. `at(t, ms)`: where unit t is drawn then. */
export function axeAt(ev, side, age, by, at) {
  const mine = ev.passes.filter((p) => p.side === side).map((p) => ({ ...p, p: at(p.t, p.out) })).filter((p) => p.p);
  if (!mine.length || age < 0 || age > ev.loop) return null;
  const last = mine[mine.length - 1].p, dx = last.x - by.x, dy = last.y - by.y, d = Math.hypot(dx, dy) || 1, bend = side ? 0.8 : -0.8;
  const knots = [[0, by.x, by.y], ...mine.map((p) => [p.out, p.p.x, p.p.y]), [ev.loop / 2 + ev.loop * 0.01, last.x + (dx / d) * 0.9 - (dy / d) * bend, last.y + (dy / d) * 0.9 + (dx / d) * bend],
    ...mine.slice().reverse().map((p) => [p.back, p.p.x, p.p.y]), [ev.loop, by.x, by.y]];
  let i = 0; while (i < knots.length - 2 && knots[i + 1][0] <= age) i++;
  const [t0, x0, y0] = knots[i], [t1, x1, y1] = knots[i + 1], h = t1 - t0, k = h > 0 ? (age - t0) / h : 0;
  /* a smooth line through the knots, each knot's speed that of the line between its neighbours */
  const slope = (j, c) => { const a = knots[Math.max(0, j - 1)], b = knots[Math.min(knots.length - 1, j + 1)]; return ((b[c] - a[c]) / (b[0] - a[0])) * h; };
  const to = (p, q, c) => { const m = slope(i, c), w = slope(i + 1, c); return (2 * k ** 3 - 3 * k ** 2 + 1) * p + (k ** 3 - 2 * k ** 2 + k) * m + (3 * k ** 2 - 2 * k ** 3) * q + (k ** 3 - k ** 2) * w; };
  return { x: to(x0, x1, 1), y: to(y0, y1, 2) };
}

/** HM-2: how the steps of this batch's casts are drawn, 'unit:instant' -> { dur, wait? }: a leaping hero's flight, a gathered monster's slide. */
export function bigSteps(events) {
  const out = new Map(), lifted = new Set(events.filter((e) => e.type === 'status_on' && e.status === 'stunned').map((e) => e.u + ':' + e.atMs));
  const gathers = new Set(events.filter((e) => e.type === 'cast' && e.gather).map((e) => e.u + ':' + e.atMs).filter((k) => lifted.has(k)));
  for (const e of events) {
    if (e.type === 'cast' && e.leap) out.set(e.u + ':' + e.atMs, { dur: e.leap });
    if (e.type === 'status_on' && e.status === 'pulled' && gathers.has(e.u + ':' + e.atMs)) out.set(e.t + ':' + e.atMs, { dur: slideMs, wait: flyMs });
  }
  return out;
}

/** Who a cast played at client time `start` takes off the ground: [unit, { at: when, ms: its time in the air, by?, turn? }]. The monsters a fire
    holds (`by` its middle) share its ring evenly, each at the place (`turn`, radians) nearest the side it came from; `spot` as in bigFx. */
export function hopsOf(ev, start, spot) {
  if (ev.leap) return [[ev.u, { at: start, ms: ev.leap }]];
  const from = (ev.lifts || []).map((u) => { const p = spot(u, start) || ev.gather; return { u, a: Math.atan2(p.y - ev.gather.y, p.x - ev.gather.x) }; }).sort((p, q) => p.a - q.a || p.u - q.u);
  return from.map(({ u }, i) => [u, { at: start + flyMs, ms: boomMs - flyMs + outMs, by: ev.gather, turn: from[0].a + (i * TAU) / from.length }]);
}
/* how far a held monster is into the fire at `t` ms of its hold, 0 to 1: in slowly, held, and out as the fire goes off */
const heldBy = (hop, t) => {
  const k = t / riseMs, out = (t - (hop.ms - outMs)) / outMs;
  return t <= 0 || out >= 1 ? 0 : out > 0 ? (1 - out) ** 2 : k < 1 ? k * k * (3 - 2 * k) : 1;
};
/** Where a unit that stands on (x, y) is drawn at `now`: a held monster on its way round the fire (`hop`, hopsOf, or none). */
export function heldAt(hop, now, x, y) {
  const k = hop && hop.by ? heldBy(hop, now - hop.at) : 0;
  if (!k) return { x, y };
  const a = hop.turn + ((now - hop.at) / hop.ms) * turn * TAU;
  return { x: x + (hop.by.x + Math.cos(a) * wide - x) * k, y: y + (hop.by.y + Math.sin(a) * deep - y) * k };
}
/** How high (art px) a unit is at `now` in its last time off the ground (`hop`, or none). */
export function hopOf(hop, now) {
  const k = hop ? (now - hop.at) / hop.ms : 0;
  if (hop && hop.by) return Math.round(heldBy(hop, now - hop.at) * up);
  return k > 0 && k < 1 ? Math.round(Math.sin(k * Math.PI) * HOP_PX) : 0;
}

/** What a leap's or a gather's cast draws of its own; `spot(u, at)` is where unit `u` is drawn at client time `at`. */
export function bigFx(ev, start, spot) {
  const wait = holdMs(ev), by = ev.u;
  if (!wait) return [];
  if (ev.leap) {
    const land = spot(ev.u, start + wait);
    return [{ start, life: wait, lift: 0, by, follow: ev.u, paint: ([x, y], age, alpha) => shadePixels(x, y, Math.sin((age / wait) * Math.PI), alpha) },
      ...(land ? [{ start: start + wait, life: BIG_MOVE_LOOK.slamMs, lift: 0, by, x: land.x, y: land.y, paint: ([x, y], age, alpha) => slamPixels(x, y, age, alpha) }] : [])];
  }
  if (ev.loop) {
    const by = spot(ev.u, start), at = (t, ms) => spot(t, start + ms);
    return by && ev.passes ? [0, 1].map((side) => ({ start, life: ev.loop, lift: 0.7, by: ev.u, x: by.x, y: by.y, paint: (_, age, alpha, mid) => {
      const trail = [];
      for (let i = 0; i < 14; i++) { const p = axeAt(ev, side, age - i * 11, by, at); if (p) trail.push(mid(p.x, p.y)); }
      return trail.length ? axePixels(trail, age, side, alpha) : [];
    } })) : [];
  }
  const from = spot(ev.u, start) || ev.gather, tones = ev.ability === 'hailfall' ? HAIL : FIRE, { x, y } = ev.gather;
  return [...(ev.lifts || []).map((t) => ({ start: start + flyMs, life: wait - flyMs + outMs, lift: 0, by, follow: t, paint: ([sx, sy], age, alpha) => shadePixels(sx, sy, Math.min(1, age / riseMs), alpha) })),
    { start, life: wait, lift: 0.5, by, x, y, paint: ([cx, cy], age, alpha, mid) => orbPixels(...mid(from.x, from.y), cx, cy, age, flyMs, wait - flyMs, tones, alpha) },
    { start: start + wait, life: BIG_MOVE_LOOK.blastMs, lift: 0.4, by, x, y, paint: ([cx, cy], age, alpha) => blastPixels(cx, cy, age, tones, alpha) }];
}
