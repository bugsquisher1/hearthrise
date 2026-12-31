// ════════════════════════════════════════════════════════════════════════
// src/render/ui-style.js — THE PLAYER'S PICK OF AN INTERFACE (Settings, Interface Style): the new one or today's, on this touch screen. The switch
// itself is ./ui-skin.js, which the sign-in screen loads; this half is the game's.
// ════════════════════════════════════════════════════════════════════════
import { phoneQuery } from './mobile-query.js';
import { asks, COMPUTER_QUERY, kept, pickOf, UI_PICKS, UI_SKIN_KEY, UI_TEAM_KEY } from './ui-skin.js';

/** Is there a choice? Where the team turned the new one on, or this device picked before; never on a
    computer, which has the new one alone, never on a phone, never while it is off for everyone. */
export const styleOffered = (win) => !asks(win, COMPUTER_QUERY) && !asks(win, phoneQuery(win)) && !win.document?.documentElement?.hasAttribute?.('data-upright') && kept(win, UI_TEAM_KEY) !== 'off' && (kept(win, UI_TEAM_KEY) === 'iron' || !!pickOf(win));

/** Keep the pick and load the page again in it, without the address's own ?ui=, which would win. */
export function setStyle(win, pick) {
  if (!UI_PICKS.includes(pick)) return false;
  if (win.HearthriseStorage) win.HearthriseStorage.set(UI_SKIN_KEY, pick);
  const at = new URL(win.location.href);
  if (at.searchParams.has('ui')) { at.searchParams.delete('ui'); win.location.replace(at.href); } else win.location.reload();
  return true;
}
