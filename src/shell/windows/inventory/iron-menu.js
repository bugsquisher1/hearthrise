// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/inventory/iron-menu.js — AN ITEM'S CONTEXT MENU UNDER ?ui=iron, AS MARKUP (loads with the Inventory: iron.js).
//
// Today's menu (menu.js) keeps its entries, its server rules and its presses (actions.js answers both); this one says them in Item Details'
// words (item-presses.js), so an act has one name wherever it is pressed: "Sell for 116 gp" is the sale, "Sell" under Loot Rule the rule. Why an
// entry is off stands under it in two or three words. The Loot Rule is one group, its pickup filter ("Ignore") one of its choices.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/chests.js';
import '../../../data/text/late/details.js';
import { gold } from '../../../render/format.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { t } from '../../../render/player-text.js';
import { huntOf } from '../../../session/hunt-sections.js';
import { cacheGroundOf } from '../../../data/ground-caches.js';
import { busyWords } from '../../training-words.js';
import { itemName } from '../../widgets/bits.js';
import { kindOf, equipSlotFor, namedFuelOf, cookOf, storeSpent } from '../../bag-model.js';
import { barKind, barIndexOf } from '../../bar-assign.js';
import { choicesFor, planBlock } from '../../loot-dispatch.js';
import { wearBlock } from '../../gear-gate.js';
import { tradingShut } from '../market-door.js';
import { eatBlock, loadsAmmo } from './state.js';
import { namedBlock } from './bury.js';
import { bundleOutfitOf, bundleUseBlock } from './outfit-bundle.js';
import { giveTargets, MENU } from './menu.js';
import { heroRows, huntHold, skillWord, wornName } from './item-facts.js';
import { heroFacts, itemOf, ringsOf } from '../../item-verdicts.js';

const out = (cs) => { const h = huntOf(cs); return !!(h && !h.ended); };

/* why Equip is off, short: the Level or skill it asks, else the hunt's rule; `block` is the server's rule in full (gear-gate.js) */
function wearWhy(st, id, block) {
  if (!block) return '';
  const mine = heroRows(st, { id }).find((r) => r.hero.slot === st.cs.slot), need = mine && mine.need;
  if (need) return need.req === 'level' ? t('item.need_level', { level: need.level }) : t('item.need_skill', { skill: skillWord(need.req), level: need.level });
  const h = mine && huntHold(mine, id, null);
  return h ? h.why || t('details.why_town') : block;
}

/* the viewed hero wears this very item: Equip would change nothing (over a Rare of it, it is a swap: 1716-plain-over-rare.sql) */
const isCopy = (st, id) => heroRows(st, { id }).some((r) => r.copy && r.hero.slot === st.cs.slot);

/** The menu for the stack `id`. */
export function ironMenuHtml(ctx, st, id) {
  const { sc, shop, rules } = st, k = kindOf(id), town = t('details.why_town'), away = out(st.cs), locked = !!(rules && rules.locked.has(id));
  const item = (act, label, why = '', extra = '', on = true) => '<button type="button" role="menuitem" class="hw-mi" data-hs-act="' + act + '"' + extra + (on && !why && !sc.pending ? '' : ' disabled') + '>' + esc(label) + '</button>'
    + (why && why !== label ? '<small class="hw-mi-why" data-why="' + act + '">' + esc(why) + '</small>' : '');
  let h = '<b class="hw-menu-title">' + esc(itemName(id)) + '</b>';
  /* beside an open Storage a press on the bag deposits: the count and Item Details are here, and nothing is selected (store-side.js) */
  if (st.door) h += item('m-put', t('controls.deposit')) + (st.qty.get(id) > 1 ? item('m-some', t('chests.some_in')) : '') + item('m-look', t('details.title'));
  /* no finger free: which ring it goes over, as Item Details asks */
  const me = k === 'gear' ? heroFacts(st.cs) : null, rings = me ? ringsOf(itemOf(id), me) : [];
  if (rings.length) for (const x of rings) h += item('m-equip', t('details.replace', { item: wornName(x.worn) }), wearWhy(st, id, wearBlock(st.cs, id, x.slot)), ' data-slot="' + x.slot + '"');
  else if ((k === 'gear' && !isCopy(st, id)) || loadsAmmo(st, id)) h += item('m-equip', t('controls.equip'), wearWhy(st, id, wearBlock(st.cs, id) || (equipSlotFor(id, st.eq) ? '' : t('bag.no_slot', { item: itemName(id) }))));
  if (k === 'food') h += item('m-eat', t('bag.eat'), eatBlock(st.cs, id) ? t('details.why_full') : '');
  if (namedFuelOf(id)) h += item('m-hearth', t('details.burn'), away ? town : namedBlock(st.cs, id));
  if (bundleOutfitOf(id)) h += item('m-use', t('details.unlock_outfit'), bundleUseBlock(st.cs, id) ? t('details.why_owned') : '');
  const cook = cookOf(id);
  if (cook) h += item('m-cook', cook.name);
  if (cacheGroundOf(id)) h += item('m-cache', t('details.open_cache'), away ? town : '');
  if (barKind(id) && st.bar && barIndexOf(st.cs, id) < 0) h += item('m-bar', t('details.to_bar'));
  const bid = shop && shop.bids.has(id) ? shop.bids.get(id) : null, sealed = locked ? t('details.why_locked') : '';
  h += item('m-sell', bid === null ? t('controls.sell') : t('details.sell_for', { gold: gold(bid * (st.qty.get(id) || 1)) }),
    sealed || (!shop ? t('bag.shop_loading') : bid === null ? t('details.why_no_sale') : storeSpent(shop, id) ? t('details.why_day') : ''));
  const shut = tradingShut(st.cs) ? t('details.why_market') : '';
  h += item('m-market', shut || t('bag.iv_market'), shut || sealed, shut ? ' data-off-why="' + esc(shut) + '"' : '');
  for (const g of giveTargets(st)) h += item('m-give', t('details.give_to', { hero: g.name }), away ? town : out(g.cs) ? busyWords(g.cs, t('details.why_hunting', { hero: g.name }), 'details.why_hero_training', { hero: g.name }) : '', ' data-to="' + g.cs.slot + '"');
  h += item('m-lock', t(locked ? 'details.unlock' : 'details.lock'), '', '', !!rules) + (st.door ? '' : item('m-select', t(sc.sel.has(id) ? 'controls.deselect' : 'controls.select')));
  if (ctx.account && ctx.account.social) h += item('m-link', t('details.link'));
  const now = rules ? rules.loot[id] || 'keep' : null, bids = shop ? shop.bids : null, held = [];
  const choice = ([v, w]) => {
    const no = planBlock(id, v, bids);
    if (no && !held.includes(no) && !(v === 'sell' && no === t('shell.shop_wont_buy_this'))) held.push(no);   // the sale's own line said it
    return '<button type="button" role="menuitem" class="hw-mi" data-hs-act="m-rule" data-rule="' + v + '" aria-pressed="' + (now === v) + '"' + (no ? ' title="' + esc(no) + '"' : '') + (rules && !no && !sc.pending ? '' : ' disabled') + '>' + esc(w) + '</button>';
  };
  const head = esc(t('bag.iv_rule'));
  h += '<span class="hw-menu-sub">' + head + '</span><span class="hw-menu-rules" role="group" aria-label="' + head + '">' + choicesFor(id).map(choice).join('') + '</span>';
  return h + held.concat(rules ? [] : [t('bag.iv_rules_loading')]).map((w) => '<small class="hw-mi-why" data-why="m-rule">' + esc(w) + '</small>').join('');
}

MENU.draw = ironMenuHtml;
