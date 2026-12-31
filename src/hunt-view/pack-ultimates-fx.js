// src/hunt-view/pack-ultimates-fx.js - BOWLED OVER, TEAR LOOSE AND LOOSE BINDING AS THE SCREEN SHOWS THEM (src/core/hunt/pack-ultimates.js; Tyler, 2026-12-28).
// Display only, called by last-ultimates-fx.js, whose rules hold here.
//
//   PK-1 BOWLED OVER: the bolt bursts under the pack and all of it goes up, turning over, each at its own height, for the whole time; then it all comes down.
//   PK-2 TEAR LOOSE: a javelin in each enemy, which lies there with the shaft standing over it; then every javelin flies home at once, whoever still lives.
//   PK-3 LOOSE BINDING: the book bursts at the mage, and its pages whirl round the one that is cursed before they fly to the others (big-moves.js HM-10).
import { STATUSES } from '../data/statuses.js';
import { BIG_MOVE_LOOK, FIRE, GRIT, blastPixels, javelinPixels, shadePixels, slamPixels } from '../render/big-move-marks.js';
import { late } from './marks-door.js';

const gustPixels = late('gustPixels'), leafPixels = late('leafPixels');   // (loaded after the town: marks-door.js)

const clamp = (v) => Math.max(0, Math.min(1, v)), smooth = (k) => k * k * (3 - 2 * k), off = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
/* the launch: how fast the bolt goes, ms a tile, and the burst spreads; how high they go, art px; up and down, ms */
const LOFT = Object.freeze({ boltMs: 42, eachMs: 45, up: 84, more: 36, riseMs: 460, fallMs: 230, turnMs: 95 });
/* the pins: out, one after another, and home, ms; how long the shaft is, art px */
const PIN = Object.freeze({ outMs: 240, eachMs: 45, homeMs: 420, long: 34 });
const LOFT_MS = STATUSES.aloft.durationMs, PIN_MS = STATUSES.pinned.tornMs, BIND_MS = 900;
const INK = Object.freeze(['flame', 'blood', 'blood', 'flame-dark', 'steel-edge']);
const row = (foes, at, place) => foes.map((t) => ({ t, p: place(t) })).filter((f) => f.p).map((f) => ({ ...f, d: off(f.p, at) })).sort((a, b) => a.d - b.d || a.t - b.t);

/** WHEN EACH ENEMY IS STRUCK: [{ t, out, back }], ms after the cast (big-moves.js PASS). */
export const PACK_PASS = Object.freeze({
  loft: (foes, by, place, _ms, aim) => { const c = place(aim) || by, hit = off(c, by) * LOFT.boltMs; return row(foes, c, place).map(({ t, d }) => { const out = Math.round(hit + d * LOFT.eachMs); return { t, out, back: out }; }); },
  pin: (foes, by, place) => row(foes, by, place).map(({ t }, i) => { const out = PIN.outMs + i * PIN.eachMs; return { t, out, back: out }; }),
  bind: (foes, _by, place, ms) => foes.filter((t) => place(t)).map((t) => ({ t, out: ms, back: ms })),
});
/* how high enemy `t` is at `age` ms of its time in the air, art px: up fast, hung there, down hard */
const loftAt = (t, age) => {
  const top = LOFT.up + ((t * 7) % 5) * (LOFT.more / 4), left = LOFT_MS - age;
  if (age <= 0 || left <= 0) return 0;
  return age < LOFT.riseMs ? top * (1 - (1 - age / LOFT.riseMs) ** 2) : left < LOFT.fallMs ? top * (1 - (1 - left / LOFT.fallMs) ** 2) : top + Math.sin(age / 210 + t) * 4;
};
/** Who leaves the ground, or lies on it (big-moves.js hopsOf), or null when the cast is none of these. */
export function packHops(ev, start) {
  if (ev.how === 'bind') return [];
  if (ev.how !== 'loft' && ev.how !== 'pin') return null;
  return (ev.passes || []).filter((p) => p.held).map((p) => [p.t, ev.how === 'pin' ? { at: start + p.out, ms: PIN_MS, lies: true }
    : { at: start + p.out, ms: LOFT_MS, rise: (t) => Math.round(loftAt(p.t, t)), path: (t) => { const k = clamp(t / LOFT_MS), s = Math.sin(k * Math.PI) * 0.35; return { x: Math.cos(p.t * 2.4 + k * 3) * s, y: Math.sin(p.t * 2.4 + k * 3) * s * 0.6 }; } }]);
}

/** Which way a monster `u` in the air is turned, `age` ms into it: it spins, quick at first, slower as it hangs. */
export const spunTo = (u, age) => 'eswn'[Math.floor(u + (age < 700 ? age / LOFT.turnMs : 700 / LOFT.turnMs + (age - 700) / (LOFT.turnMs * 1.8))) % 4];

/** What the cast `ev`, playing at client time `start`, draws; `spot(u, at)`: where unit `u` is drawn at client time `at`. */
export function packFx(ev, start, spot) {
  if (ev.type !== 'cast' || !/^(loft|pin|bind)$/.test(ev.how || '') || !ev.passes || !ev.passes.length) return [];
  const by = ev.u, from = spot(ev.u, start), c = spot(ev.t, start);
  if (!from || !c) return [];
  const slam = (at, p, size) => ({ start: at, life: BIG_MOVE_LOOK.slamMs, lift: 0, by, x: p.x, y: p.y, paint: ([x, y], age, alpha) => slamPixels(x, y, age, alpha, size) });
  const blast = (at, p, tones, size, lift = 0.4) => ({ start: at, life: BIG_MOVE_LOOK.blastMs, lift, by, x: p.x, y: p.y, paint: ([x, y], age, alpha) => blastPixels(x, y, age, tones, alpha, size) });
  if (ev.how === 'loft') {
    const hit = start + Math.min(...ev.passes.map((p) => p.out));
    return [slam(hit, c, 1.9), blast(hit, c, FIRE, 1.1), blast(hit + 90, c, GRIT, 1.3, 0.2), { start: hit, life: LOFT_MS, lift: 0, by, x: c.x, y: c.y, paint: ([x, y], age, alpha) => gustPixels(x, y, age, LOFT_MS, alpha) }, ...ev.passes.filter((p) => p.held).flatMap((p) => {
      const at = spot(p.t, start + p.out); if (!at) return [];
      return [{ start: start + p.out, life: LOFT_MS, lift: 0, by, follow: p.t, ends: p.t, paint: ([x, y], age, alpha) => shadePixels(x, y, 0.1, alpha) }, slam(start + p.out + LOFT_MS, at, 0.7)];
    })];
  }
  if (ev.how === 'pin') return ev.passes.flatMap((p, i) => {
    const mark = spot(p.t, start + p.out); if (!mark) return [];
    const away = p.out - PIN.outMs, torn = p.out + PIN_MS;
    return [{ start, life: torn + PIN.homeMs, lift: 0.7, by, x: from.x, y: from.y, paint: (_, age, alpha, mid) => {
      if (age < away) return [];
      const at = age < torn ? spot(p.t, start + age) || mark : mark, home = spot(ev.u, start + age) || from, hand = mid(home.x, home.y), end = mid(at.x, at.y + 0.45), d = Math.hypot(end[0] - hand[0], end[1] - hand[1]) || 1, a = Math.atan2(end[1] - hand[1], end[0] - hand[0]);
      if (age >= p.out && age < torn) {
        /* (it stands in the ground through its enemy, leaning the way it came, and shivers as it lands and before it is torn out) */
        const near = Math.min(age - p.out, torn - age), lean = Math.PI / 2 - Math.cos(a) * 0.35 + (near < 320 ? Math.sin(age / 26) * 0.1 * (1 - near / 320) : 0);
        return javelinPixels(end[0], end[1], lean, 0, 99, alpha);
      }
      const k = age < p.out ? (age - away) / PIN.outMs : 1 - smooth(clamp((age - torn) / PIN.homeMs)), k0 = Math.min(0.8, PIN.long / d), q = k0 + (1 - k0) * k, bow = age < p.out ? 0 : Math.sin(k * Math.PI) * 26 * (i % 2 ? 1 : -1);
      return javelinPixels(hand[0] + (end[0] - hand[0]) * q - Math.sin(a) * bow, hand[1] + (end[1] - hand[1]) * q + Math.cos(a) * bow, a, age < p.out ? -1 : 1, d, alpha);
    } }, slam(start + p.out, mark, 0.5), blast(start + torn, mark, GRIT, 0.45)];
  });
  const wild = (at, life, size, u) => ({ start: at, life, lift: 0, by, follow: u, paint: ([x, y], age, alpha) => leafPixels(x, y, age / life, alpha, size) });
  return [wild(start, BIND_MS * 0.7, 0.8, ev.u), wild(start + ev.loop * 0.6, BIND_MS, 1.6, ev.t), blast(start + ev.loop, c, INK, 1.1, 0.5), slam(start + ev.loop, c, 1.5)];
}
