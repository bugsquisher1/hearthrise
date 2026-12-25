#!/usr/bin/env node
// tests/storage-chests-apart.mjs — EACH STORAGE CHEST HOLDS ITS OWN ITEMS AND CAN BE RENAMED (1540-storage-chests-apart.sql; owner, 2026-12-22,
// on the Storage prototype: "love it.").
//
//   node tests/storage-chests-apart.mjs            the guard
//   node tests/storage-chests-apart.mjs --mutate   the proof: each planted SQL defect turns its case red
//
// THE MEASURE: the replayed chain (PGlite), every press as the client role.
//   CH-1 WHAT WAS THERE: an account with two chests and 135 kinds from before the file is placed once, each chest inside its size, no count
//        changed; a second apply of the file leaves a stack the player moved where they put it.
//   CH-2 TODAY'S CLIENT: a deposit that names no chest goes into the first chest with room, and the loot rules do the same; with every chest
//        full a row nobody chose a chest for still lands, in the starter chest.
//   CH-3 A DEPOSIT THAT NAMES ONE: a new kind goes there; more of it joins its stack whatever chest is named; a full chest refuses
//        chest_full and a chest not built unknown_chest, moving nothing; a bulk press spills into the first chest with room.
//   CH-4 A MOVE: stacks and Rares together, all or none, every count the same, never past the chest's size, never another account's; the
//        same press again changes nothing. During a hunt a stack and a Rare both refuse (1627-rare-storage-town.sql).
//   CH-5 A RARE OUT OF STORAGE is in no chest: withdrawn, worn or listed.
//   CH-6 NAMES: by the hero-name rule, told in the section to its account alone, and the chest's own name back.
//   CH-7 THE JOURNAL (2122-bank-journal.sql): a press of many stacks writes ONE row, whose items are what moved and whose qty is their sum; a
//        refused press writes none; a move of one stack writes its own row, the item named.
// TRUE CONCURRENCY is argued, not run (PGlite is one backend): every writer of a chest holds the account's Storage key (CH-4 reads the order).
//
// mutant-anchors: supabase/migrations/1540-storage-chests-apart.sql supabase/migrations/1627-rare-storage-town.sql supabase/migrations/2122-bank-journal.sql
// ci-step: db-replay-17 | Storage chests apart - each chest holds its own kinds inside its size, a move keeps every count, a name is its account's alone (1540)
// ci-run: node tests/storage-chests-apart.mjs
// ci-run: node tools/mutant-gate.mjs node tests/storage-chests-apart.mjs --mutate
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { isMain } from './_is-main.mjs';
import { bootReplay, closeReplays, ROOT } from './schema-replay.mjs';
import { fixture, UID } from './market-pieces-db.mjs';
import { DEPOT_BASE_STACKS as BASE, STORAGE_CHESTS } from '../src/data/homestead-tiers.js';

const MIG = '1540-storage-chests-apart.sql', BEFORE = '1512-rare-storage.sql';
const START = 'starter_chest', [C1, C2, C3] = STORAGE_CHESTS.map((c) => c.id), SIZE = Object.fromEntries(STORAGE_CHESTS.map((c) => [c.id, c.stacks]));
const S = UID.S, OTHER = UID.B, OLD = '00000000-0000-4000-a000-000000154001';
const idem = () => crypto.randomUUID();
const rows = async (db, sql, params) => (await db.query(sql, params)).rows;
const one = async (db, sql, params) => { const r = (await rows(db, sql, params))[0]; return r ? Object.values(r)[0] : null; };
const short = (v) => JSON.stringify(v && v.ok === true ? { ok: true } : v).slice(0, 200);

/* ONE PRESS AS THE CLIENT: the JWT subject and the `authenticated` role, as PostgREST runs it (tests/rare-storage-db.mjs) */
async function asClient(db, uid, sql, params) {
  await db.query('delete from public.hr_rate_counters');
  await db.query("select set_config('request.jwt.claim.sub', $1, false), set_config('request.jwt.claims', $2, false)", [uid, JSON.stringify({ sub: uid, role: 'authenticated' })]);
  await db.exec('set role authenticated');
  try { return await one(db, sql, params); }
  finally {
    await db.exec('reset role');
    await db.query("select set_config('request.jwt.claim.sub', '', false), set_config('request.jwt.claims', '', false)");
  }
}
/* the names today's client sends, and the new one's */
const move = (db, item, qty, dir, chest) => (chest === undefined
  ? asClient(db, S, 'select public.hr_bank_move(p_slot => 0, p_item => $1, p_qty => $2, p_dir => $3, p_idem => $4::uuid)', [item, qty, dir, idem()])
  : asClient(db, S, 'select public.hr_bank_move(p_slot => 0, p_item => $1, p_qty => $2, p_dir => $3, p_idem => $4::uuid, p_chest => $5)', [item, qty, dir, idem(), chest]));
const many = (db, list) => asClient(db, S, 'select public.hr_bank_move_many(0, $1::jsonb, $2::uuid)', [JSON.stringify(list), idem()]);
const put = (db, chest, items, pieces, uid = S) => asClient(db, uid, 'select public.hr_storage_chest_put(0, $1, $2::text[], $3::uuid[])', [chest, items, pieces]);
const name = (db, chest, n, uid = S) => asClient(db, uid, 'select public.hr_storage_chest_name(0, $1, $2)', [chest, n]);
const chestOf = async (db, item, uid = S) => (await rows(db, `select coalesce(chest_id, '${START}') c from public.account_bank where user_id = $1 and item_id = $2`, [uid, item])).map((r) => r.c)[0];
const sizes = async (db, uid = S) => Object.fromEntries((await rows(db, `select coalesce(chest_id, '${START}') c, count(*)::int n from public.account_bank where user_id = $1 group by 1`, [uid])).map((r) => [r.c, r.n]));
const counts = async (db, uid = S) => JSON.stringify(await rows(db, 'select item_id, qty::text q from public.account_bank where user_id = $1 order by 1', [uid]));
const bag = (db, items, uid = S) => db.query('insert into public.player_inventory (user_id, slot, item_id, qty) select $1, 0, x, 9 from unnest($2::text[]) x on conflict (user_id, slot, item_id) do update set qty = 9', [uid, items]);
const build = (db, uid, ...chests) => db.query('insert into public.account_storage_chests (user_id, chest_id, built_slot) select $1, x, 0 from unnest($2::text[]) x on conflict do nothing', [uid, chests]);
const fill = (db, uid, kinds) => db.query('insert into public.account_bank (user_id, item_id, qty) select $1, x, 2 from unnest($2::text[]) with ordinality t(x, i) order by i', [uid, kinds]);
const piece = async (db, id) => (await rows(db, 'select stored, chest_id from public.trait_pieces where id = $1', [id]))[0];

/* CH-1: the chain up to the file before, an account as it stands today, then the file itself, twice */
async function placed(sqlOf) {
  const problems = [], { db } = await bootReplay({ upTo: BEFORE });
  await db.query('insert into auth.users (id) values ($1) on conflict do nothing', [OLD]);
  await build(db, OLD, C1, C2);
  await fill(db, OLD, (await rows(db, 'select item_id from public.hr_items order by md5(item_id) limit $1', [BASE + SIZE[C1] + 15])).map((r) => r.item_id));
  const was = await counts(db, OLD), sql = sqlOf(await readFile(join(ROOT, 'supabase/migrations', MIG), 'utf8'));
  await db.exec(sql);
  const n = await sizes(db, OLD);
  if (n[START] !== BASE || n[C1] !== SIZE[C1] || n[C2] !== 15) problems.push('CH-1 135 kinds were placed ' + JSON.stringify(n));
  if (await counts(db, OLD) !== was) problems.push('CH-1 placing them changed a count');
  const it = await one(db, 'select min(item_id) from public.account_bank where user_id = $1 and chest_id is null', [OLD]);
  await db.query('update public.account_bank set chest_id = $2 where user_id = $1 and item_id = $3', [OLD, C2, it]);
  await db.exec(sql);
  if (await chestOf(db, it, OLD) !== C2) problems.push('CH-1 a second apply moved a stack the player had moved');
  return problems;
}

async function theCase(boot) {
  const problems = [], bad = (m) => problems.push(m);
  const { db } = await boot();
  const { P } = await fixture(db);
  await db.query("update public.player_state set active_kind = 'idle', active_id = null, bank_cap = 400 where user_id = $1", [S]);
  await db.query("update public.hr_flags set enabled = true where key = 'trait_pieces'");
  await db.query('delete from public.account_bank where user_id = any ($1::uuid[])', [[S, OTHER]]);
  await db.query('delete from public.account_storage_chests where user_id = any ($1::uuid[])', [[S, OTHER]]);
  const all = (await rows(db, "select i.item_id from public.hr_items i where i.item_id ~ '^[a-z]' and i.tradeable and public.hr_loot_plan_refusal(i.item_id, 'deposit') is null order by i.item_id")).map((r) => r.item_id);
  const kinds = all.slice(0, BASE + SIZE[C1] - 2), [a, b, c, d, e, f, g] = all.slice(BASE + SIZE[C1]);

  /* CH-2: 98 kinds in the starter chest, then what names no chest */
  await build(db, S, C1);
  await fill(db, S, kinds.slice(0, BASE - 1));
  await bag(db, [a, b, c, d, e, f, g]);
  const r1 = await move(db, a, 9, 'deposit'), r2 = await move(db, b, 4, 'deposit');
  if (!r1 || r1.ok !== true || !r2 || r2.ok !== true || await chestOf(db, a) !== START || await chestOf(db, b) !== C1) {
    bad('CH-2 two new kinds with one place left in the starter chest: ' + short(r1) + ' ' + short(r2) + ', in ' + await chestOf(db, a) + ' and ' + await chestOf(db, b)); }
  await db.query("insert into public.player_item_rules (user_id, slot, item_id, loot_rule) values ($1, 0, $2, 'deposit') on conflict (user_id, slot, item_id) do update set loot_rule = 'deposit', locked = false", [S, c]);
  const rules = await asClient(db, S, 'select public.hr_loot_dispatch(0, $1::uuid)', [idem()]);
  if (!rules || rules.ok !== true || await chestOf(db, c) !== C1) bad('CH-2 the loot rules answered ' + short(rules) + ' and stored it in ' + await chestOf(db, c));

  /* CH-3 */
  await build(db, S, C2);
  const depot0 = (await asClient(db, S, 'select public.hr_state_of($1::uuid, 0)', [S]).catch(() => null)) || await one(db, 'select public.hr_state_of($1::uuid, 0)', [S]);
  const named = await move(db, d, 4, 'deposit', C2), more = await move(db, d, 5, 'deposit', C1);
  if (!named || named.ok !== true || !more || more.ok !== true || await chestOf(db, d) !== C2) bad('CH-3 a new kind into ' + C2 + ': ' + short(named) + ' ' + short(more) + ', in ' + await chestOf(db, d));
  if (Number(await one(db, 'select qty from public.account_bank where user_id = $1 and item_id = $2', [S, d])) !== 9) bad('CH-3 more of it did not join its stack');
  const before = await counts(db);
  const full = await move(db, e, 4, 'deposit', START), none = await move(db, e, 4, 'deposit', C3);
  if (!full || full.error !== 'chest_full' || full.chest !== START) bad('CH-3 a full chest answered ' + short(full));
  if (!none || none.error !== 'unknown_chest') bad('CH-3 a chest not built answered ' + short(none));
  /* CH-7: what a press wrote in the journal */
  const mark = () => one(db, 'select coalesce(max(id), 0)::text from public.player_ledger where user_id = $1', [S]);
  const wrote = (id) => rows(db, "select kind || ' ' || intent as what, item_id as item, qty::text as qty, meta from public.player_ledger where user_id = $1 and id > $2 order by id", [S, id]);
  const l0 = await mark();
  const lost = await many(db, [{ item: e, dir: 'deposit', chest: C1 }, { item: f, dir: 'deposit', chest: C3 }]);
  if (!lost || lost.error !== 'unknown_chest' || lost.item_id !== f) bad('CH-3 a bulk press with a chest not built answered ' + short(lost));
  const odd = await many(db, [{ item: d, dir: 'withdraw', chest: C1 }]);
  if (!odd || odd.error !== 'bad_items') bad('CH-3 a withdraw that names a chest answered ' + short(odd));
  if (await counts(db) !== before) bad('CH-3 a refused press moved something');
  if ((await wrote(l0)).length) bad('CH-7 a refused press wrote ' + JSON.stringify(await wrote(l0)).slice(0, 200));
  await fill(db, S, kinds.slice(BASE - 1));                                         // the starter's place, then C1 up to its size
  const carried = Object.fromEntries((await rows(db, 'select item_id i, qty::int q from public.player_inventory where user_id = $1 and slot = 0 and item_id = any ($2::text[])', [S, [e, f, b]])).map((r) => [r.i, r.q]));
  const l1 = await mark();
  const spill = await many(db, [{ item: e, dir: 'deposit', chest: C2 }, { item: f, dir: 'deposit', chest: START }, { item: b, dir: 'deposit', chest: C2 }]);
  if (!spill || spill.ok !== true || await chestOf(db, e) !== C2 || await chestOf(db, f) === START || await chestOf(db, b) !== C1) {
    bad('CH-3 a bulk press: ' + short(spill) + ', in ' + [await chestOf(db, e), await chestOf(db, f), await chestOf(db, b)]); }
  const n = await sizes(db);
  if (n[START] > BASE || n[C1] > SIZE[C1] || n[C2] > SIZE[C2]) bad('CH-3 a chest is past its size: ' + JSON.stringify(n));

  const [row, ...rest] = await wrote(l1), units = Object.values(carried).reduce((x, y) => x + y, 0), sorted = (o) => JSON.stringify(Object.entries(o || {}).sort());
  if (!row || rest.length || row.what !== 'bank bank_deposit' || row.item !== null || Number(row.qty) !== -units || sorted(row.meta.items) !== sorted(carried) || row.meta.stacks !== 3 || row.meta.depot !== 'account') {
    bad('CH-7 a press of three stacks wrote ' + (row ? 1 + rest.length : 0) + ' rows, the first ' + JSON.stringify(row || null).slice(0, 200) + ', want one of ' + JSON.stringify(carried)); }
  const l2 = await mark();
  await move(db, e, 2, 'withdraw'); await move(db, e, 2, 'deposit', C2);
  const singles = (await wrote(l2)).map((r) => [r.what, r.item, r.qty, r.meta.qty].join());
  if (JSON.stringify(singles) !== JSON.stringify([['bank bank_withdraw', e, 2, 2].join(), ['bank bank_deposit', e, -2, 2].join()])) bad('CH-7 two moves of one stack wrote ' + JSON.stringify(singles));

  /* CH-4 */
  const inC2 = [d, e], was = await counts(db);
  if (n[C1] === SIZE[C1]) await db.query('delete from public.account_bank where user_id = $1 and item_id = $2', [S, c]);   // one place left in C1
  const held = await counts(db);
  const two = await put(db, C1, inC2, [P.cheap]);
  if (!two || two.error !== 'chest_full' || two.room !== 1) bad('CH-4 two stacks for one place answered ' + short(two) + ' with ' + JSON.stringify(await sizes(db)));
  const worn = await put(db, C1, [d], [P.cheap, P.worn]);
  if (!worn || worn.error !== 'piece_worn') bad('CH-4 a worn Rare answered ' + short(worn));
  const foreign = await put(db, C1, [d], [P.bs]);
  if (!foreign || foreign.error !== 'unknown_piece') bad('CH-4 another account\'s Rare answered ' + short(foreign));
  const theirs = await put(db, START, [d], [], OTHER);
  if (!theirs || theirs.error !== 'insufficient_bank') bad('CH-4 another account named my stack and got ' + short(theirs));
  if (await chestOf(db, d) !== C2 || (await piece(db, P.cheap)).stored || await counts(db) !== held) bad('CH-4 a refused move moved something');
  const both = await put(db, C1, [d], [P.cheap]);
  const told = both && both.depot ? both.depot.in : {}, tp = both && both.pieces ? both.pieces.pieces.find((x) => x.id === P.cheap) : null;
  if (!both || both.ok !== true || !(told[C1] || []).includes(d) || (told[C2] || []).includes(d) || told[START] || !tp || tp.chest !== C1 || tp.stored !== true) {
    bad('CH-4 the move answered ' + short(both) + ', the section ' + JSON.stringify([(told[C1] || []).includes(d), tp])); }
  if (await counts(db) !== held) bad('CH-4 a move changed a count');
  const ver = () => one(db, 'select version::text from public.player_state where user_id = $1 and slot = 0', [S]);
  const v0 = await ver();
  await put(db, C1, [d], [P.cheap]);
  if (await ver() !== v0) bad('CH-4 the same press again changed something');
  if (was === '[]') bad('HARNESS: Storage was empty');
  const src = (await one(db, "select prosrc from pg_proc where oid = 'public.hr_storage_chest_put(integer,text,text[],uuid[])'::regprocedure")).replace(/--.*/g, '');
  const at = ['hr_hunt_lock', 'hr:depot:', 'hr_storage_chest_room', 'from public.account_bank', 'from public.trait_pieces'].map((x) => src.indexOf(x));
  if (at.some((x, i) => x < 0 || (i && x < at[i - 1]))) bad('CH-4 the lock order is ' + at);

  /* CH-5, and a hunt open for CH-4's last half */
  await asClient(db, S, 'select public.hr_piece_store(0, $1::uuid[], false)', [[P.cheap]]);
  if ((await piece(db, P.cheap)).chest_id !== null) bad('CH-5 a Rare taken out is still in a chest');
  await put(db, C2, null, [P.dear, P.spare]);
  await db.query("delete from public.player_equipment where user_id = $1 and slot = 1 and equip_slot = 'body'", [S]);
  const w = await asClient(db, S, "select public.hr_piece_wear(1, $1::uuid, 'body', $2::uuid)", [P.dear, idem()]);
  const pd = await piece(db, P.dear);
  if (!w || w.ok !== true || pd.stored || pd.chest_id !== null) bad('CH-5 worn from a chest: ' + short(w) + ' ' + JSON.stringify(pd));
  await db.query("update public.trait_pieces set escrow = 'market' where id = $1", [P.spare]);
  if ((await piece(db, P.spare)).chest_id !== null) bad('CH-5 a listed Rare is still in a chest');
  await db.query('update public.hr_hunt_config set enabled = true where id');
  await db.query('update public.player_state set level_xp = 0 where user_id = $1 and slot = 0', [S]);   // the Cellar is a new hero's
  await db.query("update public.trait_pieces set worn_slot = null, worn_equip_slot = null, worn_at = null where id = $1", [P.worn]);
  await db.query('delete from public.player_equipment where user_id = $1 and slot = 0', [S]);
  await db.query("insert into public.player_equipment (user_id, slot, equip_slot, item_id) values ($1, 0, 'weapon', 'practice_sword')", [S]);
  await bag(db, ['cooked_shrimp']);
  const enter = await asClient(db, S, "select public.hr_hunt_enter(0, 'mill_cellar', jsonb_build_array(jsonb_build_object('item', 'cooked_shrimp', 'qty', 9)), 0, null, $1::uuid)", [idem()]);
  if (!enter || enter.ok !== true) throw new Error('HARNESS: the hunt was refused: ' + short(enter));
  const out = await put(db, C2, [d], null), rare = await put(db, C2, null, [P.cheap]);
  if (!out || out.error !== 'hunt_open' || await chestOf(db, d) !== C1) bad('CH-4 a stack moved during a hunt: ' + short(out));
  if (!rare || rare.error !== 'hunt_open' || (await piece(db, P.cheap)).stored) bad('CH-4 a Rare moved during a hunt: ' + short(rare));

  /* CH-6 */
  const nm = await name(db, C1, '  Herb   Store ');
  if (!nm || nm.ok !== true || JSON.stringify(nm.depot.names) !== JSON.stringify({ [C1]: 'Herb Store' })) bad('CH-6 the name answered ' + short(nm) + ' ' + JSON.stringify(nm && nm.depot && nm.depot.names));
  for (const [ch, x, want] of [[C1, 'ab', 'bad_name'], [C1, 'x'.repeat(21), 'bad_name'], [C1, '<b>Herbs</b>', 'bad_name'], [C3, 'Herbs', 'unknown_chest'], [null, 'Herbs', 'unknown_chest']]) {
    const r = await name(db, ch, x);
    if (!r || r.error !== want) bad('CH-6 ' + ch + ' named ' + x + ' answered ' + short(r)); }
  const seen = await one(db, 'select public.hr_state_of($1::uuid, 0)', [OTHER]);
  if (JSON.stringify(seen.depot.names) !== '{}' || JSON.stringify(seen.depot.in) !== '{}') bad('CH-6 another account is told ' + JSON.stringify([seen.depot.names, seen.depot.in]));
  const read = await asClient(db, OTHER, 'select count(*) from public.account_chest_names', []).catch((x) => String(x.message));
  if (!/permission denied/.test(String(read))) bad('CH-6 a client reads the names table: ' + read);
  const back = await name(db, C1, null);
  if (!back || JSON.stringify(back.depot.names) !== '{}') bad('CH-6 its own name did not come back: ' + short(back));
  if (!depot0 || depot0.depot.cap !== BASE + SIZE[C1] + SIZE[C2]) bad('CH-2 the capacity of all chests reads ' + (depot0 && depot0.depot.cap));

  /* CH-2, last: every chest full, and a row nobody chose a chest for */
  const left = all.filter((x) => !kinds.includes(x) && ![a, b, c, d, e, f, g].includes(x));
  const free = Number(await one(db, 'select public.hr_depot_cap($1::uuid) - (select count(*) from public.account_bank where user_id = $1)', [S]));
  await fill(db, S, left.slice(0, free + 1));
  const z = await sizes(db);
  if (z[START] !== BASE + 1 || z[C1] !== SIZE[C1] || z[C2] !== SIZE[C2]) bad('CH-2 every chest full and one more kind: ' + JSON.stringify(z));
  return problems;
}

const PUT = 'public.hr_storage_chest_put(integer,text,text[],uuid[])', MOVE = 'public.hr_bank_move(integer,text,bigint,text,uuid,text)',
  MANY = 'public.hr_bank_move_many(integer,jsonb,uuid)', NAME = 'public.hr_storage_chest_name(integer,text,text)', ROW = 'public.hr_bank_row_chest()';
const MUTANTS = [
  { name: 'the rows already there are not placed', file: true, find: 'and r.n > c.upto - c.stacks and r.n <= c.upto', repl: 'and false', want: /^CH-1 135/ },
  { name: 'a second apply places them again', file: true, find: "and table_name = 'account_bank' and column_name = 'chest_id') then\n    alter table public.account_bank add column chest_id text;",
    repl: "and table_name = 'account_bank' and column_name = 'nope') then\n    alter table public.account_bank add column if not exists chest_id text; update public.account_bank set chest_id = null;", want: /^CH-1 a second/ },
  { name: 'a new kind is always the starter chest\'s', fn: ROW, find: "if public.hr_storage_chest_room(new.user_id, 'starter_chest') > 0 then", repl: 'if true then', want: /^CH-2 two/ },
  { name: 'the named chest is not read', fn: MOVE, find: "v_place := p_dir = 'deposit' and", repl: 'v_place := false and', want: /^CH-3 a new kind/ },
  { name: 'a named chest takes a stored kind with it', fn: MOVE, find: 'and not exists (select 1 from public.account_bank where user_id = v_uid and item_id = p_item)', repl: '', want: /^CH-3 a new kind/ },
  { name: 'a full chest takes one more', fn: MOVE, find: 'if v_room < 1 then', repl: 'if false then', want: /^CH-3 a full/ },
  { name: 'a bulk press fills a chest past its size', fn: MANY, find: 'if v_place and v_room > 0 then', repl: 'if v_place then', want: /^CH-3 a bulk press:/ },
  { name: 'a bulk press takes a chest not built', fn: MANY, find: 'if v_room is null then', repl: 'if false then', want: /^CH-3 a bulk press with/ },
  { name: 'a press writes a row a stack', fn: 'public.hr_bank_move_stack(uuid,integer,text,bigint,text,integer)', find: "= 'on' then return null; end if;", repl: "= 'never' then return null; end if;", want: /^CH-7 a press of three/ },
  { name: 'a press writes no row', fn: MANY, find: "where d.items <> '{}'::jsonb", repl: 'where false', want: /^CH-7 a press of three/ },
  { name: 'a press forgets a stack', fn: MANY, find: 'then v_in := v_in || jsonb_build_object(v_item, v_qty);', repl: 'then v_in := jsonb_build_object(v_item, v_qty);', want: /^CH-7 a press of three/ },
  { name: 'a move ignores the size', fn: PUT, find: 'if v_in > 0 and v_in > v_room then', repl: 'if false then', want: /^CH-4 two stacks/ },
  { name: 'a move takes a worn Rare', fn: PUT, find: 'if v_why is not null then', repl: 'if false then', want: /^CH-4 a worn|^THREW .*trait_pieces_stored_free/ },
  { name: 'a move asks no owner', fn: PUT, find: 'where user_id = v_uid and id = any (v_pieces) order by id for update', repl: 'where id = any (v_pieces) order by id for update', want: /^CH-4 another account's Rare/ },
  { name: 'a stack moves during a hunt', fn: PUT, find: 'if public.hr_hunt_away(v_s.hunt_id) then', repl: 'if false then', want: /^CH-4 a stack moved/ },
  { name: 'a Rare moves during a hunt', fn: PUT, find: 'if public.hr_hunt_away(v_s.hunt_id) then', repl: 'if cardinality(v_items) > 0 and public.hr_hunt_away(v_s.hunt_id) then', want: /^CH-4 a Rare moved/ },
  { name: 'the same move counts again', fn: PUT, find: 'if v_moved + v_n > 0 then', repl: 'if true then', want: /^CH-4 the same press/ },
  { name: 'the section keeps every chest to itself', fn: 'public.hr_depot_view(uuid,integer)', find: 'b.chest_id is not null group by', repl: 'false group by', want: /^CH-4 the move answered/ },
  { name: 'a Rare out of Storage keeps its chest', also: 'drop trigger hr_piece_unchest on public.trait_pieces; alter table public.trait_pieces drop constraint trait_pieces_chest_stored', want: /^CH-5 a Rare taken/ },
  { name: 'any name goes', fn: NAME, find: "if coalesce(v_ok->>'ok', '') <> 'true' then", repl: 'if false then', want: /^CH-6 |^THREW .*account_chest_names/ },
  { name: 'a client reads every name', also: 'alter table public.account_chest_names disable row level security; grant select on public.account_chest_names to authenticated', want: /^CH-6 a client/ },
];

async function main() {
  const same = (s) => s;
  if (process.argv.includes('--mutate')) {
    let escaped = 0;
    for (const m of MUTANTS) {
      const boot = async () => {
        const b = await bootReplay();
        if (m.fn) {
          const def = (await one(b.db, 'select pg_get_functiondef($1::regprocedure)', [m.fn])).replace(/\r/g, '');
          if (!def.includes(m.find)) throw new Error('HARNESS: ' + m.fn + ' has no ' + JSON.stringify(m.find.slice(0, 60)));
          await b.db.exec(def.replace(m.find, () => m.repl));
        }
        if (m.also) await b.db.exec(m.also);
        return b;
      };
      let got = [];
      try {
        got = m.file ? await placed((sql) => { if (!sql.includes(m.find)) throw new Error('HARNESS: the file has no ' + m.find.slice(0, 60)); return sql.replace(m.find, () => m.repl); }) : await theCase(boot);
      } catch (e) { got = ['THREW ' + String(e && e.message).slice(0, 200)]; }
      await closeReplays();
      if (got.some((p) => /HARNESS/.test(p))) { console.log('  HARNESS ' + m.name + ': ' + got.find((p) => /HARNESS/.test(p))); process.exitCode = 2; return; }
      const hit = got.find((p) => m.want.test(p));
      if (!hit) escaped++;
      console.log('  ' + (hit ? 'caught ' : 'ESCAPED') + ' ' + m.name + ': ' + (hit || got[0] || 'every check held').slice(0, 160));
    }
    console.log('storage-chests-apart --mutate: ' + (escaped ? escaped + ' ESCAPED' : MUTANTS.length + '/' + MUTANTS.length + ' caught'));
    process.exitCode = escaped ? 1 : 0;
    return;
  }
  const problems = await placed(same);
  await closeReplays();
  problems.push(...await theCase(() => bootReplay()));
  await closeReplays();
  for (const p of problems) console.log('  ✗ ' + p);
  console.log(problems.length ? 'storage-chests-apart: ' + problems.length + ' problem(s)' : '✓ storage-chests-apart: each chest holds its own kinds inside its size, a move keeps every count, a press writes one journal row, nothing moves during a hunt, and a name is its account\'s alone');
  process.exitCode = problems.length ? 1 : 0;
}
if (isMain(import.meta.url)) await main();
