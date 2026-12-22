-- 1420-tally-lesson-free.sql: TAMSIN'S LESSON TAKES NONE OF THE DAY'S PAYS (playtest loop 11, 2026-12-20).
-- A new player's 420 gold rat task used one of the day's three pays, so the biggest of the three tasks they took next waited eight hours.
-- §1 hero_tally_claims.ordinal may be 0: the one pay a hero ever gets that the day's count leaves out. (hero, day, ordinal) stays unique.
-- §2 hr_tally_claim (1203's body, RESTATED WHOLE): the board's first task pays at ordinal 0 the first time, and at the day's next after.
-- §3 hr_tally_section (2027-02-10-settle-plan-cache's body, RESTATED WHOLE): paid_today leaves ordinal 0 out.
-- MONEY: one more pay a hero, once ever (about 420 gold and a helmet the hero was paid before too): nothing a player can repeat.

alter table public.hero_tally_claims drop constraint if exists hero_tally_claims_ordinal_check;
alter table public.hero_tally_claims add constraint hero_tally_claims_ordinal_check check (ordinal between 0 and 3);
comment on table public.hero_tally_claims is
  '2026-12-23-tally-tasks.sql: APPEND-ONLY, one row per tally paid: (hero, UTC day, ordinal 1..3) is unique, which IS the '
  'per-day cap; ordinal 0 is the first pay for her lesson task, once a hero (1420-tally-lesson-free.sql). Written ONLY by '
  'hr_tally_claim; an UPDATE is refused (hr_tally_claims_immutable).';

create or replace function public.hr_tally_claim(p_user uuid, p_slot integer, p_session uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  v_cfg public.hr_tally_config%rowtype;
  v_day date := (now() at time zone 'UTC')::date;
  v_n int; v_r record; v_pick jsonb; v_id uuid; v_cap int; v_stacks int; v_purse bigint;
  v_paid jsonb := '[]'::jsonb; v_why text;
  v_o record; v_released jsonb := '[]'::jsonb; v_freed boolean := false; v_lesson text; v_free boolean;
begin
  -- TALLY (2026-12-23-tally-tasks.sql)
  -- TALLY-OUTGROWN (1133-tally-outgrown.sql): an open task on a ground the hero has outgrown (the door's rule, hr_tally_outgrown) is let go
  -- here, journalled (tally_release:<task>) and said (`released`); a finished one there is still paid, a kept one not taken again.
  -- TALLY-OWN-TAKE (1203-tally-own-take.sql; game-designer 2026-12-11): a place this pay or let-go frees (a task paid and not kept, or
  -- let go) goes to the hero's standing takes (hr_tally_own_land) once every kept task is taken again in its own place: Repeat goes
  -- first. A paid task's own standing take is spent with it, so the freed place never takes the same task again.
  -- TALLY-LESSON (1420-tally-lesson-free.sql): the board's first task (the lowest ord: the Cellar's rats, every hero's lesson) takes none of
  -- the day's pays the first time this hero is ever paid for it. Its claim is ordinal 0, which the day's count leaves out.
  select * into v_cfg from public.hr_tally_config where only_row;
  select q.task_id into v_lesson from public.hr_tally_tasks q order by q.ord limit 1;
  if not found then return jsonb_build_object('paid', v_paid, 'wait', 'catalogue_missing'); end if;
  for v_o in select t.place, t.task_id, t.kills, t.target, c.hunt_id
               from public.hero_tally_tasks t join public.hr_tally_tasks c on c.task_id = t.task_id
              where t.user_id = p_user and t.slot = p_slot and t.done_at is null
                and exists (select 1 from public.hr_hunt_grounds g where g.hunt_id = c.hunt_id and g.ends_at_level is not null)
              order by t.place for update of t loop
    continue when not public.hr_tally_outgrown(p_user, p_slot, v_o.hunt_id);
    delete from public.hero_tally_tasks where user_id = p_user and slot = p_slot and place = v_o.place;
    v_freed := true;
    perform public.hr_tally_journal(p_user, p_slot, 'tally_release:' || v_o.task_id, jsonb_build_object('task', v_o.task_id, 'hunt', v_o.hunt_id,
      'kills', v_o.kills, 'target', v_o.target, 'why', 'outgrown'));
    v_released := v_released || jsonb_build_array(jsonb_build_object('task', v_o.task_id, 'hunt', v_o.hunt_id, 'kills', v_o.kills, 'target', v_o.target));
  end loop;
  select count(*) into v_n from public.hero_tally_claims k where k.user_id = p_user and k.slot = p_slot and k.day = v_day and k.ordinal > 0;
  select ps.bank_cap into v_cap from public.player_state ps where ps.user_id = p_user and ps.slot = p_slot;
  -- TALLY-TERMS (1131-tally-terms-at-take.sql; Security E-3): the gold is the held task's, frozen at its take
  for v_r in select t.place, t.task_id, t.kills, t.keep, c.hunt_id, t.gold, c.target as now_target
               from public.hero_tally_tasks t join public.hr_tally_tasks c on c.task_id = t.task_id
              where t.user_id = p_user and t.slot = p_slot and t.done_at is not null
              order by t.done_at, t.place for update of t loop
    v_free := v_r.task_id = v_lesson and not exists (select 1 from public.hero_tally_claims k
                where k.user_id = p_user and k.slot = p_slot and k.task_id = v_lesson);
    if not v_free and v_n >= v_cfg.paid_per_day then v_why := 'cap'; continue; end if;
    v_pick := public.hr_tally_held_pick(p_user, p_slot, v_r.task_id);   -- TALLY-TERMS (1131): a material is the take's
    if v_pick is null then v_why := coalesce(v_why, 'catalogue_missing'); continue; end if;
    -- THE BAG: a new stack needs room (a stack already held always takes more).
    if not exists (select 1 from public.player_inventory i where i.user_id = p_user and i.slot = p_slot and i.item_id = v_pick->>'item') then
      select count(*) into v_stacks from (select 1 from public.player_inventory i where i.user_id = p_user and i.slot = p_slot
                                            limit coalesce(v_cap, 0) + 1) s;
      if v_stacks >= coalesce(v_cap, 0) then
        update public.hero_tally_tasks set wait = 'bag_full' where user_id = p_user and slot = p_slot and place = v_r.place;
        v_why := 'bag_full';
        continue;
      end if;
    end if;
    if not v_free then v_n := v_n + 1; end if;
    insert into public.hero_tally_claims (user_id, slot, day, ordinal, task_id, hunt_id, kills, gold, pick, item_id, qty, session_id)
      values (p_user, p_slot, v_day, case when v_free then 0 else v_n end, v_r.task_id, v_r.hunt_id, v_r.kills, v_r.gold, v_pick->>'pick', v_pick->>'item',
              (v_pick->>'qty')::int, p_session)
      returning id into v_id;
    if v_pick->>'pick' = 'piece' then
      insert into public.hero_tally_given (user_id, slot, item_id, task_id, claim_id) values (p_user, p_slot, v_pick->>'item', v_r.task_id, v_id);
    end if;
    insert into public.player_inventory as pi (user_id, slot, item_id, qty) values (p_user, p_slot, v_pick->>'item', (v_pick->>'qty')::int)
      on conflict (user_id, slot, item_id) do update set qty = pi.qty + excluded.qty;
    v_purse := public.hr_purse_move(p_user, v_r.gold, 0);
    insert into public.player_ledger (user_id, slot, kind, intent, item_id, qty, gold, gold_in, qty_in, meta, session_id, purse, gold_kind)
      values (p_user, p_slot, 'hunt', 'tally_pay:' || v_r.task_id, v_pick->>'item', (v_pick->>'qty')::int, v_r.gold, v_r.gold,
              (v_pick->>'qty')::int,
              jsonb_build_object('reason', 'tally', 'claim', v_id, 'task', v_r.task_id, 'hunt', v_r.hunt_id, 'kills', v_r.kills,
                                 'pick', v_pick->>'pick', 'day', v_day, 'ordinal', case when v_free then 0 else v_n end, 'kept', v_r.keep),
              p_session, v_purse, 'tally');
    -- TALLY-OUTGROWN: a kept task is taken again only on a ground the hero has not outgrown
    if v_r.keep and not public.hr_tally_outgrown(p_user, p_slot, v_r.hunt_id) then
      update public.hero_tally_tasks set kills = 0, target = v_r.now_target, taken_at = now(), done_at = null, wait = null
       where user_id = p_user and slot = p_slot and place = v_r.place;
    else
      delete from public.hero_tally_tasks where user_id = p_user and slot = p_slot and place = v_r.place;
      delete from public.hero_tally_asks a where a.user_id = p_user and a.slot = p_slot and a.task_id = v_r.task_id and a.from_user = p_user;
      v_freed := true;
    end if;
    v_paid := v_paid || jsonb_build_array(jsonb_build_object('claim', v_id, 'task', v_r.task_id, 'gold', v_r.gold,
                'item', v_pick->>'item', 'qty', (v_pick->>'qty')::int, 'pick', v_pick->>'pick'));
  end loop;
  if v_freed then perform public.hr_tally_own_land(p_user, p_slot); end if;
  -- The hero's envelope version moves with its bag and its tally (the client keeps the newest it has read).
  if jsonb_array_length(v_paid) > 0 or jsonb_array_length(v_released) > 0 then
    update public.player_state set version = version + 1, updated_at = now() where user_id = p_user and slot = p_slot;
  end if;
  return jsonb_build_object('paid', v_paid, 'wait', v_why)
      || case when jsonb_array_length(v_released) > 0 then jsonb_build_object('released', v_released) else '{}'::jsonb end;
end $fn$;

create or replace function public.hr_tally_section(p_user uuid, p_slot integer)
 returns jsonb
 language plpgsql
 stable
 security definer
 parallel unsafe
 cost 100
 set search_path = public, pg_catalog
as $plc$
-- PLAN-CACHE (2027-02-10-settle-plan-cache.generated.sql): the SQL body below, verbatim, planned once per backend.
#variable_conflict use_column
begin
  return (select hr_q.v from (

  -- TALLY (2026-12-23-tally-tasks.sql)
  -- TALLY-LESSON (1420-tally-lesson-free.sql): the day's count leaves out ordinal 0, a hero's first pay for her lesson task
  select jsonb_build_object(
    'held', coalesce((select jsonb_agg(jsonb_build_object('place', t.place, 'task', t.task_id, 'hunt', c.hunt_id,
                        'monster', c.monster_id, 'kills', t.kills, 'target', t.target, 'keep', t.keep,
                        'done', t.done_at is not null, 'done_at', t.done_at, 'wait', t.wait) order by t.place)
                        from public.hero_tally_tasks t join public.hr_tally_tasks c on c.task_id = t.task_id
                       where t.user_id = p_user and t.slot = p_slot), '[]'::jsonb),
    'paid_today', (select count(*) from public.hero_tally_claims k
                    where k.user_id = p_user and k.slot = p_slot and k.day = (now() at time zone 'UTC')::date and k.ordinal > 0),
    'per_day', cfg.paid_per_day,
    'held_max', cfg.held_max,
    'weight', (select h.weight from public.hero_tally h where h.user_id = p_user and h.slot = p_slot),
    'order', to_jsonb(coalesce((select nullif(h.slot_order, '{}'::text[]) from public.hero_tally h
                                 where h.user_id = p_user and h.slot = p_slot), cfg.slot_order)),
    'recent', coalesce((select jsonb_agg(jsonb_build_object('claim', k.id, 'at', k.at, 'task', k.task_id, 'gold', k.gold,
                          'item', k.item_id, 'qty', k.qty, 'pick', k.pick) order by k.at desc)
                          from (select * from public.hero_tally_claims k
                                 where k.user_id = p_user and k.slot = p_slot and k.at > now() - interval '24 hours'
                                 order by k.at desc limit 3) k), '[]'::jsonb),
    'day_ends_at', date_trunc('day', now() at time zone 'UTC') at time zone 'UTC' + interval '1 day')
    from public.hr_tally_config cfg where cfg.only_row
  ) as hr_q(v) limit 1);
end
$plc$;

revoke all on function public.hr_tally_claim(uuid, integer, uuid) from public, anon, authenticated, service_role;
revoke all on function public.hr_tally_section(uuid, integer) from public, anon, authenticated, service_role;

-- ── §4 SELF-CHECK, rolled back ──
do $chk$
declare v_u uuid := gen_random_uuid(); v jsonb; v_l text; v_next text;
begin
  select task_id into v_l from public.hr_tally_tasks order by ord limit 1;
  select task_id into v_next from public.hr_tally_tasks order by ord offset 1 limit 1;
  begin
    insert into auth.users (id) values (v_u);
    insert into public.player_state (user_id, slot) values (v_u, 0);
    insert into public.hero_tally (user_id, slot, weight) values (v_u, 0, 'light');
    insert into public.hero_tally_tasks (user_id, slot, place, task_id, target, kills, done_at) values (v_u, 0, 1, v_l, 1, 1, now()), (v_u, 0, 2, v_next, 1, 1, now());
    v := public.hr_tally_claim(v_u, 0, null);
    if jsonb_array_length(v->'paid') <> 2 then raise exception 'CHECK: the lesson and the next task paid %', v; end if;
    if (public.hr_tally_section(v_u, 0)->>'paid_today')::int <> 1 then
      raise exception 'CHECK: the lesson took one of the day''s pays (%)', public.hr_tally_section(v_u, 0)->'paid_today'; end if;
    insert into public.hero_tally_tasks (user_id, slot, place, task_id, target, kills, done_at) values (v_u, 0, 1, v_l, 1, 1, now());
    perform public.hr_tally_claim(v_u, 0, null);
    if (public.hr_tally_section(v_u, 0)->>'paid_today')::int <> 2 then raise exception 'CHECK: a second lesson was free too'; end if;
    raise exception 'ROLLBACK-OK';
  exception when others then
    if sqlerrm <> 'ROLLBACK-OK' then raise; end if;
  end;
  perform public.hr_assert_grant_hygiene(true);
end $chk$;
