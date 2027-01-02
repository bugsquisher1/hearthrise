-- supabase/current/beta_invite_check.sql: beta_invite_check AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> beta_invite_check

CREATE OR REPLACE FUNCTION public.beta_invite_check(p_code text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare v_used boolean; v_found boolean;
begin
  -- Anonymous callers are not counted (hr_rpc_gate §2b: no per-caller key), so
  -- this gate binds signed-in callers only. Guessing a code space one call at a
  -- time is a categorically different attack from `select *`, which is the
  -- exposure being closed; the residual is named in §5's notice.
  if not public.hr_rpc_gate('beta_invite_check') then
    return jsonb_build_object('ok', false, 'reason', 'Too many attempts. Try again in a minute.');
  end if;
  if p_code is null or btrim(p_code) = '' then
    return jsonb_build_object('ok', false, 'reason', 'Invalid invite code.');
  end if;
  select (b.used_by is not null), true into v_used, v_found
    from public.beta_invites b where b.code = btrim(p_code);
  -- The answer is about the ONE code the caller named. It never returns the
  -- code, the note, who used it, or anything about any other row.
  if not coalesce(v_found, false) then
    return jsonb_build_object('ok', false, 'reason', 'Invalid invite code.');
  end if;
  if coalesce(v_used, false) then
    return jsonb_build_object('ok', false, 'reason', 'Code already used.');
  end if;
  return jsonb_build_object('ok', true);
end $function$;
