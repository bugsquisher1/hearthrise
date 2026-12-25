#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/step-back.mjs — A RELEASE THAT CHANGES TABLES IS UNDONE WHOLE, WITH NOTHING PLAYERS DID SINCE LOST.
//
//   node tests/step-back.mjs            the replayed chain, a keep, a planted release that does every hard thing, play, the step back
//   node tests/step-back.mjs --mutate   the same with each part of the step back taken out: each must go red
//
// ci-step: db-replay-9 | Step back - a release that drops tables is undone whole, and play since it stays
// ci-run: node tests/step-back.mjs
// ci-run: node tools/mutant-gate.mjs node tests/step-back.mjs --mutate
//
// mutant-anchors: none — --mutate takes steps out through tools/lib/step-back.mjs BACK_STEPS
//
// WHY (2026-12-24). tools/rollback.local.mjs puts function bodies back. A release that drops a table those bodies read could not be undone but
// from a backup, up to a day old. tools/lib/step-back.mjs keeps what the release changes and puts it back in one transaction. The planted
// release drops, adds and reshapes on the chain's own tables, so the comparison runs over every object the live database has.
// ════════════════════════════════════════════════════════════════════════
import { isMain } from './_is-main.mjs';
import { bootReplay, closeReplays } from './schema-replay.mjs';
import { catalogueTables, keepSql, backSql, giveBackSql, ASIDE_SCHEMA, BACK_STEPS, KEEP_SCHEMA } from '../tools/lib/step-back.mjs';

const U = '00000000-0000-4000-8000-00000057e9b0';
/* the chain's end plus what the planted release will take away */
const BEFORE = `
create table public.hr_sb_map (id text primary key, n int not null default 3 check (n > 0));
alter table public.hr_sb_map enable row level security;
create policy sb_read on public.hr_sb_map for select to authenticated using (n > 0);
revoke all on public.hr_sb_map from anon, authenticated;
grant select on public.hr_sb_map to authenticated;
comment on table public.hr_sb_map is 'the old map';
insert into public.hr_sb_map values ('a', 1), ('b', 2);
create table public.hr_sb_row (id text primary key, was int, kind text not null default 'x' check (kind in ('x', 'y')));
insert into public.hr_sb_row values ('one', 7, 'x'), ('two', 8, 'y');
alter table public.hr_sb_row add column must text not null default 'm';
create table public.hr_sb_ground (id text primary key);
create table public.hr_sb_ground_row (id text references public.hr_sb_ground (id), n int, primary key (id, n));
insert into public.hr_sb_ground values ('old');
insert into public.hr_sb_ground_row values ('old', 1);
drop table public.company_imbue_hours;
create index sb_was on public.hr_sb_row (was);
create function public.hr_sb_read(p text) returns int language sql stable set search_path = public, pg_catalog as $f$ select n from public.hr_sb_map where id = p $f$;
revoke all on function public.hr_sb_read(text) from public, anon;
grant execute on function public.hr_sb_read(text) to authenticated;
create function public.hr_sb_gone() returns trigger language plpgsql as $f$ begin return new; end $f$;
create trigger sb_old after insert on public.hr_sb_row for each row execute function public.hr_sb_gone();
insert into public.hr_items select (jsonb_populate_record(i, '{"item_id":"planted_arrows","name":"Planted Arrows"}')).* from public.hr_items i where i.item_id = 'steel_arrows';
insert into public.hr_trade_recipes select (jsonb_populate_record(r, '{"recipe":"arrow_b9","face":"planted_arrows","name":"Fletch Planted Arrows"}')).* from public.hr_trade_recipes r where r.recipe = 'arrow_b2';
insert into auth.users (id) values ('${U}') on conflict do nothing;
insert into public.player_state (user_id, slot) values ('${U}', 0) on conflict do nothing;
insert into public.player_inventory (user_id, slot, item_id, qty) values ('${U}', 0, 'iron_arrows', 40), ('${U}', 0, 'planted_arrows', 3);`;
/* an imbuement the old game has no rule for, and the saved hours, a table it does not have */
const IMBUES = `insert into public.hr_items select (jsonb_populate_record(i, '{"item_id":"imbue_planted","name":"Planted Edge"}')).* from public.hr_items i where i.item_id = 'imbue_might_1';
insert into public.hr_imbue_rules select (jsonb_populate_record(r, '{"imbue_id":"planted_edge","key":"planted","item_id":"imbue_planted"}')).* from public.hr_imbue_rules r where r.imbue_id = 'might_1';
create table public.company_imbue_hours (user_id uuid not null, imbue_id text not null, ms_left bigint not null, updated_at timestamptz not null default now(), primary key (user_id, imbue_id));`;
export const RELEASE = `
drop trigger sb_old on public.hr_sb_row;
drop function public.hr_sb_gone();
drop function public.hr_sb_read(text);
create function public.hr_sb_read(p text) returns text language sql stable as $f$ select 'new' $f$;
drop table public.hr_sb_map;
insert into public.hr_sb_ground values ('new');
insert into public.hr_sb_ground_row values ('new', 1);
create table public.hr_sb_roads (id text primary key);
insert into public.hr_sb_roads values ('r');
create function public.hr_sb_new() returns int language sql as $f$ select 1 $f$;
drop index public.sb_was;
alter table public.hr_sb_row drop constraint hr_sb_row_kind_check;
alter table public.hr_sb_row drop column was, add column takes text;
update public.hr_sb_row set kind = 'z', takes = 'q';
alter table public.hr_sb_row alter column must drop not null;
insert into public.hr_sb_row (id, kind, must) values ('three', 'z', null);
${IMBUES}
insert into public.hr_items select (jsonb_populate_record(i, '{"item_id":"planted_bolts","name":"Planted Bolts"}')).* from public.hr_items i where i.item_id = 'planted_arrows';
insert into public.hr_trade_recipes select (jsonb_populate_record(r, '{"recipe":"bolt_b9","kind":"bolt","face":"planted_bolts","name":"Fletch Planted Bolts"}')).* from public.hr_trade_recipes r where r.recipe = 'arrow_b9';
insert into public.hr_items select (jsonb_populate_record(i, '{"item_id":"planted_scythe","name":"Planted Scythe"}')).* from public.hr_items i where i.item_id = 'iron_sword';
create function public.hr_sb_tell() returns trigger language plpgsql as $f$ begin return new; end $f$;
create trigger sb_new after insert on public.hr_sb_row for each row execute function public.hr_sb_tell();
alter table public.player_state add column sb_pick int;`;
/* what players do on the new game */
const PLAY = `
update public.player_state set sb_pick = 4, level_xp = level_xp + 5000 where user_id = '${U}';
update public.player_inventory set qty = qty + 9 where user_id = '${U}' and item_id = 'iron_arrows';
insert into public.player_inventory (user_id, slot, item_id, qty) values ('${U}', 0, 'planted_bolts', 11);
insert into public.account_bank (user_id, item_id, qty) values ('${U}', 'planted_bolts', 6);
delete from public.player_equipment where user_id = '${U}' and equip_slot = 'weapon';
insert into public.player_equipment (user_id, slot, equip_slot, item_id) values ('${U}', 0, 'weapon', 'planted_scythe'), ('${U}', 0, 'shield', 'planted_scythe') on conflict (user_id, slot, equip_slot) do update set item_id = excluded.item_id;
insert into public.player_inventory (user_id, slot, item_id, qty) values ('${U}', 0, 'planted_scythe', 2);
insert into public.account_bank (user_id, item_id, qty) values ('${U}', 'planted_scythe', 4);
select public.hr_hunt_enter_for('${U}', 0, 'mosslight_glade', '[]'::jsonb, 0, null);
insert into public.hunt_equip_pending (session_id, user_id, slot, equip_slot, item_id, lands_at, intent_id)
  select s.id, s.user_id, 0, 'weapon', 'planted_scythe', now(), gen_random_uuid() from public.hunt_sessions s where s.user_id = '${U}' and s.ended_at is null;
set constraints all immediate;
insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, signature, hunt_id, step, depth, instance_id, kill_unit, at_ms)
  values ('${U}', 0, 'planted_scythe', 'weapon', 20, 'signature', '[]', 'x', 'mosslight_glade', 1, 1, gen_random_uuid(), 1, 1);
insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, kill_unit, at_ms, session_id, worn_slot, worn_equip_slot, worn_at)
  select '${U}', 0, 'planted_scythe', 'weapon', 20, 'rare', '[{"id":"planted","rank":1}]', 'mosslight_glade', 1, 1, gen_random_uuid(), 2, 1, s.id, 0, 'weapon', now() from public.hunt_sessions s where s.user_id = '${U}' and s.ended_at is null;
insert into public.account_wallet (user_id, gold) values ('${U}', 50) on conflict do nothing;
insert into public.cache_offers (user_id, slot, id, item_id, offers) values ('${U}', 0, gen_random_uuid(), 'cache_mosslight_glade', '[{"kind":"gear","item":"planted_scythe","qty":1},{"kind":"coin","qty":5}]');
insert into public.trade_jobs (user_id, slot, idem, recipe, kind, trade, face, band, rung, level, count, fee, inputs, took, seed, started_at, ends_at)
  select '${U}', 0, gen_random_uuid(), r.recipe, r.kind, r.trade, r.face, r.band, r.rung, 40, 1, 0, r.inputs, '{}', 7, now() - interval '9 hours', now() - interval '1 hour' from public.hr_trade_recipes r where r.recipe = 'bolt_b9';
insert into public.hero_worn_imbue (user_id, slot, equip_slot, imbue_id, band, quality, ms_left) values ('${U}', 0, 'weapon', 'planted_edge', 25, 'plain', 3600000), ('${U}', 0, 'body', 'iron_ward_1', 25, 'plain', 3600000);
insert into public.company_imbue_hours (user_id, imbue_id, ms_left) values ('${U}', 'planted_edge', 7200000), ('${U}', 'might_1', 1800000);`;

const SHAPE = `select string_agg(x, E'\\n' order by x) as shape from (
  select 'col ' || table_name || '.' || column_name || ' ' || data_type || ' ' || is_nullable || ' ' || coalesce(column_default, '') as x from information_schema.columns where table_schema = 'public'
  union all select 'con ' || conrelid::regclass || ' ' || conname || ' ' || pg_get_constraintdef(oid) from pg_constraint where connamespace = 'public'::regnamespace and conrelid <> 0
  union all select 'idx ' || indexdef from pg_indexes where schemaname = 'public'
  union all select 'trg ' || pg_get_triggerdef(oid) from pg_trigger where not tgisinternal
  union all select 'pol ' || tablename || policyname || roles::text || coalesce(qual, '') from pg_policies where schemaname = 'public'
  union all select 'tab ' || oid::regclass || relrowsecurity || coalesce(relacl::text, '') || coalesce(obj_description(oid), '') from pg_class where relnamespace = 'public'::regnamespace and relkind in ('r', 'p')
  union all select 'fn ' || oid::regprocedure || md5(prosrc) || pg_get_function_result(oid) || (select string_agg(a.grantee::text, ',' order by a.grantee) from aclexplode(coalesce(proacl, acldefault('f', proowner))) a) from pg_proc where pronamespace = 'public'::regnamespace
  union all select 'row ' || to_jsonb(m)::text from public.hr_sb_map m union all select 'row ' || to_jsonb(m)::text from public.hr_sb_row m
  union all select 'ground ' || id from public.hr_sb_ground
  union all select 'item ' || item_id from public.hr_items) s`;

/** One rehearsal in a transaction that is rolled back: the problems it met. */
export async function rehearse(db, k = {}) {
  const bad = [];
  const one = async (sql) => (await db.query(sql)).rows[0];
  await db.exec('begin');
  try {
    await db.exec(BEFORE);
    const read = async () => { await db.exec('set local search_path = public'); return (await one(SHAPE)).shape; };   // one path, so names read alike
    const shape = await read();
    await db.exec(keepSql({ release: 'planted', tables: catalogueTables([RELEASE]) }));
    await db.exec('set local search_path = public');
    await db.exec(RELEASE);
    await db.exec(PLAY);
    const xp = await one(`select level_xp::text as x, version::int as v from public.player_state where user_id = '${U}'`);
    try { await db.exec(backSql(k)); } catch (e) { return [`the step back refused: ${e.message}`]; }
    let now;
    try { now = await read(); } catch (e) { return [`the old map does not read: ${e.message}`]; }
    if (now !== shape) {
      const a = new Set(shape.split('\n')), b = new Set(now.split('\n'));
      bad.push(`not as it stood: ${[...[...a].filter((x) => !b.has(x)).map((x) => `- ${x}`), ...[...b].filter((x) => !a.has(x)).map((x) => `+ ${x}`)].slice(0, 6).join('; ').slice(0, 600)}`);
    }
    const p = await one(`select level_xp::text as x, version::int as v from public.player_state where user_id = '${U}'`);
    if (p.x !== xp.x) bad.push(`the hero's Level XP moved: ${xp.x} -> ${p.x}`);
    if (!(p.v > xp.v)) bad.push('the hero\'s version did not rise: an open page keeps the new game\'s state');
    const bag = (await db.query(`select item_id || ' ' || qty as s from public.player_inventory where user_id = '${U}' and item_id ~ 'arrows|bolts' union all select 'storage ' || item_id || ' ' || qty from public.account_bank where user_id = '${U}' and item_id ~ 'arrows|bolts' order by 1`)).rows.map((r) => r.s).join(', ');
    if (bag !== 'iron_arrows 49, planted_arrows 14, storage planted_arrows 6') bad.push(`the hero's shots: ${bag}`);
    /* a job of the new item, open through the step back, settles into its old twin */
    const job = await one(`select recipe, kind, face, "out" as out from public.trade_jobs where user_id = '${U}'`);
    const end = (await one(`select public.hr_trade_job_close('${U}', 0, now(), false) as r`)).r;
    const made = await one(`select coalesce((select sum(qty) from public.account_bank where user_id = '${U}' and item_id = 'planted_arrows'), 0)::int + coalesce((select sum(qty) from public.company_stock where user_id = '${U}' and item_id = 'planted_arrows'), 0)::int as arrows,
      (select count(*) from public.account_bank b where b.user_id = '${U}' and not exists (select 1 from public.hr_items i where i.item_id = b.item_id))::int as unknown`);
    if (job.recipe !== 'arrow_b9' || job.face !== 'planted_arrows' || job.kind !== 'bolt' || made.arrows !== 6 + job.out || made.unknown) bad.push(`the open job: ${JSON.stringify({ job, made, end }).slice(0, 400)}`);
    const wait = (await one('show statement_timeout')).statement_timeout;
    if (wait !== '30s') bad.push(`every save would wait ${wait} for a step back that hangs, not 30s`);
    const lost = await one(`select (select count(*) from ${KEEP_SCHEMA}."lost:player_state")::int as p, (select count(*) from ${KEEP_SCHEMA}."lost:hr_sb_roads")::int as r`).catch((e) => ({ why: e.message }));
    if (lost.p !== 1 || lost.r !== 1) bad.push(`what the release added was not set aside: ${JSON.stringify(lost)}`);
    /* an item with no twin leaves the old game whole, the hero is not left bare, and once its release is on again each comes to Storage, one time */
    const has = async () => (await one(`select (select item_id from public.player_equipment where user_id = '${U}' and equip_slot = 'weapon') || ' ' || coalesce((select sum(qty) from public.player_inventory where user_id = '${U}' and item_id = 'planted_scythe'), 0) || ' '
      || coalesce((select sum(qty) from public.account_bank where user_id = '${U}' and item_id = 'planted_scythe'), 0) || ' ' || (select count(*) from public.trait_pieces where user_id = '${U}' and base = 'planted_scythe') as h`)).h;
    const found = async () => JSON.stringify(await one(`select (select value from public.player_progress where user_id = '${U}' and key = 'life:rares') as life, (select n from public.rare_rounds where user_id = '${U}') as round`));
    const without = await has(), finds = await found();
    /* an imbuement's hours go by its name: the unknown one leaves the hero, the known one stays on, and no hour is lost */
    const worn = async () => (await one(`select string_agg(imbue_id || ' ' || ms_left, ', ' order by imbue_id) as w from public.hero_worn_imbue where user_id = '${U}'`)).w;
    if (await worn() !== 'iron_ward_1 3600000') bad.push(`the hero wears ${await worn()} in the old game`);
    const cache = await one(`select (select count(*) from public.cache_offers where user_id = '${U}')::int as open, (select qty from public.account_bank where user_id = '${U}' and item_id = 'cache_mosslight_glade')::int as kept,
      (select gold from public.player_ledger where user_id = '${U}' and intent = 'step_back' and item_id = 'cache_mosslight_glade')::int as paid, (select fee from public.hr_cache_grounds where item_id = 'cache_mosslight_glade')::int as fee`);
    if (cache.open !== 0 || cache.kept !== 1 || cache.paid !== cache.fee || !cache.fee) bad.push(`an opened cache with a new item in it: ${JSON.stringify(cache)}`);
    /* goods of a clan that has since closed */
    await db.exec(`insert into ${ASIDE_SCHEMA}.rows (release, tbl, item_id, was) values ('planted', 'clan_stores', 'planted_scythe', jsonb_build_object('clan_id', gen_random_uuid(), 'item_id', 'planted_scythe', 'qty', 3))`);
    if (without !== 'practice_club 0 0 0') bad.push(`a new item the old game has no row for: ${without}`);
    const early = await db.exec('savepoint g').then(() => db.exec(giveBackSql())).then(() => 'ran', () => 'refused');
    if (early !== 'refused') bad.push('items were given back into a game that has no row for them');
    await db.exec(`rollback to savepoint g; insert into public.hr_items select (jsonb_populate_record(i, '{"item_id":"planted_scythe","name":"Planted Scythe"}')).* from public.hr_items i where i.item_id = 'iron_sword'; ${IMBUES}`);
    for (const turn of ['first', 'second']) {
      await db.exec(giveBackSql());
      await db.exec('drop table pg_temp.sb_back');
      const back = await has();
      if (back !== 'practice_club 0 8 2') bad.push(`the ${turn} give back: ${back}, not the eight and the two Rares in Storage`);
      const hours = (await one(`select string_agg(imbue_id || ' ' || ms_left, ', ' order by imbue_id) as h from public.company_imbue_hours where user_id = '${U}'`)).h;
      if (hours !== 'might_1 1800000, planted_edge 10800000' || await worn() !== 'iron_ward_1 3600000') bad.push(`the ${turn} give back of an imbuement's hours: saved ${hours}, worn ${await worn()}`);
    }
    if (await found() !== finds || !/"round":1/.test(finds)) bad.push(`a Rare given back counts as found again: ${finds}, then ${await found()}`);
    const again = await db.exec(`savepoint s`).then(() => db.exec(backSql(k))).then(() => 'ran', () => 'refused');
    if (again !== 'refused') bad.push('a second step back ran');
  } finally { await db.exec('rollback'); }
  return bad;
}

async function main() {
  const { db } = await bootReplay({ raw: true });
  try {
    const clean = await rehearse(db).catch((e) => [`threw: ${e.message}`]);
    for (const b of clean) console.log(`  ✗ ${b}`);
    if (clean.length || !process.argv.includes('--mutate')) { console.log(clean.length ? 'step-back: RED' : 'step-back: every table, row and function back as it stood, and the play since it kept'); return clean.length ? 1 : 0; }
    let missed = 0;
    /* the check itself is proved beside another part gone: alone it only watches */
    const cases = [...Object.keys(BACK_STEPS).filter((s) => s !== 'check').map((s) => [`the step "${s}" taken out`, { [s]: false }])];
    for (const [label, k] of cases) {
      const r = await rehearse(db, k).catch((e) => [`threw: ${e.message}`]);
      console.log(`  ${r.length ? 'CAUGHT' : 'MISSED'} ${label}${r.length ? ` (${r[0].slice(0, 110)})` : ''}`);
      if (!r.length) missed++;
    }
    const held = await rehearse(db, { grants: false }).catch((e) => [e.message]), open = await rehearse(db, { grants: false, check: false }).catch((e) => [e.message]);
    const bites = /refused: step back: did not come back as kept/.test(held[0] || '') && /not as it stood/.test(open[0] || '');
    console.log(`  ${bites ? 'CAUGHT' : 'MISSED'} the check taken out: a step back that forgets a grant is taken instead of refused`);
    if (!bites) missed++;
    console.log(missed ? `step-back --mutate: ${missed} missed` : `step-back --mutate: ${cases.length + 1}/${cases.length + 1} caught`);
    return missed ? 1 : 0;
  } finally { await closeReplays(); }
}
if (isMain(import.meta.url)) { try { process.exitCode = await main(); } catch (e) { console.error(e); process.exitCode = 2; } }
