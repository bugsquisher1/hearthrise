// src/shell/coach-rest.js — HOW LONG A COACH CARD STAYS OPEN (split out of launcher-coach.js by job: when a card folds, not what it says).
// launcher-coach.js re-exports both, so its readers and tests keep one door. Display scratch per character: gates, spends and stores nothing.
import { huntOf } from '../session/hunt-sections.js';

/** How long a card stays up before a later one replaces it: about 4 words a second, 4 to 9 s. */
export function readMs(card) {
  const words = String(card.title + ' ' + card.text).split(/\s+/).filter(Boolean).length;
  return Math.max(4000, Math.min(9000, 1500 + words * 250));
}

/* THE COACH STANDS ASIDE IN A HUNT (the panel 2026-10-31: What next, Plant your land and the rest sat over the hero for a
   whole hunt): a card open under the hunt bar folds to its title once it has had its reading time, twice over and at least
   COACH_HUNT_OPEN_MS. The player's own press on the tab opens it for good (residue seen = this card, not min). Its ring stays. */
export const COACH_HUNT_OPEN_MS = 20000;
const OPEN_SINCE = new WeakMap();
export function restsNow(ctx, card) {
  /* A card whose title says nothing alone keeps its words (newcomer panel 2026-11-01: "Cash in", "Your first Level"). */
  if (card.holdOpen) return false;
  const cs = ctx.character;
  const now = typeof ctx.now === 'function' ? ctx.now() : null;
  if (now === null) return false;
  const r = cs.record && cs.record.residue ? cs.record.residue.coach : null;
  if (r && r.seen === card.id && r.min !== true) return false;
  /* BACK FROM AN ABSENCE the away line speaks first (away-recap.js): no card opens over the hunt the player came back to */
  const h = huntOf(cs);
  if (r && r.back && h && h.sessionId === r.back) return true;
  const s = OPEN_SINCE.get(cs);
  if (!s || s.id !== card.id) { OPEN_SINCE.set(cs, { id: card.id, since: now }); return false; }
  return now - s.since >= Math.max(COACH_HUNT_OPEN_MS, 2 * readMs(card));
}
