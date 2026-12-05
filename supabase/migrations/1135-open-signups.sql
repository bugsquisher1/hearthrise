-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1135-open-signups.sql — THE GAME OPENS TO ANY NEW ACCOUNT: closed_mode off (Tyler, 2026-12-05).
--
-- Tyler 2026-12-05: "lets also unblock anyone from making a new account" / "we aren't advertising so it's fine".
-- closed_mode (2026-10-21-closed-mode.sql) admitted only allowlisted accounts at every door (hr_admitted: the REST pre-request hook,
-- hr_rpc_gate, hr_rate_gate, realtime). With the flag off, hr_admitted admits any signed-in account that is not banned (hr_bans,
-- 2027-03-13-gm-tools.sql), so a new sign-up can make a hero and play. Bans still hold. The allowlist rows stay (harmless, and the
-- flag can be set back on to close again). No body moves.
--
-- STATUS: supabase/migration-notes/1135-open-signups.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): it runs after every file on its base.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
-- ════════════════════════════════════════════════════════════════════════

-- §0 PRECONDITION: the gate this file opens is the one it was written against.
do $pre$
begin
  if to_regprocedure('public.hr_admitted(uuid)') is null then raise exception 'open-signups §0: hr_admitted is missing'; end if;
  if not exists (select 1 from public.hr_flags where key = 'closed_mode') then raise exception 'open-signups §0: the closed_mode row is missing'; end if;
  if to_regclass('public.hr_bans') is null then raise exception 'open-signups §0: hr_bans is missing (a ban must still hold once open)'; end if;
end $pre$;

-- §1 OPEN
update public.hr_flags set enabled = false where key = 'closed_mode';

-- §4 SELF-CHECK: open to a stranger, still shut to a banned account and to no one at all.
do $chk$
declare
  c_new uuid := '00000000-0000-4000-8000-000000001135';
  c_ban uuid := '00000000-0000-4000-8000-000000011350';
begin
  if (select enabled from public.hr_flags where key = 'closed_mode') is distinct from false then
    raise exception 'open-signups §4(a): closed_mode is not off'; end if;
  begin
    insert into auth.users (id) values (c_new), (c_ban) on conflict (id) do nothing;
    delete from public.hr_access_allowlist where user_id in (c_new, c_ban);
    if not public.hr_admitted(c_new) then raise exception 'open-signups §4(b): an account not on the allowlist is not admitted'; end if;
    insert into public.hr_bans (user_id) values (c_ban);
    if public.hr_admitted(c_ban) then raise exception 'open-signups §4(c): a banned account is admitted once open'; end if;
    if public.hr_admitted(null) then raise exception 'open-signups §4(d): no account at all is admitted'; end if;
    raise exception using errcode = 'HR135', message = 'open-signups §4 complete - rolling back';
  exception when sqlstate 'HR135' then null;
  end;
end $chk$;
