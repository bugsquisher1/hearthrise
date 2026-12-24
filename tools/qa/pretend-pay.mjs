// ════════════════════════════════════════════════════════════════════════
// tools/qa/pretend-pay.mjs — A PRETEND PAYMENT COMPANY, FOR A LOCAL COPY ONLY.
//
// It signs the messages hr_shop_event reads (supabase/migrations/2141-paid-shop.sql) with a secret made up here, so a test and the
// local world buy, refund and dispute through the same door a real payment uses. It holds no key of any real account, calls no
// network, and is imported by tests/paid-shop.mjs and tools/qa/local-world.mjs alone. `livemode` is false unless a caller asks.
// ════════════════════════════════════════════════════════════════════════
import { createHmac, randomBytes } from 'node:crypto';

export const PRETEND_SECRET = 'pretend_' + randomBytes(24).toString('hex');
/* each mode has a secret of its own, as at the payment company */
const secretOf = (live) => PRETEND_SECRET + (live ? 'L' : 'T');

/** The Vault a replayed database lacks, holding only the pretend secret (for test messages, and for live ones when a test asks). */
export const pretendVault = (live = false) => `
create schema if not exists vault;
create table if not exists vault.decrypted_secrets (name text primary key, decrypted_secret text);
insert into vault.decrypted_secrets values ('shop_webhook_secret_${live ? 'live' : 'test'}', '${secretOf(live)}')
  on conflict (name) do update set decrypted_secret = excluded.decrypted_secret;`;

export function sign(body, { secret = secretOf(/"livemode":true/.test(body)), at = Date.now() } = {}) {
  const t = Math.floor(at / 1000);
  return `t=${t},v1=${createHmac('sha256', secret).update(t + '.' + body).digest('hex')}`;
}

const id = (p) => p + '_pretend_' + randomBytes(10).toString('hex');
const event = (type, object, live, at = Date.now()) => JSON.stringify({ id: id('evt'), object: 'event', type, created: Math.floor(at / 1000), livemode: live, data: { object } });

/** The buyer paid `order` ({ id, cents }). `tax` cents were added on top. */
export function paidEvent(order, { payment = id('pi'), tax = 0, live = false, ...over } = {}) {
  return { payment, body: event('checkout.session.completed', {
    id: id('cs'), object: 'checkout.session', client_reference_id: order.id, payment_intent: payment, payment_status: 'paid', currency: 'usd',
    amount_subtotal: order.cents, amount_total: order.cents + tax, total_details: { amount_discount: 0, amount_tax: tax }, ...over }, live) };
}
/** The payment was given back: all of it, or `part` cents. */
export function refundEvent(payment, cents, { part = null, live = false, at = Date.now() } = {}) {
  return event('charge.refunded', { id: id('ch'), object: 'charge', payment_intent: payment, currency: 'usd', amount: cents, amount_refunded: part ?? cents, refunded: part === null }, live, at);
}
/** The buyer's bank opened a dispute (status needs_response) or closed one (won, lost). */
export function disputeEvent(payment, status, { dispute = id('dp'), live = false } = {}) {
  const closed = status === 'won' || status === 'lost';
  return event('charge.dispute.' + (closed ? 'closed' : 'created'), { id: dispute, object: 'dispute', payment_intent: payment, status }, live);
}
