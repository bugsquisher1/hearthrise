#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/all-heroes-db.mjs — ALL HEROES' TWO SERVER VERBS: several stacks given at once, and what the Shop bought bought back.
//
//   node tests/all-heroes-db.mjs             the guard
//   node tests/all-heroes-db.mjs --list      the mutation catalogue
//   node tests/all-heroes-db.mjs --selftest  every mutation must be CAUGHT
//   node tests/all-heroes-db.mjs --mutate=<id>
//
// ci-step: economy-selftests-2 | All Heroes — stacks given together, and a sale bought back once at its own price
// ci-run: node tests/all-heroes-db.mjs
// ci-run: node tools/mutant-gate.mjs node tests/all-heroes-db.mjs --selftest
//
// Ships with: supabase/migrations/1991-item-give-many.sql (hr_item_give_many) and 1992-store-buyback.sql (hr_buyback_view, hr_store_buyback, hr_piece_sell).
// Real RPCs on a replayed PGlite chain; two heroes on account A, one on B. A stack's sale is the edge's own delta through hr_apply.
//   M1 a part of one stack and the whole of another land together, two ledger rows each, both versions up one, Storage untouched, the giver's envelope
//   M2 a replayed key moves nothing; under another list it is intent_mismatch      M3 every refusal moves NOTHING, the good lines of the list included
//   M4 a hunting hero, a locked stack and a bag short of room for all of them refuse all
//   B1 a sold stack is listed with its count and price and comes back for exactly that; it leaves the list
//   B2 once: another key, another hero, and a replay give nothing more      B3 older than the hour, or past the last ten: gone
//   B4 short of gold, a full bag, a hunting hero, another account: refused, the line still there
//   B5 a Rare comes back the same row, its reroll count with it, with no seats      B6 the lifetime count of a Signature does not move
//   Z1 the grants; the list's helper is nobody's      Z2 a second apply of both files changes nothing
// ════════════════════════════════════════════════════════════════════════
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { bootReplay, inventory, ROOT } from './schema-replay.mjs';

const GIVE = '1991-item-give-many.sql', BACK = '1992-store-buyback.sql';
const M = {
  give_locked: { mig: GIVE, why: 'a locked stack leaves with the group', find: 'e where public.hr_item_locked(v_uid, p_slot, e ->> \'item\')', repl: 'e where false' },
  give_have: { mig: GIVE, why: 'units made from nothing', find: "where coalesce(pi.qty, 0) < (e ->> 'qty')::bigint order", repl: 'where false order' },
  give_cap: { mig: GIVE, why: 'the taker\'s bag past its size', find: 'if v_stacks + v_n > v_to.bank_cap then', repl: 'if v_stacks > v_to.bank_cap then' },
  give_twice: { mig: GIVE, why: 'an item named twice is given twice', find: "(select count(distinct e ->> 'item') from jsonb_array_elements(p_items) e) <> jsonb_array_length(p_items)", repl: 'false' },
  give_hunt: { mig: GIVE, why: 'a hunting taker is handed supplies', find: "  v_s := public.hr_hunt_lock(v_uid, v_hi);\n  if v_s.id is not null then", repl: "  v_s := public.hr_hunt_lock(v_uid, v_hi);\n  if false then" },
  back_twice: { mig: BACK, why: 'one sale bought back again and again', find: "and not exists (select 1 from led b where b.intent = 'store_buyback:' || n.id || ':' || n.item)", repl: '' },
  back_newer: { mig: BACK, why: 'a sale newer than the caller is bought back, and its marker leaves the hour first', find: 'and l.at <= now()', repl: '' },
  back_marker: { mig: BACK, why: 'a buyback forgotten before its sale is', find: "l.at > now() - 2 * c_keep and l.kind", repl: "(l.gold > 0 or l.at > now()) and l.kind" },
  back_one: { mig: BACK, why: 'a single sale at the wrong price', find: "(l.meta ->> 'qty')::bigint, l.gold, null", repl: "(l.meta ->> 'qty')::bigint, l.gold - 1, null" },
  back_clash: { mig: BACK, why: 'a Rare that is still there answers a raw error', find: 'when unique_violation or foreign_key_violation then', repl: 'when division_by_zero then' },
  back_free: { mig: BACK, why: 'a buyback at one gold', find: "'gold', -(v_line ->> 'gold')::bigint,", repl: "'gold', -1," },
  back_late: { mig: BACK, why: 'no hour', find: "c_keep constant interval := interval '1 hour'", repl: "c_keep constant interval := interval '100 days'" },
  back_all: { mig: BACK, why: 'no ten', find: 'c_most constant int := 10', repl: 'c_most constant int := 1000' },
  back_hunt: { mig: BACK, why: 'a hunt resupplied from the Shop', find: '  if v_hunt.id is not null then', repl: '  if false then' },
  back_rerolls: { mig: BACK, why: 'a sale and a buyback make the next reroll cheap', find: "if coalesce((v_m ->> 'rerolls')::int, 0) > 0 then", repl: 'if false then' },
  back_seats: { mig: BACK, why: 'a sold Rare comes back giveable', find: '      delete from public.trait_piece_seats where piece_id = v_id;\n', repl: '' },
  back_life: { mig: BACK, why: 'a Signature counted twice', find: "if current_setting('hr.buyback', true) = 'on' then return null; end if;", repl: '' },
};
const problems = [];
const ok = (c, m) => { if (!c) problems.push(m); };
const J = (x) => JSON.stringify(x);

async function run(mutate) {
  problems.length = 0;
  const m = mutate ? M[mutate] : null;
  if (mutate && !m) throw Object.assign(new Error('unknown mutation: ' + mutate), { harness: true });
  const { db } = await bootReplay({ patches: m ? new Map([[m.mig, [[m.find, m.repl]]]]) : undefined, upTo: BACK });
  const q = async (s, p) => (await db.query(s, p)).rows, one = async (s, p) => (await q(s, p))[0], val = async (s, p) => Object.values((await one(s, p)) || {})[0];
  const uuid = () => val('select gen_random_uuid()'), as = (u) => q("select set_config('request.jwt.claim.sub', $1, false)", [u]);
  const A = await uuid(), B = await uuid();
  for (const [u, slots] of [[A, [0, 1]], [B, [0]]]) {
    await q('insert into auth.users (id) values ($1)', [u]);
    await q("insert into public.hr_access_allowlist (user_id, note) values ($1, 'all-heroes-db test')", [u]);
    await as(u);
    for (const s of slots) { const v = await val('select public.hr_create_character($1)', [s]); ok(v && (v.ok === true || v.created === true), 'setup: hero ' + s + ' ' + J(v)); }
  }
  const [X, Y, Z] = (await q("select item_id i from public.hr_items where item_id ~ '^[a-z0-9_]+$' and item_id not in (select item_id from public.player_inventory where user_id = $1) order by 1 limit 3", [A])).map((r) => r.i);
  const put = (slot, item, n) => q('insert into public.player_inventory as p (user_id, slot, item_id, qty) values ($1, $2, $3, $4) on conflict (user_id, slot, item_id) do update set qty = $4', [A, slot, item, n]);
  const bags = async () => J(await q('select user_id u, slot, item_id i, qty::text n from public.player_inventory order by 1, 2, 3'));
  const has = async (slot, item) => Number(await val('select coalesce(sum(qty), 0)::text from public.player_inventory where user_id = $1 and slot = $2 and item_id = $3', [A, slot, item]));
  const gold = async (u = A) => Number(await val('select gold::text from public.account_wallet where user_id = $1', [u]));
  const ver = async (slot, u = A) => Number(await val('select version::text from public.player_state where user_id = $1 and slot = $2', [u, slot]));
  const give = async (from, to, items, key) => { await as(A); return val('select public.hr_item_give_many($1, $2, $3::jsonb, $4::uuid)', [from, to, J(items), key || await uuid()]); };
  const hunt = async (slot, go) => { const i = await uuid(); await q("insert into public.hunt_instances (id, hunt_id) values ($1, 'mill_cellar')", [i]);
    await q("insert into public.hunt_sessions (user_id, slot, hunt_id, hunt_from, settled_to, next_swing_at, instance_id) values ($1, $2, 'mill_cellar', now(), now(), now(), $3)", [A, slot, i]);
    await go(); await q('delete from public.hunt_sessions where instance_id = $1', [i]); await q('delete from public.hunt_instances where id = $1', [i]); };
  await put(0, X, 10); await put(0, Y, 5); await put(0, Z, 3);

  /* ── the give ── */
  const v0 = await ver(0), v1 = await ver(1), key = await uuid(), list = [{ item: X, qty: 4 }, { item: Y, qty: 5 }];
  let l0 = await val('select coalesce(max(id), 0)::text from public.player_ledger');
  let v = await give(0, 1, list, key);
  const env = Object.keys(await val('select public.hr_state_of($1, 0)', [A]));
  ok(v && v.ok === true && v.count === 2 && env.every((k) => k in v) && Number(v.version) === v0 + 1, 'M1: the give answered ' + J(v).slice(0, 200));
  ok(await has(0, X) === 6 && await has(0, Y) === 0 && await has(1, X) === 4 && await has(1, Y) === 5, 'M1: the bags are not as given');
  ok(await ver(0) === v0 + 1 && await ver(1) === v1 + 1, 'M1: the versions did not each move one');
  const led = await q('select slot, intent, item_id i, qty::text n from public.player_ledger where id > $1 order by id', [l0]);
  ok(led.length === 4 && led.filter((r) => r.intent === 'bank_give' && r.slot === 0).length === 2 && led.reduce((n, r) => n + Number(r.n), 0) === 0, 'M1: the journal wrote ' + J(led));
  let was = await bags();
  v = await give(0, 1, list, key);
  ok(v && v.replayed === true && await bags() === was, 'M2: a replay answered ' + J(v).slice(0, 160));
  v = await give(0, 1, [{ item: X, qty: 1 }], key);
  ok(v && v.error === 'intent_mismatch', 'M2: the key under another list answered ' + J(v).slice(0, 160));
  const good = { item: X, qty: 1 };
  for (const [items, code, from = 0, to = 1] of [[[good, { item: Z, qty: 4 }], 'insufficient_item'], [[good, { item: 'no_such_item_zz', qty: 1 }], 'unknown_item'], [[good, good], 'bad_items'], [[good, { item: Z, qty: 0 }], 'bad_items'],
    [[good, { item: Z, qty: 1.5 }], 'bad_items'], [[good, { item: Z, qty: '1' }], 'bad_items'], [[], 'bad_items'], [{}, 'bad_items'], [[good, { item: Z, qty: 1, to: 3 }], 'bad_items'], [[good, { item: Z, qty: 1000001 }], 'qty_clamp'],
    [[good], 'same_hero', 0, 0], [[good], 'no_target', 0, 2], [[good], 'bad_slot', 0, 6]]) {
    v = await give(from, to, items);
    ok(v && v.error === code, `M3: ${J(items)} answered ${J(v)} (wanted ${code})`);
    if (await bags() !== was) { ok(false, `M3: ${J(items)} moved something`); was = await bags(); }
  }
  for (const s of [0, 1]) await hunt(s, async () => { v = await give(0, 1, [good]); ok(v && v.error === 'hunt_open' && v.slot === s, `M4: hero ${s} hunting answered ${J(v)}`); });
  await as(A); v = await val('select public.hr_item_lock($1, $2, true, gen_random_uuid())', [0, Z]);
  v = await give(0, 1, [good, { item: Z, qty: 1 }]);
  ok(v && v.error === 'item_locked' && v.item_id === Z, 'M4: a locked stack answered ' + J(v));
  await val('select public.hr_item_lock($1, $2, false, gen_random_uuid())', [0, Z]);
  ok(await bags() === was, 'M4: a refused give moved something');
  await q('delete from public.player_inventory where user_id = $1 and slot = 1 and item_id = $2', [A, X]);
  was = await bags();
  const cap = await val('select bank_cap from public.player_state where user_id = $1 and slot = 1', [A]), held = Number(await val('select count(*)::text from public.player_inventory where user_id = $1 and slot = 1', [A]));
  const size = (n) => q('update public.player_state set bank_cap = $2 where user_id = $1 and slot = 1', [A, n]);
  await size(held + 1);
  v = await give(0, 1, [good, { item: Z, qty: 1 }]);
  ok(v && v.error === 'bag_full' && await bags() === was, 'M4: two new stacks into one free space answered ' + J(v));
  await size(cap);

  /* ── the buyback ── */
  const setGold = (n) => q('update public.account_wallet set gold = $2 where user_id = $1', [A, n]);
  await setGold(1000);
  const sell = async (slot, lines) => { const total = lines.reduce((n, l) => n + l[1] * l[2], 0);
    const r = await val('select public.hr_apply($1, $2, $3, gen_random_uuid(), $4::jsonb)', [A, slot, await ver(slot), J({ gold: total, items: Object.fromEntries(lines.map((l) => [l[0], -l[1]])),
      journal: { kind: 'shop', intent: 'vendor_sell_many:' + lines.length + ':0123456789abcdef', meta: { lines: Object.fromEntries(lines.map((l) => [l[0], [l[1], l[2]]])) } } })]);
    ok(r && r.ok === true, 'setup: the sale answered ' + J(r).slice(0, 200)); };
  const sales = async (u = A) => { await as(u); return (await val('select public.hr_buyback_view()')).sales; };
  const back = async (slot, r, k, u = A) => { await as(u); return val('select public.hr_store_buyback($1, $2, $3, $4::uuid)', [slot, r.sale, r.item, k || await uuid()]); };
  await put(0, X, 6); await put(0, Z, 3);
  const g0 = await gold(); was = await bags();
  await sell(0, [[X, 6, 7], [Z, 2, 5]]);
  let s = await sales(); const x = s.find((r) => r.item === X), z = s.find((r) => r.item === Z);
  ok(s.length === 2 && x && Number(x.qty) === 6 && Number(x.gold) === 42 && x.slot === 0 && Number(z.gold) === 10 && x.left_ms > 3500000 && x.left_ms <= 3600000, 'B1: the list says ' + J(s));
  await setGold(41); v = await back(0, x);
  ok(v && v.ok === false && /gold/.test(v.error) && await gold() === 41 && (await sales()).length === 2, 'B4: short of gold answered ' + J(v));
  await setGold(g0 + 52);
  await hunt(0, async () => { v = await back(0, x); ok(v && v.error === 'hunt_open', 'B4: a hunting hero answered ' + J(v).slice(0, 160)); });
  v = await back(0, x, null, B);
  ok(v && v.error === 'buyback_gone' && (await sales(B)).length === 0, 'B4: another account answered ' + J(v));
  const zeroCap = await val('select bank_cap from public.player_state where user_id = $1 and slot = 1', [A]);
  await size(Number(await val('select count(*)::text from public.player_inventory where user_id = $1 and slot = 1', [A])));
  if (!(await has(1, X))) { v = await back(1, x); ok(v && v.ok === false && (await sales()).length === 2 && await gold() === g0 + 52, 'B4: a full bag answered ' + J(v).slice(0, 160)); } else ok(false, 'setup: hero 1 holds ' + X);
  await size(zeroCap);
  const k = await uuid(); v = await back(0, x, k);
  ok(v && v.ok === true && env.every((n) => n in v) && v.sales.length === 1 && await has(0, X) === 6 && await gold() === g0 + 10, 'B1: the buyback answered ' + J(v).slice(0, 200) + ' gold ' + await gold());
  v = await back(0, x, k); ok(v && v.ok === true && v.replayed === true && await has(0, X) === 6, 'B2: a replay answered ' + J(v).slice(0, 160));
  for (const h of [0, 1]) { v = await back(h, x); ok(v && v.error === 'buyback_gone' && await gold() === g0 + 10, `B2: again on hero ${h} answered ${J(v).slice(0, 160)}`); }
  v = await back(0, z); ok(v && v.ok === true && await gold() === g0 && await bags() === was, 'B1: sold and bought back is not where it began');
  /* a sale that landed after this call began (its row newer than the caller's now()): not this call's to buy back, or its marker would leave the hour first */
  const move = async (by) => { await q('alter table public.player_ledger disable trigger user'); await q('update public.player_ledger set at = at + $2::interval where user_id = $1', [A, by]); await q('alter table public.player_ledger enable trigger user'); };
  await put(0, X, 50); await sell(0, [[X, 1, 2]]);
  const late = (await sales())[0]; await move('5 seconds');
  v = await back(0, late); ok(v && v.error === 'buyback_gone', 'B2: a sale newer than the caller answered ' + J(v).slice(0, 160)); await move('-5 seconds');
  v = await back(0, late); ok(v && v.ok === true, 'B2: the same sale once it is past answered ' + J(v).slice(0, 160));
  /* one stack through the single sale's own row (vendor_sell) */
  { const h = await has(0, X), g1 = await gold();
    const r1 = await val('select public.hr_apply($1, 0, $2, gen_random_uuid(), $3::jsonb)', [A, await ver(0), J({ gold: 21, items: { [X]: -3 }, journal: { kind: 'shop', intent: 'vendor_sell:' + X + ':3', meta: { item: X, qty: 3, unit_gold: 7 } } })]);
    ok(r1 && r1.ok === true, 'setup: the single sale answered ' + J(r1).slice(0, 160));
    const one1 = (await sales())[0]; v = await back(0, one1);
    ok(v && v.ok === true && Number(one1.qty) === 3 && await has(0, X) === h && await gold() === g1, 'B1: a single sale came back as ' + J(one1) + ', gold ' + await gold() + ' of ' + g1); }
  await move('-59 minutes'); await q("select 1"); ok((await sales()).length === 0, 'B2: a bought back line came back on the list');
  await move('-3 hours'); await put(0, X, 50);
  for (let i = 0; i < 12; i++) await sell(0, [[X, 1, 3 + i]]);
  s = await sales();
  ok(s.length === 10 && Number(s[0].gold) === 14 && Number(s[9].gold) === 5, 'B3: after twelve sales the list holds ' + J(s.map((r) => r.gold)));
  const old = s[0];
  await move('-61 minutes');
  v = await back(0, old); ok((await sales()).length === 0 && v && v.error === 'buyback_gone', 'B3: an hour later the list holds ' + J(await sales()).slice(0, 160) + ', the buyback answered ' + J(v).slice(0, 160));

  /* ── a Rare ── */
  await q("insert into public.hr_flags (key, enabled) values ('trait_pieces', true) on conflict (key) do update set enabled = true");
  const mint = async (rarity, sig) => { const inst = await uuid(); await q("insert into public.hunt_instances (id, hunt_id) values ($1, 'mill_cellar')", [inst]);
    /* a friend's hero sat in the hunt it dropped in: the landing gives it a seat, and a bought back one must not */
    await q("insert into public.hunt_sessions (user_id, slot, hunt_id, hunt_from, settled_to, next_swing_at, instance_id, entered_at, ended_at, end_reason) values ($1, 0, 'mill_cellar', now() - interval '2 hours', now(), now(), $2, now() - interval '2 hours', now(), 'left')", [B, inst]);
    return val(`insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, signature, hunt_id, step, depth, instance_id, kill_unit, at_ms)
      select $1, 1, 'steel_sword', 'weapon', 40, $2, '${sig ? '[]' : '[{"id":"first_rank","rank":1}]'}'::jsonb, $3, 'mill_cellar', 1, 2, $4, 7, (extract(epoch from now() - interval '1 minute') * 1000)::bigint returning id`, [A, rarity, sig, inst]); };
  const row = (id) => val("select (to_jsonb(p) - 'created_at')::text from public.trait_pieces p where id = $1", [id]);
  const sellRare = async (id) => { const p = await one('select rarity r, item_level l, traits t from public.trait_pieces where id = $1', [id]); const bid = await val('select public.hr_piece_store_bid($1, $2, 1)::text', [p.r, p.l]);
    await as(A); return val('select public.hr_piece_sell(0, $1, $2, gen_random_uuid())', [id, bid]); };
  const life = async () => Number(await val("select coalesce(sum(value), 0)::text from public.player_progress where user_id = $1 and key = 'life:rares'", [A]));
  const id = await mint('rare', null), sigId = await mint('signature', await val('select signature_id from public.hr_piece_signatures order by 1 limit 1'));
  ok(Number(await val('select count(*)::text from public.trait_piece_seats where piece_id = $1', [id])) === 1, 'setup: the Rare\'s drop gave the friend no seat');
  await q("insert into public.trait_rerolls (piece_id, user_id, times) values ($1, $2, 3)", [id, A]);
  for (const [n, pid] of [['rare', id], ['signature', sigId]]) {
    const wasRow = await row(pid), wasGold = await gold(), wasLife = await life();
    v = await sellRare(pid); ok(v && v.ok === true && !(await row(pid)), `setup: the ${n} sale answered ${J(v).slice(0, 200)}`);
    const r = (await sales()).find((q1) => q1.piece && q1.piece.id === pid);
    if (!r) { ok(false, `B5: the sold ${n} is not listed: ${J(await sales()).slice(0, 200)}`); continue; }
    v = await back(0, r); ok(v && v.ok === true && await row(pid) === wasRow && await gold() === wasGold, `B5: the ${n} came back ${await row(pid)} (was ${wasRow}), gold ${await gold()} of ${wasGold}, ${J(v).slice(0, 120)}`);
    ok(await life() === wasLife, `B6: the lifetime Rares went from ${wasLife} to ${await life()} (${n})`);
    v = await back(1, r); ok(v && v.error === 'buyback_gone', `B5: the ${n} again answered ${J(v).slice(0, 120)}`);
  }
  /* sold, bought back, broken down: the sale is spent, so the parts and the Rare are never both held */
  { await q("delete from public.player_progress where user_id = $1 and key = 'life:rares'", [A]);   // a finder with no lifetime row yet (a Signature bought on the market)
    const sig2 = await mint('signature', await val('select signature_id from public.hr_piece_signatures order by 1 limit 1'));
    await q("delete from public.player_progress where user_id = $1 and key = 'life:rares'", [A]);
    await sellRare(sig2); const r2 = (await sales()).find((y) => y.piece && y.piece.id === sig2); v = await back(0, r2);
    ok(v && v.ok === true && await life() === 0, 'B6: a finder with no lifetime row was given one: ' + await life());
    await q('delete from public.trait_pieces where id = $1', [sig2]); v = await back(0, r2);
    ok(v && v.error === 'buyback_gone' && !(await row(sig2)), 'B5: a Rare gone after its buyback was sold to the account again: ' + J(v).slice(0, 160));
    const id3 = await mint('rare', null), copy = await row(id3); await sellRare(id3); const r3 = (await sales()).find((y) => y.piece && y.piece.id === id3), g3 = await gold();
    await q('insert into public.trait_pieces select * from jsonb_populate_record(null::public.trait_pieces, $1::jsonb || jsonb_build_object(\'created_at\', now()))', [copy]);
    v = await back(0, r3).catch((e) => ({ raised: e.message })); ok(v && v.error === 'buyback_gone' && await gold() === g3, 'B5: a Rare that is still there answered ' + J(v).slice(0, 160)); }
  ok(Number(await val('select times from public.trait_rerolls where piece_id = $1', [id])) === 3, 'B5: the reroll count did not come back');
  ok(Number(await val('select count(*)::text from public.trait_piece_seats where piece_id in ($1, $2)', [id, sigId])) === 0, 'B5: a bought back Rare can be given to a hunt\'s friends');

  /* ── the grants, and a second apply ── */
  for (const [sig, open] of [['hr_item_give_many(integer,integer,jsonb,uuid)', true], ['hr_store_buyback(integer,bigint,text,uuid)', true], ['hr_buyback_view()', true], ['hr_store_sales_of(uuid)', false]])
    for (const role of ['authenticated', 'anon', 'service_role', 'hr_engine']) {
      if (!(await one('select 1 from pg_roles where rolname = $1', [role]))) continue;
      ok(await val('select has_function_privilege($1, $2, \'execute\')', [role, 'public.' + sig]) === (open && role === 'authenticated'), `Z1: ${role} on ${sig}`);
    }
  await as('');
  const fp = J(await inventory(db));
  for (const f of [GIVE, BACK]) { let t = (await readFile(join(ROOT, 'supabase', 'migrations', f), 'utf8')).replace(/\r\n/g, '\n'); if (m && m.mig === f) t = t.replace(m.find, () => m.repl); await db.exec(t); }
  ok(J(await inventory(db)) === fp, 'Z2: a second apply changed the schema');
  await db.close?.();
  return [...problems];
}

const argv = process.argv.slice(2), only = argv.find((a) => a.startsWith('--mutate='));
try {
  if (argv.includes('--list')) { for (const [id, m] of Object.entries(M)) console.log(`${id}\n    ${m.why}`); process.exit(0); }
  if (argv.includes('--selftest') || only) {
    let slipped = 0; const ids = only ? [only.slice(9)] : Object.keys(M);
    for (const id of ids) {
      let caught;
      try { caught = (await run(id))[0]; } catch (e) { if (e.harness) throw e; caught = 'refused at apply: ' + String(e.message).split('\n')[0].slice(0, 160); }
      if (caught) console.log(`  CAUGHT  ${id}: ${caught.slice(0, 200)}`); else { slipped++; console.log(`  SLIPPED ${id}: ${M[id].why}`); }
    }
    console.log(slipped ? `all-heroes-db --selftest: ${slipped} mutation(s) SLIPPED` : `all-heroes-db --selftest: all ${ids.length} mutations caught`);
    process.exit(slipped ? 1 : 0);
  }
  const p = await run(null);
  if (p.length) { console.log('all-heroes-db: RED\n  ' + p.join('\n  ')); process.exit(1); }
  console.log('all-heroes-db: stacks move together or not at all, and a sale comes back once, whole, at its own price (M1-M4, B1-B6, Z1-Z2 green)');
  process.exit(0);
} catch (e) { console.error(`all-heroes-db: HARNESS ERROR — ${e.stack}`); process.exit(2); }
