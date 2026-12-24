#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/paid-shop.mjs — THE PAID SHOP: OFF UNTIL THE OWNER OPENS IT, PAID ONLY BY A SIGNED MESSAGE, NOTHING SOLD TWICE, REFUNDS TAKE IT BACK
//   (2140-paid-shop-catalogue.generated.sql, 2141-paid-shop.sql, src/data/paid-shop.js).
//
//   node tests/paid-shop.mjs            the guard (every arm)
//   node tests/paid-shop.mjs --mutate   the proof: each mutant planted in a live body turns its own arm red
//
// mutant-anchors: none — every mutant is planted in a function body read from the booted replay (pg_get_functiondef); no tracked file is patched
// ci-step: db-replay-16 | Paid shop - off until opened, paid only by a signed message, nothing sold twice, refunds take it back (2140, 2141)
// ci-run: node tools/gen-paid-shop.mjs --check
// ci-run: node tools/mutant-gate.mjs node tools/gen-paid-shop.mjs --selftest
// ci-run: node tests/paid-shop.mjs
// ci-run: node tools/mutant-gate.mjs node tests/paid-shop.mjs --mutate
//
// THE MEASURE: the replayed chain (PGlite), the real verbs called as PostgREST calls them, and messages signed by tools/qa/pretend-pay.mjs.
//   PS-TWIN     the server's catalogue is the data's, and the title of a pack is what its owner's hero is called
//   PS-OFF      as shipped: nobody can start a purchase, nobody is locked out; test mode sells to named accounts only, never to everyone
//   PS-CLIENT   the client cannot make itself an owner: no table, no recompute, no payment message; checkout alone grants nothing;
//               a forged price, product, unticked terms and a reused key are refused
//   PS-FORGE    a message with no, a wrong, an old or a borrowed signature, a changed body, a wrong amount, currency, discount or mode grants nothing
//   PS-PAID     a paid pack is held once: tier, looks on every hero, Premium days, the log; the same message again changes nothing
//   PS-TWICE    a second purchase of the same pack or look is refused, and one already paid for is marked for a refund, never granted
//   PS-UPGRADE  an upgrade costs the difference and adds the difference in days; refunding its base leaves no pack
//   PS-REFUND   a full refund takes the tier, looks, title, stone and days back; part of one does not; one that came first is asked for again
//   PS-DISPUTE  a dispute suspends, a won one restores, a lost one ends it; a late message cannot reopen a closed one
//   PS-CAP      the capped pack stops at its cap, for a new checkout and for a payment that arrives late
//   PS-DAYS     Premium starts 30 days at a time, on every hero, once a key, and never while Premium is free for everyone
//   PS-SHOW     a founder title takes the place of an earned one and back; the Stone shows only names put there
//   PS-DOOR     opening the door lets every existing account in, asks a new one to buy, lets it reach the shop alone, and lets it in once paid
//   PS-LIVE     going live drops what pretend money bought
//   PS-GONE     a deleted account's payment records stay under the stand-in, and a refund for it still lands
// WHAT IT CANNOT PROVE: two payments racing (PGlite is one backend; the account's advisory lock is the line there), and the payment
//   company's real messages, which are checked in its test mode before the shop opens.
// Exit: 0 green · 1 a red arm or an escaped mutant · 2 a harness problem.
// ════════════════════════════════════════════════════════════════════════
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { isMain } from './_is-main.mjs';
import { bootReplay, ROOT } from './schema-replay.mjs';
import { disputeEvent, paidEvent, pretendVault, refundEvent, sign } from '../tools/qa/pretend-pay.mjs';

const { SHOP_PRODUCTS, SHOP_TIERS, shopProduct, tierLooks } = await import(pathToFileURL(join(ROOT, 'src/data/paid-shop.js')).href);
const A = '000000c0-0000-4000-a000-0000005a0001';
const B = '000000c0-0000-4000-a000-0000005a0002';
const C = '000000c0-0000-4000-a000-0000005a0003';
const key = () => crypto.randomUUID();
const q = async (db, sql, params) => (await db.query(sql, params)).rows;
const one = async (db, sql, params) => { const r = await q(db, sql, params); return r[0] ? Object.values(r[0])[0] : undefined; };

/* As PostgREST calls it: the player's id and role set, inside a savepoint. A thrown error answers { thrown }. */
async function as(db, uid, sql, params, { role = 'authenticated', path = '' } = {}) {
  await db.query('delete from public.hr_rate_counters');
  await db.query("select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true), set_config('request.path', $3, true)",
    [uid || '', uid ? JSON.stringify({ sub: uid, role }) : '', path]);
  await db.query('savepoint ps_as');
  await db.exec('set role ' + role);
  try { const r = (await db.query(sql, params)).rows[0]; await db.exec('reset role'); await db.query('release savepoint ps_as'); return r ? Object.values(r)[0] : undefined; }
  catch (e) { await db.query('rollback to savepoint ps_as'); await db.exec('reset role'); return { thrown: String(e.message).split('\n')[0] }; }
  finally { await db.query("select set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true), set_config('request.path', '', true)"); }
}
const checkout = (db, uid, product, price, { agree = true, idem = key() } = {}) =>
  as(db, uid, 'select public.hr_shop_checkout($1, $2, $3, $4::uuid)', [product, price, agree, idem], { path: '/rpc/hr_shop_checkout' });
const send = (db, body, sig = sign(body)) => as(db, null, 'select public.hr_shop_event($1, $2)', [body, sig], { role: 'anon' });
const state = async (db, uid) => (await as(db, uid, 'select public.hr_shop_state()', [], { path: '/rpc/hr_shop_state' })).shop;
const start = (db, uid, slot = 0, idem = key()) => as(db, uid, 'select public.hr_shop_premium_start($1, $2::uuid)', [slot, idem]);
const show = (db, uid, slot, what, on) => as(db, uid, 'select public.hr_shop_show($1, $2, $3, $4::uuid)', [slot, what, on, key()]);
const owned = async (db, uid, slot = 0) => (await one(db, 'select public.hr_outfit_owned($1::uuid, $2)', [uid, slot])) || [];
const price = async (db, uid, id) => (await state(db, uid)).products.find((p) => p.id === id).cents;
const scope = (db, s, uids = []) => db.query("update public.hr_feature_switches set scope = $1, accounts = $2::uuid[] where switch_id = 'paid_shop'", [s, '{' + uids.join(',') + '}']);

async function hero(db, uid, slot, name) {
  const v = await as(db, uid, 'select public.hr_create_character($1)', [slot]);
  if (!v || v.ok !== true) throw new Error('HARNESS: hr_create_character answered ' + JSON.stringify(v).slice(0, 200));
  await db.query('insert into public.character_names (user_id, slot, name, canonical) values ($1, $2, $3, public.hr_canon_display_name($3))', [uid, slot, name]);
}
async function account(db, uid, name) {
  await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [uid]);
  await db.query("insert into public.hr_access_allowlist (user_id, note) values ($1, 'paid-shop test') on conflict (user_id) do nothing", [uid]);
  await hero(db, uid, 0, name);
}
/* A named account the pretend shop sells to, Premium not free for all */
async function ready(db, uids = [A]) {
  await db.exec(pretendVault());
  await db.query("update public.hr_flags set enabled = false where key = 'beta_premium'");
  for (const [n, u] of uids.entries()) await account(db, u, 'Shopper' + 'abc'[n]);
  await scope(db, 'accounts', uids);
}
/* The whole way a purchase goes: the page's price, the checkout, the signed message. Answers { order, payment, out }. */
async function buy(db, uid, product) {
  const v = await checkout(db, uid, product, await price(db, uid, product));
  if (!v || v.ok !== true) throw new Error('CONTROL: checkout of ' + product + ' answered ' + JSON.stringify(v).slice(0, 200));
  const { body, payment } = paidEvent(v.order);
  const out = await send(db, body);
  return { order: v.order, payment, body, out };
}
async function inTx(db, fn) { await db.exec('begin'); try { return await fn(); } finally { await db.exec('rollback'); } }
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const ARMS = {
  'PS-TWIN': async (db, no) => {
    const rows = await q(db, 'select id, cents, days, tier, look, cap, limited, title from public.hr_shop_products order by ordinal');
    const want = SHOP_PRODUCTS.map((p) => ({ id: p.id, cents: p.cents, days: p.days ?? 0, tier: p.tier ?? null, look: p.look ?? null, cap: p.cap ?? null, limited: !!p.limited, title: p.title ?? null }));
    no(!same(rows, want), 'the server sells ' + JSON.stringify(rows).slice(0, 200));
    await ready(db);
    await buy(db, A, 'pack_torch');
    await show(db, A, 0, 'title', true);
    no(await one(db, 'select public.hr_title_of($1::uuid, 0)', [A]) !== shopProduct('pack_torch').title, 'the hero is not called by its pack');
  },
  'PS-OFF': async (db, no) => {
    no(await one(db, "select scope from public.hr_feature_switches where switch_id = 'paid_shop'") !== 'off', 'the shop does not land off');
    no(await one(db, "select enabled from public.hr_flags where key = 'paid_door'") !== false, 'the door does not land off');
    no(await one(db, 'select mode from public.hr_shop_rule') !== 'test', 'the shop does not land in test mode');
    await ready(db);
    for (const s of ['off', 'testers', 'everyone']) {
      await scope(db, s);
      const v = await checkout(db, A, 'game', 1499);
      no(v.error !== 'shop_closed', `with the switch ${s} in test mode a checkout answered ${JSON.stringify(v).slice(0, 120)}`);
      const st = await state(db, A);
      no(st.open || st.products.length || st.must_buy, `with the switch ${s} the page says open ${st.open}, must_buy ${st.must_buy}`);
    }
    no(await one(db, 'select count(*)::int from public.shop_orders') !== 0, 'a closed shop wrote an order');
    await db.query("delete from vault.decrypted_secrets where name like 'shop%'");
    const body = paidEvent({ id: key(), cents: 1499 }).body;
    no((await send(db, body)).error !== 'not_configured', 'with no secret stored a message was read');
  },
  'PS-CLIENT': async (db, no) => {
    await ready(db);
    for (const sql of ["insert into public.account_shop (user_id, tier) values (auth.uid(), 6)", "update public.shop_orders set status = 'paid'", 'select public.hr_shop_recompute(auth.uid())',
      "select public.hr_shop_event('{}', 't=1,v1=0')", 'select * from public.shop_orders', "insert into public.hr_shop_entry (user_id, reason) values (auth.uid(), 'paid')", 'select public.hr_shop_open_door()']) {
      const v = await as(db, A, sql, []);
      no(!v || !/permission denied/.test(v.thrown || ''), `the client ran: ${sql}`);
    }
    for (const [name, product, cents, opt, code] of [['a cent less', 'game', 1498, {}, 'quote_changed'], ['a free price', 'game', 0, {}, 'quote_changed'], ['no price', 'game', null, {}, 'quote_changed'],
      ['an unknown product', 'pack_gold', 1499, {}, 'bad_item'], ['a quote in it', "game'", 1499, {}, 'bad_item'], ['no agreement', 'game', 1499, { agree: false }, 'terms_needed'], ['no key', 'game', 1499, { idem: null }, 'bad_idem']]) {
      const v = await checkout(db, A, product, cents, opt);
      no(v.error !== code, `${name} answered ${JSON.stringify(v).slice(0, 120)}, want ${code}`);
    }
    const k = key();
    const v = await checkout(db, A, 'game', 1499, { idem: k });
    no(v.ok !== true || v.order.cents !== 1499, 'the right press was refused: ' + JSON.stringify(v).slice(0, 120));
    const again = await checkout(db, A, 'game', 1499);
    no(again.order.id !== v.order.id, 'a second press opened a second order');
    await checkout(db, A, 'pack_ember', 1999);
    no((await checkout(db, A, 'pack_torch', 2999, { idem: k })).error !== 'intent_mismatch', 'one key bought another product');
    const st = await state(db, A);
    no(st.tier !== 0 || st.log.length || (await owned(db, A)).includes('pyre_sworn'), 'a checkout alone granted something');
  },
  'PS-FORGE': async (db, no) => {
    await ready(db);
    const { order } = await checkout(db, A, 'pack_torch', 2999);
    const real = paidEvent(order).body;
    const tries = [['no signature', real, ''], ['a wrong secret', real, sign(real, { secret: 'x'.repeat(40) })], ['an old signature', real, sign(real, { at: Date.now() - 6 * 60000 })],
      ['a signature from the future', real, sign(real, { at: Date.now() + 6 * 60000 })], ['another message\'s signature', real, sign(real + ' ')],
      ['the test secret on a live message', paidEvent(order, { live: true }).body, null]];
    for (const [name, body, sig] of tries) {
      const v = await send(db, body, sig === null ? sign(body) : sig);
      no(v.ok !== false, `${name} answered ${JSON.stringify(v)}`);
    }
    for (const [name, over] of [['a cent short', { amount_subtotal: 2998, amount_total: 2998 }], ['a price that is not the order\'s', { amount_subtotal: 2998 }], ['another currency', { currency: 'jpy' }], ['a full discount', { amount_total: 0, total_details: { amount_discount: 2999 } }], ['not paid yet', { payment_status: 'unpaid' }],
      ['an order that is not one', { client_reference_id: key() }]]) {
      const v = await send(db, paidEvent(order, over).body);
      no(v.ok !== true || v.outcome === 'paid', `${name} answered ${JSON.stringify(v)}`);
      await db.query('update public.shop_orders set payment_ref = null, attention = null where id = $1', [order.id]);
    }
    await db.exec(pretendVault(true));
    no((await send(db, paidEvent(order, { live: true }).body)).outcome !== 'wrong_mode', 'a live message paid a test order');
    no((await state(db, A)).tier !== 0, 'a forged message granted a pack');
    no((await send(db, real)).outcome !== 'paid', 'CONTROL: the real message was refused');
  },
  'PS-PAID': async (db, no) => {
    await ready(db, [A, B]);
    await hero(db, A, 1, 'Shoppertwo');
    const { body, out } = await buy(db, A, 'pack_hearth');
    const st = await state(db, A);
    no(out.outcome !== 'paid' || st.tier !== 4 || st.premium.days !== 90 || st.log.length !== 1 || st.log[0].cents !== 3999 || st.log[0].status !== 'paid', 'the pack is not held: ' + JSON.stringify(st).slice(0, 300));
    for (const slot of [0, 1]) for (const l of tierLooks(4)) no(!(await owned(db, A, slot)).includes(l), `hero ${slot} does not own ${l}`);
    no((await owned(db, A)).includes('barrow_king'), 'the pack gave a look of a higher one');
    no((await owned(db, B)).includes('pyre_sworn'), 'another account owns it too');
    no((await send(db, body)).outcome !== 'repeat' || !same((await state(db, A)).premium, st.premium), 'the same message counted twice');
    /* a new message about the same payment (a provider sends more than one kind) */
    const v = JSON.parse(body); v.id += 'b'; v.type = 'checkout.session.async_payment_succeeded';
    no((await send(db, JSON.stringify(v))).outcome !== 'repeat' || (await state(db, A)).log.length !== 1, 'one payment counted twice');
    no(await one(db, "select count(*)::int from public.shop_journal where user_id = $1 and kind = 'paid'", [A]) !== 1, 'the journal does not hold one payment');
    const part = refundEvent(JSON.parse(body).data.object.payment_intent, 3999, { part: 100 });
    await send(db, part); await send(db, part);
    no(await one(db, "select count(*)::int from public.shop_journal where kind = 'partial_refund'") !== 1, 'one refund message was written down twice');
    for (const sql of ['update public.shop_journal set cents = 1', 'delete from public.shop_journal', 'truncate public.shop_journal', 'delete from public.shop_orders', 'update public.shop_orders set cents = 100', 'truncate public.shop_orders']) {
      await db.exec('savepoint j'); let threw = false;
      try { await db.exec(sql); } catch { threw = true; }
      await db.exec('rollback to savepoint j');
      no(!threw, 'a payment record took: ' + sql);
    }
  },
  'PS-TWICE': async (db, no) => {
    await ready(db);
    const first = await checkout(db, A, 'look_grave_warden', 399);
    const late = await checkout(db, A, 'game', 1499);
    await send(db, paidEvent(first.order).body);
    no(!(await owned(db, A)).includes('grave_warden'), 'a look paid after the player moved on was not given');
    no((await checkout(db, A, 'look_grave_warden', 399)).error !== 'owned', 'the look can be bought again');
    /* two payment pages were open: the game, then a pack from nothing; both get paid */
    const pack = await checkout(db, A, 'pack_ember', 1999);
    await send(db, paidEvent(late.order).body);
    const v = await send(db, paidEvent(pack.order).body);
    const st = await state(db, A);
    no(v.outcome !== 'owned' || st.tier !== 1 || st.premium.days !== 30, 'a second full purchase was granted: ' + JSON.stringify(v));
    no((await q(db, 'select * from public.hr_shop_attention()')).filter((r) => r.attention === 'owned').length !== 1, 'the payment to give back is not listed');
    no((await checkout(db, A, 'game', 1499)).error !== 'owned', 'the game can be bought twice');
    await buy(db, A, 'pack_hearthlord');
    no((await checkout(db, A, 'look_slake_corsair', 799)).error !== 'owned', 'a look the pack holds is sold again');
  },
  'PS-UPGRADE': async (db, no) => {
    await ready(db);
    const base = await buy(db, A, 'pack_ember');
    no(await price(db, A, 'pack_forge') !== 5999 - 1999, 'the upgrade does not cost the difference');
    no((await checkout(db, A, 'pack_forge', 5999)).error !== 'quote_changed', 'an owner could be charged the full price');
    const up = await buy(db, A, 'pack_forge');
    let st = await state(db, A);
    no(st.tier !== 5 || st.premium.days !== 180, `after the upgrade: tier ${st.tier}, ${st.premium.days} days`);
    await send(db, refundEvent(base.payment, 1999));
    st = await state(db, A);
    no(st.tier !== 0 || st.premium.days !== 0 || (await owned(db, A)).includes('barrow_king'), `the base was refunded and the pack stayed (tier ${st.tier})`);
    no(!(await q(db, 'select * from public.hr_shop_attention()')).some((r) => r.order_id === up.order.id && r.attention === 'base_missing'), 'the upgrade left over is not listed');
  },
  'PS-REFUND': async (db, no) => {
    await ready(db);
    const body = refundEvent('pi_not_seen_yet', 2999);
    no((await send(db, body)).error !== 'unknown_payment' || await one(db, 'select count(*)::int from public.shop_events') !== 0, 'a refund that came before its payment was swallowed');
    const b = await buy(db, A, 'pack_torch');
    await start(db, A);
    await show(db, A, 0, 'title', true); await show(db, A, 0, 'stone', true);
    no((await send(db, refundEvent(b.payment, 2999, { part: 500 }))).outcome !== 'partial_refund' || (await state(db, A)).tier !== 3, 'part of the money back took the pack');
    no((await send(db, refundEvent(b.payment, 2999))).outcome !== 'refunded', 'the refund was not read');
    const st = await state(db, A);
    no(st.tier !== 0 || st.premium.days !== 0 || st.premium.until || st.title_slots.length || st.stone_slot != null || st.looks.length || st.log[0].status !== 'refunded', 'the refund left: ' + JSON.stringify(st).slice(0, 300));
    no((await owned(db, A)).includes('pyre_sworn') || await one(db, 'select public.hr_title_of($1::uuid, 0)', [A]) || await one(db, 'select public.hr_premium_active($1::uuid, 0, now())', [A]), 'a hero kept something');
    no((await buy(db, A, 'pack_torch')).out.outcome !== 'paid' || (await state(db, A)).premium.days !== 60, 'it cannot be bought again after a refund');
  },
  'PS-DISPUTE': async (db, no) => {
    await ready(db);
    const b = await buy(db, A, 'pack_torch');
    await send(db, disputeEvent(b.payment, 'warning_needs_response'));
    no((await state(db, A)).tier !== 3, 'an inquiry took the pack');
    const open = disputeEvent(b.payment, 'needs_response', { dispute: 'dp_1' });
    await send(db, open);
    no((await state(db, A)).tier !== 0 || (await checkout(db, A, 'game', 1499)).error !== 'dispute_open', 'a dispute did not suspend the pack');
    await send(db, disputeEvent(b.payment, 'won', { dispute: 'dp_1' }));
    no((await state(db, A)).tier !== 3 || (await state(db, A)).premium.days !== 60, 'a won dispute did not restore the pack');
    await send(db, disputeEvent(b.payment, 'needs_response', { dispute: 'dp_1' }));
    no((await state(db, A)).tier !== 3, 'a late message reopened a closed dispute');
    await send(db, disputeEvent(b.payment, 'lost', { dispute: 'dp_2' }));
    no((await state(db, A)).tier !== 0 || (await state(db, A)).log[0].status !== 'refunded', 'a lost dispute left the pack');
  },
  'PS-CAP': async (db, no) => {
    await ready(db, [A, B, C]);
    await db.query('update public.hr_shop_products set cap = 1 where tier = 6');
    const a = await checkout(db, A, 'pack_hearthlord', 9999);
    no((await state(db, B)).products.find((p) => p.id === 'pack_hearthlord').why, 'an unpaid checkout holds the last place');
    await buy(db, B, 'pack_hearthlord');
    const v = await send(db, paidEvent(a.order).body);
    no(await one(db, "select count(*)::int from public.maintenance_alerts where source = 'shop'") !== 1, 'money that bought nothing raised no alert');
    no(v.outcome !== 'sold_out' || (await state(db, A)).tier !== 0, 'the pack sold past its cap: ' + JSON.stringify(v));
    no((await state(db, C)).products.find((p) => p.id === 'pack_hearthlord').why !== 'sold_out', 'the page still offers it');
    await db.query("update public.hr_shop_rule set packs_end_at = now() - interval '1 minute'");
    no((await checkout(db, C, 'pack_ember', 1999)).error !== 'ended' || (await checkout(db, C, 'game', 1499)).ok !== true, 'the packs did not end, or the game did');
  },
  'PS-DAYS': async (db, no) => {
    await ready(db);
    await hero(db, A, 1, 'Shoppertwo');
    no((await start(db, A)).error !== 'no_premium_days', 'days nobody bought were started');
    await buy(db, A, 'pack_torch');
    no(await one(db, 'select public.hr_premium_active($1::uuid, 0, now())', [A]), 'Premium ran before it was started');
    const k = key();
    const v = await start(db, A, 0, k);
    const until = Date.parse((v.shop || {}).premium?.until || 0);
    /* 60 left is two blocks, so 30 start */
    no(Math.abs(until - Date.now() - 30 * 864e5) > 6e5 || v.shop.premium.days !== 30 || !v.state || !v.premium || v.premium.active !== true, 'the start answered ' + JSON.stringify({ e: v.error || v.thrown, s: v.shop && v.shop.premium, p: v.premium }));
    no(await one(db, 'select public.hr_premium_active($1::uuid, 1, now())', [A]) !== true, 'the other hero is not Premium');
    await start(db, A, 0, k);
    no((await state(db, A)).premium.days !== 30, 'one key started days twice');
    await db.query("update public.hr_flags set enabled = true where key = 'beta_premium'");
    no((await start(db, A)).error !== 'premium_free_now' || (await state(db, A)).premium.days !== 30, 'days were spent while Premium is free');
    await buy(db, A, 'premium_30'); await buy(db, A, 'premium_30');
    no((await state(db, A)).premium.days !== 90, 'Premium cannot be bought twice');
  },
  'PS-SHOW': async (db, no) => {
    await ready(db, [A, B]);
    await buy(db, A, 'game');
    no((await show(db, A, 0, 'title', true)).error !== 'not_a_founder', 'the game alone gave a founder title');
    await buy(db, A, 'pack_ember');
    await db.query("insert into public.player_titles (user_id, slot, title_id, worn, paid) values ($1, 0, 'wolfer', true, 0)", [A]);
    const v = await show(db, A, 0, 'title', true);
    no(v.titles?.founder !== 'the Founder' || v.titles.worn || await one(db, 'select public.hr_title_of($1::uuid, 0)', [A]) !== 'the Founder', 'the founder title is not the one worn: ' + JSON.stringify(v.titles || v).slice(0, 160));
    await as(db, A, 'select public.hr_title_wear(0, $1, $2::uuid)', ['wolfer', key()]);
    no(await one(db, 'select public.hr_title_of($1::uuid, 0)', [A]) === 'the Founder' || (await state(db, A)).title_slots.length, 'an earned title did not take its place back');
    const stone = async () => (await as(db, B, 'select public.hr_shop_stone()', [])).names;
    no((await stone()).length, 'a name is on the Stone nobody put there');
    await show(db, A, 0, 'stone', true);
    no(!same(await stone(), [{ name: 'Shoppera', tier: 2 }]), 'the Stone reads ' + JSON.stringify(await stone()));
    await show(db, A, 0, 'stone', false);
    no((await stone()).length, 'the name did not come off the Stone');
  },
  'PS-DOOR': async (db, no) => {
    await ready(db, [A]);
    await db.query("update public.hr_flags set enabled = false where key = 'closed_mode'");
    await db.query('delete from public.hr_access_allowlist where user_id = $1', [A]);
    await db.exec('savepoint d'); let threw = false;
    try { await db.query('select public.hr_shop_open_door()'); } catch { threw = true; }
    await db.exec('rollback to savepoint d');
    no(!threw, 'the door opened before the game could be bought');
    await db.exec(pretendVault(true));
    await db.query("select public.hr_shop_set_mode('live')"); await scope(db, 'everyone');
    /* one that was here buys before the door opens */
    const early = await checkout(db, A, 'game', 1499), paid = paidEvent(early.order, { live: true });
    await send(db, paid.body);
    await db.query('alter table auth.users add column if not exists created_at timestamptz default now()');   // the platform's own column, which the replay's stand-in leaves out
    /* WHO PLAYS FREE IS ONE DATE: unset, the door does not open; an account made at it or after it buys the game */
    const refused = async (sql) => { await db.exec('savepoint f'); let bad = false; try { await db.query(sql); } catch { bad = true; } await db.exec('rollback to savepoint f'); return bad; };
    no(!await refused('select public.hr_shop_open_door()'), 'the door opened with no date for who plays free');
    no(!await refused("update public.hr_shop_rule set free_before = '2026-12-20'"), 'a date that shuts out the first testers was taken');
    await db.query("update public.hr_shop_rule set free_before = '2027-01-25'");
    await db.query("update auth.users set created_at = '2027-01-24'");
    await db.query("insert into auth.users (id, created_at) values ($1, '2027-01-25')", [C]);
    await db.query('select public.hr_shop_open_door()');
    no(await one(db, 'select count(*)::int from public.hr_shop_entry where user_id = $1', [C]) !== 0, 'an account made on the date plays free');
    await db.query("insert into public.hr_access_allowlist (user_id, note) values ($1, 'PS-DOOR')", [C]);
    no(await one(db, 'select public.hr_admitted($1)', [C]) !== false, 'the closed game\'s list lets an account in without the game');
    await send(db, refundEvent(paid.payment, 1499, { live: true }));
    await db.exec('savepoint t'); let back = false;
    try { await db.query("select public.hr_shop_set_mode('test')"); } catch { back = true; }
    await db.exec('rollback to savepoint t');
    no(!back, 'test mode behind an open door would lock out everyone who paid');
    no(await one(db, 'select count(*)::int from auth.users u where u.id <> $1 and not exists (select 1 from public.hr_shop_entry e where e.user_id = u.id)', [C]) !== 0, 'an account that was here is asked to buy');
    const go = (uid, rpc) => as(db, uid, 'select public.hr_access_check()::text', [], { path: '/rest/v1/rpc/' + rpc });
    no((await go(A, 'hr_load'))?.thrown || (await state(db, A)).must_buy, 'a tester is locked out');
    await db.query('insert into auth.users (id) values ($1)', [B]);
    no(!/hr_unpaid/.test((await go(B, 'hr_load')).thrown || ''), 'a new account plays without the game');
    no(!/hr_unpaid/.test((await as(db, B, 'select public.hr_load(0)', [], { path: '/rest/v1/rpc/hr_load' }) || {}).thrown || ''), 'a new account loads a hero without the game');
    const st = await as(db, B, 'select public.hr_shop_state()', [], { path: '/rest/v1/rpc/hr_shop_state' });
    no(!st.shop || st.shop.must_buy !== true || st.shop.open !== true, 'a new account cannot reach the shop: ' + JSON.stringify(st).slice(0, 160));
    no((await as(db, B, "select public.hr_shop_checkout('premium_30', 599, true, $1::uuid)", [key()], { path: '/rest/v1/rpc/hr_shop_checkout' })).error !== 'not_on_sale', 'Premium was sold to an account without the game');
    const v = await as(db, B, "select public.hr_shop_checkout('game', 1499, true, $1::uuid)", [key()], { path: '/rest/v1/rpc/hr_shop_checkout' });
    const { body, payment } = paidEvent(v.order, { live: true });
    await send(db, body);
    no((await go(B, 'hr_load'))?.thrown, 'the game is paid for and the door stayed shut');
    await send(db, refundEvent(payment, 1499, { live: true }));
    no(!/hr_unpaid/.test((await go(B, 'hr_load')).thrown || ''), 'the game was refunded and the door stayed open');
  },
  'PS-LIVE': async (db, no) => {
    await ready(db);
    await buy(db, A, 'pack_forge');
    await db.query("select public.hr_shop_set_mode('live')");
    no((await state(db, A)).tier !== 0 || (await owned(db, A)).includes('barrow_king'), 'pretend money still buys after going live');
    no((await checkout(db, A, 'game', 1499)).ok !== true, 'the account cannot buy for real');
  },
  'PS-USED': async (db, no) => {
    /* Premium used before a refund or a dispute is not given a second time (security review, 2026-12-24) */
    await ready(db);
    const pass = (n) => db.query("update public.account_shop set premium_until = premium_until - make_interval(days => $1) where user_id = $2", [n, A]);
    let b = await buy(db, A, 'game');
    await start(db, A); await pass(13);
    await send(db, refundEvent(b.payment, 1499));
    let st = await state(db, A);
    no(st.premium.until || st.premium.days !== 0 || st.premium.used !== 13, 'after the refund: ' + JSON.stringify(st.premium));
    b = await buy(db, A, 'game');
    no((await state(db, A)).premium.days !== 17, 'the used days came back with the next purchase: ' + JSON.stringify((await state(db, A)).premium));
    await start(db, A); await pass(16);
    await send(db, disputeEvent(b.payment, 'needs_response', { dispute: 'dp_u' }));
    await send(db, disputeEvent(b.payment, 'won', { dispute: 'dp_u' }));
    no((await state(db, A)).premium.days !== 1, 'a won dispute gave used days back: ' + JSON.stringify((await state(db, A)).premium));
  },
  'PS-REJOIN': async (db, no) => {
    /* an upgrade already paid is never sold again: its base refunded and bought again takes it back */
    await ready(db);
    const base = await buy(db, A, 'game');
    await buy(db, A, 'pack_ember');
    await send(db, refundEvent(base.payment, 1499));
    no((await state(db, A)).tier !== 0, 'the pack stands on no base');
    await buy(db, A, 'game');
    no((await state(db, A)).tier !== 2 || (await q(db, 'select * from public.hr_shop_attention()')).length, 'the paid upgrade did not come back with its base');
  },
  'PS-BANK': async (db, no) => {
    await ready(db);
    /* the price without its tax is the whole refund; another currency's number is not */
    let b = await buy(db, A, 'pack_torch');
    await db.query("insert into public.player_outfits (user_id, slot, outfit_id) values ($1, 0, 'pyre_sworn') on conflict (user_id, slot) do update set outfit_id = excluded.outfit_id", [A]);
    await send(db, refundEvent(b.payment, 3209, { part: 2999 }).replace('"currency":"usd"', '"currency":"jpy"'));
    no((await state(db, A)).tier !== 3, 'yen were read as cents');
    await send(db, refundEvent(b.payment, 3209, { part: 2999 }));
    no((await state(db, A)).tier !== 0, 'the price came back without its tax and the pack stayed');
    no(await one(db, 'select outfit_id from public.player_outfits where user_id = $1 and slot = 0', [A]) !== null, 'a hero still wears a look that was given back');
    /* an inquiry that becomes a dispute says so in an update */
    b = await buy(db, A, 'pack_torch');
    for (const type of ['updated', 'funds_withdrawn']) {
      await db.exec('savepoint w');
      await send(db, disputeEvent(b.payment, 'warning_needs_response', { dispute: 'dp_w' }));
      await send(db, disputeEvent(b.payment, 'needs_response', { dispute: 'dp_w' }).replace('dispute.created', 'dispute.' + type));
      no((await state(db, A)).tier !== 0, 'an inquiry became a dispute (' + type + ') and the pack stayed');
      await db.exec('rollback to savepoint w');
    }
    /* a second payment of one order names the payment to give back */
    const twice = paidEvent(b.order);
    await send(db, twice.body);
    no((await q(db, 'select * from public.hr_shop_attention()'))[0]?.give_back_ref !== twice.payment, 'the second payment is not named');
    await send(db, refundEvent(twice.payment, 2999));
    no((await state(db, A)).tier !== 3 || (await q(db, 'select * from public.hr_shop_attention()')).length, 'giving the second payment back took the pack, or left it listed');
    /* another charge on the same payment account, a day old: no more asking */
    no((await send(db, refundEvent('pi_elsewhere', 500, { at: Date.now() - 2 * 864e5 }))).outcome !== 'not_an_order', 'a payment that is not the shop\'s is refused for ever');
    /* a wrong amount is in the player's own log */
    const v = await checkout(db, A, 'look_grave_warden', 399);
    await send(db, paidEvent({ ...v.order, cents: 299 }).body);
    no(!(await state(db, A)).log.some((r) => r.status === 'unusable'), 'money that did not match is not in the log');
  },
  'PS-ODD': async (db, no) => {
    /* a signed message jsonb cannot hold as it is still lands; an unsigned one is never parsed */
    await ready(db);
    const v = await checkout(db, A, 'game', 1499);
    const body = paidEvent(v.order).body.replace('"object":"event"', '"object":"event","name":"a\\u0000b\\ud83d \\\\u0000"');
    no((await send(db, body)).outcome !== 'paid', 'a payment with a broken name in it was refused');
    no((await send(db, '{', 't=1,v1=' + 'a'.repeat(64))).error !== 'bad_signature', 'an unsigned body was parsed first');
    no((await send(db, 'x'.repeat(65537))).error !== 'bad_message', 'a body past the cap was read');
  },
  'PS-CROWNS': async (db, no) => {
    /* a look kept by a payment is never sold for Crowns too */
    await ready(db);
    await buy(db, A, 'look_grave_warden');
    await db.query("update public.hr_feature_switches set scope = 'everyone' where switch_id = 'crowns'");
    await db.query("insert into public.account_crowns (user_id, balance) values ($1, 5000) on conflict (user_id) do update set balance = 5000", [A]);
    const at = (await q(db, "select item, crowns::int as crowns from public.hr_crown_store_offers() where look = 'grave_warden'"))[0];
    const v = await as(db, A, 'select public.hr_crown_store_buy(0, $1, $2, $3::uuid)', [at.item, at.crowns, key()]);
    no(v.error !== 'owned' || await one(db, 'select balance::int from public.account_crowns where user_id = $1', [A]) !== 5000, 'it was sold again for Crowns: ' + (v.error || v.thrown));
    no(!(await one(db, 'select public.hr_crowns_view($1::uuid, 0)', [A])).owned.includes('grave_warden'), 'the Crowns store shows it unowned');
    no((await one(db, "select public.hr_validate_display_name('Ana the Hearthlord')")).reason !== 'reserved', 'a hero can be named after a founder title');
  },
  'PS-GONE': async (db, no) => {
    await ready(db);
    const b = await buy(db, A, 'pack_torch');
    const stand = key();
    await db.query("insert into public.hr_account_deletions (user_id, stand_in, requested_at, purge_at) values ($1, $2, now() - interval '40 days', now() - interval '1 day')", [A, stand]);
    let v = {};
    for (let n = 0; n < 5 && v.status !== 'purged'; n++) { v = await one(db, 'select public.hr_account_purge($1::uuid)', [A]); if (v.status !== 'more') break; }
    no(await one(db, 'select count(*)::int from auth.users where id = $1', [A]) !== 0, 'HARNESS: the purge answered ' + JSON.stringify(v));
    const row = (await q(db, 'select user_id, cents, status from public.shop_orders where id = $1', [b.order.id]))[0];
    no(!row || row.user_id !== stand || row.cents !== 2999, 'the payment record is gone or still names them: ' + JSON.stringify(row));
    no((await send(db, refundEvent(b.payment, 2999))).outcome !== 'refunded', 'a refund after the account was deleted did not land');
  },
};

/* [name, function, [find, replace], the arm it must turn red] */
const MUTANTS = [
  ['any signature passes', 'hr_shop_signed', ['then return true; end if;\n  end loop;\n  return false;', 'then return true; end if;\n  end loop;\n  return true;'], 'PS-FORGE'],
  ['an old signature passes', 'hr_shop_signed', ['> 300', '> 300000'], 'PS-FORGE'],
  ['the amount is not checked', 'hr_shop_event', ["coalesce(v_obj->>'amount_subtotal', '') <> v_o.cents::text", 'false'], 'PS-FORGE'],
  ['a discount is not checked', 'hr_shop_event', ["(v_obj->>'amount_total')::int < v_o.cents\n       or coalesce(v_obj #>> '{total_details,amount_discount}', '0') <> '0'", 'false'], 'PS-FORGE'],
  ['the mode is not checked', 'hr_shop_event', ["(v_o.mode = 'live') <> v_live", 'false'], 'PS-FORGE'],
  ['a message counts twice', 'hr_shop_event', ["if not found then return jsonb_build_object('ok', true, 'outcome', 'repeat'); end if;", ''], 'PS-PAID'],
  ['a second full purchase is granted', 'hr_shop_event', ['if coalesce(v_tier, 0) <> v_o.from_tier then', 'if false then'], 'PS-TWICE'],
  ['the cap is not checked on payment', 'hr_shop_event', ['if v_n >= v_cap', 'if false'], 'PS-CAP'],
  ['the price sent is charged', 'hr_shop_checkout', ['if v_o.cents is distinct from p_price_seen then', 'if false then'], 'PS-CLIENT'],
  ['terms need no agreement', 'hr_shop_checkout', ['if p_agree is distinct from true then', 'if false then'], 'PS-CLIENT'],
  ['pretend money buys on an open shop', 'hr_shop_open_to', ["= 'accounts')", "<> '')"], 'PS-OFF'],
  ['an upgrade counts without its base', 'hr_shop_recompute', ['and s.from_tier = v_tier', 'and s.from_tier >= v_tier'], 'PS-UPGRADE'],
  ['started days survive a refund', 'hr_shop_recompute', ['when v_short > 0 and premium_until > now()', 'when false'], 'PS-REFUND'],
  ['pretend purchases survive going live', 'hr_shop_recompute', ["and s.mode = v_mode and s.kind = 'tier' and s.from_tier", "and s.kind = 'tier' and s.from_tier"], 'PS-LIVE'],
  ['the door asks everyone', 'hr_shop_open_door', ["insert into public.hr_shop_entry (user_id, reason) select u.id, 'tester' from auth.users u\n", "insert into public.hr_shop_entry (user_id, reason) select u.id, 'tester' from (select * from auth.users where false) u\n"], 'PS-DOOR'],
  ['every account plays free', 'hr_shop_open_door', ['or u.created_at < v_before', 'or true'], 'PS-DOOR'],
  ['the door opens with no date', 'hr_shop_open_door', ['if v_before is null', 'if false'], 'PS-DOOR'],
  ['used days come back', 'hr_shop_recompute', ['least(v_short, v_left)', 'v_short'], 'PS-USED'],
  ['one that bought early is locked out by its refund', 'hr_shop_open_door', ["do update set reason = 'tester'", 'do nothing'], 'PS-DOOR'],
  ['a refund without its tax is a part', 'hr_shop_event', ['or (v_n >= v_o.cents', 'or (false'], 'PS-BANK'],
  ['a refund is counted in any currency', 'hr_shop_event', ["and lower(coalesce(v_obj->>'currency', '')) = 'usd'", ''], 'PS-BANK'],
  ['an inquiry that became a dispute is ignored', 'hr_shop_event', ["elsif v_type in ('charge.dispute.created', 'charge.dispute.updated', 'charge.dispute.funds_withdrawn') then", "elsif v_type = 'charge.dispute.created' then"], 'PS-BANK'],
  ['a look given back stays on', 'hr_shop_recompute', ['if cardinality(v_lost) > 0', 'if false'], 'PS-BANK'],
  ['an open checkout holds a place', 'hr_shop_offers', ["and s.status in ('paid', 'disputed')", "and s.status in ('paid', 'disputed', 'open')"], 'PS-CAP'],
  ['Crowns buy a look twice', 'hr_crown_store_buy', ['or public.hr_shop_keeps(v_uid, v_o.look)', ''], 'PS-CROWNS'],
  ['the closed game\'s list is a way in', 'hr_admitted', ['or exists (select 1 from public.hr_gm_accounts g where g.user_id = p_user)', 'or exists (select 1 from public.hr_access_allowlist a where a.user_id = p_user)'], 'PS-DOOR'],
  ['the door asks nobody', 'hr_admitted', ["where f.key = 'paid_door'), false)", "where f.key = 'no_door'), false)"], 'PS-DOOR'],
];

async function run(db, name) {
  const red = [];
  try { await inTx(db, () => ARMS[name](db, (bad, why) => { if (bad) red.push(`${name} ${why}`); })); }
  catch (e) { red.push(`${name} threw: ${String(e.message).split('\n')[0]}`); }
  return red;
}

async function main() {
  const only = process.argv.find((a) => a.startsWith('--only='));
  const names = only ? only.slice(7).split(',') : Object.keys(ARMS);
  const { db } = await bootReplay();
  try {
    if (process.argv.includes('--mutate')) {
      let escaped = 0;
      for (const [name, fn, [find, put], arm] of MUTANTS) {
        const def = await one(db, "select pg_get_functiondef(p.oid) from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = $1", [fn]);
        if (!def || def.split(find).length !== 2) { console.error(`HARNESS: mutant "${name}" has no single anchor in ${fn}`); return 2; }
        await db.exec(def.replace(find, () => put));
        const red = await run(db, arm);
        await db.exec(def);
        if (red.length) console.log(`  bites   ${name} -> ${red[0].slice(0, 140)}`);
        else { escaped++; console.error(`  ESCAPED ${name} (${arm} stayed green)`); }
      }
      console.log(`paid-shop --mutate: ${MUTANTS.length - escaped} of ${MUTANTS.length} mutants bite`);
      return escaped ? 1 : 0;
    }
    let bad = 0;
    for (const name of names) {
      const red = await run(db, name);
      bad += red.length;
      if (red.length) for (const r of red) console.error('  ✗ ' + r); else console.log('  ✓ ' + name);
    }
    console.log(bad ? `paid-shop: ${bad} red` : `paid-shop: green, ${names.length} arms, ${SHOP_TIERS.length} tiers`);
    return bad ? 1 : 0;
  } finally { await db.close(); }
}
if (isMain(import.meta.url)) process.exit(await main().catch((e) => { console.error('HARNESS: ' + (e && e.stack || e)); return 2; }));
