-- supabase/current/hr_company_wear_apply.sql: hr_company_wear_apply AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_company_wear_apply

CREATE OR REPLACE FUNCTION public.hr_company_wear_apply(p_uid uuid, p_slots integer[], p_lines jsonb, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
-- COMPANY-START (1051-company-start.sql): the lines are the engine's pick (src/core/upgrade-pick.js companyWearLines over hr_state_of);
-- every invariant is this body's: own heroes, in town and idle, each delta through hr_apply's equip gate, passes through Storage.
declare
  c_verb  constant text := 'company_wear';
  v_r     jsonb;
  v_slot  int;
  v_s     public.hunt_sessions%rowtype;
  v_kind  text;
  v_free  int[] := '{}'::int[];
  v_order int[];
  v_lines jsonb;
  v_x     jsonb;
  v_cap   int;
  v_ver   bigint;
  v_delta jsonb;
  v_out   jsonb := '[]'::jsonb;
begin
  if p_uid is null or p_idem is null or p_slots is null or not public.hr_carry_on_scope_ok(p_slots) or not public.hr_carry_on_wear_ok(p_lines) then
    return jsonb_build_object('ok', false, 'error', 'bad_intent'); end if;
  if exists (select 1 from jsonb_array_elements(coalesce(p_lines, '[]'::jsonb)) w
              where not ((w->>'slot')::int = any (p_slots)) or (w ? 'from' and not ((w->>'from')::int = any (p_slots)))) then
    return jsonb_build_object('ok', false, 'error', 'bad_intent'); end if;
  v_r := public.hr_intent_replay(p_uid, null, p_idem, c_verb);
  if v_r is not null then return v_r; end if;
  select array_agg(x order by x) into v_order from unnest(p_slots) x;
  -- THE LOCKS: each named hero (slot order, the order of every hero verb), then the account's Storage (hr_bank_move's key).
  foreach v_slot in array v_order loop
    v_s := public.hr_hunt_lock(p_uid, v_slot);
    select ps.active_kind into v_kind from public.player_state ps where ps.user_id = p_uid and ps.slot = v_slot;
    -- IN TOWN AND IDLE: a hunt runs on the kit it entered with (D-2 rule 7), and an equip stamps accrued_to (hr_apply), so a running
    -- job's unpaid window would be confiscated: such a hero is named, never dressed.
    -- IN-TOWN (2730-training-in-town.sql): a training hero is dressed too (its pay is the time, whatever it wears)
    if (v_kind = 'idle' and v_s.id is null) or (v_s.id is not null and not public.hr_hunt_away(v_s.hunt_id)) then v_free := v_free || v_slot; end if;
  end loop;
  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || p_uid::text, 0));
  v_r := public.hr_intent_replay(p_uid, null, p_idem, c_verb);
  if v_r is not null then return v_r; end if;
  foreach v_slot in array v_order loop
    select jsonb_agg(w) into v_lines from jsonb_array_elements(coalesce(p_lines, '[]'::jsonb)) w where (w->>'slot')::int = v_slot;
    continue when v_lines is null;
    if not (v_slot = any (v_free)) then
      v_out := v_out || jsonb_build_array(jsonb_build_object('slot', v_slot, 'why',
        case when exists (select 1 from public.player_state ps where ps.user_id = p_uid and ps.slot = v_slot) then 'busy' else 'no_character' end));
      continue;
    end if;
    begin
      v_delta := '{}'::jsonb;
      for v_x in select w from jsonb_array_elements(v_lines) w loop
        if v_x ? 'from' then
          -- A PASS ACROSS THE COMPANY (D-2 rule 4): from one idle own hero's bag, through the account's Storage, to this one's.
          if not ((v_x->>'from')::int = any (v_free)) then raise exception using errcode = 'HRC72', message = 'wear_from_busy'; end if;
          select ps.bank_cap into v_cap from public.player_state ps where ps.user_id = p_uid and ps.slot = (v_x->>'from')::int;
          if public.hr_bank_move_stack(p_uid, (v_x->>'from')::int, v_x->>'item', 1, 'deposit', v_cap) is not null then
            raise exception using errcode = 'HRC72', message = 'wear_pass_refused'; end if;
          select ps.bank_cap into v_cap from public.player_state ps where ps.user_id = p_uid and ps.slot = v_slot;
          if public.hr_bank_move_stack(p_uid, v_slot, v_x->>'item', 1, 'withdraw', v_cap) is not null then
            raise exception using errcode = 'HRC72', message = 'wear_pass_refused'; end if;
          update public.player_state set version = version + 1, updated_at = now() where user_id = p_uid and slot = (v_x->>'from')::int;
        end if;
        v_delta := v_delta || jsonb_build_object(v_x->>'equip_slot', v_x->>'item');
      end loop;
      select version into v_ver from public.player_state where user_id = p_uid and slot = v_slot;
      v_r := public.hr_apply(p_uid, v_slot, v_ver, md5(p_idem::text || ':company_wear:' || v_slot)::uuid,
               jsonb_build_object('equip', v_delta, 'journal', jsonb_build_object('kind', 'equip', 'intent', c_verb)));
      if coalesce(v_r->>'ok', '') <> 'true' then raise exception using errcode = 'HRC72', message = coalesce(v_r->>'error', 'refused'); end if;
      v_out := v_out || jsonb_build_array(jsonb_build_object('slot', v_slot, 'wore', v_delta));
    exception when sqlstate 'HRC72' then
      v_out := v_out || jsonb_build_array(jsonb_build_object('slot', v_slot, 'refused', sqlerrm));
    end;
  end loop;
  v_r := jsonb_build_object('ok', true, 'heroes', v_out);
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (p_uid, p_idem, v_order[1], c_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  -- THE ENVELOPES (rule 11): every named hero as the wear left it; the receipt carries none.
  return v_r || jsonb_build_object('envelopes', coalesce((select jsonb_object_agg(x::text, public.hr_state_of(p_uid, x))
    from unnest(v_order) x where exists (select 1 from public.player_state ps where ps.user_id = p_uid and ps.slot = x)), '{}'::jsonb));
end $function$;
