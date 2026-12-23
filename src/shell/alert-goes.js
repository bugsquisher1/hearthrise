// ════════════════════════════════════════════════════════════════════════
// src/shell/alert-goes.js — WHERE AN ALERT LEADS.
//
// The window each alert's next action opens: the alert line's own button
// (widgets/alerts.js) and the character strip's badge (src/app/character-
// strip.js) read the one table, so a line and its badge always lead to the
// same place. Display only: nothing here sends.
// ════════════════════════════════════════════════════════════════════════
import { huntOf } from '../session/hunt-sections.js';

/** The window an alert's action opens (src/data/alerts.js `action`); `show` opens none (the hero's own screen). */
export const OPENS = Object.freeze({ bag: 'inventory', storage: 'storage', show: null, market: 'market', party: 'hunt-party', chat: 'chat', friends: 'friends', training: 'training', titles: 'character', book: 'wiki', clan: 'clan', talents: 'talents', hunts: 'hunts', bless: 'shop', rename: 'characters', farm: 'farm', seal: 'hunt-summary' });

/** WHERE A HERO'S BADGE TAKES THE PLAYER (src/app/character-strip.js; Tyler 2026-12-20: the strip's "1 alert" said nothing, "if I click it to
    take me to it"): the window its newest line's own button opens, and whether that press would have closed the line (`done`). A line whose
    button sends an intent (Start again, Join, Take, Accept, Add to bar, Rejoin party) never sends from the badge: the window is null and the
    line itself is pointed at, its button left for the player. A hunt line opens that hunt's summary once it has ended. Pure. */
export function alertWindow(a, cs) {
  if (!a) return { win: null, done: false };
  if (a.kind === 'away') return { win: 'away', done: false };
  if (a.action === 'restart') return { win: 'hunt-summary', done: false };
  if (a.action === 'show') { const h = cs ? huntOf(cs) : null; return { win: h && h.ended ? 'hunt-summary' : null, done: !!h && h.ended }; }
  const win = a.action === 'offers' ? 'market' : a.action === 'bless' ? 'shop' : OPENS[a.action] || null;
  return { win, done: !!win };
}
