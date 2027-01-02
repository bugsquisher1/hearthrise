// ════════════════════════════════════════════════════════════════════════
// src/render/ui-style.js — THE PLAYER'S PICK OF AN INTERFACE (Settings, Interface Style): the new one or today's, on this touch screen. The switch
// itself is ./ui-skin.js, which the sign-in screen loads; this half is the game's.
// ════════════════════════════════════════════════════════════════════════
import { asks, COMPUTER_QUERY, kept, UI_PICKS, UI_SKIN_KEY, UI_TEAM_KEY } from './ui-skin.js';

/** Is there a choice? On every phone and tablet; never on a computer, which has the new one alone, nor while it is off for everyone. */
export const styleOffered = (win) => !asks(win, COMPUTER_QUERY) && kept(win, UI_TEAM_KEY) !== 'off';

/** Keep the pick (the screen's and its phone's, ./phone-look.js) and load the page again in it, without the address's own ?ui= and ?phone=, which would win. */
export function setStyle(win, pick) {
  if (!UI_PICKS.includes(pick)) return false;
  const store = win.HearthriseStorage, at = new URL(win.location.href), was = at.href;
  if (store) {
    store.set(UI_SKIN_KEY, pick);
    /* New is what a phone draws by itself, so it leaves no word behind: v0.3.64, were it put back, would read a kept 'new' as its own unfinished copy */
    if (pick === 'iron') store.remove('hr-phone-look'); else store.set('hr-phone-look', 'old');
  }
  for (const k of ['ui', 'phone']) at.searchParams.delete(k);
  if (at.href !== was) win.location.replace(at.href); else win.location.reload();
  return true;
}
