-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3620-collection.sql — THE COLLECTION: EVERY TRAIT AND SIGNATURE AN ACCOUNT HAS FOUND, KEPT FOR GOOD
--   (claude/project-thread-uiz06f, 2026-12-29; Tyler: "Take what works on other games that people are familiar with, add it into ours").
--
-- STATUS: supabase/migration-notes/3620-collection.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 1511-rare-sealed.sql (trait_pieces.unopened), 1647-hunt-log.sql (the read it restates), 1992-store-buyback.sql (the setting that marks a piece bought back) and 2672-hearth-molds.sql.
-- EDGE-ORDER: either. CLIENT: either; a page without it, or a server without it, leaves the count out.
--
-- WHY: a Rare sold or traded leaves trait_pieces, so nothing could say "found before", "3 of 13 on this ground" or "first found at Level 17".
--   The items a kill drops are kept already (hunt_density.found, 1647). Only the pieces were missing.
-- WHAT:
--   account_finds                NEW. One row an account and find: how many, and the first one's ground, hero, Level and time. No client role reads or writes it.
--   hr_find_noted()              A piece counts once its account may see what it is: as it lands, or, one that lands sealed (1510-rare-open.sql), as it is opened, so
--                                the record never tells what a Seal holds (1511-rare-sealed.sql). A piece bought back was counted when it was found; a mold is no find. A sale on the Market
--                                moves the row (an update), so what a player bought is never counted as found.
--   hr_hunt_log()                also answers `finds`: { trait: { id: [n, ground, slot, level, first_ms] }, signature: { ... } }. Same gate, same caller's own rows.
-- THE PAST: read once from the journal (intents trait_piece, signature_piece, cache_piece), which names each piece's Traits, ground and time. A find made
--   before the journal's first row is not known. An old find's Level is not known either, and is left null, never guessed.
-- VALUE: none. Nothing here pays, prices or gates; it is a record. EXPLOIT SURFACE: none new: no verb, and the only writer is the trigger.
-- COST: one insert a Trait found (a few a day a hero), nothing on any other settle. The read is by the primary key's first column.
-- REVERSIBLE: drop the trigger and hr_find_noted; re-run 1647's hr_hunt_log; keep the table.
-- ════════════════════════════════════════════════════════════════════════

do $mig$
begin
  if to_regprocedure('public.hr_hunt_log()') is null or to_regclass('public.trait_pieces') is null or to_regclass('public.hr_account_data_map') is null
     or to_regprocedure('public.hr_level_of(uuid,integer)') is null or to_regprocedure('public.hr_piece_unopened()') is null then
    raise exception '3620 PRECONDITION: 1647-hunt-log.sql, 1071-trait-pieces.sql, 1510-rare-open.sql and 1322-account-privacy.sql first'; end if;
end $mig$;

-- ── §1 THE RECORD ──
create table if not exists public.account_finds (
  user_id  uuid not null references auth.users (id) on delete cascade,
  kind     text not null check (kind in ('trait', 'signature')),
  find_id  text not null check (find_id ~ '^[a-z0-9_]{1,64}$'),
  n        int  not null default 1 check (n > 0),
  hunt_id  text check (hunt_id is null or hunt_id ~ '^[a-z0-9_]{1,64}$'),
  slot     int  not null check (slot >= 0),
  level    int  check (level is null or level >= 1),
  first_at timestamptz not null default now(),
  primary key (user_id, kind, find_id)
);
comment on table public.account_finds is '3620-collection.sql: each Trait and Signature an account has found: how many, and the first one''s ground, hero, Level and time. Written only by hr_find_noted. Server only.';
alter table public.account_finds enable row level security;
revoke all on table public.account_finds from public, anon, authenticated, service_role;
insert into public.hr_account_data_map (tbl, col, purge, export, also, redact, why) values
  ('account_finds', 'user_id', 'fk', 'own', '{}', '{}', 'The Traits and Signatures the account has found. Goes with the account by its foreign key.')
  on conflict (tbl, col) do update set purge = excluded.purge, export = excluded.export, also = excluded.also, redact = excluded.redact, why = excluded.why;

-- ── §2 THE WRITE, as a piece lands open or is opened ──
create or replace function public.hr_find_noted()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare p public.trait_pieces;
begin
  -- COLLECTION (3620-collection.sql): one bought back from the store was counted when it was found (1992-store-buyback.sql).
  if current_setting('hr.buyback', true) = 'on' then return null; end if;
  -- opened by being given away or rerolled in the same write: the find is its finder's, as it was found
  if tg_op = 'UPDATE' then p := old; else p := new; end if;
  insert into public.account_finds as f (user_id, kind, find_id, hunt_id, slot, level, first_at)
    select p.user_id, x.kind, x.id, p.hunt_id, p.found_slot, greatest(1, public.hr_level_of(p.user_id, p.found_slot)), to_timestamp(p.at_ms / 1000.0)
      from (select 'signature' as kind, p.signature as id where p.signature is not null
            union
            select 'trait', e.value->>'id' from jsonb_array_elements(p.traits) e where p.signature is null and e.value->>'id' ~ '^[a-z0-9_]{1,64}$') x
     order by x.kind, x.id
    on conflict (user_id, kind, find_id) do update set n = f.n + 1;
  return null;
end $fn$;
revoke all on function public.hr_find_noted() from public, anon, authenticated, service_role;
drop trigger if exists hr_find_noted on public.trait_pieces;
create trigger hr_find_noted after insert on public.trait_pieces
  for each row when (new.rarity <> 'mold' and not new.unopened) execute function public.hr_find_noted();
drop trigger if exists hr_find_opened on public.trait_pieces;
create trigger hr_find_opened after update on public.trait_pieces
  for each row when (old.unopened and not new.unopened and old.rarity <> 'mold') execute function public.hr_find_noted();

-- ── §3 THE PAST, once: only into an account the record says nothing of, so a second apply changes nothing ──
with told as (
  select l.user_id, l.slot, l.at, l.meta->>'ground' as ground, 'signature' as kind, l.meta->>'signature' as id, l.meta->>'piece' as piece
    from public.player_ledger l where l.kind = 'trait' and l.intent in ('signature_piece', 'trait_piece', 'cache_piece') and l.meta->>'signature' is not null
  union all
  select l.user_id, l.slot, l.at, l.meta->>'ground', 'trait', e.value->>'id', l.meta->>'piece'
    from public.player_ledger l cross join lateral jsonb_array_elements(case when jsonb_typeof(l.meta->'traits') = 'array' then l.meta->'traits' else '[]'::jsonb end) e
   where l.kind = 'trait' and l.intent in ('trait_piece', 'cache_piece') and l.meta->>'signature' is null
), counted as (
  select t.user_id, t.kind, t.id, count(*)::int as n, (array_agg(t.ground order by t.at))[1] as ground, (array_agg(t.slot order by t.at))[1] as slot, min(t.at) as at
    from told t where t.id ~ '^[a-z0-9_]{1,64}$' and t.slot is not null and t.slot >= 0
     and not exists (select 1 from public.trait_pieces p where p.unopened and p.user_id = t.user_id and p.id::text = t.piece)   -- one still sealed counts as it is opened
   group by t.user_id, t.kind, t.id
)
insert into public.account_finds (user_id, kind, find_id, n, hunt_id, slot, level, first_at)
select c.user_id, c.kind, c.id, c.n, case when c.ground ~ '^[a-z0-9_]{1,64}$' then c.ground end, c.slot, null, c.at
  from counted c join auth.users u on u.id = c.user_id
 where not exists (select 1 from public.account_finds f where f.user_id = c.user_id)
on conflict (user_id, kind, find_id) do nothing;

-- ── §4 THE READ: 1647's, and the finds ──
create or replace function public.hr_hunt_log()
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  return jsonb_build_object('ok', true,
    'kills', coalesce((select jsonb_object_agg(k.slot::text, k.n)
                         from (select pp.slot, jsonb_object_agg(substring(pp.key from 17), pp.value) as n from public.player_progress pp
                                where pp.user_id = v_uid and pp.kind = 'stat' and pp.period_key = '' and pp.value > 0 and pp.key like 'ev:kill\_monster:%'
                                group by pp.slot) k), '{}'::jsonb),
    'found', coalesce((select jsonb_object_agg(g.hunt_id, g.items)
                         from (select x.hunt_id, jsonb_agg(distinct x.item order by x.item) as items
                                 from (select d.hunt_id, f.item from public.hunt_density d cross join lateral unnest(d.found) f(item) where d.user_id = v_uid
                                       union all
                                       select s.hunt_id, l.key from public.hunt_sessions s join public.hunt_session_tally t on t.session_id = s.id
                                         cross join lateral jsonb_each(t.loot) l
                                        where s.user_id = v_uid and s.ended_at is null and jsonb_typeof(l.value) = 'number' and l.value::text::numeric > 0) x
                                group by x.hunt_id) g), '{}'::jsonb),
    -- COLLECTION (3620-collection.sql): the Traits and Signatures ever found
    'finds', coalesce((select jsonb_object_agg(q.kind, q.rows)
                         from (select f.kind, jsonb_object_agg(f.find_id, jsonb_build_array(f.n, f.hunt_id, f.slot, f.level, (extract(epoch from f.first_at) * 1000)::bigint)) as rows
                                 from public.account_finds f where f.user_id = v_uid group by f.kind) q), '{}'::jsonb));
end $fn$;

-- ── §5 SELF-CHECK, executed and rolled back ──
-- (a) a find is counted, a second of it only adds one, and the first one's ground and time stand; a Very Rare counts both Traits; a Signature its name;
-- (b) a piece bought back and a mold are none, and a sealed one is none until it is opened, once; (c) selling it takes nothing away; (d) the read is the caller's own; (e) no client role touches it.
do $chk$
declare
  v_u constant uuid := '000000c0-0000-4000-a000-000000036201'; v_o constant uuid := '000000c0-0000-4000-a000-000000036202'; v jsonb; v_role text; i int := 0; r record; v_first timestamptz; v_shut uuid;
begin
  foreach v_role in array array['anon', 'authenticated', 'service_role'] loop
    if has_table_privilege(v_role, 'public.account_finds', 'select, insert, update, delete, truncate') then raise exception '3620 §5(e): % can touch account_finds', v_role; end if;
    if has_function_privilege(v_role, 'public.hr_find_noted()', 'execute') then raise exception '3620 §5(e): % can run hr_find_noted', v_role; end if;
  end loop;
  if not has_function_privilege('authenticated', 'public.hr_hunt_log()', 'execute') or has_function_privilege('anon', 'public.hr_hunt_log()', 'execute') then raise exception '3620 §5(e): who reads hr_hunt_log'; end if;
  perform public.hr_assert_grant_hygiene(true);
  if exists (select 1 from public.hr_account_unmapped() u where u.tbl = 'account_finds') then raise exception '3620 §5(e): account_finds is off the account map'; end if;
  begin
    insert into auth.users (id) values (v_u), (v_o);
    insert into public.hr_access_allowlist (user_id, note) values (v_u, '3620 probe'), (v_o, '3620 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception '3620 §5: hr_create_character refused: %', v->>'error'; end if;
    for r in select * from (values ('rare', '[{"id":"zz_one","rank":1}]'::jsonb, null::text, 'zz_ground_a', 'off'), ('rare', '[{"id":"zz_one","rank":2}]', null, 'zz_ground_b', 'off'),
                                   ('very_rare', '[{"id":"zz_one","rank":1},{"id":"zz_two","rank":1}]', null, 'zz_ground_b', 'off'), ('signature', '[]', 'zz_sig', 'zz_ground_b', 'off'),
                                   ('rare', '[{"id":"zz_back","rank":1}]', null, 'zz_ground_b', 'on'), ('mold', '[]', null, 'zz_ground_b', 'off')) x(rarity, traits, sig, ground, back) loop
      i := i + 1;
      perform set_config('hr.buyback', r.back, true);
      insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, signature, hunt_id, step, depth, instance_id, kill_unit, at_ms)
        values (v_u, 0, case r.rarity when 'mold' then 'hearth_mold' else 'bronze_helm' end, case r.rarity when 'mold' then 'mold' else 'head' end, 1, r.rarity, r.traits, r.sig, r.ground, 0, 1, gen_random_uuid(), i, 1000 + i);
    end loop;
    perform set_config('hr.buyback', 'off', true);
    v := public.hr_hunt_log()->'finds';
    if v->'trait'->'zz_one'->0 is distinct from '3'::jsonb or v->'trait'->'zz_one'->>1 is distinct from 'zz_ground_a' or v->'trait'->'zz_two'->0 is distinct from '1'::jsonb
       or v->'signature'->'zz_sig'->0 is distinct from '1'::jsonb or v->'trait'->'zz_one'->3 is distinct from '1'::jsonb then raise exception '3620 §5(a): the finds read %', v; end if;
    if v->'trait' ? 'zz_back' or (select count(*) from jsonb_object_keys(v->'trait')) <> 2 then raise exception '3620 §5(b): a piece bought back or a mold was counted: %', v; end if;
    insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, kill_unit, at_ms, unopened)
      values (v_u, 0, 'bronze_helm', 'head', 1, 'rare', '[{"id":"zz_shut","rank":1}]', 'zz_ground_b', 0, 1, gen_random_uuid(), 99, 2000, true) returning id into v_shut;
    if public.hr_hunt_log()->'finds' is distinct from v then raise exception '3620 §5(b): the record tells what a Seal holds'; end if;
    update public.trait_pieces set unopened = false, traits = '[{"id":"zz_new","rank":1}]' where id = v_shut;
    update public.trait_pieces set item_level = 2 where id = v_shut;
    v := public.hr_hunt_log()->'finds';
    if v->'trait'->'zz_shut' is distinct from '[1, "zz_ground_b", 0, 1, 2000]'::jsonb or v->'trait' ? 'zz_new' then raise exception '3620 §5(b): an opened Seal is not counted once, as it was found: %', v; end if;
    select first_at into v_first from public.account_finds where user_id = v_u and find_id = 'zz_one';
    delete from public.trait_pieces where user_id = v_u;
    if public.hr_hunt_log()->'finds' is distinct from v or (select first_at from public.account_finds where user_id = v_u and find_id = 'zz_one') is distinct from v_first then raise exception '3620 §5(c): a piece sold took its find along'; end if;
    perform set_config('request.jwt.claim.sub', v_o::text, true);
    if public.hr_hunt_log()->'finds' is distinct from '{}'::jsonb then raise exception '3620 §5(d): another account reads them'; end if;
    raise exception using errcode = 'HR620', message = '3620 complete - rolling back';
  exception when sqlstate 'HR620' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id in (v_u, v_o)) then raise exception '3620 §5: LEAKED a probe account'; end if;
  raise notice '3620-collection: every Trait and Signature found is kept with its first ground and time, once a piece, and read by its own account alone; all green';
end $chk$;
