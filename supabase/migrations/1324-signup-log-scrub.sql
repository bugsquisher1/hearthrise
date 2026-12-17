-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1324-signup-log-scrub.sql — THE RAW NETWORK ADDRESSES ALREADY IN THE SIGN-UP LOG BECOME THEIR SALTED HASH
--   (lane/privacy-deletion, backend-architect, 2026-12-17; audit 2026-12-17 findings-db 4).
--
-- ⚠ IRREVERSIBLE. HOLD FOR TYLER: the Coordinator asks before applying it. The addresses it replaces cannot be brought back from the
--   hash (that is the point). Nothing else depends on this file: 1321-signup-log-net.sql already stops every NEW row from holding an
--   address, and its 90-day prune removes the old rows as they age. This file only makes the rows already there match the policy now.
--
-- STATUS: supabase/migration-notes/1324-signup-log-scrub.sql.json (STAGED, HOLD FOR TYLER).
-- ORDER: after 1321-signup-log-net.sql (the column, hr_signup_net and the trigger's scrub shape). Kept LAST of this lane's files so it
--   can be held at the tail. Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §2 self-check.
--
-- WHAT IT CHANGES
--   beta_signup_log   every row with an address: net = its hash (hr_signup_net, the play cap's salted network hash), ip = null, through
--                     the one UPDATE shape the trigger admits under hr.signup_log_scrub (nothing else on the row can move). Then the
--                     CHECK beta_signup_log_no_raw_ip is VALIDATED: from here the database itself holds that no row has an address.
--   hr_rate_counters  the sign-up brakes' counters whose window has ended (1 day for signup:open, 1 hour for signup:invite_fail):
--                     dead rows, and the ones from before 1321 are keyed on md5(address), which can be reversed. A counter still
--                     inside its window is left: deleting it would reset a live brake.
-- NOT CHANGED: hr_rejections rows of 'anon:signup_open' written before 1321 are keyed on the same md5(address) uuid; they go with the
--   table's own 180-day prune (hr-rejections-prune), and no key can be re-derived without the address.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ────────────────────────────────────────────────────────
do $pre$
begin
  if to_regprocedure('public.hr_signup_net(text)') is null
     or not exists (select 1 from pg_attribute where attrelid = 'public.beta_signup_log'::regclass and attname = 'net' and not attisdropped)
     or not exists (select 1 from pg_constraint where conrelid = 'public.beta_signup_log'::regclass and conname = 'beta_signup_log_no_raw_ip')
     or position('SIGNUP-NET (1321-signup-log-net.sql)' in (select prosrc from pg_proc where oid = 'public.hr_beta_signup_log_immutable()'::regprocedure)) = 0 then
    raise exception 'PRECONDITION: 1321-signup-log-net.sql is not applied (column, hash, check or the trigger''s scrub shape)';
  end if;
  if not exists (select 1 from public.hr_server_secrets where name = 'play_net') then
    raise exception 'PRECONDITION: no play_net salt: the addresses would be blanked, not hashed';
  end if;
end $pre$;

-- ── §1 THE SCRUB ────────────────────────────────────────────────────────────
select set_config('hr.signup_log_scrub', 'on', true);
update public.beta_signup_log set net = coalesce(net, public.hr_signup_net(ip)), ip = null where ip is not null;
select set_config('hr.signup_log_scrub', '', true);
alter table public.beta_signup_log validate constraint beta_signup_log_no_raw_ip;
delete from public.hr_rate_counters
 where (bucket = 'signup:open' and window_start + interval '1 day' <= now())
    or (bucket = 'signup:invite_fail' and window_start + interval '1 hour' <= now());

-- ── §2 SELF-CHECK (CLAUDE.md §4) ────────────────────────────────────────────
do $chk$
begin
  if exists (select 1 from public.beta_signup_log where ip is not null) then raise exception 'VERIFY: a row still holds an address'; end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.beta_signup_log'::regclass and conname = 'beta_signup_log_no_raw_ip' and convalidated) then
    raise exception 'VERIFY: the no-raw-address check is not validated'; end if;
  if exists (select 1 from public.hr_rate_counters where (bucket = 'signup:open' and window_start + interval '1 day' <= now())
                                                       or (bucket = 'signup:invite_fail' and window_start + interval '1 hour' <= now())) then
    raise exception 'VERIFY: a dead sign-up brake counter is left'; end if;
  if coalesce(current_setting('hr.signup_log_scrub', true), '') <> '' then raise exception 'VERIFY: the scrub''s setting was left on'; end if;
  raise notice 'signup-log-scrub: no row holds an address; the check is validated';
end $chk$;
