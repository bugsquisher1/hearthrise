-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1534-friend-last-online.sql — WHEN A FRIEND WAS LAST ONLINE (owner, 2026-12-22; the Friends window's design).
--
-- STATUS: supabase/migration-notes/1534-friend-last-online.sql.json (STAGED until the Coordinator applies it).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-159.
-- ORDER: after 2027-01-17-social-pass.sql (the body it restates).
--
-- THE GAP. social_presence has kept the last time an account was open; the friends list said only online or not.
-- THE RULE. A friend that is not online says `seen_min`, how long ago: minutes under an hour, then whole hours, then whole days. A length, not a clock time, so
-- it needs no time zone and tells nobody a friend's exact hours. NOTHING for a friend whose hero hides itself (`presence_quiet`), nothing for one online now,
-- nothing for a friend never seen, and nobody but an accepted friend gets a row at all.
-- WHAT A FRIEND CAN TELL. A friend that hides shows no time where others show one, so hiding itself can be guessed. The honest alternative is no time for anyone.
-- COST: none: the row is joined already. About 16 bytes for each friend that is away; the list is asked for, never sent with a settle.
-- EDGE: none.
-- REVERSIBLE: restate the image §0 names.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 THE PINS: each body the image this file was written over, or this file's own (a second apply) ──
do $mig$
declare r record; v_src text;
begin
  for r in select * from (values
    ('public.hr_social_state(integer)', '84e05470ec1106b4e92506fe66cf4d75')) p(sig, pre) loop
    v_src := (select replace(prosrc, chr(13), '') from pg_proc where oid = to_regprocedure(r.sig));
    if v_src is null then raise exception 'PIN: % is missing', r.sig; end if;
    if md5(v_src) is distinct from r.pre and position('LAST-ONLINE (1534-friend-last-online.sql)' in v_src) = 0 then
      raise exception 'PIN: % is neither the image this file was written over (%) nor its own: md5 % - another file moved it; re-derive', r.sig, r.pre, md5(v_src); end if;
  end loop;
end $mig$;

-- ── §1 THE LIST, restated whole ──
create or replace function public.hr_social_state(p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
as $fn$
declare
  c_floor constant interval := interval '20 seconds';
  c_online constant interval := interval '75 seconds';
  v_uid uuid := auth.uid();
begin
  -- LAST-ONLINE (1534-friend-last-online.sql): a friend that is not online and does not hide says `seen_min`, how long ago it was, whole minutes
  -- under an hour, whole hours under a day, whole days after. One that hides says what it said before: not online, and nothing else.
  -- SOCIAL-PASS: the 2026-10-25 body; a friend's quiet flag is read on hr_social_slot, the character its row names.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  perform public.hr_access_check();
  if p_slot is null or p_slot < 0 or p_slot > 5 then return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  if not public.hr_rate_ok(v_uid, 'social:read', 20, interval '1 minute') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    insert into public.social_presence as sp (user_id, slot, seen_at) values (v_uid, p_slot, now())
    on conflict (user_id) do update set slot = excluded.slot, seen_at = excluded.seen_at
      where sp.seen_at < now() - c_floor or sp.slot <> excluded.slot;
  end if;
  return jsonb_build_object('ok', true, 'me', v_uid,
    'friends', coalesce((
      select jsonb_agg(public.hr_social_person(f.other)
               || case when q.quiet then jsonb_build_object('online', false, 'doing', null)
                       else jsonb_build_object('online', coalesce(sp.seen_at > now() - c_online, false),
                                               'doing', public.hr_social_doing(f.other))
                            || case when sp.seen_at <= now() - c_online then jsonb_build_object('seen_min', (
                                 select case when a.m < 60 then a.m when a.m < 1440 then a.m / 60 * 60 else a.m / 1440 * 1440 end
                                   from (select floor(extract(epoch from (now() - sp.seen_at)) / 60)::int as m) a)) else '{}'::jsonb end end
             order by public.hr_social_name(f.other), f.other)
        from (select case when l.user_lo = v_uid then l.user_hi else l.user_lo end as other
                from public.friend_links l where l.user_lo = v_uid or l.user_hi = v_uid) f
        left join public.social_presence sp on sp.user_id = f.other
        cross join lateral (select coalesce((select ps.presence_quiet from public.player_state ps
                                              where ps.user_id = f.other and ps.slot = public.hr_social_slot(f.other)), false) as quiet) q), '[]'::jsonb),
    'incoming', coalesce((select jsonb_agg(public.hr_social_person(r.from_id) order by r.created_at)
                            from public.friend_requests r where r.to_id = v_uid), '[]'::jsonb),
    'outgoing', coalesce((select jsonb_agg(public.hr_social_person(r.to_id) order by r.created_at)
                            from public.friend_requests r where r.from_id = v_uid), '[]'::jsonb),
    'blocks', coalesce((select jsonb_agg(public.hr_social_person(b.blocked_id) order by b.created_at)
                          from public.chat_blocks b where b.blocker_id = v_uid), '[]'::jsonb));
end $fn$;

-- ── §2 SELF-CHECK (CLAUDE.md §4), executed and rolled back ──
-- (a) a friend away reads minutes, hours or days, never closer; (b) online, hidden, never seen: no key; (c) a stranger is in no list.
do $chk$
declare
  v_u constant uuid := '000000c0-0000-4000-a000-000000015341'; v_o constant uuid := '000000c0-0000-4000-a000-000000015342'; v jsonb; r record;
begin
  begin
    perform set_config('request.jwt.claim.sub', v_o::text, true);
    insert into auth.users (id) values (v_o) on conflict (id) do nothing;
    insert into public.profiles (id, display_name) values (v_o, 'Probe Friend') on conflict (id) do update set display_name = excluded.display_name;
    insert into public.hr_access_allowlist (user_id, note) values (v_o, 'last-online probe') on conflict (user_id) do nothing;
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'last-online: hr_create_character refused: %', v; end if;
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    insert into auth.users (id) values (v_u) on conflict (id) do nothing;
    insert into public.profiles (id, display_name) values (v_u, 'Probe Asker') on conflict (id) do update set display_name = excluded.display_name;
    insert into public.hr_access_allowlist (user_id, note) values (v_u, 'last-online probe') on conflict (user_id) do nothing;
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'last-online: hr_create_character refused: %', v; end if;
    insert into public.social_presence (user_id, slot, seen_at) values (v_o, 0, now() - interval '12 minutes') on conflict (user_id) do update set seen_at = excluded.seen_at;
    v := public.hr_social_state(0);
    if coalesce(v->>'ok', '') <> 'true' or jsonb_array_length(v->'friends') <> 0 then raise exception 'last-online §2(c): a stranger is listed: %', v; end if;
    insert into public.friend_links (user_lo, user_hi) values (least(v_u, v_o), greatest(v_u, v_o));
    for r in select * from (values (interval '12 minutes 40 seconds', 12), (interval '150 minutes', 120), (interval '75 hours', 4320), (interval '30 seconds', null)) q(ago, want) loop
      update public.social_presence set seen_at = now() - r.ago where user_id = v_o;
      v := public.hr_social_state(0)->'friends'->0;
      if (v->>'seen_min')::int is distinct from r.want or (v ? 'seen_min') is distinct from (r.want is not null) or (v->>'online')::boolean is distinct from (r.want is null) then
        raise exception 'last-online §2(a): away % reads %', r.ago, v; end if;
    end loop;
    update public.social_presence set seen_at = now() - interval '3 hours' where user_id = v_o;
    update public.player_state set presence_quiet = true where user_id = v_o;
    v := public.hr_social_state(0)->'friends'->0;
    if v ? 'seen_min' or v->>'online' <> 'false' then raise exception 'last-online §2(b): a hidden friend reads %', v; end if;
    update public.player_state set presence_quiet = false where user_id = v_o;
    delete from public.social_presence where user_id = v_o;
    v := public.hr_social_state(0)->'friends'->0;
    if v ? 'seen_min' or v->>'online' <> 'false' then raise exception 'last-online §2(b): a friend never seen reads %', v; end if;
    raise exception using errcode = 'HR534', message = 'last-online self-check complete - rolling back';
  exception when sqlstate 'HR534' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id in (v_u, v_o)) then raise exception 'last-online: a probe account leaked'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice 'last-online: a friend away says how long, a hidden one says nothing; all green';
end $chk$;
