// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/report-cache.js — OPEN A FOUND CACHE FROM THE HUNT REPORT (?ui=iron; Tyler 2026-12-22: "can't open a trunk from this menu but
//   i can from inventory").
//
// Loot Kept's picked find, when it is a sealed cache a hero of the account holds, has an Open beside its Deposit. It opens the Cache window (./cache.js)
// on the hero who holds one, whoever is on screen (review 2026-12-23 H84: the second Strongbox, in another hero's bag, opened an older panel under
// the line), and the find's count falls as they are opened. Nothing here prices, draws or checks a rule.
//   cacheOpenHtml() · cachesLeft(row, holders) · patchReportCache(group, ctx, v) · actReportCache(ctx, st, action, el)
// `st.box` (report-stage.js's state) is the slot of the hero Open is for, or null.
// ════════════════════════════════════════════════════════════════════════
import { prop } from '../../render/paint.js';
import { t } from '../../render/player-text.js';
import { CACHE, cacheGroundOf } from '../../data/ground-caches.js';
import { bagOf, nameOf } from '../../session/item-sections.js';
import { cachesOf } from '../../session/ground-caches.js';
import { refusalWords } from '../intent-words.js';

/** The Open press beside Deposit. */
export const cacheOpenHtml = () => '<button type="button" class="hh-tool rp-open" data-hs-act="rare-cache" hidden>' + t('bag.open_cache') + '</button>';

const heldBy = (o, item) => (bagOf(o) || []).reduce((n, r) => n + (r.id === item ? r.qty : 0), 0);
/* a cache paid for whose rewards still wait for the pick: it has left the bag, and Open leads back to it */
const owes = (o, item) => { const q = cachesOf(o).q; return !!q && !!q.offer && q.offer.item === item; };

/** How many of a find are still there to open: a cache's, never more than the hunt found; any other find's is what the hunt found. */
export const cachesLeft = (row, holders) => (cacheGroundOf(row.it) ? Math.min(row.n, holders.reduce((n, o) => n + heldBy(o, row.it), 0)) : row.n);

/**
 * Paint Open. `pick` the picked find, `own` the heroes holding it, `heroes` the account's, `live` whether the hunt is still on, `newest` whether it is
 * the last hunt. Answers the line under the find's name, or '' to leave the report's own.
 */
export function patchReportCache(group, ctx, { st, pick, own, heroes, live, newest }) {
  const item = pick && cacheGroundOf(pick.it) ? pick.it : null, open = group.querySelector('.rp-open');
  const holder = !item || live ? null : heroes.find((o) => owes(o, item)) || own.find((o) => o === ctx.character) || own[0] || null;
  st.box = holder ? holder.slot : null;
  prop(open, 'hidden', !item || !(holder || (live && newest)));
  prop(open, 'disabled', live || st.pending);
  if (item && live) return refusalWords('hunt_open', 'cache_open');
  /* a party's find opens for the hero who holds it, so the line says whose it is */
  return holder ? [t('summary.rp_cache', { count: CACHE.offers }), heroes.length > 1 ? nameOf(holder) : ''].filter(Boolean).join(' · ') : '';
}

/** Open's press; true when it was this file's. */
export function actReportCache(ctx, st, action, el) {
  if (action !== 'rare-cache') return false;
  if (!el.disabled && st.box !== null && st.loot) ctx.wm.openTab('cache', st.loot + '@' + st.box);
  return true;
}
