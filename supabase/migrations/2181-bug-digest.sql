-- ═══════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2181-bug-digest.sql — THE BUG REPORT SUMMARY: once a day Claude reads the new reports and sorts them by problem
--   (claude/project-thread-m03fem, 2026-12-24; Tyler 2026-12-24: "1 for sure").
--
-- STATUS: supabase/migration-notes/2181-bug-digest.sql.json (STAGED until the Coordinator applies it). One transaction by the apply tool;
-- never begin/commit here. A second apply is byte-identical.
-- ORDER: after 2180-claude-spend.sql (the caps, and the detector's list) and 2060-gm-events.sql (the page beside it).
--
-- ── HOW IT GOES ─────────────────────────────────────────────────────────────
-- 12:10 UTC (6:10 AM in Chicago in winter), or Run Now on the Game Master page: hr_bug_digest_start makes a row and posts its id to the Edge
-- function bug-digest, signed as the world tick signs its posts (hr_tick_auth_header). The function takes the reports (hr_bug_digest_take, once
-- a row), asks Claude under 2180's caps, and hands the answer back (hr_bug_digest_put), which checks all of it. No new report: no call.
-- With the switch off, no key, no credit or a cap reached, nothing is lost: the reports wait for the next run and the row says why.
--
-- ── WHAT LEAVES THE DATABASE FOR CLAUDE ─────────────────────────────────────
-- For each report: a number that counts from 1, its text, version, phone or desktop, the open window, the hunting ground and two console lines.
-- hr_bug_scrub takes out emails, links, ids, IP addresses, keys, phone numbers, @names and every name of the reporter and their party. No account
-- id, name, picture, browser or party goes. A name someone types about somebody else still can.
--
-- ── EXPLOIT SURFACE ─────────────────────────────────────────────────────────
-- A report is a stranger's text and may hold orders for the model. The worst it can do is a wrong line on this page: the model has no tools, the
-- answer may only sort reports of its own batch into groups, a report it leaves out is shown as not sorted, and links are taken out of what it
-- writes. No client role reaches a table; three calls for a Game Master, each opened by hr_gm_open on auth.uid() alone and journalled; two doors for
-- hr_engine, each by a row's id and its state. MOVES NO PLAYER VALUE, and changes no report.
-- COST: one short job a day. REVERSIBLE: drop the job, the functions and the two tables.
-- ═══════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ──
do $$
begin
  if to_regprocedure('public.hr_ai_reserve(text,text,integer,integer)') is null then raise exception '2181 PRECONDITION: apply 2180-claude-spend.sql first'; end if;
  if to_regprocedure('public.hr_gm_open(uuid,text,uuid,integer,text,uuid)') is null or to_regclass('public.hr_gm_wall_allow') is null
     or to_regprocedure('public.hr_tick_auth_header(bigint,text)') is null or to_regclass('public.bug_reports') is null then
    raise exception '2181 PRECONDITION: the Game Master tools, the tick''s signature and bug_reports first'; end if;
end $$;

-- ── §1 THE TABLES ───────────────────────────────────────────────────────────
create table if not exists public.hr_bug_digests (
  id         bigint generated always as identity primary key,
  made_at    timestamptz not null default clock_timestamp(),
  made_by    text not null check (made_by in ('daily', 'asked')),
  state      text not null check (state in ('waiting', 'taken', 'done', 'failed', 'quiet')),
  reason     text check (reason ~ '^[a-z0-9_]{1,40}$'),
  batch      bigint[] not null default '{}',
  call_id    bigint,
  summary    text check (length(summary) <= 600),
  groups     jsonb not null default '[]',
  done_at    timestamptz
);
create table if not exists public.hr_bug_groups (
  id         bigint generated always as identity primary key,
  title      text not null check (length(title) between 1 and 100),
  kind       text not null check (kind in ('bug', 'idea', 'question', 'unclear')),
  first_at   timestamptz not null default clock_timestamp()
);
-- Which problem a report is, once. group_id null: read, and left out by the answer.
create table if not exists public.hr_bug_sorted (
  report_id  bigint primary key references public.bug_reports(id) on delete cascade,
  digest_id  bigint not null references public.hr_bug_digests(id) on delete cascade,
  group_id   bigint references public.hr_bug_groups(id) on delete set null
);
create index if not exists hr_bug_sorted_group on public.hr_bug_sorted (group_id);
create index if not exists hr_bug_sorted_digest on public.hr_bug_sorted (digest_id);

-- ── §2 WHAT MAY LEAVE, AND WHAT IS NEW ──────────────────────────────────────
create or replace function public.hr_bug_scrub(p_text text, p_names text[])
returns text language plpgsql immutable set search_path = public, pg_catalog as $fn$
declare v text := public.hr_chat_clean(p_text); n text;
begin
  v := regexp_replace(v, '([a-zA-Z][a-zA-Z0-9+.-]*://|www\.)[^[:space:]]+', '[link]', 'g');
  v := regexp_replace(v, '[^[:space:]@<>"'',;()]+@[^[:space:]@<>"'',;()]+\.[[:alpha:]]{2,}', '[email]', 'g');
  v := regexp_replace(v, 'eyJ[A-Za-z0-9_-]{8,}[.A-Za-z0-9_-]*|\m(sb[a-z]*|sk|pk|gh[a-z])[_-][A-Za-z0-9_-]{8,}', '[key]', 'g');
  v := regexp_replace(v, '[0-9a-fA-F]{8}-([0-9a-fA-F]{4}-){3}[0-9a-fA-F]{12}', '[id]', 'g');
  v := regexp_replace(v, '\m[0-9]{1,3}(\.[0-9]{1,3}){3}\M', '[ip]', 'g');
  v := regexp_replace(v, '([0-9a-fA-F]{1,4}:){2,7}(:[0-9a-fA-F]{1,4}){1,6}|([0-9a-fA-F]{1,4}:){4,7}[0-9a-fA-F]{1,4}', '[ip]', 'g');
  v := regexp_replace(v, '\+?([0-9][ ().-]{0,2}){9,}', '[number] ', 'g');
  foreach n in array coalesce(p_names, '{}') loop
    if length(btrim(n)) >= 3 then v := regexp_replace(v, regexp_replace(btrim(n), '([^[:alnum:]_[:space:]])', '\\\1', 'g'), '[player]', 'gi'); end if;
  end loop;
  v := regexp_replace(v, '@[[:alnum:]_.]{2,}|[[:alnum:]_.]{2,32}#[0-9]{4}\M', '[player]', 'g');
  return btrim(v);
end $fn$;

-- The names a report's own reporter goes by: the account's, its heroes', and those its state wrote down for the party.
create or replace function public.hr_bug_names(p_user uuid, p_state jsonb)
returns text[] language sql stable security definer set search_path = public, pg_catalog as $fn$
  select coalesce(array_agg(distinct x.n order by x.n), '{}') from (
    select p.display_name as n from public.profiles p where p.id = p_user
    union all select c.name from public.character_names c where c.user_id = p_user
    union all select p_state->'character'->>'name'
    -- eight seats at most: the state is what its sender wrote
    union all (select s.v->>'name' from jsonb_array_elements(case when jsonb_typeof(p_state#>'{hunt,party,seats}') = 'array' then p_state#>'{hunt,party,seats}' else '[]' end) with ordinality s(v, n) where s.n <= 8)
  ) x where length(x.n) between 3 and 60
$fn$;

create or replace function public.hr_bug_new()
returns setof public.bug_reports language sql stable security definer set search_path = public, pg_catalog as $fn$
  select b.* from public.bug_reports b
   where b.status = 'new' and b.created_at > clock_timestamp() - interval '30 days'
     and not exists (select 1 from public.hr_bug_sorted s where s.report_id = b.id)
   order by b.id
$fn$;

-- ── §3 STARTING ONE ─────────────────────────────────────────────────────────
-- Posts one signed line, { op, id }, to the function beside the engine. Null when it left, else why not. No secret is read into a variable here.
create or replace function public.hr_bug_digest_post(p_id bigint)
returns text language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare
  v_url text := (select c.edge_url from public.hr_tick_config c limit 1);
  v_body text := jsonb_build_object('op', 'bug_digest', 'id', p_id)::text;
  v_key text; v_old text; v_gate jsonb; v_auth text; v_sha text;
begin
  if v_url is null or v_url !~ '^https://[^?#]+/hr-accrue$' then return 'no_url'; end if;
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

create or replace function public.hr_bug_digest_start(p_by text)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare v_id bigint; v_why text;
begin
  perform pg_advisory_xact_lock(hashtextextended('hr:bug:digest', 0));
  update public.hr_bug_digests set state = 'failed', reason = 'no_answer', done_at = clock_timestamp()
   where state in ('waiting', 'taken') and made_at < clock_timestamp() - interval '10 minutes';
  if not coalesce((select f.enabled from public.hr_ai_features f where f.feature = 'bug_digest'), false) then return jsonb_build_object('ok', false, 'error', 'off'); end if;
  if exists (select 1 from public.hr_bug_digests d where d.state in ('waiting', 'taken')) then return jsonb_build_object('ok', false, 'error', 'digest_running'); end if;
  delete from public.hr_bug_digests d where d.made_at < clock_timestamp() - interval '400 days';
  delete from public.hr_bug_groups g where g.first_at < clock_timestamp() - interval '400 days' and not exists (select 1 from public.hr_bug_sorted s where s.group_id = g.id);
  if not exists (select 1 from public.hr_bug_new()) then
    if p_by = 'asked' then return jsonb_build_object('ok', false, 'error', 'digest_nothing_new'); end if;
    insert into public.hr_bug_digests (made_by, state, done_at) values (p_by, 'quiet', clock_timestamp());
    return jsonb_build_object('ok', true, 'state', 'quiet');
  end if;
  insert into public.hr_bug_digests (made_by, state) values (p_by, 'waiting') returning id into v_id;
  v_why := public.hr_bug_digest_post(v_id);
  if v_why is not null then
    update public.hr_bug_digests set state = 'failed', reason = v_why, done_at = clock_timestamp() where id = v_id;
    return jsonb_build_object('ok', true, 'state', 'failed'); end if;
  return jsonb_build_object('ok', true, 'state', 'waiting');
end $fn$;

-- ── §4 THE ENGINE'S TWO DOORS ───────────────────────────────────────────────
-- The reports of one waiting row, once: a signed post played again finds it taken. At most 60 reports and 80,000 bytes, oldest first; the rest wait.
create or replace function public.hr_bug_digest_take(p_id bigint)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare v_reports jsonb; v_known jsonb; v_batch bigint[];
begin
  update public.hr_bug_digests d set state = 'taken' where d.id = p_id and d.state = 'waiting' and d.made_at > clock_timestamp() - interval '10 minutes';
  if not found then return jsonb_build_object('ok', false, 'error', 'not_waiting'); end if;
  with r as (
    select b.id, jsonb_strip_nulls(jsonb_build_object(
             'text', left(public.hr_bug_scrub(coalesce(nullif(b.description, ''), b.summary), n.names), 1500),
             'version', substring(b.build_version from '^[0-9a-zA-Z.]{1,16}$'),
             'device', substring(b.state->>'device' from '^(phone|desktop)$'),
             'window', substring(b.state->>'activeTab' from '^[a-zA-Z0-9_, -]{1,60}$'),
             'ground', substring(b.state#>>'{hunt,id}' from '^[a-z0-9_]{1,40}$'),
             'console', (select jsonb_agg(left(public.hr_bug_scrub(e.v->>'msg', n.names), 160) order by e.i desc)
                           from jsonb_array_elements(case when jsonb_typeof(b.errors) = 'array' then b.errors else '[]' end) with ordinality e(v, i)
                          where e.i > jsonb_array_length(b.errors) - 2 and length(e.v->>'msg') > 0))) as j
      from (select * from public.hr_bug_new() limit 60) b cross join lateral (select public.hr_bug_names(b.user_id, b.state) as names) n
  ), k as (select r.*, row_number() over (order by r.id) as n, sum(octet_length(r.j::text)) over (order by r.id) as bytes from r)
  select jsonb_agg(jsonb_build_object('n', k.n) || k.j order by k.n), array_agg(k.id order by k.n) into v_reports, v_batch from k where k.bytes <= 80000 or k.n = 1;
  if v_batch is null then
    update public.hr_bug_digests set state = 'quiet', done_at = clock_timestamp() where id = p_id;
    return jsonb_build_object('ok', false, 'error', 'nothing_new'); end if;
  update public.hr_bug_digests set batch = v_batch where id = p_id;
  select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'title', x.title, 'kind', x.kind, 'reports', x.n) order by x.last desc), '[]'::jsonb) into v_known
    from (select g.id, g.title, g.kind, count(*) as n, max(b.created_at) as last from public.hr_bug_groups g join public.hr_bug_sorted s on s.group_id = g.id
            join public.bug_reports b on b.id = s.report_id and b.status in ('new', 'triaged')
           group by g.id having max(b.created_at) > clock_timestamp() - interval '60 days' order by max(b.created_at) desc limit 40) x;
  return jsonb_build_object('ok', true, 'reports', v_reports, 'known', v_known);
end $fn$;

-- The answer, or p_reason for why there is none. Nothing in p_body is trusted: only this row's own reports, each in one group, known kinds,
-- bounded text with its links taken out. A report no group names is kept as not sorted.
create or replace function public.hr_bug_digest_put(p_id bigint, p_reason text, p_call bigint, p_body jsonb)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare
  v_d public.hr_bug_digests%rowtype; v_out jsonb := '[]'; v_g jsonb; v_ids bigint[]; v_left bigint[]; v_group bigint; v_title text; v_kind text;
begin
  select * into v_d from public.hr_bug_digests d where d.id = p_id and d.state = 'taken' for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'not_taken'); end if;
  if p_reason is not null or jsonb_typeof(p_body->'groups') is distinct from 'array' then
    update public.hr_bug_digests set state = 'failed', done_at = clock_timestamp(), call_id = p_call,
           reason = coalesce(substring(p_reason from '^[a-z0-9_]{1,40}$'), 'bad_answer') where id = p_id;
    return jsonb_build_object('ok', true, 'state', 'failed'); end if;
  v_left := v_d.batch;
  for v_g in select g.v from jsonb_array_elements(p_body->'groups') with ordinality g(v, i) where jsonb_typeof(g.v) = 'object' order by g.i limit 60 loop
    select array_agg(distinct v_d.batch[x.n::int]) into v_ids
      from (select e.v #>> '{}' as n from jsonb_array_elements(case when jsonb_typeof(v_g->'reports') = 'array' then v_g->'reports' else '[]' end) e(v)) x
     where x.n ~ '^[0-9]{1,3}$' and v_d.batch[x.n::int] = any (v_left);
    continue when v_ids is null;
    v_title := left(public.hr_bug_scrub(v_g->>'title', '{}'), 100);
    v_kind := case when v_g->>'kind' in ('bug', 'idea', 'question', 'unclear') then v_g->>'kind' else 'unclear' end;
    v_group := null;
    if v_g->>'known' ~ '^[0-9]{1,15}$' then select g.id into v_group from public.hr_bug_groups g where g.id = (v_g->>'known')::bigint; end if;
    if v_group is null then
      continue when coalesce(v_title, '') = '';
      insert into public.hr_bug_groups (title, kind) values (v_title, v_kind) returning id into v_group;
    end if;
    insert into public.hr_bug_sorted (report_id, digest_id, group_id) select unnest(v_ids), p_id, v_group on conflict (report_id) do nothing;
    v_left := array(select unnest(v_left) except select unnest(v_ids));
    v_out := v_out || jsonb_build_object('group', v_group, 'urgency', case when v_g->>'urgency' in ('high', 'normal', 'low') then v_g->>'urgency' else 'normal' end,
                                         'what', left(public.hr_bug_scrub(v_g->>'what', '{}'), 400));
  end loop;
  insert into public.hr_bug_sorted (report_id, digest_id) select unnest(v_left), p_id on conflict (report_id) do nothing;
  update public.hr_bug_digests set state = 'done', done_at = clock_timestamp(), call_id = p_call, groups = v_out,
         summary = left(public.hr_bug_scrub(p_body->>'summary', '{}'), 600) where id = p_id;
  return jsonb_build_object('ok', true, 'state', 'done');
end $fn$;

-- ── §5 THE GAME MASTER'S THREE CALLS ────────────────────────────────────────
create or replace function public.hr_bug_report_line(p_b public.bug_reports)
returns jsonb language sql stable security definer set search_path = public, pg_catalog as $fn$
  select jsonb_build_object('id', p_b.id, 'at', p_b.created_at, 'version', p_b.build_version, 'device', substring(p_b.state->>'device' from '^(phone|desktop)$'),
                            'text', left(public.hr_chat_clean(coalesce(nullif(p_b.description, ''), p_b.summary)), 500))
$fn$;

create or replace function public.hr_gm_bug_digest()
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare v_uid uuid := auth.uid(); v_no jsonb; v_list jsonb; v_f public.hr_ai_features%rowtype;
begin
  v_no := public.hr_gm_open(v_uid, 'bug_digest', null, null, null, null);
  if v_no is not null then return v_no; end if;
  if not public.hr_rate_ok(v_uid, 'gm:read', 120, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  select * into v_f from public.hr_ai_features f where f.feature = 'bug_digest';
  select coalesce(jsonb_agg(x.j order by x.id desc), '[]'::jsonb) into v_list from (
    select d.id, jsonb_build_object('id', d.id, 'at', d.made_at, 'by', d.made_by, 'summary', d.summary, 'reports', cardinality(d.batch),
             'state', case when d.state in ('waiting', 'taken') then case when d.made_at < clock_timestamp() - interval '10 minutes' then 'failed' else 'running' end else d.state end,
             'reason', case when d.state in ('waiting', 'taken') then 'no_answer' else d.reason end,
             'groups', (select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'title', g.title, 'kind', g.kind, 'urgency', e.v->>'urgency', 'what', e.v->>'what', 'first', g.first_at,
                          'known', exists (select 1 from public.hr_bug_sorted s where s.group_id = g.id and s.digest_id < d.id),
                          'total', (select count(*) from public.hr_bug_sorted s where s.group_id = g.id),
                          'reports', (select coalesce(jsonb_agg(public.hr_bug_report_line(b) order by b.id), '[]'::jsonb) from public.hr_bug_sorted s join public.bug_reports b on b.id = s.report_id
                                       where s.group_id = g.id and s.digest_id = d.id)) order by e.i), '[]'::jsonb)
                          from jsonb_array_elements(d.groups) with ordinality e(v, i) join public.hr_bug_groups g on g.id = (e.v->>'group')::bigint),
             'unsorted', (select coalesce(jsonb_agg(public.hr_bug_report_line(b) order by b.id), '[]'::jsonb) from public.hr_bug_sorted s join public.bug_reports b on b.id = s.report_id
                           where s.digest_id = d.id and s.group_id is null)) as j
      from public.hr_bug_digests d order by d.id desc limit 14) x;
  return public.hr_gm_close(v_uid, 'bug_digest', null, null, null, null, jsonb_build_object('ok', true, 'on', coalesce(v_f.enabled, false),
    'waiting', (select count(*) from public.hr_bug_new()), 'digests', v_list,
    'day', public.hr_ai_spent('bug_digest', date_trunc('day', clock_timestamp(), 'UTC')), 'day_cap', v_f.day_cap,
    'month', public.hr_ai_spent('bug_digest', date_trunc('month', clock_timestamp(), 'UTC')), 'month_cap', v_f.month_cap));
end $fn$;

create or replace function public.hr_gm_bug_digest_run(p_idem uuid)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare v_uid uuid := auth.uid(); v_no jsonb;
begin
  v_no := public.hr_gm_open(v_uid, 'bug_digest_run', null, null, null, p_idem);
  if v_no is not null then return v_no; end if;
  if not public.hr_rate_ok(v_uid, 'gm:write', 60, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  return public.hr_gm_close(v_uid, 'bug_digest_run', null, null, null, p_idem, public.hr_bug_digest_start('asked'));
end $fn$;

create or replace function public.hr_gm_bug_digest_set(p_on boolean, p_idem uuid)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare v_uid uuid := auth.uid(); v_no jsonb;
begin
  v_no := public.hr_gm_open(v_uid, 'bug_digest_set', null, null, null, p_idem);
  if v_no is not null then return v_no; end if;
  if not public.hr_rate_ok(v_uid, 'gm:write', 60, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  update public.hr_ai_features set enabled = coalesce(p_on, false) where feature = 'bug_digest';
  return public.hr_gm_close(v_uid, 'bug_digest_set', null, null, case when p_on then 'on' else 'off' end, p_idem, jsonb_build_object('ok', true, 'on', coalesce(p_on, false)));
end $fn$;

-- ── §6 GRANTS, THE CLIENT BASELINE, THE WALL AND THE JOB ────────────────────
do $grants$
declare v_sig text; v_role text; t text;
begin
  foreach t in array array['hr_bug_digests', 'hr_bug_groups', 'hr_bug_sorted'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public', t);
    foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then
        execute format('revoke all on public.%I from %I', t, v_role);
        if t <> 'hr_bug_sorted' then execute format('revoke all on sequence public.%I from %I', t || '_id_seq', v_role); end if;
      end if;
    end loop;
  end loop;
  foreach v_sig in array array['hr_bug_scrub(text,text[])', 'hr_bug_names(uuid,jsonb)', 'hr_bug_new()', 'hr_bug_digest_post(bigint)', 'hr_bug_digest_start(text)', 'hr_bug_digest_take(bigint)',
                               'hr_bug_digest_put(bigint,text,bigint,jsonb)', 'hr_bug_report_line(public.bug_reports)', 'hr_gm_bug_digest()', 'hr_gm_bug_digest_run(uuid)', 'hr_gm_bug_digest_set(boolean,uuid)'] loop
    execute format('revoke all on function public.%s from public', v_sig);
    foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function public.%s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
  grant execute on function public.hr_gm_bug_digest() to authenticated;
  grant execute on function public.hr_gm_bug_digest_run(uuid) to authenticated;
  grant execute on function public.hr_gm_bug_digest_set(boolean, uuid) to authenticated;
  if exists (select 1 from pg_roles where rolname = 'hr_engine') then
    execute 'grant execute on function public.hr_bug_digest_take(bigint) to hr_engine';
    execute 'grant execute on function public.hr_bug_digest_put(bigint, text, bigint, jsonb) to hr_engine';
  end if;
end $grants$;

delete from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname in ('hr_gm_bug_digest', 'hr_gm_bug_digest_run', 'hr_gm_bug_digest_set');
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_gm_bug_digest', '', 'authenticated', 'added 2181-bug-digest.sql: the Reports page''s summaries; refuses anyone but a walled GM account; journalled'),
  ('hr_gm_bug_digest_run', 'p_idem uuid', 'authenticated', 'added 2181-bug-digest.sql: asks for one summary now, under 2180''s caps; refuses anyone but a walled GM account; journalled'),
  ('hr_gm_bug_digest_set', 'p_on boolean, p_idem uuid', 'authenticated', 'added 2181-bug-digest.sql: turns the daily summary on or off; refuses anyone but a walled GM account; journalled');
insert into public.hr_gm_wall_allow (rpc, why) values
  ('hr_gm_bug_digest', 'the powers'), ('hr_gm_bug_digest_run', 'the powers'), ('hr_gm_bug_digest_set', 'the powers')
on conflict (rpc) do update set why = excluded.why;

do $mig$
begin
  if to_regprocedure('cron.schedule(text,text,text)') is null or to_regprocedure('public.hr_cron_ensure(text,text,text)') is null then
    raise notice '2181 §6: pg_cron absent here; hr-bug-digest is not scheduled'; return; end if;
  perform public.hr_cron_ensure('hr-bug-digest', '10 12 * * *', 'select public.hr_bug_digest_start(''daily'')');
end $mig$;

-- ── §7 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ─────────
-- (a) no role reaches a table or a helper; the three calls are `authenticated`'s alone, the two doors hr_engine's. (b) an ordinary account and no
-- account are refused by all three, and nothing changes. (c) nothing personal is in what the engine takes, and a row is taken once. (d) an answer that
-- names a report of another batch, twice, or not at all, a strange kind and a link: only this batch is sorted, once, the rest is not sorted.
do $chk$
declare
  c_gm constant uuid := '000000c9-0000-4000-a000-000000218101';
  c_p  constant uuid := '000000c9-0000-4000-a000-000000218102';
  f text; v_role text; v jsonb; v_id bigint; v_a bigint; v_b bigint; v_c bigint; t text;
begin
  foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
    continue when not exists (select 1 from pg_roles where rolname = v_role);
    foreach t in array array['hr_bug_digests', 'hr_bug_groups', 'hr_bug_sorted'] loop
      if has_table_privilege(v_role, 'public.' || t, 'select,insert,update,delete') then raise exception '2181 §7(a): % reaches %', v_role, t; end if;
    end loop;
    foreach f in array array['hr_bug_scrub(text,text[])', 'hr_bug_names(uuid,jsonb)', 'hr_bug_new()', 'hr_bug_digest_post(bigint)', 'hr_bug_digest_start(text)', 'hr_bug_report_line(public.bug_reports)'] loop
      if has_function_privilege(v_role, 'public.' || f, 'execute') then raise exception '2181 §7(a): % may call %', v_role, f; end if;
    end loop;
    foreach f in array array['hr_gm_bug_digest()', 'hr_gm_bug_digest_run(uuid)', 'hr_gm_bug_digest_set(boolean,uuid)'] loop
      if has_function_privilege(v_role, 'public.' || f, 'execute') <> (v_role = 'authenticated') then raise exception '2181 §7(a): % and % are wrong', v_role, f; end if;
    end loop;
    foreach f in array array['hr_bug_digest_take(bigint)', 'hr_bug_digest_put(bigint,text,bigint,jsonb)'] loop
      if has_function_privilege(v_role, 'public.' || f, 'execute') <> (v_role = 'hr_engine') then raise exception '2181 §7(a): % and % are wrong', v_role, f; end if;
    end loop;
  end loop;
  if exists (select 1 from pg_class c where c.relnamespace = 'public'::regnamespace and c.relname in ('hr_bug_digests', 'hr_bug_groups', 'hr_bug_sorted') and not c.relrowsecurity)
     or exists (select 1 from pg_policies where schemaname = 'public' and tablename in ('hr_bug_digests', 'hr_bug_groups', 'hr_bug_sorted')) then raise exception '2181 §7(a): row security is wrong'; end if;
  perform public.hr_assert_grant_hygiene(true);

  begin
    insert into auth.users (id) values (c_gm), (c_p) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_gm, '2181 §7 probe'), (c_p, '2181 §7 probe') on conflict (user_id) do nothing;
    insert into public.hr_gm_accounts (user_id, note) values (c_gm, '2181 §7 probe') on conflict do nothing;
    update public.bug_reports set status = 'fixed' where status = 'new';
    update public.hr_ai_features set enabled = false where feature = 'bug_digest';
    perform set_config('request.path', '/rpc/hr_gm_bug_digest', true);
    -- (b)
    foreach f in array array[c_p::text, ''] loop
      perform set_config('request.jwt.claim.sub', f, true), set_config('request.jwt.claims', case when f = '' then '' else json_build_object('sub', f, 'role', 'authenticated')::text end, true);
      if public.hr_gm_bug_digest()->>'error' is distinct from 'refused' or public.hr_gm_bug_digest_run(gen_random_uuid())->>'error' is distinct from 'refused'
         or public.hr_gm_bug_digest_set(true, gen_random_uuid())->>'error' is distinct from 'refused' or (select enabled from public.hr_ai_features where feature = 'bug_digest') then
        raise exception '2181 §7(b): an account that is no Game Master got through (%)', f; end if;
    end loop;
    -- the Game Master as its owner is: its session unlocked, where the lock is in place (2070-gm-lock.sql)
    if to_regclass('public.hr_gm_unlocks') is not null then
      insert into auth.sessions (id, user_id, aal, factor_id) values (c_gm, c_gm, 'aal2', c_gm);
      update public.hr_gm_lock set tools_on = true, factors = array[c_gm] where id;
      insert into public.hr_gm_unlocks (user_id, session_id, until_at, spent_at) values (c_gm, c_gm, clock_timestamp() + interval '10 minutes', 0);
    end if;
    perform set_config('request.jwt.claim.sub', c_gm::text, true), set_config('request.jwt.claims', json_build_object('sub', c_gm, 'role', 'authenticated', 'aal', 'aal2', 'session_id', c_gm)::text, true);
    if public.hr_gm_bug_digest_run(gen_random_uuid())->>'error' is distinct from 'off' then raise exception '2181 §7(b): a run started with the switch off'; end if;
    perform public.hr_gm_bug_digest_set(true, gen_random_uuid());
    if public.hr_gm_bug_digest_run(gen_random_uuid())->>'error' is distinct from 'digest_nothing_new' then raise exception '2181 §7(b): a run started with nothing to read'; end if;
    -- (c)
    insert into public.bug_reports (user_id, build_version, summary, description, state) values
      (c_p, '0.3.44', 'Bag', 'My bag is empty, write to a.b@example.com or 10.20.30.40, I am ' || c_p, '{"device":"phone","character":{"name":"Probe Hero"}}') returning id into v_a;
    insert into public.bug_reports (user_id, summary, description, state) values (c_p, 'x', 'Probe Hero lost its bag https://bad.example/x', '{"character":{"name":"Probe Hero"}}') returning id into v_b;
    insert into public.bug_reports (user_id, summary) values (c_p, 'Third') returning id into v_c;
    insert into public.hr_bug_digests (made_by, state) values ('asked', 'waiting') returning id into v_id;
    v := public.hr_bug_digest_take(v_id);
    if v->>'ok' <> 'true' or jsonb_array_length(v->'reports') <> 3 then raise exception '2181 §7(c): a take answered %', v; end if;
    if v::text ~* '(example\.com|10\.20|c9-0000|probe hero|bad\.example)' then raise exception '2181 §7(c): something personal was taken: %', v; end if;
    if public.hr_bug_digest_take(v_id)->>'error' is distinct from 'not_waiting' then raise exception '2181 §7(c): a row was taken twice'; end if;
    -- (d)
    v := public.hr_bug_digest_put(v_id, null, null, jsonb_build_object('summary', 'See https://bad.example', 'groups', jsonb_build_array(
      jsonb_build_object('title', 'Empty bag', 'kind', 'order', 'urgency', 'now', 'what', 'x', 'known', 999999, 'reports', jsonb_build_array(1, 2, 2, 77, -1, 'x')),
      jsonb_build_object('title', 'Again', 'kind', 'bug', 'reports', jsonb_build_array(1)), 'nonsense')));
    if v->>'state' is distinct from 'done' or (select count(distinct group_id) from public.hr_bug_sorted where report_id in (v_a, v_b)) <> 1
       or (select group_id from public.hr_bug_sorted where report_id = v_c) is not null or not exists (select 1 from public.hr_bug_sorted where report_id = v_c) then
      raise exception '2181 §7(d): the answer was sorted wrong'; end if;
    v := public.hr_gm_bug_digest()->'digests'->0;
    if jsonb_array_length(v->'groups') <> 1 or v#>>'{groups,0,kind}' <> 'unclear' or v#>>'{groups,0,urgency}' <> 'normal' or v->>'summary' ~ 'example' or jsonb_array_length(v->'unsorted') <> 1 then
      raise exception '2181 §7(d): the page reads %', v; end if;
    if public.hr_bug_digest_put(v_id, 'down', null, null)->>'error' is distinct from 'not_taken' then raise exception '2181 §7(d): a finished summary was written again'; end if;
    raise exception using errcode = 'HRM81', message = '2181 §7 complete - rolling back';
  exception when sqlstate 'HRM81' then null;
  end;
  if exists (select 1 from public.hr_gm_accounts where user_id = c_gm) then raise exception '2181 §7: a probe row stayed'; end if;
end $chk$;
