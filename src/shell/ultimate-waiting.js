// ════════════════════════════════════════════════════════════════════════
// src/shell/ultimate-waiting.js — AN ULTIMATE ABILITY LEARNED AND NOT ON THE ACTION BAR.
//
// The server puts one on a bar nobody has changed. A bar a player saved is left as it is, so a party fought 22 hours without its four (play review,
// 2026-12-28). It is marked as ready (ready-marks.js) until Talents has shown it once, which opens on it (windows/talents/presses.js openTalents):
// a player who leaves it off is not told again.
//
//   waitingUltimate(cs)   { id, tree } of the one Basic Setup would put on hero `cs`'s bar, or null: none learned, one already there, or shown before
// ════════════════════════════════════════════════════════════════════════
import { ABILITIES, isUltimate, withUltimates } from '../data/abilities.js';
import { barAbilities, settingsOf } from '../session/hunt-sections.js';
import { treesOf } from '../session/played-slot.js';

export function waitingUltimate(cs) {
  const s = settingsOf(cs), trees = treesOf(cs), bar = barAbilities(cs);
  if (!s || !s.discipline || !trees || !bar || bar.some(isUltimate)) return null;
  const id = withUltimates(bar, s.discipline, trees).find(isUltimate), seen = cs.record && cs.record.residue && cs.record.residue.ultimateSeen;
  return id && id !== seen ? { id, tree: ABILITIES[id].tree } : null;
}
