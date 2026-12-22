// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/report-cache.js — OPEN A FOUND CACHE FROM THE HUNT REPORT (?ui=iron; Tyler 2026-12-22: "can't open a trunk from this menu but
//   i can from inventory").
//
// Loot Kept's picked find, when it is a sealed cache a hero of the account holds, has an Open beside its Deposit. For the hero on screen it opens
// the Cache window (./cache.js), as the Inventory does. For another hero, whose bag that window does not read, it opens the Inventory's OWN cache panel
// (inventory/slot-doors.js, inventory/cache.js) under the picked line: the same fee, the same ask before gold is spent, the same reasons it is
// off and the same server calls, for the hero who carries it. Nothing here prices, draws or checks a rule.
//   cacheOpenHtml() · cacheBoxHtml() · patchReportCache(group, ctx, v) · actReportCache(ctx, st, action, el, repaint)
// `st.box` (report-stage.js's state) is { item, slot, sc }: the cache, the hero who holds it and the panel's own scratch.
// ════════════════════════════════════════════════════════════════════════
import { cls, prop, attr } from '../../render/paint.js';
import { t } from '../../render/player-text.js';
import { CACHE, cacheGroundOf } from '../../data/ground-caches.js';
import { bagOf, nameOf, shopOf } from '../../session/item-sections.js';
import { runIntent, refusalWords } from '../intent-words.js';
import { cacheLineHtml, patchCacheLine, actCacheDoor } from './inventory/slot-doors.js';

/** The Open press beside Deposit. */
export const cacheOpenHtml = () => '<button type="button" class="hh-tool rp-open" data-hs-act="rare-cache" aria-expanded="false" hidden>' + t('bag.open_cache') + '</button>';
/** The panel's place, under the picked line. */
export const cacheBoxHtml = () => '<div class="rp-cache" hidden>' + cacheLineHtml() + '</div>';

/* the panel's facts, as the Inventory's own state gives them (inventory/state.js), for the hero who holds the cache */
const panelOf = (ctx, box, o) => ({ cs: o, account: ctx.account, sc: box.sc, shop: shopOf(o), qty: new Map((bagOf(o) || []).map((r) => [r.id, r.qty])) });

/**
 * Paint Open and its panel. `pick` the picked find, `own` the heroes holding it, `heroes` the account's, `live` whether the hunt is still on,
 * `newest` whether it is the last hunt. Answers the line under the find's name, or '' to leave the report's own.
 */
export function patchReportCache(group, ctx, { st, pick, own, heroes, live, newest }) {
  const item = pick && cacheGroundOf(pick.it) ? pick.it : null, open = group.querySelector('.rp-open'), host = group.querySelector('.rp-cache');
  if (st.box && (st.box.item !== item || live)) st.box = null;
  /* the hero it was opened on has none left and nothing to pick: the next hero who holds one */
  if (st.box && !st.box.sc.cache && !own.some((o) => o.slot === st.box.slot)) st.box = null;
  if (item && !live && !st.box && own.length) st.box = { item, slot: own[0].slot, sc: { pending: false, msg: '', msgAt: null, cache: null } };
  const holder = st.box ? heroes.find((o) => o.slot === st.box.slot) : null;
  /* the hero on screen has the Cache window (./cache.js), so nothing opens under the line */
  if (holder && holder !== ctx.character) {
    const again = () => { if (typeof ctx.refresh === 'function') ctx.refresh('hunt-summary'); };
    patchCacheLine(host, panelOf(ctx, st.box, holder), { ...ctx, character: holder, peers: () => heroes.filter((o) => o !== holder), refresh: again });
  }
  const shown = !!holder && holder !== ctx.character && !!st.box.sc.cache;
  prop(host, 'hidden', !shown);
  prop(open, 'hidden', !item || !(own.length || (live && newest)));
  prop(open, 'disabled', live || st.pending || (!!st.box && st.box.sc.pending));
  attr(open, 'aria-expanded', String(shown));
  cls(open, 'is-on', shown);
  if (item && live) return refusalWords('hunt_open', 'cache_open');
  if (!item || !own.length) return '';
  /* another hero's find opens for that hero, so the line says whose it is */
  return [t('summary.rp_cache', { count: CACHE.offers }), holder && holder !== ctx.character ? nameOf(holder) : ''].filter(Boolean).join(' · ');
}

/** Open, and the panel's presses; true when the press was this file's. */
export function actReportCache(ctx, st, action, el, repaint) {
  if (action !== 'rare-cache' && !action.startsWith('cache-')) return false;
  const o = st.box ? (typeof ctx.account.characters === 'function' ? ctx.account.characters() : [ctx.character]).find((x) => x.slot === st.box.slot) : null;
  if (!o || el.disabled) return true;
  if (o === ctx.character) { if (action === 'rare-cache') ctx.wm.openTab('cache', st.box.item); return true; }
  const sc = st.box.sc;
  actCacheDoor(panelOf(ctx, st.box, o), action === 'rare-cache' ? 'cache-open' : action, el, repaint, (fn, busy, done, at) => {
    sc.msgAt = at || null;
    return runIntent(sc, repaint, fn, busy, done, o);
  }, st.box.item);
  return true;
}
