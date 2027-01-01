-- supabase/current/hr_town_note_move.sql: hr_town_note_move AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_town_note_move

CREATE OR REPLACE FUNCTION public.hr_town_note_move()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
-- TOWN-STANDS (2027-01-28-town-stands.sql): note THAT the activity pointer changed (and the hunt it came back from);
-- the town's next read moves the body. An insert, nothing else: no lock, no wait, no read of any town table.
-- HEARTH-ERRAND (2027-04-27-hearth-errand.sql): a move onto an errand names its run, so the read sends the body on its visit.
begin
  insert into public.town_moves (user_id, slot, from_hunt, at, errand)
  values (new.user_id, new.slot,
          case when tg_op = 'UPDATE' and old.active_kind = 'combat' and public.hr_hunt_away(old.active_id) /* YARD-BODY (3226-training-in-its-yard.sql): no gate for the yard */ and new.active_kind is distinct from 'combat' then old.active_id end,
          now(),
          case when public.hr_hearth_errand(new.active_kind, new.active_id, new.active_left) then new.active_id end);
  return null;
end $function$;
