-- supabase/current/hr_ground_presence.sql: hr_ground_presence AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_ground_presence

CREATE OR REPLACE FUNCTION public.hr_ground_presence(p_slot integer, p_hunt text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  c_cap constant int := 6;
  v_uid uuid := auth.uid(); v_lv int; v_clan uuid; v_friends uuid[]; v_blocked uuid[]; v_total int; v_list jsonb;
begin
  -- GROUND-PRESENCE (1045-ground-presence.sql): MM-20. Seen, never fought beside.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  perform public.hr_access_check();
  if p_slot is null or p_slot < 0 or p_slot > 5 then return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  if p_hunt is null or p_hunt !~ '^[a-z0-9_]{1,64}$' then return jsonb_build_object('ok', false, 'error', 'bad_hunt'); end if;
  if not public.hr_rate_ok(v_uid, 'presence:ground', 30, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_lv := coalesce(public.hr_level_of(v_uid, p_slot), 1);
  v_clan := (select m.clan_id from public.clan_members m where m.user_id = v_uid);
  v_friends := array(select case when f.user_lo = v_uid then f.user_hi else f.user_lo end from public.friend_links f where f.user_lo = v_uid or f.user_hi = v_uid);
  v_blocked := array(select b.blocked_id from public.chat_blocks b where b.blocker_id = v_uid
                     union select b.blocker_id from public.chat_blocks b where b.blocked_id = v_uid);
  with s as (
    select h.user_id, h.slot, coalesce(h.instance_id, h.id) as g
      from public.hunt_sessions h where h.hunt_id = p_hunt and h.ended_at is null),
  grp as (
    select s.g, count(*)::int as size,
           bool_or(coalesce(ps.presence_quiet, false)) as quiet,
           bool_or(s.user_id = v_uid) as mine,
           bool_or(s.user_id = any (v_blocked)) as blocked,
           bool_or(not public.hr_admitted(s.user_id)) as hidden,
           bool_or(s.user_id = any (v_friends)) as friend,
           bool_or(v_clan is not null and exists (select 1 from public.clan_members m where m.user_id = s.user_id and m.clan_id = v_clan)) as mate,
           (array_agg(s.user_id order by s.user_id, s.slot))[1] as u0,
           (array_agg(s.slot order by s.user_id, s.slot))[1] as s0
      from s left join public.player_state ps on ps.user_id = s.user_id and ps.slot = s.slot
     group by s.g),
  shown as (
    select g.*, coalesce(p.leader_user, g.u0) as lu, coalesce(p.leader_slot, g.s0) as ls
      from grp g
      left join lateral (select pa.leader_user, pa.leader_slot from public.hunt_party_members m
                           join public.hunt_parties pa on pa.id = m.party_id and pa.closed_at is null
                          where m.user_id = g.u0 and m.slot = g.s0 limit 1) p on true
     where not g.mine and not g.quiet and not g.blocked and not g.hidden
       -- WHO-IS-SHOWN (2124-who-is-shown.sql): the leader is the name shown, so it is asked the same three, hunting here or not
       and coalesce(p.leader_user, g.u0) <> all (v_blocked) and public.hr_admitted(coalesce(p.leader_user, g.u0))
       and not exists (select 1 from public.player_state q where q.user_id = coalesce(p.leader_user, g.u0) and q.slot = coalesce(p.leader_slot, g.s0) and q.presence_quiet)),
  ranked as (
    select sh.*, coalesce(public.hr_level_of(sh.lu, sh.ls), 1) as lv from shown sh)
  select (select count(*)::int from ranked),
         (select coalesce(jsonb_agg(jsonb_build_object('name', left(public.hr_character_name(r.lu, r.ls), 24),
                                    'tag', (select c.tag from public.clan_members m join public.clans c on c.id = m.clan_id where m.user_id = r.lu),
                                    'size', r.size, 'level', r.lv, 'friend', r.friend, 'clan', r.mate)
                         order by (r.friend or r.mate) desc, abs(r.lv - v_lv), r.lv desc, r.g), '[]'::jsonb)
            from (select * from ranked order by (friend or mate) desc, abs(lv - v_lv), lv desc, g limit c_cap) r)
    into v_total, v_list;
  return jsonb_build_object('ok', true, 'hunt', p_hunt, 'total', v_total, 'parties', v_list);
end $function$;
