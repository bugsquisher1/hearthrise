-- supabase/current/hr_piece_wear.sql: hr_piece_wear AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_piece_wear

CREATE OR REPLACE FUNCTION public.hr_piece_wear(p_slot integer, p_piece uuid, p_equip_slot text, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_uid uuid := auth.uid(); v_r jsonb; v_verb text; v_s public.hunt_sessions%rowtype; v_st public.player_state%rowtype;
  v_p public.trait_pieces%rowtype; v_k text; v_n int; v_a jsonb;
begin
  -- PIECE-VERBS (1072-piece-verbs.sql): one of the account's Trait pieces onto hero p_slot, in town and idle, through hr_apply's equip
  -- op { <equip slot>: { piece } }, which locks the piece and re-proves every property (owner, escrow, worn elsewhere, slot, Level).
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_flag_on('trait_pieces') then return jsonb_build_object('ok', false, 'error', 'pieces_dark'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection('piece_wear', p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection('piece_wear', p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_piece is null then return public.hr_note_rejection('piece_wear', p_slot, jsonb_build_object('ok', false, 'error', 'bad_piece')); end if;
  if p_equip_slot is not null and p_equip_slot !~ '^[a-z0-9_]{1,32}$' then
    return public.hr_note_rejection('piece_wear', p_slot, jsonb_build_object('ok', false, 'error', 'bad_equip_slot')); end if;
  v_verb := 'piece_wear:' || p_piece;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then
    if coalesce(v_r->>'ok', 'false') = 'true' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true); end if;
    return public.hr_note_rejection('piece_wear', p_slot, v_r || jsonb_build_object('replayed', true));
  end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_s := public.hr_hunt_lock(v_uid, p_slot);
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then
    if coalesce(v_r->>'ok', 'false') = 'true' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true); end if;
    return public.hr_note_rejection('piece_wear', p_slot, v_r || jsonb_build_object('replayed', true));
  end if;
  select * into v_st from public.player_state where user_id = v_uid and slot = p_slot;
  if not found then return public.hr_note_rejection('piece_wear', p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  -- IN TOWN AND IDLE: the worn set is a setup's gear, and setups change in town (equip.js, hr_hunt_preset_apply)
  -- IN-TOWN (2730-training-in-town.sql): a hero at the Training Yard or a house dummy is in town (hr_hunt_away)
  if public.hr_hunt_away(v_s.hunt_id) then
    return public.hr_note_rejection('piece_wear', p_slot, jsonb_build_object('ok', false, 'error', 'hunt_open', 'session', v_s.id)); end if;
  if v_st.active_kind <> 'idle' and v_s.id is null then
    return public.hr_note_rejection('piece_wear', p_slot, jsonb_build_object('ok', false, 'error', 'activity_running', 'active_kind', v_st.active_kind)); end if;
  select * into v_p from public.trait_pieces where id = p_piece and user_id = v_uid;
  if v_p.id is null then return public.hr_note_rejection('piece_wear', p_slot, jsonb_build_object('ok', false, 'error', 'unknown_piece')); end if;
  -- THE EQUIP SLOT: the one named, or the base's only one (a ring fits two: the press names which)
  if p_equip_slot is null then
    select count(*)::int, min(s.equip_slot) into v_n, v_k from public.hr_item_slots s where s.item_id = v_p.base;
    if v_n <> 1 then
      return public.hr_note_rejection('piece_wear', p_slot, jsonb_build_object('ok', false, 'error', 'equip_slot_needed',
        'slots', (select coalesce(jsonb_agg(s.equip_slot order by s.equip_slot), '[]'::jsonb) from public.hr_item_slots s where s.item_id = v_p.base)));
    end if;
  else
    v_k := p_equip_slot;
  end if;
  v_a := public.hr_apply(v_uid, p_slot, v_st.version, p_idem, jsonb_build_object(
           'equip', jsonb_build_object(v_k, jsonb_build_object('piece', v_p.id)),
           'journal', jsonb_build_object('kind', 'equip', 'intent', v_verb,
                                         'meta', jsonb_build_object('reason', 'piece_wear', 'piece', v_p.id, 'base', v_p.base, 'rarity', v_p.rarity,
                                                                    'equip_slot', v_k))));
  if coalesce(v_a->>'ok', 'false') <> 'true' then return public.hr_note_rejection('piece_wear', p_slot, v_a || jsonb_build_object('ok', false)); end if;
  return v_a;   -- hr_apply's envelope (rule 11): the piece worn, the old unit back where it belongs
end $function$;
