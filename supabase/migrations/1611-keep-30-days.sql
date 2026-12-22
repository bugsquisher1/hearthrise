-- ════════════════════════════════════════════════════════════════════════
-- 1611-keep-30-days.sql — DETAILED RECORDS ARE KEPT 30 DAYS, NOT 90, AND OLD HUNT TALLIES GO (systems audit 2026-12-22, item 26).
--
-- STATUS: STAGED (its note). IT DELETES HISTORY ONCE APPLIED, so it waits for Tyler's own yes. No gold, item, XP or level moves.
-- EDGE: none. CLIENT: none.
--
-- WHY. An account writes about 350 ledger rows a day at 449 bytes to 1.37 KB each, kept 90 days, plus about 48 KB of hunt tallies a day that
-- nothing ever removed: 14 to 43 MB an account, so the plan's 8 GB is full somewhere between 200 and 600 active accounts.
--   §1  hr_ledger_config.retain_days 90 -> 30. hr_ledger_prune (unchanged) adds each row to player_ledger_rollup's monthly totals as it
--       deletes it, so every total stays; what goes is the single row's detail. No reader looks further back (tests/ledger-rollup.mjs (5)).
--   §2  hr_hunt_tally_prune: a tally untouched for 30 days goes, unless its hunt is still open or is its hero's newest (the last-hunt card
--       reads that one whenever the player comes back) or its newest training (the training card reads the skill it gained). The hunt_sessions row stays, and personal bests, titles and task counts have their
--       own tables. Once a day, 20,000 a run.
-- REVERSIBLE: retain_days = 90, hr_cron_drop('hr-hunt-tally-prune'). Rows already gone stay gone.
-- ════════════════════════════════════════════════════════════════════════

do $mig$
begin
  if to_regprocedure('public.hr_ledger_prune(integer)') is null or to_regclass('public.hr_ledger_config') is null
     or to_regclass('public.hunt_session_tally') is null or to_regclass('public.player_ledger_rollup') is null then
    raise exception 'PRECONDITION: the ledger prune, its roll-up or the hunt tallies are missing'; end if;
  if to_regprocedure('public.hr_cron_ensure(text,text,text)') is null then
    raise exception 'PRECONDITION: hr_cron_ensure is missing'; end if;
end $mig$;

-- ── §1 THE LEDGER ─────────────────────────────────────────────────────────
update public.hr_ledger_config set retain_days = 30 where only_row and retain_days <> 30;
update public.hr_account_data_map set why = replace(why, 'pruned at 90 days', 'pruned at 30 days')
 where tbl = 'player_ledger' and why like '%pruned at 90 days%';

-- ── §2 THE HUNT TALLIES ───────────────────────────────────────────────────
create or replace function public.hr_hunt_tally_prune(p_limit int default 20000)
returns bigint language plpgsql security definer set search_path = public as $$
declare v_n bigint;
begin
  with doomed as (
    select t.session_id
      from public.hunt_session_tally t
      join public.hunt_sessions s on s.id = t.session_id
     where t.updated_at < now() - interval '30 days'
       and s.ended_at < now() - interval '30 days'
       and exists (select 1 from public.hunt_sessions n where n.user_id = s.user_id and n.slot = s.slot and n.entered_at > s.entered_at)
       -- (a party's card reads every member's tally of that hunt, so it stays while the hunt is any of theirs' newest)
       and not exists (select 1 from public.hunt_sessions m where m.instance_id = s.instance_id and not exists (
             select 1 from public.hunt_sessions n where n.user_id = m.user_id and n.slot = m.slot and n.entered_at > m.entered_at))
       -- (hr_training_section reads what the hero's newest training gained, however many hunts came after it)
       and not (exists (select 1 from public.hr_training_grounds g where g.hunt_id = s.hunt_id)
                and not exists (select 1 from public.hunt_sessions n join public.hr_training_grounds g on g.hunt_id = n.hunt_id
                                 where n.user_id = s.user_id and n.slot = s.slot and n.ended_at > s.ended_at))
     limit greatest(1, least(coalesce(p_limit, 20000), 200000))
  )
  delete from public.hunt_session_tally t using doomed d where t.session_id = d.session_id;
  get diagnostics v_n = row_count;
  return v_n;
end $$;
comment on function public.hr_hunt_tally_prune(int) is
  '1611-keep-30-days.sql: deletes the tallies of hunts over for 30 days, never an open hunt''s, a hero''s newest or its newest training''s. pg_cron only.';
revoke execute on function public.hr_hunt_tally_prune(int) from public, anon, authenticated, service_role, hr_engine, hr_tick;

do $mig$
begin
  if to_regprocedure('cron.schedule(text,text,text)') is not null then
    perform public.hr_cron_ensure('hr-hunt-tally-prune', '41 9 * * *', 'select public.hr_hunt_tally_prune(20000)');
  end if;
end $mig$;

-- ── §4 SELF-CHECK ─────────────────────────────────────────────────────────
do $chk$
begin
  if (select retain_days from public.hr_ledger_config where only_row) <> 30 then
    raise exception 'VERIFY(a): the ledger keeps % days', (select retain_days from public.hr_ledger_config where only_row); end if;
  if has_function_privilege('authenticated', 'public.hr_hunt_tally_prune(integer)', 'execute')
     or has_function_privilege('anon', 'public.hr_hunt_tally_prune(integer)', 'execute')
     or has_function_privilege('hr_engine', 'public.hr_hunt_tally_prune(integer)', 'execute') then
    raise exception 'VERIFY(b): a role can call the tally prune'; end if;
  if to_regprocedure('cron.schedule(text,text,text)') is not null
     and not exists (select 1 from cron.job where jobname = 'hr-hunt-tally-prune' and active) then
    raise exception 'VERIFY(c): the tally prune is not scheduled'; end if;
  -- (which tallies go and which stay is played on real heroes by tests/keep-30-days.mjs; nothing is deleted here)
end $chk$;
