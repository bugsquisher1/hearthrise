-- supabase/current/hr_flame_stoke_set.sql: hr_flame_stoke_set AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_flame_stoke_set

CREATE OR REPLACE FUNCTION public.hr_flame_stoke_set(p_rule jsonb, p_slot integer, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare c_verb constant text := 'flame_stoke'; v_uid uuid := auth.uid(); v_rule jsonb; v_r jsonb; v_s uuid;
begin
  -- INNER-FLAME (1063-flame-temper.sql): the company's stoke rule, clamped to the catalogue.
  -- LEVER-SWEEP (1130-lever-sweep.sql; Security 2026-12-04 C-4): ONE KEY, ONE RULE: the key replays its stored answer, before the gate and
  -- again under the account's flame lock (a second press that waited on it), and is recorded; a late retry never overwrites a newer rule.
  -- C-2: every commit of the account's hunts reads the rule (hr_flame_settle), so it changes while none of the account's heroes hunts.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_flag_on('inner_flame') then return jsonb_build_object('ok', false, 'error', 'not_open'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 or not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, c_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  v_rule := public.hr_flame_stoke_clamp(p_rule);
  if v_rule is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_rule')); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  insert into public.company_flame (user_id) values (v_uid) on conflict (user_id) do nothing;
  perform 1 from public.company_flame where user_id = v_uid for update;
  -- SPARE-BONES (3186-hearth-spare-bones.sql): a rule sent without burn_bones or keep_bones keeps the stored ones
  select public.hr_flame_stoke_clamp(coalesce((select jsonb_object_agg(k.key, k.value) from jsonb_each(c.stoke) k
                                                where k.key in ('burn_bones', 'keep_bones')), '{}'::jsonb) || p_rule) into v_rule
    from public.company_flame c where c.user_id = v_uid;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, c_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  select s.id into v_s from public.hunt_sessions s where s.user_id = v_uid and s.ended_at is null
     and public.hr_hunt_away(s.hunt_id)   -- IN-TOWN (2730-training-in-town.sql)
   order by s.slot limit 1;
  if v_s is not null then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'hunt_open', 'session', v_s)); end if;
  update public.company_flame set stoke = v_rule, updated_at = now() where user_id = v_uid;
  v_r := jsonb_build_object('ok', true, 'stoke', v_rule);
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, c_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  -- the answer carries the hero as the rule left it (rule 11); the stored receipt a retry answers carries none
  return v_r || jsonb_build_object('envelope', public.hr_state_of(v_uid, p_slot));
end $function$;
