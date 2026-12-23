-- ════════════════════════════════════════════════════════════════════════
-- Hearthrise — 1680 A BIG FIGHT ALWAYS FITS THE SAVE: THE TABLE'S OWN BOUND FOLLOWS THE LIMIT (spell audit, 2026-12-23)
--
-- WHY. A hunt's saved world (hunt_instances.world) was held to 16,384 bytes, a number assumed in October. A four with every ability on its bar passes
-- it: 16,517 bytes at Coppercap Warrens (Level 34), 18,437 at Muster Barrows (Level 60, half of all moments), where every shorter window the engine asks
-- for is refused too and nothing saves for up to two minutes at a time. The largest live world on this day was 14,762.
--
-- THE CHANGE. The bound is 32,768 (src/data/hunt-tuning.js worldMaxBytes; hr_hunt_limits.world_max_bytes, 1595). hunt_instances_world_ck was written with
-- the old number inside it (2026-10-23-hunt-world-state.sql), so it is replaced from the limits row. No function, grant, payout or drop moves.
-- LOCK: every save writes hunt_instances, so the swap waits at most 3 s for its lock (then the file fails whole and can run again), adds the check NOT VALID
-- and proves the rows after it (51 live, 4 with a world). A re-apply finds the check as this file leaves it and takes no lock.
-- ORDER: after 1595. EDGE: before (the old engine stays under the old bound; the new one needs this room).
-- REVERSIBLE only once no open hunt holds a larger world: then put 16384 back in hr_hunt_limits and re-run §1. Before that, leave BOTH as they are:
--   the row alone at 16,384 already makes the database refuse that hunt's saves, whichever engine runs (Security, S-230). An older engine on this
--   database is safe: it holds its own smaller limit, and a bigger fight saves again from its last save once this engine is back.
-- PRE-EA SECURITY LIST: S-230.
-- ════════════════════════════════════════════════════════════════════════

do $pre$
begin
  if to_regprocedure('public.hr_hunt_limit(text)') is null or public.hr_hunt_limit('world_max_bytes') is distinct from 32768 then
    raise exception 'PRECONDITION: 1595-journeyman-hunt-sessions-catalogue.generated.sql first (world_max_bytes reads %)', public.hr_hunt_limit('world_max_bytes'); end if;
end $pre$;

-- ── §1 THE TABLE'S CHECK, from the limits row ──
do $ck$
declare v_max int := public.hr_hunt_limit('world_max_bytes');
begin
  if not exists (select 1 from pg_constraint c where c.conrelid = 'public.hunt_instances'::regclass and c.conname = 'hunt_instances_world_ck'
                    and c.convalidated and strpos(pg_get_constraintdef(c.oid), format('octet_length(world) <= %s)', v_max)) > 0) then
    perform set_config('lock_timeout', '3s', true);
    execute format('alter table public.hunt_instances drop constraint if exists hunt_instances_world_ck, '
      || 'add constraint hunt_instances_world_ck check (world_swing >= 0 and (world is null or (octet_length(world) <= %s and world ~ ''^\{''))) not valid', v_max);
    alter table public.hunt_instances validate constraint hunt_instances_world_ck;
  end if;
end $ck$;

-- ── §4 SELF-CHECK, rolled back whole ──
do $chk$
declare
  c_max constant int := public.hr_hunt_limit('world_max_bytes');
  v_iid uuid := gen_random_uuid(); v_hunt text; v_bad text;
begin
  select hunt_id into strict v_hunt from public.hr_danger_grounds order by hunt_id limit 1;
  begin
    -- (a) a world of the old bound and a byte, and one of the whole new bound, are stored
    insert into public.hunt_instances (id, hunt_id, world, world_swing) values (v_iid, v_hunt, '{' || repeat('x', 16384), 0);
    update public.hunt_instances set world = '{' || repeat('x', c_max - 1) where id = v_iid;
    -- (b) one byte more, a text that is no object, and a swing below 0 are refused by the table itself
    begin
      update public.hunt_instances set world = '{' || repeat('x', c_max) where id = v_iid; v_bad := 'a world over the bound was stored';
    exception when check_violation then null; end;
    begin
      update public.hunt_instances set world = 'x{' where id = v_iid; v_bad := 'a world that is no object was stored';
    exception when check_violation then null; end;
    begin
      update public.hunt_instances set world_swing = -1 where id = v_iid; v_bad := 'a swing below 0 was stored';
    exception when check_violation then null; end;
    if v_bad is not null then raise exception 'world-save-room: %', v_bad; end if;
    raise exception using errcode = 'P0004', message = 'world-save-room: rolled back';
  exception when sqlstate 'P0004' then null;
  end;
  raise notice 'world-save-room: a saved world has % bytes of room, in the limits row and the table alike; all green', c_max;
end $chk$;
