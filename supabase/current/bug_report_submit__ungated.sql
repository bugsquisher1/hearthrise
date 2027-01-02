-- supabase/current/bug_report_submit__ungated.sql: bug_report_submit__ungated AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> bug_report_submit__ungated

CREATE OR REPLACE FUNCTION public.bug_report_submit__ungated(p_summary text, p_description text DEFAULT NULL::text, p_build text DEFAULT NULL::text, p_state jsonb DEFAULT NULL::jsonb, p_errors jsonb DEFAULT NULL::jsonb, p_idem_key text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  c_hour_cap    constant int := 6;
  c_day_cap     constant int := 20;
  c_summary_max constant int := 200;
  c_desc_max    constant int := 4000;
  c_build_max   constant int := 64;
  c_json_max    constant int := 16384;   -- bytes, per jsonb column
  c_err_max     constant int := 20;      -- console entries kept
  v_uid      uuid := auth.uid();
  v_summary  text;
  v_desc     text;
  v_build    text;
  v_state    jsonb;
  v_errors   jsonb;
  v_idem     text;
  v_name     text;
  v_id       bigint;
  v_hour     int;
  v_day      int;
  v_oldest   timestamptz;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'status', 'unauthenticated');
  end if;

  -- Server-side bounds. The Edge Function bounds the request too, but a bound
  -- that only exists in the caller is not a bound.
  v_summary := nullif(btrim(coalesce(p_summary, '')), '');
  if v_summary is null then
    return jsonb_build_object('ok', false, 'status', 'bad_request', 'detail', 'summary_required');
  end if;
  v_summary := left(v_summary, c_summary_max);
  v_desc    := left(coalesce(p_description, ''), c_desc_max);
  v_build   := left(coalesce(p_build, ''), c_build_max);
  v_idem    := nullif(left(btrim(coalesce(p_idem_key, '')), 64), '');

  v_state := case
    when p_state is null or jsonb_typeof(p_state) <> 'object' then '{}'::jsonb
    when octet_length(p_state::text) > c_json_max then jsonb_build_object('_truncated', true)
    else p_state end;

  v_errors := case
    when p_errors is null or jsonb_typeof(p_errors) <> 'array' then '[]'::jsonb
    else (select coalesce(jsonb_agg(e), '[]'::jsonb)
            from (select e from jsonb_array_elements(p_errors) e limit c_err_max) s)
  end;
  if octet_length(v_errors::text) > c_json_max then
    v_errors := jsonb_build_array(jsonb_build_object('level', 'truncated', 'msg', 'errors payload too large'));
  end if;

  -- Serialise this caller's submits before the count.
  perform pg_advisory_xact_lock(hashtextextended('hr:bug_report:' || v_uid::text, 0));

  -- Idempotent replay: the same user re-sending the same key gets the same row
  -- back and NO relay, so a retry can never double-post to Discord.
  if v_idem is not null then
    select id into v_id from public.bug_reports
      where user_id = v_uid and idem_key = v_idem;
    if v_id is not null then
      select display_name into v_name from public.profiles where id = v_uid;
      return jsonb_build_object('ok', true, 'status', 'duplicate',
        'report_id', v_id, 'display_name', coalesce(v_name, 'player'), 'relay', false);
    end if;
  end if;

  select count(*) into v_hour from public.bug_reports
    where user_id = v_uid and created_at > now() - interval '1 hour';
  if v_hour >= c_hour_cap then
    select min(created_at) into v_oldest from public.bug_reports
      where user_id = v_uid and created_at > now() - interval '1 hour';
    return jsonb_build_object('ok', false, 'status', 'rate_limited', 'scope', 'hour',
      'retry_after_s', greatest(1, ceil(extract(epoch from (v_oldest + interval '1 hour' - now())))::int));
  end if;

  select count(*) into v_day from public.bug_reports
    where user_id = v_uid and created_at > now() - interval '24 hours';
  if v_day >= c_day_cap then
    select min(created_at) into v_oldest from public.bug_reports
      where user_id = v_uid and created_at > now() - interval '24 hours';
    return jsonb_build_object('ok', false, 'status', 'rate_limited', 'scope', 'day',
      'retry_after_s', greatest(1, ceil(extract(epoch from (v_oldest + interval '24 hours' - now())))::int));
  end if;

  insert into public.bug_reports
    (user_id, build_version, summary, description, state, errors, idem_key, source, created_at)
  values
    (v_uid, v_build, v_summary, v_desc, v_state, v_errors, v_idem, 'relay', now())
  returning id into v_id;

  -- Attribution is READ, never accepted. profiles is the name authority.
  select display_name into v_name from public.profiles where id = v_uid;

  return jsonb_build_object('ok', true, 'status', 'accepted',
    'report_id', v_id, 'display_name', coalesce(v_name, 'player'),
    'relay', true, 'reports_this_hour', v_hour + 1);
end $function$;
