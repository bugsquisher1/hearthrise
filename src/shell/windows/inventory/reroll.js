// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/inventory/reroll.js — REROLL ONE TRAIT OF A RARE OR A VERY RARE, UNDER THE INVENTORY'S SLOT LINE (lane/trait-reroll,
//   2026-12-19; supabase/migrations/1368-trait-reroll.sql, 2031-flat-rerolls.sql). ./slot-doors.js loads it on the first Reroll pressed; off the town's boot path.
//
// A piece's row, or the worn line of one this hero wears, carries Reroll Trait; its press opens this panel under the line:
//     Reroll Hunting Bow                                                           each Trait has its own price, the same every time
//     Quick Draw II   what it does at that rank                                    [Reroll for 50,000 gp]
//     Long Watch I    what it does                                                 [Reroll for 25,000 gp]
//   and while the server holds an offer:
//     Reroll Quick Draw II
//     Overkill II     what it does at that rank                                    [Take]
//     Quick Draw II   Yours now: what it does                                      [Keep]
//                                                                                  [Reroll again for 50,000 gp]
// One sentence at a time (docs/DESIGN_STANDARDS.md section 3, one headline): the why, the ask or the answer stands in its place.
// EVERY NUMBER AND TRAIT IS THE SERVER'S (src/session/trait-reroll.js); nothing here prices, draws or checks a rule. The paid press is off,
// saying why, until the server's quote says it may go; the first press asks, the second pays. Take and Keep are free, one press each.
//   rerollLineHtml()                          the panel's skeleton
//   patchReroll(line, st, ctx, o)             draws it from the held quote (o: the slot line's lock and its words)
//   rerollOffWhy(st, c, o, row)               why the paid press on that Trait is off, or ''; with no row, the first press that could go · Pure
//   traitRows(q)                              the piece's own Traits as rows, each with its price; [] while an offer is open · Pure
//   offerRows(q)                              the offer as rows, the Trait it was drawn for last; [] with none open · Pure
//   actReroll(st, action, el, repaint, send)  'reroll-pay' and 'reroll-take'; false for any other action
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/details.js';
import '../../../data/text/late/sinks.js';
import { rows, text, cls, attr, prop, element } from '../../../render/paint.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { gold } from '../../../render/format.js';
import { t } from '../../../render/player-text.js';
import { refusalWords, purseShort, needGoldWords } from '../../intent-words.js';
import { armAsk, askStands, dropAsk } from '../../armed-ask.js';
import { freePiecesOf, wornPieceOf } from '../../../session/piece-sections.js';
import { askReroll, rerollOf, rerollTrait, pickTrait } from '../../../session/trait-reroll.js';
import { pieceName, traitRules } from '../../piece-words.js';
import { hitOnPiece } from '../../trait-stack.js';

const VERB = 'trait_reroll';

/** The panel's skeleton (under the slot line's pieces). */
export function rerollLineHtml() {
  return '<div class="hw-reroll" hidden><h4 class="hw-carry-head"></h4>'
    + '<p class="hw-carry-sub hw-reroll-why" role="status" aria-live="polite"></p><ul class="hw-fits hw-reroll-offer"></ul>'
    + '<div class="hw-reroll-pay"><button type="button" class="hh-tool" data-hs-act="reroll-pay"></button></div></div>';
}

/* the piece the panel is open on: one of the account's free pieces, or the one this hero wears in the open slot */
function pieceOf(st) {
  const id = st.sc.reroll ? st.sc.reroll.id : null, worn = id ? wornPieceOf(st.cs, st.sc.slot) : null;
  return !id ? null : worn && worn.id === id ? worn : freePiecesOf(st.cs).find((p) => p.id === id) || null;
}
const askKey = (piece, trait) => 'reroll:' + piece + ':' + trait;
const ruleOf = (id, rank) => traitRules({ traits: [{ id, rank }] })[0];
/* the Trait the open offer is for, or null */
const openRow = (q) => (q && q.offer ? q.traits.find((x) => x.trait === q.offerFor) || null : null);

/** WHY THE PAID PRESS IS OFF, in words, or '' when it may go: `c` the held answer (rerollOf), `o` the slot line's lock, `row` one of the
    quote's Traits (none: the cheapest that has another to show). Pure. */
export function rerollOffWhy(st, c, o, row) {
  if (o.locked) return o.lockWhy;
  if (c.loading) return t('sinks.asking');
  if (c.off || !c.q) return refusalWords(c.why, VERB);
  if (c.q.why) return refusalWords(c.q.why, VERB);
  if (c.q.day.max !== null && c.q.day.done >= c.q.day.max) return refusalWords('reroll_day_cap', VERB);
  const at = row || openRow(c.q) || c.q.traits.filter((x) => x.shows > 0 && x.fee !== null).sort((a, b) => a.fee - b.fee)[0];
  if (!at || at.shows < 1) return refusalWords('no_other_trait', VERB);
  if (at.fee === null) return refusalWords('bad_quote', VERB);
  if (purseShort(st.cs, at.fee)) return needGoldWords(at.fee);
  return '';
}

/** The piece's own Traits as rows: [{ id, head, rule, fee, at }], `at` the quote's row; [] with none, or while an offer is open. Pure. */
export function traitRows(q) {
  if (!q || q.offer || q.why !== null) return [];
  return q.traits.map((at) => { const r = ruleOf(at.trait, at.rank); return { id: at.trait, head: r.head, rule: r.text, fee: at.fee, at }; });
}

/** The server's open offer as rows, the Trait it was drawn for last: [{ id, head, rule, mine }]; [] with none open. Pure. */
export function offerRows(q) {
  const own = openRow(q);
  if (!own) return [];
  return [...q.offer, own.trait].map((id) => { const r = ruleOf(id, own.rank); return { id, head: r.head, rule: r.text, mine: id === own.trait }; });
}

/* the line under the head: what a press does, or what is there to answer */
function saysOf(q, own) {
  if (!q || q.why !== null) return '';
  const rest = own ? q.traits.find((x) => x !== own) : null;
  if (own) return rest ? t('sinks.reroll_pick_one', { trait: ruleOf(rest.trait, rest.rank).head }) : t('sinks.reroll_pick');
  const count = Math.max(0, ...q.traits.map((x) => x.shows));
  return count < 1 ? '' : q.traits.length > 1 ? t('sinks.reroll_choose', { count }) : t('sinks.reroll_shows', { count });
}

/** Draw the panel for the piece a press opened it on, asking the server when an answer is owed. */
export function patchReroll(line, st, ctx, o) {
  const sc = st.sc, box = line.querySelector('.hw-reroll'), p = pieceOf(st);
  if (sc.reroll && !p) sc.reroll = null;   // sold, given or put on by another hero: the panel goes with it
  prop(box, 'hidden', !p);
  if (!p) { attr(box, 'data-piece', null); return; }
  const opened = box.getAttribute('data-piece') !== p.id;
  attr(box, 'data-piece', p.id);
  askReroll(st.account, st.cs, p.id, opened, () => { if (typeof ctx.refresh === 'function') ctx.refresh('inventory'); });
  /* a Trait that would count for nothing on this hero says so before the gold is spent and before it is taken */
  const heroes = st.account && typeof st.account.characters === 'function' ? st.account.characters() : [st.cs];
  const clash = (id, was) => hitOnPiece(id, { ...p, traits: p.traits.map((x) => (x.id === was ? { ...x, id } : x)) }, heroes, st.cs);
  const c = rerollOf(st.cs, p.id), own = openRow(c.q), list = own ? offerRows(c.q) : traitRows(c.q), off = rerollOffWhy(st, c, o);
  text(box.querySelector('.hw-carry-head'), t('sinks.reroll_head', { trait: own ? ruleOf(own.trait, own.rank).head : pieceName(p) }));
  text(box.querySelector('.hw-reroll-why'), sc.msgAt === 'reroll' && sc.msg ? sc.msg : off || saysOf(c.q, own));
  const payWords = (key, id, fee) => (askStands(sc, askKey(p.id, id)) ? t('controls.sure') : t(key, { gold: gold(fee) }));
  const listEl = box.querySelector('.hw-reroll-offer');
  cls(listEl, 'is-prices', !own);
  rows(listEl, list, {
    key: (x) => x.id,
    build: (x) => element(ctx.doc, '<li class="hw-fit" data-trait="' + esc(x.id) + '"><span class="hw-fit-name"><b></b><small class="hw-fit-delta"></small><small class="hw-fit-need" hidden></small></span>'
      + '<span class="hw-fit-acts"><button type="button" class="hh-tool" data-hs-act="reroll-take" data-trait="' + esc(x.id) + '"></button></span></li>'),
    patch: (li, x) => {
      text(li.querySelector('b'), x.head);
      text(li.querySelector('.hw-fit-delta'), x.mine ? t('sinks.reroll_current', { rule: x.rule }) : x.rule);
      const hit = clash(x.id, own ? own.trait : x.id), no = li.querySelector('.hw-fit-need');
      prop(no, 'hidden', !hit);
      text(no, hit ? t('details.no_stack') + ': ' + hit : '');
      const b = li.querySelector('button'), why = own ? (o.locked ? o.lockWhy : '') : rerollOffWhy(st, c, o, x.at);
      attr(b, 'data-hs-act', own ? 'reroll-take' : 'reroll-pay');
      text(b, own ? t(x.mine ? 'sinks.reroll_keep' : 'sinks.reroll_take') : x.fee === null ? t('sinks.reroll') : payWords('sinks.reroll_for', x.id, x.fee));
      cls(b, 'is-primary', !own && !why && askStands(sc, askKey(p.id, x.id)));
      prop(b, 'disabled', sc.pending || !!why);
      attr(b, 'data-off-why', why || null);
    },
  });
  /* another pair for the same Trait: only while an offer is open, under its rows */
  const foot = box.querySelector('.hw-reroll-pay'), pay = foot.querySelector('button');
  prop(foot, 'hidden', !own || own.fee === null);
  if (own && own.fee !== null) {
    attr(pay, 'data-trait', own.trait);
    text(pay, payWords('sinks.reroll_again', own.trait, own.fee));
    cls(pay, 'is-primary', !off && askStands(sc, askKey(p.id, own.trait)));
    prop(pay, 'disabled', sc.pending || !!off);
    attr(pay, 'data-off-why', off || null);
  }
  /* into view when it opens and when the answer fills it, once each (carry.js's rule), from its head: a phone's footer stands over the end */
  const shown = p.id + ':' + (c.q ? (own ? 'offer:' : '') + list.map((x) => x.id).join() : '-');
  if (box.getAttribute('data-shown') === shown) return;
  attr(box, 'data-shown', shown);
  const view = box.ownerDocument && box.ownerDocument.defaultView;
  if (view && typeof view.requestAnimationFrame === 'function') view.requestAnimationFrame(() => { if (box.isConnected && !box.hidden) box.scrollIntoView({ block: 'start' }); });
}

/** The panel's presses. `send` is the Inventory's one door for an intent (actions.js send). */
export function actReroll(st, action, el, repaint, send) {
  if (action !== 'reroll-pay' && action !== 'reroll-take') return false;
  const sc = st.sc, p = pieceOf(st), q = p ? rerollOf(st.cs, p.id).q : null;
  if (sc.pending || !p || !q || el.disabled) return true;
  if (action === 'reroll-take') {
    const id = el.getAttribute('data-trait'), row = offerRows(q).find((x) => x.id === id);
    if (!row) return true;
    dropAsk(sc);
    send(() => pickTrait(st.account, st.cs, p.id, row.mine ? null : id), t('sinks.reroll_taking'), () => t(row.mine ? 'sinks.reroll_kept' : 'sinks.reroll_taken', { trait: row.head }), 'reroll');
    return true;
  }
  const id = el.getAttribute('data-trait'), row = q.traits.find((x) => x.trait === id);
  if (!row || row.fee === null || (q.offer && id !== q.offerFor)) return true;
  /* gold is burned: the first press says how much, the second pays */
  if (!askStands(sc, askKey(p.id, id))) {
    armAsk(sc, askKey(p.id, id), t(q.offer ? 'sinks.reroll_ask_again' : 'sinks.reroll_ask', { gold: gold(row.fee), trait: ruleOf(id, row.rank).head }), 'reroll');
    repaint();
    return true;
  }
  dropAsk(sc);
  send(() => rerollTrait(st.account, st.cs, p.id, id), t('sinks.rerolling'), () => { const now = rerollOf(st.cs, p.id).q; return saysOf(now, openRow(now)) || t('sinks.reroll_pick'); }, 'reroll');
  return true;
}

