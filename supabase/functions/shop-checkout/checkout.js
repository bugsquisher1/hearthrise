// ════════════════════════════════════════════════════════════════════════
// supabase/functions/shop-checkout/checkout.js — A PLAYER'S ORDER BECOMES A PAYMENT PAGE.
//
// The player's own token goes to hr_shop_checkout (2141-paid-shop.sql), which checks the login, the price, what the account owns and
// what is on sale, and writes the order. Only then is the payment company asked for a page, for THAT order at THAT price: nothing the
// browser sent reaches it. Nothing is granted here; hr_shop_event grants once the payment company says the order was paid.
//
//   sent to the payment company: the order's id, the product's name, its price. Never the player's name, email or account id.
//   the order's id is the idempotency key too, so two presses open one page.
//   a test order takes the test key and a live order the live one; a key of the wrong kind, or none, opens nothing.
//
// The payment company is Stripe with Managed Payments (Stripe is the seller of record: it works out, collects and pays the sales
// tax). Plain JS, so tests/shop-edge.mjs drives the shipped bytes.
// ════════════════════════════════════════════════════════════════════════
import { shopProduct } from '../../../src/data/paid-shop.js';

export const PAY_API = 'https://api.stripe.com/v1/checkout/sessions';
/* the first version whose Checkout takes managed_payments */
export const PAY_VERSION = '2025-03-31.basil';
/** Downloaded games, as the payment company's tax table names them. */
export const TAX_CODE = 'txcd_10201000';
/** Where the payment tab ends: a page that says to go back to the game's own tab (paid.html). */
export const RETURN_URL = 'https://hearthrise.net/paid.html';

const NAMES = Object.freeze({ game: 'Hearthrise', pack_ember: 'Hearthrise: Ember Pack', pack_torch: 'Hearthrise: Torch Pack', pack_hearth: 'Hearthrise: Hearth Pack',
  pack_forge: 'Hearthrise: Forge Pack', pack_hearthlord: 'Hearthrise: Hearthlord Pack', premium_30: 'Hearthrise: 30 days of Premium' });
/** What the payment page and the receipt call a product, or null for one the shop never sold. */
export function payName(id) {
  const p = shopProduct(id);
  if (!p) return null;
  return p.kind === 'look' ? 'Hearthrise look: ' + p.look.split('_').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ') : NAMES[id] || null;
}

const KEY = { test: /^(sk|rk)_test_[A-Za-z0-9]+$/, live: /^(sk|rk)_live_[A-Za-z0-9]+$/ };
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

/** The payment page's form for an order hr_shop_checkout wrote. */
export function sessionForm(order, name) {
  return new URLSearchParams({
    mode: 'payment', 'managed_payments[enabled]': 'true', client_reference_id: order.id, expires_at: String(order.expires_at), success_url: RETURN_URL, cancel_url: RETURN_URL + '?left',
    'line_items[0][quantity]': '1', 'line_items[0][price_data][currency]': 'usd', 'line_items[0][price_data][unit_amount]': String(order.cents),
    'line_items[0][price_data][product_data][name]': name, 'line_items[0][price_data][product_data][tax_code]': TAX_CODE,
  });
}

const no = (status, error, more = {}) => ({ status, body: { ok: false, error, ...more } });

/**
 * @param {{ auth: string, body: any }} ask   the request's Authorization header and its JSON body { product, cents, agree, idem }
 * @param {{ url: string, key: string, payKey: (mode: string) => string|undefined, fetch: typeof fetch }} o
 * @returns {Promise<{ status: number, body: any }>}
 */
export async function checkout(ask, o) {
  if (!/^Bearer\s+[\w-]+\.[\w-]+\.[\w-]+$/.test(ask.auth || '')) return no(401, 'not_signed_in');
  const b = ask.body && typeof ask.body === 'object' ? ask.body : {};
  if (typeof b.product !== 'string' || !Number.isSafeInteger(b.cents) || typeof b.idem !== 'string' || !UUID.test(b.idem)) return no(400, 'bad_item');
  if (!o.url || !o.key) return no(503, 'not_configured');
  let res, said;
  try {
    res = await o.fetch(o.url + '/rest/v1/rpc/hr_shop_checkout', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: o.key, Authorization: ask.auth },
      body: JSON.stringify({ p_product: b.product, p_price_seen: b.cents, p_agree: b.agree === true, p_idem: b.idem }), signal: AbortSignal.timeout(15000) });
    said = await res.json();
  } catch { return no(502, 'network'); }
  if (!res.ok || !said || said.ok !== true) return { status: res.ok ? 200 : res.status, body: said && typeof said === 'object' ? said : { ok: false, error: 'refused' } };
  const order = said.order, name = payName(order.product), payKey = (KEY[order.mode] && o.payKey(order.mode)) || '';
  if (!name || !KEY[order.mode] || !KEY[order.mode].test(payKey)) return no(503, 'not_configured');
  let page;
  try {
    const r = await o.fetch(PAY_API, { method: 'POST', headers: { Authorization: 'Bearer ' + payKey, 'Content-Type': 'application/x-www-form-urlencoded', 'Stripe-Version': PAY_VERSION, 'Idempotency-Key': order.id },
      body: sessionForm(order, name).toString(), signal: AbortSignal.timeout(20000) });
    page = await r.json();
    if (!r.ok) return no(502, 'payment_page');
  } catch { return no(502, 'payment_page'); }
  if (!page || typeof page.url !== 'string' || !page.url.startsWith('https://checkout.stripe.com/')) return no(502, 'payment_page');
  return { status: 200, body: { ok: true, url: page.url, order: { id: order.id, product: order.product, cents: order.cents, expires_at: order.expires_at } } };
}
