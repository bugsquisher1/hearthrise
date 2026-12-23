// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/market-door.js — THE WEIGHHOUSE'S DOOR, AND THE BAG'S WAY INTO ITS SELL TAB (lane/boot-doors, SITE-10).
//
// The window (./market/index.js, its tabs, ../market-model.js) loads the first time it opens (../window-door.js).
// "List on the market" in the bag opens it ON ONE STACK. The stack waits here, beside the tab the window manager holds, until the
// window takes both (market/state.js patchReads): a first open has no window yet to write it into. One a hero; a stack whose tab was
// never taken (the window was shut while it loaded) goes with that tab, so the next plain opening is a plain opening.
// ════════════════════════════════════════════════════════════════════════
import { windowDoor } from '../window-door.js';
import { marketSheet } from '../lazy-sheet.js';

export const renderMarket = windowDoor('market', new URL('./market/index.js', import.meta.url).href + new URL(import.meta.url).search, (m) => m.renderMarket, marketSheet);

const STACK = new WeakMap();   // CharacterSession -> { id, source }: asked for, not shown yet

/** Open the Sell tab on one stack: the bag's "List on the market". */
export function offerForSale(ctx, id, source) {
  STACK.set(ctx.character, { id, source });
  ctx.wm.openTab('market', 'sell');
  ctx.refresh('market');
}

/* TRADING OFF (blind playthrough 2026-12-13, C2-F3: "List on market" opened a Weighhouse that read "Trading paused" on every row): the
   server's last market answer for a hero, its rules' `enabled` (hr_market_rules) or a market_closed refusal. Until one is read the bag
   offers the press as before. CharacterSession -> true while trading is off. Display only: the server judges every listing. */
const SHUT = new WeakMap();
/* ...and the last answer for any hero: the rules are the market's, the same for every hero, so a hero the page opened after the answer (a
   recruit, a party card picked with the bag open) reads it until its own comes (play-through 2026-12-22: each such bag asked a closed
   market and was refused 409 market_closed). true while trading is off. */
let lastShut = null;

/** What the server's market answer said for this hero: `open` false is trading off. */
export function noteTrading(cs, open) {
  if (cs && typeof cs === 'object') { SHUT.set(cs, open === false); lastShut = open === false; }
}

/** The same from the server's raw rules (hr_market_rules `enabled`), for a reader loaded with the page (../market-watch.js): the window's
    model (../market-model.js rulesOf) loads on need (tests/module-preload.mjs MP-7). Rules it cannot read say nothing. */
export function noteTradingRules(cs, raw) {
  if (raw && typeof raw === 'object' && typeof raw.enabled === 'boolean') noteTrading(cs, raw.enabled);
}

/** Is trading off for this hero, by the server's last market answer? Pure read. */
export const tradingShut = (cs) => !!cs && (SHUT.has(cs) ? SHUT.get(cs) === true : lastShut === true);

/** The stack asked for, or null; asked once. */
export function takeStack(cs) {
  const s = STACK.get(cs) || null;
  STACK.delete(cs);
  return s;
}
