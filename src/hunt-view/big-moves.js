// src/hunt-view/big-moves.js - A LEAP AND A GATHER AS THE SCREEN TIMES THEM (src/core/hunt/big-moves.js; 2026-12-25). Pure, display only.
//
// The engine settles either in one instant: the hero is there, the monsters are bunched, the blow has landed. Drawn so, neither can be seen. So
//   HM-1 THE BLOW WAITS: what a leap or a gather's cast did (its numbers, kills, Stuns, loot) is drawn when it lands on screen, `holdMs` after its
//        cast. Each held event keeps the engine's own instant (`hitMs`), which the timeline keeps its HP by (timeline.js T18).
//   HM-2 THE BODIES MOVE IN IT: the leaping hero slides over the whole flight, up and down (hopOf); a gathered monster waits for the Fireball to
//        arrive (`waitMs`), then slides in before it goes off.
//   HM-3 A FIREBALL SWINGS ONCE: a gather's blow comes from the fire, not from the mage, so its events (`burst`) wind up no second cast.
import { GATHER_MOTION } from '../data/world/motion.js';
import { BIG_MOVE_LOOK, FIRE, HAIL, blastPixels, orbPixels, shadePixels, slamPixels } from '../render/big-move-marks.js';

const { flyMs, slideMs, boomMs } = GATHER_MOTION, HOP_PX = 34;

/** How long the blow of cast event `ev` waits for its landing on screen, ms (0: it lands as it is cast). */
export const holdMs = (ev) => (ev.type !== 'cast' ? 0 : ev.leap ? ev.leap : ev.gather ? boomMs : 0);

/** HM-1: each event a leap or a gather in `events` caused, moved in place to the instant it lands on screen: the run of events after the cast at its
    own instant, up to the next unit's act. */
export function holdBlows(events) {
  for (let i = 0; i < events.length; i++) {
    const c = events[i], wait = holdMs(c);
    if (!wait) continue;
    for (let j = i + 1; j < events.length; j++) {
      const e = events[j];
      if (e.atMs !== c.atMs || e.type === 'cast' || ((e.type === 'dmg' || e.type === 'miss' || e.type === 'eat' || e.type === 'drink' || e.type === 'target' || e.type === 'spell') && e.u !== c.u)) break;
      if (e.hitMs === undefined) events[j] = Object.assign({}, e, { atMs: e.atMs + wait, hitMs: e.atMs }, c.gather ? { burst: true } : null);
    }
  }
}

/** HM-2: how the steps of this batch's casts are drawn, 'unit:instant' -> { dur, wait? }: a leaping hero's flight, a gathered monster's slide. */
export function bigSteps(events) {
  const out = new Map(), gathers = new Set(events.filter((e) => e.type === 'cast' && e.gather).map((e) => e.u + ':' + e.atMs));
  for (const e of events) {
    if (e.type === 'cast' && e.leap) out.set(e.u + ':' + e.atMs, { dur: e.leap });
    if (e.type === 'status_on' && e.status === 'pulled' && gathers.has(e.u + ':' + e.atMs)) out.set(e.t + ':' + e.atMs, { dur: slideMs, wait: flyMs });
  }
  return out;
}

/** How high (art px) a hero is at `now` in its last leap (`hop` { at: the client time it took off, ms: its time in the air }, or none). */
export function hopOf(hop, now) {
  const k = hop ? (now - hop.at) / hop.ms : 0;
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
  const from = spot(ev.u, start) || ev.gather, tones = ev.ability === 'hailfall' ? HAIL : FIRE, { x, y } = ev.gather;
  return [{ start, life: wait, lift: 0.5, by, x, y, paint: ([cx, cy], age, alpha, mid) => orbPixels(...mid(from.x, from.y), cx, cy, age, flyMs, wait - flyMs, tones, alpha) },
    { start: start + wait, life: BIG_MOVE_LOOK.blastMs, lift: 0.4, by, x, y, paint: ([cx, cy], age, alpha) => blastPixels(cx, cy, age, tones, alpha) }];
}
