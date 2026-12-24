-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2163-hearth-fire-late-saves.sql — THE HEARTH FIRE COUNTS A SAVE THAT LANDS WHILE THE MINUTE JOB RUNS
--
-- STATUS: supabase/migration-notes/2163-hearth-fire-late-saves.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name. EDGE: none. CLIENT: either.
-- PRE-EA SECURITY LIST (CLAUDE.md §2): the fire's fuel sizes the Hearthrise's Level XP for everyone (+10% to +25%, 72 hours every 28 days). Fuel is counted once, as before.
--
-- WHY. A journal row is dated by the start of the save that writes it. A save still open when the minute job reads the journal is not seen, and the job
--   then marks the journal read up to now, so that save's fuel was never counted.
-- WHAT. The minute's fold reads up to 30 seconds ago, not up to now: past the 15 s the engine's login may run one statement (1320;
--   the worst settle measured is about 1.6 s). The next minute's fold goes on from there. The fire a player reads is at most 90 seconds behind instead of 60.
-- NOT CHANGED: hr_hearthrise_light still folds to the instant it lights and starts the next fire there, so a save open at that one instant every 28 days is
--   still missed. Moving that line would move which fire a burn feeds.
-- REVERSIBLE: `now()` back.
-- ════════════════════════════════════════════════════════════════════════

-- splices: public.hr_hearthrise_tick()

-- ── §1 THE SPLICES: each function pinned before and after, so another file's change is never overwritten blind ──
do $mig$
declare
  v_def text := replace(pg_get_functiondef('public.hr_hearthrise_tick()'::regprocedure), chr(13), '');
  v_md5 text := (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = 'public.hr_hearthrise_tick()'::regprocedure);
  c_was constant text := $o$  v_added := public.hr_hearth_fire_fold(now());
$o$;
  c_now constant text := $n$  -- HEARTH-LATE (2163-hearth-fire-late-saves.sql): up to 30 s ago, so a save still open now is read by the next minute's fold, not passed over
  v_added := public.hr_hearth_fire_fold(now() - interval '30 seconds');
$n$;
begin
  if v_md5 = 'b6163e82374b8c61f7898918f760dc2d' then return; end if;   -- a second apply changes nothing
  if v_md5 is distinct from 'f872cf103830a90020652cef83fa254a' then raise exception 'HEARTH-LATE: hr_hearthrise_tick is not the body this file edits (md5 %); re-derive', v_md5; end if;
  if length(v_def) - length(replace(v_def, c_was, '')) <> length(c_was) then raise exception 'HEARTH-LATE: hr_hearthrise_tick does not hold the edited lines exactly once'; end if;
  v_def := replace(v_def, c_was, c_now);
  execute v_def;
  select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = 'public.hr_hearthrise_tick()'::regprocedure;
  if v_md5 is distinct from 'b6163e82374b8c61f7898918f760dc2d' then raise exception 'HEARTH-LATE: hr_hearthrise_tick came out as %, not the body reviewed', v_md5; end if;
end $mig$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every fixture rolled back ──
-- A row dated 20 seconds ago stands for the save that had not landed: this minute leaves it, and the journal is not marked read past it.
do $chk$
declare
  v_a constant uuid := '000000c0-0000-4000-a000-000000216301';
  v jsonb; v_fuel bigint;
begin
  begin
    insert into auth.users (id) values (v_a) on conflict (id) do nothing;
    insert into public.player_ledger (user_id, slot, kind, intent, meta, at) values
      (v_a, 0, 'shop', 'flame_burn:bones:1', '{"units": 1}', now() - interval '45 seconds'),
      (v_a, 0, 'shop', 'flame_burn:bones:2', '{"units": 2}', now() - interval '20 seconds');
    update public.hr_hearth_fire set folded_to = now() - interval '60 seconds' where id;
    v := public.hr_hearthrise_tick();
    -- a real minute job running now holds the tick, and a tick that lights a fire starts it from now: neither says anything of the fold
    if coalesce((v->>'ok')::boolean, false) and coalesce((v->>'lit')::int, 0) = 0 then
      select d.fuel into v_fuel from public.hr_hearth_fire_day d where d.user_id = v_a;
      if v_fuel is distinct from 1 or (select folded_to from public.hr_hearth_fire where id) > now() - interval '30 seconds' then
        raise exception 'hearth-late: the minute counted % of the 1 due, read up to %', v_fuel, (select folded_to from public.hr_hearth_fire where id); end if;
      perform public.hr_hearth_fire_fold(now());
      select sum(d.fuel) into v_fuel from public.hr_hearth_fire_day d where d.user_id = v_a;
      if v_fuel is distinct from 3 then raise exception 'hearth-late: the next fold left % of 3', v_fuel; end if;
    else
      raise notice 'hearth-late: the minute job was running, or this minute lights a fire (%), so the fold was not played here', v;
    end if;
    raise exception 'HEARTH-LATE-PROBE-ROLLBACK';
  exception when raise_exception then
    if sqlerrm <> 'HEARTH-LATE-PROBE-ROLLBACK' then raise; end if;
  end;
end $chk$;
