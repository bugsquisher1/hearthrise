-- supabase/current/hr_talent_build_use.sql: hr_talent_build_use AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_talent_build_use

CREATE OR REPLACE FUNCTION public.hr_talent_build_use(p_slot integer, p_id integer, p_price bigint, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_uid uuid := auth.uid(); v_r jsonb; v_verb text; s jsonb; b public.hero_talent_builds%rowtype; v_q jsonb; v_why text; v_lost text[]; v_new int; v_w text; v_free text;
begin
  -- TALENT-ROADS (1946-talent-roads.sql): the hero wears a saved build, in town, at the server's quote (hr_talent_use_quote). What it wore is
  -- kept as a saved build first, so no build is lost by going to another.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection('talent_use', p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection('talent_use', p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_id is null or p_price is null or p_price < 0 or p_price > 1000000000000000 then return public.hr_note_rejection('talent_use', p_slot, jsonb_build_object('ok', false, 'error', 'bad_intent')); end if;
  if not coalesce((select live from public.hr_talent_config where id), false) then return public.hr_note_rejection('talent_use', p_slot, jsonb_build_object('ok', false, 'error', 'talents_closed')); end if;
  -- (a paid one counts with the day's paid resets: hr_talent_reset_quote reads this prefix)
  v_verb := case when p_price = 0 then 'talent_use:' || p_id else 'talent_reset:paid:' || p_price || ':build:' || p_id end;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection('talent_use', p_slot, v_r); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_r := public.hr_settle_first_noted('talent_use', v_uid, p_slot);
  if v_r is not null then return v_r; end if;
  perform public.hr_hunt_lock(v_uid, p_slot);
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection('talent_use', p_slot, v_r); end if;
  v_r := public.hr_hunt_open_refusal('talent_use', v_uid, p_slot);
  if v_r is not null then return v_r; end if;
  s := public.hr_talent_now(v_uid, p_slot);
  if s is null then return public.hr_note_rejection('talent_use', p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  select * into b from public.hero_talent_builds x where x.user_id = v_uid and x.slot = p_slot and x.id = p_id for update;
  if not found then return public.hr_note_rejection('talent_use', p_slot, jsonb_build_object('ok', false, 'error', 'no_build')); end if;
  if p_id = (s->>'active')::int then return public.hr_note_rejection('talent_use', p_slot, jsonb_build_object('ok', false, 'error', 'build_active')); end if;
  if not b.used then
    v_why := public.hr_talent_problem(b.build, b.hearth, (s->>'level')::int);
    if v_why is not null then return public.hr_note_rejection('talent_use', p_slot, jsonb_build_object('ok', false, 'error', v_why)); end if;
  end if;
  v_q := public.hr_talent_use_quote(v_uid, p_slot, b.weapon, public.hr_talent_use_free(b.used, b.learned, b.build, b.hearth, (s->>'level')::int));
  if v_q is null then return public.hr_note_rejection('talent_use', p_slot, jsonb_build_object('ok', false, 'error', 'catalogue_missing')); end if;
  if not (v_q->>'available')::boolean then return public.hr_note_rejection('talent_use', p_slot, jsonb_build_object('ok', false, 'error', v_q->>'why', 'talent_reset', v_q)); end if;
  if (v_q->>'price')::bigint <> p_price then return public.hr_note_rejection('talent_use', p_slot, jsonb_build_object('ok', false, 'error', 'quote_changed', 'talent_reset', v_q)); end if;
  v_free := v_q->>'free';
  -- what this replaces: the weapon type's Roads, and the Hearth beside the build worn now (none saved: the weapon in hand's)
  v_lost := array(select distinct w from unnest(array[b.weapon, coalesce((select x.weapon from public.hero_talent_builds x where x.user_id = v_uid and x.slot = p_slot and x.id = (s->>'active')::int), s->>'hand')]) w where w is not null);
  -- SAVED-BUILDS-ONCE (1998-saved-builds-once.sql): the Roads it goes to, all in the build it puts on, are no loss; the build it leaves keeps the Hearth
  if exists (select 1 from public.hero_talent_builds x where x.user_id = v_uid and x.slot = p_slot and x.id = (s->>'active')::int and x.weapon <> b.weapon
              and coalesce(public.hr_talent_spent(s->'weapons'->x.weapon), 0) > 0)
     and public.hr_talent_grown(s->'weapons'->b.weapon->'steps', b.build->'steps') and public.hr_talent_grown(s->'weapons'->b.weapon->'bonus', b.build->'bonus')
     and coalesce(b.build->'picks', '{}'::jsonb) @> coalesce(s->'weapons'->b.weapon->'picks', '{}'::jsonb)
     and coalesce(b.build->'both', '[]'::jsonb) @> coalesce(s->'weapons'->b.weapon->'both', '[]'::jsonb) then
    v_lost := array_remove(v_lost, b.weapon);
  end if;
  select count(*) into v_new from unnest(v_lost) w where public.hr_talent_keep(v_uid, p_slot, s, w, null, p_id, false) = 0;
  if v_new > 0 and v_new + (select count(*) from public.hero_talent_builds x where x.user_id = v_uid and x.slot = p_slot) > (select saved_builds_max from public.hr_talent_config where id) then
    return public.hr_note_rejection('talent_use', p_slot, jsonb_build_object('ok', false, 'error', 'too_many_builds')); end if;
  if v_free is null or v_free in ('first', 'premium') then
    v_r := public.hr_talent_charge(v_uid, p_slot, p_idem, v_verb, v_q, 'talent_build');
    if v_r is not null then return public.hr_note_rejection('talent_use', p_slot, v_r); end if;
  end if;
  foreach v_w in array v_lost loop perform public.hr_talent_keep(v_uid, p_slot, s, v_w, null, p_id, true); end loop;
  -- WORN, NOT FINISHED: a build with points left keeps no free return (hr_talent_keep gives it back when the last point goes in), so its unspent points are
  -- chosen again for nothing once at most, whatever it was: planned, outgrown or a copy
  update public.hero_talent_builds x set used = public.hr_talent_unspent(x.build, x.hearth, (s->>'level')::int, true) = 0 and not public.hr_talent_copied(v_uid, p_slot, p_id, x.weapon, x.build, x.hearth), learned = true where x.user_id = v_uid and x.slot = p_slot and x.id = p_id;
  perform public.hr_talent_put(v_uid, p_slot, s || jsonb_build_object('weapons', (s->'weapons') || jsonb_build_object(b.weapon, b.build), 'hearth', b.hearth, 'active', p_id,
    'made', case when v_free = 'new' then (s->'made') || jsonb_build_object(b.weapon, coalesce((s->'made'->>b.weapon)::int, 0) + 1) else s->'made' end));
  -- with auto-spend on, the points it has gathered since are placed at once
  s := public.hr_talent_now(v_uid, p_slot);
  if (s->>'placed')::int > 0 then perform public.hr_talent_put(v_uid, p_slot, s); end if;
  insert into public.hero_talent_log (user_id, slot, verb, node, n, level, meta)
    values (v_uid, p_slot, 'build_use', b.weapon, p_id, (s->>'level')::int, jsonb_build_object('price', p_price, 'free', v_free));
  v_r := jsonb_build_object('ok', true, 'gold', -p_price, 'free', v_free, 'builds', public.hr_talent_builds_of(v_uid, p_slot), 'talents', public.hr_talents_view(v_uid, p_slot));
  if p_price = 0 then
    insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
      values (v_uid, p_idem, p_slot, v_verb, v_r - 'builds', now()) on conflict (user_id, intent_id) do nothing;
  end if;
  return v_r || jsonb_build_object('envelope', public.hr_state_of(v_uid, p_slot));
end $function$;
