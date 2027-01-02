-- supabase/current/hr_boot.sql: hr_boot AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_boot

CREATE OR REPLACE FUNCTION public.hr_boot(p_slots integer[] DEFAULT '{}'::integer[], p_view integer DEFAULT NULL::integer, p_roster boolean DEFAULT true)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_uid    uuid := auth.uid();
  v_slots  jsonb;
  v_want   int[];
  v_open   int[];
  v_s      int;
  v_seed   jsonb;
  v_heroes jsonb := '{}'::jsonb;
  v_seeded jsonb := '{}'::jsonb;
  v_social jsonb;
  v_walled boolean;
begin
  -- BOOT-ONE-READ (1183-boot-one-read.sql): the roster, every open hero whole (its push seeded, §1) and the social snapshot, ONE answer.
  -- CLOSED MODE: like hr_load this read calls no hr_rpc_gate, so it refuses a non-admitted caller itself.
  perform public.hr_access_check();
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slots is null or cardinality(p_slots) > 6 or exists (select 1 from unnest(p_slots) u where u is null or u < 0 or u > 5)
     or (p_view is not null and (p_view < 0 or p_view > 5)) or p_roster is null then
    return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  v_slots := public.hr_hero_slots_of(v_uid);
  -- THE SLOTS ANSWERED: every owned slot (the roster) and the asked ones, or only the asked ones; each once, in slot order.
  select coalesce(array_agg(q.s order by q.s), '{}'::int[]) into v_want from (
    select (x #>> '{}')::int as s from jsonb_array_elements(v_slots) x where p_roster
    union select u from unnest(p_slots) u) q
   where q.s between 0 and 5;
  -- THE BUDGET: hr_load's own bucket, one a hero answered (three a second sustained is a poller; sampled, as hr_load's).
  foreach v_s in array v_want loop
    if not public.hr_rate_ok(v_uid, 'load', 180, interval '1 minute') then
      if public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'load') - 180) > 0 then
        perform public.hr_record_rejection(v_uid, v_s, 'boot', 'rate_limited', jsonb_build_object('limit', 180, 'per', '1 minute'),
          public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'load') - 180));
      end if;
      return jsonb_build_object('ok', false, 'error', 'rate_limited');
    end if;
  end loop;
  -- THE NETWORK THIS ACCOUNT PLAYS FROM (2027-01-19-play-cap.sql), as hr_load notes it.
  perform public.hr_play_net_note(v_uid);
  -- THE OPEN HEROES: asked, held and named (a hero still to be named never enters the world).
  select coalesce(array_agg(u order by u), '{}'::int[]) into v_open from (select distinct u from unnest(p_slots) u) a
   where exists (select 1 from public.player_state ps where ps.user_id = v_uid and ps.slot = a.u)
     and exists (select 1 from public.character_names cn where cn.user_id = v_uid and cn.slot = a.u);
  -- THE SOCIAL SNAPSHOT, FIRST: its presence stamps take their rows before any memo row (the lock order every writer keeps). Each part is
  -- that verb's own answer under its own gate and bucket; a walled account gets only the parts its wall lists.
  if p_view is not null and exists (select 1 from public.player_state ps where ps.user_id = v_uid and ps.slot = p_view) then
    v_walled := public.hr_gm_walled(v_uid);
    v_social := '{}'::jsonb;
    if not v_walled or exists (select 1 from public.hr_gm_wall_allow a where a.rpc = 'hr_social_poll') then
      v_social := v_social || jsonb_build_object('poll', public.hr_social_poll(p_view, v_open)); end if;
    if not v_walled or exists (select 1 from public.hr_gm_wall_allow a where a.rpc = 'hr_chat_recent') then
      v_social := v_social || jsonb_build_object('chat', public.hr_chat_recent(p_view)); end if;
    if not v_walled or exists (select 1 from public.hr_gm_wall_allow a where a.rpc = 'hr_whispers_recent') then
      v_social := v_social || jsonb_build_object('whispers', public.hr_whispers_recent()); end if;
    if not v_walled or exists (select 1 from public.hr_gm_wall_allow a where a.rpc = 'hr_offer_view') then
      v_social := v_social || jsonb_build_object('offers', public.hr_offer_view(p_view)); end if;
    if not v_walled or exists (select 1 from public.hr_gm_wall_allow a where a.rpc = 'hr_account_coach') then
      v_social := v_social || jsonb_build_object('coach', public.hr_account_coach()); end if;
  end if;
  perform public.hr_party_told_read(v_uid, v_open);   -- TOLD-FIRST (1912-party-told-before-bold.sql), as hr_load
  -- THE HEROES, in slot order (the memo rows in the order the instance's commit point takes them).
  foreach v_s in array v_want loop
    if not exists (select 1 from public.player_state ps where ps.user_id = v_uid and ps.slot = v_s) then
      v_heroes := v_heroes || jsonb_build_object(v_s::text, jsonb_build_object('ok', false, 'error', 'no_character', 'slot', v_s));
    elsif not exists (select 1 from public.character_names cn where cn.user_id = v_uid and cn.slot = v_s) then
      v_heroes := v_heroes || jsonb_build_object(v_s::text, jsonb_build_object('ok', false, 'error', 'needs_name', 'slot', v_s));
    elsif v_s = any (v_open) then
      v_seed := public.hr_hero_seed(v_uid, v_s);
      v_heroes := v_heroes || jsonb_build_object(v_s::text, v_seed->'env');
      if coalesce((v_seed->>'seeded')::boolean, false) then
        v_seeded := v_seeded || jsonb_build_object(v_s::text, v_seed->'env'->'version'); end if;
    else
      v_heroes := v_heroes || jsonb_build_object(v_s::text, public.hr_state_of(v_uid, v_s));
    end if;
  end loop;
  return jsonb_build_object('ok', true, 'now', now(), 'hero_slots', v_slots, 'account', public.hr_account_view(v_uid, coalesce(p_view, 0)),
                            'heroes', v_heroes, 'seeded', v_seeded)
      || case when v_social is null then '{}'::jsonb else jsonb_build_object('social', v_social) end;
end $function$;
