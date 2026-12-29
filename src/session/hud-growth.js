// ════════════════════════════════════════════════════════════════════════
// src/session/hud-growth.js — THE LAST PARTS OF THE HUNT SCREEN COME A FEW LEVELS APART, for an account the quests lead (quest-sections.js).
//
//   growingParts(heroes)   the parts of <html data-later> its furthest hero has not reached yet (GROWS_AT). [] for an account older than the quests, and with
//                          Skip Tutorial on: both have the whole screen
//
// Until 2026-12-29 the empty ability squares, Combat Rules and the empty weapon coating all came in one step at Level 10. A display: every key and window
// works as before, a part that holds something always shows, and so does one a tip is pointing at (src/styles/iron-hud.css data-later). PURE.
// ════════════════════════════════════════════════════════════════════════
import { levelOf } from './character-sections.js';
import { stepShuts } from './quest-sections.js';

/** `spare`: ability squares with nothing in them yet. `rules`: Combat Rules. `coat`: the empty whetstone, ammunition or oil square. `buy`: the plus beside a
 *  Stamina bar that is still full. */
export const GROWS_AT = Object.freeze({ spare: 12, buy: 12, rules: 15, coat: 18 });

export function growingParts(heroes) {
  if (!stepShuts(heroes)) return [];
  const level = Math.max(0, ...(heroes || []).map((cs) => (levelOf(cs) || { level: 0 }).level));
  return Object.keys(GROWS_AT).filter((k) => level < GROWS_AT[k]);
}
