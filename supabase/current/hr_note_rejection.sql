-- supabase/current/hr_note_rejection.sql: hr_note_rejection AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_note_rejection

CREATE OR REPLACE FUNCTION public.hr_note_rejection(p_verb text, p_slot integer, p_result jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_uid  uuid;
  v_err  text;
  v_code text;
  v_slot int;
begin
  if p_result is null or coalesce(p_result ->> 'ok', 'true') <> 'false' then
    return p_result;
  end if;
  -- R1: hr_rpc_gate owns this code, and it samples it. See the header.
  if p_result ->> 'error' = 'rate_limited' then
    return p_result;
  end if;
  if coalesce(current_setting('hearthrise.rejection_noted', true), '') = '1' then
    return p_result;
  end if;

  -- The EXCEPTION handler starts HERE rather than at the top of the function so
  -- that the ACCEPTED path - by far the common one, on every gated RPC in the
  -- database - does not open a subtransaction per call. It still covers every
  -- statement that can raise: auth.uid() casts a GUC, and the recorder writes.
  begin
    v_uid := auth.uid();
    if v_uid is null then return p_result; end if;
    v_slot := case when p_slot between 0 and 5 then p_slot else -1 end;      -- R2
    v_err  := p_result ->> 'error';                                          -- R3
    v_code := case when v_err ~ '^[a-z0-9_]{1,64}$' then v_err else 'malformed_code' end;
    perform public.hr_record_rejection(
      v_uid, v_slot, left(coalesce(p_verb, ''), 64), v_code,
      jsonb_strip_nulls(jsonb_build_object(
        'outcome',   p_result ->> 'outcome',
        'detail',    p_result -> 'detail',
        'field',     left(regexp_replace(p_result ->> 'field',
                                  '[^[:print:]]', '', 'g'), 120),
        'why',       left(coalesce(p_result ->> 'why', p_result ->> 'field'), 120),
        'raw_error', case when v_code = 'malformed_code'
                          then left(coalesce(v_err, '(null)'), 120) end)),
      1);
  exception when others then
    -- Same posture hr_record_rejection already takes: losing one observation is
    -- acceptable, turning a clean refusal into a 500 is not. It is no longer
    -- SILENT, though - a recorder that swallows its own failures is how a
    -- journal quietly stops journalling. WARNING reaches the Postgres log
    -- without touching the response the player gets.
    raise warning 'hr_note_rejection(%) could not record: % [%]', p_verb, sqlerrm, sqlstate;
  end;
  return p_result;
end $function$;
