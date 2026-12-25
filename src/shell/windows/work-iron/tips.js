// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/work-iron/tips.js — THE ITEM CARD OVER EVERYTHING WORK NAMES (?ui=iron; a player, 2026-12-25: "Why can't I hover over these to see
// what they do").
//
// A mouse over, the keyboard on or a tap on a `data-wk-item` (a job in the list, a material, the finished item, the next unlock, a Party Supplies row) or
// a workstation's material shows the item card every window shows (../item-tip.js), read for the hero picked in the hero row. Display only.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/details.js';
import { t } from '../../../render/player-text.js';
import { showTip, hideTip } from '../item-tip.js';
import { heroGroundOf } from '../../widgets/first-target.js';
import { shopOf, skillLevelsOf, heldOf } from '../../../session/item-sections.js';
import { levelOf } from '../../../session/character-sections.js';
import { imbueOfItem, imbueWornFrom } from '../../imbue-words.js';

/* a workstation's materials are the shared table's rows (../work-bench.js goodsHtml), its gold row no item */
const ITEM = '[data-wk-item], .wk-goods tr[data-item]:not([data-item="gold"])';

/** The attributes of an item that is no button of its own: the card's id, and a stop for the keyboard. */
export const tipAttrs = (id) => ' data-wk-item="' + id + '" tabindex="0"';

/** The card's facts for `id`, the server's: what the Shop pays for one held, who sells it, what it asks of this hero. An imbuement over the hero's Level
    still says what it does (its card is read at the Level it is worn from), with that Level as its last row. */
export function tipFacts(cs, id) {
  const shop = shopOf(cs), lv = levelOf(cs), held = (heldOf(cs) || {})[id] || 0, imb = imbueOfItem(id), from = imb && lv ? imbueWornFrom(imb) : null, early = from !== null && lv.level < from;
  return { qty: held, bid: shop && held && shop.bids.has(id) ? shop.bids.get(id) : undefined, offers: shop ? shop.offers : null, ground: heroGroundOf(cs), skills: skillLevelsOf(cs),
    level: early ? from : lv ? lv.level : null, rows: early ? [[t('details.need_level'), String(from)]] : [] };
}

/* the hero each window shows, as its last drawing had it */
const HERO = new WeakMap();

/** Each drawing hands the hero picked now; the window's root listens once. */
export function watchTips(root, picked) {
  const first = !HERO.has(root);
  HERO.set(root, picked);
  if (!first) return;
  const doc = root.ownerDocument, at = (e) => (e.target && e.target.closest ? e.target.closest(ITEM) : null);
  const show = (e) => {
    const el = at(e), cs = el ? HERO.get(root) : null;
    /* a press leaves the focus on a job: only the keyboard's own focus opens a card */
    if (!cs || (e.type === 'focusin' && !el.matches(':focus-visible'))) return;
    /* the tool's wear line has words of its own */
    if (e.target.closest('.wk-tool-tip')) { hideTip(doc); return; }
    const id = el.getAttribute('data-wk-item') || el.getAttribute('data-item');
    showTip(doc, el, id, tipFacts(cs, id));
  };
  const hide = (e) => { const el = at(e); if (el && !(e.relatedTarget && el.contains(e.relatedTarget))) hideTip(doc); };
  for (const type of ['mouseover', 'focusin']) root.addEventListener(type, show);
  for (const type of ['mouseout', 'focusout']) root.addEventListener(type, hide);
}
