// src/hunt-view/late-ultimates-fx.js - THE LAST SEVEN TREES' ULTIMATE ABILITIES AS THE SCREEN SHOWS THEM (src/core/hunt/late-ultimates.js; Tyler, 2026-12-27).
// Display only, called by last-ultimates-fx.js, whose rules hold here.
//
//   LG-1 DON'T LET GO: the hero throws, holds on and flies with the javelin, kicks the enemy down with both feet, and is thrown back in an arc to its own spot.
//   LG-2 SCARECROW: it drops in where the enemies stand, sways while they hack at it (`hack`: their own swings, turned to it), shakes, and goes up in straw and fire.
//   LG-3 POWDER KEG: a keg on the enemy's back, its fuse as long as the time left.
//   LG-4 CROSSED OUT: two red strokes through the enemy, there until it falls.
//   LG-5 BACK FROM THE PAGE: pages fly up, and the enemy it copies (the cast's `as`) stands there again in red ink and fights as it did (`ink`: pack-ultimates.js INK).
//        A Brute's slam shakes the ground, a Caster's fire goes off among them, an Archer shoots from where it stands, and a Warder is hacked at.
//   LG-6 THROWN BACK: the javelin spins before the hero, and each thing thrown at the party goes home as a streak of fire.
//   LG-7 HARVEST SUPPER: a loaf, a mug and a cheese over the party's heads, and warmth round their feet while they are quick.
import { ABILITIES } from '../data/abilities.js';
import { STATUSES } from '../data/statuses.js';
import { INK as INK_ACTS } from '../core/hunt/pack-state.js';
import { BIG_MOVE_LOOK, FIRE, GRIT, blastPixels, slamPixels } from '../render/big-move-marks.js';
import { late } from './marks-door.js';

const streakPixels = late('streakPixels'), chaffPixels = late('chaffPixels'), crossPixels = late('crossPixels'), kegPixels = late('kegPixels'), leafPixels = late('leafPixels'), returnPixels = late('returnPixels'), spearPixels = late('spearPixels'), strawPixels = late('strawPixels'), supperPixels = late('supperPixels'), warmPixels = late('warmPixels'), wheelPixels = late('wheelPixels');   // (loaded after the town: marks-door.js)

const clamp = (v) => Math.max(0, Math.min(1, v)), smooth = (k) => k * k * (3 - 2 * k);
/* the ride (LG-1), shares of its time: there, the kick, on the way home; how high it flies there and back, art px */
const RIDE = Object.freeze({ there: 0.36, kick: 0.5, up: 12, over: 46, len: 40 });
/* how an ink copy goes to the next enemy, ms, and how far beside it it stands, tiles */
const INK = Object.freeze({ goMs: 420, beside: 0.85, pour: 'smoke_cinnabar' });
const BLOT = Object.freeze(['flame', 'blood', 'blood', 'flame-dark', 'steel-edge']);
const ARM_MS = 560, SHOT_MS = 170, RETURN_MS = 240, SUPPER_MS = 1700, LEAF_MS = 900, CHAFF_MS = 700, HACK = Object.freeze({ everyMs: 1000, armMs: 520 });

/** When the kicked enemy is struck. */
export const rideOf = (foes, place, ms) => foes.filter((t) => place(t)).map((t) => ({ t, out: Math.round(ms * RIDE.there), back: Math.round(ms * RIDE.there) }));
/* how far from its own spot the rider is at `t` ms, 0 to 1 of the way, and how high */
function rideAt(t, ms) {
  const k = clamp(t / ms);
  if (k < RIDE.there) { const q = k / RIDE.there; return { far: q * q * (1.6 - 0.6 * q), up: RIDE.up * Math.sin(Math.min(1, q * 1.4) * Math.PI * 0.5) }; }
  if (k < RIDE.kick) return { far: 1, up: RIDE.up };
  const q = (k - RIDE.kick) / (1 - RIDE.kick);
  return { far: 1 - smooth(q), up: RIDE.up * (1 - q) + Math.sin(q * Math.PI) * RIDE.over };
}
/** The rider's own flight and the fall of what it kicked (big-moves.js hopsOf). */
export function rideHops(ev, start, spot) {
  const by = spot(ev.u, start), at = spot(ev.t, start);
  if (!by || !at) return [];
  const dx = at.x - by.x, dy = at.y - by.y, d = Math.hypot(dx, dy) || 1, short = Math.max(0, d - 0.7) / d, from = start + Math.round(ev.loop * RIDE.there);
  return [[ev.u, { at: start, ms: ev.loop, path: (t) => { const p = t < 0 || t >= ev.loop ? 0 : rideAt(t, ev.loop).far * short; return { x: dx * p, y: dy * p }; }, rise: (t) => (t < 0 || t >= ev.loop ? 0 : Math.round(rideAt(t, ev.loop).up)) }],
    ...(ev.passes || []).filter((p) => p.shoved).map((p) => [p.t, { at: from, push: { x: (dx / d) * 0.9, y: (dy / d) * 0.9 }, ms: 300 + 1500 + 420, up: 20, airMs: 300, stayMs: 1500 }])];
}

/** What a scene keeps of these: where each scarecrow and ink copy stands, whose keg and whose name. */
export function createLateLooks() {
  const wheel = new Map(), ink = new Map(), seen = new Map(), lured = new Map();
  let fell = null, straw = null; const copied = new Map();
  const blast = (start, by, p, tones, size, lift = 0.4) => ({ start, life: BIG_MOVE_LOOK.blastMs, lift, by, x: p.x, y: p.y, paint: ([x, y], age, alpha) => blastPixels(x, y, age, tones, alpha, size) });
  const slam = (start, by, p, size) => ({ start, life: BIG_MOVE_LOOK.slamMs, lift: 0, by, x: p.x, y: p.y, paint: ([x, y], age, alpha) => slamPixels(x, y, age, alpha, size) });
  const on = (ev, start, ms, key, paint) => ({ start, life: ms, lift: 0, by: ev.u, follow: ev.t, ends: ev.t, solo: key + ev.t, paint });
  /* where the copy of `h` stands at `now` */
  const inkAt = (h, now) => { const q = smooth(clamp((now - h.go) / INK.goMs)); return { x: h.x0 + (h.x - h.x0) * q, y: h.y0 + (h.y - h.y0) * q }; };

  function play(ev, start, spot) {
    if (ev.type === 'cast' && ev.as !== undefined) copied.set(ev.u, { d: seen.get(ev.as) || null, k: INK_ACTS[ev.ink] || {} });
    if (ev.type === 'kill' && seen.has(ev.t)) { fell = seen.get(ev.t); return []; }
    const at = ev.t !== undefined ? spot(ev.t, start) : null;
    if (!at) return [];
    if (ev.type === 'status_on') {
      const ms = STATUSES[ev.status] ? STATUSES[ev.status].durationMs : 0;
      if (ev.status === 'keg') return [on(ev, start, STATUSES.keg.burstsMs, 'keg:', ([x, y], age, alpha) => kegPixels(x, y, age, STATUSES.keg.burstsMs, alpha))];
      if (ev.status === 'lured') { { const h = ink.get(ev.u); lured.set(ev.t, { from: start, to: start + ms, at: h && start < h.to && h.k.draws ? { x: h.x, y: h.y } : straw }); } return []; }
      if (ev.status === 'crossed') return [on(ev, start, ms, 'crossed:', ([x, y], age, alpha) => crossPixels(x, y, age, ms, alpha))];
      if (ev.status === 'thrown_back') { wheel.set(ev.t, -Infinity); return [on(ev, start, ms, 'wheel:', ([x, y], age, alpha) => wheelPixels(x, y, age, ms, start + age - (wheel.get(ev.t) || -Infinity), alpha))]; }
      if (ev.status === 'supper') return [{ ...on(ev, start, SUPPER_MS, 'supper:', ([x, y], age, alpha) => supperPixels(x, y, age, SUPPER_MS, ev.t, alpha)) }, on(ev, start, ms, 'warm:', ([x, y], age, alpha) => warmPixels(x, y, age, ms, alpha))];
      if (ev.status === 'paged') {
        const near = [...seen.values()].filter((d) => d.now >= start - 1500).sort((a, b) => Math.hypot(a.x - at.x, a.y - at.y) - Math.hypot(b.x - at.x, b.y - at.y))[0], x = at.x + 1.2, y = at.y;
        const was = copied.get(ev.t) || { d: null, k: {} };
        copied.delete(ev.t);
        ink.set(ev.t, { d: was.d || fell || near || null, k: was.k, hits: 0, from: start, to: start + ms, go: start, hit: -Infinity, flip: false, x0: x, y0: y, x, y });
        return [{ start, life: LEAF_MS, lift: 0, by: ev.t, x, y, paint: ([px, py], age, alpha) => leafPixels(px, py, age / LEAF_MS, alpha) }, { ...blast(start + ms - 60, ev.t, { x, y }, BLOT, 0.5), paint: (_, age, alpha, mid) => { const h = ink.get(ev.t), p = h ? inkAt(h, start + ms) : { x, y }; return blastPixels(...mid(p.x, p.y), age, BLOT, alpha, 0.5); } }];
      }
      return [];
    }
    if (ev.type === 'status_off') return ev.status === 'keg' ? [blast(start, ev.t, at, FIRE, 1.05, 0.5), slam(start, ev.t, at, 1.4)] : [];
    if (ev.type === 'dmg') {
      if (ev.ability === 'thrown_back') {
        const from = spot(ev.u, start); wheel.set(ev.u, start);
        return from ? [{ start, life: RETURN_MS, lift: 0.7, by: ev.u, x: from.x, y: from.y, paint: (_, age, alpha, mid) => returnPixels(...mid(from.x, from.y), ...mid(at.x, at.y), age / RETURN_MS, alpha) }, blast(start + RETURN_MS, ev.u, at, FIRE, 0.4, 0.5)] : [];
      }
      if (ev.ability === 'back_from_the_page') {
        const h = ink.get(ev.u); if (!h) return [];
        const now = inkAt(h, start), first = h.hit !== start; h.flip = at.x < now.x;
        if (h.k.far) {
          h.hit = start;
          if (h.k.r) return [...(first ? [slam(start, ev.u, at, 1.1)] : []), blast(start, ev.u, at, BLOT, 0.8, 0.5)];
          return [{ start: start - SHOT_MS, life: SHOT_MS, lift: 0.7, by: ev.u, x: now.x, y: now.y, paint: (_, age, alpha, mid) => { const k = age / SHOT_MS; return streakPixels(...mid(now.x, now.y), ...mid(now.x + (at.x - now.x) * k, now.y + (at.y - now.y) * k), alpha); } }, blast(start, ev.u, at, BLOT, 0.45, 0.5)];
        }
        if (first) Object.assign(h, { x0: now.x, y0: now.y, x: at.x + (h.flip ? INK.beside : -INK.beside), y: at.y, go: start - 120, hit: start });
        return [...(first && h.k.r ? [slam(start + 160, ev.u, at, 1.7), blast(start + 160, ev.u, at, GRIT, 1, 0.2)] : []), blast(start + 160, ev.u, at, BLOT, h.k.r ? 0.6 : 0.38, 0.5)];
      }
      return [];
    }
    if (ev.type !== 'cast') return [];
    if (ev.how === 'ride') {
      const by = spot(ev.u, start), hit = start + Math.round(ev.loop * RIDE.there); if (!by) return [];
      return [{ start, life: hit - start, lift: 0.35, by: ev.u, x: by.x, y: by.y, paint: (_, age, alpha, mid) => { const p = rideAt(age, ev.loop), a = mid(by.x, by.y), b = mid(at.x, at.y), d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, lead = 14 / d; return spearPixels(a[0], a[1], a[0] + (b[0] - a[0]) * (p.far + lead), a[1] + (b[1] - a[1]) * (p.far + lead) - p.up * 0.6, RIDE.len, alpha); } },
        slam(hit, ev.u, at, 1.1), blast(hit, ev.u, at, GRIT, 0.7)];
    }
    if (ev.how === 'plant') {
      straw = { x: at.x, y: at.y };
      for (const h of lured.values()) if (h.from >= start - 60) h.at = straw;
      const ms = STATUSES.scarecrow.burstsMs, r = ABILITIES.scarecrow.lures.r;
      return [{ start, life: ms, lift: 0, by: ev.u, x: at.x, y: at.y, solo: 'straw:' + ev.u, paint: ([x, y], age, alpha) => strawPixels(x, y, age, ms, alpha) }, slam(start + 170, ev.u, at, 0.6),
        blast(start + ms, ev.u, at, FIRE, 0.5 + r * 0.25, 0.5), { start: start + ms, life: CHAFF_MS, lift: 0.3, by: ev.u, x: at.x, y: at.y, paint: ([x, y], age, alpha) => chaffPixels(x, y, age / CHAFF_MS, alpha) }];
    }
    return [];
  }
  return {
    play,
    /** Monster `u`'s drawing `d` at `now` while the straw has it: turned to it, swinging at it every HACK.everyMs. `frames(anim, dir)`: how many a clip has. */
    hack(d, u, now, frames) {
      const h = lured.get(u); if (!h || !h.at || now < h.from || d.anim === 'walk') return;
      if (now >= h.to) { lured.delete(u); return; }
      const dx = h.at.x - d.x, dy = h.at.y - d.y, dir = Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? 'w' : 'e') : dy < 0 ? 'n' : 's', n = frames && frames('attack', dir), t = (now - h.from + (u % 5) * 170) % HACK.everyMs;
      d.dir = dir; d.diag = null;
      if (n > 0 && t < HACK.armMs) { d.anim = 'attack'; d.frame = Math.min(n - 1, Math.floor((t / HACK.armMs) * n)); }
    },
    /** The ink copies among `drawn` at `now`, in the shape of what fell last; and a note of every monster seen, whose shape the next one may take. */
    copies(drawn, now, isHero, frames) {
      for (const d of drawn) if (d && !d.under && d.id && !isHero(d.unit)) seen.set(d.unit, { id: d.id, x: d.x, y: d.y, frame: d.frame, now });
      if (seen.size > 80) for (const [u, d] of seen) if (now - d.now > 20000) seen.delete(u);
      const out = [];
      for (const [u, h] of ink) {
        if (now >= h.to) { ink.delete(u); continue; }
        if (!h.d || now < h.from + LEAF_MS * 0.45) continue;
        const p = inkAt(h, now), hit = now - h.hit, live = drawn.find((d) => d && !d.under && d.id === h.d.id), dir = h.flip ? 'w' : 'e', n = frames && hit >= -160 && hit < ARM_MS - 160 ? frames(h.d.id, 'attack', dir) : 0;
        out.push({ id: h.d.id, x: p.x + (hit >= 0 && hit < 200 ? Math.sin((hit / 200) * Math.PI) * (h.flip ? -0.3 : 0.3) : 0), y: p.y, anim: n > 0 ? 'attack' : 'idle', dir, diag: null, frame: n > 0 ? Math.min(n - 1, Math.floor(((hit + 160) / ARM_MS) * n)) : live && live.anim === 'idle' ? live.frame : 0, alpha: 0.95, grey: 0, under: false, pour: INK.pour });
      }
      return out;
    },
  };
}
