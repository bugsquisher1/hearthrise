-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1300-beta-close.sql — THE DOOR SHUTS FOR THE DECLARED WIPE: closed_mode on (Tyler, 2026-12-17).
--
-- Tyler 2026-12-17: wipe the game and open the beta to everyone in the Discord, Saturday 2026-12-19 12:00 Central (18:00 UTC).
-- Step 0 of the wipe's procedure (2027-02-25-character-wipe.sql): the wipe refuses an open game, so players cannot re-create state
-- halfway through it. Production has been open since 1135-open-signups.sql. This sets the one flag back; 1135-open-signups.sql,
-- applied again at noon, opens it. Accounts on hr_access_allowlist (the QA account) still get in, so the wiped game can be checked
-- before the doors open. Nothing else moves.
--
-- STATUS: supabase/migration-notes/1300-beta-close.sql.json. EXCLUDED: an operator step, never replayed (a rebuilt game is open).
-- RUN BY: tools/launch-wipe.local.mjs, never alone (a closed game with no wipe behind it just locks players out).
-- UNDO: node tools/apply-migration.mjs 1135-open-signups.sql
-- ════════════════════════════════════════════════════════════════════════

do $pre$
begin
  if to_regprocedure('public.hr_admitted(uuid)') is null then raise exception 'beta-close §0: hr_admitted is missing'; end if;
  if not exists (select 1 from public.hr_flags where key = 'closed_mode') then raise exception 'beta-close §0: the closed_mode row is missing'; end if;
end $pre$;

update public.hr_flags set enabled = true where key = 'closed_mode';

-- §4 SELF-CHECK: shut to an account on no list.
do $chk$
begin
  if (select enabled from public.hr_flags where key = 'closed_mode') is distinct from true then
    raise exception 'beta-close §4(a): closed_mode is not on'; end if;
  if public.hr_admitted('00000000-0000-4000-8000-000000001300'::uuid) then
    raise exception 'beta-close §4(b): an account on no list is still admitted'; end if;
end $chk$;
