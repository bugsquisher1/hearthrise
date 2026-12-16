// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/kind-row.js — THE KINDS OF ITEM, ONE PICK (the bag, Storage, the Market).
//
// A row of choices on a desktop. On a phone one select beside Sort (QA pass 9: the bag's row ran out of its sheet at "Ammo & ru" and took a
// second row of pockets; QA pass 13: Storage's and the Market's still did, at "Materials"); windows.css shows the one or the other.
// ════════════════════════════════════════════════════════════════════════
import { BAG_CATS } from '../bag-model.js';
import { attr, prop } from '../../render/paint.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { t } from '../../render/player-text.js';

/** The phone's select; its act is the row's with "-pick" (a change). `extra`: [id, label] kinds a window adds after the bag's (the
    Market's Rares).
    @param {string} act @param {readonly any[]} [extra] */
export const kindPickHtml = (act, extra = []) => '<select class="hh-select hw-catpick" data-hs-act="' + act + '-pick" aria-label="' + t('controls.show') + '">'
  + BAG_CATS.concat(extra).map(([id, l]) => '<option value="' + id + '">' + esc(l) + '</option>').join('') + '</select>';
/** The desktop's row; a press is act `act`.
    @param {string} act @param {readonly any[]} [extra] */
export const kindRowHtml = (act, extra = []) => '<div class="hw-cats" role="group" aria-label="' + t('controls.show') + '">'
  + BAG_CATS.concat(extra).map(([id, l]) => '<button type="button" class="hw-cat" data-hs-act="' + act + '" data-cat="' + id + '" aria-pressed="false">' + esc(l) + '</button>').join('') + '</div>';
/** Both as the pick stands (null: none, a search is on). */
export function patchKinds(root, cat) {
  for (const b of root.querySelectorAll('.hw-cat')) attr(b, 'aria-pressed', String(b.getAttribute('data-cat') === cat));
  prop(root.querySelector('.hw-catpick'), 'value', cat || BAG_CATS[0][0]);
}
