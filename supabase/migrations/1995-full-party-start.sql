-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1995-full-party-start.sql — A FULL PARTY OPENS WHERE THE FULL PARTY LAST HELD, NOT WHERE THE HEROES LEFT BEHIND ENDED
--
-- STATUS: supabase/migration-notes/1995-full-party-start.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name; before 1996-full-party-start-gold-estimate.generated.sql, which reads §2.
--   After 1929-depth-limit.sql and 1947-depth-at-the-end.sql, whose three bodies §3 restates.
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-295.
--
-- WHY. A hunt opens a margin (hr_danger_rules.start_margin) under the LOWEST step any of its heroes last held on the ground. A hero died at step 171, the
--   other three hunted on for four hours and ended at 6 and 24, and the next hunt of all four opened at step 0 (owner, 2026-12-24: "if i've already made
--   it to 20 with this party why can't i go back higher?", and "yeah" to starting a few Depths below where the full party last held).
-- WHAT. When every seat of a party of two or more goes in on one press, the hunt opens at the deeper of
--     the start it has today, and
--     a margin under the step THE SAME HEROES, all of them and nobody else, last stood at together on this ground: the step as the first of them left, died
--     or filled a bag (hunt_sessions.danger_end of that session; for a death the step of the fight it died in, not the Depths the death then cost the others).
--   Any other company keeps today's rule: a hero more, a hero fewer, another hero in a seat, a hero alone, a party whose seats go in one by one, and a party
--   whose newest hunt there had somebody else in it, until it has hunted there by itself again.
--   hunt_sessions.party_end  NEW: how many heroes stood in the hunt as this one left, stamped by the end.
--   hr_danger_whole(party, hunt)               NEW, internal: that step, for each ground or one.
--   hr_danger_opens(user, slot, party, hunt)   NEW, internal: where a company opens on each ground. The section and the gold estimate read it.
--   hr_danger_freeze, hr_danger_end_stamp, hr_danger_view restated whole with their one arm each; `danger` gains `party`.
-- HUNTS ENDED BEFORE THIS FILE have no party_end: their company is read off the sessions still held, so nothing is written for anyone.
-- SAFETY. The margin is the one every start has. Opening too deep corrects itself: a hero lost at the opening step sets the next opening a margin lower.
-- EXPLOIT DELTA. No verb, no argument, no client value. Ending a whole party at that step opens the next hunt at the same place today, so letting a hero die
--   or leave buys no deeper start than bringing everyone home. The heroes left behind keep their own steps for any other company.
-- RETENTION. A hero keeps its last 20 hunts (hr_hunt_limit sessions_kept): past them the party opens by today's rule.
-- COST. The start: one read, once a hunt. The section and the gold estimate, in a party only: the seats' kept hunts (at most 20 a hero, hunt_sessions_char_recent),
--   read once and joined to themselves: 3 to 5 ms on a state read of a four with 20 kept hunts each (PGlite, the security review's run). One count an end.
-- EDGE: none, the engine plays the step it is handed. CLIENT: either order; without the key the window reads its own hero's step, as today.
-- REVERSIBLE, IN THIS ORDER: re-apply 1944-weapon-abilities-gold-estimate.generated.sql first (1996's gold estimate reads hr_danger_opens, and a state read throws
--   without it), then restate the three images §0 names, then drop the two functions and the column.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 THE PINS: each body the image this file was written over, or this file's own (a second apply) ──
do $mig$
declare r record; v_src text;
begin
  for r in select * from (values
    ('public.hr_danger_freeze()', '7456169b967aa14a6427c5d494a34172'),
    ('public.hr_danger_view(uuid,integer)', 'c834b644aaf1cb0c2d92fac7e18d13be'),
    ('public.hr_danger_end_stamp()', '97d5ebec7e097f91d8b5bca84049252b')) p(sig, pre) loop
    v_src := (select replace(prosrc, chr(13), '') from pg_proc where oid = to_regprocedure(r.sig));
    if v_src is null then raise exception 'PIN: % is missing', r.sig; end if;
    if md5(v_src) is distinct from r.pre and position('FULL-PARTY-START (1995-full-party-start.sql)' in v_src) = 0 then
      raise exception 'PIN: % is neither the image this file was written over (%) nor its own: md5 % - another file moved it; re-derive', r.sig, r.pre, md5(v_src); end if;
  end loop;
end $mig$;

-- ── §1 THE FACT ──
alter table public.hunt_sessions add column if not exists party_end smallint;
alter table public.hunt_sessions drop constraint if exists hunt_sessions_party_end_ck;
alter table public.hunt_sessions add constraint hunt_sessions_party_end_ck check (party_end is null or party_end >= 1);
comment on column public.hunt_sessions.party_end is '1995-full-party-start.sql: how many heroes stood in the hunt as this one left it, itself among them (hr_danger_end_stamp); null off the scale and on a hunt that ended before that file.';

-- ── §2 WHERE A COMPANY OPENS ──
create or replace function public.hr_danger_whole(p_party uuid, p_hunt text default null)
returns table (hunt_id text, step int)
language plpgsql stable set search_path = public, pg_catalog as $fn$
#variable_conflict use_column
declare v_n int; v_now timestamptz := date_trunc('milliseconds', now());
begin
  -- FULL-PARTY-START (1995-full-party-start.sql): the step this party's heroes, all of them and nobody else, last stood at together on each ground: the end of the
  -- first of them to go (danger_end). The newest hunt every seat stood in decides, not the deepest: one that had somebody else in it too gives no step, and
  -- never hands over to an older, deeper one. A party of one has none.
  select count(*) into v_n from public.hunt_party_members m where m.party_id = p_party;
  if v_n < 2 then return; end if;
  return query
  with s as materialized (
    -- the seats' kept hunts; one still open that this very press opened is not a hunt anyone has stood in
    select h.hunt_id, h.instance_id, h.user_id, h.slot, h.entered_at, h.ended_at, h.danger_end, h.party_end
      from public.hunt_party_members a join public.hunt_sessions h on h.user_id = a.user_id and h.slot = a.slot
     where a.party_id = p_party and (p_hunt is null or h.hunt_id = p_hunt) and (h.ended_at is not null or h.entered_at < v_now)),
  w as (
    -- the newest end every seat stood at, whoever else stood there
    select distinct on (e.hunt_id) e.hunt_id, e.instance_id, e.ended_at, e.danger_end, e.party_end
      from s e join s o on o.instance_id = e.instance_id and o.hunt_id = e.hunt_id and o.entered_at < e.ended_at and coalesce(o.ended_at, 'infinity'::timestamptz) >= e.ended_at
     where e.ended_at is not null and e.danger_end is not null
     group by e.hunt_id, e.instance_id, e.ended_at, e.danger_end, e.party_end, e.user_id, e.slot
    having count(distinct (o.user_id, o.slot)) = v_n
     order by e.hunt_id, e.ended_at desc, e.party_end desc nulls last, e.danger_end)
  -- ...and nobody else did
  select w.hunt_id, w.danger_end from w
   where coalesce(w.party_end, v_n) = v_n
     and (w.party_end is not null
          or not exists (select 1 from public.hunt_sessions o where o.instance_id = w.instance_id and o.hunt_id = w.hunt_id
                            and o.entered_at < w.ended_at and coalesce(o.ended_at, 'infinity'::timestamptz) >= w.ended_at
                            and not exists (select 1 from public.hunt_party_members b where b.party_id = p_party and b.user_id = o.user_id and b.slot = o.slot)));
end $fn$;

create or replace function public.hr_danger_opens(p_user uuid, p_slot int, p_party uuid, p_hunt text default null)
returns table (hunt_id text, open int, whole int)
language plpgsql stable set search_path = public, pg_catalog as $fn$
#variable_conflict use_column
declare v_margin int;
begin
  -- FULL-PARTY-START (1995-full-party-start.sql): the step hr_danger_freeze opens this company at on each scale ground: the least over its heroes of the held step
  -- less the margin (the floor for a hero who never held one), or a margin under the step the whole party last held, whichever is deeper. `whole` is that
  -- step where it decides, else null. The Risk and Depth Limit (1929) hold it where the hunt starts, and the page caps it by the viewer's own plan (a follower of
  -- another player's hero may read its own limit, display only).
  select r.start_margin into v_margin from public.hr_danger_rules r where r.id;
  return query
  select b.hunt_id, greatest(b.low, w.step - coalesce(v_margin, 0)), case when w.step - coalesce(v_margin, 0) > b.low then w.step end
    from (select d.hunt_id, greatest(0, coalesce(min(case when k.danger_held is null then coalesce(d.floor_step, 0) else k.danger_held - coalesce(v_margin, 0) end), 0))::int as low
            from public.hr_danger_grounds d
            cross join (select m.user_id, m.slot from public.hunt_party_members m where m.party_id = p_party union select p_user, p_slot) s
            left join public.hunt_density k on k.user_id = s.user_id and k.slot = s.slot and k.hunt_id = d.hunt_id
           where p_hunt is null or d.hunt_id = p_hunt
           group by d.hunt_id) b
    left join public.hr_danger_whole(p_party, p_hunt) w on w.hunt_id = b.hunt_id;
end $fn$;

-- ── §3 THE THREE BODIES, restated whole ──
create or replace function public.hr_danger_freeze()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_i public.hunt_instances%rowtype; v_lu uuid; v_ls int; v_room text; v_risk text; v_start int; v_margin int; v_floor int; v_limit int;
begin
  -- DANGER-SCALE (1056-danger-scale.sql): the instance's first session (density still null: hr_hunt_density_freeze fires after this one,
  -- by name) freezes the leader's stance and the start step; nothing writes them again until a restart nulls density.
  select * into v_i from public.hunt_instances where id = new.instance_id;
  if not found then return null; end if;
  if v_i.density is not null then
    -- FULL-PARTY-START (1995-full-party-start.sql): THE LAST SEAT OF THE PARTY IS IN, in the one press that opened the hunt (every open session entered at this
    -- instant, and no window played: no world). The four that held a step together open a margin under it, when that is deeper than the lowest of their own
    -- steps froze. Asked only once every seat stands in the hunt, so a party short of a hero never opens where the whole one held.
    if v_i.risk is not null and v_i.world is null and v_i.danger = v_i.danger_top
       and not exists (select 1 from public.hunt_sessions h where h.instance_id = new.instance_id and h.ended_at is null and h.entered_at <> new.entered_at)
       and not exists (select 1 from public.hunt_party_members m where m.party_id = new.instance_id
                          and not exists (select 1 from public.hunt_sessions h where h.instance_id = new.instance_id and h.user_id = m.user_id and h.slot = m.slot and h.ended_at is null)) then
      -- (DEPTH-LIMIT, 1929: never past what the Risk and limit this hunt froze allow. Held inside the read: least() skips a null, and no shared step must stay null)
      select least(w.step - coalesce((select r.start_margin from public.hr_danger_rules r where r.id), 0), public.hr_danger_deepest(v_i.hunt_id, v_i.risk, v_i.depth_limit))
        into v_start from public.hr_danger_whole(new.instance_id, v_i.hunt_id) w;
      if v_start > v_i.danger then update public.hunt_instances set danger = v_start, danger_top = v_start where id = new.instance_id; end if;
    end if;
    return null;
  end if;
  select p.leader_user, p.leader_slot into v_lu, v_ls from public.hunt_parties p where p.id = new.instance_id and p.closed_at is null;
  -- BOSS-ROOM-RISK (1117-boss-room-risk.sql; 12-targets 15.2 BR-1): a boss room stands on no Danger step, so its Risk is the leader's for that
  -- room (hr_room_risk_of: the pick, else the plan's, else the default), frozen here in the same insert that opens it, and the step stays null.
  -- ONE HUNT, ONE WRITE OF ALL FOUR (QA pass 12): a party's instance outlives its hunts, so the row still holds what the last one froze, and a
  -- ground's Risk and a room's never stand together (hunt_instances_room_risk_ck). Everything is read first, then written at once: a room or a
  -- ground off the scale by the first update, a ground on it by the last. Neither leaves the last hunt's behind for a second write to clear.
  v_room := public.hr_room_risk_of(coalesce(v_lu, new.user_id), coalesce(v_ls, new.slot), v_i.hunt_id);
  select hp.risk, hp.depth_limit into v_risk, v_limit from public.hero_plans hp where hp.user_id = coalesce(v_lu, new.user_id) and hp.slot = coalesce(v_ls, new.slot);
  -- DANGER-FALLS (1057-danger-falls.sql): on a ground the scale opens on, a plan that names no stance plays the catalogue's default
  -- (hr_danger_rules.default_risk, src/data/danger.js DEFAULT_RISK: 02 package 8, the first party ground runs on Steady); no verb first
  if v_risk is null and exists (select 1 from public.hr_danger_grounds g where g.hunt_id = v_i.hunt_id) then
    select r.default_risk into v_risk from public.hr_danger_rules r where r.id;
  end if;
  if v_room is not null or v_risk is null or not exists (select 1 from public.hr_danger_stances s where s.risk = v_risk)
     or not exists (select 1 from public.hr_danger_grounds g where g.hunt_id = v_i.hunt_id) then
    if v_i.risk is not null or v_i.room_risk is distinct from v_room then
      update public.hunt_instances set risk = null, danger = null, danger_top = null, depth_limit = null, room_risk = v_room where id = new.instance_id; end if;
    return null;
  end if;
  select r.start_margin into v_margin from public.hr_danger_rules r where r.id;
  -- FIRST-HUNT-FLOOR (1105-first-hunt-floor.sql; 12-targets 3.1 and C-8): a hero who never held a step on this ground opens at the
  -- band's floor (hr_danger_grounds.floor_step), not step 0; a hero who held one opens a margin under it, as before, even under the
  -- floor (its saved depth is kept). The party opens at the lowest of its heroes' starts.
  select g.floor_step into v_floor from public.hr_danger_grounds g where g.hunt_id = v_i.hunt_id;
  select greatest(0, coalesce(min(case when d.danger_held is null then coalesce(v_floor, 0)
                                       else d.danger_held - coalesce(v_margin, 0) end), 0)) into v_start
    from (select m.user_id, m.slot from public.hunt_party_members m where m.party_id = new.instance_id
          union select new.user_id, new.slot) s
    left join public.hunt_density d on d.user_id = s.user_id and d.slot = s.slot and d.hunt_id = v_i.hunt_id;
  -- WORLD-BOSS (1562-world-boss.sql): his strength follows the party's Level, so a first hunt opens a margin under what that Level calls for.
  if v_i.session_mode = 'world_boss' then
    v_start := greatest(v_start, coalesce(v_floor, 0), coalesce((select public.hr_world_boss_called(max(public.hr_level_of(s.user_id, s.slot)))
                 from (select m.user_id, m.slot from public.hunt_party_members m where m.party_id = new.instance_id
                       union select new.user_id, new.slot) s), 0) - coalesce(v_margin, 0));
  end if;
  -- DEPTH-LIMIT (1929-depth-limit.sql): frozen with the Risk, and a start held from past the ground's top opens there on Bold alone
  v_limit := coalesce(v_limit, (select r.depth_limit_start from public.hr_danger_rules r where r.id));
  v_start := least(v_start, public.hr_danger_deepest(v_i.hunt_id, v_risk, v_limit));
  update public.hunt_instances set risk = v_risk, danger = v_start, danger_top = v_start, depth_limit = v_limit, room_risk = null where id = new.instance_id;
  return null;
end $fn$;

create or replace function public.hr_danger_end_stamp()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_i public.hunt_instances%rowtype; v_w jsonb; v_p jsonb; v_e jsonb; v_step int; v_risk text; v_rep jsonb; v_held int; v_died bigint;
begin
  -- DANGER-SCALE (1056-danger-scale.sql): a session on the scale ends with the stance and step its hunt stood at, and the hero's held step there.
  select * into v_i from public.hunt_instances where id = new.instance_id;
  if not found or v_i.risk is null then return new; end if;
  v_w := public.hr_danger_world(v_i.world);
  v_step := coalesce(case when jsonb_typeof(v_w->'step') = 'number' then (v_w->>'step')::int end, v_i.danger, 0);
  v_risk := coalesce(nullif(v_w->>'risk', ''), v_i.risk);
  -- DEPTH-AT-END (1947-depth-at-the-end.sql): the stored world is the save before's. A hunt that ends inside a settle ends at the step and Risk this hero left at
  --   (hr.danger_window `ends`, this settle's own), held to the highest step the settle proved, to the deepest that Risk may stand at, and to the Risk it froze.
  v_p := nullif(current_setting('hr.danger_window', true), '')::jsonb;
  if v_p->>'instance' = new.instance_id::text then v_e := v_p->'ends'->(new.id::text); end if;
  if jsonb_typeof(v_e->'step') = 'number' and jsonb_typeof(v_p->'hi') = 'number'
     and exists (select 1 from public.hr_danger_stances s join public.hr_danger_stances f on f.risk = v_i.risk where s.risk = v_e->>'risk' and s.rank <= f.rank) then
    v_risk := v_e->>'risk';
    v_step := least(floor((v_e->>'step')::numeric), (v_p->>'hi')::int, public.hr_danger_deepest(v_i.hunt_id, v_risk, v_i.depth_limit))::int;
  end if;
  new.risk_end := v_risk;
  new.danger_end := greatest(0, v_step);
  -- DEPTH-RECORDS (1643-hunt-depth-records.sql): the Risk it was entered on, which a death never changes
  new.risk_from := v_i.risk;
  -- FULL-PARTY-START (1995-full-party-start.sql): how many heroes stood in the hunt as this one left it, itself among them
  new.party_end := 1 + (select count(*) from public.hunt_sessions h where h.instance_id = new.instance_id and h.hunt_id = new.hunt_id and h.id <> new.id
                           and h.entered_at < new.ended_at and coalesce(h.ended_at, 'infinity'::timestamptz) >= new.ended_at);
  -- DEPTH-LIMIT (1929-depth-limit.sql): the hero's records on this ground, off the hunt's own report (hr_hunt_report_ok bounded both): the deepest
  -- step held, only ever raised, and the last death's step and instant, only ever a later one. The window that ends it is not in the tally yet: folded here.
  select t.report into v_rep from public.hunt_session_tally t where t.session_id = new.id;
  if v_e is not null then v_rep := public.hr_hunt_report_add(v_rep, v_e->'report'); end if;
  v_held := case when jsonb_typeof(v_rep->'held') = 'number' then (v_rep->>'held')::int end;
  v_died := case when jsonb_typeof(v_rep->'died') = 'object' then (v_rep->'died'->>'at')::bigint end;
  insert into public.hunt_density as d (user_id, slot, hunt_id, density, danger_held, deepest_held, died_step, died_at, updated_at)
    values (new.user_id, new.slot, v_i.hunt_id, 0, greatest(0, v_step), v_held, case when v_died is not null then (v_rep->'died'->>'from')::int end,
            to_timestamp(v_died / 1000.0), now())
    on conflict (user_id, slot, hunt_id) do update set danger_held = excluded.danger_held, deepest_held = greatest(d.deepest_held, excluded.deepest_held),
      died_step = case when excluded.died_at > coalesce(d.died_at, '-infinity') then excluded.died_step else d.died_step end,
      died_at = greatest(d.died_at, excluded.died_at);
  return new;
end $fn$;

create or replace function public.hr_danger_view(p_user uuid, p_slot integer)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
declare v_i public.hunt_instances%rowtype; v_w jsonb; v_play jsonb; v_pid uuid; v_party jsonb;
begin
  -- DANGER-SCALE (1056-danger-scale.sql): the `danger` section. Every number the server's: the plan's stance, each ground's held step,
  -- and while hunting on the scale the frozen stance and start with the stored world's stance, step and cool-down.
  select i.* into v_i from public.hunt_sessions h join public.hunt_instances i on i.id = h.instance_id
   where h.user_id = p_user and h.slot = p_slot and h.ended_at is null limit 1;
  if found and v_i.risk is not null then
    v_w := public.hr_danger_world(v_i.world);
    v_play := jsonb_build_object('hunt', v_i.hunt_id, 'from', v_i.risk, 'start', v_i.danger, 'limit', coalesce(v_i.depth_limit, (select r.depth_limit_start from public.hr_danger_rules r where r.id)),
      'risk', coalesce(nullif(v_w->>'risk', ''), v_i.risk),
      'step', coalesce(case when jsonb_typeof(v_w->'step') = 'number' then (v_w->>'step')::int end, v_i.danger),
      'cool', coalesce(case when jsonb_typeof(v_w->'cool') = 'number' then (v_w->>'cool')::int end, 0));
  end if;
  -- FULL-PARTY-START (1995-full-party-start.sql): where this hero's PARTY opens, on each ground the hero holds a step on, and the step it last held with every
  -- seat there where that is what decides it. No key outside a party of two or more, and none for a ground its every seat is hunting now.
  v_pid := public.hr_hunt_party_of(p_user, p_slot);
  if (select count(*) from public.hunt_party_members m where m.party_id = v_pid) >= 2 then
    select jsonb_object_agg(o.hunt_id, jsonb_build_object('open', o.open) || case when o.whole is null then '{}'::jsonb else jsonb_build_object('held', o.whole) end order by o.hunt_id)
      into v_party from public.hr_danger_opens(p_user, p_slot, v_pid) o
     where exists (select 1 from public.hunt_density d where d.user_id = p_user and d.slot = p_slot and d.hunt_id = o.hunt_id and d.danger_held is not null)
       and not exists (select 1 from public.hunt_instances i where i.id = v_pid and i.hunt_id = o.hunt_id
                          and not exists (select 1 from public.hunt_party_members m where m.party_id = v_pid
                                             and not exists (select 1 from public.hunt_sessions h where h.instance_id = v_pid and h.user_id = m.user_id and h.slot = m.slot and h.ended_at is null)));
  end if;
  return jsonb_build_object(
    'risk', (select hp.risk from public.hero_plans hp where hp.user_id = p_user and hp.slot = p_slot),
    -- DEPTH-LIMIT (1929-depth-limit.sql): the plan's limit on Bold, and each ground's records: the deepest step held, the last death's step and instant
    'limit', coalesce((select hp.depth_limit from public.hero_plans hp where hp.user_id = p_user and hp.slot = p_slot), (select r.depth_limit_start from public.hr_danger_rules r where r.id)),
    'deepest', coalesce((select jsonb_object_agg(d.hunt_id, d.deepest_held order by d.hunt_id) from public.hunt_density d
                          where d.user_id = p_user and d.slot = p_slot and d.deepest_held is not null), '{}'::jsonb),
    'deaths', coalesce((select jsonb_object_agg(d.hunt_id, jsonb_build_array(d.died_step, (extract(epoch from d.died_at) * 1000)::bigint) order by d.hunt_id)
                          from public.hunt_density d where d.user_id = p_user and d.slot = p_slot and d.died_at is not null), '{}'::jsonb),
    -- BOSS-ROOM-RISK (1117-boss-room-risk.sql): the pick remembered for each boss room ({ room's hunt: stance }); none, the room plays `risk`'s
    'rooms', coalesce((select hp.room_risk from public.hero_plans hp where hp.user_id = p_user and hp.slot = p_slot), '{}'::jsonb),
    'held', coalesce((select jsonb_object_agg(d.hunt_id, d.danger_held order by d.hunt_id) from public.hunt_density d
                       where d.user_id = p_user and d.slot = p_slot and d.danger_held is not null), '{}'::jsonb),
    'playing', v_play) || case when v_party is null then '{}'::jsonb else jsonb_build_object('party', v_party) end;
end $fn$;

do $grants$
declare v_sig text; v_role text;
begin
  foreach v_sig in array array['public.hr_danger_whole(uuid,text)', 'public.hr_danger_opens(uuid,integer,uuid,text)', 'public.hr_danger_freeze()',
                               'public.hr_danger_end_stamp()', 'public.hr_danger_view(uuid,integer)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
end $grants$;
update public.hr_state_sections set note = '1995-full-party-start.sql: this hero''s Danger scale, { risk: the plan''s stance | null, limit, deepest, deaths, rooms, held: { <hunt_id>: step }, playing: null | { hunt, from, risk, start, step, cool, limit }, party?: { <hunt_id>: { open, held? } } }'
 where key = 'danger';

-- ── §4 SELF-CHECK (CLAUDE.md §4), executed and rolled back ──
-- (a) three heroes stood at 171, one died, the others ended at 24 and 6: the section says 151 and 171, and the leader's Start opens all three at 151.
-- (b) the ends stamp how many stood there, and that hunt is now the one that counts. (c) a hero more, (d) a hero fewer, (e) a stranger who stood in that
-- hunt, counted or read off its row, (f) a hero who goes in alone: today's rule. (g) a whole party that ends shallower opens from there, never the deepest.
-- (h) no role runs the two reads or the three bodies.
do $chk$
declare
  c_u constant uuid[] := array['000000c0-0000-4000-a000-000000019951', '000000c0-0000-4000-a000-000000019952', '000000c0-0000-4000-a000-000000019953', '000000c0-0000-4000-a000-000000019954']::uuid[];
  k constant text := '000000c1-0000-4000-b000-0000';
  v jsonb; v_g text := 'coppercap_warrens'; v_pid uuid; v_old uuid := gen_random_uuid(); v_margin int; i int; r record; v_sig text; v_role text;
begin
  select x.start_margin into v_margin from public.hr_danger_rules x where x.id;
  if not exists (select 1 from public.hr_danger_grounds g where g.hunt_id = v_g) then select g.hunt_id into v_g from public.hr_danger_grounds g order by g.hunt_id limit 1; end if;
  begin
    update public.hr_hunt_config set enabled = true where id;
    for i in 1 .. 4 loop
      insert into auth.users (id) values (c_u[i]) on conflict (id) do nothing;
      insert into public.profiles (id, display_name) values (c_u[i], 'Probe Whole ' || i) on conflict (id) do update set display_name = excluded.display_name;
      insert into public.hr_access_allowlist (user_id, note) values (c_u[i], 'full-party-start probe') on conflict (user_id) do nothing;
      perform set_config('request.jwt.claim.sub', c_u[i]::text, true);
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'full-party-start: hr_create_character refused: %', v; end if;
      update public.player_state set active_kind = 'idle', active_id = null, level_xp = public.hr_char_xp_for_level(60) where user_id = c_u[i] and slot = 0;
    end loop;
    v_pid := public.hr_party_open(c_u[1], 0);
    perform public.hr_party_seat_into(v_pid, c_u[2], 0);
    perform public.hr_party_seat_into(v_pid, c_u[3], 0);
    -- the hunt that lost one, ended before this file (no party_end)
    insert into public.hunt_instances (id, hunt_id, kind, settled_to, next_swing_at) values (v_old, v_g, 'party', now(), now());
    for i in 1 .. 3 loop
      insert into public.hunt_sessions (user_id, slot, hunt_id, instance_id, seat, entered_at, hunt_from, settled_to, next_swing_at, ended_at, end_reason, risk_end, danger_end)
        select c_u[i], 0, v_g, v_old, i - 1, now() - interval '10 hours', now() - interval '10 hours', t.fin, t.fin, t.fin, case when i = 1 then 'died' else 'left' end, 'bold', (array[171, 24, 6])[i]
          from (select now() - make_interval(hours => (array[8, 4, 5])[i]) as fin) t;
      insert into public.hunt_density (user_id, slot, hunt_id, density, danger_held) values (c_u[i], 0, v_g, 0, (array[171, 24, 6])[i])
        on conflict (user_id, slot, hunt_id) do update set danger_held = excluded.danger_held;
    end loop;

    -- (a)
    for i in 1 .. 3 loop
      v := public.hr_danger_view(c_u[i], 0)->'party'->v_g;
      if v is distinct from jsonb_build_object('open', 171 - v_margin, 'held', 171) then raise exception 'full-party-start §4(a): hero % reads %', i, v; end if;
    end loop;
    -- (e) a stranger stood there too: read off its row, then counted
    insert into public.hunt_sessions (user_id, slot, hunt_id, instance_id, seat, entered_at, hunt_from, settled_to, next_swing_at, ended_at, end_reason, risk_end, danger_end)
      values (c_u[4], 0, v_g, v_old, 3, now() - interval '9 hours', now() - interval '9 hours', now() - interval '7 hours', now(), now() - interval '7 hours', 'left', 'bold', 51);
    if exists (select 1 from public.hr_danger_whole(v_pid, v_g)) then raise exception 'full-party-start §4(e): a hunt a fourth hero stood in counts for the three'; end if;
    delete from public.hunt_sessions where user_id = c_u[4];
    update public.hunt_sessions set party_end = 4 where user_id = c_u[1] and instance_id = v_old;
    if (select w.step from public.hr_danger_whole(v_pid, v_g) w) is not null then raise exception 'full-party-start §4(e): a hunt that counted four counts for the three'; end if;
    update public.hunt_sessions set party_end = null where user_id = c_u[1] and instance_id = v_old;
    -- (c) a hero more
    perform public.hr_party_seat_into(v_pid, c_u[4], 0);
    if exists (select 1 from public.hr_danger_whole(v_pid, v_g)) then raise exception 'full-party-start §4(c): a party with a fourth hero opens where the three held'; end if;
    delete from public.hunt_party_members where party_id = v_pid and user_id = c_u[4];
    -- (d) a hero fewer
    begin
      delete from public.hunt_party_members where party_id = v_pid and user_id = c_u[3];
      if exists (select 1 from public.hr_danger_whole(v_pid, v_g)) then raise exception 'full-party-start §4(d): two of the three open where the three held'; end if;
      raise exception using errcode = 'HR951', message = 'back';
    exception when sqlstate 'HR951' then null; end;

    -- (f) the leader alone, its seats still home: the lowest of their own steps
    begin
      perform set_config('request.jwt.claim.sub', c_u[1]::text, true);
      update public.hunt_parties set hunt_id = v_g where id = v_pid;
      v := public.hr_hunt_enter(0, v_g, '[]'::jsonb, 0, null, (k || '00000f01')::uuid);
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'full-party-start §4(f): the leader was refused: %', v; end if;
      if (select x.danger from public.hunt_instances x where x.id = v_pid) is distinct from 0 then
        raise exception 'full-party-start §4(f): a leader alone opened at %', (select x.danger from public.hunt_instances x where x.id = v_pid); end if;
      raise exception using errcode = 'HR951', message = 'back';
    exception when sqlstate 'HR951' then null; end;

    -- (a) THE START, through the leader's own verb
    perform set_config('request.jwt.claim.sub', c_u[1]::text, true);
    v := public.hr_hunt_party_start(0, v_g, (k || '00000a01')::uuid);
    if coalesce(v->>'ok', '') <> 'true' or (v->>'entered')::int <> 3 then raise exception 'full-party-start §4(a): the Start answered %', v; end if;
    select x.danger, x.danger_top, x.density into r from public.hunt_instances x where x.id = v_pid;
    if r.danger is distinct from 171 - v_margin or r.danger_top is distinct from 171 - v_margin then raise exception 'full-party-start §4(a): the three opened at % (top %)', r.danger, r.danger_top; end if;
    if public.hr_danger_view(c_u[1], 0)->'party' ? v_g then raise exception 'full-party-start §4(a): a ground all three hunt still says where they open'; end if;
    -- (b), (g) they all go home from there, one after another: the first to go is the step, and it is the newest
    for i in 1 .. 3 loop
      perform public.hr_hunt_close((select h.id from public.hunt_sessions h where h.user_id = c_u[i] and h.ended_at is null), 'left', now() + make_interval(mins => i), true);
    end loop;
    if (select array_agg(h.party_end order by h.ended_at) from public.hunt_sessions h where h.instance_id = v_pid) is distinct from array[3, 2, 1]::smallint[] then
      raise exception 'full-party-start §4(b): the ends counted %', (select array_agg(h.party_end order by h.ended_at) from public.hunt_sessions h where h.instance_id = v_pid); end if;
    if (select w.step from public.hr_danger_whole(v_pid, v_g) w) is distinct from 171 - v_margin then
      raise exception 'full-party-start §4(g): the three last held %', (select w.step from public.hr_danger_whole(v_pid, v_g) w); end if;
    raise exception using errcode = 'HR950', message = 'full-party-start self-check complete - rolling back';
  exception when sqlstate 'HR950' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id = any (c_u)) then raise exception 'full-party-start: a probe account leaked'; end if;
  -- (h)
  foreach v_sig in array array['public.hr_danger_whole(uuid,text)', 'public.hr_danger_opens(uuid,integer,uuid,text)', 'public.hr_danger_freeze()', 'public.hr_danger_end_stamp()', 'public.hr_danger_view(uuid,integer)'] loop
    foreach v_role in array array['anon', 'authenticated', 'service_role'] loop
      if has_function_privilege(v_role, v_sig, 'execute') then raise exception 'full-party-start §4(h): % runs %', v_role, v_sig; end if;
    end loop;
  end loop;
  perform public.hr_assert_grant_hygiene(true);
  raise notice 'full-party-start: a full party opens a margin under where it last stood together, every other company as before; all green';
end $chk$;

-- the security review's cases (S-295), each said by its letter: (i) a newer hunt with a guest in it decides, (j) a hero seated in the very press never stood there,
-- (k) seats that go in one by one, (l) a seat still home, (m) own steps deeper than the shared one, (n) a party of one,
-- (o) a party on Steady that stood past the ground's top together on Bold opens at the top, (p) one on Bold no deeper than its Depth Limit
do $chk$
declare
  c_u constant uuid[] := array['000000c0-0000-4000-a000-000000019951', '000000c0-0000-4000-a000-000000019952', '000000c0-0000-4000-a000-000000019953', '000000c0-0000-4000-a000-000000019954']::uuid[];
  v jsonb; v_g text := 'coppercap_warrens'; v_pid uuid; v_old uuid := gen_random_uuid(); v_new uuid := gen_random_uuid(); v_margin int; i int; v_at int; v_top int; v_red text[] := '{}';
begin
  select x.start_margin into v_margin from public.hr_danger_rules x where x.id;
  begin
    update public.hr_hunt_config set enabled = true where id;
    for i in 1 .. 4 loop
      insert into auth.users (id) values (c_u[i]) on conflict (id) do nothing;
      insert into public.profiles (id, display_name) values (c_u[i], 'Probe More ' || i) on conflict (id) do update set display_name = excluded.display_name;
      insert into public.hr_access_allowlist (user_id, note) values (c_u[i], 'full-party-start probe') on conflict (user_id) do nothing;
      perform set_config('request.jwt.claim.sub', c_u[i]::text, true);
      v := public.hr_create_character(0);
      update public.player_state set active_kind = 'idle', active_id = null, level_xp = public.hr_char_xp_for_level(60) where user_id = c_u[i] and slot = 0;
    end loop;
    v_pid := public.hr_party_open(c_u[1], 0);
    perform public.hr_party_seat_into(v_pid, c_u[2], 0);
    perform public.hr_party_seat_into(v_pid, c_u[3], 0);
    -- the hunt that held at 171, the first of the three to go counted three
    insert into public.hunt_instances (id, hunt_id, kind, settled_to, next_swing_at) values (v_old, v_g, 'party', now(), now()), (v_new, v_g, 'party', now(), now());
    for i in 1 .. 3 loop
      insert into public.hunt_sessions (user_id, slot, hunt_id, instance_id, seat, entered_at, hunt_from, settled_to, next_swing_at, ended_at, end_reason, risk_end, danger_end, party_end)
        select c_u[i], 0, v_g, v_old, i - 1, now() - interval '20 hours', now() - interval '20 hours', t.fin, t.fin, t.fin, 'left', 'bold', (array[171, 24, 6])[i], 4 - i
          from (select now() - make_interval(hours => (array[18, 16, 15])[i]) as fin) t;
      insert into public.hunt_density (user_id, slot, hunt_id, density, danger_held) values (c_u[i], 0, v_g, 0, (array[171, 24, 6])[i])
        on conflict (user_id, slot, hunt_id) do update set danger_held = excluded.danger_held;
    end loop;
    perform set_config('request.jwt.claim.sub', c_u[1]::text, true);

    -- (i) a NEWER hunt of the three, shallower, that a fourth hero walked into before the first of them went: the 171 no longer decides
    begin
      for i in 1 .. 3 loop
        insert into public.hunt_sessions (user_id, slot, hunt_id, instance_id, seat, entered_at, hunt_from, settled_to, next_swing_at, ended_at, end_reason, risk_end, danger_end, party_end)
          select c_u[i], 0, v_g, v_new, i - 1, now() - interval '10 hours', now() - interval '10 hours', t.fin, t.fin, t.fin, 'left', 'bold', 60, 5 - i
            from (select now() - make_interval(hours => (array[8, 7, 6])[i]) as fin) t;
      end loop;
      insert into public.hunt_sessions (user_id, slot, hunt_id, instance_id, seat, entered_at, hunt_from, settled_to, next_swing_at, ended_at, end_reason, risk_end, danger_end, party_end)
        values (c_u[4], 0, v_g, v_new, 3, now() - interval '9 hours', now() - interval '9 hours', now() - interval '5 hours', now(), now() - interval '5 hours', 'left', 'bold', 40, 1);
      select w.step into v_at from public.hr_danger_whole(v_pid, v_g) w;
      if v_at is not null then v_red := v_red || format('(i) a newer hunt a fourth hero stood in is skipped, and the three still open under %s', v_at); end if;
      raise exception using errcode = 'HR951', message = 'back';
    exception when sqlstate 'HR951' then null; end;

    -- (j) a hero who never stood there takes the third seat; the three it replaces ended a second ahead of the press
    begin
      update public.hunt_sessions set ended_at = date_trunc('milliseconds', now()) + interval '1 second', party_end = 3, danger_end = 171 where user_id = any (c_u) and instance_id = v_old;
      insert into public.hunt_instances (id, hunt_id, kind, settled_to, next_swing_at) values (v_pid, v_g, 'party', now(), now()) on conflict (id) do nothing;
      update public.hunt_sessions set instance_id = v_pid where user_id = any (c_u) and instance_id = v_old;
      delete from public.hunt_party_members where party_id = v_pid and user_id = c_u[3];
      perform public.hr_party_seat_into(v_pid, c_u[4], 0);
      v := public.hr_hunt_party_start(0, v_g, gen_random_uuid());
      select x.danger into v_at from public.hunt_instances x where x.id = v_pid;
      if (v->>'entered')::int is distinct from 3 then v_red := v_red || format('(j) CONTROL: the Start answered %s', left(v::text, 120)); end if;
      if v_at >= 171 - v_margin then v_red := v_red || format('(j) a hero who never stood there opened the party at %s', v_at); end if;
      raise exception using errcode = 'HR951', message = 'back';
    exception when sqlstate 'HR951' then null; end;

    -- (k) the leader goes in alone, the other two a second later by their own press: today's rule
    begin
      update public.hunt_parties set hunt_id = v_g where id = v_pid;
      v := public.hr_hunt_enter(0, v_g, '[]'::jsonb, 0, null, gen_random_uuid());
      update public.hunt_sessions set entered_at = entered_at - interval '1 second' where user_id = any (c_u) and instance_id = v_pid and ended_at is null;
      for i in 2 .. 3 loop
        perform set_config('request.jwt.claim.sub', c_u[i]::text, true);
        v := public.hr_hunt_enter(0, v_g, '[]'::jsonb, 0, null, gen_random_uuid());
        if coalesce(v->>'ok', '') <> 'true' then v_red := v_red || format('(k) CONTROL: hero %s was refused: %s', i, left(v::text, 120)); end if;
      end loop;
      select x.danger into v_at from public.hunt_instances x where x.id = v_pid;
      if v_at is distinct from 0 then v_red := v_red || format('(k) seats that went in one by one opened at %s', v_at); end if;
      raise exception using errcode = 'HR951', message = 'back';
    exception when sqlstate 'HR951' then null; end;
    perform set_config('request.jwt.claim.sub', c_u[1]::text, true);

    -- (l) two of the three go in on one press, the third is still home
    begin
      update public.hunt_parties set hunt_id = v_g where id = v_pid;
      v := public.hr_hunt_enter(0, v_g, '[]'::jsonb, 0, null, gen_random_uuid());
      perform set_config('request.jwt.claim.sub', c_u[2]::text, true);
      v := public.hr_hunt_enter(0, v_g, '[]'::jsonb, 0, null, gen_random_uuid());
      if coalesce(v->>'ok', '') <> 'true' then v_red := v_red || format('(l) CONTROL: %s', left(v::text, 120)); end if;
      select x.danger into v_at from public.hunt_instances x where x.id = v_pid;
      if v_at is distinct from 0 then v_red := v_red || format('(l) two of the three opened at %s', v_at); end if;
      raise exception using errcode = 'HR951', message = 'back';
    exception when sqlstate 'HR951' then null; end;
    perform set_config('request.jwt.claim.sub', c_u[1]::text, true);

    -- (m) their own steps are deeper than the one they last held together: never opened shallower than today
    begin
      update public.hunt_density set danger_held = 180 where user_id = any (c_u[1:3]) and hunt_id = v_g;
      v := public.hr_hunt_party_start(0, v_g, gen_random_uuid());
      select x.danger into v_at from public.hunt_instances x where x.id = v_pid;
      if v_at is distinct from 180 - v_margin then v_red := v_red || format('(m) three whose own steps are 180 opened at %s', v_at); end if;
      raise exception using errcode = 'HR951', message = 'back';
    exception when sqlstate 'HR951' then null; end;

    -- (n) a party of one has no whole party, whatever its own last hunt counted
    begin
      update public.hunt_sessions set party_end = 1 where user_id = c_u[1] and instance_id = v_old;
      delete from public.hunt_party_members where party_id = v_pid and user_id in (c_u[2], c_u[3]);
      select w.step into v_at from public.hr_danger_whole(v_pid, v_g) w;
      if v_at is not null then v_red := v_red || format('(n) a party of one opens under %s', v_at); end if;
      raise exception using errcode = 'HR951', message = 'back';
    exception when sqlstate 'HR951' then null; end;
    -- (o) the shared step stands past the top: the Risk this hunt froze holds the start (1929)
    begin
      select g.top_step into v_top from public.hr_danger_grounds g where g.hunt_id = v_g;
      update public.hunt_sessions set danger_end = v_top + v_margin + 40 where user_id = c_u[1] and instance_id = v_old;
      insert into public.hero_plans (user_id, slot, risk) values (c_u[1], 0, 'steady') on conflict (user_id, slot) do update set risk = 'steady';
      v := public.hr_hunt_party_start(0, v_g, gen_random_uuid());
      select x.danger into v_at from public.hunt_instances x where x.id = v_pid;
      if v_at is distinct from v_top then v_red := v_red || format('(o) a Steady party opened at %s, the top is %s', v_at, v_top); end if;
      raise exception using errcode = 'HR951', message = 'back';
    exception when sqlstate 'HR951' then null; end;
    -- (p) the same shared step on Bold, its Depth Limit two over the least: past the top, no deeper than that limit (1929). Seated one press each in this
    -- one instant: a Bold party's Start asks to be told first (1912)
    begin
      update public.hunt_sessions set danger_end = (select g.top_step from public.hr_danger_grounds g where g.hunt_id = v_g) + v_margin + 40 where user_id = c_u[1] and instance_id = v_old;
      insert into public.hero_plans (user_id, slot, risk, depth_limit) select c_u[1], 0, 'bold', r.depth_limit_min + 2 from public.hr_danger_rules r where r.id
        on conflict (user_id, slot) do update set risk = 'bold', depth_limit = excluded.depth_limit;
      update public.hunt_parties set hunt_id = v_g where id = v_pid;
      for i in 1 .. 3 loop
        perform set_config('request.jwt.claim.sub', c_u[i]::text, true);
        v := public.hr_hunt_enter(0, v_g, '[]'::jsonb, 0, null, gen_random_uuid(), 'bold');
        if coalesce(v->>'ok', '') <> 'true' then v_red := v_red || format('(p) CONTROL: hero %s was refused: %s', i, left(v::text, 120)); end if;
      end loop;
      select g.top_step + 2 * g.deep_steps into v_top from public.hr_danger_grounds g where g.hunt_id = v_g;
      select x.danger into v_at from public.hunt_instances x where x.id = v_pid;
      if v_at is distinct from v_top then v_red := v_red || format('(p) a Bold party opened at %s, its limit allows %s', v_at, v_top); end if;
      raise exception using errcode = 'HR951', message = 'back';
    exception when sqlstate 'HR951' then null; end;
    raise exception using errcode = 'HR950', message = 'back';
  exception when sqlstate 'HR950' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id = any (c_u)) then raise exception 'full-party-start: a probe account leaked'; end if;
  if cardinality(v_red) > 0 then raise exception 'full-party-start §4: %', array_to_string(v_red, ' | '); end if;
end $chk$;
