// ════════════════════════════════════════════════════════════════════════
// src/data/mastery.js — THE BESTIARY'S FOUR RANKS OF KILLS (owner-approved 2026-12-22): Quarry, Stalker, Slayer, Nemesis.
//
// The totals are those of the older kill ladder (src/data/bestiary.js TROPHY_STAGES; tests/book-iron.mjs BK-8 holds the two together). A boss is
// met far less often, so each of its totals is a tenth. A rank pays in looks alone, never in combat power. The words are src/data/text/book.js.
// Kept out of the edge bundle: nothing under src/core or the edge imports it.
// ════════════════════════════════════════════════════════════════════════
import { MONSTERS } from './monsters.js';

const BOSS_SHARE = 0.1;

/** The ranks in order: [{ id, at }]. */
export const MASTERY = Object.freeze([['quarry', 2500], ['stalker', 5000], ['slayer', 10000], ['nemesis', 20000]].map(([id, at]) => Object.freeze({ id: String(id), at: Number(at) })));

/** The kills each rank takes on creature `id`, first rank first. */
export function masteryKills(id) {
  const share = (MONSTERS[id] || {}).boss === true ? BOSS_SHARE : 1;
  return MASTERY.map((s) => Math.round(s.at * share));
}

/** How many ranks `kills` holds on creature `id`, 0 to 4. */
export const masteryRank = (id, kills) => masteryKills(id).filter((at) => kills >= at).length;
