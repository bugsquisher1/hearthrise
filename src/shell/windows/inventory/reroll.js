// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/inventory/reroll.js — REROLL A RARE'S TRAIT, UNDER THE INVENTORY'S SLOT LINE (lane/trait-reroll, 2026-12-19;
//   supabase/migrations/1368-trait-reroll.sql). ./slot-doors.js loads it on the first Reroll pressed; off the town's boot path.
//
// A Rare's row, or the worn line of one this hero wears, carries Reroll Trait; its press opens this panel under the line:
//     Reroll Quick Draw II
//     See 2 other Traits of the same rank, then take one or keep yours.            [Reroll · 13,950 gp]
//     Overkill II     what it does at that rank                                    [Take]        only while the server holds an offer
//     Quick Draw II   Yours now: what it does                                      [Keep]
// One sentence at a time (docs/DESIGN_STANDARDS.md section 3, one headline): the why, the ask or the answer stands in its place.
// EVERY NUMBER AND TRAIT IS THE SERVER'S (src/session/trait-reroll.js); nothing here prices, draws or checks a rule. The paid press is off,
// saying why, until the server's quote says it may go; the first press asks, the second pays. Take and Keep are free, one press each.
//   rerollLineHtml()                          the panel's skeleton
//   patchReroll(line, st, ctx, o)             draws it from the held quote (o: the slot line's lock and its words)
//   rerollOffWhy(st, c, o)                    why the paid press is off, or '' · Pure
//   offerRows(q)                              the offer as rows, the piece's own Trait last; [] with none open · Pure
//   actReroll(st, action, el, repaint, send)  'reroll-pay' and 'reroll-take'; false for any other action
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/sinks.js';
import { rows, text, cls, attr, prop, element } from '../../../render/paint.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { gold } from '../../../render/format.js';
import { t } from '../../../render/player-text.js';
import { refusalWords, purseShort, needGoldWords } from '../../intent-words.js';
import { armAsk, askStands, dropAsk } from '../../armed-ask.js';
import { freePiecesOf, wornPieceOf } from '../../../session/piece-sections.js';
import { askReroll, rerollOf, rerollTrait, pickTrait } from '../../../session/trait-reroll.js';
import { traitWords, traitRules } from '../../piece-words.js';

const VERB = 'trait_reroll';

/** The panel's skeleton (under the slot line's pieces). */
export function rerollLineHtml() {
  return '<div class="hw-reroll" hidden><h4 class="hw-carry-head"></h4>'
    + '<p class="hw-carry-sub hw-reroll-why" role="status" aria-live="polite"></p><ul class="hw-fits hw-reroll-offer"></ul>'
    + '<div class="hw-reroll-pay"><button type="button" class="hh-tool" data-hs-act="reroll-pay"></button></div></div>';
}

/* the piece the panel is open on: one of the account's free Rares, or the one this hero wears in the open slot */
function pieceOf(st) {
  const id = st.sc.reroll ? st.sc.reroll.id : null, worn = id ? wornPieceOf(st.cs, st.sc.slot) : null;
  return !id ? null : worn && worn.id === id ? worn : freePiecesOf(st.cs).find((p) => p.id === id) || null;
}
const askKey = (piece) => 'reroll:' + piece;

/** WHY THE PAID PRESS IS OFF, in words, or '' when it may go: `c` the held answer (rerollOf), `o` the slot line's lock. Pure. */
export function rerollOffWhy(st, c, o) {
  if (o.locked) return o.lockWhy;
  if (c.loading) return t('sinks.asking');
  if (c.off || !c.q) return refusalWords(c.why, VERB);
  if (c.q.why) return refusalWords(c.q.why, VERB);
  if (c.q.day.max !== null && c.q.day.done >= c.q.day.max) return refusalWords('reroll_day_cap', VERB);
  if (purseShort(st.cs, c.q.fee)) return needGoldWords(c.q.fee);
  return '';
}

/** The server's open offer as rows, the piece's own Trait last: [{ id, head, rule, mine }]; [] with none open. Pure. */
export function offerRows(q) {
  if (!q || !q.offer) return [];
  return [...q.offer, q.trait].map((id) => {
    const r = traitRules({ traits: [{ id, rank: q.rank }] })[0];
    return { id, head: r.head, rule: r.text, mine: id === q.trait };
  });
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
  const c = rerollOf(st.cs, p.id), list = offerRows(c.q), off = rerollOffWhy(st, c, o);
  text(box.querySelector('.hw-carry-head'), t('sinks.reroll_head', { trait: traitWords(p) }));
  const says = list.length ? t('sinks.reroll_pick') : c.q && c.q.shows > 0 ? t('sinks.reroll_shows', { count: c.q.shows }) : '';
  text(box.querySelector('.hw-reroll-why'), sc.msgAt === 'reroll' && sc.msg ? sc.msg : off || says);
  rows(box.querySelector('.hw-reroll-offer'), list, {
    key: (x) => x.id,
    build: (x) => element(ctx.doc, '<li class="hw-fit" data-trait="' + esc(x.id) + '"><span class="hw-fit-name"><b></b><small class="hw-fit-delta"></small></span>'
      + '<span class="hw-fit-acts"><button type="button" class="hh-tool" data-hs-act="reroll-take" data-trait="' + esc(x.id) + '"></button></span></li>'),
    patch: (li, x) => {
      text(li.querySelector('b'), x.head);
      text(li.querySelector('.hw-fit-delta'), x.mine ? t('sinks.reroll_current', { rule: x.rule }) : x.rule);
      const b = li.querySelector('button');
      text(b, t(x.mine ? 'sinks.reroll_keep' : 'sinks.reroll_take'));
      prop(b, 'disabled', sc.pending || o.locked);
      attr(b, 'data-off-why', o.locked ? o.lockWhy : null);
    },
  });
  const pay = box.querySelector('[data-hs-act="reroll-pay"]'), asking = !off && askStands(sc, askKey(p.id));
  const fee = c.q && c.q.why === null ? c.q.fee : null;
  text(pay, asking ? t('controls.sure') : fee === null ? t('sinks.reroll') : t(list.length ? 'sinks.reroll_again' : 'sinks.reroll_for', { gold: gold(fee) }));
  cls(pay, 'is-primary', asking);
  prop(pay, 'disabled', sc.pending || !!off);
  attr(pay, 'data-off-why', off || null);
  /* into view when it opens and when the answer fills it, once each (carry.js's rule), from its head: a phone's footer stands over the end */
  const shown = p.id + ':' + (c.q ? list.map((x) => x.id).join() : '-');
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
  if (q.fee === null) return true;
  /* gold is burned: the first press says how much, the second pays */
  if (!askStands(sc, askKey(p.id))) {
    armAsk(sc, askKey(p.id), t(q.offer ? 'sinks.reroll_ask_again' : 'sinks.reroll_ask', { gold: gold(q.fee), trait: traitWords(p) }), 'reroll');
    repaint();
    return true;
  }
  dropAsk(sc);
  send(() => rerollTrait(st.account, st.cs, p.id), t('sinks.rerolling'), () => t('sinks.reroll_pick'), 'reroll');
  return true;
}

