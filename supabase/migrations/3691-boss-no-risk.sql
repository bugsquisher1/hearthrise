-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3691-boss-no-risk.sql — NO RISK IN A BOSS FIGHT (Tyler 2026-12-30: "why the fuck do boss fights keep them? get rid of that too.")
--
-- STATUS: supabase/migration-notes/3691-boss-no-risk.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12), after 3600-one-depth-rule.sql, whose hr_room_risk_of it replaces. EDGE-ORDER: either; no engine change.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- THE RULE. A called boss and a keyed hall are fought one way: the party retreats before a hero can die, and the fight is lost. Nobody picks it.
--   That is the default stance (hr_danger_rules.default_risk), which every boss fight on live was ever fought on.
--
-- hr_room_risk_of          restated: a boss room plays the default, whatever a plan or an old pick says; null for any other hunt
-- hr_hunt_room_risk_set    DROPPED with its baseline row: a page from before this file is told the press failed, and nothing moves
-- hero_plans.room_risk     emptied, so hr_danger_view tells an older page no pick. The column stays, unread, until the update stands
-- A FIGHT ALREADY OPEN keeps the stance it froze (hunt_instances.room_risk): this file does not touch a running hunt.
--
-- EXPLOIT SURFACE: one client verb fewer. The stance decides only whether a fight can go on past the retreat line; no pay reads it. No gold, item or XP moves.
-- COST: one catalogue read at a room's opening, as before. One update of the plans that hold a pick.
-- REVERSIBILITY: re-create hr_room_risk_of from 3600 and hr_hunt_room_risk_set from 1117 with its grant and baseline row. The picks are not brought back: a room
--   with no pick plays the default. The new page over the old functions, and the old page over these, both work.
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 PRECONDITIONS ─────────────────────────────────────────────────────────
do $mig$
declare v_def text; v_md5 text;
begin
  if not exists (select 1 from public.hr_danger_rules x join public.hr_danger_stances s on s.risk = x.default_risk where x.id and s.break_off) then
    raise exception 'PRECONDITION: a default stance that breaks off'; end if;
  v_def := replace(pg_get_functiondef('public.hr_room_risk_of(uuid,integer,text)'::regprocedure), chr(13), '');
  v_md5 := md5(regexp_replace(v_def, '[[:space:]]+', ' ', 'g'));
  if v_md5 <> '435f36d94cad5e21b64888d691bcece7' and strpos(v_def, 'BOSS-NO-RISK (3691-boss-no-risk.sql)') = 0 then
    raise exception 'PIN: hr_room_risk_of moved: md5 % - re-derive', v_md5; end if;
end $mig$;

-- ── §2 ONE STANCE FOR EVERY BOSS ROOM ────────────────────────────────────────
create or replace function public.hr_room_risk_of(p_user uuid, p_slot int, p_hunt text)
returns text language sql stable set search_path = public, pg_catalog as $fn$
  -- ONE-DEPTH-RULE (3600-one-depth-rule.sql); BOSS-NO-RISK (3691-boss-no-risk.sql): the default for a called room or a keyed hall, whoever leads; null for any other hunt
  select r.default_risk from public.hr_danger_rules r where r.id and public.hr_boss_room(p_hunt)
$fn$;
revoke all on function public.hr_room_risk_of(uuid, int, text) from public, anon, authenticated, service_role;

drop function if exists public.hr_hunt_room_risk_set(integer, text, text, uuid);
delete from public.hr_client_rpc_baseline where proname = 'hr_hunt_room_risk_set';

update public.hero_plans set room_risk = '{}'::jsonb where room_risk <> '{}'::jsonb;
comment on column public.hero_plans.room_risk is '3691-boss-no-risk.sql: unused, always empty. Every boss room plays hr_danger_rules.default_risk.';

-- ── §4 SELF-CHECK (CLAUDE.md §4), executed and rolled back ──
-- (a) every boss room plays the default, over a plan past the last safe Depth and an old pick alike, and it breaks off. (b) no other hunt has one.
-- (c) no pick is left and no client can write one. (d) the page is told of none.
do $chk$
declare v_u constant uuid := '000000c0-0000-4000-a000-000000003691'; v_default text; v_fight text; r record; v_n int := 0;
begin
  select x.default_risk into v_default from public.hr_danger_rules x where x.id;
  select s.risk into v_fight from public.hr_danger_stances s where not s.break_off order by s.rank limit 1;
  if exists (select 1 from public.hero_plans where room_risk <> '{}'::jsonb) then raise exception 'boss-no-risk §4(c): a pick is left'; end if;
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'hr_hunt_room_risk_set') then
    raise exception 'boss-no-risk §4(c): a client can still pick'; end if;
  begin
    insert into auth.users (id) values (v_u);
    insert into public.player_state (user_id, slot) values (v_u, 0);
    insert into public.hero_plans (user_id, slot, depth_limit) values (v_u, 0, 100);
    if public.hr_danger_view(v_u, 0)->'rooms' is distinct from '{}'::jsonb then raise exception 'boss-no-risk §4(d): the page is told %', public.hr_danger_view(v_u, 0)->'rooms'; end if;
    for r in select c.hunt_id from public.hr_boss_calls c union select h.hunt_id from public.hr_boss_halls h loop
      update public.hero_plans set room_risk = jsonb_build_object(r.hunt_id, v_fight) where user_id = v_u;
      if public.hr_room_risk_of(v_u, 0, r.hunt_id) is distinct from v_default then
        raise exception 'boss-no-risk §4(a): % plays %', r.hunt_id, public.hr_room_risk_of(v_u, 0, r.hunt_id); end if;
      v_n := v_n + 1;
    end loop;
    if v_n = 0 then raise exception 'boss-no-risk §4(a): no boss room to read'; end if;
    if exists (select 1 from public.hr_hunts h where not public.hr_boss_room(h.hunt_id) and public.hr_room_risk_of(v_u, 0, h.hunt_id) is not null) then
      raise exception 'boss-no-risk §4(b): a hunt that is no boss room has a stance'; end if;
    raise exception 'ROLLBACK-OK';
  exception when others then
    if sqlerrm <> 'ROLLBACK-OK' then raise; end if;
  end;
  if exists (select 1 from auth.users where id = v_u) then raise exception 'boss-no-risk §4: the probe leaked'; end if;
  perform public.hr_assert_grant_hygiene(true);
end $chk$;
