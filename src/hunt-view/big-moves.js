// src/hunt-view/big-moves.js - A LEAP AND A GATHER AS THE SCREEN TIMES THEM (src/core/hunt/big-moves.js; 2026-12-25). Pure, display only.
//
// The engine settles either in one instant: the hero is there, the monsters are bunched, the blow has landed. Drawn so, neither can be seen. So
//   HM-1 THE BLOW WAITS: what a leap or a gather's cast did (its numbers, kills, Stuns, loot) is drawn when it lands on screen, `holdMs` after its
//        cast. Each held event keeps the engine's own instant (`hitMs`), which the timeline keeps its HP by (timeline.js T18).
//   HM-2 THE BODIES MOVE IN IT: the leaping hero slides over the whole flight, up and down (hopOf); a gathered monster waits for the Fireball to
//        arrive (`waitMs`), then slides in before it goes off. Every monster the fire holds is
//        drawn off the ground and carried round it, wherever it stood, and thrown back out onto its own tile as it goes off (heldAt, hopOf).
//   HM-4 THROWN AXES (the Axes' Let It Fly): each foe is struck as an axe passes it, once going out and once coming back (throwOf), so the axe is drawn
//        through the very spot each number rises from.
//   HM-5 JAVELINS TORN BACK (Tear Loose): each stands in the foe it struck, then is pulled out and flies home, and that foe is tugged after it as its second
//        number rises (ripOf).
//   HM-6 A WAVE (Breaking Wave): it runs out over the ground from the healer, and each foe is struck, and one that was Stunned thrown back, as it passes.
//   HM-7 A LAUNCH (Bowled Over): the bolt bursts on its target and every foe round it flies away from the shooter at once, high and far, onto open ground
//        (flightOf), is struck again as it lands (flungOf), lies there a moment and gets back up.
//   HM-8 FUSES (Short Fuse): the arrows stand in what they struck and go off one after another, the nearest first (fuseOf).
//   HM-9 A RUN (Through the Ranks): the hero runs past each foe and back to its own tile, striking as it passes; the camera stays where it is (dashOf).
//   HM-10 PAGES (Loose Binding): the curses of a fallen foe fly to the one that takes them, out of its `status_on` (`from`).
//   HM-11 A THROWN SHIELD (Shield Throw): it strikes as it arrives and comes back to the hand, and one it knocked down falls away from it and lies there (tossOf).
//   HM-12 A JAVELIN THROUGH A LINE (The Old Splinter, src/core/hunt/signature-moves.js): one javelin flies on from the hand past the last foe of the line, and each foe
//        is struck, and knocked back a little, as the point goes through it (spitOf).
//   HM-13 AN ANSWER (The Gatekeeper's Answer): the javelin thrown back at whoever struck, drawn at its full length for the bolt's flight. A Last Page that falls on many
//        sends few pages to each, so the enemies stay in view.
//   HM-14 A BURSTING BODY (Sower's Regret, Hall Fire Wand): fire on each enemy the fallen one's burst strikes.
//   HM-15 A MAUL (Topple): the hero jumps where it stands, comes down on its one foe, and that foe falls away from it and lies there while it is Stunned.
//   HM-16 ALL AT ONCE (All Together): every hero that strikes with the arrow is held until it lands, so the four blows, their swings and their lights meet on one foe.
//   HM-17 GIVEN BACK (Give It Back): light gathers round the shield for each second it holds; the blow goes out from the hero over the ground (`first`, one ring a release).
//   HM-19 A TANK ON THE GROUND (a Brute's heavy hit, src/core/hunt/knockdown.js): it falls by its own death clip, lies there and gets up the same
//        way (layAt), out of its `status_on`.
//   THE NEXT FIVE ULTIMATE ABILITIES are ultimate-fx.js's (UF-1 to UF-6).
//   THE LAST TREES' are last-ultimates-fx.js's (LF-1 to LF-7).
//   HM-3 A FIREBALL SWINGS ONCE: a gather's blow comes from the fire, not from the mage, so its events (`burst`) wind up no second cast.
import { ABILITIES } from '../data/abilities.js';
import { GATHER_MOTION } from '../data/world/motion.js';
import { PROJECTILE } from '../data/hunt-vfx.js';
import { STATUSES } from '../data/statuses.js';
import { ALWAYS_ON, WAVE } from '../data/roads.js';
import { SIGNATURES } from '../data/signatures.js';
import { huntGroundOf } from '../core/hunt-ground.js';
import { walkable } from '../core/hunt/grid.js';
import { BIG_MOVE_LOOK, FIRE, GOLD, GRIT, HAIL, axePixels, blastPixels, clangPixels, gatherPixels, javelinPixels, orbPixels, pagePixels, shadePixels, shieldPixels, slamPixels, slashPixels, wavePixels } from '../render/big-move-marks.js';
import { landsAtEnd, runOf as coverRun, strikesNobody, ultimateFx } from './ultimate-fx.js';
import { LAST_PASS, lastHops } from './last-ultimates-fx.js';

const { flyMs, slideMs, riseMs, boomMs, outMs, up, wide, deep, turn } = GATHER_MOTION, HOP_PX = 34, TAU = Math.PI * 2;
/* the javelins (HM-5): out and home, ms, the tug a foe takes; the wave (HM-6): how far and how high it throws a foe, tiles and art px, and out, down and back, ms */
const RIP_LOOK = Object.freeze({ outMs: 260, eachMs: 45, homeMs: 380, tug: 0.5, tugMs: 380, up: 12 }), SHOVE = Object.freeze({ far: 1.3, up: 20, outMs: 340, stayMs: 260, backMs: 600 }),
  FLUNG = Object.freeze({ boltMs: 45, eachMs: 40, far: 2.4, up: 60, wide: 0.55, stayMs: 380, backMs: 700 }), FUSED = Object.freeze({ outMs: 190, eachMs: 45, tug: 0.3, tugMs: 260, up: 10 }), SPIT = Object.freeze({ eachMs: 62, past: 1.4, tug: 0.35, tugMs: 260, up: 6 }), FELLED = Object.freeze({ far: 0.7, up: 12, outMs: 240, stayMs: 1700, backMs: 420 }), DOWN = Object.freeze({ far: 0.6, up: 14, outMs: 260, stayMs: 1100, backMs: 320 }), PAGE = Object.freeze({ flyMs: 620, eachMs: 45, n: 8, few: 3 }), ANSWER_MS = PROJECTILE.flightMs;

/* a blow of the release (HM-17), never of a cast of its own */
const gaveBack = (e) => e.type === 'dmg' && e.ability === 'give_it_back';

/* an Ultimate by the effect that gives its ability a new form (roads.js ALWAYS_ON) */
const talentName = (k) => { const a = Object.values(ALWAYS_ON).find((x) => x.fx.some((e) => e.k === k)); return a ? a.n : ''; };
/** HM-18 A BIG MOVE GOES BY ITS OWN NAME: what stands over its hero at cast `ev`, Through the Ranks and not Cross Cut; '' for an ordinary cast, one that
    found nobody to throw at too. A Signature's javelin (`spit`) and a thrown shield keep their ability's. */
/* An Ultimate Ability's name prints gold over its hero, stays longer, and is kept before blows and later names (budgetFloats, big). */
export const isUltimate = (id) => !!(ABILITIES[id] || {}).tree;
export const bigName = (ev) => (ev.plain ? '' : ev.leap ? talentName('leap') : ev.wave ? talentName('wave') : ev.gather ? SIGNATURES.bellowsmouth_wand.name : ev.loop && ev.how && !(ABILITIES[ev.ability] || {}).tree ? talentName(ev.how) : '');   // (an Ultimate Ability has a name of its own)

/** How long the blow of cast event `ev` waits for its landing on screen, ms (0: it lands as it is cast). */
export const holdMs = (ev) => (ev.type !== 'cast' || ev.plain ? 0 : ev.leap ? ev.leap : ev.loop ? ev.loop : ev.wave ? ev.wave : ev.gather ? boomMs : 0);

/** HM-1: each event a leap or a gather in `events` caused, moved in place to the instant it lands on screen: the run of events after the cast at its
    own instant, up to the next unit's act. A gather that lifts nobody (a boss alone, a pack another fire has just thrown) is `plain`: the ordinary
    Fireball, at once, with no fire turning over monsters that stand still. */
export function holdBlows(events, place) {
  const gave = new Set();
  for (let i = 0; i < events.length; i++) {
    if (gaveBack(events[i])) { const k = events[i].u + ':' + events[i].atMs; if (!gave.has(k)) events[i] = Object.assign({}, events[i], { first: true }); gave.add(k); continue; }
    const c = events[i], wait = holdMs(c), lifts = [], held = [];
    if (!wait || c.passes || strikesNobody(c)) continue;
    if (c.loop || c.wave) { throwBlows(events, i, place); continue; }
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
    /* (HM-16: a party mate's blow at the same foe is the arrow's own) */
    if (e.atMs !== c.atMs || e.type === 'cast' || (e.u !== c.u && /^(dmg|miss|eat|drink|target|spell)$/.test(e.type) && !(c.how === 'meet' && e.t === c.t && /^(dmg|miss)$/.test(e.type)))) break;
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

/** WHEN EACH FOE'S JAVELIN LANDS AND IS TORN OUT (HM-5), the nearest first: [{ t, out, back }], ms after the throw. */
export function ripOf(foes, by, place, ms) {
  const row = foes.map((t) => ({ t, p: place(t) })).filter((f) => f.p).map((f) => ({ t: f.t, d: Math.hypot(f.p.x - by.x, f.p.y - by.y) })).sort((p, q) => p.d - q.d || p.t - q.t);
  const each = Math.min(RIP_LOOK.eachMs, 300 / row.length);
  return row.map(({ t }, i) => ({ t, out: Math.round(RIP_LOOK.outMs + i * each), back: Math.round(ms - RIP_LOOK.homeMs - 300 + i * each) }));
}
/** When the wave passes each foe (HM-6): [{ t, out }], ms after the cast; it slows as it widens. */
const reachMs = (d, ms) => ms * (1 - (1 - Math.min(1, d / WAVE.r)) ** 0.625);
export const waveAt = (age, ms) => WAVE.r * (1 - (1 - Math.min(1, age / ms)) ** 1.6);
const washOf = (foes, by, place, ms) => foes.map((t) => ({ t, p: place(t) })).filter((f) => f.p).map((f) => { const out = Math.round(reachMs(Math.hypot(f.p.x - by.x, f.p.y - by.y), ms)); return { t: f.t, out, back: out }; });

/* how far each foe stands from the hero, the nearest first */
const rowOf = (foes, by, place) => foes.map((t) => ({ t, p: place(t) })).filter((f) => f.p).map((f) => ({ t: f.t, p: f.p, d: Math.hypot(f.p.x - by.x, f.p.y - by.y) })).sort((p, q) => p.d - q.d || p.t - q.t);
/** HM-7: the bolt reaches its target `aim`, and the foes leave the ground from there out: [{ t, out, back }]. */
const flungOf = (foes, by, place, ms, aim) => {
  const c = place(aim) || by, hit = Math.hypot(c.x - by.x, c.y - by.y) * FLUNG.boltMs;
  return rowOf(foes, c, place).map(({ t, d }) => { const out = Math.round(hit + d * FLUNG.eachMs); return { t, out, back: out + ms }; });
};
/** May a thrown body be drawn at (x, y) of the ground hunt `huntId` plays on (no ground known: anywhere)? */
export const openOn = (huntId) => (x, y) => { const g = huntId ? huntGroundOf(huntId) : null; return !g || walkable(g.grid, Math.round(x), Math.round(y)); };
/** Where a launched foe that stands at `at` comes down, tiles from there: away from the shooter `by`, spread out round the burst at `c`, as far as the ground
    stays open (`open(x, y)`: may a body be drawn there).
    @param {{x: number, y: number}} at @param {{x: number, y: number}} by @param {{x: number, y: number}} c @param {(x: number, y: number) => boolean} [open] */
export function flightOf(at, by, c, open = () => true) {
  const unit = (x, y) => { const d = Math.hypot(x, y); return d > 0.01 ? [x / d, y / d] : [0, 0]; };
  const [ax, ay] = unit(at.x - by.x, at.y - by.y), [cx, cy] = unit(at.x - c.x, at.y - c.y), [ux, uy] = unit(ax + cx * FLUNG.wide, ay + cy * FLUNG.wide);
  let far = 0;
  while (far < FLUNG.far && open(at.x + ux * (far + 0.4), at.y + uy * (far + 0.4))) far += 0.4;
  far = Math.min(far, FLUNG.far);
  return { x: ux * far, y: uy * far };
}
const fuseOf = (foes, by, place, ms) => { const row = rowOf(foes, by, place), each = Math.min(140, 560 / row.length); return row.map(({ t }, i) => ({ t, out: FUSED.outMs + i * FUSED.eachMs, back: Math.round(ms - 620 + i * each) })); };
/** HM-11: out to its one foe in a little under half its time, then home: [{ t, side, out, back }]. */
const tossOf = (foes, by, place, ms) => foes.filter((t) => place(t)).map((t) => ({ t, side: 0, out: Math.round(ms * 0.42), back: ms }));
/** HM-9: the run takes the nearest foe not passed yet, and comes home the way it went: [{ t, side, out, back }]. */
export function dashOf(foes, by, place, ms) {
  const left = rowOf(foes, by, place), row = [];
  for (let at = by; left.length;) { left.sort((p, q) => Math.hypot(p.p.x - at.x, p.p.y - at.y) - Math.hypot(q.p.x - at.x, q.p.y - at.y) || p.t - q.t); const f = left.shift(); row.push(f); at = f.p; }
  return row.map(({ t }, i) => { const k = row.length > 1 ? i / (row.length - 1) : 0.5; return { t, side: 0, out: Math.round(ms * (0.16 + 0.28 * k)), back: Math.round(ms * (0.86 - 0.28 * k)) }; });
}
const spitOf = (foes, by, place) => rowOf(foes, by, place).map(({ t, d }) => { const out = Math.round(d * SPIT.eachMs); return { t, out, back: out }; });
/** HM-15, HM-16: the one foe is struck as the time runs out: [{ t, out, back }]. */
const meetOf = (foes, by, place, ms) => foes.filter((t) => place(t)).map((t) => ({ t, out: ms, back: ms }));
/* how long a shield holds back (statuses.js holding_back) */
const HELD_MS = STATUSES.holding_back.durationMs;
const PASS = { maul: meetOf, meet: meetOf, dry: landsAtEnd, pour: landsAtEnd, ...LAST_PASS, toss: tossOf, spit: spitOf, loop: throwOf, rip: ripOf, fling: flungOf, fuse: fuseOf, dash: dashOf };

function throwBlows(events, i, placeAt) {
  const c = events[i], place = placeAt && ((u) => placeAt(u, c.atMs)), run = runOf(events, i), struck = (e) => e.type === 'dmg' || e.type === 'miss';
  const foes = [...new Set(run.map((j) => events[j]).filter(struck).map((e) => e.t))], by = place && place(c.u);
  if (!by || !foes.length) { events[i] = Object.assign({}, c, { plain: true }); return; }
  const mates = c.how === 'meet' ? [...new Set(run.map((j) => events[j]).filter((e) => struck(e) && e.u !== c.u).map((e) => e.u))] : null;
  const passes = c.wave ? washOf(foes, by, place, c.wave) : (PASS[c.how] || throwOf)(foes, by, place, c.loop, c.t), when = new Map(passes.map((p) => [p.t, p])), n = new Map();
  let wait = 0;
  for (const j of run) {
    const e = events[j], p = when.get(e.t);
    if (c.wave && !p) continue;   // (the healing it rides on lands as it is cast)
    if (p && e.type === 'status_on' && e.status === 'stunned') p.shoved = true;
    if (p) { if (struck(e)) n.set(e.t, (n.get(e.t) || 0) + 1); wait = n.get(e.t) > 1 ? p.back : p.out; }
    events[j] = Object.assign({}, e, { atMs: e.atMs + wait, hitMs: e.atMs }, e.u === c.u ? { burst: true } : null);
  }
  events[i] = Object.assign({}, c, { passes }, mates ? { mates: mates } : null);
}

/** Where axe `side` of the throw `ev` is at `age` ms: from the hero's hand (`by`) through every foe it passes, round past the last, and back. Null for an
    axe with nobody to pass. `at(t, ms)`: where unit t is drawn then; `home`: where its hero stands by now, so the axe is caught by a hero who walked on. */
export function axeAt(ev, side, age, by, at, home = by) {
  const mine = ev.passes.filter((p) => p.side === side).map((p) => ({ ...p, p: at(p.t, p.out) })).filter((p) => p.p);
  if (!mine.length || age < 0 || age > ev.loop) return null;
  const last = mine[mine.length - 1].p, dx = last.x - by.x, dy = last.y - by.y, d = Math.hypot(dx, dy) || 1, bend = side ? 0.8 : -0.8;
  const knots = [[0, by.x, by.y], ...mine.map((p) => [p.out, p.p.x, p.p.y]), [ev.loop / 2 + ev.loop * 0.01, last.x + (dx / d) * 0.9 - (dy / d) * bend, last.y + (dy / d) * 0.9 + (dx / d) * bend],
    ...mine.slice().reverse().map((p) => [p.back, p.p.x, p.p.y]), [ev.loop, home.x, home.y]];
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
    if (e.type === 'cast' && (e.leap || e.how === 'ram')) out.set(e.u + ':' + e.atMs, { dur: e.leap || e.loop });
    if (e.type === 'status_on' && e.status === 'pulled' && gathers.has(e.u + ':' + e.atMs)) out.set(e.t + ':' + e.atMs, { dur: slideMs, wait: flyMs });
  }
  return out;
}

/** Who a cast played at client time `start` takes off the ground: [unit, { at: when, ms: its time in the air, by?, turn? }]. The monsters a fire
    holds (`by` its middle) share its ring evenly, each at the place (`turn`, radians) nearest the side it came from; `spot` as in bigFx. */
export function hopsOf(ev, start, spot, open) {
  if (ev.leap) return [[ev.u, { at: start, ms: ev.leap }]];
  if (ev.type === 'status_on' && ev.status === 'knocked_down') return [[ev.t, { at: start, ms: STATUSES.knocked_down.durationMs, lies: true }]];
  if (ev.how === 'dash') { const by = spot(ev.u, start); return by && ev.passes ? [[ev.u, { at: start, ms: ev.loop, path: runOver(ev, by, (t, ms) => spot(t, start + ms)) }]] : []; }
  if (ev.how === 'fling') {
    const by = spot(ev.u, start), c = spot(ev.t, start);
    return !by || !c || !ev.passes ? [] : ev.passes.filter((p) => p.shoved).flatMap((p) => {
      const at = spot(p.t, start + p.out);
      return at ? [[p.t, { at: start + p.out, push: flightOf(at, by, c, open), ms: ev.loop + FLUNG.stayMs + FLUNG.backMs, up: FLUNG.up, airMs: ev.loop, stayMs: FLUNG.stayMs }]] : [];
    });
  }
  if (ev.how === 'cover') return coverRun(ev, start, spot);
  const last = lastHops(ev, start, spot);
  if (last) return last;
  if (/^(meet|dry|pour)$/.test(ev.how || '')) return [];
  if (ev.how === 'toss' || ev.how === 'maul') {
    const by = spot(ev.u, start), { far, up: high, outMs: o, stayMs, backMs } = ev.how === 'maul' ? FELLED : DOWN;
    return !by || !ev.passes ? [] : (ev.how === 'maul' ? /** @type {any[]} */ ([[ev.u, { at: start, ms: ev.loop }]]) : []).concat(ev.passes.filter((p) => p.shoved).flatMap((p) => {
      const at = spot(p.t, start + p.out), dx = at ? at.x - by.x : 0, dy = at ? at.y - by.y : 0, d = Math.hypot(dx, dy) || 1;
      return at ? [[p.t, { at: start + p.out, push: { x: (dx / d) * far, y: (dy / d) * far }, ms: o + stayMs + backMs, up: high, airMs: o, stayMs }]] : [];
    }));
  }
  if (ev.wave || ev.how) {
    const by = spot(ev.u, start), tug = ev.how === 'rip' ? RIP_LOOK : ev.how === 'fuse' ? FUSED : ev.how === 'spit' ? SPIT : null, { far, up: high, outMs: o, stayMs, backMs } = SHOVE;
    return !by || !ev.passes || ev.how === 'loop' ? [] : ev.passes.filter((p) => tug || p.shoved).flatMap((p) => {
      const from = p.back, at = spot(p.t, start + from), dx = at ? at.x - by.x : 0, dy = at ? at.y - by.y : 0, d = Math.hypot(dx, dy) || 1, k = !tug ? far : ev.how === 'rip' ? -Math.min(tug.tug, d - 1) : tug.tug;
      return at && (k > 0 || d > 1) ? [[p.t, { at: start + from, push: { x: (dx / d) * k, y: (dy / d) * k }, ...(tug ? { ms: tug.tugMs, up: tug.up } : { ms: o + stayMs + backMs, up: high, airMs: o, stayMs }) }]] : [];
    });
  }
  const from = (ev.lifts || []).map((u) => { const p = spot(u, start) || ev.gather; return { u, a: Math.atan2(p.y - ev.gather.y, p.x - ev.gather.x) }; }).sort((p, q) => p.a - q.a || p.u - q.u);
  return from.map(({ u }, i) => [u, { at: start + flyMs, ms: boomMs - flyMs + outMs, by: ev.gather, turn: from[0].a + (i * TAU) / from.length }]);
}
/* how far a held monster is into the fire at `t` ms of its hold, 0 to 1: in slowly, held, and out as the fire goes off */
const heldBy = (hop, t) => {
  const k = t / riseMs, out = (t - (hop.ms - outMs)) / outMs;
  return t <= 0 || out >= 1 ? 0 : out > 0 ? (1 - out) ** 2 : k < 1 ? k * k * (3 - 2 * k) : 1;
};
/* how far along its push a foe is at `t` ms: a tug out and back, or thrown, down for a moment, and back on its feet and its tile */
const smooth = (k) => k * k * (3 - 2 * k);
const shovedBy = (hop, t) => {
  if (t <= 0 || t >= hop.ms) return 0;
  if (!hop.airMs) return Math.sin((t / hop.ms) * Math.PI);
  const down = t - hop.airMs - hop.stayMs;
  return t < hop.airMs ? 1 - (1 - t / hop.airMs) ** 2 : down <= 0 ? 1 : 1 - smooth(down / (hop.ms - hop.airMs - hop.stayMs));
};
/* how far off its own spot the runner is at `t` ms (HM-9) */
const runOver = (ev, by, at) => (t) => { const p = axeAt(ev, 0, t, by, at); return p ? { x: p.x - by.x, y: p.y - by.y } : { x: 0, y: 0 }; };
/** Where a unit that stands on (x, y) is drawn at `now`: a held monster on its way round the fire (`hop`, hopsOf, or none). */
export function heldAt(hop, now, x, y) {
  if (hop && hop.path) { const o = hop.path(now - hop.at); return { x: x + o.x, y: y + o.y }; }
  if (hop && hop.push) { const k = shovedBy(hop, now - hop.at); return { x: x + hop.push.x * k, y: y + hop.push.y * k }; }
  const k = hop && hop.by ? heldBy(hop, now - hop.at) : 0;
  if (!k) return { x, y };
  const a = hop.turn + ((now - hop.at) / hop.ms) * turn * TAU;
  return { x: x + (hop.by.x + Math.cos(a) * wide - x) * k, y: y + (hop.by.y + Math.sin(a) * deep - y) * k };
}
/** How far into its fall (ms) a knocked down unit is drawn at `now`, its last RISE_MS the same fall backward; null when `hop` is no knockdown or is over. */
const RISE_MS = 450;
export function layAt(hop, now) {
  const age = hop && hop.lies ? now - hop.at : -1, left = hop && hop.lies ? hop.ms - age : 0;
  return age < 0 || left <= 0 ? null : left <= RISE_MS ? Math.min(age, left) : age;
}
/** How high (art px) a unit is at `now` in its last time off the ground (`hop`, or none). */
export function hopOf(hop, now) {
  const k = hop ? (now - hop.at) / hop.ms : 0;
  if (hop && hop.by) return Math.round(heldBy(hop, now - hop.at) * up);
  if (hop && (hop.path || hop.lies)) return hop.rise ? hop.rise(now - hop.at) : 0;
  if (hop && hop.push) { const q = (now - hop.at) / (hop.airMs || hop.ms); return q > 0 && q < 1 ? Math.round(Math.sin(q * Math.PI) * hop.up) : 0; }
  return k > 0 && k < 1 ? Math.round(Math.sin(k * Math.PI) * HOP_PX) : 0;
}

/* conditions that name who gave them and are drawn by another file: no pages fly for them */
const OWN_LOOK = Object.freeze(['living_flame', 'not_yet', 'supper']);
/** What a leap's or a gather's cast draws of its own; `spot(u, at)` is where unit `u` is drawn at client time `at`. */
export function bigFx(ev, start, spot, open) {
  const own = ultimateFx(ev, start, spot);
  if (own || /^(slam|ram|pierce|ride)$/.test(ev.how || '')) return own || [];   // (those three are last-ultimates-fx.js's)
  const wait = holdMs(ev), by = ev.u;
  if (ev.type === 'dmg' && ev.ability === 'gatekeepers_answer') {
    const a = spot(ev.u, start), b = spot(ev.t, start);
    return a && b ? [{ start, life: ANSWER_MS, lift: 0.7, by, x: a.x, y: a.y, paint: (_, age, alpha, mid) => {
      const k = age / ANSWER_MS, hand = mid(a.x, a.y), tip = mid(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k);
      return javelinPixels(...tip, Math.atan2(b.y - a.y, b.x - a.x), -1, Math.hypot(tip[0] - hand[0], tip[1] - hand[1]) + 8, alpha);
    } }] : [];
  }
  if (ev.type === 'dmg' && ev.ability === 'burst') {
    const at = spot(ev.t, start);
    return at ? [{ start, life: BIG_MOVE_LOOK.blastMs, lift: 0.4, by, x: at.x, y: at.y, paint: ([x, y], age, alpha) => blastPixels(x, y, age, FIRE, alpha, 0.5) }] : [];
  }
  if (ev.type === 'status_on' && Number.isInteger(ev.from) && !OWN_LOOK.includes(ev.status)) {
    const a = spot(ev.from, start), b = spot(ev.t, start), n = ev.status === 'last_page' ? PAGE.few : PAGE.n;
    return a && b ? [{ start, life: PAGE.flyMs + n * PAGE.eachMs, lift: 0.7, by, x: a.x, y: a.y, paint: (_, age, alpha, mid) => {
      const to = spot(ev.t, start + age) || b;
      return Array.from({ length: n }, (_x, i) => {
        const k = (age - i * PAGE.eachMs) / PAGE.flyMs, s = smooth(Math.max(0, Math.min(1, k))), w = Math.sin(s * Math.PI), turn = i * 2.4;
        return k <= 0 || k >= 1 ? [] : pagePixels(...mid(a.x + (to.x - a.x) * s + Math.cos(turn) * w * 0.8, a.y + (to.y - a.y) * s - w * (0.9 + 0.3 * Math.sin(turn))), age / 80 + i, alpha);
      }).flat();
    } }] : [];
  }
  if (gaveBack(ev)) {
    const from = ev.first ? spot(ev.u, start) : null, at = spot(ev.t, start);
    return [...(from ? [{ start, life: BIG_MOVE_LOOK.slamMs, lift: 0, by, x: from.x, y: from.y, paint: ([x, y], age, alpha) => slamPixels(x, y, age, alpha, 1.5) },
      { start, life: BIG_MOVE_LOOK.blastMs, lift: 0.5, by, x: from.x, y: from.y, paint: ([x, y], age, alpha) => blastPixels(x, y, age, GOLD, alpha, 0.9) }] : []),
      ...(at ? [{ start: start + 70, life: 300, lift: 0.7, by, x: at.x, y: at.y, paint: ([x, y], age, alpha) => clangPixels(x, y, age / 300, alpha) }] : [])];
  }
  if (ev.type === 'cast' && ev.ability === 'give_it_back') return [{ start, life: HELD_MS, lift: 0.6, by, follow: ev.u, paint: ([x, y], age, alpha) => gatherPixels(x, y, age, HELD_MS, alpha) }];
  if (!wait) return [];
  if (ev.leap) {
    const land = spot(ev.u, start + wait);
    return [{ start, life: wait, lift: 0, by, follow: ev.u, paint: ([x, y], age, alpha) => shadePixels(x, y, Math.sin((age / wait) * Math.PI), alpha) },
      ...(land ? [{ start: start + wait, life: BIG_MOVE_LOOK.slamMs, lift: 0, by, x: land.x, y: land.y, paint: ([x, y], age, alpha) => slamPixels(x, y, age, alpha) }] : [])];
  }
  if (ev.wave) {
    const at = spot(ev.u, start);
    return at && ev.passes ? [{ start, life: ev.wave + BIG_MOVE_LOOK.waveOutMs, lift: 0, by, x: at.x, y: at.y, paint: ([x, y], age, alpha, mid) => wavePixels(x, y, mid(at.x + waveAt(age, ev.wave), at.y)[0] - x, age, ev.wave, alpha) }] : [];
  }
  if (ev.how === 'fling') {
    const from = spot(ev.u, start), c = spot(ev.t, start);
    if (!from || !c || !ev.passes || !ev.passes.length) return [];
    const hit = Math.min(...ev.passes.map((p) => p.out));
    return [{ start: start + hit, life: BIG_MOVE_LOOK.slamMs, lift: 0, by, x: c.x, y: c.y, paint: ([x, y], age, alpha) => slamPixels(x, y, age, alpha, 1.25) },
      { start: start + hit, life: BIG_MOVE_LOOK.blastMs, lift: 0.4, by, x: c.x, y: c.y, paint: ([x, y], age, alpha) => blastPixels(x, y, age, GRIT, alpha, 0.75) },
      ...ev.passes.filter((p) => p.shoved).flatMap((p) => {
        const at = spot(p.t, start + p.out);
        if (!at) return [];
        const to = flightOf(at, from, c, open);
        return [{ start: start + p.out, life: ev.loop, lift: 0, by, x: at.x, y: at.y, paint: (_, age, alpha, mid) => { const k = age / ev.loop, s = 1 - (1 - k) ** 2; return shadePixels(...mid(at.x + to.x * s, at.y + to.y * s), Math.sin(k * Math.PI), alpha); } },
          { start: start + p.back, life: BIG_MOVE_LOOK.slamMs, lift: 0, by, x: at.x + to.x, y: at.y + to.y, paint: ([x, y], age, alpha) => slamPixels(x, y, age, alpha, 0.55) }];
      })];
  }
  if (ev.how === 'fuse') {
    const from = spot(ev.u, start);
    return !from || !ev.passes ? [] : ev.passes.flatMap((p) => {
      const at = spot(p.t, start + p.back);
      return [{ start: start + p.out, life: p.back - p.out, lift: 0.7, by, follow: p.t, paint: ([x, y], age, alpha) => { const f = spot(p.t, start) || from; return javelinPixels(x, y, Math.atan2(f.y - from.y, f.x - from.x), 0, 26, alpha).concat(age % 160 < 90 ? pagePixels(x, y - 3, 0, alpha, true) : []); } },
        ...(at ? [{ start: start + p.back, life: BIG_MOVE_LOOK.blastMs, lift: 0.4, by, x: at.x, y: at.y, paint: ([x, y], age, alpha) => blastPixels(x, y, age, FIRE, alpha, 0.55) }] : [])];
    });
  }
  if (ev.how === 'spit') {
    const from = spot(ev.u, start), last = from && ev.passes && ev.passes[ev.passes.length - 1], end = last ? spot(last.t, start + last.out) : null;
    if (!end) return [];
    const dx = end.x - from.x, dy = end.y - from.y, d = Math.hypot(dx, dy) || 1, far = d + SPIT.past, life = Math.round(far * SPIT.eachMs);
    return [{ start, life, lift: 0.7, by, x: from.x, y: from.y, paint: (_, age, alpha, mid) => {
      const k = age / SPIT.eachMs, tip = mid(from.x + (dx / d) * k, from.y + (dy / d) * k), hand = mid(from.x, from.y);
      return k < 0.7 ? [] : javelinPixels(...tip, Math.atan2(dy, dx), -1, Math.hypot(tip[0] - hand[0], tip[1] - hand[1]) + 8, alpha * Math.min(1, (far - k) / 0.8));
    } }];
  }
  if (ev.how === 'dash') {
    const from = spot(ev.u, start), over = from && ev.passes ? runOver(ev, from, (t, ms) => spot(t, start + ms)) : null;
    return over ? [{ start, life: ev.loop, lift: 0.5, by, x: from.x, y: from.y, paint: (_, age, alpha, mid) => slashPixels(Array.from({ length: 16 }, (_x, i) => over(Math.max(0, age - i * 14))).map((o) => mid(from.x + o.x, from.y + o.y)), alpha) }] : [];
  }
  if (ev.how === 'maul') {
    const foe = ev.passes && ev.passes[0] && spot(ev.passes[0].t, start + wait);
    return !foe ? [] : [{ start, life: wait, lift: 0, by, follow: ev.u, paint: ([x, y], age, alpha) => shadePixels(x, y, Math.sin((age / wait) * Math.PI), alpha) },
      { start: start + wait, life: BIG_MOVE_LOOK.slamMs, lift: 0, by, x: foe.x, y: foe.y, paint: ([x, y], age, alpha) => slamPixels(x, y, age, alpha, 1.1) },
      { start: start + wait, life: BIG_MOVE_LOOK.blastMs, lift: 0.3, by, x: foe.x, y: foe.y, paint: ([x, y], age, alpha) => blastPixels(x, y, age, GRIT, alpha, 0.8) }];
  }
  if (ev.how === 'meet') {
    const foe = ev.passes && ev.passes[0] && spot(ev.passes[0].t, start + wait);
    return !foe ? [] : [...[ev.u, ...(ev.mates || [])].flatMap((u, i) => { const from = spot(u, start), lag = i ? wait * 0.45 : 0; return !from ? [] : [{ start: start + lag, life: wait - lag, lift: 0.7, by: u, x: from.x, y: from.y, paint: (_, age, alpha, mid) => {
      const k = (age / (wait - lag)) ** 1.6, tip = mid(from.x + (foe.x - from.x) * k, from.y + (foe.y - from.y) * k), hand = mid(from.x, from.y), far = Math.hypot(tip[0] - hand[0], tip[1] - hand[1]);
      return i ? slashPixels(Array.from({ length: 10 }, (_x, n) => { const q = Math.max(0, k - n * 0.05); return mid(from.x + (foe.x - from.x) * q, from.y + (foe.y - from.y) * q); }), alpha) : far < 6 ? [] : javelinPixels(...tip, Math.atan2(tip[1] - hand[1], tip[0] - hand[0]), -1, Math.min(far, 44), alpha);
    } }]; }),
    { start: start + wait, life: BIG_MOVE_LOOK.blastMs, lift: 0.5, by, x: foe.x, y: foe.y, paint: ([x, y], age, alpha) => blastPixels(x, y, age, GOLD, alpha, 0.6 + 0.15 * (ev.mates || []).length) }];
  }
  if (ev.how === 'toss') {
    const from = spot(ev.u, start), p = ev.passes && ev.passes[0], foe = p && spot(p.t, start + p.out);
    return from && foe ? [{ start, life: ev.loop, lift: 0.7, by, x: from.x, y: from.y, paint: (_, age, alpha, mid) => {
      const home = spot(ev.u, start + age) || from, trail = [];
      for (let i = 0; i < 9; i++) {
        const a = age - i * 12, k = a < p.out ? a / p.out : 1 - (a - p.out) / (ev.loop - p.out), bow = a < p.out ? 0 : Math.sin(k * Math.PI) * 0.5;   // (straight out, home over its own shoulder)
        if (a >= 0) trail.push(mid(home.x + (foe.x - home.x) * k, home.y + (foe.y - home.y) * k - bow));
      }
      return trail.length ? shieldPixels(trail, age, alpha) : [];
    } }, { start: start + p.out, life: 300, lift: 0.7, by, x: foe.x, y: foe.y, paint: ([x, y], age, alpha) => clangPixels(x, y, age / 300, alpha) }] : [];
  }
  if (ev.how === 'rip') {
    const from = spot(ev.u, start);
    return from && ev.passes ? ev.passes.map((p, i) => ({ start, life: p.back + RIP_LOOK.homeMs, lift: 0.7, by, x: from.x, y: from.y, paint: (_, age, alpha, mid) => {
      const foe = spot(p.t, start + Math.min(age, p.back)), home = spot(ev.u, start + age) || from, off = p.out - RIP_LOOK.outMs;
      if (!foe || age < off) return [];
      const hand = mid(home.x, home.y), mark = mid(foe.x, foe.y), far = Math.hypot(mark[0] - hand[0], mark[1] - hand[1]), k0 = Math.min(0.8, 34 / (far || 1));   // (its butt leaves the hand and comes back to it)
      const k = k0 + (1 - k0) * (age < p.out ? (age - off) / RIP_LOOK.outMs : age < p.back ? 1 : 1 - Math.min(1, (age - p.back) / RIP_LOOK.homeMs) ** 1.4), bow = (i % 2 ? 0.35 : -0.35) * Math.sin(k * Math.PI), dx = foe.x - home.x, dy = foe.y - home.y, d = Math.hypot(dx, dy) || 1;
      const quiver = age >= p.out && age < p.back ? Math.sin((age - p.out) / 45) * Math.max(0, 1 - (age - p.out) / 260) * 0.12 : 0;
      return javelinPixels(...mid(home.x + dx * k - (dy / d) * bow, home.y + dy * k + (dx / d) * bow), Math.atan2(dy, dx) + quiver, age >= p.back ? 1 : age < p.out ? -1 : 0, far, alpha);
    } })) : [];
  }
  if (ev.loop) {
    const by = spot(ev.u, start), at = (t, ms) => spot(t, start + ms);
    return by && ev.passes ? [0, 1].map((side) => ({ start, life: ev.loop, lift: 0.7, by: ev.u, x: by.x, y: by.y, paint: (_, age, alpha, mid) => {
      const trail = [], home = spot(ev.u, start + age) || by;
      for (let i = 0; i < 14; i++) { const p = axeAt(ev, side, age - i * 11, by, at, home); if (p) trail.push(mid(p.x, p.y)); }
      return trail.length ? axePixels(trail, age, side, alpha) : [];
    } })) : [];
  }
  const from = spot(ev.u, start) || ev.gather, tones = ev.ability === 'hailfall' ? HAIL : FIRE, { x, y } = ev.gather;
  return [...(ev.lifts || []).map((t) => ({ start: start + flyMs, life: wait - flyMs + outMs, lift: 0, by, follow: t, paint: ([sx, sy], age, alpha) => shadePixels(sx, sy, Math.min(1, age / riseMs), alpha) })),
    { start, life: wait, lift: 0.5, by, x, y, paint: ([cx, cy], age, alpha, mid) => orbPixels(...mid(from.x, from.y), cx, cy, age, flyMs, wait - flyMs, tones, alpha) },
    { start: start + wait, life: BIG_MOVE_LOOK.blastMs, lift: 0.4, by, x, y, paint: ([cx, cy], age, alpha) => blastPixels(cx, cy, age, tones, alpha) }];
}
