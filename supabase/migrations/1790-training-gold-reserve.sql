-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1790-training-gold-reserve.sql — A YARD START WITH NO GOLD RESERVE KEEPS HALF THE PURSE
--   (Train After thread, 2026-12-23, for v0.3.39 with no-limit training. The coordinator: "a player shouldn't come back to an empty purse
--   without having seen it coming". A local copy of a real account left three heroes at the yard for three days: 502,661 gp to 920.)
--
-- STATUS: supabase/migration-notes/1790-training-gold-reserve.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 1708/1709 (training stops: the reserve, its end gold_reserve, the
--   stop_reserve column, p_stop), whose bodies it splices. Applied as ONE transaction by the apply tool; never begin/commit here. Ends with
--   its §4 self-check.
-- ON THE PRE-EA SECURITY LIST (S-248): it decides when an hourly fee is not charged.
--
-- THE RULE. Training has no time limit (the owner, 2026-12-21). A yard start that names no reserve (today's UI, which has no field; a Work
--   job's Train After; a hunt's "then train") keeps one: the purse at the start less what the yard may spend, which is the larger of
--     reserve_keep_pm of the purse (500: half)   and   reserve_hours of this start's hourly fee (12: the old longest session).
--   So a rich purse keeps half however many heroes train from it (each start keeps half of what it finds), and a poor one still trains the
--   12 hours it trained before (a reserve of 0 when 12 hours cost more than half). A start that names a reserve, 0 included, keeps that one
--   (the new UI's field, which opens at this default). The house dummy bills nothing and keeps none. The reserve ends the session as 1709
--   says (gold_reserve, at an hour's edge, nothing charged): this file only fills the number in.
-- THE CONTRACT
--   hr_training_reserve_default(p_purse bigint, p_fee bigint) -> bigint, the reserve above, never below 0. Server-only.
--   hr_training_rules gains reserve_keep_pm (0..1000, 500) and reserve_hours (0..168, 12): the dials. keep_pm 0 and hours 0 = no default.
--   the training section: each yard quote gains `reserve` (the default a start now would keep, at this purse and that skill's fee), and
--   `others` { n, fee_h } counts the account's OTHER open yard sessions and their fees an hour now, so a window can say what the whole
--   account's training costs an hour and a day (one purse pays every hero's fee).
--   a start's journal meta stop carries the reserve it kept and reserve_default true when it was this file's.
-- CONCURRENCY. The default reads the purse under the account's training key (hr_training_start's advisory lock, taken before the quote):
--   two starts of one account read it one after the other, each after the other's charge. A spend elsewhere in between moves the purse the
--   default reads, never a charge.
-- IDEMPOTENCY. The start's key is unchanged (a default is no part of what the player sent): a replay answers the first start.
-- EXPLOIT SURFACE. No new client argument. The default can only end the caller's own session sooner; it never pays or charges.
-- COST. One purse read a start; one sum over the account's open yard sessions (a handful) in the section.
-- ROLLBACK: restore hr_training_start and hr_training_section from the replay at 1709 and drop the function and the two columns. Sessions
--   under way keep the reserve they started with (stop_reserve), so set it null on them to give them no reserve.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ────────────────────────────────────────────────────
do $$
begin
  if to_regprocedure('public.hr_training_start(integer,text,text,bigint,uuid,jsonb)') is null
     or to_regprocedure('public.hr_training_section(uuid,integer)') is null
     or to_regprocedure('public.hr_purse_of(uuid)') is null or to_regprocedure('public.hr_training_fee(integer)') is null
     or not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'hunt_sessions' and column_name = 'stop_reserve') then
    raise exception 'PRECONDITION: apply 1708/1709 (training stops) first'; end if;
end $$;

-- ── §1 THE DIALS AND THE DEFAULT ────────────────────────────────────────
alter table public.hr_training_rules add column if not exists reserve_keep_pm int not null default 500 check (reserve_keep_pm between 0 and 1000);
alter table public.hr_training_rules add column if not exists reserve_hours int not null default 12 check (reserve_hours between 0 and 168);
comment on column public.hr_training_rules.reserve_keep_pm is '1790-training-gold-reserve.sql: per mille of the purse a yard start with no reserve keeps, unless reserve_hours of its fee is more.';
comment on column public.hr_training_rules.reserve_hours is '1790-training-gold-reserve.sql: hours of its fee a yard start with no reserve may always spend (the old longest session).';

-- plpgsql in tools/gen-plan-cache.mjs's shape, never LANGUAGE sql: the training section calls it once a quote inside every settle's envelope, and
-- PostgreSQL 17 re-plans a SET-clause SQL function at every call (tests/settle-budget.mjs SB-3).
create or replace function public.hr_training_reserve_default(p_purse bigint, p_fee bigint)
returns bigint language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
#variable_conflict use_column
begin
  -- GOLD-RESERVE (1790-training-gold-reserve.sql): the purse less the larger of what keep_pm leaves spendable and reserve_hours of the fee
  return (select hr_q.v from (
    select greatest(0, coalesce(p_purse, 0) - greatest(coalesce(p_purse, 0) * (1000 - r.reserve_keep_pm) / 1000,
                                                       greatest(0, coalesce(p_fee, 0)) * r.reserve_hours))::bigint
      from public.hr_training_rules r where r.id) as hr_q(v) limit 1);
end
$fn$;
revoke execute on function public.hr_training_reserve_default(bigint, bigint) from public, anon, authenticated, service_role;

-- ── §2 THE SPLICES ──────────────────────────────────────────────────────
-- Each body the image this file was written over (1709's), or this file's own (a second apply leaves it alone). Every anchor exactly once.
do $mig$
declare v_r record; v_def text; v_ours boolean := false;
begin
  for v_r in select * from (values
    (1, 'public.hr_training_start(integer,text,text,bigint,uuid,jsonb)', '59d9a9899c083880171ac3799f369cac', true,
      $a$    if v_has then
      update public.hunt_sessions h$a$,
      $b$    -- GOLD-RESERVE (1790-training-gold-reserve.sql): a yard start that names no reserve keeps the default, read at the purse before
    -- this start's charge under the account's training key (hr_training_reserve_default: half the purse, or 12 hours of the fee if more)
    if v_t.fee and v_reserve is null then
      v_reserve := public.hr_training_reserve_default(public.hr_purse_of(v_uid), v_price);
      v_stop := v_stop || jsonb_build_object('reserve', v_reserve, 'reserve_default', true);
      v_has := true;
    end if;
    if v_has then
      update public.hunt_sessions h$b$),
    (2, 'public.hr_training_section(uuid,integer)', 'a92b8e66bd18fa2697263ebc25667a29', false,
      $a$'fee_h', public.hr_training_fee(q.lv), 'xp_h', q.xp_h,$a$,
      $b$'fee_h', public.hr_training_fee(q.lv), 'xp_h', q.xp_h,
                     -- GOLD-RESERVE (1790-training-gold-reserve.sql): the reserve a start now would keep with no reserve named, at the purse read once
                     'reserve', public.hr_training_reserve_default(q.purse, public.hr_training_fee(q.lv)),$b$),
    (3, 'public.hr_training_section(uuid,integer)', null, false,
      $a$b.item, case when b.item then$a$,
      $b$b.item, pp.purse, case when b.item then$b$),
    (4, 'public.hr_training_section(uuid,integer)', null, false,
      $a$cross join lateral (select public.hr_training_gear_budget(p_user, p_slot, g.skill) > 0 as item offset 0) b$a$,
      $b$cross join lateral (select public.hr_training_gear_budget(p_user, p_slot, g.skill) > 0 as item offset 0) b
            -- GOLD-RESERVE (1790-training-gold-reserve.sql): the account's purse (hr_purse_of's read, inline: a SQL function is re-planned at
            -- every call on PostgreSQL 17, tests/settle-budget.mjs SB-3), read ONCE for every quote
            cross join (select coalesce((select w.gold from public.account_wallet w where w.user_id = p_user), 0)::bigint as purse offset 0) pp$b$),
    (5, 'public.hr_training_section(uuid,integer)', null, true,
      $a$    'quotes', v_quotes, 'run', v_run,$a$,
      $b$    -- GOLD-RESERVE (1790-training-gold-reserve.sql): the account's OTHER open yard sessions and their fees an hour now (one purse pays them all)
    'others', (select jsonb_build_object('n', count(*), 'fee_h', coalesce(sum(public.hr_training_fee(public.hr_skill_level(g.skill,
                        coalesce((select ps.xp from public.player_skills ps where ps.user_id = h.user_id and ps.slot = h.slot and ps.skill_id = g.skill), 0)))), 0))
                 from public.hunt_sessions h join public.hr_training_grounds g on g.hunt_id = h.hunt_id and g.fee
                where h.user_id = p_user and h.slot <> p_slot and h.ended_at is null),
    'quotes', v_quotes, 'run', v_run,$b$)) as t(n, fn, pre, last, find, repl) order by n loop
    if v_r.pre is not null then
      v_def := pg_get_functiondef(v_r.fn::regprocedure);
      v_ours := position('1790-training-gold-reserve.sql' in v_def) > 0;
      if not v_ours and (select md5(p.prosrc) from pg_proc p where p.oid = v_r.fn::regprocedure) is distinct from v_r.pre then
        raise exception '1790 PIN: % is neither the image this was written over (%) nor its own - another file moved it; re-derive', v_r.fn, v_r.pre; end if;
    end if;
    continue when v_ours;
    if length(v_def) - length(replace(v_def, replace(v_r.find, chr(13), ''), '')) <> length(replace(v_r.find, chr(13), '')) then
      raise exception '1790 SPLICE: % does not hold anchor % exactly once', v_r.fn, v_r.n; end if;
    v_def := replace(v_def, replace(v_r.find, chr(13), ''), replace(v_r.repl, chr(13), ''));
    if v_r.last then execute v_def; end if;
  end loop;
end $mig$;

-- ── §4 SELF-CHECK ───────────────────────────────────────────────────────
--   d1  the default: a rich purse keeps half, a poor one trains 12 hours (reserve 0 when they cost more than half), 0 dials = no default
--   d2  the dials refuse -1 and past their ends
--   s1  the start fills the reserve only when none is named and the ground bills; the section carries `reserve` and `others`
--   p1  the default is plpgsql (planned once a backend, not at every call on PostgreSQL 17)
--   g1  no client role runs the default
do $$
declare v text;
begin
  if public.hr_training_reserve_default(500000, 2300) <> 250000 or public.hr_training_reserve_default(20000, 2300) <> 0
     or public.hr_training_reserve_default(40000, 1500) <> 20000 or public.hr_training_reserve_default(20000, 1500) <> 2000 or public.hr_training_reserve_default(0, 2300) <> 0
     or public.hr_training_reserve_default(null, null) <> 0 then
    raise exception '1790 §4 d1: the default reads % / % / %', public.hr_training_reserve_default(500000, 2300),
      public.hr_training_reserve_default(20000, 2300), public.hr_training_reserve_default(40000, 1500); end if;
  begin update public.hr_training_rules set reserve_keep_pm = 1001 where id; raise exception '1790 §4 d2: keep_pm took 1001';
  exception when check_violation then null; end;
  begin update public.hr_training_rules set reserve_hours = -1 where id; raise exception '1790 §4 d2: reserve_hours took -1';
  exception when check_violation then null; end;
  v := (select prosrc from pg_proc where oid = 'public.hr_training_start(integer,text,text,bigint,uuid,jsonb)'::regprocedure);
  if position('if v_t.fee and v_reserve is null then' in v) = 0 or position('if v_t.fee and v_reserve is null then' in v) > position('    if v_has then' in v) then
    raise exception '1790 §4 s1: the start does not fill the reserve before it writes the limits'; end if;
  v := (select prosrc from pg_proc where oid = 'public.hr_training_section(uuid,integer)'::regprocedure);
  if position('''reserve'', public.hr_training_reserve_default(q.purse, ' in v) = 0 or position('as purse offset 0) pp' in v) = 0 or position('''others'', (select jsonb_build_object(''n''' in v) = 0 then
    raise exception '1790 §4 s1: the section does not carry the reserve and the others'; end if;
  if (select l.lanname from pg_proc p join pg_language l on l.oid = p.prolang where p.oid = 'public.hr_training_reserve_default(bigint,bigint)'::regprocedure) <> 'plpgsql' then
    raise exception '1790 §4 p1: the default is not plpgsql (PostgreSQL 17 re-plans a SQL one at every call)'; end if;
  if has_function_privilege('anon', 'public.hr_training_reserve_default(bigint,bigint)', 'execute')
     or has_function_privilege('authenticated', 'public.hr_training_reserve_default(bigint,bigint)', 'execute') then
    raise exception '1790 §4 g1: a client role runs the default'; end if;
  raise notice '1790 training-gold-reserve: a yard start with no reserve keeps % per mille of the purse, or spends % hours of its fee',
    (select reserve_keep_pm from public.hr_training_rules where id), (select reserve_hours from public.hr_training_rules where id);
end $$;
