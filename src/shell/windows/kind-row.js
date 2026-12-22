// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/kind-row.js — THE KINDS OF ITEM, ONE PICK (the bag, Storage, the Market).
//
// A row of choices on a desktop. On a phone one select beside Sort (QA pass 9: the bag's row ran out of its sheet at "Ammo & ru" and took a
// second row of pockets; QA pass 13: Storage's and the Market's still did, at "Materials"); windows.css shows the one or the other.
// ════════════════════════════════════════════════════════════════════════
import { BAG_CATS, kindOf } from '../bag-model.js';
import { attr, prop } from '../../render/paint.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { t } from '../../render/player-text.js';

/* THE JUNK CUT (lane/hunt-drops-2, 2026-12-20): no drop is Junk now (its sale went into the kill's coin), and a stack from before still
   sells. Its kind is offered only while the list holds some (patchKinds), and a remembered pick of it reads All (catShown). */
const HELD_ONLY_CATS = Object.freeze(['junk']);
/** The kinds a list of stacks holds. Pure. */
export const kindsHeld = (items) => new Set((items || []).map((r) => kindOf(r.id)));
/** The category a list shows: `cat`, or All for a held-only kind the list holds none of (its pick is hidden). Pure. */
export const catShown = (cat, items) => (HELD_ONLY_CATS.includes(cat) && !kindsHeld(items).has(cat) ? 'all' : cat);

/** The phone's select; its act is the row's with "-pick" (a change). `extra`: [id, label] kinds a window adds after the bag's (the
    Market's Rares).
    @param {string} act @param {readonly any[]} [extra] */
export const kindPickHtml = (act, extra = []) => '<select class="hh-select hw-catpick" data-hs-act="' + act + '-pick" aria-label="' + t('controls.show') + '">'
  + BAG_CATS.concat(extra).map(([id, l]) => '<option value="' + id + '">' + esc(l) + '</option>').join('') + '</select>';
/** The desktop's row; a press is act `act`.
    @param {string} act @param {readonly any[]} [extra] */
export const kindRowHtml = (act, extra = []) => '<div class="hw-cats" role="group" aria-label="' + t('controls.show') + '">'
  + BAG_CATS.concat(extra).map(([id, l]) => '<button type="button" class="hw-cat" data-hs-act="' + act + '" data-cat="' + id + '" aria-pressed="false">' + esc(l) + '</button>').join('') + '</div>';
/** Both as the pick stands (null: none, a search is on). `held`: the kinds the list holds (bag-model.js kindsHeld); a held-only kind
    (HELD_ONLY_CATS: Junk) is offered only then. */
export function patchKinds(root, cat, held) {
  const off = (id) => HELD_ONLY_CATS.includes(id) && !(held && held.has(id));
  for (const b of root.querySelectorAll('.hw-cat')) { prop(b, 'hidden', off(b.getAttribute('data-cat'))); attr(b, 'aria-pressed', String(b.getAttribute('data-cat') === cat)); }
  for (const o of root.querySelectorAll('.hw-catpick option')) { prop(o, 'hidden', off(o.value)); prop(o, 'disabled', off(o.value)); }
  holdOptions(root.querySelector('.hw-catpick'), off);
  prop(root.querySelector('.hw-catpick'), 'value', cat || BAG_CATS[0][0]);
}

/* A HELD-ONLY KIND LEAVES THE SELECT (play-through 2026-12-22 P2: Storage's list still read "Junk"; a hidden option stays in the select's text and
   in a native menu that ignores `hidden`): its option is taken out while none is held and put back in its place when some is. */
const KEPT = new WeakMap();
function holdOptions(pick, off) {
  if (!pick) return;
  const kept = KEPT.get(pick) || new Map(), ids = BAG_CATS.map(([id]) => id);
  KEPT.set(pick, kept);
  for (const id of HELD_ONLY_CATS) {
    const list = Array.from(pick.options), o = list.find((x) => x.value === id) || kept.get(id);
    if (!o) continue;
    kept.set(id, o);
    if (off(id) && list.includes(o)) o.remove();
    else if (!off(id) && !list.includes(o)) pick.insertBefore(o, list.find((x) => ids.indexOf(x.value) > ids.indexOf(id)) || null);
  }
}
