// src/world/core/close-fight.js — WHO STANDS IN A CLOSE FIGHT, so its edge is drawn stronger (Tyler 2026-12-27, on melee: "subtle separation and stronger
// character outlines"; the separation is src/hunt-view/stand-aside.js). A hero with a living monster beside it, and a monster with a hero beside it. Pure.

/** Tiles between two bodies that crowd each other: a tile either way or corner to corner, and what they are drawn aside. */
export const CLOSE = 1.7;

const hero = (u) => !!(u.plate && /^(self|peer|gm|rival)/.test(u.plate.kind));

/** Is `u` (a hero when `isHero` or by its name plate) that close to one of the other side? `state`: the frame's { hero, units }. */
export function inFight(u, isHero, state) {
  const mine = isHero || hero(u), near = (o) => !!o && !o.under && Math.hypot(o.x - u.x, o.y - u.y) <= CLOSE;
  if (!mine && near(state.hero)) return true;
  for (const o of state.units || []) if (hero(o) !== mine && near(o)) return true;
  return false;
}
