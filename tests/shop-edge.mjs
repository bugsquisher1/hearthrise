#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/shop-edge.mjs — THE STORE'S TWO EDGE FUNCTIONS AND THE PAGE THEY OPEN, no database: the shipped bytes of supabase/functions/shop-webhook/relay.js,
//                       supabase/functions/shop-checkout/checkout.js and src/session/paid-shop.js, with every outside call answered here.
//
//   node tests/shop-edge.mjs              the guard
//   node tests/shop-edge.mjs --selftest   each defect below planted in a copy must turn it red
//
//   SE-RELAY     the payment company's body reaches hr_shop_event byte for byte with its signature, with no login of its own and nothing read from it
//   SE-STATUS    only a message the database took answers 200; a bad signature 400, a payment it does not know 409 (so it is sent again), a fault 5xx
//   SE-BOUND     no signature, a wrong method or a body over the cap is refused with no call made, a body that states no length included
//   SE-ORDER     a page is asked for only after the database wrote the order, with ITS id, price and product; the browser's words never reach the company
//   SE-MODE      a test order takes a test key and a live order a live one; the wrong kind, or none, opens nothing
//   SE-NO        a refusal of the database is the answer, and nobody asks for a page
//   SE-PRIVATE   the company is sent no login, email or account id, and the answer to the browser holds no key
//   SE-TWIN      what a function must carry in its own folder (the packer takes no other) is byte for byte the file it was taken from
//   SE-LINK      the browser links only to the payment company's own page, or to this machine from this machine
// ci-step: client-guards | The Store's Edge functions - what the payment company says goes to the database unread, a page only for a written order
// ci-run: node tests/shop-edge.mjs
// ci-run: node tools/mutant-gate.mjs node tests/shop-edge.mjs --selftest
// mutant-anchors: supabase/functions/shop-webhook/relay.js supabase/functions/shop-webhook/read-text.js supabase/functions/shop-checkout/checkout.js src/session/paid-shop.js
// ════════════════════════════════════════════════════════════════════════
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { runMutationProof } from './mutation-proof.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const FILES = { read: 'supabase/functions/shop-webhook/read-text.js', relay: 'supabase/functions/shop-webhook/relay.js', checkout: 'supabase/functions/shop-checkout/checkout.js', store: 'src/session/paid-shop.js' };
const MUTANTS = {
  M1: { file: 'relay', why: 'any answer of the database is a 200', from: "if (res.ok && out && out.ok === true) return", to: 'if (res.ok) return' },
  M2: { file: 'relay', why: 'a message with no signature is passed on', from: "if (!/^[\\x20-\\x7e]{10,1000}$/.test(sig) || !/(^|,)\\s*v1=/.test(sig)) return answer(400, { ok: false });", to: '' },
  M3: { file: 'read', why: 'a body with no stated length is read without end', from: 'if (n > max) {', to: 'if (false) {' },
  M4: { file: 'relay', why: 'the body is parsed and written again, so its signature no longer fits', from: 'p_body: body,', to: 'p_body: JSON.stringify(JSON.parse(body)),' },
  M5: { file: 'relay', why: 'a payment for an order not written yet is answered as done', from: 'unknown_payment: 409', to: 'unknown_payment: 200' },
  M6: { file: 'checkout', why: "the browser's price goes to the payment company", from: 'body: sessionForm(order, name)', to: 'body: sessionForm({ ...order, cents: b.cents }, name)' },
  M7: { file: 'checkout', why: 'a live order takes a test key', from: '!KEY[order.mode].test(payKey)', to: '!/^sk_/.test(payKey)' },
  M8: { file: 'checkout', why: 'a refused order still opens a page', from: "if (!res.ok || !said || said.ok !== true) return", to: 'if (false) return' },
  M9: { file: 'checkout', why: "the player's login is sent on to the payment company", from: "headers: { Authorization: 'Bearer ' + payKey,", to: "headers: { 'X-Player': ask.auth, Authorization: 'Bearer ' + payKey," },
  M10: { file: 'checkout', why: 'the terms are taken as accepted', from: 'p_agree: b.agree === true', to: 'p_agree: true' },
  M11: { file: 'checkout', why: 'a second press opens a second page', from: "'Idempotency-Key': order.id", to: "'Idempotency-Key': String(Math.random())" },
  M12: { file: 'store', why: 'the browser links to any page the answer names', from: "u.hostname === 'checkout.stripe.com'", to: 'u.hostname' },
  M13: { file: 'store', why: 'a local address is linked from the live site', from: "here && /^http:\\/\\/(127\\.0\\.0\\.1|localhost)(:\\d+)?$/.test(here) && u.origin === here", to: "u.hostname === '127.0.0.1'" },
};

const problems = [];
const ok = (id, what, good) => { if (!good) problems.push(id + ': ' + what); };

async function load(mut) {
  const dir = mkdtempSync(join(tmpdir(), 'shop-edge-')), out = {};
  try {
    for (const [k, path] of Object.entries(FILES)) {
      let src = readFileSync(join(ROOT, path), 'utf8');
      if (mut && mut.file === k) {
        if (src.split(mut.from).length !== 2) throw Object.assign(new Error('anchor not found once in ' + path + ': ' + mut.from), { harness: true });
        src = src.replace(mut.from, () => mut.to);
      }
      const at = pathToFileURL(join(ROOT, path));
      src = src.replace(/from '(\.[^']+)'/g, (m, rel) => "from '" + (rel === './read-text.js' ? './read.mjs' : new URL(rel, at).href) + "'");
      const file = join(dir, k + '.mjs');
      writeFileSync(file, src);
      out[k] = await import(pathToFileURL(file).href);
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
  return out;
}

const res = (status, body) => new Response(JSON.stringify(body), { status });
const SIG = 't=1700000000,v1=' + 'ab'.repeat(32);
const JWT = 'Bearer aaa.bbb.ccc';
const IDEM = '0a0a0a0a-1111-4222-8333-444444444444';
const ORDER = { id: '11111111-2222-4333-8444-555555555555', product: 'pack_torch', cents: 2999, mode: 'test', expires_at: 1800000000 };

async function run(mut = null) {
  const { relay: R, checkout: C, store: S } = await load(mut);

  /* ── the relay ── */
  const post = (body, headers = { 'stripe-signature': SIG }, method = 'POST') => new Request('https://x.test/f', { method, headers, ...(method === 'POST' ? { body, duplex: 'half' } : {}) });
  const relayed = async (req, answer) => {
    const calls = [], r = await R.relay(req, { url: 'https://db.test', key: 'pub', fetch: async (u, i) => { calls.push({ u: String(u), i, body: JSON.parse(i.body) }); return answer(); } });
    return { status: r.status, body: await r.text(), calls };
  };
  const raw = '{ "id" :"evt_1",\n  "name": "Zażółć",  "amount":1e3 }';
  let r = await relayed(post(raw), () => res(200, { ok: true }));
  ok('SE-RELAY', 'the body and the signature go on unchanged', r.calls.length === 1 && r.calls[0].body.p_body === raw && r.calls[0].body.p_sig === SIG && r.calls[0].u === 'https://db.test/rest/v1/rpc/hr_shop_event');
  ok('SE-RELAY', 'it calls with no login', r.calls.length === 1 && !Object.keys(r.calls[0].i.headers).some((h) => /^authorization$/i.test(h)));
  ok('SE-STATUS', 'a message the database took is a 200', r.status === 200);
  for (const [error, want] of [['bad_signature', 400], ['bad_message', 400], ['unknown_payment', 409], ['not_configured', 503], ['anything_new', 502]]) {
    r = await relayed(post(raw), () => res(200, { ok: false, error }));
    ok('SE-STATUS', error + ' is a ' + want + ', not ' + r.status, r.status === want);
    ok('SE-STATUS', 'the answer names no reason', !r.body.includes(error));
  }
  r = await relayed(post(raw), () => { throw new Error('down'); });
  ok('SE-STATUS', 'an unreachable database is sent again', r.status === 502);
  r = await relayed(post(raw), () => res(500, { ok: true }));
  ok('SE-STATUS', 'a failed call is sent again', r.status === 502);
  for (const [what, req] of [['no signature', post(raw, {})], ['a signature of another kind', post(raw, { 'stripe-signature': 't=1,v0=abcdefabcdef' })], ['a GET', post(null, { 'stripe-signature': SIG }, 'GET')], ['no body', post('')]]) {
    r = await relayed(req, () => res(200, { ok: true }));
    ok('SE-BOUND', what + ' is refused with no call', r.status >= 400 && r.status < 500 && r.calls.length === 0);
  }
  let sent = 0;
  const endless = new ReadableStream({ pull(c) { if (++sent > 40) c.close(); else c.enqueue(new Uint8Array(16384).fill(97)); } });
  r = await relayed(post(endless), () => res(200, { ok: true }));
  ok('SE-BOUND', 'a body over the cap with no stated length is refused, and not read to its end', r.status === 400 && r.calls.length === 0 && sent < 12);

  /* ── the checkout ── */
  const ask = (over = {}, auth = JWT) => ({ auth, body: { product: 'pack_torch', cents: 2999, agree: true, idem: IDEM, ...over } });
  const buy = async (a, { said = { ok: true, order: ORDER }, status = 200, key = (m) => (m === 'live' ? 'sk_live_L1' : 'sk_test_T1'), page = { url: 'https://checkout.stripe.com/c/pay/1' }, pageOk = true } = {}) => {
    const calls = [], out = await C.checkout(a, { url: 'https://db.test', key: 'pub', payKey: key, fetch: async (u, i) => { calls.push({ u: String(u), i }); return String(u).startsWith('https://db.test') ? res(status, said) : res(pageOk ? 200 : 400, page); } });
    return { ...out, db: calls.filter((c) => c.u.startsWith('https://db.test')), pay: calls.filter((c) => !c.u.startsWith('https://db.test')), first: calls[0] };
  };
  /* the browser names another price than the order's: the order's is charged */
  let b = await buy(ask({ cents: 100 }));
  const form = b.pay.length ? new URLSearchParams(b.pay[0].i.body) : new URLSearchParams();
  ok('SE-ORDER', 'the database is asked first, then one page', b.db.length === 1 && b.pay.length === 1 && b.first === b.db[0] && b.pay[0].u === 'https://api.stripe.com/v1/checkout/sessions');
  ok('SE-ORDER', "the order's price is charged, not the browser's", form.get('line_items[0][price_data][unit_amount]') === '2999' && form.get('line_items[0][price_data][currency]') === 'usd' && form.get('line_items[0][quantity]') === '1');
  ok('SE-ORDER', "the order's id names the payment and is its idempotency key", form.get('client_reference_id') === ORDER.id && b.pay.length === 1 && b.pay[0].i.headers['Idempotency-Key'] === ORDER.id);
  ok('SE-ORDER', 'the payment company is the seller of record', form.get('managed_payments[enabled]') === 'true');
  ok('SE-ORDER', "the product's own name is on the page", form.get('line_items[0][price_data][product_data][name]') === 'Hearthrise: Torch Pack');
  const passed = JSON.parse(b.db[0].i.body);
  ok('SE-ORDER', 'the database gets the price the player saw', passed.p_price_seen === 100 && passed.p_agree === true);
  b = await buy(ask({ agree: 'yes' }));
  ok('SE-ORDER', 'only a real yes accepts the terms', JSON.parse(b.db[0].i.body).p_agree === false);

  ok('SE-MODE', 'a live order with a test key opens nothing', await buy(ask(), { said: { ok: true, order: { ...ORDER, mode: 'live' } }, key: () => 'sk_test_T1' }).then((x) => x.status === 503 && x.pay.length === 0));
  ok('SE-MODE', 'a test order with a live key opens nothing', await buy(ask(), { key: () => 'sk_live_L1' }).then((x) => x.status === 503 && x.pay.length === 0));
  ok('SE-MODE', 'no key opens nothing', await buy(ask(), { key: () => undefined }).then((x) => x.status === 503 && x.pay.length === 0));
  ok('SE-MODE', 'a live order takes the live key', await buy(ask(), { said: { ok: true, order: { ...ORDER, mode: 'live' } } }).then((x) => x.pay.length === 1 && x.pay[0].i.headers.Authorization === 'Bearer sk_live_L1'));

  b = await buy(ask(), { said: { ok: false, error: 'owned', order: ORDER } });
  ok('SE-NO', "the database's refusal is the answer and no page is asked for", b.body.error === 'owned' && b.pay.length === 0);
  ok('SE-NO', 'a call with no login asks nothing', await buy(ask({}, '')).then((x) => x.status === 401 && x.db.length === 0));
  ok('SE-NO', 'a malformed ask asks nothing', await buy(ask({ idem: 'x' })).then((x) => x.status === 400 && x.db.length === 0));
  ok('SE-NO', 'a page the company refused is payment_page', await buy(ask(), { pageOk: false }).then((x) => x.body.error === 'payment_page'));
  ok('SE-NO', 'a page elsewhere is not handed on', await buy(ask(), { page: { url: 'https://checkout.stripe.com.evil.test/x' } }).then((x) => x.body.error === 'payment_page'));

  b = await buy(ask({ email: 'player@example.test', user_id: 'u-1' }));
  const whole = JSON.stringify([b.pay[0].i.headers, b.pay[0].i.body]);
  ok('SE-PRIVATE', 'no login, email or account id goes to the payment company', !/aaa\.bbb\.ccc|example|u-1|email/.test(whole));
  ok('SE-PRIVATE', 'the answer to the browser holds no key', !/sk_|rk_/.test(JSON.stringify(b.body)) && b.body.ok === true);

  /* ── the files each function carries ── */
  const text = (f) => readFileSync(join(ROOT, 'supabase/functions', f), 'utf8');
  for (const [copy, from] of [['shop-checkout/read-text.js', 'shop-webhook/read-text.js'], ['shop-checkout/cors.js', 'hr-accrue/cors.js'], ['shop-checkout/api-key.js', 'shop-webhook/api-key.js']]) ok('SE-TWIN', copy + ' is not ' + from, text(copy) === text(from));

  /* ── the link ── */
  const live = 'https://hearthrise.net', here = 'http://127.0.0.1:8787';
  ok('SE-LINK', "the company's page is linked", S.payPageOf('https://checkout.stripe.com/c/pay/1#a', live) === 'https://checkout.stripe.com/c/pay/1#a');
  for (const bad of ['http://checkout.stripe.com/x', 'https://checkout.stripe.com.evil.test/x', 'https://evil.test/checkout.stripe.com', 'https://a@checkout.stripe.com/x', 'javascript:alert(1)', here + '/x', live + '/x', '', null]) ok('SE-LINK', bad + ' is not linked from the live site', S.payPageOf(bad, live) === null);
  ok('SE-LINK', 'a local copy links to itself', S.payPageOf(here + '/__pay/1', here) === here + '/__pay/1' && S.payPageOf('http://127.0.0.1:9/x', here) === null);
}

if (process.argv.includes('--selftest')) {
  await runMutationProof({ label: 'shop-edge', cases: Object.entries(MUTANTS).map(([id, m]) => ({ id, why: m.why })), baseline: () => run(), arm: (id) => run(MUTANTS[id]), failures: () => problems.length, reset: () => { problems.length = 0; } });
} else {
  await run();
  if (problems.length) { console.error('✗ shop-edge: ' + problems.length + '\n  ' + problems.join('\n  ')); process.exitCode = 1; }
  else console.log('✓ shop-edge: the relay passes messages on unread, a payment page follows only a written order at its price, and no key or login leaks');
}
