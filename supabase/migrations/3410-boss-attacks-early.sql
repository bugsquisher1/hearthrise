-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3410-boss-attacks-early.sql — BOSS ATTACKS WITH A COUNTER, FOR ONE ACCOUNT FIRST (Tyler, 2026-12-27: everything on the roadmap can go;
--   each switched-off feature is played by Tyler before everyone gets it).
--
-- STATUS: supabase/migration-notes/3410-boss-attacks-early.sql.json (STAGED until the Coordinator applies it). No begin/commit (CLAUDE.md §2).
-- ORDER: the sequence in its name; after 2785-clan-boss.sql, whose image of hr_hunt_instance_read it splices.
-- EDGE: either order. An engine that doesn't know the word plays every hunt as before; a new engine on a chain without it reads none.
-- WHAT. Until now one constant of the code (src/data/foe-attacks.js ATTACK_SWITCH) turned these attacks on for everybody or nobody.
--   §1 a server switch, `boss_attacks`, OFF as this file lands.
--   §2 hr_hunt_instance_read answers `boss_attacks`: true for a hunt while a hero of an account the switch names is in it, whoever leads. The engine and
--      the browser then play that hunt with them; every other hunt is what it was. The hr_state_of section `features` names the switch to its own account
--      alone, so its Action Bar offers the conditions about an attack.
-- MOVES NO PLAYER VALUE by itself: what a hunt pays is still the engine's, and with its attacks on a boss ground pays a little less.
-- EXPLOIT SURFACE: none added. No client writes the switch or the word; a friend who joins such a hunt plays the same fight as its other heroes.
-- COST: one more keyed read a settle; the heroes are looked at only while the switch is not off.
-- RESTATEMENT-DEBT-ACK: hr_hunt_instance_read is three splices deep; this is a fourth, one keyed line over a pinned image. The whole body belongs to the code clean-up the
--   owner ordered on 2026-12-31, which gives every function one readable source: restating it here too would leave two lanes writing it.
-- REVERSIBLE: set the switch off (the next save plays without them); or restate 2785's hr_hunt_instance_read.
-- ════════════════════════════════════════════════════════════════════════

do $mig$
begin
  if to_regclass('public.hr_feature_switches') is null or to_regprocedure('public.hr_hunt_instance_read(uuid,integer)') is null then
    raise exception 'PRECONDITION: 2027-03-21-feature-switches.sql and 2785-clan-boss.sql first'; end if;
end $mig$;

-- ── §1 THE SWITCH ────────────────────────────────────────────────────────────
insert into public.hr_feature_switches (switch_id, scope, note) values
  ('boss_attacks', 'off', '3410-boss-attacks-early.sql: whose hunts have the boss attacks with a Counter (src/data/foe-attacks.js). Off until the owner has played them.')
  on conflict (switch_id) do nothing;

-- ── §2 THE WORD ON THE HUNT'S READ ───────────────────────────────────────────
do $mig$
declare
  c_mark constant text := 'BOSS-ATTACKS (3410-boss-attacks-early.sql)';
  c_was  constant text := $o$      'tower_floor', public.hr_tower_floor_of(v_i.id),$o$;
  c_now  constant text := $n$      'tower_floor', public.hr_tower_floor_of(v_i.id),
      -- BOSS-ATTACKS (3410-boss-attacks-early.sql): true while a hero of an account that has them is in this hunt, else null
      'boss_attacks', (select true from public.hr_feature_switches f where f.switch_id = 'boss_attacks' and f.scope <> 'off'
                          and exists (select 1 from public.hunt_sessions b where b.instance_id = v_i.id and b.ended_at is null and public.hr_feature_on(f.switch_id, b.user_id))),$n$;
  v_oid oid := 'public.hr_hunt_instance_read(uuid,integer)'::regprocedure; v_src text; v_def text;
begin
  v_src := (select replace(p.prosrc, chr(13), '') from pg_proc p where p.oid = v_oid);
  if position(c_mark in v_src) > 0 then return; end if;
  if md5(v_src) is distinct from '6a97c80096ed4214e2fd13e31bc5f0a4' then
    raise exception 'PIN: hr_hunt_instance_read is not the image this file splices (md5 %): another file moved it; re-derive', md5(v_src); end if;
  v_def := replace(pg_get_functiondef(v_oid), chr(13), '');
  if (length(v_def) - length(replace(v_def, c_was, ''))) / length(c_was) <> 1 then raise exception 'SPLICE: hr_hunt_instance_read does not hold the line once'; end if;
  execute replace(v_def, c_was, c_now);
end $mig$;

-- ── §3 SELF-CHECK (CLAUDE.md §4), EXECUTED, the probe rolled back ────────────
-- (a) nobody but the owner runs the read or sees the switch; (b) `features` names it to the switched account alone, and to nobody while it is off.
-- tests/boss-attacks-early.mjs plays the hunts on the shipped engine.
do $$
declare v_u constant uuid := '000000c0-0000-4000-a000-000000033501'; v_o constant uuid := '000000c0-0000-4000-a000-000000033502';
begin
  if has_function_privilege('authenticated', 'public.hr_hunt_instance_read(uuid,integer)', 'execute') or has_table_privilege('authenticated', 'public.hr_feature_switches', 'select,insert,update,delete') then
    raise exception 'VERIFY: a player reaches the hunt read or the switches'; end if;
  begin
    insert into auth.users (id) values (v_u), (v_o);
    insert into public.hr_access_allowlist (user_id, note) values (v_u, 'boss-attacks probe'), (v_o, 'boss-attacks probe') on conflict (user_id) do nothing;
    update public.hr_feature_switches set scope = 'accounts', accounts = array[v_u] where switch_id = 'boss_attacks';
    if not (public.hr_features_view(v_u, 0) ? 'boss_attacks') or public.hr_features_view(v_o, 0) ? 'boss_attacks' then raise exception 'VERIFY: features tells the wrong account'; end if;
    update public.hr_feature_switches set scope = 'off' where switch_id = 'boss_attacks';
    if public.hr_features_view(v_u, 0) ? 'boss_attacks' then raise exception 'VERIFY: off, and still told'; end if;
    raise exception 'ROLLBACK-PROBE';
  exception when others then if sqlerrm <> 'ROLLBACK-PROBE' then raise; end if;
  end;
  if position('BOSS-ATTACKS (3410-boss-attacks-early.sql)' in (select prosrc from pg_proc where oid = 'public.hr_hunt_instance_read(uuid,integer)'::regprocedure)) = 0 then
    raise exception 'VERIFY: the hunt read does not answer boss_attacks'; end if;
end $$;
