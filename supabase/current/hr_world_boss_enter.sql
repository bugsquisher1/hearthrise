-- supabase/current/hr_world_boss_enter.sql: hr_world_boss_enter AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_world_boss_enter

CREATE OR REPLACE FUNCTION public.hr_world_boss_enter(p_slot integer, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  c_verb constant text := 'world_boss_enter';
  v_uid uuid := auth.uid(); r public.hr_world_boss_rule%rowtype; w record; v_r jsonb; v_no jsonb; v_out jsonb; v_party uuid; v_who text; v_lv int;
begin
  -- WORLD-BOSS (1562-world-boss.sql §4): THE DOOR. Contract and refusals: this file's header.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, c_verb);
  if v_r is not null then
    return case when coalesce(v_r->>'ok', 'false') = 'true' then public.hr_state_of(v_uid, p_slot) || v_r || jsonb_build_object('replayed', true)
                else public.hr_note_rejection(c_verb, p_slot, v_r) end; end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  select * into r from public.hr_world_boss_rule x where x.id;
  select x.* into w from public.hr_world_boss_window(v_uid, now()) x;
  if not found then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'world_boss_closed')); end if;
  -- THE LOCKS: the party row (every party verb's first), then this hero's own key to the door, which only this verb takes; then the key again.
  v_party := public.hr_hunt_party_of(v_uid, p_slot);
  if v_party is not null then perform 1 from public.hunt_parties p where p.id = v_party for update; end if;
  perform pg_advisory_xact_lock(hashtextextended('hr:world_boss:' || v_uid::text || ':' || p_slot::text, 0));
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, c_verb);
  if v_r is not null then
    return case when coalesce(v_r->>'ok', 'false') = 'true' then public.hr_state_of(v_uid, p_slot) || v_r || jsonb_build_object('replayed', true)
                else public.hr_note_rejection(c_verb, p_slot, v_r) end; end if;
  if not exists (select 1 from public.player_state s where s.user_id = v_uid and s.slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  perform public.hr_world_boss_open(w.starts, w.ends, w.rehearsal);
  -- EVERY SEAT OR NONE: anything refused past here takes every session the start opened back out.
  begin
    perform set_config('hr.world_boss', r.hunt_id, true);
    if v_party is null then
      v_r := public.hr_hunt_enter_for(v_uid, p_slot, r.hunt_id, public.hr_hunt_saved_bag(v_uid, p_slot), public.hr_hunt_active_set(v_uid, p_slot),
                                      (select s.hours_limit from public.hunt_sessions s where s.user_id = v_uid and s.slot = p_slot order by s.entered_at desc, s.id limit 1));
      if coalesce(v_r->>'ok', 'false') = 'true' then v_r := jsonb_build_object('ok', true, 'entered', 1); end if;
    elsif exists (select 1 from public.hunt_party_members m join public.hunt_sessions h on h.user_id = m.user_id and h.slot = m.slot
                   where m.party_id = v_party and h.ended_at is null) then
      v_r := jsonb_build_object('ok', false, 'error', 'party_hunting', 'hunt', r.hunt_id);
    else
      v_r := public.hr_hunt_party_start(p_slot, r.hunt_id, md5(c_verb || ':party:' || p_idem::text)::uuid);
    end if;
    perform set_config('hr.world_boss', '', true);
    -- TOLD-FIRST (1912-party-told-before-bold.sql): the Start told a friend first and opened nothing; its answer goes out as it is, and what it told stands.
    if v_r->>'error' = 'party_told' then return v_r; end if;
    if coalesce(v_r->>'ok', 'false') <> 'true' then v_no := v_r; raise exception using errcode = 'HR879', message = 'world_boss_refused'; end if;
    if jsonb_typeof(v_r->'left') = 'array' and jsonb_array_length(v_r->'left') > 0 then
      v_no := jsonb_build_object('ok', false, 'error', 'not_ready', 'seats', v_r->'left'); raise exception using errcode = 'HR879', message = 'world_boss_refused'; end if;
    -- THE LEVEL, read under the locks the start took: the hero first, then every other seat in seat order
    v_lv := public.hr_level_of(v_uid, p_slot);
    if v_lv < r.min_level then
      v_no := jsonb_build_object('ok', false, 'error', 'world_boss_level', 'need', r.min_level, 'have', v_lv); raise exception using errcode = 'HR879', message = 'world_boss_refused'; end if;
    select public.hr_character_name(m.user_id, m.slot), l.lv into v_who, v_lv
      from public.hunt_party_members m cross join lateral (select public.hr_level_of(m.user_id, m.slot) as lv) l
     where m.party_id = v_party and l.lv < r.min_level order by m.seat limit 1;
    if found then
      v_no := jsonb_build_object('ok', false, 'error', 'world_boss_party_level', 'who', v_who, 'need', r.min_level, 'have', v_lv); raise exception using errcode = 'HR879', message = 'world_boss_refused'; end if;
    v_out := jsonb_build_object('ok', true, 'entered', v_r->'entered', 'party', v_party);
    insert into public.player_intents (user_id, intent_id, slot, intent, result, at) values (v_uid, p_idem, p_slot, c_verb, v_out, now()) on conflict (user_id, intent_id) do nothing;
  exception when sqlstate 'HR879' then
    perform set_config('hr.world_boss', '', true);
    return public.hr_note_rejection(c_verb, p_slot, v_no);
  end;
  return public.hr_state_of(v_uid, p_slot) || v_out;
end $function$;
