-- supabase/migrations/4101-bug-digest-address.sql — THE DAILY BUG SUMMARY IS ASKED OF THE RENTED MACHINE TOO
-- STATUS: supabase/migration-notes/4101-bug-digest-address.sql.json. Applied as ONE transaction by the apply tool; never begin/commit here.
--
-- hr_bug_digest_post posts beside the engine's own address (hr_tick_config.edge_url) and refused anything but https. On one machine (services/one-machine) that
-- address is the hunt program's, over Docker's own network: the summary stopped there with no_url, and nobody was told. That one address is let in, and no other.
-- On Supabase nothing changes: edge_url is held to its https address by the table. No value moves here. WAY BACK: 2181-bug-digest.sql's body.

do $mig$
declare v_src text;
begin
  select replace(prosrc, chr(13), '') into v_src from pg_proc where oid = to_regprocedure('public.hr_bug_digest_post(bigint)');
  if v_src is null then raise exception 'PRECONDITION: apply 2181-bug-digest.sql first'; end if;
  if position('DIGEST-ADDRESS' in v_src) = 0 and md5(v_src) <> 'c0e129cf8ad830352e5cfe63864c8d06' then raise exception 'PIN: hr_bug_digest_post moved since this file was written (md5 %): re-derive it', md5(v_src); end if;
end $mig$;

create or replace function public.hr_bug_digest_post(p_id bigint) returns text
language plpgsql
security definer
set search_path = public, pg_catalog
as $fn$
declare
  v_url text := (select c.edge_url from public.hr_tick_config c limit 1);
  v_body text := jsonb_build_object('op', 'bug_digest', 'id', p_id)::text;
  v_key text; v_old text; v_gate jsonb; v_auth text; v_sha text;
begin
  -- DIGEST-ADDRESS (4101-bug-digest-address.sql): or the one rented machine's own hunt program, which hands the post on inside the machine (services/one-machine)
  if v_url is null or (v_url !~ '^https://[^?#]+/hr-accrue$' and v_url <> 'http://hunts:8787/functions/v1/hr-accrue') then return 'no_url'; end if;
  if to_regprocedure('net.http_post(text,jsonb,jsonb,jsonb,integer)') is null or to_regclass('vault.decrypted_secrets') is null then return 'no_post'; end if;
  v_sha := public.hr_tick_body_sha256(v_body);
  if v_sha is null then return 'no_post'; end if;
  v_auth := public.hr_tick_auth_header(floor(extract(epoch from now()) / 30)::bigint, v_sha);
  execute 'select decrypted_secret from vault.decrypted_secrets where name = $1 limit 1' into v_key using 'hr_tick_gateway_apikey';
  execute 'select decrypted_secret from vault.decrypted_secrets where name = $1 limit 1' into v_old using 'hr_tick_gateway_key';
  v_gate := public.hr_tick_gateway_headers(v_key, v_old);
  if v_auth is null or v_gate is null then return 'no_post'; end if;
  execute 'select net.http_post($1, $2, $3, $4, $5)' using regexp_replace(v_url, 'hr-accrue$', 'bug-digest'), v_body::jsonb, '{}'::jsonb,
    v_gate || jsonb_build_object('Content-Type', 'application/json', 'X-HR-Tick-Auth', v_auth), 100000;
  return null;
exception when others then
  return 'no_post';
end $fn$;
revoke all on function public.hr_bug_digest_post(bigint) from public, anon, authenticated, service_role;

-- ── §4 SELF-CHECK: the machine's own address passes the address line, a stranger's does not; rolled back whole ──
do $mig$
declare v_role text; v_to text; v_said text;
begin
  begin
    alter table public.hr_tick_config drop constraint if exists hr_tick_config_edge_url_ck;
    alter table public.hr_tick_config drop constraint if exists hr_tick_config_save_pools_url_ck;
    foreach v_to in array array['http://hunts:8787/functions/v1/hr-accrue', 'http://elsewhere:8787/functions/v1/hr-accrue', 'http://hunts:8787/functions/v1/hr-accrue?a', 'http://hunts:8787.example.test/functions/v1/hr-accrue'] loop
      update public.hr_tick_config set edge_url = v_to where id;
      exit when not found;
      v_said := public.hr_bug_digest_post(0);
      if (v_to = 'http://hunts:8787/functions/v1/hr-accrue') = (v_said is not distinct from 'no_url') then raise exception 'VERIFY: % was answered %', v_to, v_said; end if;
    end loop;
    raise exception using errcode = 'HR878', message = 'bug-digest-address - rolling back';
  exception when sqlstate 'HR878' then null;
  end;
  foreach v_role in array array['anon', 'authenticated', 'service_role'] loop
    if has_function_privilege(v_role, 'public.hr_bug_digest_post(bigint)', 'execute') then raise exception 'VERIFY: % can send the summary', v_role; end if;
  end loop;
  perform public.hr_assert_grant_hygiene(true);
end $mig$;
