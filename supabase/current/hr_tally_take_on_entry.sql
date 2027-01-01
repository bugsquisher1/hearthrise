-- supabase/current/hr_tally_take_on_entry.sql: hr_tally_take_on_entry AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_tally_take_on_entry

CREATE OR REPLACE FUNCTION public.hr_tally_take_on_entry(p_uid uuid, p_slot integer, p_hunt text)
 RETURNS text
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare v_t public.hr_tally_tasks%rowtype; v_cfg public.hr_tally_config%rowtype; v_place int; v_w text; v_verb text;
        v_suits boolean := false;
begin
  -- COMPANY-START (1051-company-start.sql): the ground's first task taken as the hero enters it (GR-78), best effort.
  -- TALLY-OWN-TAKE (1203-tally-own-take.sql; game-designer 2026-12-11, "the server picks the weight"): no weight chosen is no stop: the
  -- one that suits (hr_tally_weight_suits: the most worn, else the role's) is KEPT and journalled (weight_set 'suits'); the hero's
  -- standing take of the task, if any, is spent with it (as hr_tally_take spends a card), so a later freed place never takes it again.
  -- TALLY-DAILY (1555-tally-daily-board.sql): the first of the ground's tasks her board posts today.
  select t.* into v_t from public.hr_tally_tasks t join public.hr_tally_today(p_uid) d on d.task_id = t.task_id and d.posted
   where t.hunt_id = p_hunt and not t.party
     and t.hunt_id <> 'mill_cellar'  -- NO-CELLAR-TASK (3024): the first walk teaches one thing at a time; Tamsin is met in town
   order by t.ord, t.task_id limit 1;
  if not found then return null; end if;
  if exists (select 1 from public.hero_tally_tasks x where x.user_id = p_uid and x.slot = p_slot and x.task_id = v_t.task_id) then return null; end if;
  select h.weight into v_w from public.hero_tally h where h.user_id = p_uid and h.slot = p_slot;
  if v_w is null then v_w := public.hr_tally_weight_suits(p_uid, p_slot); v_suits := v_w is not null; end if;
  if v_w is null then return null; end if;
  select * into v_cfg from public.hr_tally_config where only_row;
  select min(g) into v_place from generate_series(1, v_cfg.held_max) g
   where not exists (select 1 from public.hero_tally_tasks x where x.user_id = p_uid and x.slot = p_slot and x.place = g);
  if v_place is null then return null; end if;
  if v_suits then
    insert into public.hero_tally as h (user_id, slot, weight) values (p_uid, p_slot, v_w)
      on conflict (user_id, slot) do update set weight = excluded.weight, updated_at = now();
  end if;
  v_verb := 'tally_accept:' || v_t.task_id;
  insert into public.hero_tally_tasks (user_id, slot, place, task_id, target) values (p_uid, p_slot, v_place, v_t.task_id, v_t.target);
  perform public.hr_tally_journal(p_uid, p_slot, v_verb, jsonb_build_object('task', v_t.task_id, 'place', v_place, 'target', v_t.target,
    'weight', v_w, 'on_entry', true) || case when v_suits then jsonb_build_object('weight_set', 'suits') else '{}'::jsonb end);
  delete from public.hero_tally_asks a where a.user_id = p_uid and a.slot = p_slot and a.task_id = v_t.task_id;
  return v_t.task_id;
end $function$;
