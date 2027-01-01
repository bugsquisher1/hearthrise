-- supabase/current/hr_town_here.sql: hr_town_here AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_town_here

CREATE OR REPLACE FUNCTION public.hr_town_here(p_slots integer[], p_map text, p_away boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  c_per_min constant int := 30;                           -- calls a minute, an ACCOUNT (one stamps every hero it names)
  c_away    constant interval := interval '90 seconds';  -- a hidden page's hold (TOWN_PRESENCE.keepaliveAwayMs asks inside it)
  v_uid  uuid := auth.uid();
  v_slot int; v_r jsonb; v_no jsonb := '{}'; v_stood int[] := '{}'; v_me jsonb;
begin
  -- PRESENCE-BATCH (1183-presence-batch.sql): every parked hero of the account in one stamp; a refusal is that hero's alone.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  perform public.hr_access_check();
  if not public.hr_flag_on('town_presence') then return jsonb_build_object('ok', true, 'off', true); end if;
  if p_slots is null or cardinality(p_slots) < 1 or cardinality(p_slots) > 8 or array_position(p_slots, null) is not null
     or exists (select 1 from unnest(p_slots) s where s < 0 or s > 32)
     or (select count(distinct s) from unnest(p_slots) s) <> cardinality(p_slots) then
    return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  if not public.hr_rate_ok(v_uid, 'town_here', c_per_min, interval '1 minute') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if not exists (select 1 from public.hr_town_maps where map_id = p_map) then
    return jsonb_build_object('ok', false, 'error', 'bad_map'); end if;
  for v_slot in select s from unnest(p_slots) s order by s loop
    if not exists (select 1 from public.player_state ps where ps.user_id = v_uid and ps.slot = v_slot) then
      v_no := v_no || jsonb_build_object(v_slot::text, 'no_character'); continue; end if;
    if exists (select 1 from public.hunt_sessions h where h.user_id = v_uid and h.slot = v_slot and h.ended_at is null and public.hr_hunt_away(h.hunt_id) /* YARD-BODY (3226-training-in-its-yard.sql) */) then
      v_no := v_no || jsonb_build_object(v_slot::text, 'hunting'); continue; end if;
    -- its own pending changes first (its hunt just ended), so it is placed where they say
    perform public.hr_town_moves_settle(p_map, 4, v_uid, v_slot);
    -- present: 30 s from now for a shown page, held to away_until for a hidden one (a shown stamp lets the hold go)
    insert into public.town_seen as ts (user_id, slot, seen_at, away_until)
      values (v_uid, v_slot, now(), case when p_away then now() + c_away end)
      on conflict (user_id, slot) do update set seen_at = excluded.seen_at, away_until = excluded.away_until;
    -- a steered tile stays where the hero was left (a switch is not a move)
    update public.town_positions set at = now() where user_id = v_uid and slot = v_slot and map_id = p_map;
    if not exists (select 1 from public.town_bodies b where b.user_id = v_uid and b.slot = v_slot and b.map_id = p_map and b.station_id is not null) then
      v_r := public.hr_town_place_pointer(v_uid, v_slot, p_map);
      if v_r->>'ok' is distinct from 'true' then
        v_no := v_no || jsonb_build_object(v_slot::text, coalesce(v_r->>'error', 'refused')); continue; end if;
    end if;
    v_stood := v_stood || v_slot;
  end loop;
  -- the account's party stands together (once a call, not once a hero), then the town's pending moves
  if cardinality(v_stood) > 0 then perform public.hr_town_merge_party(v_uid, p_map); end if;
  perform public.hr_town_moves_settle(p_map, 8);
  select coalesce(jsonb_object_agg(s::text, public.hr_town_me(v_uid, s)), '{}'::jsonb) into v_me from unnest(v_stood) s;
  return jsonb_build_object('ok', true, 'me', v_me, 'refused', v_no);
end $function$;
