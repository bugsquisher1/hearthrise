// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/market/sell-pieces.js — SELL A RARE: ONE PIECE OF THE ACCOUNT, PRICED IN THE OPEN (lane/market-pieces-client, 2026-12-15;
// 13-market.md 2.3, 1271-market-pieces.sql).
//
// Sell's third source, Rares: the account's free Rare, Very Rare and Signature pieces (the server's `pieces` section, the bag's Rares strip),
// each one listing of one. A worn or listed piece is not offered; the line over the list counts them. The sheet beside it is the stacks'
// sheet for a count of one: the store's price (the server's `sell`, the floor of the band), the open asks for Rares of its slot and rarity
// (printed, never a chip: another account can steer them), the ceiling once the server has said it, the fee, the cut and the net before the
// press. The chips are what no other account can steer (market-pieces.js pieceChips): the ask that matches the store, this piece's last.
// ONE PRESS, ONE KEY: a lost answer keeps the gesture, and the next press resends exactly it (market-intents.js marketPieceList).
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/market.js';
import { rows, text, cls, attr, prop, element } from '../../../render/paint.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { whole } from '../../../render/format.js';
import { itemIconHtml } from '../../widgets/bits.js';
import { goldOf } from '../../../session/item-sections.js';
import { withNeed } from '../../gear-gate.js';
import { piecesOf, freePiecesOf, freeMoldsOf } from '../../../session/piece-sections.js';
import { lockPieces } from '../../../session/piece-intents.js';
import { marketPieceList } from '../../../session/market-intents.js';
import { marketKey, answerLost } from '../../../session/market-gesture.js';
import { refusalText, runIntent } from '../../intent-words.js';
import { pieceTitle } from '../../market-news.js';
import { goldWords, feeOf } from '../../market-model.js';
import { pieceLines, pieceSheet, pieceChips, lowestOther } from '../../market-pieces.js';
import { pieceSuits } from '../../piece-suits.js';
import { showTip, hideTip } from '../item-tip.js';
import { heroGroundOf } from '../../widgets/first-target.js';
import { readLow, readWants, wantEach, rereadAll, holdGesture, dropGesture } from './state.js';
import { t } from '../../../render/player-text.js';
import { mw } from './iron-words.js';

/** The Rares source's list and sheet (inside Sell's pane, shown while Rares is the source). */
export function sellPiecesHtml() {
  return '<div class="hw-mk-cols hw-mk-pcols" hidden><ul class="hw-mk-list hw-mk-plist" role="listbox" aria-label="' + esc(t('bag.piece_strip')) + '"></ul>'
    + '<section class="hw-mk-page" aria-label="' + esc(t('bag.piece_strip')) + '"><div class="hw-hd-page">'
    + '<p class="hh-empty hw-mk-pickone">' + esc(t('shop.pieces_pick')) + '</p>'
    + '<div class="hw-mk-sheet"><div class="hw-mk-head"><span class="hw-ico hw-mk-ico"></span><div class="hw-mk-title"><h3 class="hw-hd-name hw-mk-name"></h3>'
    + '<p class="hw-hd-band hw-mk-kind"></p><p class="hw-hd-band hw-mk-kind hw-mk-found"></p></div></div>'
    + '<dl class="hw-mk-facts"><dt>' + esc(t('shop.fact_shop')) + '</dt><dd data-f="shop"></dd><dt>' + esc(t('shop.fact_low')) + '</dt><dd data-f="low"></dd>'
    + '<dt data-f="want-t" hidden>' + esc(t('market.want_head')) + '</dt><dd data-f="want" hidden></dd><dt data-f="high-t" hidden>' + esc(t('shop.fact_high')) + '</dt><dd data-f="high" hidden></dd></dl>'
    + '<div class="hw-mk-field"><label for="hw-mk-pask">' + esc(t('shop.piece_price')) + '</label><span class="hw-mk-chips"><input id="hw-mk-pask" type="number" min="1" step="1" class="hh-num" data-hs-act="mp-ask">'
    + '<button type="button" class="hh-seg" data-hs-act="mp-chip" data-chip="match" hidden></button><button type="button" class="hh-seg" data-hs-act="mp-chip" data-chip="last" hidden></button></span></div>'
    + '</div></div>'
    + '<div class="hw-mk-foot hw-mk-pfoot"><p class="hw-mk-terms"></p>'
    + '<div class="hw-mk-do"><p class="hs-note hw-mk-warn"></p><p class="hw-why hw-mk-why"></p><button type="button" class="hw-primary is-on" data-hs-act="mp-list"></button>'
    + '<button type="button" class="hh-tool hw-mk-forget" data-hs-act="mp-forget" hidden>' + esc(t('controls.cancel')) + '</button></div></div>'
    + '</section></div>';
}

/** The free pieces and the empty molds: each one listing of one. */
export const freeToSell = (cs) => freePiecesOf(cs).concat(freeMoldsOf(cs));
const whole0 = (raw) => { const n = Math.floor(Number(raw)); return Number.isSafeInteger(n) && n > 0 ? n : 0; };
const heroesOf = (ctx, cs) => (ctx.account && typeof ctx.account.characters === 'function' ? ctx.account.characters() : [cs]);

/* This piece's last ask, from the account's own History (never a number another account can print). */
export function lastPieceAsk(sc, id) {
  const row = sc.mine ? sc.mine.history.find((h) => h.what === 'listed' && h.piece && h.piece.id === id && Number.isSafeInteger(h.each)) : null;
  return row ? row.each : null;
}

/** What the Rares source leaves out, as labels: "Worn: 2 · Listed: 1" ('' for nothing). Pure over the section. */
export function keptPieces(sec) {
  if (!sec) return '';
  const worn = sec.pieces.filter((p) => p.worn).length, listed = sec.pieces.filter((p) => !p.worn && p.escrow === 'market').length;
  return [worn ? t('shop.piece_kept_worn', { count: whole(worn) }) : '', listed ? t('shop.piece_kept_listed', { count: whole(listed) }) : ''].filter(Boolean).join(' · ');
}

function patchSheet(pane, v, p) {
  const { cs, sc, ctx } = v;
  const f = sc.sell;
  const sheet = pane.querySelector('.hw-mk-pcols .hw-mk-sheet');
  const foot = pane.querySelector('.hw-mk-pfoot');
  cls(sheet, 'is-on', !!p);
  cls(foot, 'is-on', !!p);
  cls(pane.querySelector('.hw-mk-pcols .hw-mk-pickone'), 'is-on', !p);
  if (!p) return;
  readLow(ctx, cs, sc, p);
  readWants(ctx, cs, sc, p.id, freeToSell(cs));
  const ico = sheet.querySelector('.hw-mk-ico');
  if (ico.getAttribute('data-piece') !== p.id) { attr(ico, 'data-piece', p.id); ico.innerHTML = itemIconHtml(ctx.glyphs, p); }
  const suit = pieceSuits(heroesOf(ctx, cs), p, cs);
  const lines = pieceLines(p, suit ? suit.name : '');
  text(sheet.querySelector('.hw-mk-name'), pieceTitle(p));
  text(sheet.querySelector('.hw-mk-kind'), withNeed(cs, p.base, lines.traits));
  text(sheet.querySelector('.hw-mk-found'), lines.found);
  text(sheet.querySelector('[data-f="shop"]'), p.sell === null ? t('bag.piece_store_none') : goldWords(p.sell));
  const low = f.low && f.low.key === p.slot + '|' + p.rarity ? lowestOther(f.low.rows, p) : undefined;
  text(sheet.querySelector('[data-f="low"]'), low === undefined ? t('shop.rares_reading') : low === null ? t('shop.fact_none_listed') : goldWords(low));
  const best = wantEach(sc, p.id);
  for (const k of ['want-t', 'want']) prop(sheet.querySelector('[data-f="' + k + '"]'), 'hidden', best === null);
  text(sheet.querySelector('[data-f="want"]'), best === null ? '' : goldWords(best));
  const ceiling = f.ceil.has(p.id) ? f.ceil.get(p.id) : null;
  for (const k of ['high-t', 'high']) prop(sheet.querySelector('[data-f="' + k + '"]'), 'hidden', ceiling === null);
  text(sheet.querySelector('[data-f="high"]'), ceiling === null ? '' : goldWords(ceiling));
  const g = sc.gesture && sc.gesture.kind === 'plist' && sc.gesture.piece === p.id ? sc.gesture : null;
  const askEl = sheet.querySelector('[data-hs-act="mp-ask"]');
  if (ctx.doc.activeElement !== askEl) prop(askEl, 'value', g ? String(g.ask) : f.pask);
  prop(askEl, 'disabled', v.off || !!g);
  const chips = pieceChips(sc.rules, p, lastPieceAsk(sc, p.id));
  for (const b of sheet.querySelectorAll('[data-hs-act="mp-chip"]')) {
    const c = chips.find((x) => x.chip === b.getAttribute('data-chip'));
    prop(b, 'hidden', !c);
    text(b, c ? c.label : '');
    prop(b, 'disabled', v.off || !!g);
  }
  const ask = g ? g.ask : whole0(f.pask);
  const s = pieceSheet({ rules: sc.rules, piece: p, ask, ceiling, purse: goldOf(cs) });
  text(foot.querySelector('.hw-mk-terms'), s.terms);
  /* a Rare that suits a hero of the account is said before it goes (piece-suits.js; the setup's "List anyway?" for a stack) */
  text(foot.querySelector('.hw-mk-warn'), [s.under, suit ? t('bag.piece_suits', { name: suit.name }) : ''].filter(Boolean).join(' · '));
  text(foot.querySelector('.hw-mk-why'), s.why || f.msg);
  const press = foot.querySelector('.hw-primary');
  /* locked, the press unlocks it right here (2950-rare-lock.sql) */
  const shut = !!p.locked && !g;
  attr(press, 'data-hs-act', shut ? 'mp-unlock' : 'mp-list');
  text(press, g && !sc.pending ? t('controls.try_again') : shut ? t('controls.unlock') : s.press);
  prop(press, 'disabled', v.off || (!g && !shut && (!!s.why || !ask)));
  attr(press, 'data-off-why', v.offWhy || (!shut && s.why) || null);
  prop(foot.querySelector('.hw-mk-forget'), 'hidden', !g);
}

/** Paint Sell's Rares: the account's free pieces and the picked one's sheet. */
export function patchSellPieces(v, pane) {
  const { cs, sc, ctx } = v;
  const f = sc.sell;
  const sec = piecesOf(cs);
  const free = sec ? freeToSell(cs) : [];
  if (f.piece && !free.some((p) => p.id === f.piece) && !(sc.gesture && sc.gesture.kind === 'plist')) f.piece = null;
  rows(pane.querySelector('.hw-mk-plist'), free, {
    key: (p) => p.id,
    build: (p) => element(ctx.doc, '<li class="hw-mk-row" role="option" data-hs-act="mp-pick" data-piece="' + esc(p.id) + '" tabindex="-1"><span class="hw-ico">' + itemIconHtml(ctx.glyphs, p) + '</span>'
      + '<span class="hw-line-name"><b></b><small></small></span></li>'),
    patch: (li, p) => {
      const on = f.piece === p.id;
      cls(li, 'is-picked', on);
      attr(li, 'aria-selected', String(on));
      text(li.querySelector('b'), pieceTitle(p));
      text(li.querySelector('small'), [pieceLines(p, '').traits, p.sell === null ? '' : t('shop.piece_shop_pays', { gold: whole(p.sell) })].filter(Boolean).join(' · '));
    },
  });
  text(pane.querySelector('.hw-mk-kept'), !free.length && !keptPieces(sec) ? t('shop.pieces_none') : keptPieces(sec));
  cls(pane, 'is-paged', sc.paged && !!f.piece);
  cls(pane, 'is-bare', !free.length);
  /* a Rare whose listing's answer was lost may be on the Market already: its sheet stays for Try Again */
  const held = sec && sc.gesture && sc.gesture.kind === 'plist' ? sc.gesture.piece : null;
  patchSheet(pane, v, free.find((p) => p.id === f.piece) || (held && held === f.piece ? sec.pieces.find((p) => p.id === held) : null) || null);
}

/* ONE PRESS, ONE KEY. */
async function runList(o) {
  const { ctx, cs, sc, repaint } = o;
  const f = sc.sell;
  const p = freeToSell(cs).find((x) => x.id === f.piece) || null;
  const g = sc.gesture && sc.gesture.kind === 'plist' && sc.gesture.piece === f.piece ? sc.gesture
    : p ? holdGesture(sc, { kind: 'plist', piece: p.id, ask: whole0(f.pask), key: marketKey(), name: pieceTitle(p) }) : null;
  if (!g) return;
  sc.pending = true;
  sc.msg = mw('shop.scales_busy');
  f.msg = '';
  repaint();
  let r;
  try { r = await marketPieceList(ctx.account, cs, { piece: g.piece, ask: g.ask, key: g.key }); } catch (e) { r = { ok: false, error: 'network' }; }
  sc.pending = false;
  if (answerLost(r)) { sc.msg = mw('shop.offer_lost'); repaint(); return; }
  dropGesture(sc);
  if (!r.ok) {
    sc.msg = refusalText(r, cs);
    /* the server's ceiling for this piece, once it said it: the sheet shows it from now on */
    if (r.error === 'price_above_cap' && r.figures && Number.isSafeInteger(r.figures.ceiling)) f.ceil.set(g.piece, r.figures.ceiling);
  } else {
    sc.iron.kick = 3;
    const fee = goldWords(r.receipt && Number.isSafeInteger(r.receipt.fee) ? r.receipt.fee : sc.rules ? feeOf(sc.rules, 1, g.ask) : 0);
    /* a piece that met a Wanted sold to it at once (market release 1), at the Wanted's price */
    sc.msg = r.soldNow && Number.isSafeInteger(r.soldNow.gross) ? mw('market.want_sold_piece', { name: g.name, gold: goldWords(r.soldNow.gross), net: goldWords(Number.isSafeInteger(r.soldNow.net) ? r.soldNow.net : r.soldNow.gross) }) : mw('shop.piece_listed', { name: g.name, price: goldWords(g.ask), fee });
    f.piece = null; f.rest = true; f.pask = '';
    sc.paged = false;
  }
  repaint();
  await rereadAll(ctx, cs, sc);
}

/** Sell's Rares presses. True when one was handled. */
export function actSellPieces(o, action, ev, el) {
  const { ctx, cs, sc, repaint } = o;
  const f = sc.sell;
  if (action === 'mp-pick') {
    const id = el.getAttribute('data-piece');
    const p = freeToSell(cs).find((x) => x.id === id) || null;
    if (ev.type === 'mouseover') { if (p) showTip(ctx.doc, el, p.base, { piece: p, ground: heroGroundOf(cs) }); return false; }
    if (ev.type === 'mouseout') { if (!el.contains(ev.relatedTarget)) hideTip(ctx.doc); return false; }
    if (ev.type !== 'click') return false;
    hideTip(ctx.doc);
    if (f.piece !== id) { f.piece = id; f.pask = ''; f.msg = ''; if (sc.gesture && sc.gesture.kind === 'plist') dropGesture(sc); }
    sc.paged = true;
    sc.msg = '';
    repaint();
    return true;
  }
  /* a new price is a new question: the last press's answer was about the old one */
  if (action === 'mp-ask' && ev.type === 'input') { f.pask = el.value.slice(0, 12); f.msg = ''; sc.msg = ''; repaint(); return false; }
  if (ev.type !== 'click') return false;
  if (action === 'mp-chip') {
    const p = freeToSell(cs).find((x) => x.id === f.piece) || null;
    const c = pieceChips(sc.rules, p, p ? lastPieceAsk(sc, p.id) : null).find((x) => x.chip === el.getAttribute('data-chip'));
    if (c) { f.pask = String(c.ask); repaint(); }
    return true;
  }
  if (action === 'mp-unlock') {
    const p = freeToSell(cs).find((x) => x.id === f.piece);
    if (p && p.locked && !sc.pending) { f.msg = ''; runIntent(sc, repaint, () => lockPieces(ctx.account, cs, [p], false), t('satchel.unlocking'), null, cs); }
    return true;
  }
  if (action === 'mp-forget') { dropGesture(sc); sc.msg = ''; repaint(); rereadAll(ctx, cs, sc); return true; }
  if (action === 'mp-list') { if (!sc.pending && !el.disabled && f.piece) runList(o); return true; }
  return false;
}
