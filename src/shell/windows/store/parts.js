// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/store/parts.js — WHAT THE STORE'S PAGES SHARE: a product's words, its state, and the foot that sells it.
//
// THE FOOT is one flow for a pack, a look and Premium: the price, then Confirm Purchase with the terms to accept, then the payment page's own link
// while the server waits for the payment. A press names the product and the price the server showed; the server prices it again. Nothing reads as bought
// until the server says so.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/store.js';
import { OUTFIT_ROWS } from '../../../data/outfits.js';
import { REFUND_DAYS, SHOP_TIERS, shopProduct, usd } from '../../../data/paid-shop.js';
import { IK } from '../../../render/iron-kit.js';
import { localDay, whole } from '../../../render/format.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { t } from '../../../render/player-text.js';
import { say } from '../../../data/lang.js';

/** The word for each state a product is in (stateOf, and the server's `why`). */
export const STATE_WORDS = Object.freeze({ owned: 'store.owned', included: 'store.included', sold_out: 'store.sold_out', ended: 'store.ended', closed: 'store.closed' });
export const days = (n) => t('store.days', { count: n, n: whole(n) });
/** A product's name. */
export function nameOf(id) {
  const p = shopProduct(id);
  return !p ? id : p.kind === 'look' ? OUTFIT_ROWS[p.look].label : p.kind === 'premium' ? t('store.premium_days', { count: p.days, n: whole(p.days) }) : p.id === 'game' ? t('store.game') : t('store.pack_' + p.id.slice(5));
}
/** The server's row for a product ({ id, cents, full, days, left?, why? }), or null while it lists none. */
export const offerOf = (shop, id) => (shop ? shop.products.find((o) => o.id === id) || null : null);

/** A pack against what the account owns: 'owned' (its highest), 'included' (a higher one holds it), else why it is not for sale, else null. */
export function stateOf(shop, tier) {
  const row = SHOP_TIERS.find((r) => r.tier === tier), o = offerOf(shop, row.id);
  if (shop.tier === tier) return 'owned';
  if (shop.tier > tier) return 'included';
  return !shop.open || !o ? 'closed' : o.why && ['sold_out', 'ended'].includes(o.why) ? o.why : o.why ? 'closed' : null;
}

/** Premium days used from a purchase that was given back: the next days bought pay for them first. '' with none, or for a product with no days. */
export const usedRow = (shop, offer) => (offer && offer.days && shop.premium.used ? IK.row(t('store.used'), '\u2212' + days(shop.premium.used)) : '');
/** The rows every purchase states. */
export const termsRows = () => IK.row(t('store.tax'), t('store.tax_v')) + IK.row(t('store.refund'), days(REFUND_DAYS));
const testRow = (shop) => (shop.mode === 'test' ? IK.row(t('store.test'), t('store.test_v'), { cls: 'st-test' }) : '');
const termsLink = () => '<a href="' + esc(say('legal/TERMS_OF_SERVICE.md')) + '" target="_blank" rel="noopener noreferrer">' + esc(t('store.terms')) + '</a>';

/**
 * The foot for `id`: '' when it has nothing to sell. `press`: the words on its first press; `off`: why that press is off.
 * sc.ask is { id, cents } once Buy was pressed; it ends when the server's price moved. store.waiting is the order being paid.
 */
export function sellHtml(store, sc, id, press, o = /** @type {{ off?: string }} */ ({})) {
  const shop = store.shop, offer = offerOf(shop, id), w = store.waiting;
  if (w && w.product === id) return '<div class="st-ask" role="group" aria-label="' + esc(t('store.payment')) + '"><div class="st-ask-rows">' + IK.row(t('store.item'), nameOf(id)) + IK.row(t('store.payment'), t('store.waiting')) + testRow(shop) + '</div>'
    + '<div class="st-acts">' + IK.btn(t('controls.cancel'), { act: 'st-stop' }) + '<a class="hw-primary is-on st-go" href="' + esc(w.url) + '" target="_blank" rel="noopener noreferrer" title="' + esc(t('store.new_tab')) + '">' + esc(t('store.open_page')) + '</a></div></div>';
  if (!offer || offer.why) return '';
  if (!sc.ask || sc.ask.id !== id || sc.ask.cents !== offer.cents) return '<div class="st-acts">' + IK.btn(press, { act: 'st-buy', primary: true, off: !!o.off || sc.pending || !shop.open, attrs: { 'data-id': id, 'data-off-why': o.off || '' } }) + '</div>';
  const label = esc(t('store.agree', { terms: '\u0001' })).replace('\u0001', termsLink());
  return '<div class="st-ask" role="alertdialog" aria-label="' + esc(t('store.confirm')) + '"><div class="st-ask-rows">' + IK.row(t('store.item'), nameOf(id)) + IK.row(t('store.price'), usd(offer.cents), { tone: 'gold' }) + usedRow(shop, offer) + termsRows() + testRow(shop) + '</div>'
    + '<div class="st-agree"><label class="st-mark"><input type="checkbox" data-hs-act="st-agree"' + (sc.agree ? ' checked' : '') + (sc.pending ? ' disabled' : '') + '><i aria-hidden="true"></i></label><span>' + label + '</span></div>'
    + '<div class="st-acts">' + IK.btn(t('controls.cancel'), { act: 'st-back', off: sc.pending }) + IK.btn(t('store.to_payment'), { act: 'st-pay', primary: true, off: sc.pending || !sc.agree, attrs: { 'data-id': id } }) + '</div></div>';
}

/** "Limited time only", or the server's last day once it has set one. */
export const soldWords = (shop) => (shop.packs_end_at ? t('store.sold_until', { date: localDay(Date.parse(shop.packs_end_at)) }) : t('store.sold_limited'));
