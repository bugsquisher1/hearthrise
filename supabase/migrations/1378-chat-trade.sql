-- supabase/migrations/1378-chat-trade.sql: A TRADE CHAT CHANNEL (lane/chat-redesign, 2026-12-20; Tyler: "no trade channel is crazy")
--
-- STATUS: supabase/migration-notes/1378-chat-trade.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 1041-social-clans.sql (the hr_chat_send, hr_chat_recent, hr_chat_topic and hr_realtime_policies bodies this patches). One
--   transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- WHAT: buying and selling get a channel of their own, apart from Global's talk.
--   hr_chat_send      takes kind 'trade': the line is channel 'trade'. One account's Trade lines stand at least 30 seconds apart
--                     (src/data/chat-channels.js TRADE_RULE.gapS; tests/chat-social.mjs TR-1 holds the two equal); inside the gap it is
--                     refused 'trade_wait' with wait_s, the seconds left. Every other rule is the verb's own (the key, the mute, the body
--                     rules, the burst and minute budgets).
--   hr_chat_recent    answers the last 50 Trade lines beside Global's, under the same floor, mask and blocks.
--   hr_chat_topic     names chat:trade, so hr_chat_broadcast pushes each Trade line once to that topic (as System's), not in batches.
--   hr_realtime_policies  an admitted player may join chat:trade, as chat:global and chat:system. Run here.
--   The table policy "public channels readable" (2026-10-25-chat-channels.sql) has read 'trade' since that file; nothing to add.
-- SECURITY: no new verb, argument, grant, table or column. Not on the money list: no gold, item or XP moves. A Trade line passes every
--   rule a Global line does but Global's crowd-based slow mode, which the fixed 30 s gap replaces for this channel.
-- COST: a Trade line is one row and one realtime message to chat:trade's listeners; a client holds one more public join (4 of
--   CHAT_LIMITS.realtimeBindingsMax 5). The gap reads one account's last 30 s on chat_messages_channel_idx.
-- REVERSIBLE: re-apply 1041-social-clans.sql's four bodies and run hr_realtime_policies(); Trade rows stay (the 60-day trim takes them).

do $mig$
declare
  v_def text;
  c_kinds_old constant text := $o$p_kind not in ('global', 'party', 'clan')$o$;
  c_kinds_new constant text := $n$p_kind not in ('global', 'trade', 'party', 'clan')$n$;
  c_clan_old constant text := $o$  elsif p_kind = 'clan' then
    select m.clan_id into v_clan$o$;
  c_clan_new constant text := $n$  elsif p_kind = 'trade' then
    -- CHAT-TRADE (1378-chat-trade.sql): one account's Trade lines stand 30 s apart (src/data/chat-channels.js TRADE_RULE.gapS)
    v_channel := 'trade';
    select max(m.created_at) into v_last from public.chat_messages m
     where m.channel = 'trade' and m.created_at > now() - make_interval(secs => 30) and m.from_id = v_uid;
    if v_last is not null then
      return jsonb_build_object('ok', false, 'error', 'trade_wait',
        'wait_s', greatest(1, ceil(extract(epoch from (v_last + make_interval(secs => 30) - now()))))::int); end if;
  elsif p_kind = 'clan' then
    select m.clan_id into v_clan$n$;
  c_recent_old constant text := $o$      union all (select * from public.chat_messages m where v_party is not null and m.channel = v_party$o$;
  c_recent_new constant text := $n$      -- CHAT-TRADE (1378-chat-trade.sql): the Trade channel's last 50, as Global's
      union all (select * from public.chat_messages m where m.channel = 'trade' and m.created_at >= v_floor
        order by m.created_at desc limit 50)
      union all (select * from public.chat_messages m where v_party is not null and m.channel = v_party$n$;
  c_pol_old constant text := $o$(select realtime.topic()) in ('chat:global', 'chat:system')$o$;
  c_pol_new constant text := $n$(select realtime.topic()) in ('chat:global', 'chat:system', 'chat:trade')$n$;
  c_pol_note_old constant text := $o$  -- SOCIAL-CLANS (1041-social-clans.sql): 2026-12-26's two policies, the chat:local clause gone (GR-69).$o$;
  c_pol_note_new constant text := $n$  -- SOCIAL-CLANS (1041-social-clans.sql): 2026-12-26's two policies, the chat:local clause gone (GR-69).
  -- CHAT-TRADE (1378-chat-trade.sql): chat:trade joins Global and System.$n$;
  n int;
begin
  if to_regprocedure('public.hr_chat_send(integer,text,text,uuid)') is null or to_regprocedure('public.hr_chat_recent(integer)') is null
     or to_regprocedure('public.hr_realtime_policies()') is null then
    raise exception 'PRECONDITION: apply 1041-social-clans.sql first'; end if;

  -- hr_chat_send: the kind and its branch
  v_def := replace(pg_get_functiondef('public.hr_chat_send(integer,text,text,uuid)'::regprocedure), chr(13), '');
  if strpos(v_def, 'CHAT-TRADE') = 0 then
    if (length(v_def) - length(replace(v_def, c_kinds_old, ''))) <> length(c_kinds_old)
       or (length(v_def) - length(replace(v_def, c_clan_old, ''))) <> length(c_clan_old) then
      raise exception 'PIN: hr_chat_send no longer holds the kinds list and the clan branch this file moves; re-derive'; end if;
    execute replace(replace(v_def, c_kinds_old, c_kinds_new), c_clan_old, c_clan_new);
  end if;

  -- hr_chat_recent: Trade's lines
  v_def := replace(pg_get_functiondef('public.hr_chat_recent(integer)'::regprocedure), chr(13), '');
  if strpos(v_def, 'CHAT-TRADE') = 0 then
    if (length(v_def) - length(replace(v_def, c_recent_old, ''))) <> length(c_recent_old) then
      raise exception 'PIN: hr_chat_recent no longer holds the party read this file stands Trade before; re-derive'; end if;
    execute replace(v_def, c_recent_old, c_recent_new);
  end if;

  -- hr_realtime_policies: chat:trade beside chat:global and chat:system
  v_def := replace(pg_get_functiondef('public.hr_realtime_policies()'::regprocedure), chr(13), '');
  if strpos(v_def, 'CHAT-TRADE') = 0 then
    if (length(v_def) - length(replace(v_def, c_pol_old, ''))) <> length(c_pol_old)
       or (length(v_def) - length(replace(v_def, c_pol_note_old, ''))) <> length(c_pol_note_old) then
      raise exception 'PIN: hr_realtime_policies no longer holds the public topics this file widens; re-derive'; end if;
    execute replace(replace(v_def, c_pol_old, c_pol_new), c_pol_note_old, c_pol_note_new);
  end if;
  n := public.hr_realtime_policies();
end $mig$;

-- hr_chat_topic: Trade is a public topic, pushed a line at a time (hr_chat_broadcast's last branch)
create or replace function public.hr_chat_topic(p_channel text)
returns text language sql immutable set search_path = public as $fn$
  -- SOCIAL-CLANS (1041-social-clans.sql): the public topics are Global and System; party and clan lines go to the members' inboxes.
  -- CHAT-TRADE (1378-chat-trade.sql): and Trade.
  select case when p_channel in ('global', 'system', 'trade') then 'chat:' || p_channel end
$fn$;

do $grants$
begin
  revoke all on function public.hr_realtime_policies() from public, anon, authenticated, service_role;
end $grants$;

-- §4 SELF-CHECK: a Trade line sent, read back, refused inside its gap, its topic named; rolled back
do $chk$
declare
  v_u uuid := gen_random_uuid(); b jsonb; r jsonb; v_def text;
begin
  begin
    insert into auth.users (id) values (v_u);
    insert into public.profiles (id, display_name) values (v_u, 'Probe Tradesman') on conflict (id) do update set display_name = excluded.display_name;
    insert into public.hr_access_allowlist (user_id, note) values (v_u, 'chat-trade §4') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    b := public.hr_create_character(0);
    if coalesce(b ->> 'ok', '') <> 'true' then raise exception 'chat-trade §4: hr_create_character refused: %', b; end if;
    delete from public.hr_rate_counters where user_id = v_u;
    b := public.hr_chat_send(0, 'trade', 'Selling rat tails', gen_random_uuid());
    if coalesce((b ->> 'ok')::boolean, false) is not true or b -> 'line' ->> 'channel' <> 'trade' then
      raise exception 'chat-trade §4: a Trade line answered %', b; end if;
    b := public.hr_chat_send(0, 'trade', 'Selling rat tails, cheap', gen_random_uuid());
    if b ->> 'error' <> 'trade_wait' or not ((b ->> 'wait_s')::int between 1 and 30) then
      raise exception 'chat-trade §4: a second Trade line inside 30 s answered %', b; end if;
    b := public.hr_chat_send(0, 'bazaar', 'hello', gen_random_uuid());
    if b ->> 'error' <> 'bad_channel' then raise exception 'chat-trade §4: an unknown kind answered %', b; end if;
    r := public.hr_chat_recent(0);
    if not exists (select 1 from jsonb_array_elements(r -> 'lines') l where l ->> 'channel' = 'trade' and l ->> 'body' = 'Selling rat tails') then
      raise exception 'chat-trade §4: hr_chat_recent did not answer the Trade line: %', r; end if;
    raise exception using errcode = 'HR9A9', message = '1378-chat-trade §4 complete - rolling back';
  exception when sqlstate 'HR9A9' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from public.player_state where user_id = v_u) then raise exception 'chat-trade §4: the probe leaked a row'; end if;
  if public.hr_chat_topic('trade') is distinct from 'chat:trade' or public.hr_chat_topic('global') is distinct from 'chat:global'
     or public.hr_chat_topic('party:x') is not null then
    raise exception 'chat-trade §4: hr_chat_topic names the wrong topics'; end if;
  if to_regclass('realtime.messages') is not null then
    select pg_get_expr(p.polqual, p.polrelid) into v_def from pg_policy p
     where p.polrelid = 'realtime.messages'::regclass and p.polname = 'hr_chat_receive';
    if strpos(coalesce(v_def, ''), 'chat:trade') = 0 then raise exception 'chat-trade §4: the receive policy does not name chat:trade: %', v_def; end if;
  end if;
  if not has_function_privilege('authenticated', 'public.hr_chat_send(integer,text,text,uuid)', 'execute') then
    raise exception 'chat-trade §4: hr_chat_send lost its client grant'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice '1378-chat-trade: all green';
end $chk$;
