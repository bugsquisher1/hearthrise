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

import { moveOf } from '../data/abilities.js';
import { areaTopOf, slotAs } from '../core/hunt/conditions.js';
import { NAMES_MOVE } from '../data/condition-metrics.js';

const playedBy = (d, id) => (d && moveOf(d, id)) || id;

/** A bar slot (hunt-sections.js slotOf) with its ability, and any condition that names one, as discipline `d` plays it. */
export function playedSlot(s, d) {
  if (!s.empty && s.action.type === 'ability') {
    const to = playedBy(d, s.action.id);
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
