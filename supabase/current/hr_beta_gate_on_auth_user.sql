-- supabase/current/hr_beta_gate_on_auth_user.sql: hr_beta_gate_on_auth_user AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_beta_gate_on_auth_user

CREATE OR REPLACE FUNCTION public.hr_beta_gate_on_auth_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_row    jsonb := to_jsonb(new);
  v_code   text;
  v_reason text;
  v_hit    int;
  v_forced boolean := coalesce(current_setting('hearthrise.invite_gate_force', true), '') = 'yes';
begin
  -- (a) operator bypass. A one-entry ALLOWLIST, and JOURNALLED so that a
  --     fail-open (GoTrue arriving as an unexpected role) is a row somebody can
  --     query rather than a silence.
  if session_user = 'postgres' and not v_forced then
    insert into public.beta_signup_log (outcome, user_id, detail)
      values ('bypass_operator', new.id,
              jsonb_build_object('layer', 'trigger', 'session_user', session_user));
    return new;
  end if;

  -- (b) admin-API bypass — app_metadata is service-role-only.
  if coalesce(v_row #>> '{raw_app_meta_data,hr_invite_bypass}', '') = 'true' then
    insert into public.beta_signup_log (outcome, user_id, detail)
      values ('bypass_admin', new.id, jsonb_build_object('layer', 'trigger'));
    return new;
  end if;

  -- SIGNUP-SPOTS (3070-signup-spots.sql): counted again, this row included. No lock: sign-ups never wait for each other.
  if exists (select 1 from public.hr_settings s where s.key = 'signup_spots' and s.value <> 'off') then
    if (public.hr_signup_spots() ->> 'left')::int < 0 then
      raise exception 'All spots for new players are taken. Join the Discord to hear when more open.'
        using errcode = 'P0001', hint = 'spots_full';
    end if;
  end if;

  v_code := public.hr_beta_code_norm(v_row #>> '{raw_user_meta_data,invite_code}');

  -- (c) NEW — THE OPEN BETA, and ONLY for a codeless signup.
  --     A code that WAS supplied falls through to the consume below and is
  --     validated exactly as it is under the closed beta; see the ruling in the
  --     header. Journalled as 'open' so the abuse trail covers every account
  --     ever created, which is the property b457 bought and this must not spend.
  --     `v_code is null` FIRST, and the switch second, is not a style choice:
  --     it means a code-bearing signup never even reads the switch, so the
  --     consume path is provably identical in both modes.
  if v_code is null and public.hr_beta_gate_is_open() then
    insert into public.beta_signup_log (outcome, user_id, detail)
      values ('open', new.id, jsonb_build_object('layer', 'trigger', 'gate', 'off'));
    return new;
  end if;

  -- THE CONSUME. One statement. `used_by is null` in the WHERE clause is what
  -- makes "one account per code" true under concurrency — two simultaneous
  -- signups on one code cannot both match, because the second blocks on the
  -- first's row lock and then re-evaluates the predicate against the committed
  -- row. A select-then-update would let both through.
  if v_code is not null then
    update public.beta_invites b
       set used_by = new.id, used_at = now()
     where upper(btrim(b.code)) = v_code
       and b.used_by is null;
    get diagnostics v_hit = row_count;
    if v_hit = 1 then
      insert into public.beta_signup_log (outcome, code, user_id, detail)
        values ('granted', v_code, new.id, jsonb_build_object('layer', 'trigger'));
      return new;
    end if;
  end if;

  v_reason := coalesce(public.hr_beta_gate_reason(v_code), 'invite_used');
  raise exception '%', public.hr_beta_signup_message(v_reason)
    using errcode = 'P0001', hint = v_reason;
end $function$;
