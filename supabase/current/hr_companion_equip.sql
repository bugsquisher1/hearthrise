-- supabase/current/hr_companion_equip.sql: hr_companion_equip AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_companion_equip

CREATE OR REPLACE FUNCTION public.hr_companion_equip(p_slot integer DEFAULT 0, p_companion text DEFAULT NULL::text, p_unequip boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_uid   uuid := auth.uid();
  v_st    public.player_state%rowtype;
  v_target text;
  -- Mirrors ACCRUE_MIN_MS (60000 ms). Named, for the drift guard.
  c_collect_grace constant interval := interval '60 seconds';
  -- ⚠ THE STARTER, as a NAMED constant (like src/core/perks.js CASTLE_TIER):
  --   src/data/companions.js `fox` has source:'starter' and the client seeds it
  --   equipped by default. It has no purchase unlock row, so it is owned by
  --   grammar, not by a row. A sixth starter would move this one datum.
  c_starter constant text := 'fox';
begin
  -- CLOSED MODE (2026-10-22-closed-mode-ungated-rpcs.sql, Security R3): this RPC
  -- never calls hr_rpc_gate, so it refuses a non-admitted caller itself.
  perform public.hr_access_check();
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;

  -- A rejected call must still consume budget (apply-engine.sql:420). Equipping
  -- is a click a player makes rarely; 30/hour is generous and cheap.
  if not public.hr_rate_ok(v_uid, 'companion_equip', 30, interval '1 hour') then
    if public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'companion_equip') - 30) > 0 then
      perform public.hr_record_rejection(v_uid, coalesce(p_slot, 0), 'companion_equip',
        'rate_limited', jsonb_build_object('limit', 30, 'per', '1 hour'),
        public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'companion_equip') - 30));
    end if;
    return jsonb_build_object('ok', false, 'error', 'rate_limited');
  end if;

  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return jsonb_build_object('ok', false, 'error', 'bad_slot');
  end if;

  -- The target id: NULL when unequipping. A blank string is treated as unequip
  -- rather than a lookup that can never match.
  v_target := case when p_unequip or p_companion is null or p_companion = '' then null
                   else p_companion end;

  -- Serialise against a concurrent accrual on the SAME character — the SAME key
  -- hr_apply / hr_set_auto_eat take (a lock on a different key is not a lock).
  perform pg_advisory_xact_lock(hashtextextended(v_uid::text || ':' || p_slot::text, 0));

  select * into v_st from public.player_state
   where user_id = v_uid and slot = p_slot for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'no_character'); end if;
  -- LEVER-SWEEP (1130-lever-sweep.sql; the C-2 class, found by tests/lever-horizon-sweep.mjs): every settle reads the companion's perk
  -- (hr_perks_of), so it is changed in town only.
  -- IN-TOWN (2730-training-in-town.sql): a hero at the Training Yard or a house dummy is in town (hr_hunt_away)
  if public.hr_hunt_away_of(v_uid, p_slot) is not null then
    return public.hr_hunt_open_refusal('companion_equip', v_uid, p_slot); end if;

  -- ── THE OWNERSHIP GATE — the mint-vector closure ──────────────────────
  -- Equipping requires server-owned ownership: a companion:<id> unlock row
  -- (b410 purchases + any future server acquisition) OR the starter. Unequip
  -- (NULL) is always allowed. A forged id with no row is refused by NAME.
  if v_target is not null and v_target <> c_starter then
    if not exists (
      select 1 from public.player_progress
       where user_id = v_uid and slot = p_slot
         and kind = 'unlock' and period_key = ''
         and key = 'companion:' || v_target and value > 0
    ) then
      perform public.hr_record_rejection(v_uid, p_slot, 'companion_equip', 'not_owned',
        jsonb_build_object('companion', v_target));
      return jsonb_build_object('ok', false, 'error', 'not_owned',
        'detail', jsonb_build_object('companion', v_target));
    end if;
  end if;

  -- The mid-absence refusal — a companion reprices a running accrual, so the
  -- client must collect first, exactly as auto-eat requires.
  if v_st.active_kind <> 'idle' and not public.hr_trains(v_uid, p_slot) and now() - v_st.accrued_to >= c_collect_grace then
    return jsonb_build_object('ok', false, 'error', 'collect_first',
      'detail', jsonb_build_object('accrued_to', v_st.accrued_to,
                                   'unpaid_ms', floor(extract(epoch from (now() - v_st.accrued_to)) * 1000)));
  end if;

  -- No-op guard: equipping the already-equipped id (or unequipping nothing) is
  -- a success that must NOT bump the version — a version bump forces every
  -- in-flight client to re-read for a state that did not change.
  if v_st.companion_equipped is not distinct from v_target then
    return jsonb_build_object('ok', true, 'companion', v_target, 'unchanged', true);
  end if;

  update public.player_state
     set companion_equipped = v_target,
         -- The optimistic-concurrency token: this column prices an absence, so
         -- an in-flight accrual holding the old version must re-read.
         version    = version + 1,
         updated_at = now()
   where user_id = v_uid and slot = p_slot;

  -- Journalled: it changes what a night pays, so "my pet's bonus vanished"
  -- is answerable. ONE ROW PER CALL, rate-limited — a settings change, not a
  -- tick (journal rule 6 is about per-tick logging).
  insert into public.player_ledger (user_id, slot, kind, intent, meta)
    values (v_uid, p_slot, 'admin', 'companion_equip',
            jsonb_build_object('companion', v_target, 'prev', v_st.companion_equipped));

  return jsonb_build_object('ok', true, 'companion', v_target);
end $function$;
