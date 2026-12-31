// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/report-sell.js — SELL AND SALVAGE ON THE RARE AN OPENED SEAL SHOWS, beside Equip and Deposit (a player, Tyler 2026-12-30: "here we need
// sell option too"). The price on the press is the server's own for that piece (`piece.sell`), or why the Shop takes none now, and the press before the sale is a question on the
// sheet's line: a Rare is never sold unasked (Tyler 2026-10-14). A sold Rare waits under the Shop's Buy Back, as one sold there does.
//   patchSell(btn, st, cs, p, loose)       the press for the open Rare `p`; `loose` as Deposit reads it: opened, free, no hero's
//   twoLines(btn, does, more, whole)      a press on the sheet in two lines
//   actSell(st, foot, repaint, ctx, cs)    one press: asks, then sends ONE hr_piece_sell at the price shown
//   patchSalvage(btn, st, cs, p, loose), actSalvage(st, foot, repaint, ctx, cs)   the same for its parts (Tyler 2026-12-30: "one or the other"): the
//                                          question says it can't be bought back; no press while Rares are not salvaged (3690)
// ════════════════════════════════════════════════════════════════════════
import { prop, attr, text } from '../../render/paint.js';
import { gold } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import { pieceById, piecesOf } from '../../session/piece-sections.js';
import { sellPiece } from '../../session/piece-intents.js';
import { salvageOf, salvageRares, salvages, yieldOf } from '../../session/salvage.js';
import { askStands, asksFirst } from '../armed-ask.js';
import { runIntent } from '../intent-words.js';
import { pieceName } from '../piece-words.js';
import { busyWords, forWords, gotWords, partsText } from '../salvage-words.js';
import '../../data/text/late/details.js';
import '../../data/text/late/salvage.js';

/* the question is about this Rare at this price: another price asks again */
const keyOf = (p) => 'sell:' + p.id + ':' + p.sell;
/* why the Shop takes no Rare now ('' when it does) */
const offWhy = (cs, p) => (p.locked ? t('details.why_locked') : (piecesOf(cs) || { sellLeft: 0 }).sellLeft <= 0 ? t('details.why_day') : '');
/* a Rare in Storage is withdrawn first, as everywhere else; one the Shop does not buy has no press */
const sells = (p) => !!p && !p.stored && Number.isSafeInteger(p.sell);

/** A press on the sheet in two lines: what it does, and to whom or for how much under it, so four stand in one row whatever the language. `whole`: both in one, for a reader. */
export function twoLines(btn, does, more, whole) {
  text(btn.querySelector('b'), does); text(btn.querySelector('small'), more); prop(btn.querySelector('small'), 'hidden', !more);
  attr(btn, 'aria-label', more && whole ? (does === t('controls.sure') ? does + ': ' : '') + whole : null);
}

export function patchSell(btn, st, cs, p, loose) {
  const on = loose && sells(p), why = on ? offWhy(cs, p) : '';
  prop(btn, 'hidden', !on); prop(btn, 'disabled', st.pending || !!why);
  if (on) twoLines(btn, t(askStands(st, keyOf(p)) ? 'controls.sure' : 'controls.sell'), why || gold(p.sell), t('details.sell_for', { gold: gold(p.sell) }));
  attr(btn, 'title', why || null); attr(btn, 'data-off-why', why || null);
}

export function actSell(st, foot, repaint, ctx, cs) {
  const p = pieceById(cs, st.pick);
  if (!sells(p) || p.worn || p.escrow || st.pending || offWhy(cs, p)) return;
  if (asksFirst(st, { key: keyOf(p), words: t('details.ask_sell', { item: pieceName(p) }) })) { repaint(); return; }
  leave(st, foot, repaint, () => sellPiece(ctx.account, cs, p), t('bag.selling'), () => t('bag.piece_sold', { gold: gold(p.sell) }), cs);
}

/* the item leaves the row, so the foot says what it brought */
function leave(st, foot, repaint, send, busy, said, cs) {
  runIntent(st, repaint, send, busy, () => {
    if (foot === st) return said();
    foot.msg = said();
    return '';
  }, cs);
}

const partsOf = (p) => 'salvage:' + p.id;
const gives = (cs, p) => !!p && !p.stored && salvages(cs, p);

export function patchSalvage(btn, st, cs, p, loose) {
  const on = loose && gives(cs, p), why = on && p.locked ? t('details.why_locked') : '';
  prop(btn, 'hidden', !on); prop(btn, 'disabled', st.pending || !!why);
  if (on) twoLines(btn, t(askStands(st, partsOf(p)) ? 'controls.sure' : 'salvage.salvage'), why || partsText(yieldOf(cs, [p])), forWords(cs, [p]));
  attr(btn, 'title', why || (on ? t('salvage.count_tip', { need: salvageOf(cs).need }) : null)); attr(btn, 'data-off-why', why || null);   // what the parts are for
}

export function actSalvage(st, foot, repaint, ctx, cs) {
  const p = pieceById(cs, st.pick);
  if (!gives(cs, p) || p.worn || p.escrow || p.locked || st.pending) return;
  if (asksFirst(st, { key: partsOf(p), words: t('salvage.salvage') + '? ' + t('salvage.buyback') + ' ' + t('salvage.no') })) { repaint(); return; }
  const got = yieldOf(cs, [p]);
  leave(st, foot, repaint, () => salvageRares(ctx.account, cs, [p]), busyWords(), () => gotWords(got, cs), cs);
}
