// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/credits.js — THE CREDITS WINDOW (Settings > Help > Credits; audit 2026-12-17 launch #9, #23).
//
// Who made the icons, fonts and libraries the game ships, from src/data/credits.js through src/render/credits.js. Loaded the first time
// it opens (./credits-door.js), so the town's boot path never carries it (SITE-10). Nothing in it changes: it is drawn once.
// ════════════════════════════════════════════════════════════════════════
import { creditsHtml } from '../../render/credits.js';

export function renderCredits() {
  return creditsHtml();
}
renderCredits.patch = function patchCredits() {};
renderCredits.act = function actCredits() { return false; };
