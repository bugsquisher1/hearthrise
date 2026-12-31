-- supabase/current/hr_clan_roster.sql: hr_clan_roster AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_clan_roster

CREATE OR REPLACE FUNCTION public.hr_clan_roster()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  c_online constant interval := interval '75 seconds';
  v_uid uuid := auth.uid(); v_me public.clan_members%rowtype; v_s jsonb;
begin
  -- CLAN-LEVEL (3262-clan-level-of-hero.sql): a row's Level is the Level of the hero it names.
  -- CLAN-BASICS (1572-clan-basics.sql): `requests` (the clans asked, or who asks this one, for a leader or an officer) and `leadership`.
  -- SOCIAL-CLANS (1041-social-clans.sql): names, ranks and Levels the server holds; online and what each does only when not quiet.
  perform public.hr_access_check();
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_rate_ok(v_uid, 'clan:read', 30, interval '1 minute') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  select * into v_me from public.clan_members where user_id = v_uid;
  if v_me.user_id is null then
    return jsonb_build_object('ok', true, 'clan', null, 'price', (select r.found_gold from public.hr_clan_rules r where r.id),
      'invites', coalesce((select jsonb_agg(public.hr_clan_card(i.clan_id) || jsonb_build_object('invited_by', public.hr_social_name(i.invited_by),
                                                                                                  'expires_ms', floor(extract(epoch from i.expires_at) * 1000)::bigint)
                                            order by i.created_at desc)
                             from public.clan_invites i
                            where i.user_id = v_uid and i.accepted_at is null and i.revoked_at is null and i.expires_at > now()
                              and not public.hr_social_blocked(v_uid, i.invited_by)), '[]'::jsonb),
      'requests', coalesce((select jsonb_agg(public.hr_clan_card(q.clan_id) || jsonb_build_object('expires_ms', floor(extract(epoch from q.expires_at) * 1000)::bigint)
                                             order by q.asked_at desc)
                              from public.clan_requests q where q.user_id = v_uid and q.state = 'pending' and q.expires_at > now()), '[]'::jsonb));
  end if;
  -- the leader's absence is said only once it is long enough for an officer to claim (a leader who hides gives away nothing sooner)
  v_s := public.hr_clan_claim_state(v_uid);
  if v_s->'leader' <> 'null'::jsonb and (v_s->>'away_days')::int < (v_s->>'officer_days')::int then v_s := null; end if;
  return jsonb_build_object('ok', true, 'clan', public.hr_clan_card(v_me.clan_id), 'me', v_uid, 'role', v_me.role,
    'members', coalesce((
      select jsonb_agg(public.hr_social_person(m.user_id)
               || jsonb_build_object('role', m.role, 'joined_ms', floor(extract(epoch from m.joined_at) * 1000)::bigint,
                                     'level', public.hr_level_of(m.user_id, public.hr_social_slot(m.user_id)))
               || case when q.quiet then jsonb_build_object('online', false, 'doing', null)
                       else jsonb_build_object('online', coalesce(sp.seen_at > now() - c_online, false), 'doing', public.hr_social_doing(m.user_id)) end
             order by case m.role when 'leader' then 0 when 'officer' then 1 else 2 end, m.joined_at, m.user_id)
        from public.clan_members m
        left join public.social_presence sp on sp.user_id = m.user_id
        cross join lateral (select public.hr_social_quiet(m.user_id) as quiet) q
       where m.clan_id = v_me.clan_id), '[]'::jsonb),
    'invited', case when v_me.role in ('leader', 'officer') then coalesce((
      select jsonb_agg(public.hr_social_person_to(v_uid, i.user_id, i.hero_slot, i.named_only) || jsonb_build_object('invite', i.id, 'expires_ms', floor(extract(epoch from i.expires_at) * 1000)::bigint)
                       order by i.created_at desc)
        from public.clan_invites i
       where i.clan_id = v_me.clan_id and i.accepted_at is null and i.revoked_at is null and i.expires_at > now()), '[]'::jsonb) end)
    || case when v_me.role in ('leader', 'officer') then jsonb_build_object('requests', coalesce((
         select jsonb_agg(public.hr_social_person(x.user_id) || jsonb_build_object('asked_ms', floor(extract(epoch from x.asked_at) * 1000)::bigint,
                            'level', public.hr_level_of(x.user_id, public.hr_social_slot(x.user_id)))
                          order by x.asked_at, x.user_id)
           from (select q.user_id, q.asked_at from public.clan_requests q
                  where q.clan_id = v_me.clan_id and q.state = 'pending' and q.expires_at > now() and not public.hr_social_blocked(v_uid, q.user_id)
                  order by q.asked_at, q.user_id limit 50) x), '[]'::jsonb)) else '{}'::jsonb end
    || case when v_s is null then '{}'::jsonb else jsonb_build_object('leadership', jsonb_build_object('away_days', v_s->'away_days', 'can_claim', v_s->>'error' is null,
         'wait', v_s->'error', 'officer_days', v_s->'officer_days', 'member_days', v_s->'member_days')) end;
end $function$;
