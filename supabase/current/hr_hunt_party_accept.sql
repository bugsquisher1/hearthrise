-- supabase/current/hr_hunt_party_accept.sql: hr_hunt_party_accept AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_hunt_party_accept

CREATE OR REPLACE FUNCTION public.hr_hunt_party_accept(p_slot integer, p_invite uuid, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  -- PARTY-SECURITY (2026-10-29-party-security.sql): seats through hr_party_join_for.
  v_uid uuid := auth.uid(); v_r jsonb; v_verb text; v_i public.hunt_party_invites%rowtype; v_j jsonb;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection('hunt_party_accept', p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection('hunt_party_accept', p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_invite is null then return public.hr_note_rejection('hunt_party_accept', p_slot, jsonb_build_object('ok', false, 'error', 'no_invite')); end if;
  v_verb := 'hunt_party_accept:' || p_invite;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection('hunt_party_accept', p_slot, v_r); end if;
  if not public.hr_rpc_gate('party') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  select * into v_i from public.hunt_party_invites i where i.id = p_invite and i.to_user = v_uid and i.to_slot = p_slot;
  if not found then return public.hr_note_rejection('hunt_party_accept', p_slot, jsonb_build_object('ok', false, 'error', 'no_invite')); end if;
  if v_i.created_at <= now() - public.hr_party_invite_ttl()
     or not exists (select 1 from public.hunt_parties p where p.id = v_i.party_id and p.closed_at is null) then
    delete from public.hunt_party_invites where id = v_i.id;
    return public.hr_note_rejection('hunt_party_accept', p_slot, jsonb_build_object('ok', false, 'error', 'invite_expired')); end if;
  v_j := public.hr_party_join_for(v_uid, p_slot, v_i.party_id);
  if coalesce(v_j->>'ok', 'false') <> 'true' then return public.hr_note_rejection('hunt_party_accept', p_slot, v_j); end if;
  delete from public.hunt_party_invites where to_user = v_uid and to_slot = p_slot and party_id = v_i.party_id;
  v_r := jsonb_build_object('ok', true, 'party', v_j->'party');
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, v_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  return v_r;
end $function$;
