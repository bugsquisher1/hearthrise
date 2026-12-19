-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1355-boards-show-play-account.sql — THE OLD PLAY-GATE ACCOUNT RANKS LIKE ANY OTHER
--   (lane/boards-open, 2026-12-19; Tyler: "yes to all", asked to take the test mark off the account he plays on).
--
-- STATUS: supabase/migration-notes/1355-boards-show-play-account.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12). One row goes; no function, grant or schema changes. Applied as ONE
--   transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- WHY. 2027-02-12-leaderboard-heroes.sql §1 hid this account as 'test' while the game was closed and it was the QA account. The open beta
--   began from a full wipe, and its heroes are played like anyone's. Nothing it holds moves: the next five-minute rebuild ranks what it earned.
-- STAYS HIDDEN: the Game Master's account (its own row), and every 'banned' or 'name' row.
-- A database without the account changes nothing. REVERSIBLE: insert the row again, as 2027-02-12 §1 shows.
-- ════════════════════════════════════════════════════════════════════════

delete from public.hr_lb_hidden
 where user_id = '0a47ba77-3a6d-495d-8a95-07480a9d90cf'::uuid and slot is null and reason = 'test'
   and not exists (select 1 from public.hr_gm_accounts g where g.user_id = hr_lb_hidden.user_id);

-- ── §4 SELF-CHECK (CLAUDE.md §4) ──
do $chk$
begin
  if exists (select 1 from public.hr_lb_hidden where user_id = '0a47ba77-3a6d-495d-8a95-07480a9d90cf'::uuid) then
    raise exception '1355 §4: the boards still hide the account'; end if;
  if exists (select 1 from public.hr_gm_accounts g
              where not exists (select 1 from public.hr_lb_hidden h where h.user_id = g.user_id and h.slot is null)) then
    raise exception '1355 §4: a Game Master would rank'; end if;
  raise notice '1355: the account ranks at the next rebuild; the Game Master stays off the boards';
end $chk$;
