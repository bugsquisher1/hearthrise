-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1157-flame-spares-cover.sql — THE FIRE SPARES WHAT THE HUNT SELLS FOR ITS FOOD (lane/cloud-company-flame, systems
--   engineer, 2026-12-05; 21-flame-temper-imbue-loot.md 8.1, the stoke rule; the sell-to-cover of hr_hunt_apply_member (5b)).
--
-- STATUS: supabase/migration-notes/1157-flame-spares-cover.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 1153-retire-old-flame-regen.sql and before the arming file
--   (arm-inner-flame), whose §0 refuses without this one. EDGE: none (the engine's claims and cover are unchanged).
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- ── THE BUG IT CLOSES (found lighting the flame: tests/hunt-sessions-settle.mjs ANALYZER-COVER, PARTY-GRIEF) ──
-- A thin-purse hero sells its looted Remains to pay the store (sell-to-cover: the engine proposes `hunt.cover`, units an item). The
-- engine plans that sale on the window's gross loot. Lit, hr_flame_settle walks the same window's Remains onto the company fire first
-- and hr_flame_net lands the member net of the burn, so the cover asked for Bones the fire had taken and hr_hunt_apply_member refused
-- the whole window cover_over; six such windows forfeit the hunt. Dark (today) nothing burns and nothing changes.
--
-- ── WHAT ─────────────────────────────────────────────────────────────────────
-- hr_flame_settle RESTATED WHOLE (1074-inner-flame-luck.sql's image, its lines marked 1157): for each member whose `hunt.cover` sells an
--   item it also claims as fuel, the walk sees at most (the window's delta of that item less the cover's units) of it, the earliest drops
--   first; the rest is never claimed onto the fire and lands in the bag, where the cover sells it. A member with no cover, or a cover of an
--   item it does not claim, walks exactly as before. The DESIGN CALL (systems, the designer's to re-rule): the hunt's food comes before the
--   fire's luck. Every claim bound (flame_over, flame_when, flame_order, bad_flame, the kill bound) is unchanged.
--
-- ── CONCURRENCY AND IDEMPOTENCY ───────────────────────────────────────────────
-- Unchanged: called by hr_hunt_apply_instance under its locks; the spare is read from the commit's own payload. create or replace: a
--   second apply writes the same body.
--
-- ── EXPLOIT SURFACE DELTA (pre-EA Security list: 13-security-list.md S-76) ──────
-- A forged `hunt.cover` can only make the fire burn LESS of the member's own loot (never more), and the cover itself is re-proved by
--   hr_hunt_apply_member (cover_over, not_coverable, item_locked) as before.
--
-- ── COST (100x players) ──────────────────────────────────────────────────────
-- One jsonb read a member with a cover (a thin purse), and the drops list built in a loop over the company's claims (a window of a four
--   claims about 80).
--
-- REVERSIBILITY: restate 1074's image. No begin/commit (CLAUDE.md §2).
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS: the body this file restates is 1074's ──
do $pre$
begin
  if to_regprocedure('public.hr_flame_settle(uuid,text,jsonb)') is null or to_regprocedure('public.hr_flame_walk(bigint,bigint,bigint,jsonb,jsonb,integer,jsonb)') is null
     or to_regprocedure('public.hr_flame_fuel_cap(text,text,bigint)') is null or to_regprocedure('public.hr_flame_top_of(uuid)') is null then
    raise exception 'flame-spares-cover §0: a flame function this file reads is missing (1063, 1069, 1074 first)'; end if;
  if position('INNER-FLAME (1074-inner-flame-luck.sql)' in (select prosrc from pg_proc where oid = 'public.hr_flame_settle(uuid,text,jsonb)'::regprocedure)) = 0 then
    raise exception 'flame-spares-cover §0: hr_flame_settle is not 1074''s image: re-derive this restatement'; end if;
  if position('v_cover := coalesce(p_hunt->''cover''' in (select prosrc from pg_proc where oid = 'public.hr_hunt_apply_member(uuid,uuid,integer,uuid,uuid,jsonb,jsonb,jsonb)'::regprocedure)) = 0 then
    raise exception 'flame-spares-cover §0: hr_hunt_apply_member no longer reads the cover from `hunt.cover`'; end if;
end $pre$;

-- ── §1 hr_flame_settle, RESTATED WHOLE ───────────────────────────────────────
create or replace function public.hr_flame_settle(p_instance uuid, p_hunt text, p_members jsonb)
returns void language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_claims_max constant int := 4000;   -- a fuse on a window's claim list, not a balance figure (a 10-minute window of a four drops ~80)
  v_m jsonb; v_x jsonb; v_u uuid; v_seq bigint := -1; v_from bigint; v_to bigint;
  v_items jsonb; v_kills bigint; v_sum jsonb; v_ok boolean; v_k text; v_v numeric;
  v_spans jsonb; v_drops jsonb; v_tops jsonb; f public.company_flame%rowtype; v_keep int; v_w jsonb; v_sid text; v_b jsonb;
  v_out jsonb := '{}'::jsonb; v_burnable jsonb := '{}'::jsonb; v_claims jsonb := '[]'::jsonb;
  v_spare jsonb := '{}'::jsonb; v_c jsonb; v_q bigint; v_cap bigint;
begin
  -- INNER-FLAME (1074-inner-flame-luck.sql): called by hr_hunt_apply_instance under its locks, only when a member carries `flame`.
  -- FLAME-SPARES-COVER (1157-flame-spares-cover.sql): a window's sell-to-cover keeps its units of the window's loot out of the walk.
  perform set_config('hr.flame_burned', '', true);
  if not public.hr_flag_on('inner_flame') then perform public.hr_reject('flame_dark'); end if;
  -- (1) every claim's shape, order and span; each member's claim is a subset of its own delta's loot
  for v_m in select e.value from jsonb_array_elements(p_members) e order by (e.value->>'user')::uuid, (e.value->>'slot')::int loop
    continue when not (v_m ? 'flame');
    if jsonb_typeof(v_m->'flame') <> 'array' or jsonb_array_length(v_m->'flame') > c_claims_max then
      perform public.hr_reject('bad_flame', jsonb_build_object('session', v_m->'session')); end if;
    select floor(extract(epoch from h.settled_to) * 1000)::bigint into v_from from public.hunt_sessions h where h.id = (v_m->>'session')::uuid;
    begin v_to := floor(extract(epoch from (v_m->'hunt'->>'to')::timestamptz) * 1000)::bigint;
    exception when others then v_to := null; end;
    if v_from is null or v_to is null then perform public.hr_reject('bad_flame', jsonb_build_object('session', v_m->'session', 'why', 'span')); end if;
    v_sum := '{}'::jsonb;
    for v_x in select e.value from jsonb_array_elements(v_m->'flame') e loop
      if jsonb_typeof(v_x) <> 'array' or jsonb_array_length(v_x) <> 4
         or jsonb_typeof(v_x->0) <> 'number' or (v_x->>0) !~ '^[0-9]{1,15}$'
         or jsonb_typeof(v_x->1) <> 'number' or (v_x->>1) !~ '^[0-9]{1,9}$'
         or jsonb_typeof(v_x->2) <> 'string' or (v_x->>2) !~ '^[a-z0-9_]{1,64}$'
         or jsonb_typeof(v_x->3) <> 'number' or (v_x->>3) !~ '^[1-9][0-9]{0,8}$' then
        perform public.hr_reject('bad_flame', jsonb_build_object('session', v_m->'session', 'entry', v_x)); end if;
      if (v_x->>0)::bigint < v_from or (v_x->>0)::bigint > v_to then
        perform public.hr_reject('flame_when', jsonb_build_object('session', v_m->'session', 'at_ms', v_x->0, 'from', v_from, 'to', v_to)); end if;
      v_sum := v_sum || jsonb_build_object(v_x->>2, coalesce((v_sum->>(v_x->>2))::bigint, 0) + (v_x->>3)::bigint);
      v_claims := v_claims || jsonb_build_array(jsonb_build_array((v_x->>1)::bigint, (v_x->>0)::bigint, v_m->>'session', v_x->>2, (v_x->>3)::bigint, v_m->>'user'));
    end loop;
    v_items := case when jsonb_typeof(v_m->'delta'->'items') = 'object' then v_m->'delta'->'items' else '{}'::jsonb end;
    select e.key into v_k from jsonb_each(v_sum) e
     where e.value::numeric > coalesce(case when jsonb_typeof(v_items->e.key) = 'number' then (v_items->>e.key)::numeric end, 0) limit 1;
    if v_k is not null then
      perform public.hr_reject('flame_over', jsonb_build_object('session', v_m->'session', 'item', v_k, 'claimed', v_sum->v_k, 'delta', v_items->v_k)); end if;
    -- burnable: the member's gross of every claimed item inside the kill bound (else nothing of it burns; hr_hunt_apply_member judges it)
    v_kills := case when jsonb_typeof(v_m->'delta'->'journal'->'meta'->'kills') = 'number' then greatest(0, (v_m->'delta'->'journal'->'meta'->>'kills')::numeric::bigint) else 0 end;
    v_ok := not exists (select 1 from jsonb_each(v_sum) e
                         where coalesce((v_items->>e.key)::numeric, 0) > public.hr_flame_fuel_cap(p_hunt, e.key, v_kills));
    v_burnable := v_burnable || jsonb_build_object(v_m->>'session', v_ok);
    -- 1157 THE FIRE SPARES THE COVER: each item the window's sell-to-cover sells (hr_hunt_apply_member (5b), `hunt.cover`, units) keeps
    -- that many of the window's own loot out of the walk, so the member lands at least what its cover sells (else cover_over refused it)
    v_c := case when jsonb_typeof(v_m->'hunt'->'cover') = 'object' then v_m->'hunt'->'cover' else '{}'::jsonb end;
    if v_c <> '{}'::jsonb then
      v_spare := v_spare || jsonb_build_object(v_m->>'session', (
        select coalesce(jsonb_object_agg(e.key, greatest(0, coalesce(case when jsonb_typeof(v_items->e.key) = 'number' then (v_items->>e.key)::numeric end, 0)
                                                           - (e.value #>> '{}')::numeric)::bigint), '{}'::jsonb)
          from jsonb_each(v_c) e where jsonb_typeof(e.value) = 'number' and (e.value #>> '{}')::numeric > 0 and v_sum ? e.key));
    end if;
  end loop;
  -- the seqs are one order across the whole settle, each used once (the engine's: hr_flame_walk walks them in it, and a drop whose instant
  -- stands before the walk's clock goes on at the clock, so the order alone decides; every instant is already inside its hero's span)
  for v_x in select e.value from jsonb_array_elements(v_claims) e order by (e.value->>0)::bigint loop
    if (v_x->>0)::bigint <= v_seq then
      perform public.hr_reject('flame_order', jsonb_build_object('seq', v_x->0, 'at_ms', v_x->1)); end if;
    v_seq := (v_x->>0)::bigint;
  end loop;
  -- (2) each company's fire, walked once over its heroes' spans and drops
  for v_u in select distinct (e.value->>'user')::uuid from jsonb_array_elements(p_members) e where e.value ? 'flame' order by 1 loop
    insert into public.company_flame (user_id) values (v_u) on conflict (user_id) do nothing;
    select * into f from public.company_flame where user_id = v_u for update;
    v_spans := '[]'::jsonb; v_tops := '{}'::jsonb;
    for v_m in select e.value from jsonb_array_elements(p_members) e
                where e.value ? 'flame' and (e.value->>'user')::uuid = v_u order by (e.value->>'slot')::int loop
      v_sid := v_m->>'session';
      select floor(extract(epoch from h.settled_to) * 1000)::bigint into v_from from public.hunt_sessions h where h.id = v_sid::uuid;
      v_to := floor(extract(epoch from (v_m->'hunt'->>'to')::timestamptz) * 1000)::bigint;
      v_spans := v_spans || jsonb_build_array(jsonb_build_array(v_sid, v_from, v_to));
      -- a hunt that began while the fire was dark freezes here (no luck: it rolled at none; the top as of now)
      insert into public.hunt_flame (session_id, user_id, slot, luck_pm, top)
        values (v_sid::uuid, v_u, (v_m->>'slot')::int, 0, public.hr_flame_top_of(v_u)) on conflict (session_id) do nothing;
      v_tops := v_tops || jsonb_build_object(v_sid, (select hf.top from public.hunt_flame hf where hf.session_id = v_sid::uuid));
    end loop;
    -- 1157: a session's item named in v_spare burns at most its spare, its earliest drops first; the rest stays in the bag for the cover
    v_drops := '[]'::jsonb;
    for v_x in select e.value from jsonb_array_elements(v_claims) e
                where (e.value->>5)::uuid = v_u and coalesce((v_burnable->>(e.value->>2))::boolean, false) order by (e.value->>0)::bigint loop
      v_q := (v_x->>4)::bigint;
      if v_spare ? (v_x->>2) and (v_spare->(v_x->>2)) ? (v_x->>3) then
        v_cap := (v_spare->(v_x->>2)->>(v_x->>3))::bigint;
        v_q := least(v_q, v_cap);
        v_spare := jsonb_set(v_spare, array[v_x->>2, v_x->>3], to_jsonb(v_cap - v_q));
      end if;
      continue when v_q <= 0;
      v_drops := v_drops || jsonb_build_array(jsonb_build_array(v_x->1, v_x->2, v_x->3, v_q));
    end loop;
    select coalesce((r.keeps->>(f.stoke->>'keep'))::int, 0) into v_keep from public.hr_flame_rules r where r.id = 1;
    v_w := public.hr_flame_walk(f.height_mpts, f.flame_points, f.carry_ms, v_spans, v_drops, v_keep, v_tops);
    update public.company_flame
       set height_mpts = (v_w->>'height')::bigint, flame_points = (v_w->>'points')::bigint, carry_ms = (v_w->>'carry_ms')::bigint,
           flame_level = (v_w->>'level')::int, updated_at = now()
     where user_id = v_u;
    if (v_w->>'units')::bigint > 0 then
      -- each hunt of this company that burned, by its own session and account (tests/selfcheck-no-global-dml.mjs: declared names)
      for v_sid, v_b in select b.key, b.value from jsonb_each(v_w->'burned') b order by b.key loop
        update public.hunt_flame hf
           set burned = public.hr_jsonb_add(hf.burned, v_b),
               units = hf.units + (select coalesce(sum((x.value #>> '{}')::bigint), 0) from jsonb_each(v_b) x)
         where hf.session_id = v_sid::uuid and hf.user_id = v_u;
      end loop;
      v_out := v_out || (v_w->'burned');
    end if;
  end loop;
  perform set_config('hr.flame_burned', v_out::text, true);
end $fn$;

revoke all on function public.hr_flame_settle(uuid, text, jsonb) from public, anon, authenticated, service_role;
do $mig$
declare v_role text;
begin
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function public.hr_flame_settle(uuid, text, jsonb) from %I', v_role); end if;
  end loop;
end $mig$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- (a) the spare: a member claiming 5 Bones in a window whose cover sells 3 burns at most 2 and keeps 3; the same window with no cover
--     burns all 5 (CONTROL), the flame lit inside the probe;
-- (b) a cover of an item the member does not claim leaves the walk as it was;
-- (c) no probe row leaked; no client role reaches the function; grant hygiene quiet.
do $chk$
declare
  c_u constant uuid := '000000c0-0000-4000-a000-000000001139';
  v jsonb; v_hunt text; v_s uuid; v_m jsonb; v_to timestamptz := now(); v_at bigint; v_burn jsonb;
begin
  select sp.hunt_id into v_hunt from public.hr_hunt_ground_spawns sp join public.hr_hunt_kill_bounds b on b.monster_id = sp.monster_id
   where coalesce((b.drops->>'bones')::numeric, 0) > 0 order by sp.hunt_id limit 1;
  if v_hunt is null then raise exception 'flame-spares-cover §4-harness: no ground drops Bones'; end if;
  begin
    insert into auth.users (id) values (c_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_u, 'flame-spares-cover §4 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_u, 'role', 'authenticated')::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', v->>'created', '') <> 'true' then raise exception 'flame-spares-cover §4-harness: hr_create_character refused: %', v; end if;
    update public.hr_flags set enabled = true where key = 'inner_flame';
    insert into public.hunt_sessions (user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at)
      values (c_u, 0, v_hunt, v_to - interval '10 minutes', v_to - interval '10 minutes', v_to - interval '5 minutes', v_to) returning id into v_s;
    v_at := floor(extract(epoch from v_to - interval '2 minutes') * 1000)::bigint;
    v_m := jsonb_build_object('user', c_u, 'slot', 0, 'session', v_s,
             'flame', jsonb_build_array(jsonb_build_array(v_at, 1, 'bones', 2), jsonb_build_array(v_at + 1000, 2, 'bones', 3)),
             'delta', jsonb_build_object('items', jsonb_build_object('bones', 5), 'journal', jsonb_build_object('meta', jsonb_build_object('kills', 100))),
             'hunt', jsonb_build_object('to', v_to));
    -- (a) CONTROL: no cover, all five burn
    perform public.hr_flame_settle(gen_random_uuid(), v_hunt, jsonb_build_array(v_m));
    v_burn := nullif(current_setting('hr.flame_burned', true), '')::jsonb -> (v_s::text);
    if (v_burn->>'bones')::int is distinct from 5 then raise exception 'flame-spares-cover §4(a) CONTROL: a window with no cover burned %', v_burn; end if;
    update public.company_flame set height_mpts = 0, flame_points = 0, carry_ms = 0 where user_id = c_u;
    -- (a) the cover sells 3: at most 2 burn, the earliest first
    perform public.hr_flame_settle(gen_random_uuid(), v_hunt, jsonb_build_array(jsonb_set(v_m, '{hunt,cover}', '{"bones": 3}'::jsonb)));
    v_burn := nullif(current_setting('hr.flame_burned', true), '')::jsonb -> (v_s::text);
    if (v_burn->>'bones')::int is distinct from 2 then raise exception 'flame-spares-cover §4(a): a cover of 3 of 5 Bones left the fire %', v_burn; end if;
    if (public.hr_flame_net(jsonb_set(v_m, '{hunt,cover}', '{"bones": 3}'::jsonb))->'items'->>'bones')::int is distinct from 3 then
      raise exception 'flame-spares-cover §4(a): the member lands % Bones, the cover sells 3', public.hr_flame_net(v_m)->'items'; end if;
    update public.company_flame set height_mpts = 0, flame_points = 0, carry_ms = 0 where user_id = c_u;
    -- (b) a cover of an item it does not claim
    perform public.hr_flame_settle(gen_random_uuid(), v_hunt, jsonb_build_array(jsonb_set(v_m, '{hunt,cover}', '{"wolf_pelt": 4}'::jsonb)));
    v_burn := nullif(current_setting('hr.flame_burned', true), '')::jsonb -> (v_s::text);
    if (v_burn->>'bones')::int is distinct from 5 then raise exception 'flame-spares-cover §4(b): a cover of another item burned %', v_burn; end if;
    raise exception using errcode = 'HR139', message = 'flame-spares-cover §4 complete - rolling back';
  exception when sqlstate 'HR139' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);
  perform set_config('hr.flame_burned', '', true);
  -- (c)
  if exists (select 1 from public.player_state where user_id = c_u) or exists (select 1 from public.company_flame where user_id = c_u)
     or exists (select 1 from public.hunt_flame where user_id = c_u) then
    raise exception 'flame-spares-cover §4(c): a probe row leaked'; end if;
  if has_function_privilege('anon', 'public.hr_flame_settle(uuid,text,jsonb)', 'execute')
     or has_function_privilege('authenticated', 'public.hr_flame_settle(uuid,text,jsonb)', 'execute') then
    raise exception 'flame-spares-cover §4(c): a client role reaches hr_flame_settle'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice 'flame-spares-cover: the fire spares what the cover sells, walks as before without a cover; all green';
end $chk$;
