-- supabase/current/hr_load.sql: hr_load AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_load

CREATE OR REPLACE FUNCTION public.hr_load(p_slot integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_uid uuid := auth.uid();
begin
  -- CLOSED MODE (2026-10-22-closed-mode-ungated-rpcs.sql, Security R3): this RPC
  -- never calls hr_rpc_gate, so it refuses a non-admitted caller itself.
  -- PLAY-CAP (2027-01-19-play-cap.sql): it notes the network the account plays from (hr_play_net_note).
  perform public.hr_access_check();
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_rate_ok(v_uid, 'load', 180, interval '1 minute') then
    -- (C2) A read path; three loads a second sustained is a poller. (S6) Sampled.
    if public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'load') - 180) > 0 then
      perform public.hr_record_rejection(v_uid, coalesce(p_slot, 0), 'load', 'rate_limited',
        jsonb_build_object('limit', 180, 'per', '1 minute'),
        public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'load') - 180));
    end if;
    return jsonb_build_object('ok', false, 'error', 'rate_limited');
  end if;
  -- THE NETWORK THIS ACCOUNT PLAYS FROM (2027-01-19-play-cap.sql): a salted hash of this request's address, stored
  -- when it changed (never the address), for the per-network play cap of a start that is not this account's own
  -- call (a town activity the engine starts, a party leader's Start).
  perform public.hr_play_net_note(v_uid);
  -- AN EMPTY SLOT STILL NAMES THE ACCOUNT'S FACTS (2027-01-20-tutorial-facts.sql): the owned slots and the
  -- play-at-once limit, so the characters screen of an account with no hero shows its real numbers.
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = coalesce(p_slot, 0)) then
    return jsonb_build_object('ok', false, 'error', 'no_character', 'slot', coalesce(p_slot, 0),
      'hero_slots', public.hr_hero_slots_of(v_uid), 'account', public.hr_account_view(v_uid, coalesce(p_slot, 0)));
  end if;
  -- A CHARACTER ENTERS THE WORLD ONLY WITH A CLAIMED NAME (2026-11-02-hero-creation.sql):
  -- the answer still names the owned slots and the account limit, which the roster reads.
  if not exists (select 1 from public.character_names where user_id = v_uid and slot = coalesce(p_slot, 0)) then
    return jsonb_build_object('ok', false, 'error', 'needs_name', 'slot', coalesce(p_slot, 0),
      'hero_slots', public.hr_hero_slots_of(v_uid), 'account', public.hr_account_view(v_uid, coalesce(p_slot, 0)));
  end if;
  perform public.hr_party_told_read(v_uid, array[coalesce(p_slot, 0)]);   -- TOLD-FIRST (1912-party-told-before-bold.sql): its page has the lines it was told
  return public.hr_state_of(v_uid, coalesce(p_slot, 0));
end $function$;
