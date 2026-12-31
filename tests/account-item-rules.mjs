#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/account-item-rules.mjs — ONE SET OF ITEM LOCKS AND LOOT RULES FOR THE ACCOUNT (3761-account-item-rules.sql).
//
//   node tests/account-item-rules.mjs             the guard
//   node tests/account-item-rules.mjs --mutate    every planted defect must turn it red
//
// ci-step: economy-selftests-2 | Account item rules — a lock or loot rule set on one hero holds on every hero of the account
// ci-run: node tests/account-item-rules.mjs
// ci-run: node tools/mutant-gate.mjs node tests/account-item-rules.mjs --mutate
//
// Real RPCs on the replayed chain, every arm in one transaction rolled back. A: three heroes; B: another account.
//   R1 a lock and a rule set on one hero stand on all three, and clear on all three; each hero's restock count is its own; B is untouched
//   R2 an item locked on one hero is refused item_locked in a bulk move out of another hero's bag
//   R3 a hero out hunting: a lock or a rule set on any hero lands at once for every press of the player's, and that hunt plays what stood before it until its seed
//      horizon, then the new one; a second press inside the horizon waits its own turn; a press that changes nothing holds nothing; an ended hunt reads the newest
//      (a whole settle with the pickup filter changed under it: tests/settle-hooks.mjs H-RULE-MID)
//   R4 a new hero starts with the account's locks and rules
//   R5 the merge: a lock wins, Deposit wins, Sell reaches a hero that holds none of it, and an item another hero kept, in its bag, worn, in its hunt bag or on
//      its way, goes back to Keep; again, it changes nothing
//   R6 a setup's restock writes the one hero's count, never a lock or a rule
//   R8 a Rare locked from one hero, in town or on a hunt, is refused item_locked by every other hero's Salvage and Add Trait (3690-salvage.sql), alone or
//      among others, and nothing moves; unlocked, it salvages
//   R9 what goes, goes: a deleted hunt takes its holds, a deleted hero its rows, and a new hero in its place starts from the account's alone; 201 items in one
//      press are refused. (No rule row waits on another hero: tests/item-rules-race.mjs, on real connections)
//   R7 the four verbs alone write the account's locks and rules, each under the account's one key, taken before any hero
// ════════════════════════════════════════════════════════════════════════
import { bootReplay } from './schema-replay.mjs';

const PUT = 'public.hr_item_rule_put(uuid,integer,text,boolean,text,integer)', MERGE = 'public.hr_item_rules_merge(uuid)', HUNT = 'public.hr_item_rule_hunt(uuid,integer,text)', NEW = 'public.hr_item_rules_inherit()', STOCK = 'public.hr_item_restock_put(uuid,integer,text,integer)';
const MUTANTS = [
  [PUT, 'a lock stays on its own hero', 'where ps.user_id = p_user and ps.slot <> p_slot', 'where ps.user_id = p_user and false'],
  [PUT, 'a cleared rule stays on the others', 'delete from public.player_item_rules where user_id = p_user and slot = v_x.slot and item_id = p_item;', 'null;'],
  [PUT, 'the restock count is lost', "coalesce(p_rule, 'keep') = 'keep' and v_x.restock = 0 then", "coalesce(p_rule, 'keep') = 'keep' then"],
  [STOCK, 'a restock clears the lock', 'do update set restock = excluded.restock', 'do update set locked = false, restock = excluded.restock'],
  [STOCK, 'a restock taken away drops the lock', 'and not locked and', 'and'],
  [PUT, 'a hunt plays the press at once', 'and (coalesce(r.locked, false), coalesce(r.loot_rule, \'keep\')) is distinct from (coalesce(p_locked, false), coalesce(p_rule, \'keep\'))\n    on conflict', 'and false\n    on conflict'],
  [PUT, 'the hold ends now, not at the seed horizon', 'greatest(public.hr_hunt_seed_horizon(s.id),', 'greatest(now(),'],
  [HUNT, 'the hold never ends', 'and h.until >= s.settled_to', ''],
  [HUNT, 'the second press jumps the first', 'order by h.until limit 1', 'order by h.until desc limit 1'],
  ['public.hr_item_holds_prune(uuid)', 'an ended hunt keeps its holds', '(x.ended_at is not null or h.until < x.settled_to)', 'false'],
  ['public.hr_item_lock(integer,text,boolean,uuid)', 'a lock takes no key', 'perform public.hr_item_rules_key(v_uid);', 'null;'],
  [NEW, 'a new hero starts bare', "and (r.locked or r.loot_rule <> 'keep')", 'and false'],
  [MERGE, 'the merge sells what another hero kept', "and o.loot_rule <> 'keep')) then 'keep'", "and o.loot_rule <> 'keep')) then 'sell'"],
  ['public.hr_carry_piece_refusal(public.trait_pieces)', 'Salvage takes a locked Rare', 'if p_piece.locked then', 'if false then'],
  [MERGE, 'the merge sells what another hero wears', 'from public.player_equipment q where q.user_id = p_user', 'from public.player_equipment q where false'],
  [MERGE, 'the merge sells what lies in a hunt bag', 'and b.qty_left > 0 where s.user_id = p_user', 'and b.qty_left > 0 where false and s.user_id = p_user'],
  [MERGE, 'the merge sells what is on its way to a hunt', 'from public.hunt_bag_pending b where b.user_id = p_user', 'from public.hunt_bag_pending b where false'],
  [NEW, 'a deleted hero leaves its rules', 'delete from public.player_item_rules where user_id = old.user_id and slot = old.slot;', 'null;'],
  ['public.hr_rule_holds_gone()', 'a deleted hunt leaves its holds', 'where h.session_id = g.id', 'where false'],
  ['public.hr_item_lock_many(integer,jsonb,boolean,uuid)', 'one press locks a thousand', 'c_max_items constant int := 200', 'c_max_items constant int := 1000'],
  [MERGE, 'the merge drops a lock', 'bool_or(r.locked) as locked', 'bool_and(r.locked) and false as locked'],
];
const J = (x) => JSON.stringify(x);

async function arms(db) {
  const bad = [], ok = (c, m) => { if (!c) bad.push(m); };
  const q = async (s, p) => (await db.query(s, p)).rows, val = async (s, p) => Object.values((await q(s, p))[0] || {})[0];
  const uuid = () => crypto.randomUUID(), as = (u) => q("select set_config('request.jwt.claim.sub', $1, true)", [u || '']), said = (v) => (v && v.ok ? 'ok' : v && v.error);
  const A = uuid(), B = uuid();
  const hero = async (u, s) => {
    await as(u);
    if (s) await q("insert into public.player_progress (user_id, slot, kind, key, value, period_key, updated_at) values ($1, 0, 'flag', $2, 1, '', now()) on conflict do nothing", [u, 'character_slot:' + s]);
    const v = await val('select public.hr_create_character($1)', [s]); if (!v || v.ok !== true) bad.push('HARNESS: no hero ' + s + ': ' + J(v).slice(0, 200));
  };
  for (const u of [A, B]) {
    await q('insert into auth.users (id) values ($1)', [u]);
    await q("insert into public.hr_access_allowlist (user_id, note) values ($1, 'account-item-rules test')", [u]);
    await hero(u, 0); await hero(u, 1);
  }
  await hero(A, 2);
  /* four things the shop buys, none a starting kit's */
  const [I1, I2, I3, I4] = (await q("select v.item_id i from public.hr_hunt_vendor_value v join public.hr_items t on t.item_id = v.item_id where public.hr_loot_plan_refusal(v.item_id, 'sell') is null and public.hr_loot_plan_refusal(v.item_id, 'deposit') is null order by 1 limit 4")).map((r) => r.i);
  if (!I4) return ['HARNESS: no items to plan'];
  const rules = async (u) => J((await q("select slot, item_id i, locked l, loot_rule r, restock n from public.player_item_rules where user_id = $1 order by 1, 2", [u])).map((r) => [r.slot, r.i, r.l, r.r, r.n]));
  const at = async (item) => (await q('select ps.slot, coalesce(r.locked, false) l, coalesce(r.loot_rule, \'keep\') r, coalesce(r.restock, 0) n from public.player_state ps left join public.player_item_rules r on r.user_id = ps.user_id and r.slot = ps.slot and r.item_id = $2 where ps.user_id = $1 order by 1', [A, item])).map((r) => (r.l ? 'L' : '') + r.r + (r.n || '')).join(' ');
  const lock = async (slot, item, on) => { await as(A); return val('select public.hr_item_lock($1, $2, $3, $4::uuid)', [slot, item, on, uuid()]); };
  const rule = async (slot, item, r) => { await as(A); return val('select public.hr_loot_rule_set($1, $2, $3, $4::uuid)', [slot, item, r, uuid()]); };
  const raw = (slot, item, l, r, n = 0) => q('insert into public.player_item_rules (user_id, slot, item_id, locked, loot_rule, restock) values ($1, $2, $3, $4, $5, $6)', [A, slot, item, l, r, n]);
  const wipe = async () => { for (const t of ['player_item_rules', 'player_inventory', 'hr_rate_counters']) await q(`delete from public.${t} where user_id = $1`, [A]); };

  await wipe(); await raw(2, I1, false, 'keep', 5);
  let v = await lock(1, I1, true); ok(said(v) === 'ok' && await at(I1) === 'Lkeep Lkeep Lkeep5', 'R1 a lock: ' + said(v) + ' ' + await at(I1));
  v = await rule(0, I2, 'sell'); ok(said(v) === 'ok' && await at(I2) === 'sell sell sell' && v.bag_rules.loot[I2] === 'sell', 'R1 a rule: ' + said(v) + ' ' + await at(I2));
  ok(await rules(B) === '[]', 'R1 another account: ' + await rules(B));
  await q('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 2, $2, 3)', [A, I1]);
await as(A); v = await val('select public.hr_item_give_many(2, 0, $1::jsonb, $2::uuid)', [J([{ item: I1, qty: 1 }]), uuid()]);
  ok(said(v) === 'item_locked', 'R2 a bulk move out of another bag: ' + J(v).slice(0, 160));
  v = await val("select public.hr_item_lock_many(2, $1::jsonb, true, $2::uuid)", [J([I3, I4]), uuid()]); ok(said(v) === 'ok' && await at(I3) === 'Lkeep Lkeep Lkeep' && await at(I4) === 'Lkeep Lkeep Lkeep', 'R1 many: ' + said(v) + ' ' + await at(I3));

  const i = uuid();
  await q("insert into public.hunt_instances (id, hunt_id) values ($1, 'mill_cellar')", [i]);
  await q("insert into public.hunt_sessions (user_id, slot, hunt_id, hunt_from, settled_to, next_swing_at, instance_id) values ($1, 2, 'mill_cellar', now(), now(), now(), $2)", [A, i]);
  /* what hero 2's hunt plays for I2, L for locked, in a window starting `sec` seconds from now */
  const plays = async (sec) => { await q("update public.hunt_sessions set settled_to = now() + make_interval(secs => $2) where user_id = $1 and slot = 2 and ended_at is null", [A, sec]);
    const [x] = await q('select locked l, loot_rule r from public.hr_item_rule_hunt($1, 2, $2)', [A, I2]); return (x.l ? 'L' : '') + x.r; };
  const holds = async () => Number(await val('select count(*) from public.hunt_rule_holds'));
  await rule(0, I2, 'sell'); ok(await holds() === 0, 'R3 a press that changes nothing holds something');
  v = await lock(0, I2, true); ok(said(v) === 'ok' && await at(I2) === 'Lsell Lsell Lsell' && await val('select public.hr_item_locked($1, 2, $2)', [A, I2]) === true, 'R3 a lock with hero 2 out: ' + J(v).slice(0, 120) + ' ' + await at(I2));
  ok(await plays(0) === 'sell' && await plays(33) === 'sell', 'R3 the hunt plays the lock inside its horizon');
  ok(await plays(35) === 'Lsell', 'R3 the hunt never plays the lock: ' + await plays(35));
  await plays(10); await rule(2, I2, 'ignore');
  ok(await plays(0) === 'sell' && await plays(40) === 'Lsell' && await plays(50) === 'Lignore', 'R3 two presses in a row: ' + J([await plays(0), await plays(40), await plays(50)]));
  await plays(0); await q("update public.hunt_sessions set ended_at = now(), end_reason = 'left' where user_id = $1", [A]);
  ok((await q('select locked l from public.hr_item_rule_hunt($1, 2, $2)', [A, I2]))[0].l === true, 'R3 an ended hunt reads an old rule');
  await lock(0, I3, false); ok(await holds() === 0, 'R3 an ended hunt keeps its holds');
  await lock(0, I2, false); await rule(0, I2, 'sell');
  await q('delete from public.hunt_sessions where user_id = $1', [A]);

  /* R7 every verb that writes the account's rules takes its one key before any hero's own lock (two presses at once can't be played on one connection) */
  for (const f of ['hr_item_lock', 'hr_item_lock_many', 'hr_loot_rule_set', 'hr_loot_plan_copy']) {
    const src = String(await val('select prosrc from pg_proc where proname = $1', [f])).replace(/--[^\n]*/g, ''), key = src.indexOf('hr_item_rules_key('), first = src.search(/hr_hunt_lock\(|for update/);
    ok(key > 0 && key < first, 'R7 ' + f + ' takes a hero before the account\'s key: ' + J([key, first]));
  }
  const writers = (await q("select proname n from pg_proc where prosrc ~ 'hr_item_rule_put\\s*\\(' and proname <> 'hr_item_rules_merge' order by 1")).map((r) => r.n).join();
  ok(writers === 'hr_item_lock,hr_item_lock_many,hr_loot_plan_copy,hr_loot_rule_set', 'R7 another function writes the rules: ' + writers);

  await hero(A, 3); ok(await at(I1) === 'Lkeep Lkeep Lkeep5 Lkeep' && await at(I2) === 'sell sell sell sell', 'R4 a new hero: ' + await at(I1) + ' / ' + await at(I2));
  v = await lock(0, I1, false); ok(said(v) === 'ok' && await at(I1) === 'keep keep keep5 keep', 'R1 unlocked: ' + await at(I1));
  v = await rule(3, I2, 'keep'); ok(await at(I2) === 'keep keep keep keep' && !(await rules(A)).includes('"' + I2 + '"'), 'R1 back to Keep: ' + await at(I2));

  await lock(0, I1, true); const stock = (s, i, n) => q('select public.hr_item_restock_put($1, $2, $3, $4)', [A, s, i, n]);
  await stock(1, I1, 7); ok(await at(I1) === 'Lkeep Lkeep7 Lkeep5 Lkeep', 'R6 a restock: ' + await at(I1));
  await stock(1, I1, 0); await stock(2, I1, 0); await stock(0, I3, 4); ok(await at(I1) === 'Lkeep Lkeep Lkeep Lkeep' && await at(I3) === 'keep4 keep keep keep', 'R6 a restock taken away: ' + await at(I1) + ' / ' + await at(I3));
  await stock(0, I3, 0); ok(!(await rules(A)).includes('"' + I3 + '"'), 'R6 a bare row stays: ' + await rules(A));

  /* R8 */
  await q("update public.hr_flags set enabled = true where key in ('trait_pieces', 'piece_salvage')");
  const rare = async () => val(`insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, kill_unit, at_ms)
    select $1, 0, (select min(b.item_id) from public.hr_item_slots b where b.equip_slot = 'body' and not exists (select 1 from public.hr_piece_fixed f where f.item_id = b.item_id)), 'body', 60, 'rare',
      jsonb_build_array(jsonb_build_object('id', t.trait_id, 'rank', 1)), t.source, 0, 1, gen_random_uuid(), 1, 1000 from public.hr_piece_traits t where t.slot = 'body' order by t.trait_id limit 1 returning id`, [A]);
  const [P1, P2] = [await rare(), await rare()], left = async () => Number(await val('select count(*) from public.trait_pieces where user_id = $1', [A]));
  const press = async (slot, list, on) => { await as(A); await q('delete from public.hr_rate_counters where user_id = $1', [A]); return val('select public.hr_piece_lock($1, $2::uuid[], $3)', [slot, list, on]); };
  const salvage = async (slot, list) => { await as(A); return val('select public.hr_piece_salvage($1, $2::uuid[], $3::uuid)', [slot, list, uuid()]); };
  for (const [how, slot] of [['in town', 1], ['on a hunt', 2]]) {
    if (slot === 2) await q("insert into public.hunt_sessions (user_id, slot, hunt_id, hunt_from, settled_to, next_swing_at, instance_id) values ($1, 2, 'mill_cellar', now(), now(), now(), $2)", [A, i]);
    v = await press(slot, [P1], true); ok(said(v) === 'ok', 'R8 HARNESS: no lock ' + how + ': ' + J(v).slice(0, 120));
    for (const s of [0, 1, 2, 3]) {
      const one = said(await salvage(s, [P1])), both = said(await salvage(s, [P2, P1]));
      ok(one === 'item_locked' && both === 'item_locked' && await left() === 2, `R8 a Rare locked ${how}, salvaged by hero ${s}: ` + J([one, both, await left()]));
    }
    const up = await val('select public.hr_salvage_raise(0, $1::uuid, 1, $2::uuid)', [P1, uuid()]); ok(said(up) === 'item_locked', 'R8 a locked Rare raised: ' + J(up).slice(0, 120));
    await press(slot, [P1], false);
  }
  await q('delete from public.hunt_sessions where user_id = $1', [A]);
  v = await salvage(0, [P2, P1]); ok(said(v) === 'ok' && await left() === 0, 'R8 unlocked, it still stays: ' + J(v).slice(0, 120));

  await wipe();
  await raw(1, I1, true, 'keep'); await raw(0, I2, false, 'sell'); await raw(2, I2, false, 'deposit'); await raw(0, I3, false, 'sell', 4); await raw(0, I4, false, 'sell');
  await q('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, $2, 1), ($1, 2, $3, 1)', [A, I3, I4]);
  const n = await val('select public.hr_item_rules_merge($1)', [A]);
  ok(n === 4 && await at(I1) === 'Lkeep Lkeep Lkeep Lkeep' && await at(I2) === 'deposit deposit deposit deposit' && await at(I3) === 'sell4 sell sell sell' && await at(I4) === 'keep keep keep keep',
    'R5 the merge: ' + J([n, await at(I1), await at(I2), await at(I3), await at(I4)]));
  ok(await val('select public.hr_item_rules_merge($1)', [A]) === 0, 'R5 again, and it changed something');
  /* kept somewhere other than the bag */
  const [sid] = (await q("insert into public.hunt_sessions (user_id, slot, hunt_id, hunt_from, settled_to, next_swing_at, instance_id) values ($1, 2, 'mill_cellar', now(), now(), now(), $2) returning id", [A, i])).map((r) => r.id);
  for (const [how, put] of [
    ['worn', (it) => q("insert into public.player_equipment (user_id, slot, equip_slot, item_id) values ($1, 1, 'ring2', $2) on conflict (user_id, slot, equip_slot) do update set item_id = excluded.item_id", [A, it])],
    ['in a hunt bag', (it) => q('insert into public.hunt_bag (session_id, user_id, slot, item_id, qty_loaded, qty_left, essential) values ($1, $2, 2, $3, 5, 5, false)', [sid, A, it])],
    ['on its way to a hunt', (it) => q('insert into public.hunt_bag_pending (session_id, user_id, slot, item_id, qty, lands_at, intent_id) values ($1, $2, 2, $3, 1, now(), $4)', [sid, A, it, uuid()])],
    ['going on in a hunt', (it) => q("insert into public.hunt_equip_pending (session_id, user_id, slot, equip_slot, item_id, lands_at, intent_id) values ($1, $2, 2, 'ring2', $3, now(), $4)", [sid, A, it, uuid()])]]) {
    await wipe(); await raw(0, I2, false, 'sell'); await put(I2);
    await q('select public.hr_item_rules_merge($1)', [A]);
    ok(await at(I2) === 'keep keep keep keep', 'R5 kept ' + how + ': ' + await at(I2));
    for (const t of ['player_equipment', 'hunt_bag', 'hunt_bag_pending', 'hunt_equip_pending']) await q(`delete from public.${t} where user_id = $1 and item_id = $2`, [A, I2]);
  }

  /* R9 */
  await wipe(); await rule(0, I2, 'sell'); ok(await holds() === 1, 'R9 HARNESS: ' + await holds() + ' holds');
  await q('delete from public.hunt_sessions where id = $1', [sid]); ok(await holds() === 0, 'R9 a deleted hunt leaves its holds');
  await q('delete from public.player_state where user_id = $1 and slot = 3', [A]);
  ok(Number(await val('select count(*) from public.player_item_rules where user_id = $1 and slot = 3', [A])) === 0, 'R9 a deleted hero leaves its rules');
  await raw(3, I4, true, 'keep'); await hero(A, 3); ok(await at(I4) === 'keep keep keep keep' && await at(I2) === 'sell sell sell sell', 'R9 the next hero in its place: ' + await at(I4) + ' / ' + await at(I2));
  const many = (await q('select item_id i from public.hr_items order by 1 limit 201')).map((r) => r.i);
  await as(A); v = await val('select public.hr_item_lock_many(0, $1::jsonb, true, $2::uuid)', [J(many), uuid()]); ok(said(v) === 'too_many_items', 'R9 201 items in one press: ' + J(v).slice(0, 100));
  v = await val('select public.hr_item_lock_many(0, $1::jsonb, true, $2::uuid)', [J(many.slice(1)), uuid()]); ok(said(v) === 'ok' && v.count === 200, 'R9 200 items in one press: ' + J(v).slice(0, 100));
  return bad;
}

const { db } = await bootReplay();
const play = async (plant) => { await db.query('begin'); try { if (plant) await db.exec(plant); return await arms(db); } finally { await db.query('rollback'); } };
let red = 0;
for (const x of await play(null)) { red++; console.error('✗ ' + x); }
if (process.argv.includes('--mutate') && !red) {
  for (const [fn, why, from, to] of MUTANTS) {
    const def = (await db.query("select replace(pg_get_functiondef($1::regprocedure), chr(13), '') d", [fn])).rows[0].d;
    if (def.split(from).length !== 2) { red++; console.error('✗ ' + why + ': the anchor is not held once'); continue; }
    let got; try { got = await play(def.replace(from, () => to)); } catch (e) { got = ['HARNESS: ' + e.message]; }
    const caught = got.filter((x) => !x.startsWith('HARNESS'));
    if (caught.length) console.log('✓ caught: ' + why + ' — ' + caught[0].slice(0, 110)); else { red++; console.error('✗ MISSED: ' + why + ' ' + J(got).slice(0, 200)); }
  }
}
await db.close().catch(() => {});
console.log(red ? `account-item-rules: ${red} red` : 'account-item-rules: green');
process.exit(red ? 1 : 0);
