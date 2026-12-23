// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/character/state.js — THE CHARACTER WINDOW'S SCRATCH.
//
// Display state only, per character: the open tab, the outfit draft (the
// outfit and dyes being tried on, the facing, the search, the owned filter,
// the region being dyed), the death row that is open, and the one intent in
// flight. Nothing reads it but this window and nothing spends it: the worn
// outfit is the server's `outfit` section until Save's answer re-reads it.
// ════════════════════════════════════════════════════════════════════════

import { holdAsks } from '../../armed-ask.js';

const SCRATCH = new WeakMap();

/** This character's Character-window scratch (made on first use). */
export function scratchOf(cs) {
  let s = SCRATCH.get(cs);
  if (!s) {
    s = holdAsks('character', { tab: 'sheet', pending: false, msg: '',
      /* the sheet ask: one per opening (due → asking → done), then one per stale version, never two at once */
      opening: 'due', sheetAsked: null, sheetAsking: false,
      /* the outfit draft (null = not started: follow the server) */
      draft: null, dir: 0, query: '', ownedOnly: false, region: null,
      /* what a color save costs, as this window last read it (hr_hero_colors_view), null until it answers: never in the envelope */
      price: null, priceAsking: false, priceAskedAt: 0,
      openDeath: null,
      /* Rename Hero while it is open (iron-rename.js): its press in flight and what it says */
      ren: /** @type {{ pending: boolean, msg: string }|null} */ (null),
      /* the Faction tab's open confirm: 'swap' or 'cancel' while it asks, else null (faction.js) */
      fxAsk: /** @type {string|null} */ (null),
      /* the Talents tab (talents.js): the route being planned (undefined: the server's), the skill open, the price Start over asked about */
      tlDraft: undefined, tlOpen: undefined, tlReset: /** @type {number|null} */ (null), tlCard: /** @type {any} */ (null) }, { fxAsk: null, tlReset: null });
    SCRATCH.set(cs, s);
  }
  return s;
}
