// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/all-heroes/buyback.js — RECENT SALES ON THE ALL HEROES SCREEN: what the Shop bought in the last hour, each with Buy Back.
//
// The list and every price are the server's (session/buyback-intents.js). Asked when the screen opens and after a sale; it stands in the panel while
// no item is open. A thing goes back to the hero that sold it, or, with that one out or full, to the first in town with room;
// with every bag full, to Storage, and the line says so (2346-shop-to-storage.sql).
// ════════════════════════════════════════════════════════════════════════
import { escapeHtml as esc } from '../../../utils/dom.js';
import { gold, whole } from '../../../render/format.js';
import { t } from '../../../render/player-text.js';
import { IK } from '../../../render/iron-kit.js';
import { askSales, buyBack } from '../../../session/buyback-intents.js';
import { needGoldWords, purseShort, refusalWords, runIntent } from '../../intent-words.js';
import { itemIconHtml, itemName } from '../../widgets/bits.js';
import { pieceName } from '../../piece-words.js';
import { gemOf, pieceGem } from '../inventory/iron-item.js';
import { hasRoom, heroesOf, heroName, storeTakes } from './state.js';
import { outHunting } from '../../training-words.js';
import '../../../data/text/late/allheroes.js';
import '../../../data/text/late/details.js';

/** Read the list anew. */
export function readSales(ctx, sc, repaint) {
  const n = sc.salesAsk = (sc.salesAsk || 0) + 1;
  askSales(ctx.account).then((list) => { if (n !== sc.salesAsk) return; keep(sc, list); repaint(); });
}
function keep(sc, list) { sc.sales = list; sc.salesAt = Date.now(); }
const open = (sc) => (sc.sales || []).filter((r) => r.leftMs > Date.now() - sc.salesAt);
const nameOf = (r) => (r.piece ? pieceName(r.piece) : itemName(r.item)) + (r.qty > 1 ? ' ×' + whole(r.qty) : '');

function takerOf(ctx, r) {
  const all = heroesOf(ctx).sort((a, b) => Number(b.slot === r.slot) - Number(a.slot === r.slot)).filter((cs) => !outHunting(cs));
  return { town: all.length > 0, cs: all.find((cs) => r.piece || hasRoom(cs, r.item)) || all.find((cs) => storeTakes(cs, r.item)) || null };
}
function offOf(ctx, r) {
  const to = takerOf(ctx, r);
  if (!to.cs) return to.town ? refusalWords('bag_and_storage_full') : t('details.why_town');
  return purseShort(to.cs, r.gold) ? needGoldWords(r.gold) : '';
}
/** The list, or '' with none. */
export function salesHtml(ctx, sc) {
  const list = open(sc);
  if (!list.length) return '';
  return IK.sec(t('allheroes.sales')) + '<ul class="ah-crs">' + list.map((r) => {
    const off = offOf(ctx, r), seller = heroesOf(ctx).find((cs) => cs.slot === r.slot);
    return '<li class="ah-cr"><span class="ik-sock ' + (r.piece ? pieceGem(r.piece) : gemOf(r.item)) + '">' + itemIconHtml(ctx.glyphs, r.piece || r.item) + '</span><div class="ah-crw"><p class="ah-w">' + esc(nameOf(r)) + '</p><p class="ah-d"><b>' + esc(gold(r.gold)) + '</b>'
      + (seller ? '<b>' + esc(heroName(seller)) + '</b>' : '') + (off ? '<u>' + esc(off) + '</u>' : '') + '</p></div>'
      + IK.btn(t('allheroes.buy_back'), { act: 'ah-buyback', off: sc.pending || !!off, attrs: { 'data-sale': r.sale, 'data-item': r.item, 'data-off-why': off || null, title: off || null } }) + '</li>';
  }).join('') + '</ul>';
}
export function buyNow(ctx, sc, sale, item, repaint) {
  const r = open(sc).find((x) => x.sale === sale && x.item === item), to = r && takerOf(ctx, r).cs;
  if (!r || sc.pending || !to || offOf(ctx, r)) return;
  sc.undo = null;
  runIntent(sc, repaint, async () => {
    const a = await buyBack(ctx.account, to, r);
    if (a.ok) keep(sc, a.sales); else readSales(ctx, sc, repaint);
    return a;
  }, t('allheroes.buying'), (a) => t(a && a.stored ? 'allheroes.bought_stored' : 'allheroes.bought', { item: nameOf(r), gold: gold(r.gold) }), to);
}
