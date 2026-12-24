-- ════════════════════════════════════════════════════════════════════════
-- 2581-steady-after-a-wipe.sql: AFTER A PARTY IS WIPED OUT, ITS HEROES PLAN ON STEADY AGAIN
--
-- Played 2026-12-24: a party died on Bold, Hunts opened with Bold still chosen and Start lit, and one press repeated it.
-- WHAT: the last hero of a hunt dies on Bold with nobody left hunting: every hero that died in it and still plans Bold plans Steady (hero_plans.risk).
--   The next pick is the player's and stays: this runs once, as the hunt ends, and leaves out a hero that entered another hunt since it died. A friend's
--   hero that died in it is moved like the player's own. A death the rest hunt on after, and one that brings the party home by its
--   leader's choice (party_member_died), change nothing. A boss room, the Tower and the Catacombs stand on no Danger step and are left alone.
-- LOCKS: rows of heroes already home are tried, never waited for (skip locked): a pick being saved at that instant wins.
-- EXPLOIT SURFACE: none: no client call, no value, only a safer plan the player can change back. COST: nothing but on a Bold death.
-- REVERSIBLE: drop the trigger.
-- ════════════════════════════════════════════════════════════════════════

create or replace function public.hr_steady_after_wipe()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
begin
  -- STEADY-AFTER-WIPE (2581-steady-after-a-wipe.sql). hunt_sessions.risk_from is the Risk the hunt was entered on (hr_danger_end_stamp).
  if exists (select 1 from public.hunt_sessions h where h.instance_id = new.instance_id and h.id <> new.id
                and (h.ended_at is null or (h.ended_at = new.ended_at and h.end_reason <> 'died'))) then return null; end if;
  with fell as (
    select hp.user_id, hp.slot from public.hero_plans hp
     where hp.risk = 'bold' and exists (select 1 from public.hunt_sessions h where h.instance_id = new.instance_id and h.hunt_id = new.hunt_id and h.user_id = hp.user_id
                                           and h.slot = hp.slot and h.end_reason = 'died' and h.risk_from = 'bold' and h.entered_at < new.ended_at and h.ended_at > new.entered_at
                                           and not exists (select 1 from public.hunt_sessions l where l.user_id = h.user_id and l.slot = h.slot and l.id <> h.id and l.entered_at >= h.ended_at))
     order by hp.user_id, hp.slot for update skip locked),
  steady as (update public.hero_plans hp set risk = 'steady' from fell f where hp.user_id = f.user_id and hp.slot = f.slot returning hp.user_id, hp.slot),
  seen as (select s.user_id, s.slot from public.player_state s join steady d using (user_id, slot) order by s.user_id, s.slot for update of s skip locked)
  update public.player_state s set version = s.version + 1 from seen w
   where s.user_id = w.user_id and s.slot = w.slot and not (s.user_id = new.user_id and s.slot = new.slot);   -- the hero that ends here is told by its own settle
  return null;
end $fn$;
revoke all on function public.hr_steady_after_wipe() from public, anon, authenticated, service_role;

drop trigger if exists hr_steady_after_wipe on public.hunt_sessions;
create trigger hr_steady_after_wipe after update of ended_at on public.hunt_sessions for each row
  when (old.ended_at is null and new.ended_at is not null and new.end_reason = 'died' and new.risk_from = 'bold') execute function public.hr_steady_after_wipe();

-- ── §4 SELF-CHECK, executed and rolled back: four heroes on Bold ──
do $chk$
declare v_u uuid := gen_random_uuid(); v_inst uuid; v_other uuid := gen_random_uuid(); v_g text; v_t timestamptz := now(); v text; v_case int;
begin
  select g.hunt_id into v_g from public.hr_danger_grounds g order by g.hunt_id limit 1;
  for v_case in 1..4 loop
    begin
      v_inst := gen_random_uuid();
      insert into auth.users (id) values (v_u);
      insert into public.player_state (user_id, slot) select v_u, n from generate_series(0, 3) n;
      insert into public.hero_plans (user_id, slot, risk) select v_u, n, case when n = 3 then 'careful' else 'bold' end from generate_series(0, 3) n;
      insert into public.hunt_instances (id, hunt_id, kind, settled_to, next_swing_at) values (v_inst, v_g, 'party', v_t, v_t);
      insert into public.hunt_sessions (user_id, slot, hunt_id, instance_id, entered_at, hunt_from, settled_to, next_swing_at)
        select v_u, n, v_g, v_inst, v_t, v_t, v_t, v_t from generate_series(0, 3) n;
      -- the first death: the rest hunt on, and nothing moves
      update public.hunt_instances set risk = 'bold', danger = 0, danger_top = 0 where id = v_inst;
      update public.hunt_sessions set ended_at = v_t + interval '1 minute', end_reason = 'died' where user_id = v_u and instance_id = v_inst and slot = 0;
      select string_agg(hp.risk, ',' order by hp.slot) into v from public.hero_plans hp where hp.user_id = v_u;
      if v is distinct from 'bold,bold,bold,careful' then raise exception 'CHECK: one death of four moved the plans to %', v; end if;
      update public.hunt_sessions set ended_at = v_t + interval '2 minutes', end_reason = 'died' where user_id = v_u and instance_id = v_inst and slot in (1, 3);
      if v_case = 4 then   -- the first to die is out hunting again on Bold: its plan is its own
        insert into public.hunt_instances (id, hunt_id, kind, settled_to, next_swing_at) values (v_other, v_g, 'solo', v_t, v_t);
        insert into public.hunt_sessions (user_id, slot, hunt_id, instance_id, entered_at, hunt_from, settled_to, next_swing_at)
          select v_u, 0, v_g, v_other, x, x, x, x from (select v_t + interval '90 seconds' as x) y;
      end if;
      if v_case in (1, 4) then   -- the last one dies: a wipe
        update public.hunt_sessions set ended_at = v_t + interval '3 minutes', end_reason = 'died' where user_id = v_u and instance_id = v_inst and slot = 2;
      elsif v_case = 2 then   -- the last one leaves
        update public.hunt_sessions set ended_at = v_t + interval '3 minutes', end_reason = 'left' where user_id = v_u and instance_id = v_inst and slot = 2;
      else   -- a player picks Bold again after the wipe: it stays
        update public.hunt_sessions set ended_at = v_t + interval '3 minutes', end_reason = 'died' where user_id = v_u and instance_id = v_inst and slot = 2;
        update public.hero_plans set risk = 'bold' where user_id = v_u and slot = 0;
        update public.hunt_sessions set settled_to = v_t + interval '3 minutes' where user_id = v_u and instance_id = v_inst;
      end if;
      select string_agg(hp.risk, ',' order by hp.slot) into v from public.hero_plans hp where hp.user_id = v_u;
      if v is distinct from (array['steady,steady,steady,careful', 'bold,bold,bold,careful', 'bold,steady,steady,careful', 'bold,steady,steady,careful'])[v_case] then
        raise exception 'CHECK: case % left the plans at %', v_case, v; end if;
      raise exception 'ROLLBACK-OK';
    exception when others then
      if sqlerrm <> 'ROLLBACK-OK' then raise; end if;
    end;
  end loop;
  perform public.hr_assert_grant_hygiene(true);
end $chk$;
