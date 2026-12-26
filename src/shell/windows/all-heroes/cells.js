// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/all-heroes/cells.js — ONE SQUARE OF THE ALL HEROES SCREEN, AND THE GRIDS THEY STAND IN.
//
// A grid's markup is one string, written only when it changed (render/paint.js markup). WHAT IS PICKED IS NEVER IN THE STRING: `markCells` sets the
// classes of the cells that changed, so a pick restyles two squares and no grid is built again.
// ════════════════════════════════════════════════════════════════════════
import { ITEMS } from '../../../data/items.js';
import { EQUIP_SLOT_META } from '../../../data/gathering.js';
import { cls, attr } from '../../../render/paint.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { short } from '../../../render/format.js';
import { t } from '../../../render/player-text.js';
import { itemIconHtml, itemName } from '../../widgets/bits.js';
import { pieceName } from '../../piece-words.js';
import { gemOf, pieceGem } from '../inventory/iron-item.js';
import { iconOf, marksHtml, useWords } from '../../widgets/gear-marks.js';
import { countWords, gearRead, useOfSquare } from '../../gear-use.js';
import '../../../data/text/late/allheroes.js';
import '../../../data/text/late/details.js';

/** A filled square with its gear marks (widgets/gear-marks.js). x: { key, id, qty?, piece?, locked?, eq?, spare? (these copies are spare, or not, whatever
    the rest of the stack is), plain? (no marks: the Imbuements tab) }, `cs` the hero whose bag or worn set it stands in, null for Storage and the Rares. */
export function cellHtml(ctx, cs, x) {
  const glyphs = ctx.glyphs, read = useOfSquare(gearRead(ctx), cs, x), use = x.spare === false && read.use === 'spare' ? { use: 'keep', hero: null } : read, marks = x.plain ? '' : marksHtml(ctx, cs, x, use);
  const name = x.piece ? pieceName(x.piece) : itemName(x.id), n = x.qty > 1 ? short(x.qty) : '';
  return '<button type="button" draggable="true" class="ik-sock' + (x.eq ? ' is-eq' : '') + (marks ? ' has-gm' : '') + (use.use === 'spare' ? ' is-spare' : '') + (x.piece ? ' ' + pieceGem(x.piece) : gemOf(x.id)) + '" data-hs-act="ah-cell" data-key="' + esc(x.key) + '" aria-pressed="false" aria-label="'
    + esc(name + (x.qty > 1 ? ' ×' + x.qty : '') + useWords(use) + (x.locked ? ', ' + t('details.why_locked') : '')) + '">' + itemIconHtml(glyphs, x.plain ? x.piece || x.id : iconOf(x)) + marks + (n ? '<span class="ik-q">' + esc(countWords(!!marks, n)) + '</span>' : '')
    + (x.locked ? '<i class="ah-lock" aria-hidden="true"></i>' : '') + '</button>';
}
const spaceHtml = '<span class="ik-sock is-empty" aria-hidden="true"></span>';
/** `n` empty spaces. */
export const spaces = (n) => (n > 0 ? spaceHtml.repeat(n) : '');

/** An empty worn slot, named. */
export function emptySlotHtml(slot) {
  const label = (EQUIP_SLOT_META[slot] || {}).label || slot;
  return '<span class="ik-sock is-eq is-empty" role="img" aria-label="' + esc(label + ': ' + t('allheroes.empty_slot')) + '" title="' + esc(label) + '"><span class="ik-sil" data-sil="' + slot + '"></span></span>';
}

/** Mark what is picked: `on(key)` answers whether the square stands picked. Only squares whose mark changed are touched. */
export function markCells(root, on) {
  for (const b of root.querySelectorAll('.ik-sock[data-key]')) {
    const is = on(b.getAttribute('data-key'));
    cls(b, 'is-sel', is);
    attr(b, 'aria-pressed', String(is));
  }
}
export const slotLabel = (slot) => (EQUIP_SLOT_META[slot] || {}).label || slot;
