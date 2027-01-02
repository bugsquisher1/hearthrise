-- ════════════════════════════════════════════════════════════════════════
-- Hearthrise — NO DAILY LIMIT ON TOWN WORK, FILE 1 OF 3  (4110-no-work-time.sql)
--
-- WHAT (claude/project-thread-xag211, 2027-01-01; Tyler: "maybe get rid of the work hours", then "Remove it"): a town job runs until it
-- is done or the player stops it. Nothing counts a hero's town work down and nothing sells more of it. Pay an hour does not move.
--   1. player_state.work_ms, the town work of a hero's last UTC day, may pass 24 hours: a Carry Over writes its hour there too, so a
--      hero at work all day who also carries a Trait over was stopped by the old bound. 48 hours is hr_work_day's own number (4111).
--   2. The standing "buy up to N a day" rules for town work go: 4112 takes the block they buy off sale, and a rule with nothing to buy
--      would only wait there. A rule for hunting blocks is not touched. No gold moves, here or later: what was bought was used that day.
-- THE OTHER TWO: 4111-no-work-time-catalogue.generated.sql (the clock: 2,880 minutes a UTC day, Premium adds none) and
-- 4112-hunting-blocks-only-catalogue.generated.sql (the hunting block alone is sold). No logic changes in any of the three (4112 restates two functions with new comments).
-- LOCKS: player_state for the length of a constraint check over its rows (a few hundred), then hero_time_rules' own rows.
-- EXPLOIT SURFACE: smaller. One thing less takes gold; a job's goods are still priced, timed and clamped by the server, its count by
-- trade_jobs' own bound, what Storage buys by the day's budget an account has, which hours of work never raised.
-- REVERSIBLE: land every open job first (4111 says why), set the two catalogues' rows back, then the old bound once every work_ms is at most 86,400,000.
-- The deleted rules come back only from a copy: keep `select * from hero_time_rules where kind = 'work'` before this file.
-- ORDER: 4110 in its name, before 4111 and 4112. Before or after the page; see its apply note. No begin/commit (CLAUDE.md §2).
-- ════════════════════════════════════════════════════════════════════════

do $mig$
begin
  if to_regprocedure('public.hr_work_day_view(uuid,integer)') is null or to_regclass('public.hero_time_rules') is null then
    raise exception 'PRECONDITION: 1071-work-blocks.sql first (no town-work clock to open)'; end if;
end $mig$;

alter table public.player_state drop constraint if exists player_state_work_ms_ck;
alter table public.player_state add constraint player_state_work_ms_ck check (work_ms >= 0 and work_ms <= 172800000);

delete from public.hero_time_rules where kind = 'work';

-- ── SELF-CHECK (CLAUDE.md §4) ────────────────────────────────────────────────
do $chk$
begin
  if exists (select 1 from public.hero_time_rules where kind = 'work') then
    raise exception 'VERIFY(a): a standing town-work purchase is still there'; end if;
  if (select pg_get_constraintdef(oid) from pg_constraint where conname = 'player_state_work_ms_ck') is distinct from
     'CHECK (((work_ms >= 0) AND (work_ms <= 172800000)))' then
    raise exception 'VERIFY(b): player_state.work_ms is still held to a day'; end if;
  raise notice '4110-no-work-time: work_ms may pass a day, no standing town-work purchase; all green';
end $chk$;
