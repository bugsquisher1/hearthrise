// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/all-heroes/aside.js — THE PANEL ON THE RIGHT: the one item open, or the several picked, and everything that can be done with it.
//
// One item: what it is, every hero's comparison with its Equip, how many, where it can go, and the rest. A second page over it (sc.view) asks how to
// sell it, what salvaging it gives, which friend gets it, its loot rule, or carries its Traits over; Back leads home.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/details.js';
import { markup, prop } from '../../../render/paint.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { gold, whole } from '../../../render/format.js';
import { t } from '../../../render/player-text.js';
import { IK } from '../../../render/iron-kit.js';
import { rulesOf } from '../../../session/item-sections.js';
import { chestStoreOf } from '../../../session/storage-chests.js';
import { salvages } from '../../../session/salvage.js';
import { forWords, salvageRows } from '../../salvage-words.js';
import { imbueOfItem } from '../../imbue-words.js';
import { choicesFor } from '../../loot-dispatch.js';
import { rowsFor } from '../../item-verdicts.js';
import { madeRows } from '../../made-better.js';
import { pairAttrs, pairBtn } from '../../pair-view.js';
import { levelWords, traitRules } from '../../piece-words.js';
import { itemIconHtml, itemName } from '../../widgets/bits.js';
import { shortName } from '../storage-iron/model.js';
import { gemOf, pieceGem, rowHtml } from '../inventory/iron-item.js';
import { effectsOf, isWorn, typeWords } from '../inventory/item-facts.js';
import { friendSeats } from '../inventory/item-presses.js';
import { pickWords } from '../inventory/rare-picks.js';
import { carriesOver } from '../inventory/doll.js';
import { upgrades } from '../../../core/signature-upgrade.js';
import { upgradeAside } from './upgrade.js';
import { emptySlotHtml } from './cells.js';
import { heroesOf, heroName, nameIt, resolve } from './state.js';
import { holdWhy } from './moves.js';
import { fitsHtml, imbueAside, imbueRows } from './imbue.js';
import { carryAside } from './carry.js';
import { salesHtml } from './buyback.js';
import { buybackNote } from '../../buyback-note.js';
import { keyHtml, paintFaces } from '../../widgets/gear-marks.js';
import { marketOff, priceOf, salePlan, sellOff, salvageList, salvageOff } from './sell.js';
import '../../../data/text/late/allheroes.js';
import '../../../data/text/late/salvage.js';

const btn = (label, act, off, attrs = {}, primary = false) => IK.btn(label, { act, primary: primary && !off, off: !!off, attrs: Object.assign({ 'data-off-why': off || null, title: off || null }, attrs) });
const VERDICT = Object.freeze({ best: 'best', upgrade: 'upgrade', tradeoff: 'tradeoff', downgrade: 'downgrade', build: 'build', cannot: 'cannot', worn: 'worn', same: 'same' });

function whereWords(ctx, x) {
  if (x.kind === 'w') return t('allheroes.in_worn', { hero: heroName(x.cs) });
  if (x.kind === 'b') return t('allheroes.in_bag', { hero: heroName(x.cs) });
  if (x.piece && !x.piece.stored) return t('allheroes.in_rares');
  const s = chestStoreOf(ctx.character), id = s && (x.piece ? x.piece.chest || 'starter_chest' : s.chestOf(x.id)), c = s && s.apart ? s.chests.find((y) => y.id === id) : null;
  return c && s.chests.filter((y) => y.built).length > 1 ? t('allheroes.in_chest', { chest: shortName(c) }) : t('allheroes.in_storage');
}
const headHtml = (ctx, x) => '<header class="ah-it"><span class="ik-sock ' + (x.piece ? pieceGem(x.piece) : gemOf(x.id)) + '">' + itemIconHtml(ctx.glyphs, x.piece || x.id) + '</span><div><h3 class="' + (x.piece ? pieceGem(x.piece) : '') + '">'
  + esc(nameIt(x) + (x.qty > 1 ? ' ×' + whole(x.qty) : '')) + '</h3><p>' + esc([typeWords(x.id, x.piece), x.piece ? levelWords(x.piece) : ''].filter(Boolean).join(', ')) + '</p><p>' + esc(whereWords(ctx, x)) + '</p></div></header>';
const backHtml = (title) => '<div class="ah-back">' + IK.btn(t('allheroes.back'), { act: 'ah-back' }) + '<b>' + esc(title) + '</b></div>';

/* every hero against this item */
function compareHtml(ctx, sc, x) {
  const rows = rowsFor(x.piece || x.id, heroesOf(ctx), x.kind === 'w' ? { hero: x.cs.slot, slot: x.slot } : null);
  return IK.sec(t('details.compare')) + '<ul class="ah-crs">' + rows.map((r) => {
    const cs = r.hero.cs, off = r.verdict === 'cannot' ? t('details.verdict_cannot') : holdWhy(ctx, x, { cs, wear: r.slot }), on = r.verdict === 'worn' || r.copy;
    /* both items side by side, on the press and under the pointer over the worn one; a Trade-off is the press alone (owner 2026-12-25; ../../pair-view.js) */
    const pair = { slot: cs.slot, eq: r.slot, x: x.piece ? x.piece.id : x.id }, over = on ? '' : ' data-hs-act="ah-worn" ' + Object.entries(pairAttrs(pair)).map(([k, v]) => k + '="' + esc(v) + '"').join(' ');
    return '<li class="ah-cr">' + (r.worn ? '<span' + (over || ' title="' + esc(itemName(r.worn.id)) + '"') + ' class="ik-sock is-eq ' + (r.worn.piece ? 'r-rare' : gemOf(r.worn.id)) + '">' + itemIconHtml(ctx.glyphs, r.worn.id) + '</span>' : emptySlotHtml(r.slot || 'weapon'))
      + '<div class="ah-crw"><p class="ah-w">' + esc(r.hero.name) + (r.verdict === 'tradeoff' ? '' : ' <em class="v-' + VERDICT[r.verdict] + '">' + esc(t('details.verdict_' + r.verdict)) + '</em>') + (on ? '' : pairBtn(pair, 'is-link')) + '</p><p class="ah-d">' + rowHtml(r, 3, 2) + '</p></div>'
      + (on ? '' : btn(t('controls.equip'), 'ah-equip', sc.pending ? t('allheroes.moving') : off, { 'data-slot': cs.slot, 'data-eq': r.slot }, r.verdict === 'best')) + '</li>';
  }).join('') + '</ul>';
}

function amountHtml(sc, x) {
  if (x.qty < 2 || (x.kind !== 'b' && x.kind !== 's')) return '';
  return '<div class="ah-amt" role="group" aria-label="' + esc(t('allheroes.amount')) + '"><span>' + esc(t('allheroes.amount')) + '</span>' + IK.btn('−', { act: 'ah-less', attrs: { 'aria-label': t('allheroes.less') } })
    + '<input type="text" inputmode="numeric" maxlength="9" data-hs-act="ah-amount" data-focus="ah-amount" aria-label="' + esc(t('allheroes.amount')) + '">' + IK.btn('+', { act: 'ah-more', attrs: { 'aria-label': t('allheroes.more') } })
    + IK.btn(t('allheroes.amount_all'), { act: 'ah-all' }) + '</div>';
}
/** How many of the open stack a press takes: what was typed, never more than it holds. */
export const amountOf = (sc, x) => Math.max(1, Math.min(x.qty, Number.isInteger(sc.amount) ? sc.amount : x.qty));

/* where it, or all of them, can go */
function placesHtml(ctx, sc, xs) {
  const one = xs.length === 1 ? xs[0] : null, off = (place) => { const why = xs.map((x) => (x.locked && !one ? t('details.why_locked') : holdWhy(ctx, x, place))); return why.every(Boolean) ? why[0] : ''; };
  const busy = sc.pending ? t('allheroes.moving') : '', to = (place, label, attrs) => btn(label, 'ah-move', busy || off(place), attrs);
  /* a Rare lies in no bag: its heroes are the Equip presses over this */
  const heroes = one && one.piece ? [] : heroesOf(ctx).filter((cs) => !one || one.kind === 'w' || one.cs !== cs);
  const buttons = heroes.map((cs) => (one && one.kind === 'w' && one.cs === cs ? '' : to({ cs }, heroName(cs), { 'data-to': cs.slot })));
  if (!one || one.kind !== 's') { if (!(one && one.piece && one.piece.stored)) buttons.push(to({ store: null }, t('allheroes.storage'), { 'data-to': 'store' })); }
  if (one && one.piece && one.piece.stored) buttons.push(to({ rares: true }, t('allheroes.to_rares'), { 'data-to': 'rares' }));
  return IK.sec(t('allheroes.move_to')) + '<div class="ah-mv">' + buttons.join('') + '</div>';
}

function pressesHtml(ctx, sc, x) {
  const p = x.piece, out = [], held = p && x.kind === 'p' ? p : null, busy = sc.pending ? t('allheroes.moving') : '', town = held && held.stored ? t('allheroes.to_rares') : '', kept = x.locked ? t('details.why_locked') : '';
  const lock = btn(t(x.locked ? 'details.unlock' : 'details.lock'), 'ah-lock', busy);
  if (x.kind === 'w') return btn(t('controls.unequip'), 'ah-unequip', busy || holdWhy(ctx, x, p ? { rares: true } : { cs: x.cs })) + (p ? lock : '');
  if (held && (carriesOver(held) || upgrades(held))) out.push(btn(t(upgrades(held) ? 'bag.sig_upgrade' : 'bag.carry'), 'ah-view', busy || kept || (town && t('details.why_town') && holdWhy(ctx, x, { rares: true })), { 'data-view': 'carry' }));
  const sell = sellOff(ctx, x), market = marketOff(ctx, x);
  const parts = held && salvages(ctx.character, held), price = parts ? priceOf(ctx, x) : null;   // a Rare's two presses say what each gives
  out.push(btn(price === null ? t('controls.sell') : t('details.sell_for', { gold: gold(price) }), 'ah-view', busy || (sell && market ? sell : ''), { 'data-view': 'sell' }));
  if (parts) out.push(btn(forWords(ctx.character, [held]), 'ah-view', busy || salvageOff(ctx, [x]), { 'data-view': 'salvage' }));
  if (held && friendSeats({ account: ctx.account }, held).length) out.push(btn(t('allheroes.give_friend'), 'ah-view', busy || kept, { 'data-view': 'friend' }));
  out.push(lock);
  if (!p && rulesOf(x.cs || ctx.character)) out.push(btn(t('allheroes.loot_rule'), 'ah-view', busy, { 'data-view': 'rule' }));
  return out.join('');
}

function sellHtml(ctx, sc, x) {
  const n = amountOf(sc, x), price = priceOf(ctx, x), off = sellOff(ctx, x), market = marketOff(ctx, x), total = price === null ? null : price * n;
  return backHtml(t('allheroes.sell_how', { item: nameIt(x) })) + headHtml(ctx, x) + amountHtml(sc, x) + (total === null ? '' : IK.row(t('details.shop_value'), gold(total), { tone: 'gold' }))
    + '<div class="ah-col">' + btn(total === null ? t('allheroes.sell_now') : t('allheroes.sell_now_for', { gold: gold(total) }), 'ah-sell', sc.pending ? t('allheroes.moving') : off, {}, true) + btn(t('bag.iv_market'), 'ah-market', market)
    + '</div>' + [[t('allheroes.sell_now'), off], [t('bag.iv_market'), market]].filter((r) => r[1]).map(([a, b]) => IK.row(a, b, { sub: true })).join('');
}
/* one Rare or several: the parts they give, and the press that gives them up for those */
const salvageHtml = (ctx, sc, xs, head) => { const ps = xs.map((x) => x.piece); return backHtml(t('salvage.ask', { item: pickWords(0, ps) })) + head + salvageRows(ctx.character, ps).map((r) => IK.row(...r)).join('')
  + '<div class="ah-col">' + btn(forWords(ctx.character, ps), 'ah-salvage', sc.pending ? t('allheroes.moving') : salvageOff(ctx, xs), {}, true) + '</div>'; };
const friendHtml = (ctx, sc, x) => backHtml(t('allheroes.give_friend')) + headHtml(ctx, x) + '<div class="ah-col">'
  + friendSeats({ account: ctx.account }, x.piece).map((f) => btn(t('details.give_to', { hero: f.name || '' }), 'ah-friend', sc.pending ? t('allheroes.moving') : '', { 'data-to': f.user + ':' + f.slot })).join('') + '</div>';
function ruleHtml(ctx, sc, x) {
  const heroes = heroesOf(ctx).filter((cs) => rulesOf(cs));
  return backHtml(t('allheroes.loot_rule')) + headHtml(ctx, x) + heroes.map((cs) => {
    const now = rulesOf(cs).loot[x.id] || 'keep';
    return IK.sec(heroName(cs)) + '<div class="ah-mv is-rule">' + choicesFor(x.id).map(([id, label]) => IK.btn(label, { act: 'ah-rule', sel: id === now, off: sc.pending, attrs: { 'data-slot': cs.slot, 'data-rule': id, 'aria-pressed': String(id === now) } })).join('') + '</div>';
  }).join('');
}

function oneHtml(ctx, sc, x) {
  if (sc.view === 'carry' && x.piece && x.kind === 'p') return upgrades(x.piece) ? backHtml(t('bag.sig_upgrade')) + upgradeAside(ctx, sc, x) : backHtml(t('bag.carry')) + carryAside(ctx, sc, x);
  if (sc.view === 'sell' && x.kind !== 'w') return sellHtml(ctx, sc, x);
  if (sc.view === 'salvage' && x.piece && salvages(ctx.character, x.piece)) return salvageHtml(ctx, sc, [x], headHtml(ctx, x));
  if (sc.view === 'friend' && x.piece) return friendHtml(ctx, sc, x);
  if (sc.view === 'rule' && !x.piece) return ruleHtml(ctx, sc, x);
  const im = imbueOfItem(x.id), price = priceOf(ctx, x);
  const facts = x.piece ? traitRules(x.piece).map((r) => '<p class="ah-trait"><b>' + esc(r.head) + '</b> ' + esc(r.text) + '</p>').join('')
    : im ? '' : effectsOf(x.id).map(([a, b]) => IK.row(a, b, { sub: true })).join('');
  return headHtml(ctx, x) + facts + (price !== null && x.kind !== 'w' ? IK.row(t('details.shop_value'), gold(price * x.qty), { sub: true }) : '')
    + (isWorn(x.id) ? compareHtml(ctx, sc, x) + (x.piece ? '' : madeRows(heroesOf(ctx), x.id).map(([a, b]) => IK.row(a, b, { tone: 'gain' })).join('')) : im ? IK.sec(t('allheroes.imbue_on')) + '<ul class="ah-crs">' + imbueRows(ctx, sc, im) + '</ul>' : '') + fitsHtml(ctx, sc, x)
    + '<div class="ah-end">' + amountHtml(sc, x) + placesHtml(ctx, sc, [x]) + '<div class="ah-foot">' + pressesHtml(ctx, sc, x) + '</div></div>';
}

function manyHtml(ctx, sc, xs) {
  if (!xs.length) return '<h3 class="ah-h">' + esc(t('allheroes.select')) + '</h3><p class="ah-hint">' + esc(t('allheroes.picked_none')) + '</p>';
  const sale = salePlan(ctx, xs), stacks = xs.filter((x) => x.piece || x.kind !== 'w'), locked = stacks.filter((x) => x.locked).length, busy = sc.pending ? t('allheroes.moving') : '';
  const head = '<h3 class="ah-h">' + esc(t('allheroes.picked', { count: xs.length })) + '</h3><div class="ah-picked ik-grid">' + xs.slice(0, 40).map((x) => '<span class="ik-sock ' + (x.piece ? pieceGem(x.piece) : gemOf(x.id)) + '" title="' + esc(nameIt(x)) + '">' + itemIconHtml(ctx.glyphs, x.piece || x.id) + '</span>').join('') + '</div>'
    + (sale.n ? IK.row(t('allheroes.worth'), gold(sale.total), { tone: 'gold' }) : '') + (locked ? '<p class="ah-hint">' + esc(t('allheroes.locked_stay', { count: locked })) + '</p>' : '')
    + (sale.n && sale.unsold ? '<p class="ah-hint">' + esc(t('allheroes.unsold_stay', { count: sale.unsold })) + '</p>' : '');
  if (sc.view === 'sell' && sale.n) return backHtml(t('allheroes.sell_ask', { count: sale.n, gold: gold(sale.total) })) + head + (buybackNote(sale.n) ? '<p class="ah-hint">' + esc(buybackNote(sale.n)) + '</p>' : '') + '<div class="ah-col">' + btn(t('allheroes.sell_now_for', { gold: gold(sale.total) }), 'ah-sell', busy, {}, true) + '</div>';
  const salv = salvageList(ctx, xs);
  if (sc.view === 'salvage' && salv.length) return salvageHtml(ctx, sc, salv, head);
  return head + '<div class="ah-end">' + placesHtml(ctx, sc, xs) + '<div class="ah-foot">' + btn(salv.length && sale.n ? t('details.sell_for', { gold: gold(sale.total) }) : t('controls.sell'), 'ah-view', busy || (sale.n ? '' : t('details.why_no_sale')), { 'data-view': 'sell' })
    + (salv.length ? btn(forWords(ctx.character, salv.map((s) => s.piece)), 'ah-view', busy || salvageOff(ctx, salv), { 'data-view': 'salvage' }) : '')
    + (stacks.length ? btn(t(locked === stacks.length ? 'allheroes.unlock_all' : 'allheroes.lock_all'), 'ah-lock', busy) : '') + btn(t('controls.clear'), 'ah-clear', '') + '</div></div>';
}

const hintHtml = (sc) => '<h3 class="ah-h">' + esc(t(sc.tab === 'imbue' ? 'allheroes.imbuements' : 'allheroes.hint_head')) + '</h3>' + (sc.tab === 'imbue' ? [t('allheroes.imbue_pick')] : [t('allheroes.hint_pick'), t('allheroes.hint_drag'), t('allheroes.hint_many')]).map((s) => '<p class="ah-hint">' + esc(s) + '</p>').join('');

export function patchAside(el, ctx, sc, picked) {
  const x = sc.pick ? resolve(ctx, sc.pick) : null;
  if (sc.pick && !x && !sc.pending) { sc.pick = null; sc.view = null; }
  markup(el, sc.tab === 'imbue' ? (sc.imPick ? imbueAside(ctx, sc, sc.imPick) : hintHtml(sc)) : sc.many || sc.sel.size > 1 ? manyHtml(ctx, sc, picked) : x ? oneHtml(ctx, sc, x) : hintHtml(sc) + (sc.tab === 'gear' ? keyHtml(ctx, (id) => itemIconHtml(ctx.glyphs, id)) : '') + salesHtml(ctx, sc));
  paintFaces(el, ctx);
  /* the count is set apart from the markup, so typing one never writes the panel again under the hand */
  const n = el.querySelector('.ah-amt input');
  if (n && x) prop(n, 'value', sc.typed !== null && ctx.doc.activeElement === n ? sc.typed : String(amountOf(sc, x)));
}
