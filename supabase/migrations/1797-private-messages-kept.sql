-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1797-private-messages-kept.sql — A PRIVATE MESSAGE IS READ FOR 30 DAYS
--
-- STATUS: supabase/migration-notes/1797-private-messages-kept.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name. After 1639-trade-chat.sql (hr_report_player's body) and 1183-boot-one-read.sql.
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-254.
--
-- WHY. A private message was stored 30 days (trim-chat-whispers, 2026-10-25-social.sql) and read for 24 hours, the public rooms' window: a player away
--   three days never learned that a friend had written.
-- WHAT. hr_chat_config.whisper_hours (720) beside history_hours (24, unchanged): the two numbers are the two windows. The start-clean epoch still rules both.
--   hr_whisper_history_floor()        NEW: the private window's oldest moment; the table's floor policy reads it, so a direct select and the reads agree.
--   hr_whispers_recent()              the sign-in read. The last day's lines as before (100 at most), and from the 30 days only WHO IS STILL WAITING: the
--     last 5 lines of each of the 20 latest players whose message this account has not answered. A conversation already answered is not sent.
--   hr_whispers_with(other, before)   NEW, a player's: one conversation, 50 lines a page, the newest first page, then those before the line `before`.
--   hr_report_player                  a private message the player can read can be reported (it looked back 24 hours).
-- WHO READS WHAT is unchanged: the two players of a line and nobody else; a blocked sender's lines are in neither read; every body is masked again.
--   `before` is a line's id and is looked up in that conversation, so an id of anyone else's answers an empty page.
-- DELETION: chat_whispers.from_id and to_id both cascade from auth.users, so an account's going takes both sides' lines (§3 (g) executes it).
-- COST: one index, (to_id, from_id, created_at desc): each step of the "who is waiting" walk is one probe, one a sender, 500 at most, and two more probes
--   a sender. No line of an answered conversation is read. The page is one index range. hr_whispers_with shares chat:read's 30 a minute.
-- EDGE: none. CLIENT: either; an older client shows the waiting players and never asks for a page.
-- REVERSIBLE: re-apply hr_whispers_recent and the policy from 2026-11-19-chat-stream-safe.sql, take the one line out of hr_report_player, drop the two
--   functions, their baseline rows, the index and the column. Nothing stored changes.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PINS: the bodies this file writes over ──
do $mig$
declare r record; v_src text;
begin
  for r in select * from (values
    ('public.hr_whispers_recent()', '187bc63b1230cf9deca2d256e2d89965', 'PRIVATE-KEPT (1797'),
    ('public.hr_report_player(integer,uuid,integer,text,text,uuid,text,uuid)', 'fe65699ff260ca5de63bfd081ae25fac', 'PRIVATE-KEPT (1797')) p(sig, pre, mark) loop
    v_src := (select replace(prosrc, chr(13), '') from pg_proc where oid = to_regprocedure(r.sig));
    if v_src is null then raise exception 'PIN: % is missing', r.sig; end if;
    if position(r.mark in v_src) = 0 and md5(v_src) is distinct from r.pre then
      raise exception 'PIN: % is neither the image this file was written over (%) nor its own: md5 % - another file moved it; re-derive', r.sig, r.pre, md5(v_src); end if;
  end loop;
end $mig$;

-- ── §1 THE WINDOW ──
alter table public.hr_chat_config add column if not exists whisper_hours int not null default 720 check (whisper_hours between 1 and 720);
grant select (whisper_hours) on public.hr_chat_config to anon, authenticated;
comment on table public.hr_chat_config is
  '2026-11-19-chat-stream-safe.sql, 1797-private-messages-kept.sql: how far back chat is read. A public line: greatest(history_epoch, now() - history_hours). '
  'A private one: greatest(history_epoch, now() - whisper_hours), never past the 30 days it is stored (trim-chat-whispers). '
  'The epoch only moves forward. Start chat clean: update public.hr_chat_config set history_epoch = now() where id;';

create or replace function public.hr_whisper_history_floor()
returns timestamptz language sql stable security invoker set search_path = public, pg_catalog as $$
  select coalesce((select greatest(c.history_epoch, now() - make_interval(hours => c.whisper_hours))
                     from public.hr_chat_config c where c.id), now())
$$;
revoke execute on function public.hr_whisper_history_floor() from public, anon, service_role;
grant execute on function public.hr_whisper_history_floor() to authenticated;

drop policy if exists hr_chat_history_floor on public.chat_whispers;
create policy hr_chat_history_floor on public.chat_whispers as restrictive
  for select using (created_at >= (select public.hr_whisper_history_floor()));

create index if not exists chat_whispers_pair on public.chat_whispers (to_id, from_id, created_at desc);

-- ── §2 THE READS ──
create or replace function public.hr_whispers_recent()
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
-- PRIVATE-KEPT (1797-private-messages-kept.sql): the last day's lines, then the last few of every player still waiting for an answer.
declare
  c_lines   constant int := 100;   -- the last day's lines
  c_people  constant int := 20;    -- players still waiting
  c_tail    constant int := 5;     -- lines each
  c_senders constant int := 500;   -- senders looked at
  v_uid uuid := auth.uid(); v_floor timestamptz; v_day timestamptz;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  perform public.hr_access_check();
  if not public.hr_rate_ok(v_uid, 'social:read', 20, interval '1 minute') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_floor := public.hr_whisper_history_floor();
  v_day := greatest(v_floor, now() - interval '24 hours');
  return jsonb_build_object('ok', true, 'lines', coalesce((
    with recursive
    hidden as materialized (select b.blocked_id as id from public.chat_blocks b where b.blocker_id = v_uid),
    day as materialized (
      select q.w, (q.w).from_id as from_id, (q.w).created_at as at, (q.w).id as id from (
        (select w from public.chat_whispers w where w.to_id = v_uid and w.created_at >= v_day
            and w.from_id not in (select h.id from hidden h) order by w.created_at desc limit c_lines)
        union all
        (select w from public.chat_whispers w where w.from_id = v_uid and w.created_at >= v_day order by w.created_at desc limit c_lines)) q
      order by 3 desc limit c_lines),
    -- one index probe a sender, whatever number of lines each wrote
    senders(from_id, n) as (
      (select w.from_id, 1 from public.chat_whispers w where w.to_id = v_uid order by w.from_id limit 1)
      union all
      select x.from_id, s.n + 1 from senders s
        cross join lateral (select w.from_id from public.chat_whispers w where w.to_id = v_uid and w.from_id > s.from_id order by w.from_id limit 1) x
       where s.n < c_senders),
    waiting as (
      select s.from_id from senders s
        cross join lateral (select w.created_at from public.chat_whispers w where w.to_id = v_uid and w.from_id = s.from_id and w.created_at >= v_floor
                             order by w.created_at desc limit 1) l
       where s.from_id not in (select h.id from hidden h)
         and not exists (select 1 from day d where d.from_id = s.from_id)
         and not exists (select 1 from public.chat_whispers o where o.to_id = s.from_id and o.from_id = v_uid and o.created_at > l.created_at)
       order by l.created_at desc limit c_people),
    older as (
      select x.w, x.at, x.id from waiting k
        cross join lateral (select w, w.created_at as at, w.id from public.chat_whispers w where w.to_id = v_uid and w.from_id = k.from_id and w.created_at >= v_floor
                             order by w.created_at desc limit c_tail) x)
    select jsonb_agg(public.hr_whisper_row(a.w) || jsonb_build_object('body', public.hr_chat_mask((a.w).body)) order by a.at, a.id)
      from (select d.w, d.at, d.id from day d union all select o.w, o.at, o.id from older o) a), '[]'::jsonb));
end $fn$;
revoke execute on function public.hr_whispers_recent() from public, anon, service_role;
grant execute on function public.hr_whispers_recent() to authenticated;

create or replace function public.hr_whispers_with(p_other uuid, p_before uuid default null)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
-- PRIVATE-KEPT (1797-private-messages-kept.sql): one conversation, a page at a time.
declare
  c_page constant int := 50;
  v_uid uuid := auth.uid(); v_floor timestamptz; v_at timestamptz; v_lines jsonb; v_n int;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  perform public.hr_access_check();
  if p_other is null or p_other = v_uid then return jsonb_build_object('ok', false, 'error', 'no_player'); end if;
  if not public.hr_rate_ok(v_uid, 'chat:read', 30, interval '1 minute') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_floor := public.hr_whisper_history_floor();
  if p_before is not null then
    select w.created_at into v_at from public.chat_whispers w
     where w.id = p_before and ((w.to_id = v_uid and w.from_id = p_other) or (w.to_id = p_other and w.from_id = v_uid));
  end if;
  if (p_before is not null and v_at is null) or exists (select 1 from public.chat_blocks b where b.blocker_id = v_uid and b.blocked_id = p_other) then
    return jsonb_build_object('ok', true, 'lines', '[]'::jsonb, 'more', false); end if;
  select count(*)::int, jsonb_agg(public.hr_whisper_row(p.w) || jsonb_build_object('body', public.hr_chat_mask((p.w).body)) order by p.at, p.id)
           filter (where p.n <= c_page)
    into v_n, v_lines
    from (select q.w, q.at, q.id, row_number() over (order by q.at desc, q.id desc) as n from (
            (select w, w.created_at as at, w.id from public.chat_whispers w
              where w.to_id = v_uid and w.from_id = p_other and w.created_at >= v_floor
                and (p_before is null or (w.created_at <= v_at and (w.created_at, w.id) < (v_at, p_before)))
              order by w.created_at desc, w.id desc limit c_page + 1)
            union all
            (select w, w.created_at as at, w.id from public.chat_whispers w
              where w.to_id = p_other and w.from_id = v_uid and w.created_at >= v_floor
                and (p_before is null or (w.created_at <= v_at and (w.created_at, w.id) < (v_at, p_before)))
              order by w.created_at desc, w.id desc limit c_page + 1)) q
          order by q.at desc, q.id desc limit c_page + 1) p;
  return jsonb_build_object('ok', true, 'lines', coalesce(v_lines, '[]'::jsonb), 'more', v_n > c_page);
end $fn$;
revoke execute on function public.hr_whispers_with(uuid, uuid) from public, anon, service_role;
grant execute on function public.hr_whispers_with(uuid, uuid) to authenticated;

-- A private message is reported over the window it is read in.
do $mig$
declare
  c_sig constant text := 'public.hr_report_player(integer,uuid,integer,text,text,uuid,text,uuid)';
  c_was constant text := $a$  elsif p_line_kind = 'whisper' then$a$;
  c_now constant text := $b$  elsif p_line_kind = 'whisper' then
    v_floor := public.hr_whisper_history_floor();   -- PRIVATE-KEPT (1797-private-messages-kept.sql)$b$;
  v_def text := replace(pg_get_functiondef(c_sig::regprocedure), chr(13), '');
begin
  if position(c_now in v_def) > 0 then return; end if;   -- a second apply changes nothing
  if length(v_def) - length(replace(v_def, c_was, '')) <> length(c_was) then raise exception 'SPLICE: hr_report_player does not hold this line once: %', c_was; end if;
  execute replace(v_def, c_was, c_now);
end $mig$;

delete from public.hr_client_rpc_baseline where proname in ('hr_whisper_history_floor', 'hr_whispers_with');
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_whisper_history_floor', '', 'authenticated', 'added 1797 (private-messages-kept): read by chat_whispers'' floor policy; no argument, one timestamp'),
  ('hr_whispers_with', 'p_other uuid, p_before uuid', 'authenticated',
   'added 1797 (private-messages-kept): one private conversation of the caller''s, 50 lines a page, 30 days back; a blocked player''s is empty; 30/min with chat:read');
update public.hr_client_rpc_baseline set note = 'added 2026-10-25 (social), 1797 (private-messages-kept): the last day''s whispers to or from the caller, and the last 5 of each of 20 players still waiting; blocked senders removed'
 where proname = 'hr_whispers_recent' and grantee = 'authenticated';
-- The Game Master's account reads its own private messages as it did.
insert into public.hr_gm_wall_allow (rpc, why) values ('hr_whispers_with', 'a read') on conflict (rpc) do nothing;

-- ── §3 SELF-CHECK (CLAUDE.md §4), executed and rolled back ──
-- (a) a friend's message three days old is in the sign-in read and in a direct read, 31 days old in neither, and nothing before the epoch; a Global line
--     three days old is still not read; (b) a player who wrote 120 lines today hides nobody: the friend who wrote three days ago is still there, five lines of
--     each at most; (c) an answered conversation is left out of the sign-in read and whole in its own; (d) pages of 50, no line twice, `more` until the last;
--     (e) a third account reads none of it, and another conversation's line id opens nothing; (f) a blocked player's lines are in neither read; (g) the message
--     can be reported; an account that is deleted takes both sides' lines; (h) grants, the policy, the plan's index.
do $chk$
declare
  v_a constant uuid := '000000c0-0000-4000-a000-000000017971'; v_b constant uuid := '000000c0-0000-4000-a000-000000017972';
  v_c constant uuid := '000000c0-0000-4000-a000-000000017973'; v_d constant uuid := '000000c0-0000-4000-a000-000000017974';
  v jsonb; v2 jsonb; v_u uuid; v_n int; v_line uuid; v_other uuid; v_role text := current_user;
begin
  begin
    foreach v_u in array array[v_a, v_b, v_c, v_d] loop
      perform set_config('request.jwt.claim.sub', v_u::text, true);
      insert into auth.users (id) values (v_u) on conflict (id) do nothing;
      insert into public.hr_access_allowlist (user_id, note) values (v_u, '1797 probe') on conflict (user_id) do nothing;
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'private-kept: hr_create_character refused: %', v; end if;
    end loop;
    -- the start-clean epoch only moves forward: this block's own copy of the row, put back with everything else
    delete from public.hr_chat_config where id;
    insert into public.hr_chat_config (id, history_epoch, history_hours, whisper_hours) values (true, now() - interval '90 days', 24, 720);
    insert into public.chat_whispers (from_id, from_slot, from_name, to_id, to_name, body, created_at)
      select v_b, 0, 'x', v_a, 'x', 'zq waiting ' || i, now() - interval '3 days' + i * interval '1 second' from generate_series(1, 7) i;
    insert into public.chat_whispers (from_id, from_slot, from_name, to_id, to_name, body, created_at) values (v_b, 0, 'x', v_a, 'x', 'zq too old', now() - interval '31 days');
    insert into public.chat_messages (channel, from_id, from_name, body, from_slot, created_at) values ('global', v_b, 'x', 'zq old public', 0, now() - interval '3 days');
    -- (a)
    perform set_config('request.jwt.claim.sub', v_a::text, true);
    v := public.hr_whispers_recent();
    if v->>'ok' is distinct from 'true' or (select count(*) from jsonb_array_elements(v->'lines') l where l->>'body' like 'zq waiting %') <> 5
       or v->'lines'->-1->>'body' is distinct from 'zq waiting 7' or v->'lines'->-1->>'from_name' is distinct from public.hr_character_name(v_b, 0) then
      raise exception 'private-kept §3(a): three days on the sign-in read is %', v; end if;
    v2 := public.hr_whispers_with(v_b);
    if position('zq too old' in v::text || v2::text) > 0 or jsonb_array_length(v2->'lines') <> 7 then raise exception 'private-kept §3(a): the conversation reads %', v2; end if;
    if position('zq old public' in public.hr_chat_recent(0)::text) > 0 then raise exception 'private-kept §3(a): a public line three days old is read'; end if;
    perform set_config('request.jwt.claims', jsonb_build_object('sub', v_a, 'role', 'authenticated')::text, true);
    set local role authenticated;
    select count(*)::int into v_n from public.chat_whispers;
    execute format('set local role %I', v_role);
    if v_n <> 7 then raise exception 'private-kept §3(a): a direct read holds % private lines, not the 7 of 30 days', v_n; end if;
    -- (b)
    insert into public.chat_whispers (from_id, from_slot, from_name, to_id, to_name, body, created_at)
      select v_c, 0, 'x', v_a, 'x', 'zq busy ' || i, now() - interval '1 hour' + i * interval '1 second' from generate_series(1, 120) i;
    v := public.hr_whispers_recent();
    if (select count(*) from jsonb_array_elements(v->'lines') l where (l->>'from_id')::uuid = v_c) <> 100
       or (select count(*) from jsonb_array_elements(v->'lines') l where (l->>'from_id')::uuid = v_b) <> 5 then
      raise exception 'private-kept §3(b): 120 lines from one player leave % of another''s', (select count(*) from jsonb_array_elements(v->'lines') l where (l->>'from_id')::uuid = v_b); end if;
    -- (d)
    v := public.hr_whispers_with(v_c);
    v2 := public.hr_whispers_with(v_c, (v->'lines'->0->>'id')::uuid);
    if jsonb_array_length(v->'lines') <> 50 or v->>'more' is distinct from 'true' or v->'lines'->-1->>'body' is distinct from 'zq busy 120' or v->'lines'->0->>'body' is distinct from 'zq busy 71'
       or jsonb_array_length(v2->'lines') <> 50 or v2->'lines'->-1->>'body' is distinct from 'zq busy 70' then raise exception 'private-kept §3(d): the pages read % then %', v->'lines'->0, v2->'lines'->-1; end if;
    v2 := public.hr_whispers_with(v_c, (v2->'lines'->0->>'id')::uuid);
    if jsonb_array_length(v2->'lines') <> 20 or v2->>'more' is distinct from 'false' then raise exception 'private-kept §3(d): the last page holds % and says more = %', jsonb_array_length(v2->'lines'), v2->>'more'; end if;
    -- (e)
    v_line := (v->'lines'->0->>'id')::uuid;
    if jsonb_array_length(public.hr_whispers_with(v_b, v_line)->'lines') <> 0 then raise exception 'private-kept §3(e): another conversation''s line opened a page'; end if;
    perform set_config('request.jwt.claim.sub', v_d::text, true);
    if jsonb_array_length(public.hr_whispers_recent()->'lines') <> 0 or jsonb_array_length(public.hr_whispers_with(v_a)->'lines') <> 0
       or jsonb_array_length(public.hr_whispers_with(v_a, v_line)->'lines') <> 0 then raise exception 'private-kept §3(e): a third account read a private line'; end if;
    -- (c)
    perform set_config('request.jwt.claim.sub', v_a::text, true);
    insert into public.chat_whispers (from_id, from_slot, from_name, to_id, to_name, body, created_at) values (v_a, 0, 'x', v_b, 'x', 'zq answered', now() - interval '2 days');
    if position('zq waiting' in public.hr_whispers_recent()::text) > 0 then raise exception 'private-kept §3(c): an answered conversation is waiting still'; end if;
    v := public.hr_whispers_with(v_b);
    if jsonb_array_length(v->'lines') <> 8 or v->'lines'->-1->>'body' is distinct from 'zq answered' then raise exception 'private-kept §3(c): the answered conversation reads %', v; end if;
    delete from public.chat_whispers where from_id = v_a;
    -- (g) reported: the server's own copy, with the lines around it
    v_other := (v->'lines'->3->>'id')::uuid;
    v := public.hr_report_player(0, v_b, 0, 'spam', 'whisper', v_other, null, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' or (select jsonb_array_length(x.evidence->'lines') from public.hr_player_reports x where x.reporter = v_a and x.line_id = v_other) is distinct from 6 then
      raise exception 'private-kept §3(g): a message three days old reported answered %', v; end if;
    -- (f)
    insert into public.chat_blocks (blocker_id, blocked_id) values (v_a, v_b);
    if position('zq waiting' in public.hr_whispers_recent()::text) > 0 or jsonb_array_length(public.hr_whispers_with(v_b)->'lines') <> 0 then
      raise exception 'private-kept §3(f): a blocked player''s message is read'; end if;
    delete from public.chat_blocks where blocker_id = v_a;
    -- the epoch rules the private window too
    update public.hr_chat_config set history_epoch = now() - interval '1 day' where id;
    if position('zq waiting' in public.hr_whispers_recent()::text || public.hr_whispers_with(v_b)::text) > 0 then raise exception 'private-kept §3(a): a line from before the start-clean moment is read'; end if;
    -- (g) deleted: both sides
    if (select count(*) from pg_constraint c where c.conrelid = 'public.chat_whispers'::regclass and c.contype = 'f' and c.confrelid = 'auth.users'::regclass and c.confdeltype = 'c') <> 2 then
      raise exception 'private-kept §3(g): a side of a private line does not go with its account'; end if;
    raise exception using errcode = 'HR797', message = 'private-kept self-check complete - rolling back';
  exception when sqlstate 'HR797' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);
  if exists (select 1 from auth.users where id in (v_a, v_b, v_c, v_d)) or exists (select 1 from public.chat_whispers where from_id in (v_a, v_b, v_c, v_d)) then raise exception 'private-kept: a probe row leaked'; end if;
  -- (h)
  if has_function_privilege('anon', 'public.hr_whispers_with(uuid,uuid)', 'execute') or not has_function_privilege('authenticated', 'public.hr_whispers_with(uuid,uuid)', 'execute')
     or has_function_privilege('anon', 'public.hr_whispers_recent()', 'execute') or not has_function_privilege('authenticated', 'public.hr_whispers_recent()', 'execute')
     or has_function_privilege('anon', 'public.hr_whisper_history_floor()', 'execute') or not has_function_privilege('authenticated', 'public.hr_whisper_history_floor()', 'execute')
     or has_table_privilege('authenticated', 'public.chat_whispers', 'insert') or has_table_privilege('authenticated', 'public.hr_chat_config', 'update')
     or (select pg_get_expr(p.polqual, p.polrelid) from pg_policy p where p.polrelid = 'public.chat_whispers'::regclass and p.polname = 'hr_chat_history_floor' and not p.polpermissive)
          not like '%hr_whisper_history_floor()%'
     or (select pg_get_expr(p.polqual, p.polrelid) from pg_policy p where p.polrelid = 'public.chat_messages'::regclass and p.polname = 'hr_chat_history_floor' and not p.polpermissive)
          not like '%hr_chat_history_floor()%' then raise exception 'private-kept §3(h): a grant or a floor policy moved'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice 'private-kept: 30 days of private messages, who is waiting at sign-in, a page at a time; public rooms at 24 hours; all green';
end $chk$;
