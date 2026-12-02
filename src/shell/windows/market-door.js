// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/market-door.js — THE WEIGHHOUSE'S DOOR, AND THE BAG'S WAY INTO ITS SELL TAB (lane/boot-doors, SITE-10).
//
// The window (./market/index.js, its tabs, ../market-model.js) loads the first time it opens (../window-door.js).
// "List on the market" in the bag opens it ON ONE STACK. The stack waits here, beside the tab the window manager holds, until the
// window takes both (market/state.js patchReads): a first open has no window yet to write it into. One a hero; a stack whose tab was
// never taken (the window was shut while it loaded) goes with that tab, so the next plain opening is a plain opening.
// ════════════════════════════════════════════════════════════════════════
import { windowDoor } from '../window-door.js';

export const renderMarket = windowDoor('market', new URL('./market/index.js', import.meta.url).href + new URL(import.meta.url).search, (m) => m.renderMarket);

const STACK = new WeakMap();   // CharacterSession -> { id, source }: asked for, not shown yet

/** Open the Sell tab on one stack: the bag's "List on the market". */
export function offerForSale(ctx, id, source) {
  STACK.set(ctx.character, { id, source });
  ctx.wm.openTab('market', 'sell');
  ctx.refresh('market');
}

/** The stack asked for, or null; asked once. */
export function takeStack(cs) {
  const s = STACK.get(cs) || null;
  STACK.delete(cs);
  return s;
}
