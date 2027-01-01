// src/shell/coach-late.js — WHAT THE COACH'S BOX WAITS FOR (launcher-coach.js): it is drawn with an answer, never by the clock, so what comes
// between two answers asks for its drawing.
//   drawAgain(account)   the page drawn once more       offerOf(ctx)   the time offer's card (time-offer-card.js), fetched with the first offer the
//   server makes (once in days, so the town never carries it: SITE-10), or null until it is here: the tip stands meanwhile
import { bodyLoader } from './body-loader.js';

export const drawAgain = (account) => { if (account && typeof account.redraw === 'function') account.redraw('coach'); };
export const OFFER = bodyLoader(new URL('./time-offer-card.js', import.meta.url).href + new URL(import.meta.url).search, 'controls.loading');
export function offerOf({ character: cs, account }) {
  const all = cs && typeof cs.read === 'function' ? cs.read('time_blocks') : null;
  if (!OFFER.body && all && all.offer) OFFER.load(() => drawAgain(account));
  return OFFER.body;
}
