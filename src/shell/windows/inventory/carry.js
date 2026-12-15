// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/inventory/carry.js — CARRY OVER, UNDER A FREE PIECE IN THE INVENTORY'S SLOT LINE (lane/carry-over, 2026-12-05;
//   supabase/migrations/1144-carry-over.sql, docs/design/redesign/21-flame-temper-imbue-loot.md sections 2.3 and 2.6).
//
// A free Trait piece's row in the open slot's line (doll.js patchPieceFits) carries Carry over; its press opens this panel under the line:
//     Carry over · <the piece's Traits and ranks>                      every one of them moves
//     Moves its Traits onto a plain piece from bag or Storage · Destroys: Steel Sword · Costs 1 h of Work · 8 h 40 m left today
//                                                                       what moves to what, the server's work-hour and the hero's town day
//     [icon] To: Rune Sword · Item Level 80                             one row a base in the bag or Storage that fits the slot
//            Needs: 3 parts from The Muster Barrows (have 7) · 35,452 gp   [Carry over]
// EVERY NUMBER IS THE SERVER'S (src/session/carry-over.js: hr_carry_quotes' answer for this hero and piece); nothing here prices, counts
// or checks a rule. A row's Carry over is OFF until that answer says it may go: while the ask is out, after a refusal or a lost ask, for
// the piece's own word (worn, listed, a Signature), the base's (a lower tier, already a Trait), the parts short, the hero's town day or the
// day's carries spent, the purse the server last stated short of the fee, a hunt running, another press out. An off row says why on its
// own line. The first press asks (the piece's base is destroyed: armed-ask.js, its words on the slot line), the second sends ONE
// hr_carry_over at the fee the row shows; the piece moves only with the answer's envelope.
//   carryLineHtml()                         the panel's skeleton, inside the slot line
//   patchCarry(line, st, ctx, o)            draws it from the held answer (o: the slot line's lock, its words and its pieces)
//   carryOffWhy(st, c, q, o)                why a row's Carry over is off, or '' (the rule the panel draws, proven in Node)
//   actCarry(st, action, el, repaint, send) the toggle ('carry-piece') and the press ('carry-to'); false for any other action
// ════════════════════════════════════════════════════════════════════════
import { rows, text, cls, attr, prop, element } from '../../../render/paint.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { gold, hoursWords, whole } from '../../../render/format.js';
import { t } from '../../../render/player-text.js';
import { itemIconHtml, itemName } from '../../widgets/bits.js';
import { refusalWords, purseShort, needGoldWords } from '../../intent-words.js';
import { armAsk, askStands, dropAsk } from '../../armed-ask.js';
import { huntName } from '../../../session/party-sections.js';
import { freePiecesOf } from '../../../session/piece-sections.js';
import { askCarry, carryOf, carryOver } from '../../../session/carry-over.js';
import { pieceName, traitWords } from '../../piece-words.js';
import { withNeed } from '../../gear-gate.js';

/** The panel's skeleton (under the slot line's pieces). */
export function carryLineHtml() {
  return '<div class="hw-carry" hidden><h4 class="hw-carry-head"></h4><p class="hw-carry-sub"></p>'
    + '<p class="hw-why hw-carry-why" role="status" aria-live="polite"></p><ul class="hw-fits hw-carry-to"></ul></div>';
}

const freePiece = (st, id) => freePiecesOf(st.cs).find((p) => p.id === id) || null;
const askKey = (piece, base) => 'carry:' + piece + ':' + base;
const partsWords = (parts) => parts.map((p) => t('bag.carry_parts', { need: whole(p.need), ground: huntName(p.ground), have: whole(p.have) })).join(', ');

/** THE PANEL'S LINE UNDER ITS HEAD: what moves to what, what it destroys and the Work it costs against the hero's town day left (blind
    playthrough 2026-12-13, C1-F22, C2-F17: "Work: 1 h of 10 h left today" read as one hour left, and nothing said what moved where).
    `c` the held answer (carryOf). Pure. */
export function carrySubWords(p, c) {
  const work = c.work.needMs !== null && c.work.leftMs !== null ? t('bag.carry_work', { need: hoursWords(c.work.needMs), left: hoursWords(c.work.leftMs) }) : '';
  return [t('bag.carry_moves'), t('bag.carry_destroys', { name: pieceName(p) }), work].filter(Boolean).join(' · ');
}

/** WHY A TARGET'S CARRY OVER IS OFF, in words, or '' when it may go (the server judges the press): `c` the held answer (carryOf), `q` the
    target's quote, `o` the slot line's lock. Every input is the server's: the answer, the purse it last stated. */
export function carryOffWhy(st, c, q, o) {
  if (o.locked) return o.lockWhy;
  if (c.loading) return t('bag.carry_asking');
  if (c.off) return refusalWords(c.why);
  if (c.pieceWhy) return refusalWords(c.pieceWhy);
  if (!q.ok) return q.error === 'short_parts' && q.short ? t('bag.carry_short', { ground: huntName(q.short.ground), have: whole(q.short.have), need: whole(q.short.need) }) : refusalWords(q.error);
  if (c.day.max !== null && c.day.done >= c.day.max) return refusalWords('carry_day_cap');
  if (c.work.needMs !== null && c.work.leftMs !== null && c.work.leftMs < c.work.needMs) return refusalWords('work_cap');
  if (purseShort(st.cs, q.fee)) return needGoldWords(q.fee);
  return '';
}

/** Draw the panel for the piece the line's Carry over opened (st.sc.carry), asking the server when an answer is owed. `o.pieces` are the
    pieces the line shows (doll.js patchPieceFits). */
export function patchCarry(line, st, ctx, o) {
  const sc = st.sc, box = line.querySelector('.hw-carry');
  const p = sc.carry ? o.pieces.find((x) => x.id === sc.carry) || null : null;
  /* the piece left the line (worn, sold, carried by another hero, another slot opened): the panel goes with it */
  if (sc.carry && !p) sc.carry = null;
  prop(box, 'hidden', !p);
  if (!p) return;
  askCarry(st.account, st.cs, p.id, false, () => { if (typeof ctx.refresh === 'function') ctx.refresh('inventory'); });
  const c = carryOf(st.cs, p.id);
  text(box.querySelector('.hw-carry-head'), t('bag.carry_head', { traits: traitWords(p) }));
  text(box.querySelector('.hw-carry-sub'), carrySubWords(p, c));
  const said = sc.msgAt === 'carry' && !!sc.msg;
  const why = said ? sc.msg : c.loading ? t('bag.carry_asking') : c.off ? refusalWords(c.why) : c.pieceWhy ? refusalWords(c.pieceWhy)
    : !c.targets.length ? t('bag.carry_none') : '';
  text(box.querySelector('.hw-carry-why'), why);
  /* THE PANEL COMES INTO VIEW when it opens and when the server's answer fills it (why-line.js's rule for a press's answer): once each,
     the player's own scrolling is never fought */
  const shown = p.id + ':' + c.targets.length;
  if (box.getAttribute('data-shown') !== shown) {
    attr(box, 'data-shown', shown);
    /* after the window's own layout this frame (index.js fits the bag and the doll after the line is patched); a panel taller than its
       column shows its head and first rows (nearest would leave a tall one where it stands) */
    const view = box.ownerDocument && box.ownerDocument.defaultView;
    const show = () => {
      const col = box.closest('.hw-inv-side');
      if (box.isConnected && !box.hidden && typeof box.scrollIntoView === 'function') box.scrollIntoView({ block: col && box.offsetHeight > col.clientHeight ? 'start' : 'nearest' });
    };
    if (view && typeof view.requestAnimationFrame === 'function') view.requestAnimationFrame(show); else show();
  }
  rows(box.querySelector('.hw-carry-to'), c.targets, {
    key: (x) => x.base,
    build: (x) => element(ctx.doc, '<li class="hw-fit" data-base="' + esc(x.base) + '"><span class="hw-ico">' + itemIconHtml(ctx.glyphs, x.base) + '</span>'
      + '<span class="hw-fit-name"><b></b><small class="hw-fit-delta"></small><small class="hw-fit-need"></small></span>'
      + '<span class="hw-fit-acts"><button type="button" class="hh-tool" data-hs-act="carry-to" data-base="' + esc(x.base) + '"></button></span></li>'),
    patch: (li, x) => {
      const q = x.quote;
      /* the base's own wear for this hero, while it is short (gear-gate.js): a carry onto a piece the hero grows into is allowed, and said */
      text(li.querySelector('b'), withNeed(st.cs, x.base, Number.isInteger(q.il) ? t('bag.carry_to', { name: itemName(x.base), level: whole(q.il) }) : itemName(x.base)));
      text(li.querySelector('.hw-fit-delta'), q.parts.length && q.fee !== null ? t('bag.carry_needs', { parts: partsWords(q.parts), gold: gold(q.fee) }) : '');
      const off = carryOffWhy(st, c, q, o);
      text(li.querySelector('.hw-fit-need'), off);
      const b = li.querySelector('button');
      const asking = !off && askStands(sc, askKey(p.id, x.base));
      text(b, asking ? t('bag.carry_sure') : t('bag.carry'));
      cls(b, 'is-primary', asking);
      prop(b, 'disabled', sc.pending || !!off);
      attr(b, 'data-off-why', off || null);
    },
  });
}

/** The panel's presses. `send` is the Inventory's one door for an intent (actions.js send). */
export function actCarry(st, action, el, repaint, send) {
  const sc = st.sc;
  if (action === 'carry-piece') {
    const id = el.getAttribute('data-piece');
    if (sc.pending || !freePiece(st, id)) return true;
    dropAsk(sc);
    sc.carry = sc.carry === id ? null : id;
    sc.msg = ''; sc.msgAt = null;
    if (sc.carry) askCarry(st.account, st.cs, id, true, repaint);
    repaint();
    return true;
  }
  if (action !== 'carry-to') return false;
  const p = sc.carry ? freePiece(st, sc.carry) : null, base = el.getAttribute('data-base');
  const target = p ? carryOf(st.cs, p.id).targets.find((x) => x.base === base) : null;
  if (sc.pending || !p || !target || !target.quote.ok || el.disabled) return true;
  /* the old base is destroyed: the first press says so and asks, the second carries */
  if (!askStands(sc, askKey(p.id, base))) {
    armAsk(sc, askKey(p.id, base), t('bag.carry_ask', { name: pieceName(p), base: itemName(base) }), 'carry');
    repaint();
    return true;
  }
  dropAsk(sc);
  /* carried: the panel closes and the slot line says so (the piece stands in it on its new base, from the answer's envelope) */
  send(() => carryOver(st.account, st.cs, p.id, target), t('bag.carrying'), () => { sc.carry = null; sc.msgAt = 'slot'; return t('bag.carried', { name: itemName(base) }); }, 'carry');
  return true;
}
