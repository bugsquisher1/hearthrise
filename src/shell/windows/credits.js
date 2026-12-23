// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/credits.js — THE CREDITS WINDOW (Settings > Help > Credits; audit 2026-12-17 launch #9, #23).
//
// Who made the icons, fonts and libraries the game ships, from src/data/credits.js through src/render/credits.js. Loaded the first time
// it opens (./credits-door.js), so the town's boot path never carries it (SITE-10). Nothing in it changes: it is drawn once.
// ════════════════════════════════════════════════════════════════════════
import { creditsHtml } from '../../render/credits.js';
import { smallDoor, HOST, hostIn } from './small-iron/door.js';

/* the new interface's page (?ui=iron) */
const IRON = smallDoor(new URL('./small-iron/credits.js', import.meta.url).href + new URL(import.meta.url).search);

export function renderCredits(ctx) {
  return IRON.on(ctx && ctx.doc) ? HOST : creditsHtml();
}
renderCredits.patch = function patchCredits(body, ctx) {
  const host = hostIn(body);
  if (host && !host.firstElementChild) IRON.patch(host, () => renderCredits.patch(body, ctx), (m) => { host.innerHTML = m.creditsBody(); });
};
renderCredits.act = function actCredits() { return false; };
