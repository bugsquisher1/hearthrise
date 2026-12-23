// src/shell/windows/inventory/menu.js — THE ITEM'S CONTEXT MENU, AS MARKUP (split from actions.js, which opens it beside the stack and
// answers its presses).
import { kindOf, equipSlotFor, namedFuelOf, cookOf, storeSpent } from '../../bag-model.js';
import { barKind, barIndexOf, barKeyLabel } from '../../bar-assign.js';
import { t } from '../../../render/player-text.js';
import { tw, ironOn, ruleWords } from './iron-words.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { itemName } from '../../widgets/bits.js';
import { eatBlock, loadsAmmo } from './state.js';
import { choicesFor, planBlock } from '../../loot-dispatch.js';
import { namedBlock } from './bury.js';
import { wearBlock } from '../../gear-gate.js';
import { storeWords } from '../../intent-words.js';
import { bundleOutfitOf, bundleUseBlock } from './outfit-bundle.js';
import { tradingShut } from '../market-door.js';
import { cacheGroundOf } from '../../../data/ground-caches.js';
import { huntOf } from '../../../session/hunt-sections.js';
import { nameOf } from '../../../session/item-sections.js';

/** The item's context menu, as markup: every entry the stack has, an entry that is off with its reason on its own visible line under it
    (Tyler 10-25: "if I try to do something and can't, tell me why"; a title is not enough on a phone). A press in flight says nothing:
    the window's line shows it. Display only: each press goes back to actions.js. */
export function menuHtml(ctx, st, id) {
  const sc = st.sc;
  const k = kindOf(id);
  const locked = !!(st.rules && st.rules.locked.has(id));
  const bi = barIndexOf(st.cs, id);
  const off = (on) => (on && !sc.pending ? '' : ' disabled');
  const item = (act, label, on, extra, why) => '<button type="button" role="menuitem" class="hw-mi" data-hs-act="' + act + '"' + (extra || '') + off(on) + '>' + esc(label) + '</button>'
    + (!on && why ? '<small class="hw-mi-why" data-why="' + act + '">' + esc(why) + '</small>' : '');
  let h = '<b class="hw-menu-title">' + esc(itemName(id)) + '</b>';
  /* beside an open Storage (?ui=iron) a press on the bag deposits: the count and Item Details are here, and nothing is selected (store-side.js) */
  if (st.door) h += item('m-put', t('controls.deposit'), true) + (st.qty.get(id) > 1 ? item('m-some', t('chests.some_in'), true) : '') + item('m-look', t('details.title'), true);
  /* ammo a weapon looses loads into the quiver (state.js primaryOf) */
  const loads = loadsAmmo(st, id);
  const block = k === 'gear' || loads ? wearBlock(st.cs, id) || (equipSlotFor(id, st.eq) ? '' : t('bag.no_slot', { item: itemName(id) })) : '';
  if (k === 'gear' || loads) h += item('m-equip', t('controls.equip'), !block, '', block);
  const eatWhy = k === 'food' ? eatBlock(st.cs, id) : '';
  if (k === 'food') h += item('m-eat', t('bag.eat'), !eatWhy, '', eatWhy);
  const nf = namedFuelOf(id);
  const nfWhy = nf ? namedBlock(st.cs, id) : '';
  if (nf) h += item('m-hearth', t('bag.burn'), !nfWhy, '', nfWhy);
  /* an outfit's bundle: Use owns the outfit for this hero (off, with why, once the server says it owns it already) */
  const ubWhy = bundleOutfitOf(id) ? bundleUseBlock(st.cs, id) : '';
  if (bundleOutfitOf(id)) h += item('m-use', t('controls.use'), !ubWhy, '', ubWhy);
  /* a raw food: Cook opens its Cooking job in the Work window (goCook, through the window manager's one door: goto.js) */
  const ck = cookOf(id);
  if (ck) h += item('m-cook', ck.name, true);
  if (cacheGroundOf(id)) h += item('m-cache', t('bag.open_cache'), true);
  if (barKind(id)) h += item('m-bar', bi >= 0 ? tw('bag.on_bar', { key: barKeyLabel(bi) }) : tw('bag.put_on_bar'), !!st.bar && bi < 0, '', st.bar ? '' : t('bag.bar_loading'));
  const sellWhy = locked ? '' : !st.shop ? t('bag.shop_loading') : !st.shop.bids.has(id) ? t('bag.shop_wont') : storeSpent(st.shop, id) ? storeWords(st.shop.store) : '';
  /* "Sell now", never a second "Sell": the Loot plan below holds Sell too (UI audit 2026-11-18) */
  const lockedWhy = locked ? t('bag.locked_first') : '';
  h += item('m-sell', tw('controls.sell_now'), !locked && !sellWhy, '', lockedWhy || sellWhy);
  /* trading off by the server's last market answer: one plain off line, never a press into a paused Weighhouse (market-door.js tradingShut) */
  if (tradingShut(st.cs)) h += item('m-market', t('bag.trading_later'), false, ' data-off-why="' + esc(t('bag.trading_later')) + '"', '');
  else h += item('m-market', tw('controls.list_on_market'), !locked, '', lockedWhy);
  h += giveHtml(st, item);
  h += item('m-lock', locked ? t('controls.unlock') : t('controls.lock'), !!st.rules);
  if (!st.door) h += item('m-select', sc.sel.has(id) ? t('controls.deselect') : t('controls.select'), true);
  h += item('m-link', tw('bag.link'), !!(ctx.account && ctx.account.social));
  /* The loot plan (what Dispatch loot does with it), then the pickup filter: the current one pressed, a plan the
     server would refuse for this item off with its reason on its own visible line (loot-dispatch.js planBlock). */
  const rule = st.rules ? (st.rules.loot[id] || 'keep') : null;
  const bids = st.shop ? st.shop.bids : null;
  const choice = ([v, w]) => {
    const why = planBlock(id, v, bids) || (st.rules ? '' : tw('bag.plans_loading'));
    return item('m-rule', w, !!st.rules && !why, ' data-rule="' + v + '" aria-pressed="' + (rule === v) + '"', why);
  };
  /* the new interface: one rule with its choices side by side, apart from the presses that act now (town review: Deposit and Sell read twice) */
  if (ironOn()) {
    const all = choicesFor(id).map((c) => ({ c, why: planBlock(id, c[0], bids) || (st.rules ? '' : tw('bag.plans_loading')) }));
    return h + '<span class="hw-menu-sub">' + tw('bag.loot_plan') + '</span><span class="hw-menu-rules" role="group" aria-label="' + tw('bag.loot_plan') + '">'
      + all.map(({ c, why }) => '<button type="button" role="menuitem" class="hw-mi" data-hs-act="m-rule" data-rule="' + c[0] + '" aria-pressed="' + (rule === c[0]) + '"' + off(!why) + '>' + esc(ruleWords(c)) + '</button>').join('') + '</span>'
      + [...new Set(all.map((x) => x.why).filter(Boolean))].map((w) => '<small class="hw-mi-why" data-why="m-rule">' + esc(w) + '</small>').join('');
  }
  for (const [group, words] of [['plan', tw('bag.loot_plan')], ['pickup', t('bag.on_pickup')]]) {
    h += '<span class="hw-menu-sub">' + words + '</span><span class="hw-menu-rules" role="group" aria-label="' + words + '">'
      + choicesFor(id).filter((c) => c[2] === group).map(choice).join('') + '</span>';
  }
  return h;
}

const away = (cs) => { const hu = huntOf(cs); return !!(hu && !hu.ended); };

/** The account's other heroes this stack can go to: [{ cs, name }], in slot order. */
export function giveTargets(st) {
  const all = st.account && typeof st.account.characters === 'function' ? st.account.characters() : [];
  return (Array.isArray(all) ? all : []).filter((h) => h && h !== st.cs && Number.isInteger(h.slot) && h.slot !== st.cs.slot && h.status !== 'closed')
    .sort((a, b) => a.slot - b.slot).map((cs) => ({ cs, name: nameOf(cs) || '' })).filter((g) => g.name);
}

/* "Give to <hero>": one entry a hero of the account, off with its reason while either is out hunting (1456 hr_item_give;
   the server refuses the same). The whole stack goes; the UI overhaul may add a count later. */
function giveHtml(st, item) {
  const mine = away(st.cs);
  return giveTargets(st).map((g) => {
    const why = mine ? t('bag.give_in_town') : away(g.cs) ? t('bag.piece_suit_hunting', { name: g.name }) : '';
    return item('m-give', t('bag.piece_give_to', { name: g.name }), !why, ' data-to="' + g.cs.slot + '"', why);
  }).join('');
}
