// ════════════════════════════════════════════════════════════════════════
// src/data/fx-tier.js — HOW MUCH EACH KIND OF HUNT EFFECT MATTERS (owner 2026-12-25: basic attacks least, boss specials most).
//
// Every effect the hunt draws stands in one tier, from who made it and, for a hero's ability, its own cooldown: an ability used every few
// seconds is seen a hundred times an hour, one used every 20 seconds is an event. The tier decides what goes first, never how it is drawn:
//   - with Party Effects at Strong Abilities Only, another hero's effect shows from STRONG_FROM up
//   - when more is live than the hunt keeps, the lowest tier goes, the oldest first, so a boss's blow is never pushed out by small hits
//   - one body wears at most FX_ROOM.small effects under `crit` at once, and FX_ROOM.body in all
//   - with Flashing Effects off, every effect from FLASH_FROM up fades in, and one body shows one of them whole
// `keep` is no one's effect or a mark that says something (a Level, a rare drop, a shield, a chosen target): no setting hides it by tier.
// A danger mark is no effect at all (src/hunt-view/spell-marks.js) and has no tier.
//
// PURE ESM. Data only, display only (CLAUDE.md §6).
// ════════════════════════════════════════════════════════════════════════
import { ABILITIES } from './abilities.js';

export const FX_TIER = Object.freeze({ tick: 0, basic: 1, monster: 2, frequent: 3, crit: 4, strong: 5, long: 6, boss: 7, keep: 9 });

/** The cooldowns the ability tiers start at, in ms: under the first an ability is `frequent`. */
export const FX_COOLDOWNS = Object.freeze({ strong: 10000, long: 18000 });
export const STRONG_FROM = FX_TIER.strong, FLASH_FROM = FX_TIER.crit;

/** The most effects live in one hunt, and on one body at once. */
export const FX_ROOM = Object.freeze({ all: 96, small: 3, body: 6 });

/** How many chips a landed blow throws at each Particles setting (hunt-vfx.js IMPACT_CHIPS.n is the full count). */
export const CHIPS_AT = Object.freeze({ full: 5, less: 2, off: 0 });

/** A hero's ability by its cooldown. */
export function abilityTier(id) {
  const cd = Object.hasOwn(ABILITIES, id) ? ABILITIES[id].cdMs : 0;
  return cd >= FX_COOLDOWNS.long ? FX_TIER.long : cd >= FX_COOLDOWNS.strong ? FX_TIER.strong : FX_TIER.frequent;
}

/**
 * The tier of the effect event `ev` makes.
 * @param {{ability?: string, dot?: boolean, crit?: boolean}} ev
 * @param {{hero: boolean, boss: boolean, skill: boolean}} by  who made it: a hero or a monster, a boss, and whether it was a skill or a plain blow
 */
export function tierOf(ev, by) {
  if (ev.dot) return FX_TIER.tick;
  if (!by.hero) return by.boss ? (by.skill ? FX_TIER.boss : FX_TIER.strong) : by.skill ? FX_TIER.strong : FX_TIER.monster;
  const own = by.skill ? abilityTier(ev.ability) : FX_TIER.basic;
  return ev.crit ? Math.max(own, FX_TIER.crit) : own;
}
