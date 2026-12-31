// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/all-heroes/shelf.js — UNDER THE HEROES: Storage, chest by chest, and the Rares no hero wears.
//
// A Rare is the account's: any hero may equip it, so it stands here and in no bag. One still sealed is a Seal that opens the Hunt Report on it.
// ════════════════════════════════════════════════════════════════════════
import { text, cls, prop, markup } from '../../../render/paint.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { gold, whole } from '../../../render/format.js';
import { t } from '../../../render/player-text.js';
import { IK } from '../../../render/iron-kit.js';
import { rulesOf } from '../../../session/item-sections.js';
import { unopenedOf } from '../../../session/piece-sections.js';
import { shortName } from '../storage-iron/model.js';
import { cellHtml } from './cells.js';
import { IRON_CATS } from '../inventory/iron-kinds.js';
import { storedAsk, storedOff, storedSale } from './sell.js';
import { raresView, storeView } from './state.js';
import { bySlot, gearRead, isGear, storedSpare, useOfSquare } from '../../gear-use.js';
import { paintFaces } from '../../widgets/gear-marks.js';
import '../../../data/text/late/allheroes.js';
import '../../../data/text/late/stall.js';

/** A shelf with nothing under the open tab names the kind ("No Gear"): "No Items Found" stood beside "13 of 100" (a fresh player, 2026-12-31). A search found nothing. */
export function noneWords(sc) {
  const row = sc.query ? null : IRON_CATS.find(([id]) => id === sc.tab && id !== 'all');
  return row ? t('bag.iv_no_kind', { kind: row[1] }) : t('allheroes.no_match');
}

export function shelfHtml() {
  return '<div class="ah-shelf"><section class="ah-store ik-panel" data-drop="store"><p class="ah-bh"><b>' + esc(t('allheroes.storage')) + '</b><i class="ah-sell-at"></i><span class="ah-used"></span></p><div class="ah-chests"></div>'
    + '<div class="ah-well"><div class="ik-grid"></div><p class="ah-none"></p></div><p class="ah-say" aria-hidden="true"></p></section>'
    + '<section class="ah-rares ik-panel" data-drop="rares"><p class="ah-bh"><b>' + esc(t('allheroes.rares')) + '</b><span>' + esc(t('allheroes.rares_note')) + '</span></p>'
    + '<div class="ah-well">' + IK.btn('', { act: 'ah-seals', cls: 'ah-seals' }) + '<div class="ik-grid"></div><p class="ah-none"></p></div><p class="ah-say" aria-hidden="true"></p></section></div>';
}

/* Storage's gear in the order it is worth looking at: an upgrade for a hero, one to compare, then spare; each slot by slot */
const USE_AT = Object.freeze({ who: 0, keep: 1, spare: 2 });
function byUse(ctx, list) {
  const read = gearRead(ctx), at = (r) => (isGear(r.id) ? USE_AT[useOfSquare(read, null, r).use] : 3);
  return bySlot(list).map((r) => [at(r), r]).sort((a, b) => a[0] - b[0]).map(([, r]) => r);
}

export function patchShelf(el, ctx, sc) {
  const s = storeView(ctx, sc), stacks = sc.tab === 'gear' && sc.sort === 'type' ? byUse(ctx, s.list) : s.list, rules = rulesOf(ctx.character), store = el.querySelector('.ah-store'), used = store.querySelector('.ah-used');
  text(used, s.cap ? t(s.used >= s.cap ? 'allheroes.full' : 'allheroes.used', { used: whole(s.used), cap: whole(s.cap) }) : '');
  cls(used, 'is-full', !!s.cap && s.used >= s.cap);
  /* the Gear tab sells Storage's spare gear in one press, as it does each hero's (heroes.js groupsHtml) */
  const sale = sc.tab === 'gear' ? storedSale(ctx, storedSpare(ctx, s.list)) : null, asks = !!sale && sc.ask === storedAsk(sale), why = sale ? storedOff(ctx, sale) : '';
  markup(store.querySelector('.ah-sell-at'), sale && sale.rows.length ? IK.btn(asks ? t('allheroes.sell_ask', { count: sale.n, gold: gold(sale.total) }) : t('stall.sell_spare_none'), { act: 'ah-stored', cls: 'ah-gsell', off: !!sc.pending || !!why, attrs: { title: why || gold(sale.total) } }) : '');
  /* one chest needs no tabs */
  markup(store.querySelector('.ah-chests'), s.chests.length < 2 ? '' : IK.tabs(IK.tab(t('allheroes.all_chests'), { on: !s.at, act: 'ah-chest', attrs: { 'data-chest': '' } })
    + s.chests.map((c) => IK.tab(shortName(c), { on: s.at === c.id, act: 'ah-chest', attrs: { 'data-chest': c.id, 'data-drop': 'store' } })).join('')));
  markup(store.querySelector('.ik-grid'), s.rares.map((p) => cellHtml(ctx, null, { key: 'p:' + p.id, id: p.base, piece: p, locked: p.locked })).join('')
    + stacks.map((r) => cellHtml(ctx, null, { key: 's:' + r.id, id: r.id, qty: r.qty, locked: !!rules && rules.locked.has(r.id) })).join(''));
  text(store.querySelector('.ah-none'), s.list.length || s.rares.length ? '' : s.used ? noneWords(sc) : t('allheroes.storage_none'));
  const rares = el.querySelector('.ah-rares'), list = raresView(ctx, sc), seals = unopenedOf(ctx.character).length, b = rares.querySelector('.ah-seals');
  prop(b, 'hidden', !seals);
  text(b, seals ? t('allheroes.sealed', { count: seals }) : '');
  markup(rares.querySelector('.ik-grid'), list.map((p) => cellHtml(ctx, null, { key: 'p:' + p.id, id: p.base, piece: p, locked: p.locked })).join(''));
  text(rares.querySelector('.ah-none'), list.length || seals ? '' : sc.query || sc.tab !== 'all' ? noneWords(sc) : t('allheroes.rares_none'));
  paintFaces(el, ctx);
}
