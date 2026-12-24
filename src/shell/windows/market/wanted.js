// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/market/wanted.js — POST A WANTED: THE ITEM PAGE'S FORM, THE PIECE FORM UNDER RARES, AND MY LISTINGS' WANTED.
//
// Market release 1 (2026-12-20). A Wanted is a buy order: how many, and the most the player pays each. The server holds that gold from
// the purse and fills the order from any listing at or under the price, at once against what is listed now and then the moment one is
// listed, even while the buyer is away (market_want_place). The form shows the gold it will hold and the fee before the press; every
// number after it is the server's answer. An item nobody sells has this form as its page's next step ("Nobody is selling Longbows
// yet."); an item for sale keeps Buy, with Post a Wanted beside it. A Rare is wanted by its slot, any of up to three Traits at a lowest
// rank, its rarity and a price (market_want_piece_place). My listings holds each Wanted on one line with Cancel, which gives the held
// gold back (market_want_cancel). ONE KEY PER GESTURE, as every market write: a lost answer keeps its key for the next press.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/market.js';
import { rows, text, cls, attr, prop, element } from '../../../render/paint.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { whole } from '../../../render/format.js';
import { itemIconHtml } from '../../widgets/bits.js';
import { glyphSvg } from '../../launcher.js';
import { DOLL } from '../inventory/doll.js';
import { goldOf } from '../../../session/item-sections.js';
import { marketWantPlace, marketWantPiecePlace, marketWantCancel } from '../../../session/market-intents.js';
import { marketKey, answerLost } from '../../../session/market-gesture.js';
import { WANT_TRAITS } from '../../../session/edge-intents.js';
import { refusalText } from '../../intent-words.js';
import { withNeed } from '../../gear-gate.js';
import { goldWords } from '../../market-model.js';
import { slotPicks } from '../../market-pieces.js';
import { WANT_PICKS, wantHold, wantedLine, placedWords, canceledWords, nobodyWords } from '../../market-wanted.js';
import { slotTraits, nameOf } from '../../../render/source-names.js';
import { suggested } from './sell.js';
import { rereadAll, holdGesture, dropGesture } from './state.js';
import { t } from '../../../render/player-text.js';
import { mw } from './iron-words.js';

const RANKS = Object.freeze([1, 2, 3]);
const ROMAN = Object.freeze(['', 'I', 'II', 'III']);
const whole0 = (raw) => { const n = Math.floor(Number(raw)); return Number.isSafeInteger(n) && n > 0 ? n : 0; };

/* ── THE ITEM PAGE'S FORM ───────────────────────────────────────────────── */

/** The item page's Wanted foot (beside Buy's, one of the two on at a time), and its lead for an item nobody sells. */
export function wantFootHtml() {
  return '<div class="hw-mk-foot hw-mk-wantfoot"><div class="hw-mk-wfields">'
    + '<div class="hw-mk-field"><label for="hw-mk-wqty">' + t('market.how_many') + '</label><span class="hw-mk-chips"><input id="hw-mk-wqty" type="number" min="1" step="1" class="hh-num" data-hs-act="mw-qty"></span></div>'
    + '<div class="hw-mk-field"><label for="hw-mk-weach">' + t('market.want_most_each') + '</label><span class="hw-mk-chips"><input id="hw-mk-weach" type="number" min="1" step="1" class="hh-num" data-hs-act="mw-each"></span></div></div>'
    + '<p class="hw-mk-terms hw-mk-wterms"></p>'
    + '<div class="hw-mk-do"><p class="hw-why hw-mk-why"></p><button type="button" class="hh-tool hw-mk-wback" data-hs-act="mw-back">' + t('market.want_buy_instead') + '</button>'
    + '<button type="button" class="hw-primary is-on" data-hs-act="mw-post"></button></div></div>';
}

/** The press that swaps Buy for the form, in Buy's row. */
export const wantOpenHtml = () => '<button type="button" class="hh-tool hw-mk-wopen" data-hs-act="mw-open">' + t('market.want_post') + '</button>';

/** Does the page show the Wanted form instead of Buy? Nobody else sells it, or the player asked for the form. Pure over the scratch. */
export function wantShown(sc, page, available) {
  if (!page) return false;
  return available === 0 || sc.wform.open === page.id || !!(sc.gesture && sc.gesture.kind === 'want' && sc.gesture.item === page.id);
}

/* Why the form's press is off, or '': the server's own bounds where it has said them, the purse, the account's cap. */
function wantWhy(v, s, qty, each, hold) {
  const { cs, sc } = v;
  const mine = sc.mine;
  const purse = goldOf(cs);
  if (mine && mine.maxWanted !== null && mine.wanted.length >= mine.maxWanted) return t('market.want_full', { max: whole(mine.maxWanted) });
  if (!qty) return t('market.set_a_quantity');
  if (!each) return t('market.set_a_price');
  if (s && s.floor !== null && each < s.floor) return t('market.minimum_price_each', { floor: whole(s.floor), whole: '' });
  if (s && s.ceiling !== null && each > s.ceiling) return t('market.maximum_price_each', { ceiling: whole(s.ceiling) });
  if (hold && purse !== null && purse < hold.held + hold.fee) return t('market.need_more', { left: goldWords(hold.held + hold.fee - purse) });
  return '';
}

/** The form's first price for `id`: the catalogue's, inside the server's bounds, a number no other account can steer. */
export function wantFill(sc, id, s) {
  const f = sc.wform;
  if (f.filled === id) return;
  const sug = suggested(id, s);
  f.item = id; f.qty = '1'; f.each = sug === null ? '' : String(sug); f.filled = id;
}

/** Paint the item page's Wanted: the lead of an item nobody sells, and the form when it is shown (`on`). */
export function patchWant(root, v, page, s, on) {
  const { sc, ctx } = v;
  const foot = root.querySelector('.hw-mk-wantfoot');
  const listable = !!s && s.listable;
  cls(foot, 'is-on', on && listable);
  if (!on || !listable) return;
  const id = page.id, f = sc.wform;
  const g = sc.gesture && sc.gesture.kind === 'want' && sc.gesture.item === id ? sc.gesture : null;
  wantFill(sc, id, s);
  const qtyEl = foot.querySelector('[data-hs-act="mw-qty"]'), eachEl = foot.querySelector('[data-hs-act="mw-each"]');
  if (ctx.doc.activeElement !== qtyEl) prop(qtyEl, 'value', g ? String(g.qty) : f.qty);
  if (ctx.doc.activeElement !== eachEl) prop(eachEl, 'value', g ? String(g.each) : f.each);
  prop(qtyEl, 'disabled', v.off || !!g);
  prop(eachEl, 'disabled', v.off || !!g);
  const qty = g ? g.qty : whole0(f.qty), each = g ? g.each : whole0(f.each);
  const hold = wantHold(sc.rules, qty, each);
  const why = g ? '' : wantWhy(v, s, qty, each, hold);
  text(foot.querySelector('.hw-mk-wterms'), hold && !why ? t('market.want_terms', { held: goldWords(hold.held), fee: goldWords(hold.fee) }) : '');
  text(foot.querySelector('.hw-mk-why'), why);
  /* Buy instead only where there is something to buy */
  const others = page.asks.some((a) => a.listings.some((l) => !l.mine));
  prop(foot.querySelector('.hw-mk-wback'), 'hidden', !others || !!g);
  const press = foot.querySelector('[data-hs-act="mw-post"]');
  text(press, g && !sc.pending ? t('controls.try_again') : qty && each ? t('market.want_press', { qty: whole(qty), each: whole(each) }) : t('market.want_post'));
  prop(press, 'disabled', v.off || !!why);
  attr(press, 'data-off-why', v.offWhy || why || null);
}

/** The lead an item page says when nobody sells it: { head, body }, else null. */
export const wantLead = (page, s, available) => (page && s && s.listable && available === 0 ? nobodyWords(page.id) : null);

async function runWant(o) {
  const { ctx, cs, sc, repaint } = o;
  const f = sc.wform;
  const g = sc.gesture && sc.gesture.kind === 'want' && sc.gesture.item === f.item ? sc.gesture
    : holdGesture(sc, { kind: 'want', item: f.item, qty: whole0(f.qty), each: whole0(f.each), key: marketKey() });
  sc.pending = true;
  sc.msg = mw('market.want_placing');
  repaint();
  let r;
  try { r = await marketWantPlace(ctx.account, cs, { item: g.item, qty: g.qty, maxEach: g.each, key: g.key }); } catch (e) { r = { ok: false, error: 'network' }; }
  sc.pending = false;
  if (answerLost(r)) { sc.msg = mw('market.want_lost'); repaint(); return; }
  dropGesture(sc);
  /* the count goes: the form stays under the pointer where nobody sells the item, and a second press posted one more */
  if (r.ok) { sc.msg = placedWords(r); f.open = null; f.qty = ''; } else sc.msg = refusalText(r, cs);
  repaint();
  await rereadAll(ctx, cs, sc);
}

/* ── THE PIECE FORM, UNDER RARES ────────────────────────────────────────── */

/** The Rares view's Wanted: its press, and the form it opens in the list's place. */
export function pieceWantHtml() {
  const opts = (list) => list.map(([val, l]) => '<option value="' + esc(val) + '">' + esc(l) + '</option>').join('');
  return '<section class="hw-mk-pwant" hidden><button type="button" class="hh-tool hw-mk-pwopen" data-hs-act="mw-popen">' + esc(t('market.want_piece_open')) + '</button>'
    + '<div class="hw-mk-pwform" hidden><div class="hw-hd-page"><p class="hw-mk-lead-p">' + esc(t('market.want_piece_head')) + '</p>'
    + '<div class="hw-mk-field"><label for="hw-mk-pwslot">' + esc(t('market.want_slot')) + '</label><select id="hw-mk-pwslot" class="hh-select" data-hs-act="mw-pslot">'
    + '<option value="">' + esc(t('market.want_pick_slot')) + '</option>' + opts(slotPicks().filter(([val]) => val)) + '</select></div>'
    + '<div class="hw-mk-field"' + (WANT_PICKS.length > 1 ? '' : ' hidden') + '><label for="hw-mk-pwrar">' + esc(t('market.want_rarity')) + '</label><select id="hw-mk-pwrar" class="hh-select" data-hs-act="mw-prarity">'
    + opts(WANT_PICKS.map((r) => [r, t('item.rarity_' + r)])) + '</select></div>'
    + '<div class="hw-mk-field hw-mk-pwtr"><label>' + esc(t('market.want_traits')) + '</label><span class="hw-mk-chips hw-mk-pwtraits" role="group" aria-label="' + esc(t('market.want_traits')) + '"></span></div>'
    + '<div class="hw-mk-field"><label>' + esc(t('market.want_rank')) + '</label><span class="hw-mk-chips" role="group" aria-label="' + esc(t('market.want_rank')) + '">'
    + RANKS.map((n) => '<button type="button" class="hh-seg" data-hs-act="mw-prank" data-rank="' + n + '" aria-pressed="false">' + ROMAN[n] + '</button>').join('') + '</span></div>'
    + '<div class="hw-mk-field"><label for="hw-mk-pwmax">' + esc(t('market.want_price')) + '</label><span class="hw-mk-chips"><input id="hw-mk-pwmax" type="number" min="1" step="1" class="hh-num" data-hs-act="mw-pmax"></span></div>'
    + '</div><div class="hw-mk-foot is-on hw-mk-pwfoot"><p class="hw-mk-terms hw-mk-pwterms"></p><div class="hw-mk-do"><p class="hw-why hw-mk-why"></p>'
    + '<button type="button" class="hh-tool" data-hs-act="mw-pclose">' + t('controls.cancel') + '</button><button type="button" class="hw-primary is-on" data-hs-act="mw-ppost"></button></div></div></div></section>';
}

/** Paint the piece Wanted (`on`: Browse shows Rares). True while its form is open. */
export function patchPieceWant(v, pane, on) {
  const { sc, ctx } = v;
  const box = pane.querySelector('.hw-mk-pwant');
  prop(box, 'hidden', !on);
  const p = on ? sc.wform.piece : null;
  const form = box.querySelector('.hw-mk-pwform');
  prop(form, 'hidden', !p);
  prop(box.querySelector('.hw-mk-pwopen'), 'hidden', !!p);
  prop(box.querySelector('.hw-mk-pwopen'), 'disabled', v.off);
  if (!p) return false;
  const g = sc.gesture && sc.gesture.kind === 'pwant' ? sc.gesture : null;
  const slotEl = form.querySelector('[data-hs-act="mw-pslot"]'), rarEl = form.querySelector('[data-hs-act="mw-prarity"]'), maxEl = form.querySelector('[data-hs-act="mw-pmax"]');
  prop(slotEl, 'value', p.slot);
  prop(rarEl, 'value', p.rarity);
  if (ctx.doc.activeElement !== maxEl) prop(maxEl, 'value', p.max);
  for (const el of [slotEl, rarEl, maxEl]) prop(el, 'disabled', v.off || !!g);
  const pool = p.slot ? slotTraits(p.slot) : [];
  rows(form.querySelector('.hw-mk-pwtraits'), [''].concat(pool), {
    key: (id) => id || '*',
    build: (id) => element(ctx.doc, '<button type="button" class="hh-seg" data-hs-act="mw-ptrait" data-trait="' + esc(id) + '" aria-pressed="false">' + esc(id ? nameOf(id) || id : t('market.want_any_trait')) + '</button>'),
    patch: (b, id) => {
      const picked = id ? p.traits.includes(id) : !p.traits.length;
      attr(b, 'aria-pressed', String(picked));
      prop(b, 'disabled', v.off || !!g || (!!id && !picked && p.traits.length >= WANT_TRAITS));
    },
  });
  prop(form.querySelector('.hw-mk-pwtr'), 'hidden', !p.slot);
  for (const b of form.querySelectorAll('[data-hs-act="mw-prank"]')) { attr(b, 'aria-pressed', String(Number(b.getAttribute('data-rank')) === p.rank)); prop(b, 'disabled', v.off || !!g); }
  const max = whole0(p.max);
  const hold = wantHold(sc.rules, 1, max);
  const mine = sc.mine, purse = goldOf(v.cs);
  const why = g ? '' : mine && mine.maxWanted !== null && mine.wanted.length >= mine.maxWanted ? t('market.want_full', { max: whole(mine.maxWanted) })
    : !p.slot ? t('market.want_pick_slot') : !max ? t('market.set_a_price')
    : hold && purse !== null && purse < hold.held + hold.fee ? t('market.need_more', { left: goldWords(hold.held + hold.fee - purse) }) : '';
  text(form.querySelector('.hw-mk-pwterms'), hold && !why ? t('market.want_terms', { held: goldWords(hold.held), fee: goldWords(hold.fee) }) : '');
  text(form.querySelector('.hw-mk-why'), why);
  const press = form.querySelector('[data-hs-act="mw-ppost"]');
  text(press, g && !sc.pending ? t('controls.try_again') : max ? t('market.want_piece_press', { price: goldWords(max) }) : t('market.want_post'));
  prop(press, 'disabled', v.off || !!why);
  attr(press, 'data-off-why', v.offWhy || why || null);
  return true;
}

async function runPieceWant(o) {
  const { ctx, cs, sc, repaint } = o;
  const p = sc.wform.piece;
  const g = sc.gesture && sc.gesture.kind === 'pwant' ? sc.gesture
    : holdGesture(sc, { kind: 'pwant', slot: p.slot, traits: p.traits.slice(), rank: p.rank, rarity: p.rarity, max: whole0(p.max), key: marketKey() });
  sc.pending = true;
  sc.msg = mw('market.want_placing');
  repaint();
  let r;
  try { r = await marketWantPiecePlace(ctx.account, cs, { slot: g.slot, traits: g.traits, minRank: g.rank, rarity: g.rarity, max: g.max, key: g.key }); } catch (e) { r = { ok: false, error: 'network' }; }
  sc.pending = false;
  if (answerLost(r)) { sc.msg = mw('market.want_lost'); repaint(); return; }
  dropGesture(sc);
  if (r.ok) { sc.msg = placedWords(r); sc.wform.piece = null; } else sc.msg = refusalText(r, cs);
  repaint();
  await rereadAll(ctx, cs, sc);
}

/* ── MY LISTINGS' WANTED ─────────────────────────────────────────────────── */

/** My listings' Wanted section (over the listings). */
export const wantedMineHtml = () => '<div class="hw-mk-wsec"><h4 class="hw-hd-h hw-mk-want-h">' + t('market.want_head') + ' <small class="hw-mk-want-n"></small></h4><ul class="hw-ledger hw-mk-wanted"></ul>'
  + '<h4 class="hw-hd-h hw-mk-sale-h">' + t('market.for_sale') + '</h4></div>';

/* a piece Wanted's icon: the paper doll's ghost glyph for its slot (a ring's, the first ring's) */
export function slotGlyph(glyphs, slot) {
  const row = DOLL.find(([id]) => id === slot || id === slot + '1');
  return row ? glyphSvg(glyphs, row[2]) : '';
}

/** Paint My listings' Wanted: one line each with Cancel; the section stands only while the account has one. */
export function patchWantedMine(root, v) {
  const { sc, ctx } = v;
  const list = sc.mine ? sc.mine.wanted : [];
  const now = Date.now();
  prop(root.querySelector('.hw-mk-wsec'), 'hidden', !list.length);
  text(root.querySelector('.hw-mk-want-n'), list.length && sc.mine.maxWanted ? t('market.want_count', { n: whole(list.length), max: whole(sc.mine.maxWanted) }) : '');
  rows(root.querySelector('.hw-mk-wanted'), list, {
    key: (w) => w.id,
    build: (w) => element(ctx.doc, '<li class="hw-line hw-mk-wrow"><span class="hw-ico">' + (w.kind === 'piece' ? slotGlyph(ctx.glyphs, w.crit.slot) : itemIconHtml(ctx.glyphs, w.item)) + '</span>'
      + '<span class="hw-line-name"><b></b></span><button type="button" class="hh-tool" data-hs-act="mw-cancel" data-wanted="' + esc(w.id) + '">' + t('controls.cancel') + '</button></li>'),
    patch: (li, w) => {
      /* what the item asks of this hero, as every row of the Weighhouse says it (gear-gate.js withNeed) */
      text(li.querySelector('b'), w.kind === 'item' ? withNeed(v.cs, w.item, wantedLine(w, now)) : wantedLine(w, now));
      prop(li.querySelector('button'), 'disabled', sc.pending);
    },
  });
}

async function runCancel(o, id) {
  const { ctx, cs, sc, repaint } = o;
  const keys = sc.wform.keys;
  if (!keys.has(id)) keys.set(id, marketKey());
  sc.pending = true;
  sc.msg = mw('market.want_canceling');
  repaint();
  let r;
  try { r = await marketWantCancel(ctx.account, cs, id, keys.get(id)); } catch (e) { r = { ok: false, error: 'network' }; }
  sc.pending = false;
  if (answerLost(r)) { sc.msg = mw('market.want_lost'); repaint(); return; }
  keys.delete(id);
  sc.msg = r.ok ? canceledWords(r.canceled) : refusalText(r, cs);
  repaint();
  await rereadAll(ctx, cs, sc);
}

/* ── THE PRESSES ─────────────────────────────────────────────────────────── */

/** The Wanted presses, on Browse and My listings. True when one was handled. */
export function actWanted(o, action, ev, el) {
  const { sc, repaint } = o;
  const f = sc.wform;
  if (action === 'mw-qty' && ev.type === 'input') { f.qty = el.value.slice(0, 12); repaint(); return false; }
  if (action === 'mw-each' && ev.type === 'input') { f.each = el.value.slice(0, 12); repaint(); return false; }
  if (action === 'mw-pmax' && ev.type === 'input') { if (f.piece) { f.piece.max = el.value.slice(0, 12); repaint(); } return false; }
  if (action === 'mw-pslot' && ev.type === 'change') { if (f.piece) { f.piece.slot = el.value; f.piece.traits = []; repaint(); } return false; }
  if (action === 'mw-prarity' && ev.type === 'change') { if (f.piece && WANT_PICKS.includes(el.value)) { f.piece.rarity = el.value; repaint(); } return false; }
  if (ev.type !== 'click' || !/^mw-/.test(action)) return false;
  if (action === 'mw-open') { f.open = sc.pick; sc.iron.bought = null; sc.msg = ''; repaint(); return true; }
  if (action === 'mw-back') { f.open = null; sc.msg = ''; repaint(); return true; }
  if (action === 'mw-post') { if (!sc.pending && !el.disabled && f.item) runWant(o); return true; }
  if (action === 'mw-popen') { f.piece = { slot: sc.rares.slot || '', rarity: WANT_PICKS.includes(sc.rares.rarity) ? sc.rares.rarity : 'rare', traits: [], rank: 1, max: '' }; sc.msg = ''; repaint(); return true; }
  if (action === 'mw-pclose') { f.piece = null; if (sc.gesture && sc.gesture.kind === 'pwant') dropGesture(sc); repaint(); return true; }
  if (action === 'mw-ptrait' && f.piece) {
    const id = el.getAttribute('data-trait');
    const tr = f.piece.traits;
    f.piece.traits = !id ? [] : tr.includes(id) ? tr.filter((x) => x !== id) : tr.length < WANT_TRAITS ? tr.concat(id) : tr;
    repaint();
    return true;
  }
  if (action === 'mw-prank' && f.piece) { f.piece.rank = Number(el.getAttribute('data-rank')) || 1; repaint(); return true; }
  if (action === 'mw-ppost') { if (!sc.pending && !el.disabled && f.piece) runPieceWant(o); return true; }
  if (action === 'mw-cancel') { if (!sc.pending) runCancel(o, el.getAttribute('data-wanted')); return true; }
  return false;
}
