// ════════════════════════════════════════════════════════════════════════
// src/session/played-slot.js — A MOVE'S NAME ON THE BAR, AS THE WORN WEAPON PLAYS IT
//
// Each weapon type has its own abilities (owner 2026-12-23), and a bar saved before that names the shared move one of them took over from.
// The name is read here, once, for every screen (src/data/abilities.js moveOf; the engine's half is src/core/hunt/conditions.js placeBar,
// the server's hr_hunt_move_of), and the saved bar is never rewritten. A name this weapon has nothing for stays as it is saved.
//
// A condition saved under a name its action no longer has reads under the right one here too, so a Save writes it so.
//
// PURE ESM. No DOM, no clock.
// ════════════════════════════════════════════════════════════════════════

import { learnedMove, moveOf } from '../data/abilities.js';
import { areaTopOf, slotAs } from '../core/hunt/conditions.js';
import { NAMES_MOVE } from '../data/condition-metrics.js';

const playedBy = (d, id) => (d && moveOf(d, id)) || id;

/** A bar slot (hunt-sections.js slotOf) with its ability, and any condition that names one, as discipline `d` plays it. `trees`: the hero's learned steps
    (treesOf): a big move whose Talent Tree was reset is its pair's early one, as the fight plays it; null leaves it as saved. */
export function playedSlot(s, d, trees = null) {
  if (!s.empty && s.action.type === 'ability') {
    const id = playedBy(d, s.action.id), to = trees ? learnedMove(id, trees) : id;
    if (to !== s.action.id) Object.assign(s, slotAs(s, to));
    s.item = s.action.id;
  }
  for (const c of s.conditions || []) {
    if (NAMES_MOVE.has(c.metric)) c.value = playedBy(d, c.value);
    /* a count of targets hit on what hits one is a count in range, as the fight reads it (conditions.js enemies_in_aoe) */
    if (c.metric === 'enemies_in_aoe' && areaTopOf(s, null) === 1) c.metric = 'enemies_in_range';
  }
  return s;
}

/** The steps learned on each Talent Tree of the weapon in hero `cs`'s hands ({ tree: steps }), as the server holds them: what a big move a tree teaches
    is unlocked by (abilities.js `tree`). Null before the server has sent the Talents. */
export function treesOf(cs) {
  const isObj = (o) => !!o && typeof o === 'object' && !Array.isArray(o), tl = cs && cs.read ? cs.read('talents') : null, w = isObj(tl) && isObj(tl.weapons) ? tl.weapons[String(tl.hand)] : null;
  return isObj(tl) ? (isObj(w) && isObj(w.steps) ? w.steps : {}) : null;
}
