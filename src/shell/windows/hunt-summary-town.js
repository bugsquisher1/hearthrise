// ═══════════════════════════════════════════════════════════
// src/shell/windows/hunt-summary-town.js: THE HUNT SUMMARY'S TOWN ROWS, and when they are counted.
//
// Split from windows/hunt-summary.js (client-module-size MS-1) when the report learned to open before the bags are weighed (2026-12-27).
// ═══════════════════════════════════════════════════════════
import '../../data/text/late/quests.js';
import { t } from '../../render/player-text.js';
import { gearRead } from '../gear-use.js';
import { townStepsOf } from '../back-in-town.js';
import { companyRows } from '../company-chores.js';
import { crewOf } from '../crew.js';
import { ironOn } from './hunt-summary-iron.js';

/* The Back in town steps pressed on this card (by its session id), each with its title as pressed, so a step with nothing left reads
   Done and stays saying what it did. Display only. */
export const didOf = (sc, id) => { let d = sc.did.get(id); if (!d) { d = new Map(); sc.did.clear(); sc.did.set(id, d); } return d; };
/* The junk this card's Sell took with no plan (its step's `fresh`), what "Always sell these" offers, by hero slot (a company row sells each
   hero's own). Display only: a reload forgets the offer, never a plan (the plans are the server's). */
const soldOf = (sc, id, slot) => (sc.sold.id === id && Array.isArray(sc.sold.bySlot[slot]) ? sc.sold.bySlot[slot] : []);
/* One hero's own rows, and the card's: this hero's with every other hero of the account home from its party folded in (QA pass 18 P1-1:
   the card offered only the leader's Equip and Sell while a recruit's bag filled; ../back-in-town.js companyTown). */
export const ownTown = (ctx, h, sc, id, spent) => townStepsOf(h, didOf(sc, id), soldOf(sc, id, h.slot), id, spent, ctx.peers(), (q) => t('quests.one_' + q + '_t'));
export const townOf = (ctx, cs, sc, id) => companyRows([cs, ...crewOf(ctx.peers(), cs)], (h, spent) => ownTown(ctx, h, sc, id, spent));
/* THE REPORT OPENS FIRST, ITS SPARE GEAR IS COUNTED BEHIND IT (2026-12-27): weighing every hero's bag was over half of what held the page as the report opened. So a
   card's first paint under ?ui=iron leaves the town rows and the loot's marks out (`waits`), then a hero is weighed a task (each answer is kept: ../loot-for.js, ../upgrade-plan.js) and the card
   is painted whole. The window itself still opens in the server answer's own turn (WK-6). */
const WEIGHED = new WeakMap();
export function townIn(ctx, cs, sc, id) {
  const view = ctx.doc && ctx.doc.defaultView, had = WEIGHED.get(cs);
  if (had && had.id === id ? had.done : !ironOn(ctx) || !view || !view.requestAnimationFrame) return townOf(ctx, cs, sc, id);
  if (!had || had.id !== id) {
    const at = { id, done: false }, left = [cs, ...crewOf(ctx.peers(), cs)];
    WEIGHED.set(cs, at);
    const next = () => {
      if (WEIGHED.get(cs) !== at) return;
      const h = left.shift();
      if (h) { ownTown(ctx, h, sc, id, 0); view.setTimeout(next); return; }
      gearRead(ctx);
      at.done = true;
      view.setTimeout(() => ctx.refresh('hunt-summary'));
    };
    view.requestAnimationFrame(() => view.setTimeout(next));
  }
  return { steps: [], primary: 'again', waits: true };
}
