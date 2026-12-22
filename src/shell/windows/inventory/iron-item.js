// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/inventory/iron-item.js — THE PICKED STACK'S PANEL IN THE NEW INVENTORY (?ui=iron).
//
// PLAIN ON PURPOSE, AND THE ONLY FILE TO REPLACE when the Item Details window is approved (owner's brief 2026-12-22, prototype only): the
// stack's socket, name, count and price, its one primary press, Deposit, More (every other action, menu.js) and what holds a press off. It
// stands over the hero's facts while a stack is picked. Its hooks are the picked line's own (grid.js patchTools fills them: .hw-pick, .hw-pick-ico,
// .hw-pick-name, .hw-primary, .hw-more, .hw-pick-why, .hw-pick-ways), so every action, gate and word is the same as before the switch.
// ════════════════════════════════════════════════════════════════════════
import { IK } from '../../../render/iron-kit.js';
import { ITEMS } from '../../../data/items.js';
import { huntOf } from '../../../session/hunt-sections.js';
import { prop, attr } from '../../../render/paint.js';
import { t } from '../../../render/player-text.js';

const RARITY = /\br-[a-z]+/g;

/** The rarity gem's class for a socket of item `id` ('' for common and for anything with none). */
export const gemOf = (id) => { const r = ITEMS[id] && ITEMS[id].rarity; return r && r !== 'common' ? ' r-' + r : ''; };

/** The panel (hidden by its sheet until a stack is picked). */
export function itemHtml() {
  return '<div class="hw-pick iv-item">'
    + '<button type="button" class="ik-cell is-close" data-hs-act="item-close" aria-label="' + t('controls.close') + '" title="' + t('controls.close') + '"></button>'
    + '<span class="hw-pick-ico ik-sock"></span><span class="hw-pick-name"><b></b><small></small></span>'
    + IK.btn('', { primary: true, act: 'primary' })
    + IK.btn(t('controls.deposit'), { act: 'deposit-one', cls: 'hw-store-one', attrs: { hidden: true } })
    + IK.btn(t('bag.iv_more'), { act: 'more', cls: 'hw-more', attrs: { 'aria-label': t('satchel.more_for_this_item') } })
    + '<p class="hw-why hw-pick-why" role="status" aria-live="polite"></p><p class="hw-pick-ways"></p></div>';
}

/** What patchTools does not know of this panel: the socket's gem, and Deposit (in town only, for a stack in the bag and not locked; the
    server's own rules still judge the press). */
export function patchItem(root, st) {
  const { sc } = st, id = sc.tab === 'bag' && sc.cursor && st.qty.has(sc.cursor) ? sc.cursor : null;
  const ico = root.querySelector('.hw-pick-ico');
  attr(ico, 'class', ico.className.replace(RARITY, '').trim() + (id ? gemOf(id) : ''));
  const h = huntOf(st.cs), b = root.querySelector('[data-hs-act="deposit-one"]');
  prop(b, 'hidden', !id || !!(h && !h.ended) || !!(st.rules && st.rules.locked.has(id)));
  prop(b, 'disabled', !!sc.pending);
}
