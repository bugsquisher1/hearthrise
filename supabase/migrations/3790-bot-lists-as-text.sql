-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3790-bot-lists-as-text.sql — THE BOT'S TWO LISTS COME IN AS TEXT
--
-- STATUS: supabase/migration-notes/3790-bot-lists-as-text.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 2242-discord-link.sql, the last file to write either function. Independent of 3791 and 3792; any order between them.
-- PRE-EA SECURITY LIST (CLAUDE.md §2): no value moves and no answer changes for the bot.
-- ── WHY ────────────────────────────────────────────────────────────────────
--   hr_bot_feed_take (bigint[]) and hr_bot_roles_take (jsonb) are open to a visitor and refuse a wrong key in their first line, but a typed list is
--   unpacked by the database while it reads the arguments, before that line runs. As text it is not: key, rate, length, then unpack.
-- ── WHAT CHANGES ───────────────────────────────────────────────────────────
--   hr_bot_feed_take(text, text, boolean)   was (text, bigint[], boolean); p_told past 1,000 characters is 'too_long'
--   hr_bot_roles_take(text, text)           was (text, jsonb); p_done past 16,000 characters is 'too_long'
--   The bot's requests stay byte for byte as they are: PostgREST matches arguments by name and hands a JSON list to a text argument as its text.
--   The old signatures are dropped in the same transaction: two with the same names would be ambiguous to PostgREST.
-- LOCKS: none a player's request waits for. EDGE: hr-accrue does not move. BOT: no deploy. CLIENT: none.
-- WAY BACK: way-back/3790-back.sql.
-- ════════════════════════════════════════════════════════════════════════
set local lock_timeout = '3s';

do $pre$
declare v record; v_md5 text;
begin
  for v in select * from (values
      ('public.hr_bot_feed_take(text,bigint[],boolean)', '33bbc74a719019c76fb6d71053799454'),
      ('public.hr_bot_roles_take(text,jsonb)', '06712ecf9465b5cb1711abda0aa7f395')) x(sig, was) loop
    if to_regprocedure(v.sig) is null then continue; end if;   -- applied before
    select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = to_regprocedure(v.sig);
    if v_md5 is distinct from v.was then raise exception 'BOT-LISTS: % is not the body this file replaces (md5 %); re-derive', v.sig, v_md5; end if;
  end loop;
end $pre$;
drop function if exists public.hr_bot_feed_take(text, bigint[], boolean);
drop function if exists public.hr_bot_roles_take(text, jsonb);

create or replace function public.hr_bot_feed_take(p_key text, p_told text default '[]', p_more boolean default true)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_batch constant int := 5; c_hour constant int := 20; c_account constant int := 4;
  r record; v_hour int; v_mine int; v_out jsonb := '[]'::jsonb; v_who jsonb; v_told bigint[];
begin
  -- BOT-LISTS (3790-bot-lists-as-text.sql): the list comes in as text; the key is read first, then the length, and only then is it unpacked
  if p_key is null or length(p_key) > 200 or not exists (
       select 1 from public.hr_bot_key k where k.id and k.sha256 = encode(sha256(convert_to(p_key, 'UTF8')), 'hex')) then
    return jsonb_build_object('ok', false, 'error', 'refused'); end if;
  if not public.hr_rate_ok('00000000-0000-0000-0000-000000000000', 'discord_feed', 60, interval '1 minute') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if length(p_told) > 1000 then return jsonb_build_object('ok', false, 'error', 'too_long'); end if;
  begin
    v_told := array(select e.v::bigint from jsonb_array_elements_text(coalesce(nullif(p_told, ''), '[]')::jsonb) with ordinality e(v, n) where e.v is not null order by e.n limit 20);
  exception when data_exception then return jsonb_build_object('ok', false, 'error', 'bad_list'); end;
  perform pg_advisory_xact_lock(hashtext('hr_bot_feed_take'));
  update public.hr_bot_feed f set state = 'told', data = f.data - 'by' where f.id = any (v_told) and f.state = 'sent';
  if p_more is not true or not exists (select 1 from public.hr_bot_feed_state s where s.id and s.on_since is not null) then return jsonb_build_object('ok', true, 'posts', '[]'::jsonb); end if;

  v_hour := (select count(*) from public.hr_bot_feed f where f.sent_at > now() - interval '1 hour' and f.state in ('sent', 'told'));
  for r in select f.* from public.hr_bot_feed f where f.state = 'due' or (f.state = 'sent' and f.tries < 3 and f.sent_at < now() - interval '2 minutes')
            order by array_position(array['worldboss', 'find', 'depth', 'climb', 'boss', 'level'], f.kind), f.due_at, f.id limit 200 loop
    exit when jsonb_array_length(v_out) >= c_batch or v_hour >= c_hour;
    if r.user_id is not null then
      if not public.hr_bot_shown(r.user_id, r.slot) then update public.hr_bot_feed set state = 'dropped' where id = r.id; continue; end if;
      v_mine := (select count(*) from public.hr_bot_feed f where f.user_id = r.user_id and f.sent_at > now() - interval '1 hour' and f.state in ('sent', 'told') and f.id <> r.id);
      continue when v_mine >= c_account;
    end if;
    v_who := case when r.user_id is null then '[]'::jsonb else
      (select coalesce(jsonb_agg(jsonb_build_object('name', left(public.hr_character_name(h.u, h.s), 24), 'look', public.hr_social_look(h.u, h.s)) order by h.n), '[]'::jsonb)
         from (select (b.v->>'u')::uuid as u, (b.v->>'s')::int as s, b.n
                 from jsonb_array_elements(coalesce(r.data->'by', jsonb_build_array(jsonb_build_object('u', r.user_id, 's', r.slot)))) with ordinality b(v, n)) h
        where public.hr_bot_shown(h.u, h.s)) end;
    update public.hr_bot_feed set state = 'sent', tries = tries + 1, sent_at = now() where id = r.id;
    if r.state = 'due' then v_hour := v_hour + 1; end if;
    v_out := v_out || (jsonb_build_object('id', r.id, 'kind', r.kind, 'at', r.due_at, 'heroes', v_who)
                       || case when r.user_id is null then '{}'::jsonb else jsonb_build_object('level', public.hr_level_of(r.user_id, r.slot), 'role', public.hr_chat_role_pick(r.user_id, r.slot)) end
                       || jsonb_build_object('facts', r.data - 'by' - 'piece'));
  end loop;
  return jsonb_build_object('ok', true, 'posts', v_out);
end $fn$;

create or replace function public.hr_bot_roles_take(p_key text, p_done text default '[]')
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare r record; v_want text[]; v_out jsonb := '[]'::jsonb; v_done jsonb;
begin
  -- BOT-LISTS (3790-bot-lists-as-text.sql): the list comes in as text; the key is read first, then the length, and only then is it unpacked
  if p_key is null or length(p_key) > 200 or not exists (
       select 1 from public.hr_bot_key k where k.id and k.sha256 = encode(sha256(convert_to(p_key, 'UTF8')), 'hex')) then
    return jsonb_build_object('ok', false, 'error', 'refused'); end if;
  if not public.hr_rate_ok('00000000-0000-0000-0000-000000000000', 'discord_roles', 30, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if length(p_done) > 16000 then return jsonb_build_object('ok', false, 'error', 'too_long'); end if;
  begin v_done := coalesce(nullif(p_done, ''), '[]')::jsonb;
  exception when data_exception then return jsonb_build_object('ok', false, 'error', 'bad_list'); end;
  if jsonb_typeof(v_done) = 'array' and jsonb_array_length(v_done) <= 20 then
    for r in select d.v->>'id' as id, coalesce((select array_agg(x) from jsonb_array_elements_text(d.v->'roles') x), '{}') as roles from jsonb_array_elements(v_done) d(v)
              where jsonb_typeof(d.v->'roles') = 'array' loop
      continue when r.id is null or r.id !~ '^[0-9]{15,22}$';
      update public.hr_discord_link set roles = r.roles, checked_at = now() where discord_id = r.id;
      -- the link ended while the bot was giving the roles: they are owed back
      if not found and cardinality(r.roles) > 0 then
        insert into public.hr_discord_strip (discord_id, roles) values (r.id, r.roles) on conflict (discord_id) do update set roles = excluded.roles; end if;
      if cardinality(r.roles) = 0 then delete from public.hr_discord_strip where discord_id = r.id; end if;
    end loop;
  end if;
  for r in select s.discord_id, s.roles from public.hr_discord_strip s order by random() limit 5 loop
    v_out := v_out || jsonb_build_object('id', r.discord_id, 'add', '[]'::jsonb, 'drop', to_jsonb(r.roles), 'has', to_jsonb(r.roles));
  end loop;
  -- each link is looked at about every ten minutes; a new one at once
  for r in select l.user_id, l.discord_id, l.roles from public.hr_discord_link l where l.checked_at is null or l.checked_at < now() - interval '9 minutes' order by l.checked_at nulls first limit 50 loop
    exit when jsonb_array_length(v_out) >= 10;
    v_want := public.hr_discord_roles_of(r.user_id);
    if v_want @> r.roles and v_want <@ r.roles then update public.hr_discord_link set checked_at = now() where user_id = r.user_id; continue; end if;
    v_out := v_out || jsonb_build_object('id', r.discord_id, 'has', to_jsonb(r.roles),
      'add', (select coalesce(jsonb_agg(x), '[]'::jsonb) from unnest(v_want) x where not x = any (r.roles)),
      'drop', (select coalesce(jsonb_agg(x), '[]'::jsonb) from unnest(r.roles) x where not x = any (v_want)));
  end loop;
  return jsonb_build_object('ok', true, 'members', v_out);
end $fn$;

do $grants$
declare v_sig text;
begin
  foreach v_sig in array array['public.hr_bot_feed_take(text,text,boolean)', 'public.hr_bot_roles_take(text,text)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
    execute format('grant execute on function %s to anon', v_sig);
  end loop;
end $grants$;
update public.hr_client_rpc_baseline set identity_args = 'p_key text, p_told text, p_more boolean' where grantee = 'anon' and proname = 'hr_bot_feed_take';
update public.hr_client_rpc_baseline set identity_args = 'p_key text, p_done text' where grantee = 'anon' and proname = 'hr_bot_roles_take';
notify pgrst, 'reload schema';

-- ── SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──
-- (a) a wrong key is refused whatever the list holds, a list that isn't one included; (b) with the key: the list as PostgREST hands it over is read,
-- marked ids are told, roles are kept, a long list and a broken one are refused and change nothing; (c) one function of each name, the visitor's alone.
do $chk$
declare v jsonb; v_id bigint; v_n int; c_d constant text := '900000000000003790';
begin
  if (select count(*) from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('hr_bot_feed_take', 'hr_bot_roles_take')) <> 2 then raise exception '3790: not one of each'; end if;
  if has_function_privilege('authenticated', 'public.hr_bot_feed_take(text,text,boolean)', 'execute') or has_function_privilege('authenticated', 'public.hr_bot_roles_take(text,text)', 'execute')
     or not has_function_privilege('anon', 'public.hr_bot_feed_take(text,text,boolean)', 'execute') or not has_function_privilege('anon', 'public.hr_bot_roles_take(text,text)', 'execute') then
    raise exception '3790: the grants are wrong'; end if;
  begin
    delete from public.hr_bot_key;
    insert into public.hr_bot_key (sha256) values (encode(sha256(convert_to('probe', 'UTF8')), 'hex'));
    -- (a)
    if public.hr_bot_feed_take('prob', 'not a list')->>'error' is distinct from 'refused' or public.hr_bot_roles_take('prob', repeat('[', 20000))->>'error' is distinct from 'refused'
       or public.hr_bot_feed_take(null)->>'error' is distinct from 'refused' then raise exception '3790(a): a wrong key read the list'; end if;
    -- (b)
    insert into public.hr_bot_feed (kind, key, data, state, sent_at) values ('worldboss', '3790 probe', '{}', 'sent', now()) returning id into v_id;
    v := public.hr_bot_feed_take('probe', repeat('1', 1001), false);
    if v->>'error' is distinct from 'too_long' then raise exception '3790(b): a long list read %', v; end if;
    foreach v in array array[public.hr_bot_feed_take('probe', '{"a":1}', false), public.hr_bot_feed_take('probe', '["x"]', false), public.hr_bot_feed_take('probe', '[', false), public.hr_bot_roles_take('probe', '[')] loop
      if v->>'error' is distinct from 'bad_list' then raise exception '3790(b): a broken list read %', v; end if; end loop;
    if (select state from public.hr_bot_feed where id = v_id) <> 'sent' then raise exception '3790(b): a refused list marked a moment'; end if;
    select x.r into v from (select public.hr_bot_feed_take(b.p_key, b.p_told, b.p_more) as r
      from json_to_record(json_build_object('p_key', 'probe', 'p_told', json_build_array(v_id), 'p_more', false)) as b(p_key text, p_told text, p_more boolean)) x;
    if v->>'ok' is distinct from 'true' or (select state from public.hr_bot_feed where id = v_id) <> 'told' then raise exception '3790(b): the list was not read: %', v; end if;
    if public.hr_bot_feed_take('probe', p_more => false)->>'ok' is distinct from 'true' or public.hr_bot_feed_take('probe', null, false)->>'ok' is distinct from 'true' then raise exception '3790(b): no list was refused'; end if;
    delete from public.hr_discord_strip;
    v := public.hr_bot_roles_take('probe', repeat(' ', 16001));
    if v->>'error' is distinct from 'too_long' then raise exception '3790(b): a long role list read %', v; end if;
    select x.r into v from (select public.hr_bot_roles_take(b.p_key, b.p_done) as r
      from json_to_record(json_build_object('p_key', 'probe', 'p_done', json_build_array(json_build_object('id', c_d, 'roles', json_build_array('one'))))) as b(p_key text, p_done text)) x;
    if v->>'ok' is distinct from 'true' or (select roles from public.hr_discord_strip where discord_id = c_d) is distinct from array['one'] then raise exception '3790(b): the role list was not read: %', v; end if;
    raise exception using errcode = 'HRB90', message = '3790 complete - rolling back';
  exception when sqlstate 'HRB90' then null;
  end;
  perform public.hr_assert_grant_hygiene(true);   -- (c)
  raise notice '3790: the bot''s lists are read after its key';
end $chk$;
