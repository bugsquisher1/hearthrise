-- supabase/current/hr_access_check.sql: hr_access_check AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_access_check

CREATE OR REPLACE FUNCTION public.hr_access_check()
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_rpc text;
  v_purge timestamptz;
  v_head json; v_len text; v_most int;
begin
  -- Two statements, not `is null OR hr_admitted(…)`: SQL does not promise to
  -- short-circuit, and anon / service_role hold no EXECUTE on hr_admitted.
  -- REQUEST-BUDGET (3111-request-budget.sql): in the hook alone, where the role is still the request's. POST alone, then one of the account's requests.
  if current_user in ('anon', 'authenticated') then
    if coalesce(nullif(current_setting('request.method', true), ''), 'POST') <> 'POST' then
      raise sqlstate 'PGRST' using
        message = '{"code":"hr_post_only","message":"Not available.","details":null,"hint":null}',
        detail  = '{"status":405,"headers":{}}';
    end if;
    -- REQUEST-SIZE (3791-request-size.sql): PostgREST runs this hook before it hands the body to the function, so a body past its size is never unpacked.
    v_head := nullif(current_setting('request.headers', true), '')::json;
    if v_head is not null then
      v_len := v_head->>'content-length';
      v_most := case when v_uid is null then 16384 when current_setting('request.path', true) ~ '/rpc/hr_put_client_states$' then 300000 else 131072 end;
      if v_len is null or v_len !~ '^[0-9]{1,9}$' or v_head->>'transfer-encoding' is not null then
        raise sqlstate 'PGRST' using
          message = '{"code":"hr_no_length","message":"Not available.","details":null,"hint":null}',
          detail  = '{"status":411,"headers":{}}';
      elsif v_len::int > v_most then
        raise sqlstate 'PGRST' using
          message = '{"code":"hr_too_big","message":"That request is too large.","details":null,"hint":null}',
          detail  = '{"status":413,"headers":{}}';
      end if;
    end if;
    if v_uid is not null and current_setting('transaction_read_only') = 'off' then
      if not public.hr_call_spend() then
        raise sqlstate 'PGRST' using
          message = '{"code":"hr_too_fast","message":"Too many requests. Try again in a minute.","details":null,"hint":null}',
          detail  = '{"status":429,"headers":{}}';
      end if;
    end if;
  end if;
  if v_uid is null then return; end if;
  if public.hr_admitted(v_uid) then
    -- GM-TOOLS (2027-03-13-gm-tools.sql): THE WALL'S DOOR. Default deny: a walled account reaches only the RPCs on the list. A table
    -- request, a name nobody has decided on, or no path at all is refused.
    if exists (select 1 from public.hr_gm_accounts g where g.user_id = v_uid) then
      v_rpc := substring(coalesce(current_setting('request.path', true), '') from '/rpc/([a-z0-9_]+)$');
      if v_rpc is null or not exists (select 1 from public.hr_gm_wall_allow a where a.rpc = v_rpc) then
        raise sqlstate 'PGRST' using
          message = '{"code":"hr_gm_walled","message":"A Game Master account can''t do that.","details":null,"hint":null}',
          detail  = '{"status":403,"headers":{}}';
      end if;
    end if;
    return;
  end if;
  -- ACCOUNT-PRIVACY (1322-account-privacy.sql): a refused account is read no further than this. A leaving account reaches its Cancel,
  -- the request (which answers its dates) and its own data, and nothing else; any other refused account (banned, closed) may ask to
  -- leave and may download its data: erasure and access are rights a ban does not take. PostgREST routes on this path, so naming
  -- it runs exactly that function; an unread path reads as none of them.
  v_rpc := substring(coalesce(current_setting('request.path', true), '') from '/rpc/([a-z0-9_]+)$');
  select d.purge_at into v_purge from public.hr_account_deletions d where d.user_id = v_uid;
  if v_purge is not null then
    if v_rpc in ('hr_account_keep', 'hr_account_delete_request', 'hr_account_export') then return; end if;
    raise sqlstate 'PGRST' using
      message = jsonb_build_object('code', 'hr_account_leaving', 'message', 'This account is set to be deleted.',
                                   'details', to_char(v_purge at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'), 'hint', null)::text,
      detail  = '{"status":403,"headers":{}}';
  end if;
  if v_rpc in ('hr_account_delete_request', 'hr_account_export') then return; end if;
  if exists (select 1 from public.hr_bans b where b.user_id = v_uid) then
    raise sqlstate 'PGRST' using
      message = '{"code":"hr_banned","message":"This account has been banned from Hearthrise.","details":null,"hint":null}',
      detail  = '{"status":403,"headers":{}}';
  end if;
  raise sqlstate 'PGRST' using
    message = '{"code":"hr_closed","message":"Hearthrise is closed while we rebuild it.","details":null,"hint":null}',
    detail  = '{"status":403,"headers":{}}';
end $function$;
