// ════════════════════════════════════════════════════════════════════════
// src/world/core/see-through.js — YOUR HERO IS NEVER LOST BEHIND A BUILDING.
//
// In a place you walk (town, home) a building's roof is taller than its
// footprint, so the ground behind it is open but drawn over. Walking south from
// the Great Hearth put the hero whole behind the Barracks (owner 2026-12-22,
// "hard to walk south"). What stands in front of most of YOUR hero's body fades
// to SEE_THROUGH while it does, and comes back when the hero steps out. Other
// players are not an input: they never fade anything on your screen.
// A hunt's trees, carts and gatehouses do the same (2026-12-26: a hero fought unseen behind a pine).
// PURE: no DOM, no window, no G.
// ════════════════════════════════════════════════════════════════════════
import { BASE_BODY } from './map-compile.js';
import { stepAlpha } from './roofs.js';

/** How solid a thing in front of the hero is drawn. */
export const SEE_THROUGH = 0.5;
/** The share of the hero's body a thing must cover to fade: a fence at its feet does not. */
const COVERED = 0.5;

/** The objects (indices) of compiled `map` drawn over most of a hero standing at `hero` (tiles, fractions while it walks). */
export function coveredBy(map, hero) {
  if (!hero || !map.covers) return [];
  const T = map.T, k = T / 32, w = BASE_BODY.w * k, h = BASE_BODY.h * k;
  const x = (hero.x + 0.5) * T - w / 2, y = (hero.y + 1) * T - 1 - h;
  const over = (a, al, b, bl) => Math.max(0, Math.min(a + al, b + bl) - Math.max(a, b));
  return map.covers.filter((c) => c.row > hero.y && over(x, w, c.box.x, c.box.w) * over(y, h, c.box.y, c.box.h) >= COVERED * w * h).map((c) => c.i);
}

/** The fades of one World: step(map, hero, dtMs) -> { object index: alpha } of what is not solid, or null. A new map starts solid. */
export function createSeeThrough() {
  let of = null, alpha = {};
  return {
    step(map, hero, dtMs) {
      if (of !== map) { of = map; alpha = {}; }
      const now = coveredBy(map, hero);
      for (const i of now) if (!(i in alpha)) alpha[i] = 1;
      for (const i of Object.keys(alpha)) {
        alpha[i] = stepAlpha(alpha[i], now.includes(Number(i)) ? SEE_THROUGH : 1, dtMs * (1 - SEE_THROUGH));
        if (alpha[i] >= 1 && !now.includes(Number(i))) delete alpha[i];
      }
      return Object.keys(alpha).length ? Object.assign({}, alpha) : null;
    },
  };
}
