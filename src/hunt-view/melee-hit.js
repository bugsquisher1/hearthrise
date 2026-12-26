// src/hunt-view/melee-hit.js - A HERO'S MELEE BLOW, FELT (owner 2026-12-26: "slightly more physical feedback from melee attacks"). Pure, display only.
//
//   MH-1 WHOSE: a landed blow of a hero that fights up close (ROLES), struck from beside its foe. A shot, a status tick and a blow that did no harm have none.
//   MH-2 ONE ARC A SWING: a plain blow draws its arc (a blade) or its ring (a hammer, a fist) on the first foe it lands on, in place of the old small spark,
//        turned to the way it was struck; every foe it lands on throws sparks. An ability keeps its own art and gets the sparks.
//   MH-3 THE BODY GIVES WAY: the struck monster is out of its place for a moment, the art alone (core/compose.js: its name, bar and shadow stay). A big body gives
//        1 art px, a fallen one none, and Reduced Motion holds every body to 1.
//   MH-4 THE PLAYER'S SETTINGS HOLD (fx-queue.js Q1): what Basic Attack Effects, Party Effects and Particles turn off is not drawn, and moves nobody:
//        with Particles off a blow throws no sparks and pushes nothing, so Combat Effects at Minimal shows no arc, no spark and no push.
// No blow's instant, number or place changes: this reads the event the engine sent.
import { MELEE_LOOK, giveOf, meleePixels } from '../render/melee-marks.js';
import { CHIPS_AT } from '../data/fx-tier.js';
import { hiddenFx } from './fx-queue.js';

const ROLES = new Set(['tank', 'melee_dps']), BESIDE = 1.9;   // tiles: the next one, a corner's too
const BLUNT = new Set(['hammer', 'neutral']);

export function createMeleeHits() {
  const given = new Map();    // unit -> { at, far, dx, dy }: the last blow that moved it
  const swings = new Map();   // hero unit -> the instant of its last arc
  return {
    /**
     * Blow `ev` lands at `at`, from tile `a` to tile `b`: its effect for the queue, or null.
     * @param {{ role: string|null, weapon?: string, skill: boolean, big: boolean, tier: number, plain: boolean, lift: number, owner: string|null, show: any }} by
     */
    land(ev, at, a, b, by) {
      if (!ROLES.has(/** @type {string} */ (by.role)) || ev.dot || ev.burst || !(ev.amount > 0) || !a || !b) return null;
      const d = Math.hypot(b.x - a.x, b.y - a.y);
      if (!(d > 0) || d > BESIDE || hiddenFx({ tier: by.tier, plain: by.plain }, by.owner, by.show)) return null;
      const tank = by.role === 'tank', dx = (b.x - a.x) / d, dy = (b.y - a.y) / d, S = tank ? MELEE_LOOK.tank : MELEE_LOOK.other;
      const share = by.show ? CHIPS_AT[by.show.bits] / CHIPS_AT.full : 1;
      if (share > 0) given.set(ev.t, { at, far: by.big ? 1 : S.give + (ev.crit ? MELEE_LOOK.critMore : 0), dx, dy });
      const first = !by.skill && !ev.follow && swings.get(ev.u) !== at;
      if (first) swings.set(ev.u, at);
      const hit = { dx, dy, tank, crit: ev.crit === true, seed: (Math.round(at / 7) + ev.t) % 97, sparks: share,
        mark: /** @type {'cut' | 'thud' | null} */ (!first ? null : by.weapon && BLUNT.has(by.weapon) ? 'thud' : 'cut') };
      return { start: at, life: MELEE_LOOK.lifeMs, lift: by.lift, follow: ev.t, by: ev.u, tier: by.tier, plain: by.plain, melee: true,
        paint: (mid, age, alpha) => meleePixels(mid[0], mid[1], 20 * by.lift, hit, age, alpha) };
    },
    /** Monster `u` is struck at `at` by something else that moves it: a strong ability (strong-hit.js). A harder blow of the same moment stays. */
    give(u, at, p) { const g = given.get(u); if (!g || at - g.at > 60 || p.far > g.far) given.set(u, { at, ...p }); },
    /** How far monster `u` stands out of its place at `now`, whole art px, or null. */
    giveAt(u, now) { const g = given.get(u); return g ? giveOf(now - g.at, g.far, g.dx, g.dy) : null; },
    kept: [given, swings],   // the scene forgets a gone unit's
  };
}
