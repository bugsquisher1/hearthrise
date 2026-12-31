// src/hunt-view/last-ultimates-fx.js - THE LAST TREES' ULTIMATE ABILITIES AS THE SCREEN SHOWS THEM (src/core/hunt/last-ultimates.js; Tyler, 2026-12-27).
// Display only. big-moves.js's rules (HM-1, HM-2) hold for the ones that strike: `passes` says when each enemy is hit, hopsOf who leaves the ground.
//
//   LF-1 TURNED TO A TOAD: a puff of green, and a toad sits where the enemy stood; its body is not drawn (`gone`) until the time is up or it falls.
//   LF-2 TWICE THE SIZE: the hero is drawn two for one (`big`, src/world/core/compose.js), its name and bar over its head; each swing shakes the ground.
//   LF-3 REFLECTION: a pane of water opens beside the mage and its reflection stands there, moving as the mage does; the spells that come again leave from it.
//   LF-4 DEAD WEIGHT: the enemy is taken on the chain, swung once round the hero, each enemy struck as it is swung past, and slammed down beside it.
//   LF-5 BATTERING RAM: the hero runs the whole line, what it passes thrown aside.
//   LF-6 STRAIGHT THROUGH: one arrow flies on from each enemy it kills to the next.
//   LF-7 SENTRY TURRET: it stands where it was put down for its whole time and shoots from there.
//   LF-8 NOT YET: the hero stands in a burning ring that runs out with the time (`Cannot Die`); a blow that would kill is death's scythe, which breaks on it (`Death Prevented`).
import { createLateLooks, rideHops, rideOf } from './late-ultimates-fx.js';
import { lastingFx } from './lasting-ultimates-fx.js';
import { PACK_PASS, packFx, packHops, spunTo } from './pack-ultimates-fx.js';
import { ABILITIES } from '../data/abilities.js';
import { STATUSES } from '../data/statuses.js';
import { BIG_MOVE_LOOK, FIRE, GRIT, blastPixels, slamPixels } from '../render/big-move-marks.js';
import { chainPixels } from '../render/reap-marks.js';
import { late } from './marks-door.js';

const boltPixels = late('boltPixels'), dustPixels = late('dustPixels'), glassPixels = late('glassPixels'), reapPixels = late('reapPixels'), standPixels = late('standPixels'), streakPixels = late('streakPixels'), toadPixels = late('toadPixels'), wardPixels = late('wardPixels');   // (loaded after the town: marks-door.js)

const TAU = Math.PI * 2, clamp = (v) => Math.max(0, Math.min(1, v)), smooth = (k) => k * k * (3 - 2 * k);
const PUFF = Object.freeze(['flame-hot', 'venom', 'venom', 'toad', 'toad-dark']), GLASS_MS = 520, BOLT_MS = 150, REAP_MS = 1200, REAP_GAP_MS = 1100;
/* how far beside the mage its reflection stands, tiles */
const BESIDE = 1.05;
/* one swing (LF-4), shares of its time: the enemy comes in, goes round, comes down; how far out and how high it is swung, tiles and art px */
const SWING = Object.freeze({ in: 0.2, down: 0.84, r: 1.7, flat: 0.72, up: 16, top: 40 });
/* what a ram throws aside (LF-5): tiles, art px, ms */
const ASIDE = Object.freeze({ far: 0.8, up: 18, airMs: 280, stayMs: 900, backMs: 420 });

const placed = (foes, place) => foes.map((t) => ({ t, p: place(t) })).filter((f) => f.p);
const off = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
/* the way the enemy at `t` ms of the swing stands from the hero: its angle past `a0` */
const roundAt = (k) => TAU * smooth(clamp((k - SWING.in) / (SWING.down - SWING.in)));
/** WHEN EACH ENEMY IS STRUCK: [{ t, out, back }], ms after the cast (big-moves.js PASS). `aim` is who the cast was at. */
export const LAST_PASS = Object.freeze({
  ...PACK_PASS,
  slam: (foes, by, place, ms, aim) => {
    const a = place(aim), a0 = a ? Math.atan2(a.y - by.y, a.x - by.x) : 0;
    return placed(foes, place).map(({ t, p }) => {
      if (t === aim) return { t, out: ms, back: ms };
      const turn = (((Math.atan2(p.y - by.y, p.x - by.x) - a0) % TAU) + TAU) % TAU;
      let k = SWING.in; while (k < SWING.down && roundAt(k) < turn) k += 0.01;
      return { t, out: Math.round(ms * k), back: Math.round(ms * k) };
    });
  },
  ride: (foes, _by, place, ms) => rideOf(foes, place, ms),
  ram: (foes, by, place, ms) => { const row = placed(foes, place), far = Math.max(...row.map((f) => off(f.p, by)), 0) + 1; return row.map(({ t, p }) => { const out = Math.round(ms * 0.9 * (off(p, by) / far)); return { t, out, back: out }; }); },
  pierce: (foes, by, place, ms) => {
    const row = placed(foes, place), legs = row.map((f, i) => off(f.p, i ? row[i - 1].p : by)), all = legs.reduce((n, d) => n + d, 0) || 1;
    let run = 0;
    return row.map(({ t }, i) => { run += legs[i]; const out = Math.round((ms * run) / all); return { t, out, back: out }; });
  },
});

/* where the enemy on the chain is drawn at `t` ms, from the hero at `h`; `from`: where it was taken, `to`: where it comes down */
function swungAt(t, ms, h, from, to) {
  const k = clamp(t / ms), a0 = Math.atan2(from.y - h.y, from.x - h.x), a = a0 + roundAt(k), on = { x: h.x + Math.cos(a) * SWING.r, y: h.y + Math.sin(a) * SWING.r * SWING.flat };
  if (k < SWING.in) { const q = smooth(k / SWING.in); return { x: from.x + (on.x - from.x) * q, y: from.y + (on.y - from.y) * q, up: SWING.up * q }; }
  if (k < SWING.down) return { ...on, up: SWING.up };
  const q = (k - SWING.down) / (1 - SWING.down);
  return { x: on.x + (to.x - on.x) * q, y: on.y + (to.y - on.y) * q, up: (SWING.up + (SWING.top - SWING.up) * Math.sin(Math.min(1, q * 1.6) * Math.PI * 0.62)) * (1 - q ** 3) };
}
const swings = (ev) => ev.how === 'slam' && ev.passes && ev.passes.length > 0;
/** Who leaves the ground in one of these (big-moves.js hopsOf), or null when the cast is none of them. */
export function lastHops(ev, start, spot) {
  if (ev.how === 'slam') {
    const h = spot(ev.u, start), from = spot(ev.t, start), to = spot(ev.t, start + ev.loop);
    if (!h || !from || !to || !swings(ev) || (off(from, to) < 0.1 && off(from, h) > 1.6)) return [];   // (a boss stays where it stands)
    const at = (t) => swungAt(t, ev.loop, spot(ev.u, start + t) || h, from, to);
    return [[ev.t, { at: start, ms: ev.loop, path: (t) => { const p = at(t), s = spot(ev.t, start + t) || to; return t < 0 || t >= ev.loop ? { x: 0, y: 0 } : { x: p.x - s.x, y: p.y - s.y }; }, rise: (t) => (t < 0 || t >= ev.loop ? 0 : Math.round(at(t).up)) }],
      ...ev.passes.filter((p) => p.shoved && p.t !== ev.t).map((p) => [p.t, { at: start + p.out, ms: ABILITIES.dead_weight.slams.knocksMs, lies: true, rise: (t) => (t > 0 && t < ASIDE.airMs ? Math.round(Math.sin((t / ASIDE.airMs) * Math.PI) * ASIDE.up) : 0) }])];
  }
  if (ev.how === 'ram') {
    const by = spot(ev.u, start), end = spot(ev.u, start + ev.loop);
    if (!by || !end || !ev.passes) return [];
    const d = off(by, end) || 1, nx = -(end.y - by.y) / d, ny = (end.x - by.x) / d;
    return ev.passes.filter((p) => p.shoved).flatMap((p, i) => {
      const at = spot(p.t, start + p.out); if (!at) return [];
      const lean = (at.x - by.x) * nx + (at.y - by.y) * ny, side = Math.abs(lean) > 0.2 ? Math.sign(lean) : i % 2 ? 1 : -1;
      return [[p.t, { at: start + p.out, push: { x: nx * side * ASIDE.far, y: ny * side * ASIDE.far }, ms: ASIDE.airMs + ASIDE.stayMs + ASIDE.backMs, up: ASIDE.up, airMs: ASIDE.airMs, stayMs: ASIDE.stayMs }]];
    });
  }
  if (ev.how === 'ride') return rideHops(ev, start, spot);
  return ev.how === 'pierce' ? [] : packHops(ev, start);
}

/** What a hunt's scene keeps of these: who is a toad, twice its size or reflected, and where a crossbow stands. One a scene. */
export function createLooks() {
  /** status -> unit -> { from, to, side?, x?, y?, shot?, flip? } */
  const on = { toad: new Map(), giant: new Map(), reflected: new Map(), sentry_turret: new Map(), aloft: new Map() }, echoes = new Map(), kept = new Map(), late = createLateLooks();
  const held = (s, u, now) => { const h = on[s].get(u); return h && now >= h.from && now < h.to ? h : null; };

  /** Take event `ev`, playing at client time `start`, and answer what it draws: a list for the scene's effects. */
  function play(ev, start, spot) {
    const by = ev.u, goes = lastingFx(ev, start, spot), more = goes || late.play(ev, start, spot).concat(packFx(ev, start, spot));
    if (goes || more.length) return more;
    if (ev.type === 'cast' && ev.echo) echoes.set(ev.u, ev.atMs);
    if ((ev.type === 'status_off') && Object.hasOwn(on, ev.status)) { const h = on[ev.status].get(ev.t); if (h) h.to = Math.min(h.to, start); return []; }
    if (ev.type === 'status_on' && Object.hasOwn(on, ev.status)) {
      const ms = STATUSES[ev.status].durationMs, at = spot(ev.t, start), book = on[ev.status], h = { from: start, to: start + ms, side: 1, x: at ? at.x : 0, y: at ? at.y : 0, shot: -Infinity, flip: false };
      if (book.size > 64) for (const [u, o] of book) if (o.to < start) book.delete(u);
      book.set(ev.t, h);
      if (!at || ev.status === 'aloft') return [];
      const puff = (when, size, tones) => ({ start: when, life: BIG_MOVE_LOOK.blastMs, lift: 0.4, by, x: at.x, y: at.y, paint: ([x, y], age, alpha) => blastPixels(x, y, age, tones, alpha, size) });
      if (ev.status === 'toad') { const foe = Number.isInteger(ev.u) && spot(ev.u, start); h.flip = !!foe && foe.x < at.x; return [puff(start, 0.55, PUFF), { start, life: ms, lift: 0, by, follow: ev.t, ends: ev.t, solo: 'toad:' + ev.t, paint: ([x, y], age, alpha) => (start + age < h.to ? toadPixels(x, y, age, ms, h.flip, alpha) : []) }]; }
      if (ev.status === 'giant') return [{ start, life: BIG_MOVE_LOOK.slamMs, lift: 0, by, x: at.x, y: at.y, paint: ([x, y], age, alpha) => slamPixels(x, y, age, alpha, 1.3) }, puff(start, 0.7, GRIT)];
      if (ev.status === 'reflected') return [{ start, life: GLASS_MS, lift: 0, by, x: at.x + BESIDE, y: at.y, paint: ([x, y], age, alpha) => glassPixels(x, y, age, GLASS_MS, alpha) },
        { start: start + ms - GLASS_MS / 2, life: GLASS_MS, lift: 0, by, follow: ev.t, ends: ev.t, paint: (_, age, alpha, mid) => { const p = spot(ev.t, start + ms - GLASS_MS / 2 + age); return p ? glassPixels(...mid(p.x + BESIDE, p.y), age, GLASS_MS, alpha) : []; } }];
      return [{ start, life: ms, lift: 0, by, x: at.x, y: at.y, solo: 'xbow:' + ev.t, paint: ([x, y], age, alpha) => standPixels(x, y, age, ms, start + age - h.shot, h.flip, alpha) }];
    }
    if (ev.type === 'status_on' && ev.status === 'not_yet') {
      const ms = STATUSES.not_yet.durationMs, at = spot(ev.t, start);
      return at ? [{ start, life: BIG_MOVE_LOOK.blastMs, lift: 0.5, by, x: at.x, y: at.y, paint: ([x, y], age, alpha) => blastPixels(x, y, age, FIRE, alpha, 0.8) },
        { start, life: ms, lift: 0, by, follow: ev.t, ends: ev.t, solo: 'notyet:' + ev.t, paint: ([x, y], age, alpha) => wardPixels(x, y, age, ms, start + age - (kept.has(ev.t) ? kept.get(ev.t) : -Infinity), alpha) }] : [];
    }
    if (ev.type === 'dmg' && ev.saved === 'not_yet' && !(start - kept.get(ev.t) < REAP_GAP_MS && start >= kept.get(ev.t))) {
      kept.set(ev.t, start);
      return [{ start, life: REAP_MS, lift: 0, by: ev.t, follow: ev.t, solo: 'reap:' + ev.t, paint: ([x, y], age, alpha) => reapPixels(x, y, age / REAP_MS, alpha) }];
    }
    if (ev.type === 'dmg' && ev.ability === 'sentry_turret') {
      const h = on.sentry_turret.get(ev.u), to = spot(ev.t, start);
      if (!h || !to) return [];
      h.shot = start; h.flip = to.x < h.x;
      return [{ start: start - BOLT_MS, life: BOLT_MS, lift: 0.45, by, x: h.x, y: h.y, paint: (_, age, alpha, mid) => boltPixels(Array.from({ length: 12 }, (_x, i) => clamp((age - i * 5) / BOLT_MS)).map((k) => mid(h.x + (to.x - h.x) * k, h.y + (to.y - h.y) * k)), alpha) }];
    }
    if (ev.type === 'dmg' && ev.ability === 'basic' && !ev.follow && !ev.dot && held('giant', ev.u, start)) {
      const at = spot(ev.t, start);
      return at ? [{ start, life: BIG_MOVE_LOOK.slamMs, lift: 0, by, x: at.x, y: at.y, solo: 'giant:' + ev.u, paint: ([x, y], age, alpha) => slamPixels(x, y, age, alpha, 0.8) }] : [];
    }
    if (ev.type !== 'cast' || !ev.passes || !ev.passes.length) return [];
    const from = spot(ev.u, start);
    if (!from) return [];
    if (ev.how === 'slam') {
      const was = spot(ev.t, start), to = spot(ev.t, start + ev.loop);
      if (!was || !to) return [];
      const still = off(was, to) < 0.1 && off(was, from) > 1.6;
      return [{ start, life: ev.loop, lift: 0.6, by, x: from.x, y: from.y, paint: (_, age, alpha, mid) => { const h = spot(ev.u, start + age) || from, p = still ? { ...was, up: 0 } : swungAt(age, ev.loop, h, was, to), end = mid(p.x, p.y); return chainPixels(...mid(h.x, h.y), end[0], end[1] - p.up, 0, alpha); } },
        ...ev.passes.filter((p) => p.t !== ev.t).flatMap((p) => { const at = spot(p.t, start + p.out); return at ? [{ start: start + p.out, life: 360, lift: 0.4, by, x: at.x, y: at.y, paint: ([x, y], age, alpha) => dustPixels(x, y, age / 360, from.x - at.x, from.y - at.y, alpha) }] : []; }),
        { start: start + ev.loop, life: BIG_MOVE_LOOK.slamMs, lift: 0, by, x: to.x, y: to.y, paint: ([x, y], age, alpha) => slamPixels(x, y, age, alpha, 1.25) },
        { start: start + ev.loop, life: BIG_MOVE_LOOK.blastMs, lift: 0.3, by, x: to.x, y: to.y, paint: ([x, y], age, alpha) => blastPixels(x, y, age, GRIT, alpha, 0.85) }];
    }
    if (ev.how === 'ram') {
      const end = spot(ev.u, start + ev.loop) || from, dx = end.x - from.x, dy = end.y - from.y;
      return [...Array.from({ length: 7 }, (_x, i) => { const when = start + (ev.loop * i) / 7, p = spot(ev.u, when) || from; return { start: when, life: 420, lift: 0, by, x: p.x, y: p.y, paint: ([x, y], age, alpha) => dustPixels(x, y, age / 420, dx, dy, alpha) }; }),
        ...ev.passes.flatMap((p) => { const at = spot(p.t, start + p.out); return at ? [{ start: start + p.out, life: BIG_MOVE_LOOK.slamMs, lift: 0, by, x: at.x, y: at.y, paint: ([x, y], age, alpha) => slamPixels(x, y, age, alpha, 0.6) }] : []; })];
    }
    if (ev.how === 'pierce') {
      const legs = [], stops = ev.passes.map((p) => ({ ...p, p: spot(p.t, start + p.out) })).filter((p) => p.p);
      stops.forEach((s, i) => { const a = i ? stops[i - 1].p : from, t0 = i ? stops[i - 1].out : 0, life = Math.max(40, s.out - t0); legs.push({ start: start + t0, life, lift: 0.6, by, x: a.x, y: a.y, paint: (_, age, alpha, mid) => { const k = age / life; return streakPixels(...mid(a.x, a.y), ...mid(a.x + (s.p.x - a.x) * k, a.y + (s.p.y - a.y) * k), alpha); } });
        legs.push({ start: start + s.out, life: BIG_MOVE_LOOK.blastMs, lift: 0.5, by, x: s.p.x, y: s.p.y, paint: ([x, y], age, alpha) => blastPixels(x, y, age, GRIT, alpha, i ? 0.35 : 0.5) }); });
      return legs;
    }
    return [];
  }

  return {
    play,
    /** Whether blow `ev`, played at `start`, would have killed a hero that cannot fall and is one shown: one in REAP_GAP_MS, however many land. */
    keeps(ev, start) { return ev.saved === 'not_yet' && kept.get(ev.t) === start; },
    /** Where the blow of `ev` leaves from: beside its mage when it is the reflection's, else null. */
    handOf(ev, p) { return p && echoes.get(ev.u) === (ev.hitMs === undefined ? ev.atMs : ev.hitMs) ? { x: p.x + BESIDE, y: p.y } : null; },
    /** Write what unit `u`'s drawing `d` wears at `now`: `gone` (a toad sits there), `big` (two for one). */
    dress(d, u, now, frames) { if (d.under) return; late.hack(d, u, now, frames); if (held('toad', u, now)) d.gone = true; if (held('giant', u, now)) d.big = true; const up = held('aloft', u, now); if (up) { d.dir = spunTo(u, now - up.from); d.diag = null; d.anim = 'idle'; d.frame = 0; } },
    /** The reflections of the heroes among `drawn` at `now`: the hero's own drawing a step aside, in the water's colors, nobody's name on it. */
    twins(drawn, now, isHero, frames) {
      return late.copies(drawn, now, isHero, frames).concat(drawn.flatMap((d) => { const h = d && !d.under ? held('reflected', d.unit, now) : null; return h && now - h.from > GLASS_MS * 0.4 && h.to - now > GLASS_MS * 0.25 ? [{ id: d.id, x: d.x + BESIDE, y: d.y, anim: d.anim, dir: d.dir, diag: d.diag, frame: d.frame, alpha: 0.8 * d.alpha, grey: 0, under: false, pour: 'smoke_marsh', ...(d.hop ? { hop: d.hop } : {}) }] : []; }));
    },
  };
}
