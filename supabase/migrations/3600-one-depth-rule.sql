-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3600-one-depth-rule.sql — ONE DEPTH RULE ON EVERY GROUND (Tyler 2026-12-29, "Yes, on every ground")
--
-- STATUS: supabase/migration-notes/3600-one-depth-rule.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12). EDGE-ORDER: BEFORE the engine: that one lets a hunt opened on Steady climb to Depth 25, and the
-- check below must already allow it. An older engine stops such a hunt at Depth 20, as before.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- THE RULE. A hunt breaks a fight off before a hero dies down to the last safe Depth (hr_danger_rules.depth_limit_start, 25; src/data/danger.js SAFE_DEPTH), and past
-- it fights to the end. The player sets one number, the Depth Limit; nobody picks a Risk for a hunt any more.
-- HOW IT IS HELD: hero_plans.risk now follows hero_plans.depth_limit, by one trigger over every writer: the stance that fights to the end once the limit is past
-- the last safe Depth, else the default one. So everything that asks "can a hero die there?" by the Risk (a friend told before a party goes, a Start the party has
-- not seen) keeps asking it, unedited.
--
-- hr_plan_risk_follows   NEW, trigger on hero_plans: the Risk from the limit; a safer Risk written by an older page or a passed lead puts the limit back to the start
-- hr_danger_deepest      restated: a stance that breaks off reaches the limit up to the last safe Depth (it stopped at the ground's top, Depth 20)
-- hr_party_hunt_risk     restated: a hunt whose own limit is not past the last safe Depth can kill nobody, whatever Risk it opened on
-- hr_room_risk_of        restated: a boss room with no pick plays the default, no longer the hunting plan's. Every plan's own Risk is written down as the pick
--                        first, so no boss is fought on another Risk than yesterday
-- THE PLANS: one on Careful or Steady loses a Depth Limit past the last safe Depth, set on Bold once and unread since: nobody goes deeper than they did without
--   choosing it. One on Bold keeps its limit.
--
-- EXPLOIT SURFACE: no client value is read that was not. The limit is still bounded by hr_hunt_depth_limit_set and the step by hr_danger_prove. Depth 21 to 25 opens to
-- every hunt, which Bold had since 1929 and which pays inside the same ceilings. No gold, item or XP moves here.
-- COST: a comparison each time a plan's limit or Risk is written. Nothing on a settle.
-- REVERSIBILITY: drop the trigger, re-create the three functions from the images pinned in §1. The plans keep a limit and a Risk an older engine reads.
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 PRECONDITIONS ─────────────────────────────────────────────────────────
do $mig$
declare r record; v_md5 text;
begin
  if not exists (select 1 from public.hr_danger_rules x join public.hr_danger_stances s on s.risk = x.default_risk
                  where x.id and s.break_off and x.depth_limit_start between x.depth_limit_min and x.depth_limit_max) then
    raise exception 'PRECONDITION: the Danger catalogue with a Depth Limit''s start and a default Risk that breaks off'; end if;
  for r in select * from (values
    ('public.hr_danger_deepest(text,text,integer)', '0b0aaef07add4be83bc23e3b1bc8823f'),
    ('public.hr_party_hunt_risk(uuid)', 'c26ff900f4ba3641ca14f7f73aa9d698'),
    ('public.hr_room_risk_of(uuid,integer,text)', '3b23df367256a00051e78887a07468e1')) x(sig, pin) loop
    v_md5 := md5(regexp_replace(replace(pg_get_functiondef(r.sig::regprocedure), chr(13), ''), '[[:space:]]+', ' ', 'g'));
    if v_md5 <> r.pin and strpos(pg_get_functiondef(r.sig::regprocedure), 'ONE-DEPTH-RULE (3600-one-depth-rule.sql)') = 0 then
      raise exception 'PIN: % moved: md5 % - re-derive', r.sig, v_md5; end if;
  end loop;
end $mig$;

-- ── §2 THE THREE READERS ─────────────────────────────────────────────────────
create or replace function public.hr_danger_deepest(p_hunt text, p_risk text, p_limit int)
returns int language plpgsql stable set search_path = public, pg_catalog as $fn$
begin
  -- DEPTH-LIMIT (1929-depth-limit.sql); ONE-DEPTH-RULE (3600-one-depth-rule.sql): src/core/hunt/danger.js deepestStep
  return (select least(r.step_max, g.top_step + g.deep_steps * greatest(0,
                   case when s.break_off then least(coalesce(p_limit, r.depth_limit_start), r.depth_limit_start) else coalesce(p_limit, r.depth_limit_start) end
                   - r.depth_limit_min))
            from public.hr_danger_grounds g cross join public.hr_danger_rules r join public.hr_danger_stances s on s.risk = p_risk
           where g.hunt_id = p_hunt and r.id);
end $fn$;

create or replace function public.hr_party_hunt_risk(p_party uuid)
returns text language sql stable set search_path = public, pg_catalog as $fn$
  -- HUNT-RISK (1911-party-hunt-risk.sql); ONE-DEPTH-RULE (3600-one-depth-rule.sql): on a hunting ground the Risk is what the hunt's own Depth Limit makes it. A death
  -- no longer changes it: it lowers that limit (hero-back.sql)
  select case when g.risk is null then i.room_risk
              when coalesce(i.depth_limit, r.depth_limit_start) <= r.depth_limit_start
                   and exists (select 1 from public.hr_danger_stances s where s.risk = g.risk and not s.break_off) then r.default_risk
              else g.risk end
    from public.hunt_instances i cross join public.hr_danger_rules r
    cross join lateral (select coalesce(nullif(public.hr_danger_world(i.world)->>'risk', ''), i.risk) as risk) g
   where r.id and i.id = p_party and exists (select 1 from public.hunt_sessions h where h.instance_id = i.id and h.ended_at is null)
$fn$;

create or replace function public.hr_room_risk_of(p_user uuid, p_slot int, p_hunt text)
returns text language plpgsql stable set search_path = public, pg_catalog as $fn$
declare v_risk text;
begin
  -- BOSS-ROOM-RISK (1117-boss-room-risk.sql); ONE-DEPTH-RULE (3600-one-depth-rule.sql): the Risk this hero's room plays: its pick for the room, else the default; only
  -- a stance the catalogue holds. Null: no room.
  if p_hunt is null or not public.hr_boss_room(p_hunt) then return null; end if;
  select s.risk into v_risk from public.hero_plans hp join public.hr_danger_stances s on s.risk = hp.room_risk->>p_hunt where hp.user_id = p_user and hp.slot = p_slot;
  if v_risk is null then select r.default_risk into v_risk from public.hr_danger_rules r where r.id; end if;
  return v_risk;
end $fn$;

-- ── §3 THE PLAN'S RISK FOLLOWS ITS DEPTH LIMIT ───────────────────────────────
create or replace function public.hr_plan_risk_follows()
returns trigger language plpgsql set search_path = public, pg_catalog as $fn$
declare r public.hr_danger_rules%rowtype;
begin
  -- ONE-DEPTH-RULE (3600-one-depth-rule.sql)
  select * into r from public.hr_danger_rules x where x.id;
  -- a safer Risk with the limit left alone (a page from before this rule, a lead passed to a hero with a deeper limit): the limit goes back to the last safe Depth
  if tg_op = 'UPDATE' and new.depth_limit is not distinct from old.depth_limit and new.risk is distinct from old.risk and new.depth_limit > r.depth_limit_start
     and (new.risk is null or exists (select 1 from public.hr_danger_stances s where s.risk = new.risk and s.break_off)) then new.depth_limit := null; end if;
  if coalesce(new.depth_limit, r.depth_limit_start) > r.depth_limit_start then
    select s.risk into new.risk from public.hr_danger_stances s where not s.break_off order by s.rank limit 1;
  elsif new.risk is not null then new.risk := r.default_risk; end if;
  return new;
end $fn$;

-- the boss rooms first: what each plan's Risk gave a room with no pick of its own becomes the pick (only while the rule is not in force yet: a second apply finds none)
do $mig$
begin
  if not exists (select 1 from pg_trigger where tgrelid = 'public.hero_plans'::regclass and tgname = 'hr_plan_risk_follows') then
    update public.hero_plans hp set room_risk = (select jsonb_object_agg(b.hunt_id, hp.risk) from (select c.hunt_id from public.hr_boss_calls c union select h.hunt_id from public.hr_boss_halls h) b
                                                  where b.hunt_id is not null) || hp.room_risk
      from public.hr_danger_rules r where r.id and hp.risk is distinct from r.default_risk and exists (select 1 from public.hr_danger_stances s where s.risk = hp.risk);
    update public.hero_plans hp set depth_limit = null
      from public.hr_danger_rules r where r.id and hp.depth_limit > r.depth_limit_start and not exists (select 1 from public.hr_danger_stances s where s.risk = hp.risk and not s.break_off);
    create trigger hr_plan_risk_follows before insert or update of risk, depth_limit on public.hero_plans for each row execute function public.hr_plan_risk_follows();
    update public.hero_plans set risk = risk where risk is not null;
  end if;
end $mig$;
comment on column public.hero_plans.risk is '3600-one-depth-rule.sql: follows depth_limit (hr_plan_risk_follows): the stance that fights to the end once the limit is past hr_danger_rules.depth_limit_start, else the default.';

-- ── §3a THE TWO WRITERS THAT KNEW ONLY THE RISK (spliced: each anchor once, each body pinned) ──
-- An older page's press: a Risk that fights to the end leaves the limit and the Risk it makes alone, a safer one puts the limit back to the last safe Depth, and the
-- answer says what the plan plays now. A lead passed on: the party keeps its Depth, never deeper than the old leader's limit.
do $mig$
declare r record; v_def text; v_md5 text;
begin
  for r in select * from (values
    ('public.hr_hunt_risk_set(integer,text,uuid)', 'a4d9110d6a90066d88d005b0f57d2abb',
      $o$    on conflict (user_id, slot) do update set risk = excluded.risk;$o$,
      $n$    -- ONE-DEPTH-RULE (3600-one-depth-rule.sql)
    on conflict (user_id, slot) do update set risk = v_risk   -- never excluded.risk: the trigger has made that one the safe one
    returning hp.risk into v_risk;$n$),
    ('public.hr_party_lead_pass(uuid,interval,uuid,integer)', 'f3e4984848e857bce017fd69a56f820f',
      $o$  select r.default_risk into v_default from public.hr_danger_rules r where r.id;$o$,
      $n$  select r.default_risk into v_default from public.hr_danger_rules r where r.id;
  -- ONE-DEPTH-RULE (3600-one-depth-rule.sql): ...and its Depth: a deeper limit of the new leader's comes down to the old one's, and the Risk follows it
  update public.hero_plans hp set depth_limit = f.lim
    from (select coalesce((select o.depth_limit from public.hero_plans o where o.user_id = v_from.user_id and o.slot = v_from.slot), r.depth_limit_start) as lim, r.depth_limit_start as std
            from public.hr_danger_rules r where r.id) f
   where hp.user_id = v_to.user_id and hp.slot = v_to.slot and coalesce(hp.depth_limit, f.std) > f.lim;
  if found then update public.player_state set version = version + 1, updated_at = now() where user_id = v_to.user_id and slot = v_to.slot; end if;$n$)
  ) x(sig, pin, a, b) loop
    v_def := replace(pg_get_functiondef(r.sig::regprocedure), chr(13), '');
    if strpos(v_def, 'ONE-DEPTH-RULE (3600-one-depth-rule.sql)') > 0 then continue; end if;
    v_md5 := md5(regexp_replace(v_def, '[[:space:]]+', ' ', 'g'));
    if v_md5 <> r.pin then raise exception 'PIN: % moved: md5 % - re-derive', r.sig, v_md5; end if;
    if length(v_def) - length(replace(v_def, r.a, '')) <> length(r.a) then raise exception 'SPLICE: % does not hold its anchor once', r.sig; end if;
    execute replace(v_def, r.a, r.b);
  end loop;
end $mig$;

-- ── §3b WHO MAY CALL WHAT ────────────────────────────────────────────────────
revoke all on function public.hr_danger_deepest(text, text, int), public.hr_plan_risk_follows() from public, anon, authenticated, service_role;
do $mig$
declare v_role text;
begin
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function public.hr_plan_risk_follows() from %I', v_role); end if;
  end loop;
end $mig$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), executed and rolled back ──
-- (a) no plan holds a Risk its limit does not make, and a room's pick is never lost. (b) the limit moves the Risk, both ways; a safer Risk alone puts the limit back.
-- (c) the deepest step of each stance under each limit. (d) nobody new may run any of it. (e) an older page's Risk press: the fighting one changes nothing, a safer one goes
-- back to the last safe Depth, and the answer is the plan's own. (f) a lead passed on takes nobody deeper than the old leader's limit.
do $chk$
declare v_u constant uuid := '000000c0-0000-4000-a000-000000003600'; v_b constant uuid := '000000c1-0000-4000-a000-000000003600'; v_pid uuid; v_g text; v_top int; v_deep int; v jsonb; r record; x public.hr_danger_rules%rowtype; v_fight text;
begin
  select * into x from public.hr_danger_rules where id;
  select s.risk into v_fight from public.hr_danger_stances s where not s.break_off order by s.rank limit 1;
  if exists (select 1 from public.hero_plans hp where hp.risk is not null and hp.risk <> case when coalesce(hp.depth_limit, x.depth_limit_start) > x.depth_limit_start then v_fight else x.default_risk end
                or hp.risk is null and hp.depth_limit > x.depth_limit_start) then raise exception 'one-depth §4(a): a plan''s Risk is not its limit''s'; end if;
  select g.hunt_id, g.top_step, g.deep_steps into v_g, v_top, v_deep from public.hr_danger_grounds g where g.deep_steps > 0 order by g.hunt_id limit 1;
  for r in select * from (values (x.default_risk, 1000, x.depth_limit_start), (x.default_risk, x.depth_limit_min, x.depth_limit_min), (x.default_risk, null, x.depth_limit_start),
                                 (v_fight, x.depth_limit_start + 3, x.depth_limit_start + 3), (v_fight, null, x.depth_limit_start)) q(risk, lim, want) loop
    if public.hr_danger_deepest(v_g, r.risk, r.lim) is distinct from least(x.step_max, v_top + v_deep * (r.want - x.depth_limit_min)) then
      raise exception 'one-depth §4(c): % under % may stand at %, not Depth %', r.risk, r.lim, public.hr_danger_deepest(v_g, r.risk, r.lim), r.want; end if;
  end loop;
  begin
    insert into auth.users (id) values (v_u);
    insert into public.player_state (user_id, slot) values (v_u, 0);
    insert into public.hero_plans (user_id, slot, depth_limit) values (v_u, 0, x.depth_limit_start + 1);
    select to_jsonb(hp) into v from public.hero_plans hp where hp.user_id = v_u;
    if v->>'risk' is distinct from v_fight then raise exception 'one-depth §4(b): a limit past the last safe Depth left the Risk %', v->'risk'; end if;
    update public.hero_plans set risk = x.default_risk where user_id = v_u;
    select to_jsonb(hp) into v from public.hero_plans hp where hp.user_id = v_u;
    if v->>'depth_limit' is not null or v->>'risk' is distinct from x.default_risk then raise exception 'one-depth §4(b): a safer Risk left %', v; end if;
    update public.hero_plans set depth_limit = x.depth_limit_start + 1 where user_id = v_u;
    update public.hero_plans set depth_limit = x.depth_limit_start where user_id = v_u;
    select to_jsonb(hp) into v from public.hero_plans hp where hp.user_id = v_u;
    if v->>'risk' is distinct from x.default_risk then raise exception 'one-depth §4(b): the last safe Depth left the Risk %', v->'risk'; end if;
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', v_u, 'role', 'authenticated')::text, true);
    v := public.hr_hunt_risk_set(0, v_fight, gen_random_uuid());
    if v->>'risk' is distinct from x.default_risk or (select hp.depth_limit from public.hero_plans hp where hp.user_id = v_u) is distinct from x.depth_limit_start then
      raise exception 'one-depth §4(e): an older page''s fighting Risk at the last safe Depth answered %', v - 'envelope'; end if;
    update public.hero_plans set depth_limit = 40 where user_id = v_u;
    v := public.hr_hunt_risk_set(0, v_fight, gen_random_uuid());
    if v->>'risk' is distinct from v_fight or (select hp.depth_limit from public.hero_plans hp where hp.user_id = v_u) is distinct from 40 then
      raise exception 'one-depth §4(e): an older page''s fighting Risk moved a limit of 40: %', v - 'envelope'; end if;
    v := public.hr_hunt_risk_set(0, x.default_risk, gen_random_uuid());
    if v->>'risk' is distinct from x.default_risk or (select hp.depth_limit from public.hero_plans hp where hp.user_id = v_u) is not null then
      raise exception 'one-depth §4(e): an older page''s safer Risk left a limit of 40: %', v - 'envelope'; end if;
    insert into auth.users (id) values (v_b);
    insert into public.player_state (user_id, slot) values (v_b, 0);
    insert into public.friend_links (user_lo, user_hi) values (least(v_u, v_b), greatest(v_u, v_b));
    for r in select * from (values (x.depth_limit_start + 1, 100, x.depth_limit_start + 1), (x.depth_limit_min, 100, x.depth_limit_min), (100, x.depth_limit_start, x.depth_limit_start), (null, 100, x.depth_limit_start)) q(had, own, want) loop
      delete from public.hero_plans where user_id in (v_u, v_b);
      insert into public.hero_plans (user_id, slot, depth_limit) values (v_u, 0, r.had), (v_b, 0, r.own);
      v_pid := public.hr_party_open(v_u, 0);
      perform public.hr_party_seat_into(v_pid, v_b, 0);
      update public.hunt_party_members set joined_at = now() - interval '10 hours' where party_id = v_pid and user_id = v_u;
      if not public.hr_party_lead_pass(v_pid, public.hr_party_away_after(), v_b, 0) then raise exception 'one-depth §4(f): the lead did not pass'; end if;
      if (select hp.depth_limit from public.hero_plans hp where hp.user_id = v_b) is distinct from r.want then
        raise exception 'one-depth §4(f): a lead from % to % plays %', r.had, r.own, (select hp.depth_limit from public.hero_plans hp where hp.user_id = v_b); end if;
      delete from public.hunt_party_members where party_id = v_pid;
      update public.hunt_parties set closed_at = now() where id = v_pid;
    end loop;
    raise exception 'ROLLBACK-OK';
  exception when others then
    if sqlerrm <> 'ROLLBACK-OK' then raise; end if;
  end;
  if exists (select 1 from auth.users where id in (v_u, v_b)) then raise exception 'one-depth §4: the probe leaked'; end if;
  perform public.hr_assert_grant_hygiene(true);
end $chk$;
