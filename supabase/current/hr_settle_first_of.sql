-- supabase/current/hr_settle_first_of.sql: hr_settle_first_of AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_settle_first_of

CREATE OR REPLACE FUNCTION public.hr_settle_first_of(p_user uuid, p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  -- Mirrors c_settle_first_ms in 2026-09-09-combat-xp-settle-first.sql and
  -- COMBAT_XP_SETTLE_FIRST_MS in src/core/combat-xp-cap.js; pinned by
  -- tests/settle-before-mutate.mjs. One threshold for "the window is open".
  c_settle_first_ms constant bigint := 180000;
  -- The engine's PAYABLE_KINDS (supabase/functions/hr-accrue/accrual.js).
  -- PAYABLE-WITHOUT-GATHER (1084-payable-without-gather.sql): gather left PAYABLE_KINDS with the bench cut.
  c_payable constant text[] := array['combat', 'artisan'];
  -- Mirrors PARTY_CHANNEL_PAYS in supabase/functions/hr-accrue/party-fence.js.
  -- False while hr_party_tick_settle is SHADOW; flipped only with S5.
  c_party_channel_pays constant boolean := false;
  v_slot int := coalesce(p_slot, 0);
  v_kind text;
  v_acc  timestamptz;
  v_unsettled bigint;
begin
  select ps.active_kind, ps.accrued_to into v_kind, v_acc
    from public.player_state ps where ps.user_id = p_user and ps.slot = v_slot;
  if not found or v_acc is null or not (coalesce(v_kind, 'idle') = any (c_payable)) then
    return null;
  end if;
  v_unsettled := floor(extract(epoch from (now() - v_acc)) * 1000)::bigint;
  if v_unsettled <= c_settle_first_ms then return null; end if;
  if public.hr_partied(p_user, v_slot) then
    if c_party_channel_pays then return null; end if;
    return jsonb_build_object('ok', false, 'error', 'party_hunt_running',
      'unsettled_ms', v_unsettled, 'threshold_ms', c_settle_first_ms, 'slot', v_slot);
  end if;
  return jsonb_build_object('ok', false, 'error', 'settle_first',
    'unsettled_ms', v_unsettled, 'threshold_ms', c_settle_first_ms, 'slot', v_slot);
end $function$;
