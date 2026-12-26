// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/inventory/iron-more.js — THE INVENTORY'S MORE UNDER ?ui=iron: what a player reaches for now and then, folded over the window
// from its foot. The other sorts, what the worn armor weights give, what the bag is worth, then the presses, all one width: old junk's one sale
// (only while some is held), Loot Rules (in town), Select Outgrown Gear, Apply Loot Rules and the copy of another hero's; Advanced View last.
// The presses are the Inventory's own (actions.js); grid.js patches theirs through the same class hooks. Display only.
// ════════════════════════════════════════════════════════════════════════
import { IK } from '../../../render/iron-kit.js';
import { attr, markup, prop } from '../../../render/paint.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { t } from '../../../render/player-text.js';
import { wornShares, weightSentence, WEIGHT_ORDER } from '../../../data/armour-weights.js';
import { equipmentOf } from '../../../session/item-sections.js';
import { BAG_SORTS } from '../../bag-model.js';
import { bagToolsHtml } from './grid.js';
import { planCopyHtml } from './plan-copy.js';
import { junkIds } from './iron-kinds.js';
import { tw } from './iron-words.js';

const press = (act, word, more = '', cls = '') => '<button type="button" class="hh-tool' + cls + '" data-hs-act="' + act + '"' + more + '>' + esc(word) + '</button>';

export const moreHtml = () => '<details class="hs-more iv-more"><summary class="hh-tool">' + t('bag.iv_more') + '</summary><div class="hs-more-in ik-panel">'
  + '<div class="iv-sorts" role="group" aria-label="' + esc(t('controls.sort')) + '"><span>' + esc(t('controls.sort')) + '</span>'
  + BAG_SORTS.map(([id, l]) => '<button type="button" class="hh-tool is-link" data-hs-act="sort-by" data-sort="' + id + '">' + esc(l) + '</button>').join('') + '</div>'
  + '<div class="iv-facts"><div class="iv-weights" title="' + esc(WEIGHT_ORDER.map(weightSentence).join(' ')) + '"></div>'
  + '<div class="ik-row"><span>' + esc(t('bag.iv_worth')) + '</span><b class="hw-value is-gold"></b></div></div>'
  + '<div class="iv-lows">' + press('all-heroes', t('bag.iv_heroes'), '', ' iv-heroes') + '<button type="button" class="hh-tool iv-grow" data-hs-act="bag-grow" hidden></button></div>' + press('sell-junk', t('bag.iv_sell_junk'), ' hidden') + press('tab', t('bag.iv_rules'), ' data-tab="hunt" hidden', ' iv-rules') + bagToolsHtml()
  + '<div class="iv-dispatch">' + press('dispatch', tw('controls.dispatch_loot')) + '<p class="hw-why hw-dispatch-why" role="status" aria-live="polite"></p></div>' + planCopyHtml()
  + '<label class="hw-adv-toggle"><input type="checkbox" data-hs-act="advanced"> ' + tw('satchel.advanced_view') + '</label></div></details>';

/* "Heavy Armor  6/6, +28% Health": the pieces worn of the full set, and what they give (../../../data/armour-weights.js) */
const NAME = Object.freeze({ heavy: 'bag.iv_heavy', medium: 'bag.iv_medium', light: 'bag.iv_light' });
const shareWords = (x) => t(x.pool === 'hp' ? 'bag.iv_share_hp' : x.pool === 'mana' ? 'bag.iv_share_mana' : 'bag.iv_share', { n: x.n, of: x.of, pct: x.pct });

/** Paint what grid.js does not: the sort that stands, the armor worn, Advanced View and the junk press. `out`: a hunt runs. */
export function patchMore(root, st, out) {
  const more = root.querySelector('.iv-more'), junk = more.querySelector('[data-hs-act="sell-junk"]');
  for (const b of more.querySelectorAll('[data-hs-act="sort-by"]')) attr(b, 'aria-pressed', String(b.getAttribute('data-sort') === st.prefs.sort));
  markup(more.querySelector('.iv-weights'), wornShares(equipmentOf(st.cs)).map((x) => IK.row(t(NAME[x.w]), shareWords(x))).join(''));
  prop(more.querySelector('.iv-rules'), 'hidden', out);
  prop(more.querySelector('[data-hs-act="advanced"]'), 'checked', st.prefs.advanced);
  prop(junk, 'hidden', st.sc.tab !== 'bag' || !st.shop || !junkIds(st.items, st.rules).length);
  prop(junk, 'disabled', st.sc.pending);
}

/* MORE folds away on the next press outside it, on the junk sale, whose question shows under the bag, and on Loot Rules, whose page takes its place. One listener a window body. */
const folding = new WeakSet();
export function foldMore(root) {
  if (folding.has(root)) return;
  folding.add(root);
  root.addEventListener('click', (e) => {
    const more = root.querySelector('.iv-more[open]');
    if (more && (!more.contains(e.target) || e.target.closest('[data-hs-act="sell-junk"], .iv-rules, .iv-lows'))) more.open = false;
  });
}
