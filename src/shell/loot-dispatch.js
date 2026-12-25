// ════════════════════════════════════════════════════════════════════════
// src/shell/loot-dispatch.js — THE LOOT PLAN AND "DISPATCH LOOT".
//
// Tyler 2026-10-25: every item carries a destination plan — Keep in bag, Deposit
// in storage, Sell — and nothing moves at pickup any more; "Dispatch loot" runs the
// plans in town (hr_loot_dispatch, supabase/migrations/2027-01-23-loot-dispatch.sql).
// "Don't pick up" stays the pickup filter, a choice of its own. The server owns
// every number: this module names the choices, says why a control is off from the
// server's own sections, and turns the server's ONE answer into one line.
//   lootChoices / planWords       the three plans and the pickup filter, in menu order
//   planBlock(id, plan, bids)     why a plan is off for this item, or ''
//   dispatchBlock(cs)             why Dispatch loot is off right now, or ''
//   dispatchWords(answer, bids)   "Stored 9 stacks, sold 5 for 1,240 gp. 2 didn't fit: Storage is full." and, when the Sell plan's units went
//                                 to players' Wanted first (`to_players`), "Sold 12 Gray Dewclaws to players for 1,400 gp" (+ what the shop
//                                 would have paid, only when `bids`, the shop's bids the press saw, makes it exact)
//   runDispatch(account, cs, sc, repaint)  ONE hr_loot_dispatch (src/session/loot-intents.js); the window's
//                                 controls off until it answers
// The Inventory (its item menu, its This hunt tab, its tools row) and the Storage
// window read this; the bag and Storage change only from the re-read envelope.
// ════════════════════════════════════════════════════════════════════════
import { itemName } from './widgets/bits.js';
import { isStartKit } from './bag-model.js';
import { bagOf, rulesOf, shopOf } from '../session/item-sections.js';
import { huntOf } from '../session/hunt-sections.js';
import { whole, gold } from '../render/format.js';
import { dispatchLoot } from '../session/loot-intents.js';
import { runIntent, refusalWords, storeWords } from './intent-words.js';
import { t } from '../render/player-text.js';
import { busyWords } from './training-words.js';
import { cacheGroundOf } from '../data/ground-caches.js';
import { plannedCaches } from '../session/cache-plans.js';
import { lateImport } from '../utils/late-import.js';
import { toPlayersWords } from './market-demand.js';
import { uiIron } from '../render/ui-skin.js';
/* the cache verbs load on need: only a Dispatch with a planned cache opens one (src/session/ground-caches.js; tools/lib/site-delivery.mjs RUNTIME_MODULES) */
const cacheVerbs = () => lateImport(new URL('../session/ground-caches.js', import.meta.url).href + new URL(import.meta.url).search);

/** The three plans, then the pickup filter: [rule, words, group]. The rule is the server's word (player_item_rules.loot_rule). */
const LOOT_CHOICES = Object.freeze([
  Object.freeze(['keep', t('controls.keep'), 'plan']),
  Object.freeze(['deposit', t('controls.deposit'), 'plan']),
  Object.freeze(['sell', t('controls.sell'), 'plan']),
  Object.freeze(['ignore', t('shell.dont_pick_up'), 'pickup']),
  /* a ground's cache alone (1438-ground-caches.sql): Dispatch loot opens it and keeps the plan's kind (a Trait piece before any) */
  Object.freeze(['open_gear', t('bag.plan_open_gear'), 'plan', 'cache']),
  Object.freeze(['open_parts', t('bag.plan_open_parts'), 'plan', 'cache']),
  Object.freeze(['open_coin', t('bag.plan_open_coin'), 'plan', 'cache']),
]);
/* the new interface's (?ui=iron): one Loot Rule, in title case, its pickup filter one of its four words */
const IRON = Object.freeze({ ignore: 'bag.iv_rule_ignore', open_gear: 'bag.iv_rule_gear', open_parts: 'bag.iv_rule_parts', open_coin: 'bag.iv_rule_coin' });
const worded = ([v, w, ...more]) => [v, IRON[v] && typeof document !== 'undefined' && uiIron(document) ? t(IRON[v]) : w, ...more];
/** Every choice, in the words of the interface drawn. */
export const lootChoices = () => LOOT_CHOICES.map(worded);
/** The choices item `id` is offered: the open plans for a cache alone. */
export const choicesFor = (id) => lootChoices().filter((c) => !c[3] || !!cacheGroundOf(id));
/** The words for a rule the server holds (no rule = Keep in bag). */
export const planWords = (rule) => { const all = lootChoices(); return (all.find((c) => c[0] === rule) || all[0])[1]; };

/* The hero's starting kit may be deposited but takes no Sell plan (hr_loot_plan_refusal 'start_kit'): its practice pieces sell for 1 gp by hand. */
const MOVES = new Set(['deposit', 'sell']);
const OPENS = new Set(['open_gear', 'open_parts', 'open_coin']);

/** Why `plan` is off for item `id`, or '' — the server's two refusals by item, said before the press. `bids`: the shop's.
    The shop's section bids only on what the bag HOLDS (hr_shop_view), so a stack the bag no longer holds (sold at
    the shop after this hunt: playtest 2026-10-29, "Decide once" rang a Sell its row called off) has no bid to read:
    pass `held` false and the server's own refusal answers the press. */
export function planBlock(id, plan, bids, held = true) {
  if (OPENS.has(plan)) return cacheGroundOf(id) ? '' : t('bag.plan_cache_only');
  if (!MOVES.has(plan)) return '';
  if (plan === 'sell' && isStartKit(id)) return t('shell.sell_kit_from_inventory');
  if (plan === 'sell' && held && bids && !bids.has(id)) return t('shell.shop_wont_buy_this');
  return '';
}

/** Why Dispatch loot is off for this hero now, or '' (from the server's bag, rules and hunt; nothing planned = off). */
export function dispatchBlock(cs) {
  const h = huntOf(cs);
  if (h && !h.ended) return busyWords(cs, t('shell.dispatch_loot_works_in_town'));
  const rules = rulesOf(cs), bag = bagOf(cs);
  if (!rules || !bag) return t('shell.loading_bag');
  const planned = bag.some((r) => MOVES.has(rules.loot[r.id]) && !rules.locked.has(r.id) && !(rules.loot[r.id] === 'sell' && isStartKit(r.id))) || plannedCaches(cs).length > 0;
  if (planned) return '';
  /* A plan that has run is not "nothing set" (designer re-read 2026-11-11: that line stood right under "Sold 17 for 5,407 gp."). The words on the
     item menu, and no "in the Inventory (B)" said inside the Inventory (core-loop play 2026-10-30). */
  return Object.values(rules.loot).some((v) => MOVES.has(v) || OPENS.has(v)) ? t('shop.dispatch_all_moved') : t('shop.dispatch_none_set');
}

const stacks = (n) => t('shell.stacks', { count: n, n: whole(n) });
const num = (v) => (Number.isSafeInteger(v) && v > 0 ? v : 0);

/** The server's answer in one line. Every number is the answer's own. */
export function dispatchWords(a, bids) {
  if (!a || typeof a !== 'object') return t('shell.done');
  const stored = num(a.stored && a.stored.stacks), sold = num(a.sold && a.sold.stacks), g = num(a.sold && a.sold.gold);
  const unplaced = num(a.unplaced && a.unplaced.stacks);
  const kept = a.kept || {};
  const did = [];
  if (stored) did.push(t('shell.stored', { stored: stacks(stored) }));
  if (sold) did.push(t('shell.sold_for', { sold: stacks(sold), gold: gold(g) }));
  const players = toPlayersWords(a.to_players, bids);
  const said = [did.length ? did.join(', ').replace(/^./, (c) => c.toUpperCase()) : players.length ? '' : t('shell.nothing_moved')].filter(Boolean).concat(players);
  /* the store's day for town goods: spent by another hero's sale just before this one, or short of a stack */
  const day = { left: num(a.store_left) }, beaten = a.sell_refused === 'store_budget';
  if (beaten) said.push(t('shop.dispatch_unsold'), storeWords(day));
  else if (typeof a.sell_refused === 'string' && a.sell_refused) said.push(t('shop.dispatch_unsold_why', { why: refusalWords(a.sell_refused, 'loot_dispatch') }));
  if (unplaced) said.push(t('shell.didnt_fit_storage_is_full', { unplaced: whole(unplaced) }));
  if (num(kept.locked)) said.push(t('shell.locked_so_kept', { locked: stacks(num(kept.locked)) }));
  if (num(kept.store) && !beaten) said.push(storeWords(day));
  if (num(kept.later)) said.push(t('shell.more_next_press', { later: stacks(num(kept.later)) }));
  return said.join('. ') + '.';
}

/** ONE Dispatch loot for the window whose scratch is `sc`; the answer's line replaces the busy words. */
export function runDispatch(account, cs, sc, repaint) {
  /* the shop's bids as the press sees them: the bag they priced is gone after the answer */
  const shop = shopOf(cs), bids = shop ? new Map(shop.bids) : null;
  return runIntent(sc, repaint, () => dispatchAll(account, cs), t('shell.dispatching_loot'), (r) => [r.dispatch ? dispatchWords(r.dispatch, bids) : '', openedWords(r.opened), storedWords(r.stored)].filter(Boolean).join(' '), cs);
}

/* the moves (hr_loot_dispatch) when any stack is planned to move, then the planned caches opened (src/session/ground-caches.js openPlanned) */
async function dispatchAll(account, cs) {
  const rules = rulesOf(cs), bag = bagOf(cs) || [];
  const moves = !!rules && bag.some((r) => MOVES.has(rules.loot[r.id]) && !rules.locked.has(r.id));
  if (!moves) return openAll(account, cs, null);
  const r = await dispatchLoot(account, cs);
  if (!r.ok || !plannedCaches(cs).length) return r;
  return openAll(account, cs, r.dispatch);
}
async function openAll(account, cs, dispatch) {
  const o = await (await cacheVerbs()).openPlanned(account, cs);
  if (o.refused && !o.opened.length && !dispatch) return o.refused;
  return { ok: true, dispatch, opened: o.opened, stored: o.stored };
}

/** What a full bag sent to Storage, by name, or '' (`ids` the server's answer, src/session/ground-caches.js). */
export const storedWords = (ids) => (Array.isArray(ids) && ids.length ? t('shell.tamsin_stored', { items: [...new Set(ids)].map(itemName).join(', ') }) : '');

/** The planned caches' line: "Opened 4 caches by their plan. 3,120 gp came out of them." Every number is the server's. */
export function openedWords(opened) {
  if (!Array.isArray(opened) || !opened.length) return '';
  const n = opened.reduce((s, o) => s + num(o && o.n), 0), g = opened.reduce((s, o) => s + num(o && o.coin), 0);
  return [t('bag.cache_planned', { count: n }), g ? t('bag.cache_planned_gold', { gold: gold(g) }) : ''].filter(Boolean).join(' ');
}
