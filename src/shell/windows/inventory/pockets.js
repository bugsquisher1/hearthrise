// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/inventory/pockets.js — ONE POCKET: THE ITEM SLOT EVERY GRID SHARES.
//
// The Inventory's bag grid and the Storage window draw the same pocket: a sunk
// 36 px square holding the item's 32 px pixel icon at ×1 (a whole-number scale:
// Tyler 10-18, "the items are far too big"), the count in the corner, gear in
// a quiet rim (a Rare or Signature piece in the standout frame its icon
// carries, src/shell/item-standing.js; a named piece that always carries a
// Trait, a Tower weapon, in the Rare frame and named with its Trait), and the
// marks a grid adds (new, locked, the bar key). Built once per stack, patched
// in place. Display only.
// ════════════════════════════════════════════════════════════════════════
import { kindOf } from '../../bag-model.js';
import { text, cls } from '../../../render/paint.js';
import { whole, short } from '../../../render/format.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { glyphSvg } from '../../launcher.js';
import { MOBILE_QUERY } from '../../../render/mobile-query.js';
import { itemIconHtml } from '../../widgets/bits.js';
import { nameWithTraits } from '../../piece-words.js';
import { rowNeed } from '../../gear-gate.js';
import { dec } from '../../../data/lang.js';
import { useMarkOf } from '../../item-use.js';

/** A corner count in four characters: 1.4k, 12k, 1.2kk, rounded DOWN (a stack never reads more than it holds; format.js short rounds). Pure. */
export function cornerCount(qty) {
  if (qty < 1000) return whole(qty);
  const v = qty < 1e6 ? qty / 1e3 : qty / 1e6;
  return dec(v < 10 ? Math.floor(v * 10) / 10 : Math.floor(v)) + (qty < 1e6 ? 'k' : 'kk');
}

/** A pocket's markup for item `id`; `act` is its [data-hs-act]. Its name carries a named piece's Trait (piece-words.js nameWithTraits). */
export function pocketHtml(id, glyphs, act) {
  /* what the item is mainly for, as a band in its use's colour along the pocket's foot (item-use.js, windows.css .hw-pocket[data-use]) */
  const mark = useMarkOf(id);
  return '<li class="hw-pocket is-' + kindOf(id) + '"' + (mark ? ' data-use="' + mark.key + '"' : '') + ' role="option" tabindex="-1" draggable="true" data-hs-act="' + esc(act || 'pocket') + '" data-item="' + esc(id) + '" aria-label="' + esc(nameWithTraits(id)) + '">'
    + '<span class="hw-ico">' + itemIconHtml(glyphs, id) + '</span>'
    + '<b class="hw-count"></b><i class="hw-new" aria-hidden="true"></i><span class="hw-lock">' + glyphSvg(glyphs, 'uiLock') + '</span><small class="hw-barkey"></small></li>';
}

/** What this hero is short of to wear the pocket's item (gear-gate.js rowNeed): the whole pocket dims under a red wash (windows.css
    .hw-pocket.is-short), the words (", Requires Level 10") go with its name and its card. A red Level number in the corner, beside the gold bar key
    and the count, read as a count ("10" on an Iron Helm: ten helms; inventory review 2026-12-20). */
export function patchNeed(li, cs, id) {
  const need = rowNeed(cs, id);
  cls(li, 'is-short', !!need);
  return need ? ', ' + need : '';
}

/** The count in the corner: nothing for a single item, short above ten thousand; on a phone's 36 px pocket, above 999 (UI audit
    2026-11-18: "10" and "1,493" side by side read as "101,493"). `ahead`: the count includes work the server has not
    paid yet, so it is always written and reads as pending. The whole count stays in the pocket's name (grid.js) and its tooltip. */
export function patchCount(li, qty, ahead) {
  const el = li.querySelector('.hw-count');
  const win = li.ownerDocument && li.ownerDocument.defaultView;
  const phone = !!win && typeof win.matchMedia === 'function' && win.matchMedia(MOBILE_QUERY).matches;
  text(el, ahead || qty > 1 ? (phone && qty >= 1000 ? cornerCount(qty) : qty >= 10000 ? short(qty) : whole(qty)) : '');
  cls(el, 'is-ahead', !!ahead);
}
