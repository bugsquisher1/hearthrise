-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1639-trade-chat.sql — A TRADE CHANNEL IN CHAT (owner, 2026-12-22: "Explore a dedicated Trade channel.").
--
-- STATUS: supabase/migration-notes/1639-trade-chat.sql.json (STAGED until the Coordinator applies it).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-209.
-- ORDER: after 1041-social-clans.sql and 1326-player-reports.sql, whose bodies it splices (pinned below).
--
-- THE RULE. Trade is a second public room that works as Global does. A line goes through the one writer (hr_chat_send, p_kind 'trade'), so the
--   mute, the word filter, the item links, one line a key, 5 lines in 10 s and 20 a minute (shared by every channel) are Global's own.
--   hr_chat_send           takes 'trade'. The slow mode is each room's own: its rate and an account's last line are read in that room, so a
--                          busy Trade never slows Global, nor the other way.
--   hr_chat_recent         answers Trade's last 50 lines, and `trade` (the channel to show; a client shows the tab when it is there).
--   hr_chat_global_flush   one batch carries both rooms' new lines on chat:global, each row naming its channel. No second topic, join, cron
--                          row or policy, and no second message a listener.
--   hr_report_player       a Trade line can be reported; the lines copied around it are Trade's.
-- UNCHANGED, because they already hold for 'trade': the table's read policy (public, admitted players only, a blocked sender hidden, the
--   history floor), hr_chat_broadcast (Trade has no topic of its own in hr_chat_topic, so no line is pushed twice), the 60-day trim, an
--   account's deletion and export. The Town Crier speaks in Global alone.
-- A CLIENT THAT DOES NOT KNOW TRADE drops its rows (src/social/chat-lines.js tabOfChannel answers null).
-- COST: a send is what a Global line costs. The flush reads one more range of chat_messages_channel_idx a tick. A chat read holds up to 50 more lines.
-- EDGE: none. REVERSIBLE: re-apply the four bodies from 1041 and 1326.
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 THE SPLICES: each body the image this file was written over, or this file's own (a second apply leaves it alone) ──
do $mig$
declare r record; v_src text; v_def text;
begin
  for r in select * from (values
    ('public.hr_chat_send(integer,text,text,uuid)', 'a8132006a1e3c0fa4cfa5358c0ae41da'),
    ('public.hr_chat_recent(integer)', '83b6d9c5ef744998f92ce7ffba0f6d9a'),
    ('public.hr_chat_global_flush()', 'ef8fc9af54de66e703509789821d1e2e'),
    ('public.hr_report_player(integer,uuid,integer,text,text,uuid,text,uuid)', 'c85be2a41186b63fa3e59f365dcbce4b')) p(sig, pre) loop
    v_src := (select replace(prosrc, chr(13), '') from pg_proc where oid = to_regprocedure(r.sig));
    if v_src is null then raise exception 'PIN: % is missing', r.sig; end if;
    if position('TRADE-CHAT (1639-trade-chat.sql)' in v_src) = 0 and md5(v_src) is distinct from r.pre then
      raise exception 'PIN: % is neither the image this file was written over (%) nor its own: md5 % - another file moved it; re-derive', r.sig, r.pre, md5(v_src); end if;
  end loop;
  -- one row a cut: made once, and left alone where it already stands
  for r in select * from (values
    ('public.hr_chat_send(integer,text,text,uuid)',
     $a$  if p_kind is null or p_kind not in ('global', 'party', 'clan') then$a$,
     $b$  -- TRADE-CHAT (1639-trade-chat.sql): Trade is a public room as Global is; each room's slow mode reads that room alone.
  if p_kind is null or p_kind not in ('global', 'trade', 'party', 'clan') then$b$),
    ('public.hr_chat_send(integer,text,text,uuid)',
     $a$  if p_kind = 'global' then
    v_channel := 'global';$a$,
     $b$  if p_kind in ('global', 'trade') then
    v_channel := p_kind;$b$),
    ('public.hr_chat_send(integer,text,text,uuid)',
     $a$where m.channel = 'global' and m.created_at > now() - interval '1 minute';$a$,
     $b$where m.channel = v_channel and m.created_at > now() - interval '1 minute';$b$),
    ('public.hr_chat_send(integer,text,text,uuid)',
     $a$where m.channel = 'global' and m.created_at > now() - make_interval(secs => v_gap) and m.from_id = v_uid;$a$,
     $b$where m.channel = v_channel and m.created_at > now() - make_interval(secs => v_gap) and m.from_id = v_uid;$b$),
    ('public.hr_chat_recent(integer)',
     $a$'party', v_party, 'clan', v_clan, 'lines',$a$,
     $b$'party', v_party, 'clan', v_clan, 'trade', 'trade', 'lines',$b$),
    ('public.hr_chat_recent(integer)',
     $a$      union all (select * from public.chat_messages m where v_party is not null$a$,
     $b$      -- TRADE-CHAT (1639-trade-chat.sql)
      union all (select * from public.chat_messages m where m.channel = 'trade' and m.created_at >= v_floor
        order by m.created_at desc limit 50)
      union all (select * from public.chat_messages m where v_party is not null$b$),
    ('public.hr_chat_global_flush()',
     $a$    from (select * from public.chat_messages m where m.channel = 'global' and$a$,
     $b$    -- TRADE-CHAT (1639-trade-chat.sql): Trade's lines ride the same batch; each row names its channel.
    from (select * from public.chat_messages m where m.channel in ('global', 'trade') and$b$),
    ('public.hr_report_player(integer,uuid,integer,text,text,uuid,text,uuid)',
     $a$       and (m.channel = 'global'$a$,
     $b$       and (m.channel in ('global', 'trade')   -- TRADE-CHAT (1639-trade-chat.sql)$b$)) c(sig, was, now) loop
    v_def := replace(pg_get_functiondef(r.sig::regprocedure), chr(13), '');
    continue when position(r.now in v_def) > 0;
    if length(v_def) - length(replace(v_def, r.was, '')) <> length(r.was) then raise exception 'SPLICE: % does not hold this cut once: %', r.sig, r.was; end if;
    v_def := replace(v_def, r.was, r.now);
    execute v_def;
  end loop;
end $mig$;
comment on table public.hr_chat_flush is '1041-social-clans.sql, 1639-trade-chat.sql: the public rooms'' one batch cursor (Global and Trade): lines up to flushed_to have been sent. Written only by hr_chat_global_flush.';
update public.hr_client_rpc_baseline set note = 'added 2026-10-25 (chat-channels): post a line to global / trade / party / clan (1041-social-clans, 1639-trade-chat: each public room''s own slow mode); name, level, weapon, role and audience are the server''s; 5/10 s, 20/min; item links checked against hr_items'
 where proname = 'hr_chat_send' and grantee = 'authenticated';
update public.hr_client_rpc_baseline set note = 'added 2026-10-25 (chat-channels): the chat window''s history and the channels to show (1041-social-clans, 1639-trade-chat: Global, Trade, party, clan, System; no zone); blocked senders removed; 30/min'
 where proname = 'hr_chat_recent' and grantee = 'authenticated';

-- ── §2 SELF-CHECK (CLAUDE.md §4), executed and rolled back ──
-- (a) a Trade line is stored in Trade with the sender's own name and read back; a room that does not exist is still refused; (b) a busy Trade slows
-- Trade and leaves Global open; (c) one batch counts both rooms' settled lines; (d) a Trade line can be reported, with Trade's lines around it alone;
-- (e) the grants are what they were.
do $chk$
declare
  v_a constant uuid := '000000c0-0000-4000-a000-000000016391'; v_b constant uuid := '000000c0-0000-4000-a000-000000016392';
  v jsonb; v_u uuid; v_i int; v_n int; v_line uuid; v_ev jsonb;
begin
  begin
    foreach v_u in array array[v_a, v_b] loop
      perform set_config('request.jwt.claim.sub', v_u::text, true);
      insert into auth.users (id) values (v_u) on conflict (id) do nothing;
      insert into public.hr_access_allowlist (user_id, note) values (v_u, 'trade-chat probe') on conflict (user_id) do nothing;
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'trade-chat: hr_create_character refused: %', v; end if;
    end loop;
    -- (a)
    perform set_config('request.jwt.claim.sub', v_a::text, true);
    v := public.hr_chat_send(0, 'trade', 'zq selling a probe', gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' or v->'line'->>'channel' <> 'trade' or (v->'line'->>'from_id')::uuid <> v_a
       or v->'line'->>'from_name' is distinct from public.hr_character_name(v_a, 0) then raise exception 'trade-chat §2(a): the line read %', v; end if;
    v_line := (v->'line'->>'id')::uuid;
    if public.hr_chat_send(0, 'shout', 'zq')->>'error' is distinct from 'bad_channel' or public.hr_chat_send(0, 'system', 'zq')->>'error' is distinct from 'bad_channel' then
      raise exception 'trade-chat §2(a): a room players have no voice in took a line'; end if;
    perform set_config('request.jwt.claim.sub', v_b::text, true);
    v := public.hr_chat_recent(0);
    if v->>'trade' is distinct from 'trade' or not exists (select 1 from jsonb_array_elements(v->'lines') l where (l->>'id')::uuid = v_line and l->>'channel' = 'trade') then
      raise exception 'trade-chat §2(a): another player''s history read %', v; end if;
    -- (b)
    for v_i in 1 .. (select min(s.lines_per_min) from public.hr_chat_slow_mode s) loop
      insert into public.chat_messages (channel, from_id, from_name, body, from_slot, created_at) values ('trade', v_b, 'x', 'zq busy ' || v_i, 0, now() - interval '20 seconds');
    end loop;
    perform set_config('request.jwt.claim.sub', v_a::text, true);
    v := public.hr_chat_send(0, 'trade', 'zq again');
    if v->>'error' is distinct from 'slow_mode' or (v->>'wait_s')::int < 1 then raise exception 'trade-chat §2(b): a second line in a busy Trade read %', v; end if;
    v := public.hr_chat_send(0, 'global', 'zq elsewhere');
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'trade-chat §2(b): a busy Trade held a Global line: %', v; end if;
    -- (c) under the flush's own lock, so the live cron can't be mid-batch
    perform pg_advisory_xact_lock(hashtext('hr_chat_global_flush'));
    update public.hr_chat_flush set flushed_to = now() - interval '1 minute' where channel = 'global';
    insert into public.chat_messages (channel, from_id, from_name, body, from_slot, created_at) values ('global', v_b, 'x', 'zq hello', 0, now() - interval '20 seconds');
    select count(*)::int into v_n from public.chat_messages m where m.channel in ('global', 'trade') and m.created_at > now() - interval '1 minute'
       and m.created_at <= now() - make_interval(secs => (select g.settle_s from public.hr_chat_global_rule g where g.id));
    v_i := public.hr_chat_global_flush();
    if v_i <> least(v_n, (select g.max_lines from public.hr_chat_global_rule g where g.id)) then raise exception 'trade-chat §2(c): the batch sent % of % settled lines', v_i, v_n; end if;
    -- (d)
    perform set_config('request.jwt.claim.sub', v_b::text, true);
    v := public.hr_report_player(0, v_a, 0, 'spam', 'chat', v_line, null, gen_random_uuid());
    select x.evidence into v_ev from public.hr_player_reports x where x.reporter = v_b and x.line_id = v_line;
    if coalesce(v->>'ok', '') <> 'true' or v_ev->>'channel' is distinct from 'trade' or exists (select 1 from jsonb_array_elements(v_ev->'lines') l where l->>'body' = 'zq hello') then
      raise exception 'trade-chat §2(d): the report answered % and copied %', v, v_ev; end if;
    raise exception using errcode = 'HR639', message = 'trade-chat self-check complete - rolling back';
  exception when sqlstate 'HR639' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id in (v_a, v_b)) or exists (select 1 from public.chat_messages where from_id in (v_a, v_b)) then raise exception 'trade-chat: a probe row leaked'; end if;
  -- (e)
  if has_function_privilege('anon', 'public.hr_chat_send(integer,text,text,uuid)', 'execute') or not has_function_privilege('authenticated', 'public.hr_chat_send(integer,text,text,uuid)', 'execute')
     or not has_function_privilege('authenticated', 'public.hr_chat_recent(integer)', 'execute') or has_function_privilege('authenticated', 'public.hr_chat_global_flush()', 'execute')
     or has_table_privilege('authenticated', 'public.chat_messages', 'insert') then raise exception 'trade-chat §2(e): a grant moved'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice 'trade-chat: Trade is written, read, slowed, batched and reported as Global is; all green';
end $chk$;
