// ════════════════════════════════════════════════════════════════════════
// src/app/first-entry.js — THE FIRST SCREEN: PICK THE PARTY.
//
// Tyler, 2026-12-26 ("Party of four fights first"): "The four heroes start together and fight the rats after one screen." A new player's hero stands at the
// Great Hearth (src/data/world/stations.js hearth_square) and the recruits window opens over it: three heroes with their weapons picked, and one press
// that recruits them (on a phone it starts the Mill Cellar too; on a computer the first quest then leads to it on the Hunts map, Tyler 2026-12-30). It opens on every entry until that press is made, so a reload before it loses nothing. Shut without it,
// the coach's `to_the_cellar` card opens it again (src/shell/coach-start.js).
//
// NOTHING HERE IS AUTHORITY. The server says whether recruits wait and what the hero has earned (session/recruit-sections.js firstPartyOf).
// ════════════════════════════════════════════════════════════════════════
import { firstPartyOf } from '../session/recruit-sections.js';

/** Open the first screen for an account whose first party is still to come. `iron`: the new interface, with a window of its own for it. True when it opened. */
export function openFirstScreen(shell, account, iron) {
  if (!shell || !account || !account.characters().some((cs) => firstPartyOf(cs))) return false;
  shell.open(iron ? 'recruit' : 'characters');
  return true;
}
