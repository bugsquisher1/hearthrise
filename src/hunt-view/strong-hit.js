// src/hunt-view/strong-hit.js - A HERO'S STRONG ABILITY LANDS HARDER THAN A SMALL ONE (owner 2026-12-26). Pure, display only.
//
//   SH-1 WHOSE: a hero's ability of tier strong or long (data/fx-tier.js: used every 10 seconds or more), on the instant it does harm. A tick, a gather and the big
//        moves with a landing of their own (big-moves.js) have none, so what is used every few seconds never looks the same as what is waited for.
//   SH-2 ONE CROWN A LANDING, under the first foe struck, however many it strikes; each foe throws shards and gives way a little (melee-hit.js `give`).
//   SH-3 IT IS THE VIEWED HERO'S SCREEN that moves, by SCREEN_KICK.dealt, once a landing: never a party member's. Reduced Motion shows none.
//   SH-4 THE PLAYER'S SETTINGS HOLD: Party Effects, Particles, the sliders and Flashing Effects reach it as they reach the ability's own art (fx-queue.js, scene-fx.js). With
//        Particles off (Combat Effects at Minimal) an ability has its own art alone: no crown, no shard, no push, no jolt.
// No blow's instant, number or place changes: this reads the event the engine sent.
import { burstPixels, POWER_LOOK, POWER_TONES, crownPixels } from '../render/power-marks.js';
import { CHIPS_AT, FX_TIER, STRONG_FROM } from '../data/fx-tier.js';
import { hiddenFx } from './fx-queue.js';

const PUSH = 2, FEET = 0;

export function createStrongHits() {
  const landed = new Map();   // hero unit -> its last landing, ability and instant
  const drawn = new Map();    // hero unit -> the abilities big-moves.js draws the landing of
  return {
    /** Event `ev`'s ability is drawn by big-moves.js, from its cast to its landing. */
    drawn(ev) { if (ev.ability) drawn.set(ev.u, (drawn.get(ev.u) || new Set()).add(ev.ability)); },
    /**
     * Blow `ev` of a hero lands at `at`, from tile `a` to tile `b`: its effects, and whether it is the landing's first.
     * @param {{ tier: number, big: boolean, lift: number, owner: string|null, show: any }} by
     * @returns {{ fx: any[], first: boolean, push: { far: number, dx: number, dy: number } | null } | null}
     */
    land(ev, at, a, b, by) {
      if (by.tier < STRONG_FROM || ev.dot || ev.burst || !(ev.amount > 0) || !b || (drawn.has(ev.u) && drawn.get(ev.u).has(ev.ability)) || hiddenFx({ tier: by.tier }, by.owner, by.show)) return null;
      const share = by.show ? CHIPS_AT[by.show.bits] / CHIPS_AT.full : 1;
      if (!(share > 0)) return null;
      const key = ev.ability + '@' + at, first = landed.get(ev.u) !== key, long = by.tier >= FX_TIER.long, tones = POWER_TONES[ev.element] || POWER_TONES.none;
      landed.set(ev.u, key);
      const d = a ? Math.hypot(b.x - a.x, b.y - a.y) : 0;
      const row = { start: at, life: POWER_LOOK.lifeMs, by: ev.u, tier: by.tier, strong: true };
      const fx = /** @type {any[]} */ ([{ ...row, lift: by.lift, follow: ev.t, paint: ([x, y], age, alpha) => burstPixels(x, y, age, tones, long, share, ev.t % 97, alpha) }]);
      if (first) fx.unshift({ ...row, lift: FEET, x: b.x, y: b.y, paint: ([x, y], age, alpha) => crownPixels(x, y, age, tones, long, alpha) });
      return { fx, first, push: d > 0 ? { far: by.big ? 1 : PUSH, dx: (b.x - a.x) / d, dy: (b.y - a.y) / d } : null };
    },
    kept: [landed, drawn],   // the scene forgets a gone unit's
  };
}
