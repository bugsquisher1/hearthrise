// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/storage-rares.js — THE ACCOUNT'S RARES IN THE STORAGE WINDOW (1512-rare-storage.sql; owner, 2026-12-22).
//
// A Rare is a row of the account's, not a stack: it takes no space on either side and moves whole, in town only, as a stack does
// (1627-rare-storage-town.sql). Free ones stand after the bag's stacks and stored ones after Storage's; a press sends ONE hr_piece_store
// and the piece crosses only with its answer's envelope.
//   raresShown(cs, side, o)                  the pieces of one side ('bag' | 'bank') under the window's kind and search
//   rareHtml(ctx, p, side) · patchRare(li, cs, p, side, off) · rareTip(ctx, el, side)
//   moveRare(ctx, sc, repaint, id, side)     the press
// ════════════════════════════════════════════════════════════════════════
import { attr } from '../../render/paint.js';
import { t } from '../../render/player-text.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { freePiecesOf, storedPiecesOf } from '../../session/piece-sections.js';
import { storePieces } from '../../session/piece-intents.js';
import { itemIconHtml } from '../widgets/bits.js';
import { heroGroundOf } from '../widgets/first-target.js';
import { pieceName, standingWord, nameWithTraits } from '../piece-words.js';
import { runIntent } from '../intent-words.js';
import { kindOf } from '../bag-model.js';
import { patchNeed } from './inventory/pockets.js';
import { showTip } from './item-tip.js';

const on = (cs, side) => (side === 'bank' ? storedPiecesOf(cs) : freePiecesOf(cs));

/** The Rares of one side the kind chip and the search leave in view, newest first. */
export function raresShown(cs, side, o) {
  const q = String(o.query || '').trim().toLowerCase();
  return on(cs, side).filter((p) => (o.cat === 'all' || o.cat === 'rare' || o.cat === kindOf(p.base)) && (!q || (standingWord(p) + ' ' + nameWithTraits(p)).toLowerCase().includes(q)));
}

export const rareHtml = (ctx, p, side) => '<li class="hw-pocket is-gear" role="option" tabindex="-1" draggable="false" data-hs-act="' + (side === 'bank' ? 'rare-withdraw' : 'rare-deposit')
  + '" data-piece="' + esc(p.id) + '"><span class="hw-ico">' + itemIconHtml(ctx.glyphs, p) + '</span><small class="hw-barkey hw-need"></small></li>';

export function patchRare(li, cs, p, side, off) {
  attr(li, 'aria-label', t(side === 'bank' ? 'bag.store_aria_take' : 'bag.store_aria_put', { item: standingWord(p) + ' ' + nameWithTraits(p) + patchNeed(li, cs, p.base) }));
  attr(li, 'aria-disabled', String(off));
}

/** The piece's own card, as the Inventory shows it. */
export function rareTip(ctx, el, side) {
  const cs = ctx.character, p = on(cs, side).find((x) => x.id === el.getAttribute('data-piece'));
  if (p) showTip(ctx.doc, el, p.base, { ground: heroGroundOf(cs), piece: p, free: side === 'bag' });
}

/** ONE piece across; true when the press named one. */
export function moveRare(ctx, sc, repaint, id, side) {
  const cs = ctx.character, p = on(cs, side).find((x) => x.id === id), into = side === 'bag';
  if (!p || sc.pending) return !!p;
  runIntent(sc, repaint, () => storePieces(ctx.account, cs, [p], into), t(into ? 'bag.store_putting' : 'bag.store_taking'),
    () => t(into ? 'bag.store_put_rare' : 'bag.store_took_rare', { item: pieceName(p) }), cs);
  return true;
}
