-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2162-hunts-nobody-keeps.sql — HUNTS AND CLOSED PARTIES NOBODY KEEPS ARE CLEARED
--
-- STATUS: supabase/migration-notes/2162-hunts-nobody-keeps.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name. EDGE: none. CLIENT: none. IT DELETES ROWS ONCE APPLIED: bookkeeping only, named below.
--
-- WHY. A hero keeps its last hunts and hr_hunt_open_session clears the older ones, but the hunt_instances row each was played in stayed for good, and so
--   did every closed hunt_parties row: one more of each a hunt, for ever.
-- WHAT. hr_hunt_tally_prune (1611; pg_cron, daily) also takes, after its tallies and up to the same p_limit each, oldest first:
--   (1) a hunt_instances row over a day old that no hunt_sessions row names and whose party is not open. An OPEN party's row stays however long it
--       has been in town: its counters go on from hunt to hunt.
--   (2) a hunt_parties row closed for 30 days that no hunt_sessions row and no hunt_instances row names, with no seat left.
-- WHO READS THEM: every reader comes through a hunt_sessions row's instance_id or a hero's open party, so a row (1) and (2) take has no reader. What goes
--   with them by foreign key: hunt_look and hunt_instance_faults (per running hunt), hunt_party_invites and party_guides (per open party; a guide's fee is
--   in the ledger). tower_runs keeps its instance_id as a plain number and reads no other table by it.
-- The answer still counts the tallies alone. COST: hunt_sessions_instance_idx and both primary keys carry the lookups; once a day.
-- REVERSIBLE: the passage out. Rows already gone stay gone.
-- ════════════════════════════════════════════════════════════════════════

-- splices: public.hr_hunt_tally_prune(integer)

-- ── §1 THE SPLICES: each function pinned before and after, so another file's change is never overwritten blind ──
do $mig$
declare
  v_def text := replace(pg_get_functiondef('public.hr_hunt_tally_prune(integer)'::regprocedure), chr(13), '');
  v_md5 text := (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = 'public.hr_hunt_tally_prune(integer)'::regprocedure);
  c_was constant text := $o$  get diagnostics v_n = row_count;
$o$;
  c_now constant text := $n$  get diagnostics v_n = row_count;
  -- HUNTS-KEPT (2162-hunts-nobody-keeps.sql): the instances of hunts no hero keeps, never an open party's; then the parties closed for 30 days
  -- that no kept hunt names.
  with doomed as (
    select i.id from public.hunt_instances i
     where i.created_at < now() - interval '1 day'
       and not exists (select 1 from public.hunt_sessions s where s.instance_id = i.id)
       and not exists (select 1 from public.hunt_parties p where p.id = i.id and p.closed_at is null)
     order by i.created_at, i.id
     limit greatest(1, least(coalesce(p_limit, 20000), 200000))
     for update of i skip locked
  )
  delete from public.hunt_instances i using doomed d where i.id = d.id;
  with doomed as (
    select p.id from public.hunt_parties p
     where p.closed_at < now() - interval '30 days'
       and not exists (select 1 from public.hunt_sessions s where s.instance_id = p.id)
       and not exists (select 1 from public.hunt_instances i where i.id = p.id)
       and not exists (select 1 from public.hunt_party_members m where m.party_id = p.id)
     order by p.closed_at, p.id
     limit greatest(1, least(coalesce(p_limit, 20000), 200000))
     for update of p skip locked
  )
  delete from public.hunt_parties p using doomed d where p.id = d.id;
$n$;
begin
  if v_md5 = '34102188d03ca7fc5fe01ed06c28ab64' then return; end if;   -- a second apply changes nothing
  if v_md5 is distinct from 'd7a706ea31b78404172b858b86bf8a16' then raise exception 'HUNTS-KEPT: hr_hunt_tally_prune is not the body this file edits (md5 %); re-derive', v_md5; end if;
  if length(v_def) - length(replace(v_def, c_was, '')) <> length(c_was) then raise exception 'HUNTS-KEPT: hr_hunt_tally_prune does not hold the edited lines exactly once'; end if;
  v_def := replace(v_def, c_was, c_now);
  execute v_def;
  select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = 'public.hr_hunt_tally_prune(integer)'::regprocedure;
  if v_md5 is distinct from '34102188d03ca7fc5fe01ed06c28ab64' then raise exception 'HUNTS-KEPT: hr_hunt_tally_prune came out as %, not the body reviewed', v_md5; end if;
end $mig$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every fixture rolled back ──
-- The fixtures are dated 2001 and each delete goes oldest first, so a run of p_limit 2 reaches them before any real row; the at most 2 real tallies it
-- takes come back with the rollback. More cases (a kept hunt, a young party) are played by tests/keep-30-days.mjs.
do $chk$
declare
  v_a constant uuid := '000000c0-0000-4000-a000-000000216201';
  v_gone uuid := gen_random_uuid(); v_shut uuid := gen_random_uuid(); v_open uuid := gen_random_uuid(); v_new uuid := gen_random_uuid();
  v_g text := (select g.hunt_id from public.hr_hunt_grounds g order by g.hunt_id limit 1);
begin
  begin
    insert into auth.users (id) values (v_a) on conflict (id) do nothing;
    insert into public.hunt_parties (id, hunt_id, leader_user, leader_slot, max_size, created_at, closed_at) values
      (v_shut, v_g, v_a, 0, 4, '2001-01-01', '2001-01-02'), (v_open, v_g, v_a, 0, 4, '2001-01-01', null);
    insert into public.hunt_instances (id, hunt_id, kind, created_at) values
      (v_gone, v_g, 'solo', '2001-01-01'), (v_shut, v_g, 'party', '2001-01-01'), (v_open, v_g, 'party', '2001-01-01'), (v_new, v_g, 'solo', now());
    perform public.hr_hunt_tally_prune(2);
    if exists (select 1 from public.hunt_instances where id in (v_gone, v_shut)) then raise exception 'hunts-kept: the instance of a hunt nobody keeps stays'; end if;
    if exists (select 1 from public.hunt_parties where id = v_shut) then raise exception 'hunts-kept: a party closed long ago stays'; end if;
    if not exists (select 1 from public.hunt_instances where id = v_open) or not exists (select 1 from public.hunt_parties where id = v_open) then
      raise exception 'hunts-kept: an open party lost its row'; end if;
    if not exists (select 1 from public.hunt_instances where id = v_new) then raise exception 'hunts-kept: an instance made just now went'; end if;
    raise exception 'HUNTS-KEPT-PROBE-ROLLBACK';
  exception when raise_exception then
    if sqlerrm <> 'HUNTS-KEPT-PROBE-ROLLBACK' then raise; end if;
  end;
end $chk$;
