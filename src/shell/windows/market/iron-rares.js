// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/market/iron-rares.js — BROWSE'S RARES AND THE RARE WANTED (?ui=iron; iron.js holds the frame).
//
// One row a listing, cheapest first, by the server's cursor; the picked one's piece beside it: its statistics, its Traits and what each does,
// where it was found, who of the account it is an upgrade for. Slot, rarity and Trait narrow it, each the server's own filter. The rules and
// the presses are rares.js's (mr-*) and wanted.js's (mw-p*); this file only draws them.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/market.js';
import '../../../data/text/late/forge.js';
import { rows, text, attr, prop, markup, element } from '../../../render/paint.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { whole } from '../../../render/format.js';
import { t } from '../../../render/player-text.js';
import { IK } from '../../../render/iron-kit.js';
import { ITEMS } from '../../../data/items.js';
import { LEVEL_REQ } from '../../../data/gear-tiers.js';
import { statLines } from '../../bag-model.js';
import { playOf, signatureRuleOf } from '../../item-lore.js';
import { pieceName, traitRules, traitWords, whereWords, pieceLevel, standingWord } from '../../piece-words.js';
import { pileWords, recipeRows, fitsWords } from '../../mold-words.js';
import { slotPicks, rarityPicks, slotWords, pieceAskStep } from '../../market-pieces.js';
import { WANT_RARITIES, wantHold } from '../../market-wanted.js';
import { bestHero } from '../../item-verdicts.js';
import { traitMark } from '../../trait-tip.js';
import { goldOf } from '../../../session/item-sections.js';
import { slotTraits, traitSlots, traitName } from '../../../render/source-names.js';
import { WANT_TRAITS } from '../../../session/edge-intents.js';
import { readRares, cancelAsked } from './state.js';
import { wantStop } from './iron-browse.js';
import { gp, whole0, heroesOf, leftShort, leafHtml, rowEl, cell, setRow, noneIn, well, field, press, dealHtml, patchDeal, patchWell, patchChoice, headHtml, patchHead, weigh, gateRow, needRow, lostRows, purseRows, rowsHtml } from './iron-parts.js';

const ROMAN = Object.freeze(['', 'I', 'II', 'III', 'IV', 'V']);
const RANKS = Object.freeze([1, 2, 3]);

/** The hero's Level a piece asks for, or null. */
export const needLevel = (p) => { const it = ITEMS[p.base]; return it && it.reqSkill === LEVEL_REQ && it.reqLv > 1 ? it.reqLv : null; };
export const levelCell = (p) => { const n = needLevel(p); return n === null ? '–' : whole(n); };
/** A piece's small line: its Traits, or its rarity (a Signature's name is its rule). */
export const pieceSmall = (p) => (p.mold ? p.mold.piles.map((x) => pileWords(x)).join(' · ') : traitWords(p) || standingWord(p));

export const raresLeaf = () => leafHtml('rares', [[t('market.mi_item')], [t('market.mi_level'), 'r'], [t('market.mi_expires'), 'r'], [t('shop.piece_price'), 'r is-acct']], 'rares',
  { pick: true, cls: 'is-two', label: t('bag.piece_strip'), more: '<button type="button" class="mk-ink mk-more" data-hs-act="mr-more" hidden>' + esc(t('shop.rares_more')) + '</button>' });

/** The Rares row's lists: slot, rarity, and (from a server that filters by it) Trait with its lowest rank.
 * @returns {{ id: string, label: string, short?: string, opts: readonly (readonly string[])[], on: string }[]} */
export function raresDrops(sc) {
  const f = sc.rares, slots = slotPicks(), rar = rarityPicks(sc.rares.forging), at = (list, v) => (list.find(([x]) => x === v) || list[0])[1];
  const name = (word, v) => (f.trait && !v ? word : '');   // four lists at once: an unset one shows its name alone
  /** @type {{ id: string, label: string, short?: string, opts: readonly (readonly string[])[], on: string }[]} */
  const out = [{ id: 'slot', label: at(slots, f.slot), short: name(t('market.want_slot'), f.slot), opts: slots, on: f.slot }, { id: 'rarity', label: at(rar, f.rarity), short: name(t('market.want_rarity'), f.rarity), opts: rar, on: f.rarity }];
  if (!sc.rares.byTrait) return out;
  const traits = [['', t('market.mi_all_traits')]].concat(traitPicks(f.slot)), ranks = RANKS.map((n) => [String(n), n === 1 ? t('market.mi_any_rank') : t('market.mi_rank_up', { rank: ROMAN[n] })]);
  out.push({ id: 'trait', label: at(traits, f.trait), opts: traits, on: f.trait });
  if (f.trait) out.push({ id: 'rank', label: at(ranks, String(f.rank)), short: f.rank > 1 ? t('market.mi_rank_plus', { rank: ROMAN[f.rank] }) : '', opts: ranks, on: String(f.rank) });
  return out;
}
let ALL = null;
/** Every Trait a piece of `slot` can carry (every slot's when none is picked), by name. */
export function traitPicks(slot) {
  if (!ALL) ALL = traitSlots().flatMap((s) => slotTraits(s));
  return [...new Set(slot ? slotTraits(slot) : ALL)].map((id) => [id, traitName(id) || id]).sort((a, b) => a[1].localeCompare(b[1]));
}

const picked = (sc) => (sc.rares.rows || []).find((l) => l.id === sc.iron.rare) || null;
export function patchRareList(v) {
  const { cs, sc, root, ctx } = v, f = sc.rares, now = Date.now();
  if (f.rows === null) readRares(ctx, cs, sc);
  const list = f.rows || [];
  if (list.length && !picked(sc) && !sc.pending) sc.iron.rare = list[0].id;
  if (sc.rareAsk && !list.some((l) => pieceAskStep(sc.rareAsk, l) === 'go')) sc.rareAsk = null;
  rows(root.querySelector('[data-l="rares"]'), list, {
    key: (l) => l.id,
    build: (l) => rowEl(ctx, 'rares', l.piece, { 'data-hs-act': 'mi-rare', 'data-listing': l.id }, [['lv', 'r'], ['left', 'r'], ['ask', 'r g is-acct']], { two: true, rarity: l.piece.rarity }),
    patch: (li, l) => {
      setRow(li, pieceName(l.piece), pieceSmall(l.piece), sc.iron.rare === l.id);
      text(cell(li, 'lv'), levelCell(l.piece)); text(cell(li, 'left'), leftShort(l.expiresAt, now)); text(cell(li, 'ask'), gp(l.ask));
    },
  });
  noneIn(root, 'rares', list.length ? '' : f.rows === null ? t('market.mi_loading') : t('market.mi_nothing_listed'));
  const more = root.querySelector('[data-hs-act="mr-more"]');
  prop(more, 'hidden', !f.next); prop(more, 'disabled', sc.pending);
}

/* ── A PIECE'S TWO COLUMNS: what it is, and the caller's facts about it ── */
const traitHtml = (head, body) => '<div class="mk-trait">' + (head ? '<b>' + esc(head) + '</b>' : '') + '<span>' + esc(body) + '</span></div>';
export function pieceLeftHtml(p) {
  if (p.mold) return IK.sec(t('market.mi_statistics')) + rowsHtml([[t('forge.fits'), fitsWords(p.mold)]]);
  const stats = statLines(p.base, p).map((s) => [s.label, s.text]), il = pieceLevel(p), need = needLevel(p);
  return IK.sec(t('market.mi_statistics')) + rowsHtml(stats.concat([il ? [t('market.mi_item_level'), whole(il)] : null, need ? [t('market.mi_req_level'), whole(need)] : null].filter(Boolean)));
}
/* what the piece does: beside the facts, so a Trait is never under the fold of a long statistics list */
function pieceDoesHtml(p, cs) {
  const sig = p.signature ? signatureRuleOf(p.base, p, playOf(cs)) : '', traits = traitRules(p);
  if (p.mold) return IK.sec(t('forge.recipe')) + rowsHtml(recipeRows(p.mold));
  return (sig ? IK.sec(t('market.mi_signature')) + traitHtml('', sig) : '') + (traits.length ? IK.sec(t('market.mi_traits')) + traits.map((x) => traitHtml(x.head, x.text)).join('') : '');
}
export const pieceColsHtml = () => '<div class="mk-cols mk-piece"><div class="mk-scr" data-p="l"></div><div class="mk-scr" data-p="r"></div></div>';
export function patchPieceCols(sheet, p, secs, cs) {
  const l = sheet.querySelector('[data-p="l"]'), r = sheet.querySelector('[data-p="r"]');
  attr(r, 'data-rarity', p.rarity);
  markup(l, pieceLeftHtml(p));
  const facts = secs.filter((s) => s && s[1].some(Boolean)).map(([h, list]) => IK.sec(h) + rowsHtml(list));
  markup(r, pieceDoesHtml(p, cs) + facts.join(''));
}
export const originSec = (p) => [t('market.mi_origin'), [whereWords(p) ? [t('market.mi_found'), whereWords(p)] : null]];
export function partySec(v, p) { const best = bestHero(p, heroesOf(v.ctx, v.cs), v.cs); return best ? [t('market.mi_party'), [[t('market.mi_upgrade_for'), best.name]]] : null; }
/** "Rare Helmet": each language puts the two words in its own order. */
export const kindWords = (rarity, slot) => (rarity && slot ? t('market.mi_piece_kind', { rarity, slot }) : rarity || slot);
export const pieceKind = (p) => (p.rarity === 'mold' ? standingWord(p) : kindWords(standingWord(p), slotWords(p.slot)));

export const rareHtml = () => headHtml() + pieceColsHtml() + dealHtml();
export const rareMode = (sc) => (sc.wform.piece ? 'pwant' : picked(sc) ? 'rare' : '');
export function patchRareSheet(v) {
  const { cs, sc, ctx, sheet } = v, l = picked(sc), p = l.piece, purse = goldOf(cs), now = Date.now();
  patchHead(sheet, pieceName(p), pieceKind(p), p.rarity);
  patchPieceCols(sheet, p, [[t('market.mi_listing'), [[t('shop.piece_price'), gp(l.ask), 'gold'], [t('market.mi_expires'), leftShort(l.expiresAt, now)]]], originSec(p), l.mine ? null : partySec(v, p)], cs);
  weigh(v, { id: p.signature || p.base, icon: p, name: pieceName(p), qty: 1, one: true, total: l.ask, price: l.ask, typical: null });
  if (l.mine) {
    const asked = cancelAsked(sc, l.id);
    patchDeal(sheet, { terms: [[t('market.ir_fee'), t('market.mi_no_refund')], [t('market.mi_returns_to'), t('market.s_bag')]], label: t('market.mi_asking'), amount: gp(l.ask),
      go: { act: 'mk-cancel', data: { listing: l.id }, label: t(asked ? 'market.mi_confirm_cancel' : 'market.mi_cancel_listing'), off: sc.pending, sel: asked } });
    return;
  }
  const g = sc.gesture && sc.gesture.kind === 'pbuy' && sc.gesture.listing === l.id ? sc.gesture : null, lost = !!g && !sc.pending, asking = !g && pieceAskStep(sc.rareAsk, l) === 'go', short = purse !== null && purse < l.ask;
  const terms = lost ? lostRows(t('market.mi_purchase')) : [asking ? [t('market.mi_buy_q', { what: pieceName(p), gold: gp(l.ask) })] : [t('market.mi_send_to'), t('market.s_bag')], needRow(cs, p.base), ...(gateRow(sc) ? [gateRow(sc)] : purseRows(ctx, cs, l.ask))];
  patchDeal(sheet, { terms, label: t('market.mi_total_cost'), amount: gp(l.ask), back: asking || lost ? { act: 'mi-rback', label: t('controls.cancel') } : null,
    go: { act: 'mr-buy', data: { listing: l.id }, label: lost ? t('controls.try_again') : asking ? t('controls.buy') : t('market.mi_buy_for', { gold: gp(l.ask) }), off: v.off || (short && !g), why: v.offWhy || (short ? t('market.need_more', { left: gp(l.ask - purse) }) : null), sel: asking } });
}

/* ── THE RARE WANTED: a slot, a rarity, up to three Traits (any of them) at a lowest rank, and a price ── */
export const pieceWantHtml = () => '<div class="mk-hd"><h3 class="mk-t">' + esc(t('market.mi_rare_wanted')) + '</h3></div>'
  + '<div class="mk-form"><div class="mk-scr">' + field(t('market.want_slot'), '<button type="button" class="hh-tool mk-drop" data-hs-act="mi-drop" data-drop="wslot" aria-haspopup="listbox"></button><span class="mk-fl is-end">' + esc(t('market.want_rarity')) + '</span>'
    + WANT_RARITIES.map((r) => press(t('item.rarity_' + r), 'mi-wrarity', { 'data-v': r })).join(''))
  + field(t('market.mi_traits'), '<span class="mk-traits" role="group" aria-label="' + esc(t('market.mi_traits')) + '"></span>', { cls: 'is-wrap', f: 'traits' }) + '</div></div>' + dealHtml(field(t('market.want_price'), well('mw-pmax', { label: t('market.want_price') })
    + '<span class="mk-fl is-end">' + esc(t('market.mi_min_rank')) + '</span>' + RANKS.map((n) => press(ROMAN[n], 'mw-prank', { 'data-rank': n })).join('')));

/** The Rare Wanted's Slot list: a list here as over the ledger, twelve presses are three rows of the sheet. */
export function wantSlotDrop(sc) {
  const p = sc.wform.piece, opts = slotPicks().filter(([id]) => id), on = p ? p.slot : '';
  return { id: 'wslot', label: (opts.find(([id]) => id === on) || [0, t('market.mi_pick_slot')])[1], opts, on };
}
export function patchPieceWant(v) {
  const { cs, sc, ctx, sheet } = v, p = sc.wform.piece, g = sc.gesture && sc.gesture.kind === 'pwant' ? sc.gesture : null, lost = !!g && !sc.pending, off = v.off || !!g;
  const slot = wantSlotDrop(sc), b = sheet.querySelector('[data-drop="wslot"]');
  text(b, slot.label); attr(b, 'aria-expanded', String(sc.iron.drop === 'wslot')); prop(b, 'disabled', off);
  patchChoice(sheet, 'mi-wrarity', 'data-v', p.rarity, off); patchChoice(sheet, 'mw-prank', 'data-rank', p.rank, off);
  prop(sheet.querySelector('[data-f="traits"]'), 'hidden', !p.slot);
  text(sheet.querySelector('[data-f="traits"] > .mk-fl'), t('market.mi_traits') + (p.traits.length ? ' ' + whole(p.traits.length) + '/' + WANT_TRAITS : ''));
  rows(sheet.querySelector('.mk-traits'), [''].concat(p.slot ? slotTraits(p.slot) : []), {
    key: (id) => id || '*',
    build: (id) => element(ctx.doc, press(id ? traitName(id) || id : t('market.want_any_trait'), 'mw-ptrait', { 'data-trait': id })),
    patch: (b, id) => { attr(b, 'data-traits', id ? traitMark([{ id, rank: p.rank }]) : null); const on = id ? p.traits.includes(id) : !p.traits.length; attr(b, 'aria-pressed', String(on)); prop(b, 'disabled', off || (!!id && !on && p.traits.length >= WANT_TRAITS)); },
  });
  patchWell(sheet, ctx.doc, 'mw-pmax', p.max, off);
  const max = g ? g.max : whole0(p.max), hold = wantHold(sc.rules, 1, max), cost = hold ? hold.held + hold.fee : 0, purse = goldOf(cs);
  const bad = g ? null : !p.slot ? [t('market.mi_pick_slot'), null, 'warn'] : wantStop(sc, null, 1, max), short = !bad && purse !== null && purse < cost;
  patchDeal(sheet, { terms: lost ? lostRows(t('market.want_head')) : [[t('market.mi_gold_held'), gp(hold ? hold.held : 0), 'gold'], [t('market.mi_post_fee'), gp(hold ? hold.fee : 0) + '*', 'gold'], ...(gateRow(sc) ? [gateRow(sc)] : bad ? [bad] : purseRows(ctx, cs, cost))],
    note: t('market.mi_want_note'), label: t('market.mi_total_cost'), amount: gp(cost), back: { act: 'mw-pclose', label: t('controls.cancel') },
    go: { act: 'mw-ppost', label: lost ? t('controls.try_again') : t('market.mi_post_wanted'), off: v.off || !!bad || short, why: v.offWhy || (bad ? bad[0] : null) } });
  weigh(v, null);
}
