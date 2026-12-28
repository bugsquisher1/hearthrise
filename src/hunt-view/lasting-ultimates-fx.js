// src/hunt-view/lasting-ultimates-fx.js - THE ULTIMATE ABILITIES THAT GO ON AFTER THE CAST AS THE SCREEN SHOWS THEM (src/core/hunt/lasting-ultimates.js; Tyler, 2026-12-28).
// Pure, display only, called by big-moves.js, whose rules hold here.
//
//   LA-1 HAMMERFALL: the landing breaks the ground open, and it lies there broken for as long as it slows what stands on it.
//   LA-2 LET IT FLY: both axes circle the hero, across from each other, out of the hands as it throws and back into them as the time ends; a clang where one passes an enemy.
//   LA-3 SHORT FUSE: an arrow flies to each enemy, stands in it with its end burning, quicker as its time runs out, and goes off where that enemy is by then.
//   LA-4 LIVING FLAME: a coal flies to the first ones, and the hero stands in fire for as long as its spells spread it.
//   (BREAKING WAVE is HM-6: the wave runs out and each enemy is carried off as it passes.)
import { ABILITIES } from '../data/abilities.js';
import { STATUSES } from '../data/statuses.js';
import { BIG_MOVE_LOOK, FIRE, GRIT, axePixels, blastPixels, clangPixels, javelinPixels, slamPixels } from '../render/big-move-marks.js';
import { crackPixels, mantlePixels, wickPixels } from '../render/lasting-ultimate-marks.js';
import { coalPixels, lickPixels } from '../render/ultimate-marks.js';

const TAU = Math.PI * 2, clamp = (v) => Math.max(0, Math.min(1, v)), smooth = (k) => k * k * (3 - 2 * k);
/* the axes (LA-2): how far out they circle, tiles, how flat, one turn, and the way out and home, ms */
const CIRCLE = Object.freeze({ r: 1.7, flat: 0.72, turnMs: 760, outMs: 240, homeMs: 260, tail: 9, stepMs: 13 });
/* an arrow's flight, ms, and how far it stands out of what it struck, art px */
const ARROW = Object.freeze({ flyMs: 190, long: 26 }), COAL = Object.freeze({ each: 11, n: 12, up: 0.7 });

/** Where axe `side` of a hero that stands at `p` is, `age` ms into `ms` of its flight. */
export function circleAt(p, side, age, ms) {
  const far = smooth(clamp(age / CIRCLE.outMs)) * smooth(clamp((ms - age) / CIRCLE.homeMs)), a = (age / CIRCLE.turnMs) * TAU + side * Math.PI;
  return { x: p.x + Math.cos(a) * CIRCLE.r * far, y: p.y + Math.sin(a) * CIRCLE.r * CIRCLE.flat * far };
}

/** What the landing of a leap `ev` at `at` leaves on the ground, from `start`, its landing. */
export function brokenGround(ev, start, at) {
  const s = STATUSES[(ABILITIES[ev.ability] || {}).patch];
  return s ? [{ start, life: s.durationMs, lift: 0, by: ev.u, x: at.x, y: at.y, solo: 'broken:' + ev.u, paint: ([x, y], age, alpha, mid) => crackPixels(x, y, mid(at.x + s.ground.r + 0.4, at.y)[0] - x, age, s.durationMs, alpha) },
    { start, life: BIG_MOVE_LOOK.blastMs, lift: 0.2, by: ev.u, x: at.x, y: at.y, paint: ([x, y], age, alpha) => blastPixels(x, y, age, GRIT, alpha, 1) }] : [];
}

/** What one event of these draws, or null when it is none of theirs. */
export function lastingFx(ev, start, spot) {
  const by = ev.u;
  if (ev.type === 'status_on' && ev.status === 'axes_aloft') {
    const ms = STATUSES.axes_aloft.durationMs, was = spot(ev.t, start);
    return !was ? [] : [0, 1].map((side) => ({ start, life: ms, lift: 0.6, by, follow: ev.t, ends: ev.t, solo: 'aloft' + side + ':' + ev.t, paint: (_, age, alpha, mid) => {
      const trail = [];
      for (let i = 0; i < CIRCLE.tail; i++) { const t = age - i * CIRCLE.stepMs, p = t >= 0 && circleAt(spot(ev.t, start + t) || was, side, t, ms); if (p) trail.push(mid(p.x, p.y)); }
      return trail.length ? axePixels(trail, age, side, alpha) : [];
    } }));
  }
  if (ev.type === 'dmg' && ev.ability === 'let_fly') {
    const at = spot(ev.t, start);
    return at ? [{ start, life: 260, lift: 0.7, by, x: at.x, y: at.y, paint: ([x, y], age, alpha) => clangPixels(x, y, age / 260, alpha) }] : [];
  }
  if (ev.type === 'status_on' && ev.status === 'fused') {
    const from = spot(by, start), at = spot(ev.t, start), ms = STATUSES.fused.burstsMs;
    if (!from || !at) return [];
    const lean = Math.atan2(at.y - from.y, at.x - from.x);
    return [{ start, life: ARROW.flyMs, lift: 0.7, by, x: from.x, y: from.y, paint: (_, age, alpha, mid) => { const to = spot(ev.t, start + age) || at, k = age / ARROW.flyMs, a = mid(from.x, from.y), b = mid(to.x, to.y); return javelinPixels(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, Math.atan2(b[1] - a[1], b[0] - a[0]), -1, Math.min(ARROW.long, 18 + Math.hypot(b[0] - a[0], b[1] - a[1]) * k), alpha); } },
      { start: start + ARROW.flyMs, life: ms - ARROW.flyMs, lift: 0.7, by, follow: ev.t, ends: ev.t, solo: 'fuse:' + ev.t, paint: ([x, y], age, alpha) => javelinPixels(x, y, lean + Math.sin(age / 40) * 0.1 * Math.max(0, 1 - age / 240), 0, ARROW.long, alpha)
        .concat(wickPixels(x - Math.cos(lean) * 19, y - Math.sin(lean) * 19, age, ms - ARROW.flyMs, alpha)) }];
  }
  if (ev.type === 'status_off' && ev.status === 'fused') {
    const at = spot(ev.t, start);
    return at ? [{ start, life: BIG_MOVE_LOOK.blastMs, lift: 0.4, by, x: at.x, y: at.y, paint: ([x, y], age, alpha) => blastPixels(x, y, age, FIRE, alpha, 0.8) },
      { start, life: BIG_MOVE_LOOK.slamMs, lift: 0, by, x: at.x, y: at.y, paint: ([x, y], age, alpha) => slamPixels(x, y, age, alpha, 0.7) }] : [];
  }
  if (ev.type === 'status_on' && ev.status === 'ablaze') {
    const ms = STATUSES.ablaze.durationMs, at = spot(ev.t, start);
    return at ? [{ start, life: BIG_MOVE_LOOK.blastMs, lift: 0.4, by, x: at.x, y: at.y, paint: ([x, y], age, alpha) => blastPixels(x, y, age, FIRE, alpha, 0.7) },
      { start, life: ms, lift: 0, by, follow: ev.t, ends: ev.t, solo: 'ablaze:' + ev.t, paint: ([x, y], age, alpha) => mantlePixels(x, y, age, ms, alpha).concat(lickPixels(x, y + 2, age, ms, alpha)) }] : [];
  }
  if (ev.type === 'cast' && ev.how === 'blaze') {
    const from = spot(by, start), at = spot(ev.t, start + ev.loop);
    return !from || !at ? [] : [{ start, life: ev.loop, lift: 0.8, by, x: from.x, y: from.y, paint: (_, age, alpha, mid) => {
      const trail = [];
      for (let i = 0; i < COAL.n; i++) { const k = (age - i * COAL.each) / ev.loop; if (k >= 0) trail.push(mid(from.x + (at.x - from.x) * k, from.y + (at.y - from.y) * k - Math.sin(k * Math.PI) * COAL.up)); }
      return trail.length ? coalPixels(trail, alpha) : [];
    } }, { start: start + ev.loop, life: BIG_MOVE_LOOK.blastMs, lift: 0.4, by, x: at.x, y: at.y, paint: ([x, y], age, alpha) => blastPixels(x, y, age, FIRE, alpha, 0.95) }];
  }
  return null;
}
