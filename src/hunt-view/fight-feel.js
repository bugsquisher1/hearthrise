// ════════════════════════════════════════════════════════════════════════
// src/hunt-view/fight-feel.js — A HEAVY BLOW BITES, A KILL THROWS THE BODY, A BOSS FALLS SLOWLY (numbers: src/data/fight-feel.js). Pure, display only.
//
//   FF-1 A BLOW BITES: the instant the viewed hero's critical hit, strong ability or killing blow lands, it and the body it struck hold their pose, then catch
//        up. Only the pose's clock: nobody's place, number, bar or next blow is a moment later.
//   FF-2 A KILL THROWS THE BODY along the blow, harder for a heavy one. A status tick or a fire kills it where it stands. It is the drawing that moves
//        (compose.js recoil: Reduced Motion holds it to 1 art px); its loot falls where it always did.
//   FF-3 A BOSS'S LAST BLOW HOLDS, then he goes down slowly and the ground feels it. A boss with a death of his own (boss-look.js BOSS_FALL) keeps it.
//   FF-4 THE PLAYER'S SETTINGS HOLD: with Particles off (Combat Effects at Minimal) nothing bites, is thrown or shakes, and a boss's fall has no light or dust.
//   FF-6 A BOSS'S FIGHT BEGINS: on the first blow he strikes or takes he roars and the rest goes dim a moment, its numbers as bright as ever. The fight waits for nothing.
//   FF-7 THE HERO YOU WATCH FALLS as a boss does: the killing blow holds, the fall is slow, the fight round the body dims. The town and the death card wait for
//        exactly that long (session/fall-hold.js). A party member falls at the art's own speed.
//   FF-8 HIS PACK RUNS: in a room his death ends (a called boss, a hall), the monsters left standing run from the body and are gone. They stood round the party like
//        statues until the town came. Only drawn: the hunt is over, and they paid and struck nothing more.
//   FF-9 A LEADER FALLS HEAVIER than its pack: the blow that kills it holds, and dust and a small jolt as it lands. No words: those are a boss's.
//   FF-5 A SHOT KILLS AS IT ARRIVES: the kill comes with the blow, the arrow 220 ms behind it (hunt-vfx.js PROJECTILE.flightMs), and the body fell before it.
// ════════════════════════════════════════════════════════════════════════
import { BOSS_DOWN, BOSS_MEET, HERO_DOWN, HIT_STOP, LEADER_DOWN, SCATTER, THROWN } from '../data/fight-feel.js';
import { STRONG_FROM } from '../data/fx-tier.js';
import { PROJECTILE } from '../data/hunt-vfx.js';
import { slamPixels } from '../render/big-move-marks.js';
import { late, loadMarks } from './marks-door.js';

const lastBlowPixels = late('lastBlowPixels'), motePixels = late('motePixels'), roarPixels = late('roarPixels');   // (loaded after the town: marks-door.js)

/** How far into his fall clip a boss is, `age` ms after his last breath. */
export const bossFallAge = (age) => Math.max(0, age - BOSS_DOWN.stopMs) * BOSS_DOWN.slow;
/** When a boss's weight meets the ground, ms after his last breath; `fallMs`: his fall clip's length. */
export const bossLandMs = (fallMs) => Math.round(BOSS_DOWN.stopMs + (fallMs * BOSS_DOWN.landAt) / BOSS_DOWN.slow);

/** The viewed hero's fall (FF-7): how far into the death clip `age` ms after the killing blow, how long all of it takes and when the body lands (`fallMs`: the clip's length). */
export const heroFallAge = (age) => Math.max(0, age - HERO_DOWN.stopMs) * HERO_DOWN.slow;
export const heroFallMs = (fallMs) => Math.round(HERO_DOWN.stopMs + fallMs / HERO_DOWN.slow);
export const heroLandMs = (fallMs) => heroFallMs(fallMs * HERO_DOWN.landAt);
/** How dim the fight round the body is then (0..1 of boss-look.js BOSS_VEIL.most). */
export const heroVeil = (age) => { const [up, hold, down] = HERO_DOWN.veil; return HERO_DOWN.dim * Math.max(0, Math.min(1, age / up, (up + hold + down - age) / down)); };

export function createFightFeel() {
  loadMarks();
  const stops = new Map();    // unit -> { at, ms }: the pose it holds
  const blows = new Map();    // struck unit -> the last blow that did it harm: { u, dot, hard }
  const thrown = new Map();   // fallen unit -> { at, far, dx, dy }
  const met = new Map();      // boss unit -> the instant his fight began, or null: it had before the player looked
  const stop = (u, at, ms) => { const s = stops.get(u); if (!s || at >= s.at + s.ms || ms > s.ms) stops.set(u, { at, ms }); };
  return {
    /** Blow `ev` lands at `at`; `own`: the viewed hero's; `tier`: its effect's (fx-tier.js); `on`: this player sees such things (FF-4). */
    blow(ev, at, { own, tier, on }) {
      if (!(ev.amount > 0)) return;
      const strong = !ev.dot && tier >= STRONG_FROM && tier < 9, hard = !ev.dot && (ev.crit === true || strong);
      blows.set(ev.t, { u: ev.u, at, dot: !!(ev.dot || ev.burst), hard });
      if (on && own && hard && !ev.burst) for (const u of [ev.u, ev.t]) stop(u, at, strong ? HIT_STOP.strong : HIT_STOP.crit);
    },
    /** When the blow `by` killed `u` with at `start` is seen to land. */
    landed(u, by, start) { const last = blows.get(u); return last && last.u === by && last.at > start && last.at - start <= PROJECTILE.flightMs ? last.at : start; },
    /** Unit `u` falls at `at`, struck from tile `a` where it stands at `b`. */
    fell(u, by, at, a, b, { viewed, big, boss, on }) {
      const last = blows.get(u);
      if (!on || !last || last.dot || last.u !== by || !a || !b) return;
      if (boss || big || by === viewed || u === viewed) stop(by, at, boss ? BOSS_DOWN.stopMs : u === viewed ? HERO_DOWN.stopMs : big ? LEADER_DOWN.stopMs : HIT_STOP.kill);
      const d = Math.hypot(b.x - a.x, b.y - a.y);
      if (d > 0 && !boss) thrown.set(u, { at, far: big ? THROWN.big : last.hard ? THROWN.hard : THROWN.plain, dx: (b.x - a.x) / d, dy: (b.y - a.y) / d });
    },
    /** The clock unit `u`'s swing or flinch is posed by at `now` (FF-1). */
    clock(u, now) {
      const s = stops.get(u), age = s ? now - s.at : -1;
      if (!s || age < 0 || age >= s.ms + HIT_STOP.backMs) return now;
      return age < s.ms ? s.at : s.at + ((age - s.ms) * (s.ms + HIT_STOP.backMs)) / HIT_STOP.backMs;
    },
    /** How far fallen unit `u` lies from where it was struck at `now`, whole art px, or null. */
    thrownAt(u, now) {
      const t = thrown.get(u);
      if (!t || now < t.at) return null;
      const k = t.far * (1 - (1 - Math.min(1, (now - t.at) / THROWN.ms)) ** 3);
      return [Math.round(t.dx * k), Math.round(t.dy * k)];
    },
    /** Boss `u`'s fight begins at `at`, once: true when the player `sees` him and he is near full health (`share`, 0..1, undefined: unknown). A hunt still
        opening misses his first blows: he waits, and roars on the first one seen while he is near full health. */
    meets(u, at, sees, share) {
      if (met.has(u) || (!sees && share >= BOSS_MEET.fresh)) return false;
      const now = sees && !(share < BOSS_MEET.fresh);
      met.set(u, now ? at : null);
      return now;
    },
    /** How dim the fight round boss `u` is at `now` as he roars (0..1 of boss-look.js BOSS_VEIL.most). */
    meetVeil(u, now) {
      const at = met.get(u), age = at === null || at === undefined ? -1 : now - at, [up, hold, down] = BOSS_MEET.veil;
      return age < 0 ? 0 : BOSS_MEET.dim * Math.max(0, Math.min(1, age / up, (up + hold + down - age) / down));
    },
    kept: [stops, blows, thrown, met],   // the scene forgets a gone unit's
  };
}

/** A boss's fall, drawn: the light of the last blow, the dust his weight throws up and the motes that leave him, at `spot` (tiles), landing `landMs` in. */
export const bossFallFx = (spot, start, landMs, tier) => [
  { start, life: BOSS_DOWN.blowMs, lift: 0, ...spot, tier, paint: ([x, y], age, alpha) => lastBlowPixels(x, y, age, alpha) },
  { start: start + landMs, life: 700, lift: 0, ...spot, tier, paint: ([x, y], age, alpha) => slamPixels(x, y, age, alpha, 1.25) },
  { start: start + landMs + 150, life: BOSS_DOWN.motesMs, lift: 0, ...spot, tier, paint: ([x, y], age, alpha) => motePixels(x, y, age, alpha) },
];

/** A leader's fall, drawn (FF-9): the dust as it lands, on the ground under the fighters, round the body and not its feet, `fallMs` its death clip's length. */
export const leaderFallFx = (spot, start, fallMs, tier) => ({ start: start + Math.round(fallMs * LEADER_DOWN.landAt), life: 700, lift: 0, low: true, ...spot, tier, paint: ([x, y], age, alpha) => slamPixels(x, y - LEADER_DOWN.up, age, alpha, LEADER_DOWN.size) });

/**
 * How monster `u`, standing at `p`, runs from the fallen boss `body` ({ spot, start, after, room }) at `now` (FF-8), or null while it stands: how far it has
 * come (dx, dy, tiles), its heading, its walk frame and how much of it is left to see (fade). `walk`: its walk clip; `facing`: scene-pose.js facingOf.
 */
export function scatterOf(u, p, body, now, walk, facing) {
  if (!body || !body.room || !walk) return null;
  const t = now - body.start - body.after - SCATTER.waitMs - ((u * 137) % SCATTER.apartMs);
  if (t < 0) return null;
  const ax = p.x - body.spot.x, ay = p.y - body.spot.y, d = Math.hypot(ax, ay), hx = d ? ax / d : 0, hy = d ? ay / d : 1, gone = (SCATTER.pace * Math.min(t, SCATTER.runMs)) / 1000, { dir, diag } = facing(hx, hy);
  return { dx: hx * gone, dy: hy * gone, hx, hy, dir: diag || dir, anim: 'walk', frame: Math.floor((t * walk.fps * 1.5) / 1000), fade: Math.max(0, Math.min(1, (SCATTER.runMs - t) / SCATTER.fadeMs)) };
}

/** A boss's roar, rolling out over the floor from his feet. */
export const roarFx = (u, start, tier) => ({ start, life: BOSS_MEET.roarMs, lift: 0, follow: u, tier, ends: u, paint: ([x, y], age, alpha) => roarPixels(x, y, age, alpha) });
