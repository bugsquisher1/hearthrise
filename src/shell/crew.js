// ════════════════════════════════════════════════════════════════════════
// src/shell/crew.js — THE ACCOUNT'S OTHER HEROES IN ONE HERO'S PARTY, home from its hunt. A file of its own: the town asks it on every load
// (src/app/world-pane.js), and beside the end card's chores (./company-chores.js) it brought 33 KB of them along.
// ════════════════════════════════════════════════════════════════════════
import { partyMembershipOf } from '../session/party-sections.js';
import { outHunting } from './training-words.js';

/** THE ACCOUNT'S OTHER HEROES HOME FROM `cs`'S PARTY: open heroes (`peers`, the account's sessions) seated in the same party and not out
    hunting, in slot order; [] for a hero in no party. Pure over the sections. */
export function crewOf(peers, cs) {
  const p = partyMembershipOf(cs);
  if (!p || !Array.isArray(peers)) return [];
  return peers.filter((o) => o && o !== cs && (partyMembershipOf(o) || {}).id === p.id && !outHunting(o)).sort((a, b) => a.slot - b.slot);
}
