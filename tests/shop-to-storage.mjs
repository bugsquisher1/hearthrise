#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/shop-to-storage.mjs — A SHOP PURCHASE AND A SALE BOUGHT BACK, WITH NO SPACE IN THE BAG (supabase/migrations/2346-shop-to-storage.sql,
//   docs/design/redesign/13-security-list.md S-344; the owner, 2026-12-24: "just send it to storage if there's no room").
//
//   node tests/shop-to-storage.mjs             the guard
//   node tests/shop-to-storage.mjs --selftest  every planted fault must be CAUGHT
//
// ci-step: economy-selftests-2 | Shop and Buy Back - what a full bag can't hold goes to Storage, once and at the same price
// ci-run: node tests/shop-to-storage.mjs
// ci-run: node tools/mutant-gate.mjs node tests/shop-to-storage.mjs --selftest
//
// The real chain on PGlite and the real edge verb (hr-accrue/shop-buy.js) as the engine. One hero, its bag at its size.
//   ST-BAG      a kind the bag holds, or a free space: the bag takes it, nothing is `stored`, one journal row
//   ST-STORE    no space: all of it is in Storage, the bag as it was, the price paid once, the journal says `to: storage`, the count is in the day's items
//   ST-FULL     Storage full too: bag_and_storage_full, nothing paid, nothing moved
//   ST-REPLAY   the same key again: nothing more in Storage, nothing more paid
//   ST-POOR     the purse can't pay: Storage and its journal are as they were
//   ST-LIMIT    the day's item limit holds for what goes to Storage
//   ST-CLAMP    hr_apply's own refusals hold for Storage's part: 1,000,001 of an item, 201 kinds, a hearthfind trophy
//   ST-BACK     a sale bought back goes to Storage at its own price, once, and leaves the list; refused with both full, the line still there
//   ST-OTHER    every other delta past the bag's size is refused bank_full, as before
// mutant-anchors: supabase/migrations/2346-shop-to-storage.sql
// Exit: 0 green (--selftest: every fault caught) · 1 red · 2 harness.
// ════════════════════════════════════════════════════════════════════════
import { bootReplay } from './schema-replay.mjs';
import * as SHOP from '../supabase/functions/hr-accrue/shop-buy.js';

const APPLY = 'public.hr_apply(uuid,integer,bigint,uuid,jsonb)';
/* planted in the installed body: the file's own pin would refuse an edited one before any rule was played */
const M = {
  bag_too: { arm: 'ST-STORE', why: 'the goods land in Storage and in the bag', find: "        p_delta := jsonb_set(p_delta, '{items}', v_room->'bag');\n", repl: '' },
  not_named: { arm: 'ST-BACK', why: 'a sale bought back is left out', find: "'^(shop_buy|store_buyback):'", repl: "'^(shop_buy):'" },
  any_delta: { arm: 'ST-OTHER', why: 'any delta passes the bag\'s size', find: "v_this_intent ~ '^(shop_buy|store_buyback):' and", repl: '' },
  vanish: { arm: 'ST-FULL', why: 'with both full the goods are paid for and vanish', find: "      if v_room is null then perform public.hr_reject('bag_and_storage_full', jsonb_build_object('cap', v_st.bank_cap)); end if;\n", repl: "      if v_room is null then v_room := '{\"bag\": {}, \"storage\": {}}'; p_delta := jsonb_set(p_delta, '{items}', '{}'); end if;\n" },
  no_limit: { arm: 'ST-LIMIT', why: 'a refusal of Storage\'s part is not heard', find: "        if v_land is not null then perform public.hr_reject(v_land->>'error', v_land - 'ok' - 'error'); end if;\n", repl: '' },
  no_clamp: { arm: 'ST-CLAMP a million', why: 'any count of an item passes through Storage', find: "t.value::bigint > c_max_item_delta) then\n          perform", repl: 'false) then\n          perform' },
  no_kinds: { arm: 'ST-CLAMP 201', why: 'any number of kinds passes through Storage', find: "      if (select count(*) from jsonb_object_keys(p_delta->'items')) > c_max_item_kinds then perform public.hr_reject('too_many_item_kinds'); end if;\n      v_room", repl: '      v_room' },
  trophy: { arm: 'ST-CLAMP a trophy', why: 'a trophy is minted through Storage', find: "where v_room->'storage' ? h.item_id)", repl: 'where false)' },
  unsaid: { arm: 'ST-STORE', why: 'the answer never says where they went', find: "      v_out := v_out || jsonb_build_object('stored', v_room->'storage');\n", repl: '      null;\n' },
};
const J = JSON.stringify, uuid = () => crypto.randomUUID();
const problems = [];
const ok = (c, m) => { if (!c) problems.push(m); };

async function run(id) {
  problems.length = 0;
  const { db } = await bootReplay({});
  const q = async (s, p) => (await db.query(s, p)).rows, val = async (s, p) => Object.values((await q(s, p))[0] || {})[0];
  if (id) {
    const def = String(await val('select pg_get_functiondef($1::regprocedure)', [APPLY])).replace(/\r/g, '');
    if (def.split(M[id].find).length !== 2) throw new Error('anchor not found once: ' + id);
    await db.exec(def.replace(M[id].find, () => M[id].repl));
  }
  const U = uuid(), as = () => q("select set_config('request.jwt.claim.sub', $1, false)", [U]);
  await q('insert into auth.users (id) values ($1)', [U]);
  await q("insert into public.hr_access_allowlist (user_id, note) values ($1, 'shop-to-storage test')", [U]);
  await as();
  const made = await val('select public.hr_create_character(0)');
  ok(made && (made.ok === true || made.created === true), 'setup: ' + J(made).slice(0, 200));
  /* each statement as the engine's role, as the edge function sends it */
  const exec = async (sql, params) => { await db.exec('set role hr_engine'); try { return (await db.query(sql, params)).rows; } finally { await db.exec('reset role'); } };
  const OFFER = 'supply.hunter_necklace', ITEM = 'hunter_necklace', UNIT = SHOP.resolveOffer(OFFER).offer.gold;
  const buy = async (qty, key) => { await q('delete from public.hr_rate_counters where user_id = $1', [U]); return (await SHOP.runShopBuy({ exec, user: U, slot: 0, intentId: key || uuid(), offer: OFFER, qty })).body; };
  const apply = async (delta) => { const ver = await val('select version::text from public.player_state where user_id = $1 and slot = 0', [U]);
    return (await exec('select public.hr_apply($1::uuid, 0, $2::bigint, $3::uuid, $4::text::jsonb) as res', [U, ver, uuid(), J(delta)]))[0].res; };
  const bag = async (i) => Number(await val('select coalesce(sum(qty), 0)::text from public.player_inventory where user_id = $1 and item_id = $2', [U, i]));
  const store = async (i) => Number(await val('select coalesce(sum(qty), 0)::text from public.account_bank where user_id = $1 and item_id = $2', [U, i]));
  const gold = async () => Number(await val('select public.hr_purse_of($1)::text', [U])), setGold = (n) => q('update public.account_wallet set gold = $2 where user_id = $1', [U, n]);
  const stacks = async () => Number(await val('select count(*)::text from public.player_inventory where user_id = $1 and slot = 0', [U]));
  const size = async (free) => q('update public.player_state set bank_cap = $2 where user_id = $1 and slot = 0', [U, await stacks() + free]);
  const rows = async () => q("select intent, item_id i, qty::int n, qty_in::int got, gold::int g, meta from public.player_ledger where user_id = $1 and kind = 'shop' order by id", [U]);
  const both = async () => J([await gold(), await q('select item_id, qty::text from public.player_inventory where user_id = $1 order by 1', [U]), await q('select item_id, qty::text from public.account_bank where user_id = $1 order by 1', [U]), (await rows()).length]);
  /* Storage with `free` spaces left, holding neither kind bought here */
  const fill = async (free) => { await q('delete from public.account_bank where user_id = $1', [U]);
    await q(`insert into public.account_bank (user_id, item_id, qty) select $1, i.item_id, 1 from public.hr_items i where i.item_id <> all ($2) order by i.item_id limit greatest(0, public.hr_storage_room_cap($1) - $3::int)`, [U, [ITEM, SOLD], free]); };
  const SOLD = await val("select i.item_id from public.hr_items i where i.item_id <> $2 and not exists (select 1 from public.hr_chest_keys k where k.item_id = i.item_id) and not exists (select 1 from public.player_inventory p where p.user_id = $1 and p.item_id = i.item_id) order by 1 limit 1", [U, ITEM]);
  await setGold(UNIT * 1000);

  /* ST-BAG */
  await fill(1); await size(1);
  let g = await gold(), n = (await rows()).length, v = await buy(2);
  ok(v.ok === true && !('stored' in v) && await bag(ITEM) === 2 && await gold() === g - 2 * UNIT && (await rows()).length === n + 1, 'ST-BAG a free space answered ' + J(v).slice(0, 200));
  v = await buy(1);
  ok(v.ok === true && !('stored' in v) && await bag(ITEM) === 3 && await store(ITEM) === 0, 'ST-BAG a kind the full bag holds answered ' + J(v).slice(0, 200));

  /* ST-STORE, ST-REPLAY */
  await q('delete from public.player_inventory where user_id = $1 and item_id = $2', [U, ITEM]); await size(0);
  g = await gold(); n = (await rows()).length;
  const key = uuid(), had = await stacks();
  v = await buy(3, key);
  let led = (await rows()).slice(n);
  ok(v.ok === true && J(v.stored) === J({ [ITEM]: 3 }) && v.receipt && v.receipt.gold === -3 * UNIT, 'ST-STORE the purchase answered ' + J({ ok: v.ok, error: v.error, stored: v.stored, receipt: v.receipt }));
  ok(await store(ITEM) === 3 && await bag(ITEM) === 0 && await stacks() === had && await gold() === g - 3 * UNIT, `ST-STORE Storage has ${await store(ITEM)}, the bag ${await bag(ITEM)}, paid ${g - await gold()}`);
  ok(led.length === 2 && led.every((r) => r.intent === `shop_buy:${OFFER}:3`) && led[0].i === ITEM && led[0].n === 3 && led[0].meta.to === 'storage' && led[0].meta.offer === OFFER
    && led.reduce((t, r) => t + r.got, 0) === 3 && led.reduce((t, r) => t + (r.g || 0), 0) === -3 * UNIT, 'ST-STORE the journal wrote ' + J(led).slice(0, 400));
  let was = await both();
  v = await buy(3, key);
  ok(v.ok === true && v.replayed === true && await both() === was, 'ST-REPLAY the same key answered ' + J({ ok: v.ok, error: v.error, replayed: v.replayed }));

  /* ST-FULL */
  await fill(0); was = await both();
  v = await buy(1);
  ok(v.ok === false && v.error === 'bag_and_storage_full' && await both() === was, 'ST-FULL with both full it answered ' + J({ ok: v.ok, error: v.error }));

  /* ST-POOR */
  await fill(5); await setGold(UNIT - 1); was = await both();
  /* the purse is judged by hr_apply itself, after Storage's part is written */
  v = await apply(SHOP.buyDelta(SHOP.resolveOffer(OFFER).offer, 1));
  ok(v.ok === false && v.error === 'insufficient_gold' && await both() === was, 'ST-POOR a purse one gold short answered ' + J(v).slice(0, 160));
  await setGold(UNIT * 1000);

  /* ST-LIMIT: the day's items already counted to one below the limit */
  const cap = Number(await val("select (public.hr_day_budget_check($1, 0, 0, 0, 1000000000000, 0) ->> 'limit')", [U]));
  ok(cap > 0, 'ST-LIMIT setup: the day limit reads ' + cap);
  const used = Number(await val("select coalesce(sum(qty_in), 0)::text from public.player_ledger where user_id = $1 and slot = 0", [U]));
  await q("insert into public.player_ledger (user_id, slot, kind, intent, gold, gold_in, xp_in, qty_in, meta) values ($1, 0, 'admin', 'fixture', 0, 0, 0, $2, '{}')", [U, cap - used - 1]);
  was = await both(); v = await buy(5);
  ok(v.ok === false && v.error === 'daily_budget' && await both() === was, 'ST-LIMIT past the day\'s items it answered ' + J({ ok: v.ok, error: v.error }));
  await q('alter table public.player_ledger disable trigger user'); await q("delete from public.player_ledger where user_id = $1 and intent = 'fixture'", [U]); await q('alter table public.player_ledger enable trigger user');

  /* ST-CLAMP: an engine gone wrong, the Shop's own name on its delta */
  await fill(5);
  const trophy = await val('select item_id from public.hr_hearthfind_items order by 1 limit 1'), many = Object.fromEntries((await q("select i.item_id i from public.hr_items i where not exists (select 1 from public.hr_hearthfind_items h where h.item_id = i.item_id) order by 1 limit 201")).map((r) => [r.i, 1]));
  for (const [what, items, code] of [['a million and one', { [ITEM]: 1000001 }, 'item_clamp'], ['a trophy', { [trophy]: 1 }, 'bad_hearthfind'], ['201 kinds', many, 'too_many_item_kinds']]) {
    /* Storage holds a stack of each of the 201, so only their number can refuse them */
    if (items === many) await q('insert into public.account_bank (user_id, item_id, qty) select $1, k, 1 from unnest($2::text[]) k on conflict do nothing', [U, Object.keys(many)]);
    was = await both();
    v = await apply({ gold: -1, items, journal: { kind: 'shop', intent: 'shop_buy:x:1' } });
    ok(v.ok === false && v.error === code && await both() === was, `ST-CLAMP ${what} answered ` + J({ ok: v.ok, error: v.error }));
  }
  await fill(5);

  /* ST-OTHER */
  was = await both();
  v = await apply({ items: { [ITEM]: 1 }, journal: { kind: 'admin', intent: 'grant' } });
  ok(v.ok === false && v.error === 'bank_full' && await both() === was, 'ST-OTHER another delta past the bag\'s size answered ' + J({ ok: v.ok, error: v.error }));

  /* ST-BACK: a stack sold through the edge's own delta, its space taken since */
  await q('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, $2, 6)', [U, SOLD]);
  v = await apply({ gold: 42, items: { [SOLD]: -6 }, journal: { kind: 'shop', intent: 'vendor_sell:' + SOLD + ':6', meta: { item: SOLD, qty: 6, unit_gold: 7 } } });
  ok(v.ok === true, 'ST-BACK setup: the sale answered ' + J(v).slice(0, 160));
  await size(0); await as();
  const list = async () => (await val('select public.hr_buyback_view()')).sales, line = (await list())[0];
  const back = async (k) => { await q('delete from public.hr_rate_counters where user_id = $1', [U]); return val('select public.hr_store_buyback(0, $1, $2, $3::uuid)', [line.sale, line.item, k || uuid()]); };
  await fill(0); was = await both();
  v = await back();
  ok(v.ok === false && v.error === 'bag_and_storage_full' && await both() === was && (await list()).length === 1, 'ST-BACK with both full it answered ' + J({ ok: v.ok, error: v.error }));
  await fill(1); g = await gold(); const k = uuid();
  v = await back(k);
  ok(v.ok === true && J(v.stored) === J({ [SOLD]: 6 }) && v.sales.length === 0 && await store(SOLD) === 6 && await bag(SOLD) === 0 && await gold() === g - 42, 'ST-BACK it answered ' + J({ ok: v.ok, error: v.error, stored: v.stored, sales: v.sales }) + ', paid ' + (g - await gold()));
  was = await both();
  const again = await back(k), other = await back();
  ok(again.ok === true && again.replayed === true && other.error === 'buyback_gone' && await both() === was, 'ST-BACK again it answered ' + J([again.ok, again.replayed, other.error]));
  await db.close().catch(() => {});
  return problems.slice();
}

try {
  const only = (process.argv.find((a) => a.startsWith('--mutate=')) || '').slice(9), ids = only ? [only] : process.argv.includes('--selftest') ? Object.keys(M) : [];
  if (ids.length) {
    let slipped = 0;
    for (const id of ids) {
      const red = (await run(id)).filter((x) => x.startsWith(M[id].arm));
      if (red.length) console.log(`  CAUGHT  ${id}: ${red[0].slice(0, 200)}`); else { slipped++; console.log(`  SLIPPED ${id}: ${M[id].why}`); }
    }
    console.log(slipped ? `shop-to-storage --selftest: ${slipped} fault(s) SLIPPED` : `shop-to-storage --selftest: all ${ids.length} faults caught`);
    process.exit(slipped ? 1 : 0);
  }
  const red = await run(null);
  if (red.length) { console.log('shop-to-storage: RED\n  ' + red.join('\n  ')); process.exit(1); }
  console.log('shop-to-storage: what a full bag can\'t hold goes to Storage once, at the same price, and only with both full is it refused');
  process.exit(0);
} catch (e) { console.error('shop-to-storage: HARNESS ERROR — ' + e.stack); process.exit(2); }
