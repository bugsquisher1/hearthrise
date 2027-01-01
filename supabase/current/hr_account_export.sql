-- supabase/current/hr_account_export.sql: hr_account_export AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_account_export

CREATE OR REPLACE FUNCTION public.hr_account_export()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  -- THE WORK IS CAPPED SO IT CANNOT OUTRUN THE STATEMENT TIMEOUT: a download that failed would not be counted (it rolls back with the
  -- count), so it must not be able to fail by size. 1,000 rows a table, newest first, and 20,000 in all; the rest is named in `truncated`.
  c_cap constant int := 1000;
  c_total constant int := 20000;
  c_day constant int := 3;
  -- EXPORT-WHOLE-ROW (1463-export-whole-row.sql): `x.*` is the row even where the table has a column named x (town_positions)
  v_uid uuid := auth.uid(); v_n int; r record; v_strip text[]; v_ord text; v_rows jsonb; v_total bigint; v_u jsonb; v_part jsonb;
  v_tables jsonb := '{}'::jsonb; v_trunc jsonb := '{}'::jsonb; v_withheld jsonb := '[]'::jsonb; v_seen text[] := '{}'; v_left int := c_total; v_take int;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_rate_ok(v_uid, 'account', 10, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  perform pg_advisory_xact_lock(hashtextextended('hr:account:' || v_uid::text, 0));
  select count(*) into v_n from public.hr_account_export_log where user_id = v_uid and at > now() - interval '1 day';
  if v_n >= c_day then
    return jsonb_build_object('ok', false, 'error', 'export_limit', 'limit', c_day,
      'next_at', (select min(l.at) + interval '1 day' from public.hr_account_export_log l where l.user_id = v_uid and l.at > now() - interval '1 day'));
  end if;
  insert into public.hr_account_export_log (user_id) values (v_uid);
  select to_jsonb(u) into v_u from auth.users u where u.id = v_uid;
  for r in select m.tbl, m.col, m.export, m.redact, m.why from public.hr_account_data_map m
            where m.export in ('own', 'withheld') and to_regclass('public.' || quote_ident(m.tbl)) is not null order by m.tbl, m.col loop
    if r.export = 'withheld' then
      if not (r.tbl = any (v_seen)) then
        v_withheld := v_withheld || jsonb_build_array(jsonb_build_object('table', r.tbl, 'why', r.why));
        v_seen := v_seen || r.tbl;
      end if;
      continue;
    end if;
    execute format('select count(*) from public.%I where %I = $1', r.tbl, r.col) into v_total using v_uid;
    if v_total = 0 then continue; end if;
    v_take := least(c_cap, v_left);
    if v_take <= 0 then v_trunc := v_trunc || jsonb_build_object(r.tbl, v_total); continue; end if;
    -- every account column of the table (the owner's own included: it is always them) and the map's internal fields
    select coalesce(array_agg(o.col::text), '{}') || r.redact into v_strip from public.hr_account_data_map o where o.tbl = r.tbl and o.purge <> 'none';
    select a.attname into v_ord from pg_attribute a
     where a.attrelid = ('public.' || quote_ident(r.tbl))::regclass and a.attnum > 0 and not a.attisdropped
       and a.atttypid = 'timestamptz'::regtype
       and a.attname in ('at', 'created_at', 'found_at', 'bought_at', 'started_at', 'entered_at', 'joined_at', 'updated_at', 'seen_at')
     order by array_position(array['at', 'created_at', 'found_at', 'bought_at', 'started_at', 'entered_at', 'joined_at', 'updated_at', 'seen_at'], a.attname::text)
     limit 1;
    -- a table where they can stand on either side (a sale, a friendship) says which side each row is theirs by
    v_part := case when (select count(*) from public.hr_account_data_map o where o.tbl = r.tbl and o.export = 'own') > 1
                   then jsonb_build_object('your_part', r.col) else '{}'::jsonb end;
    execute format('select coalesce(jsonb_agg(public.hr_account_export_scrub(to_jsonb(x.*) - $2, $1) || $3), ''[]''::jsonb) from (select * from public.%I where %I = $1 %s limit %s) x',
                   r.tbl, r.col, case when v_ord is null then '' else format('order by %I desc', v_ord) end, v_take)
      into v_rows using v_uid, v_strip, v_part;
    v_left := v_left - least(v_total, v_take)::int;
    v_tables := jsonb_set(v_tables, array[r.tbl], coalesce(v_tables->r.tbl, '[]'::jsonb) || v_rows);
    if v_total > v_take then v_trunc := v_trunc || jsonb_build_object(r.tbl, v_total); end if;
  end loop;
  for r in select distinct u.tbl from public.hr_account_unmapped() u order by 1 loop
    v_withheld := v_withheld || jsonb_build_array(jsonb_build_object('table', r.tbl, 'why', 'Not yet classified. Left out until it is.'));
  end loop;
  return jsonb_build_object('ok', true, 'format', 'hearthrise-account-export-1', 'made_at', now(),
    'account', jsonb_build_object('id', v_uid, 'email', v_u->>'email', 'created_at', v_u->'created_at',
                                  'last_sign_in_at', v_u->'last_sign_in_at', 'email_confirmed_at', v_u->'email_confirmed_at'),
    'tables', v_tables, 'truncated', v_trunc, 'withheld', v_withheld);
end $function$;
