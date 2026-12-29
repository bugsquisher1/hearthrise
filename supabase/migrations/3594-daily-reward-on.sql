-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3594-daily-reward-on.sql — THE PREMIUM DAILY REWARD ON (the switch `daily_reward`: off -> everyone)
--
-- STATUS: supabase/migration-notes/3594-daily-reward-on.sql.json (STAGED until the Coordinator applies it).
-- WHY (Tyler 2026-12-29: "Yes, turn it on" to the first list of 28, then "a little more fun", then the pick of Feed the Hearth, whose rewards are worth about the same): for the next version. The claim still asks for Premium; during the beta every hero
--   counts as having it (hr_flags beta_premium), so every account gets the reward until that flag goes off.
-- ORDER: after 3593-daily-rewards.sql. EDGE: none. CLIENT: either; an older page has no window for it.
-- MONEY SURFACE OPENED: the items 3593 mints. Its catalogue, keys, locks and refusals are unchanged by this file.
-- IDEMPOTENT: a second apply writes nothing. REVERSIBLE: a later file sets the scope back to 'off'; what was paid stays.
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 THE FLIP ──
do $mig$
begin
  if not exists (select 1 from public.hr_feature_switches where switch_id = 'daily_reward') or to_regprocedure('public.hr_daily_claim(integer,integer,text)') is null then
    raise exception '3594 PRECONDITION: 3593-daily-rewards.sql first'; end if;
  update public.hr_feature_switches set scope = 'everyone', accounts = '{}', updated_at = now()
   where switch_id = 'daily_reward' and (scope <> 'everyone' or cardinality(accounts) <> 0);
end $mig$;

-- ── §2 SELF-CHECK (CLAUDE.md §4), read-only: on for any account, still nothing for one without Premium, and the verb is the signed-in client's alone ──
do $chk$
declare c_stranger constant uuid := '000000c0-0000-4000-a000-000035940001';   -- never inserted anywhere: it has no hero, so no Premium
begin
  if not public.hr_feature_on('daily_reward', c_stranger) then raise exception '3594 §2: off for a stranger'; end if;
  if public.hr_feature_on('daily_reward', null) then raise exception '3594 §2: on for a null account'; end if;
  if public.hr_daily_view(c_stranger, 0) is not null then raise exception '3594 §2: an account without Premium reads %', public.hr_daily_view(c_stranger, 0); end if;
  if has_function_privilege('anon', 'public.hr_daily_claim(integer,integer,text)', 'execute') then raise exception '3594 §2: anon can claim'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice '3594-daily-reward-on: on for everyone with Premium; all green';
end $chk$;
