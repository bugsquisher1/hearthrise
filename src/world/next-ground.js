// ════════════════════════════════════════════════════════════════════════
// src/world/next-ground.js — THE GROUND A PLAYER IS ABOUT TO ENTER IS FETCHED WHILE THEY STAND IN TOWN.
//
// A hunting ground opens whole (./view-sheets.js), so its sheets and the live view's engine, asked for only once the server had started the
// hunt, were 2 s of a new player's first Start Hunt on a slow line (2026-12-27). The pane says which ground is next (src/app/world-pane.js:
// the Mill Cellar while a first party is to come, else the one picked in Hunts), and its files are fetched behind the town:
//   only once the town has all its own sheets, so nothing the player is looking at waits for it
//   only for a ground named for SETTLE_MS, so clicking down the list of grounds fetches none of those passed over
//   once a pane for each ground: what a hunt finds missing it asks for itself, as ever
// Pictures and code only: it starts nothing and the server hears of nothing.
// ════════════════════════════════════════════════════════════════════════
export const SETTLE_MS = 1000;

/**
 * @param {{next: () => string|null, whole: () => boolean, bring: (hunt: string, still: () => boolean) => Promise<any>, now: () => number}} o
 *   next: the hunt the player would enter; whole: the town has its own sheets;
 *   bring: get that hunt's files (`still()`: it is still the one named, asked between its steps)
 */
export function createNextGround(o) {
  const had = new Set();
  let named = null, since = 0;
  return {
    /** Called each town frame. */
    look() {
      const hunt = o.next() || null, t = o.now();
      if (hunt !== named) { named = hunt; since = t; }
      if (!hunt || had.has(hunt) || t - since < SETTLE_MS || !o.whole()) return;
      had.add(hunt);
      /* left for another part way: named again, it is asked for again */
      o.bring(hunt, () => named === hunt).then(() => { if (named !== hunt) had.delete(hunt); }, () => { /* the hunt asks for it itself */ });
    },
  };
}
