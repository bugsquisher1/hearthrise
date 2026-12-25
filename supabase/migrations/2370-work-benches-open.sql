-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2370-work-benches-open.sql — WORKSTATIONS OPEN: the server switch hr_flags `work_benches` goes on for everyone
--   (owner, 2026-12-24: "yes", to turning on Workstations).
--
-- STATUS: supabase/migration-notes/2370-work-benches-open.sql.json (STAGED until the Coordinator applies it).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-330.
-- ORDER: the sequence in this file's name. After 1502, 1645, 1662, 1676, 1681, 1693 and 1800, all applied. EDGE: none. CLIENT: none has to go
--   first, an open page follows the envelope's `trade_jobs.benches` (1681).
--
-- ONE ROW MOVES: hr_flags.work_benches, enabled -> true. In that same statement the trigger of 1662 gives every account at trade Level 21 or more in
--   Cooking, Smithing, Woodcrafting or Runecutting that trade's second tier, once ever, one 0 gp journal row each.
-- FROM THE NEXT START: no job fee; a recipe from trade Level 21 needs its workstation tier; a trade's tool wears out from hero Level 15.
-- A JOB OPEN NOW keeps the fee, refund, pace, goods and end it was started with (§2 checks nothing of it moved). Settled later, its hours go on its
--   trade's tool as any job's do from hero Level 15.
-- `ledger_purse` OR VERIFY(b) FROM THIS FILE: a save landed beside it. Nothing moved, run it again.
-- NO TABLE, FUNCTION, GRANT OR PRICE MOVES.
-- TWICE: the UPDATE matches only a row still off, so a second apply writes nothing.
-- UNDO: update public.hr_flags set enabled = false where key = 'work_benches'; jobs are priced as before from the next start, a tier bought or
--   given stays on its account, and the gift is never given twice (hr_flags.opened_at).
-- Applied as ONE transaction by the apply tool; never begin/commit here.
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 WHAT IT STANDS ON ──
do $pre$
begin
  if not exists (select 1 from public.hr_flags where key = 'work_benches') then raise exception 'WORK-OPEN: the switch work_benches is missing (1502)'; end if;
  if not exists (select 1 from pg_trigger where tgrelid = 'public.hr_flags'::regclass and tgname = 'hr_bench_gift' and tgenabled = 'O') then
    raise exception 'WORK-OPEN: the free second tier is not armed (1662), so an account past trade Level 20 would lose its recipes'; end if;
  if to_regprocedure('public.hr_bench_buy(integer,text,integer,bigint,uuid)') is null or to_regprocedure('public.hr_work_fit_set(integer,text,text)') is null then
    raise exception 'WORK-OPEN: the workstation verbs are missing (1676, 1693)'; end if;
  if (select count(*) from public.hr_bench_tiers where tier = 2 and price > 0 and opens = 21 and goods <> '{}'::jsonb) <> 4 then
    raise exception 'WORK-OPEN: the second tiers are not the four of the catalogue (1501, 1675)'; end if;
end $pre$;

-- ── §2 THE SWITCH, AND ITS SELF-CHECK (CLAUDE.md §4) ──
-- (a) it is on, with its moment kept. (b) Lit for the first time here, every account at a second tier's Level holds that tier or a higher one.
-- (c) No open job, purse, bag or Storage row moved, and no other switch.
-- A row this statement wrote carries the switch row's own xmin, so nothing is locked and a player's own save beside the apply is never mistaken for it.
do $mig$
declare v_first boolean; v_x xid; v_short int;
begin
  select not f.enabled and f.opened_at is null into v_first from public.hr_flags f where f.key = 'work_benches' for update;
  update public.hr_flags set enabled = true, updated_at = now(),
      note = '1502-work-benches.sql: jobs with no fee, workstation tiers and tools (09-crafting 4.19). ON since 2370-work-benches-open.sql.'
    where key = 'work_benches' and not enabled;
  if not found then return; end if;
  select f.xmin into v_x from public.hr_flags f where f.key = 'work_benches' and f.enabled and f.opened_at is not null;
  if v_x is null or not public.hr_flag_on('work_benches') then raise exception 'VERIFY(a): work_benches is not on, or its moment is not kept'; end if;
  if v_first then
    select count(*) into v_short from public.hr_bench_tiers b join public.company_trade_xp c on c.trade_id = b.trade
      where b.tier = 2 and public.hr_trade_level(c.xp) >= b.opens
        and not exists (select 1 from public.account_work_benches a where a.user_id = c.user_id and a.trade = c.trade_id and a.tier >= 2);
    if v_short <> 0 then raise exception 'VERIFY(b): % accounts at a second tier''s Level were not given it', v_short; end if;
  end if;
  if exists (select 1 from public.trade_jobs t where t.xmin = v_x) or exists (select 1 from public.account_wallet t where t.xmin = v_x)
     or exists (select 1 from public.account_bank t where t.xmin = v_x) or exists (select 1 from public.player_inventory t where t.xmin = v_x)
     or exists (select 1 from public.hr_flags t where t.xmin = v_x and t.key <> 'work_benches') then
    raise exception 'VERIFY(c): the switch moved a job, a purse, goods or another switch'; end if;
end $mig$;
