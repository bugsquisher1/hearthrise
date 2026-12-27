// src/hunt-view/ultimate-fx.js - THE NEXT FIVE ULTIMATE ABILITIES AS THE SCREEN TIMES THEM (src/core/hunt/ultimates.js; Tyler, 2026-12-27). Pure, display only,
// called by big-moves.js, whose rules (HM-1, HM-2) hold here too.
//
//   UF-1 GET BEHIND ME: the tank runs to the party mate, sets its shield down in front of it, and runs back to its own tile. The mate keeps a low
//        half circle of plates, one going out for each second of the five.
//   UF-3 BLEED THEM DRY: the blood of every enemy struck is drawn to the axes, then the wounds give out (`out`: its number waits for it).
//   UF-4 NOTHING WASTED: what was saved gathers at the staff, larger the more there was, and leaves as one ball.
//   UF-5 WHITE OUT: the storm lies where it was cast, over everything it can blind, for as long as it blows.
//   UF-6 LIVING FLAME: what burns stands in fire until it dies or the fire does; a coal jumps from an enemy that fell to each it sets alight.
import { ABILITIES } from '../data/abilities.js';
import { STATUSES } from '../data/statuses.js';
import { BIG_MOVE_LOOK, blastPixels, slamPixels } from '../render/big-move-marks.js';
import { GLOW, ballPixels, bloodPixels, coalPixels, coverPixels, lickPixels, plantPixels, snowPixels, vialPixels } from '../render/ultimate-marks.js';

/* the run (UF-1), ms: there, how long it stands, back; it stops this far short of the mate, tiles */
const RUN = Object.freeze({ outMs: 210, stayMs: 620, backMs: 300, short: 0.55 });
/* how long a coal is on its way, and how high it goes, tiles; how long the ball flies */
const COAL = Object.freeze({ ms: 300, up: 0.9 }), FLY_MS = 170;
const smooth = (k) => k * k * (3 - 2 * k), clamp = (v) => Math.max(0, Math.min(1, v));

/** Casts that strike nobody themselves: nothing of theirs waits (big-moves.js holdBlows). */
export const strikesNobody = (ev) => ev.how === 'cover';
/** When each enemy is struck: Bleed Them Dry's all at once, Nothing Wasted's one: [{ t, out, back }]. */
export const landsAtEnd = (foes, by, place, ms) => foes.filter((t) => place(t)).map((t) => ({ t, out: ms, back: ms }));

/* where the running tank is at `t` ms, tiles off its own spot */
function runAt(from, to, t) {
  const dx = to.x - from.x, dy = to.y - from.y, d = Math.hypot(dx, dy) || 1, far = Math.max(0, d - RUN.short) / d;
  const k = t < RUN.outMs ? smooth(clamp(t / RUN.outMs)) : t < RUN.outMs + RUN.stayMs ? 1 : 1 - smooth(clamp((t - RUN.outMs - RUN.stayMs) / RUN.backMs));
  return { x: dx * far * k, y: dy * far * k };
}
/** The tank's run (big-moves.js hopsOf): [[unit, { at, ms, path }]]. */
export function runOf(ev, start, spot) {
  const from = spot(ev.u, start), to = spot(ev.t, start);
  return from && to ? [[ev.u, { at: start, ms: RUN.outMs + RUN.stayMs + RUN.backMs, path: (t) => runAt(from, to, t) }]] : [];
}

/** What one event of the five draws, or null when it is none of theirs. `ends`: the unit whose fall ends it; `solo`: only the newest of its name shows. */
export function ultimateFx(ev, start, spot) {
  const by = ev.u;
  if (ev.type === 'status_on' && ev.status === 'living_flame') {
    const ms = STATUSES.living_flame.durationMs, a = Number.isInteger(ev.from) ? spot(ev.from, start) : null, b = a && spot(ev.t, start), wait = b ? COAL.ms : 0;
    return [...(b ? [{ start, life: COAL.ms, lift: 0.3, by, x: a.x, y: a.y, paint: (_, age, alpha, mid) => {
      const trail = [], to = spot(ev.t, start + age) || b;
      for (let i = 0; i < 12; i++) { const k = (age - i * 11) / COAL.ms; if (k >= 0) trail.push(mid(a.x + (to.x - a.x) * k, a.y + (to.y - a.y) * k - Math.sin(k * Math.PI) * COAL.up)); }
      return trail.length ? coalPixels(trail, alpha) : [];
    } }] : []), { start: start + wait, life: ms - wait, lift: 0, by, follow: ev.t, ends: ev.t, solo: 'flame:' + ev.t, paint: ([x, y], age, alpha) => lickPixels(x, y, age, ms - wait, alpha) }];
  }
  if (ev.type !== 'cast') return null;
  if (ev.how === 'cover') {
    const from = spot(ev.u, start), to = spot(ev.t, start), ms = STATUSES.behind_me.durationMs;
    if (!from || !to) return [];
    const at = runAt(from, to, RUN.outMs), x = from.x + at.x, y = from.y + at.y;
    return [{ start: start + RUN.outMs, life: RUN.stayMs, lift: 0, by, x, y: y + 0.15, paint: ([px, py], age, alpha) => plantPixels(px, py, age, RUN.stayMs, alpha) },
      { start: start + RUN.outMs + 80, life: BIG_MOVE_LOOK.slamMs, lift: 0, by, x, y, paint: ([px, py], age, alpha) => slamPixels(px, py, age, alpha, 0.6) },
      { start: start + RUN.outMs, life: ms - RUN.outMs, lift: 0, by, follow: ev.t, ends: ev.t, solo: 'cover:' + ev.t, paint: ([px, py], age, alpha) => coverPixels(px, py, age, ms - RUN.outMs, alpha) }];
  }
  if (ev.how === 'dry') {
    const to = spot(ev.u, start);
    return !to || !ev.passes ? [] : ev.passes.flatMap((p) => {
      const at = spot(p.t, start);
      return at ? [{ start, life: ev.loop + 60, lift: 0.7, by, x: at.x, y: at.y, paint: (_, age, alpha, mid) => { const a = spot(p.t, start + age) || at, b = spot(ev.u, start + age) || to; return bloodPixels(...mid(a.x, a.y), ...mid(b.x, b.y), age / (ev.loop + 60), p.t * 7, alpha); } }] : [];
    });
  }
  if (ev.how === 'pour') {
    const from = spot(ev.u, start), t = ev.passes && ev.passes.length ? (ev.passes.find((p) => p.t === ev.t) || ev.passes[0]).t : null, foe = t === null ? null : spot(t, start + ev.loop), much = clamp((ev.poured || 0) / 1000), off = ev.loop - FLY_MS;
    if (!from || !foe) return [];
    return [{ start, life: off, lift: 1.3, by, follow: ev.u, paint: ([x, y], age, alpha) => vialPixels(x, y, age / off, much, alpha) },
      { start: start + off, life: FLY_MS, lift: 0.8, by, x: from.x, y: from.y, paint: (_, age, alpha, mid) => {
        const to = spot(t, start + off + age) || foe;
        return ballPixels(Array.from({ length: 12 }, (_x, i) => Math.max(0, (age - i * 7) / FLY_MS)).map((k) => mid(from.x + (to.x - from.x) * k, from.y - 0.5 * (1 - k) + (to.y - from.y) * k)), much, alpha);
      } },
      { start: start + ev.loop, life: BIG_MOVE_LOOK.blastMs, lift: 0.5, by, x: foe.x, y: foe.y, paint: ([x, y], age, alpha) => blastPixels(x, y, age, GLOW, alpha, 0.45 + 0.65 * much) }];
  }
  if (ev.ability === 'white_out') {
    const at = spot(ev.t, start), s = STATUSES[ABILITIES.white_out.patch];
    return at ? [{ start, life: s.durationMs, lift: 0, by, x: at.x, y: at.y, paint: ([x, y], age, alpha, mid) => snowPixels(x, y, mid(at.x + s.ground.r + 0.4, at.y)[0] - x, age, s.durationMs, alpha) }] : [];
  }
  return null;
}
