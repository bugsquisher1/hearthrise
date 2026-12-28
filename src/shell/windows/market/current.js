// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/market/current.js — BROWSE KEEPS UP WITH WHAT OTHER PLAYERS BUY (Tyler, 2026-12-27).
//
// Browse was read when the window opened and after a press, so a Signature bought on one account stood for sale on every other open Market until
// Refresh, on its own seller's too. The list on screen is read again:
//   once a minute, while the page shows, for LOOKS_MAX minutes after the player's last press here (a Market left open goes quiet)
//   when the player comes back to the page (two game windows side by side), if what stands is older than BACK_MS
//   when the server says goods of this account sold (SocialSession.sales, 1803-market-sale-push.sql)
// Only the list on screen, and never while a press is out, a lost answer is held or a question stands: nothing moves under a purchase. The
// goods list takes a read for every 50 items, so it waits that many times as long. A read decides nothing: the server prices each press.
// ════════════════════════════════════════════════════════════════════════
import { readForSale, readItem, readRares, readWanted, viewOf } from './state.js';
import { WANTED_KIND } from '../../market-wanted.js';
import { RARES_KIND } from './rares.js';
import { askUp } from '../../armed-ask.js';

const EVERY_MS = 60000;
const BACK_MS = 5000;
const LOOKS_MAX = 10;
const PAGE = 50;

const LOOKS = new WeakMap();   // a window's scratch -> { at: the last read of its list, n: reads since a press, here: the player is on the page, sales }
function looksOf(sc) {
  let l = LOOKS.get(sc);
  if (!l) { l = { at: 0, n: 0, here: true, sales: 0 }; LOOKS.set(sc, l); }
  return l;
}

const soldCount = (ctx) => (ctx.account && ctx.account.social && ctx.account.social.sales) || 0;
/** The window's lists are being read now (its opening, Refresh). */
export function lookedNow(ctx, sc) { Object.assign(looksOf(sc), { at: Date.now(), sales: soldCount(ctx) }); }
/** The player pressed something here: the minutes count again. */
export function pressedHere(sc) { looksOf(sc).n = 0; }

const asked = (sc) => !!(sc.pending || sc.gesture || sc.buyAsk || sc.rareAsk || askUp(sc));

/** One paint of the open window: read the list on screen again when it is due. */
export function keepCurrent(ctx, cs, sc) {
  const l = looksOf(sc), doc = ctx.doc, sales = soldCount(ctx);
  const here = !doc.hidden && doc.hasFocus(), back = here && !l.here;
  l.here = here;
  if (back) l.n = 0;
  if (sc.tab !== 'browse' || !sc.rules || sc.closed || doc.hidden || asked(sc)) return;
  const cat = sc.query ? '' : viewOf(cs).cat, goods = cat !== RARES_KIND && cat !== WANTED_KIND;
  const pages = goods && sc.forSale ? Math.max(1, Math.ceil(sc.forSale.length / PAGE)) : 1, age = Date.now() - l.at;
  if (sales === l.sales && !(age >= EVERY_MS * pages && l.n < LOOKS_MAX) && !(back && age >= BACK_MS * pages)) return;
  l.at = Date.now(); l.n += 1; l.sales = sales;
  if (cat === RARES_KIND) { if (sc.rares.rows) readRares(ctx, cs, sc, false, sc.rares.rows.length); return; }
  if (cat === WANTED_KIND) { readWanted(ctx, cs, sc); return; }
  readForSale(ctx, cs, sc);
  if (sc.pick) readItem(ctx, cs, sc, sc.pick);
}
