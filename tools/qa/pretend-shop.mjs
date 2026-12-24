// ════════════════════════════════════════════════════════════════════════
// tools/qa/pretend-shop.mjs — THE STORE OPEN IN A LOCAL WORLD, WITH A PRETEND PAYMENT PAGE (tools/qa/local-world.mjs openWorld({ shop }), serve --shop).
//
// The shipped Edge functions run (supabase/functions/shop-checkout/checkout.js, shop-webhook/relay.js); only the payment company is made up. A checkout asks
// "it" for a page and gets one on this machine that says what is bought and offers Pay; Pay signs the message a real payment sends (./pretend-pay.mjs) and
// posts it through the shipped relay to the database, which is the one place anything is granted. No key, no account and no network of a real payment company.
//   shop: 'open'   the Store is open for everyone, as it would be on the day it opens
//   shop: 'door'   the same, and the game is paid: an account made after this must buy it to get in
// ════════════════════════════════════════════════════════════════════════
import { paidEvent, pretendVault, refundEvent, sign } from './pretend-pay.mjs';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** Open the Store in `db` (a local world's own database). */
export async function openShop(db, shop) {
  await db.exec(pretendVault(true));
  await db.query("update public.hr_flags set enabled = false where key = 'beta_premium'");
  await db.query("select public.hr_shop_set_mode('live')");
  await db.query("update public.hr_feature_switches set scope = 'everyone' where switch_id = 'paid_shop'");
  if (shop === 'door') {   // whoever is here now plays free
    await db.query('alter table auth.users add column if not exists created_at timestamptz default now()');   // the platform's own column, which the replay's stand-in leaves out
    await db.query('update auth.users set created_at = null');
    await db.query('update public.hr_shop_rule set free_before = now()');
    await db.query('select public.hr_shop_open_door()');
  }
}

/** The routes: answers true when the request was the shop's. `rest(name, body, bearer)` is the world's own PostgREST. */
export async function createShop({ db, rest, origin }) {
  const { checkout } = await import('../../supabase/functions/shop-checkout/checkout.js');
  const { relay } = await import('../../supabase/functions/shop-webhook/relay.js');
  const orders = new Map(), paid = [];
  /* what the shipped code fetches: the database's RPCs, and the payment company, which is this map */
  async function fetchFor(url, init) {
    const u = String(url), at = u.indexOf('/rest/v1/rpc/');
    if (at >= 0) {
      const out = await rest(u.slice(at + 13), JSON.parse(init.body), String((init.headers || {}).Authorization || '').replace(/^Bearer\s+/i, ''));
      return new Response(JSON.stringify(out.body), { status: out.status });
    }
    const form = new URLSearchParams(init.body), id = form.get('client_reference_id');
    orders.set(id, { id, cents: Number(form.get('line_items[0][price_data][unit_amount]')), name: form.get('line_items[0][price_data][product_data][name]') });
    return new Response(JSON.stringify({ url: 'https://checkout.stripe.com/pretend/' + id }), { status: 200 });
  }
  const o = { url: origin, key: 'local-world-publishable', fetch: fetchFor };
  const tell = async (body) => (await relay(new Request(origin + '/functions/v1/shop-webhook', { method: 'POST', headers: { 'stripe-signature': sign(body) }, body }), o)).status;
  return {
    paid,
    /** Give the last payment back, as the payment company would say it. */
    async refund() { const p = paid.pop(); return tell(refundEvent(p.payment, p.cents, { live: true })); },
    async route(req, res, url, readBody, send) {
      if (url.pathname === '/functions/v1/shop-checkout') {
        const out = await checkout({ auth: String(req.headers.authorization || ''), body: JSON.parse(await readBody(req)) }, { ...o, payKey: (m) => 'sk_' + m + '_pretend' });
        if (out.body.url) out.body.url = out.body.url.replace('https://checkout.stripe.com/pretend/', origin + '/__pay/');
        send(res, out.status, out.body);
        return true;
      }
      if (!url.pathname.startsWith('/__pay/')) return false;
      const [, , id, act] = url.pathname.split('/'), order = orders.get(id);
      if (!order) { send(res, 404, 'No such order', 'text/plain'); return true; }
      if (act === 'pay') {
        const { body, payment } = paidEvent(order, { live: true, tax: Math.round(order.cents * 0.07) });
        const status = await tell(body);
        if (status === 200) paid.push({ payment, cents: order.cents });
        send(res, 200, '<!doctype html><meta charset="utf-8"><title>Pretend payment</title><p id="done">' + (status === 200 ? 'Paid. Close this tab.' : 'Refused: ' + status) + '</p>', 'text/html; charset=utf-8');
        return true;
      }
      send(res, 200, '<!doctype html><meta charset="utf-8"><title>Pretend payment</title><h1>Pretend payment page</h1><p>' + esc(order.name) + ': $' + (order.cents / 100).toFixed(2) + '</p><p>No money moves. This page exists only on this machine.</p>'
        + '<p><a id="pay" href="/__pay/' + esc(id) + '/pay">Pay</a></p>', 'text/html; charset=utf-8');
      return true;
    },
  };
}
