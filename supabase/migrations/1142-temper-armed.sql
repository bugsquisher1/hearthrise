-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1142-temper-armed.sql — TEMPER ON STEPS ON FOR EVERYONE: the hr_flags switch `temper_steps` lit
--   (lane/arm-talents-temper, backend-architect, 2026-12-05; docs/design/redesign/12-targets.md section 23.8 item 4: "Temper ships dark and
--   is armed at release"; the pre-EA Security review 2026-12-04 is GO and covers S-8, S-20 and S-22, its lighting condition C-2 closed by
--   1130-lever-sweep.sql: hr_temper_rank and hr_temper_seat answer hunt_open while the hero hunts).
--
-- STATUS: supabase/migration-notes/1142-temper-armed.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 1063-flame-temper.sql (the switch row, seeded off `on conflict do
--   nothing`, so its re-apply never reverts this flip), 1069-gear-phase-b-flame-temper-catalogue.generated.sql and 1071-tp-im-server.sql
--   (the catalogue and the kit-priced verbs) and 1130-lever-sweep.sql (the hunt_open refusals, §0 refuses a chain without them). Applied as
--   ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- ── WHAT ─────────────────────────────────────────────────────────────────────
-- ONE ROW: hr_flags.temper_steps -> enabled true (updated_at now()). No table, grant, policy, catalogue row or number moves; every other
--   hr_flags row is compared before and after in the same block (inner_flame, imbuements, personal_loot stay as they are). §2 moves two
--   helpers a lit settle calls (hr_worn_level, hr_temper_rank_cap, hr_imbue_fee) from LANGUAGE sql to plpgsql, answers proved unchanged.
-- FROM THE NEXT CALL, for every hero: hr_temper_rank and hr_temper_seat stop answering not_open (their own checks stand: the Level a rank
--   opens at, the seat, the server's quote, the band's kit from the bag then Storage, the key under the hero's lock, hunt_open in a hunt);
--   the `temper_steps` section stops answering null; hr_perks_of's `temperSteps` carries each slot's seated ranks, which the engine's gear
--   part reads on the Danger scale (src/core/temper-steps.js, src/core/hunt/danger.js gearPartPm) at every settle, viewed or not.
--
-- ── CONCURRENCY AND IDEMPOTENCY ───────────────────────────────────────────────
-- One UPDATE on one primary key. A verb, section or settle reads the switch once per call (hr_flag_on, STABLE): off or on, never half. A
--   rank bought is bought in town only (1130), so a hunt reads the same ranks at every window of the hunt, on either door. The UPDATE matches
--   only a row still off, so a second apply writes nothing: byte-identical.
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- Two client verbs become reachable past their switch: a gold and kit SINK (the fee burned, the kits taken; 21 section 2), ledgered as shop
--   rows, priced by the server (quote_changed on a stale price), clamped to five ranks a slot opening by Level (rank_locked), and refused in a
--   hunt. Nothing crosses to another player. ON THE EA SECURITY LIST (13-security-list.md S-8, S-20, S-22), GO 2026-12-04.
--
-- ── COST (100x players) ──────────────────────────────────────────────────────
-- No row added by this file. Lit, the section reads each slot's hero_temper row and quote per envelope, and hr_perks_of one indexed read a
--   settle member (1063 and 1071 priced both); a press writes one hero_temper row and one ledger row.
--
-- EDGE: none. EDGE-ORDER: either. The hr-accrue live since v0.3.0 reads `temperSteps` from hr_perks_of already (an empty map while dark).
-- CLIENT: none needed (the smith's Temper panel and the town crier read the `temper_steps` section and appear from the next envelope).
-- REVERSIBLE: a later file sets the row back to false. Ranks bought stay in hero_temper; with the switch off they count 0 and the verbs answer
--   not_open again.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ─────────────────────────────────────────────────────────
do $mig$
begin
  if to_regclass('public.hr_flags') is null or not exists (select 1 from public.hr_flags where key = 'temper_steps') then
    raise exception 'PRECONDITION: no `temper_steps` switch row: apply 1063-flame-temper.sql first'; end if;
  if to_regclass('public.hero_temper') is null or to_regclass('public.hr_temper_rules') is null or to_regclass('public.hr_temper_kits') is null
     or not exists (select 1 from public.hr_temper_rules) or not exists (select 1 from public.hr_temper_slots) or not exists (select 1 from public.hr_temper_kits) then
    raise exception 'PRECONDITION: the Temper catalogues are empty (1069-gear-phase-b-flame-temper-catalogue.generated.sql, 1071-tp-im-server.sql)'; end if;
  if to_regprocedure('public.hr_temper_steps_view(uuid,integer)') is null or to_regprocedure('public.hr_temper_steps_of(uuid,integer)') is null
     or position('hr_temper_steps_of' in (select prosrc from pg_proc where oid = to_regprocedure('public.hr_perks_of(uuid,integer)'))) = 0 then
    raise exception 'PRECONDITION: the settle''s perk read does not carry the seated ranks (1063, 1071)'; end if;
  -- THE LIGHTING CONDITION (Security 2026-12-04 C-2): both verbs refuse an open hunt, so a rank never lands back to a window's start
  if position('public.hr_hunt_open_refusal(c_verb, v_uid, p_slot)' in (select prosrc from pg_proc where oid = to_regprocedure('public.hr_temper_rank(integer,text,bigint,uuid)'))) = 0
     or position('public.hr_hunt_open_refusal(''temper_seat'', v_uid, p_slot)' in (select prosrc from pg_proc where oid = to_regprocedure('public.hr_temper_seat(integer,text,bigint,uuid)'))) = 0 then
    raise exception 'PRECONDITION: hr_temper_rank and hr_temper_seat must answer hunt_open first (1130-lever-sweep.sql)'; end if;
end $mig$;

-- ── §1 THE FLIP (one row; every other switch row compared before and after) ─────
do $mig$
declare v_before text; v_after text;
begin
  select string_agg(key || '=' || enabled, ',' order by key) into v_before from public.hr_flags where key <> 'temper_steps';
  update public.hr_flags set enabled = true, updated_at = now(),
         note = '1063-flame-temper.sql: Temper on steps (hr_temper_rank / _seat, hr_perks_of temperSteps). Lit by 1142-temper-armed.sql (12-targets 23.8: armed at release).'
   where key = 'temper_steps' and not enabled;
  select string_agg(key || '=' || enabled, ',' order by key) into v_after from public.hr_flags where key <> 'temper_steps';
  if v_after is distinct from v_before then raise exception 'TEMPER-ARMED: another switch moved (% -> %)', v_before, v_after; end if;
end $mig$;

-- ── §2 THE SQL HELPERS A LIT SETTLE CALLS, AS PLPGSQL (tests/settle-budget.mjs SB-3) ─────
-- Lit, every settle's perk read calls hr_worn_level once a tempered slot (hr_temper_steps_of: 52 a watched 4-hero settle) and the section
-- hr_temper_rank_cap, and the lit imbuements section hr_imbue_fee (8 a settle since 1136-imbue-live.sql): each `LANGUAGE sql` with a SET
-- clause, which PostgreSQL 17 parses and plans again on every call. Restated in the
-- plan-cache form (tools/gen-plan-cache.mjs's: the SQL body verbatim, its first row's one column), so no input answers differently: the
-- block below compares them over every worn slot of every hero, Levels -1 to 400 and bands -1 to 400, before and after. Signature,
-- volatility, SECURITY DEFINER and SET clause kept; CREATE OR REPLACE keeps the owner and grants. hr_temper_rank_cap's and hr_imbue_fee's
-- SQL copies are tools/gen-flame-temper.mjs's template: its next forward file must emit this form (tests/settle-budget.mjs SB3_HINT).
drop table if exists pg_temp.hr_1142_pre;
create temp table hr_1142_pre as
  select 'worn:' || e.user_id::text || ':' || e.slot::text || ':' || e.equip_slot as k, public.hr_worn_level(e.user_id, e.slot, e.equip_slot)::text as v
    from public.player_equipment e
  union all
  select 'cap:' || l::text, public.hr_temper_rank_cap(l)::text from generate_series(-1, 400) l
  union all
  select 'fee:' || b::text, public.hr_imbue_fee(b)::text from generate_series(-1, 400) b;

create or replace function public.hr_worn_level(p_user uuid, p_slot integer, p_equip_slot text)
returns integer language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
#variable_conflict use_column
begin return (select hr_q.v from (
  select l.item_level from public.player_equipment e join public.hr_item_levels l on l.item_id = e.item_id
   where e.user_id = p_user and e.slot = p_slot and e.equip_slot = p_equip_slot
) as hr_q(v) limit 1); end
$fn$;

create or replace function public.hr_temper_rank_cap(p_level integer)
returns integer language plpgsql stable set search_path = public, pg_catalog as $fn$
#variable_conflict use_column
begin return (select hr_q.v from (
  select least(r.ranks, greatest(0, coalesce(p_level, 0)) / r.rank_every) from public.hr_temper_rules r where r.id = 1
) as hr_q(v) limit 1); end
$fn$;

create or replace function public.hr_imbue_fee(p_band integer)
returns bigint language plpgsql stable set search_path = public, pg_catalog as $fn$
#variable_conflict use_column
begin return (select hr_q.v from (
  select ceil(v.fee_hours_pm::numeric * public.hr_wage(greatest(1, coalesce(p_band, 1))) / 1000::numeric)::bigint
    from public.hr_imbue_levers v where v.id = 1
) as hr_q(v) limit 1); end
$fn$;

do $mig$
declare v_n int;
begin
  select count(*) into v_n from pg_temp.hr_1142_pre p
   where p.v is distinct from (case when p.k like 'worn:%'
                                    then public.hr_worn_level(split_part(p.k, ':', 2)::uuid, split_part(p.k, ':', 3)::int, split_part(p.k, ':', 4))::text
                                    when p.k like 'cap:%' then public.hr_temper_rank_cap(split_part(p.k, ':', 2)::int)::text
                                    else public.hr_imbue_fee(split_part(p.k, ':', 2)::int)::text end);
  if v_n <> 0 then raise exception 'TEMPER-ARMED §2: % answers of the plpgsql helpers differ from their SQL pre-images', v_n; end if;
  if exists (select 1 from pg_proc p join pg_language g on g.oid = p.prolang
              where p.oid in ('public.hr_worn_level(uuid,integer,text)'::regprocedure, 'public.hr_temper_rank_cap(integer)'::regprocedure,
                              'public.hr_imbue_fee(integer)'::regprocedure) and g.lanname <> 'plpgsql')
     or not (select prosecdef from pg_proc where oid = 'public.hr_worn_level(uuid,integer,text)'::regprocedure) then
    raise exception 'TEMPER-ARMED §2: a helper is not plpgsql, or hr_worn_level lost SECURITY DEFINER'; end if;
end $mig$;
drop table pg_temp.hr_1142_pre;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, THE PROBE ROLLED BACK ─────────────
-- (a) the switch is on for everyone (hr_flag_on), and the verbs are still exactly the signed-in client's.
-- (b) THE PROBE, in town: the section is no longer null, and hr_temper_rank answers its own checks (a Level 1 hero: rank_locked), never
--     not_open. A rank seated on the worn tier reaches the settle's perk read (temperSteps), which the engine's gear part reads.
-- (c) hunting: hr_temper_rank and hr_temper_seat answer hunt_open and move nothing (C-2), and the perk read still carries the seated rank.
do $chk$
declare
  c_a  constant uuid := '000000c1-0000-4000-a000-000011370001';
  k    constant text := '000000c1-0000-4000-b000-0000';
  v    jsonb; v_hunt text; v_slot text; v_n int;
begin
  -- (a)
  if not public.hr_flag_on('temper_steps') then raise exception 'VERIFY(a): the temper_steps switch is off after the flip'; end if;
  if has_function_privilege('anon', 'public.hr_temper_rank(integer,text,bigint,uuid)', 'execute')
     or not has_function_privilege('authenticated', 'public.hr_temper_rank(integer,text,bigint,uuid)', 'execute')
     or has_function_privilege('anon', 'public.hr_temper_seat(integer,text,bigint,uuid)', 'execute')
     or not has_function_privilege('authenticated', 'public.hr_temper_seat(integer,text,bigint,uuid)', 'execute') then
    raise exception 'VERIFY(a): the two Temper verbs are not exactly the signed-in client''s'; end if;
  perform public.hr_assert_grant_hygiene(true);
  -- (b)
  update public.hr_hunt_config set enabled = true where id;
  select g.hunt_id into v_hunt from public.hr_hunt_grounds g left join public.hr_hunts h on h.hunt_id = g.hunt_id
   order by coalesce(h.band_min, 0), g.hunt_id limit 1;
  insert into auth.users (id) values (c_a) on conflict (id) do nothing;
  insert into public.hr_access_allowlist (user_id, note) values (c_a, '1142 §4 probe') on conflict (user_id) do nothing;
  perform set_config('request.jwt.claim.sub', c_a::text, true);
  v := public.hr_create_character(0);
  if coalesce(v->>'ok', v->>'created', '') <> 'true' then raise exception 'VERIFY-harness: hr_create_character refused: %', v; end if;
  if public.hr_temper_steps_view(c_a, 0) is null then raise exception 'VERIFY(b): the temper_steps section is null with the switch on'; end if;
  delete from public.hr_rate_counters where user_id = c_a;
  v := public.hr_temper_rank(0, 'weapon', 1, (k || '00001137')::uuid);
  if coalesce(v->>'error', '') in ('not_open', '') then raise exception 'VERIFY(b): a town rank answered % (want its own refusal, never not_open)', v - 'envelope'; end if;
  select e.equip_slot into v_slot from public.player_equipment e join public.hr_temper_slots s on s.equip_slot = e.equip_slot
   where e.user_id = c_a and e.slot = 0 order by e.equip_slot limit 1;
  if v_slot is null then raise exception 'VERIFY-harness: the probe hero wears no Temper slot'; end if;
  insert into public.hero_temper (user_id, slot, equip_slot, rank, seated_tier)
    values (c_a, 0, v_slot, 1, (select public.hr_worn_level(c_a, 0, v_slot) / r.tier_steps from public.hr_temper_rules r where r.id = 1));
  if (public.hr_perks_of(c_a, 0)->'temperSteps'->>v_slot)::int is distinct from 1 then
    raise exception 'VERIFY(b): a seated rank does not reach the settle''s perk read: %', public.hr_perks_of(c_a, 0)->'temperSteps'; end if;
  -- (c)
  delete from public.hr_rate_counters where user_id = c_a;
  v := public.hr_hunt_enter(0, v_hunt, '[]'::jsonb, 0, null, (k || '00011137')::uuid);
  if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY-harness: enter refused: %', v - 'envelope'; end if;
  select count(*) into v_n from public.player_ledger where user_id = c_a;
  delete from public.hr_rate_counters where user_id = c_a;
  if coalesce(public.hr_temper_rank(0, v_slot, 1, (k || '00021137')::uuid)->>'error', '') <> 'hunt_open'
     or coalesce(public.hr_temper_seat(0, v_slot, 1, (k || '00031137')::uuid)->>'error', '') <> 'hunt_open' then
    raise exception 'VERIFY(c): a Temper verb answered a hero in a hunt with something other than hunt_open'; end if;
  if (select rank from public.hero_temper where user_id = c_a and slot = 0 and equip_slot = v_slot) <> 1
     or (select count(*) from public.player_ledger where user_id = c_a) <> v_n
     or (public.hr_perks_of(c_a, 0)->'temperSteps'->>v_slot)::int is distinct from 1 then
    raise exception 'VERIFY(c): a refused press moved a rank or a ledger row, or the hunt lost the seated rank'; end if;
  raise exception 'TEMPER-ARMED-PROBE-ROLLBACK';
exception when raise_exception then
  if sqlerrm <> 'TEMPER-ARMED-PROBE-ROLLBACK' then raise; end if;
end $chk$;
