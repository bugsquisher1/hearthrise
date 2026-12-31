-- supabase/current/hr_social_state.sql: hr_social_state AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_social_state

CREATE OR REPLACE FUNCTION public.hr_social_state(p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  c_floor constant interval := interval '20 seconds';
  c_online constant interval := interval '75 seconds';
  v_uid uuid := auth.uid();
begin
  -- FRIEND-MARKS (1650-friend-marks.sql): a friend's row carries the caller's own favorite and note, and the friend's clan unless it hides;
  -- a request carries the Level and role of the hero it names.
  -- MAIN-HERO (1586-friend-main-hero.sql): who hides is hr_social_quiet's.
  -- LAST-ONLINE (1534-friend-last-online.sql): a friend that is not online and does not hide says `seen_min`, how long ago it was, whole minutes
  -- under an hour, whole hours under a day, whole days after. One that hides says what it said before: not online, and nothing else.
  -- SOCIAL-PASS: the 2026-10-25 body.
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
               || jsonb_build_object('favorite', coalesce(k.favorite, false), 'note', k.note,
                                     'clan', case when c.id is not null and not q.quiet then jsonb_build_object('name', c.name, 'tag', c.tag) end)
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
        left join public.friend_marks k on k.user_id = v_uid and k.friend_id = f.other
        left join public.clan_members cm on cm.user_id = f.other
        left join public.clans c on c.id = cm.clan_id
        cross join lateral (select public.hr_social_quiet(f.other) as quiet) q), '[]'::jsonb),
    'incoming', coalesce((select jsonb_agg(public.hr_social_person(r.from_id)
                                           || jsonb_build_object('level', public.hr_level_of(r.from_id, public.hr_social_slot(r.from_id)),
                                                                 'role', public.hr_role_view(r.from_id, public.hr_social_slot(r.from_id))->>'id') order by r.created_at)
                            from public.friend_requests r where r.to_id = v_uid), '[]'::jsonb),
    'outgoing', coalesce((select jsonb_agg(public.hr_social_person_to(v_uid, r.to_id, r.hero_slot, r.named_only) order by r.created_at)
                            from public.friend_requests r where r.from_id = v_uid), '[]'::jsonb),
    'blocks', coalesce((select jsonb_agg(public.hr_social_person_to(v_uid, b.blocked_id, b.hero_slot, b.named_only) order by b.created_at)
                          from public.chat_blocks b where b.blocker_id = v_uid), '[]'::jsonb));
end $function$;
