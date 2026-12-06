-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1158-arm-inner-flame.sql — THE COMPANY FLAME ON FOR v0.3.0: the server switch `inner_flame` lit
--   (lane/cloud-company-flame, systems engineer, 2026-12-05; 02-architecture.md 2b "The Inner Flame is luck", 20-v030-the-roads.md F1,
--   21-flame-temper-imbue-loot.md section 1; the pattern is 1136-arm-traits.sql's).
--
-- STATUS: supabase/migration-notes/1158-arm-inner-flame.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): LAST on this lane, after 1136-arm-traits.sql (trait_drops lit: the roll the
--   flame's luck feeds), 1153-retire-old-flame-regen.sql (the old skill's regen and the named fuel's XP and Level gone, the named fuel's
--   burst written) and 1157-flame-spares-cover.sql (the walk spares what a window's sell-to-cover sells). §0 refuses without all three.
-- EDGE FIRST: deploy the edge that carries this lane BEFORE this apply (src/core/vitals.js REGEN_BASE_PM; the hunt's Remains claims are
--   the edge's since 1074 and read the instance's `flame`, null until this flip, so the edge is safe either side of it).
-- CLIENT: the Hearth panel (src/shell/windows/hearth.js, src/session/flame-intents.js) rides the same release; it renders the `flame`
--   section from each envelope and offers nothing while the section is null.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- ── WHAT ─────────────────────────────────────────────────────────────────────
-- ONE ROW of hr_flags, enabled -> true: inner_flame. What it lights, each already built and gated on it:
--   the hunt's fire (hr_hunt_instance_read hands `flame`, the fuel list; the edge claims each Remains drop; hr_flame_settle walks each
--     company's fire once per settle on its stoke rule and hr_flame_net lands each member net of what burned);
--   the luck (hr_flame_session_freeze freezes the company's luck and top Level when a hunt begins; hr_trait_drops_of hands it to the Trait
--     roll as `luck_pm`, every window of one hunt at the same luck);
--   the section `flame` (hr_flame_view: Level, points, height, room, luck, burn rate, stoke rule, fuel bands, the newest hunts);
--   the verbs hr_flame_burn (Remains by hand, up to the room) and hr_flame_stoke_set (the stoke rule, refused hunt_open while a hero hunts);
--   a named fuel's burst (hr_hearth_burn, 1137).
-- No table, function, grant, policy, catalogue row or number moves. signatures and personal_loot are NOT touched.
--
-- ── CONCURRENCY AND IDEMPOTENCY ───────────────────────────────────────────────
-- One UPDATE on one primary key. Every reader calls hr_flag_on once per call (STABLE): off or on, never half. A hunt that began dark froze
--   nothing and rolls at no luck to its end (hr_flame_settle freezes it at luck 0 on its first lit claim); a settle window read dark carries
--   no claim and lands as before. The UPDATE matches only a row not already on, so a second apply writes nothing: the second apply is
--   byte-identical. §1 compares every OTHER flag row before and after and refuses if one moved.
--
-- ── EXPLOIT SURFACE DELTA (pre-EA Security list: 13-security-list.md S-70, with S-69 for 1137 and S-71 for 1139) ──
-- Lit: the settle re-proves every Remains claim against the member's own delta, its span, one seq order and the kill bound (1074, FS-4);
--   the burn and the stoke rule are server-catalogue verbs on the caller's own account, keyed, rate-gated and journalled (hr_flame_burn's
--   ledger row names units, band, top and both heights). The luck is bounded by the room (hr_flame_luck_pm of at most room + burst) and is
--   frozen per hunt, so a burn mid-hunt cannot raise the luck that hunt rolls at.
--
-- ── COST (100x players) ──────────────────────────────────────────────────────
-- Per envelope: the `flame` section (one company_flame read by key, the fuel catalogue, the eight newest hunt_flame rows by index). Per hunt
--   begin: one hunt_flame insert. Per settle: one company_flame lock and update per company with a claim, one hunt_flame update per hunt that
--   burned (tests/per-player-cost.mjs --lit measures the lit settle inside the shipped baseline).
--
-- REVERSIBILITY: a later file sets the row back to false. Fires, frozen hunts and burns stay where they are; with the switch off the
--   section reads null, both verbs answer not_open, the read hands no `flame` and every hunt rolls at no luck. No begin/commit (CLAUDE.md §2).
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS: the switch, the switches it feeds, and every reader it gates are the ones this file was written against ──
do $pre$
declare v_src text;
begin
  if not exists (select 1 from public.hr_flags where key = 'inner_flame') then
    raise exception 'arm-inner-flame §0: the inner_flame row is missing (1063-flame-temper.sql first)'; end if;
  if not public.hr_flag_on('trait_drops') then
    raise exception 'arm-inner-flame §0: trait_drops is off, so the luck would feed no roll (1136-arm-traits.sql first)'; end if;
  -- 1137 landed: the old skill's regen is gone and a named fuel asks no old Level and bursts the company flame
  if to_regprocedure('public.hr_regen_permille(integer)') is not null
     or position('flame_too_low' in (select prosrc from pg_proc where oid = 'public.hr_hearth_burn(integer,text,uuid)'::regprocedure)) > 0
     or position('hr_flame_burst_mpts' in (select prosrc from pg_proc where oid = 'public.hr_hearth_burn(integer,text,uuid)'::regprocedure)) = 0 then
    raise exception 'arm-inner-flame §0: the old Inner Flame skill still gives regen or gates a named fuel (1153-retire-old-flame-regen.sql first)'; end if;
  -- 1139 landed: lit, the fire never takes what a thin purse's cover sells (else every such window is refused cover_over)
  if position('FLAME-SPARES-COVER (1157-flame-spares-cover.sql)' in (select prosrc from pg_proc where oid = 'public.hr_flame_settle(uuid,text,jsonb)'::regprocedure)) = 0 then
    raise exception 'arm-inner-flame §0: the settle''s walk still burns what the cover sells (1157-flame-spares-cover.sql first)'; end if;
  if to_regprocedure('public.hr_flame_view(uuid,integer)') is null or to_regprocedure('public.hr_flame_burn(text,integer,integer,uuid)') is null
     or to_regprocedure('public.hr_flame_stoke_set(jsonb,integer,uuid)') is null or to_regprocedure('public.hr_flame_session_freeze()') is null
     or to_regprocedure('public.hr_trait_drops_of(uuid,integer)') is null or to_regprocedure('public.hr_flame_settle(uuid,text,jsonb)') is null
     or to_regprocedure('public.hr_flame_net(jsonb)') is null or to_regprocedure('public.hr_flame_luck_pm(bigint)') is null then
    raise exception 'arm-inner-flame §0: a flame reader or verb is missing (1063, 1074, 1130 first)'; end if;
  if position('if not public.hr_flag_on(''inner_flame'') then return null;' in (select prosrc from pg_proc where oid = 'public.hr_flame_view(uuid,integer)'::regprocedure)) = 0
     or position('if not public.hr_flag_on(''inner_flame'') then return null;' in (select prosrc from pg_proc where oid = 'public.hr_flame_session_freeze()'::regprocedure)) = 0
     or position('if public.hr_flag_on(''inner_flame'') then' in (select prosrc from pg_proc where oid = 'public.hr_trait_drops_of(uuid,integer)'::regprocedure)) = 0
     or position('hr_reject(''flame_dark'')' in (select prosrc from pg_proc where oid = 'public.hr_flame_settle(uuid,text,jsonb)'::regprocedure)) = 0
     or position('if not public.hr_flag_on(''inner_flame'') then return jsonb_build_object(''ok'', false, ''error'', ''not_open'');'
                 in (select prosrc from pg_proc where oid = 'public.hr_flame_burn(text,integer,integer,uuid)'::regprocedure)) = 0
     or position('if not public.hr_flag_on(''inner_flame'') then return jsonb_build_object(''ok'', false, ''error'', ''not_open'');'
                 in (select prosrc from pg_proc where oid = 'public.hr_flame_stoke_set(jsonb,integer,uuid)'::regprocedure)) = 0
     or position('''hunt_open''' in (select prosrc from pg_proc where oid = 'public.hr_flame_stoke_set(jsonb,integer,uuid)'::regprocedure)) = 0 then
    raise exception 'arm-inner-flame §0: a reader or verb is not gated on its switch as written (or the stoke rule takes no hunt_open)'; end if;
  v_src := (select prosrc from pg_proc where oid = 'public.hr_hunt_instance_read(uuid,integer)'::regprocedure);
  if position('''flame'', case when public.hr_flag_on(''inner_flame'')' in v_src) = 0 or position('hr_trait_drops_of' in v_src) = 0 then
    raise exception 'arm-inner-flame §0: hr_hunt_instance_read does not hand the fuel list on the switch and the roll''s inputs'; end if;
  v_src := (select prosrc from pg_proc where oid = 'public.hr_hunt_apply_instance(uuid,bigint,jsonb,jsonb,uuid,integer)'::regprocedure);
  if position('hr_flame_settle(p_instance, v_i.hunt_id, p_members)' in v_src) = 0 or position('public.hr_flame_net(v_m)' in v_src) = 0 then
    raise exception 'arm-inner-flame §0: the settle''s commit does not walk the fire and land each member net'; end if;
  if not exists (select 1 from public.hr_state_sections where key = 'flame' and fn = 'hr_flame_view')
     or not exists (select 1 from public.hr_flame_rules where id = 1) or not exists (select 1 from public.hr_flame_fuel)
     or (select count(*) from pg_trigger where tgname = 'hr_flame_session_freeze' and tgrelid = 'public.hunt_sessions'::regclass) <> 1 then
    raise exception 'arm-inner-flame §0: the section, the rules, the fuel catalogue or the freeze trigger is missing (1063, 1069, 1074)'; end if;
end $pre$;

-- ── §1 THE FLIP (one row; every other flag row compared before and after) ─────
do $mig$
declare v_before text; v_after text;
begin
  v_before := (select string_agg(key || '=' || enabled::text, ',' order by key) from public.hr_flags where key <> 'inner_flame');
  update public.hr_flags set enabled = true where key = 'inner_flame' and enabled is distinct from true;
  v_after := (select string_agg(key || '=' || enabled::text, ',' order by key) from public.hr_flags where key <> 'inner_flame');
  if v_before is distinct from v_after then raise exception 'arm-inner-flame §1: another flag moved (% -> %)', v_before, v_after; end if;
end $mig$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED on the switch as this file leaves it, every probe rolled back ──
-- (a) the row on, trait_drops still on.
-- (b) THE LUCK INTO THE ROLL: a hunt that begins at a fire of 15,000 milli-points freezes that fire's luck (above 0), and the Trait roll's
--     inputs hand it as `luck_pm`; the fire then moves and the roll still reads the frozen luck.
-- (c) THE SECTION: hr_flame_view and the envelope's `flame` read the fire (height, room, luck, the fuel bands, the hunt with its luck).
-- (d) THE STOKE RULE, LIT: refused hunt_open while the hero hunts; set once the hunt ends, answering the envelope with the rule.
-- (e) THE BURN, LIT: three Bones burn by hand, the fire rises by their worth, the bag loses them, one ledger row names the burn, the
--     answer carries the envelope; the same key again burns nothing more.
-- (f) no probe row leaked; both verbs reach authenticated only; grant hygiene quiet.
do $chk$
declare
  v_u   constant uuid := '000000c0-0000-4000-a000-000000001138';
  v jsonb; v_s uuid; v_luck int; v_key uuid := '000000c0-0000-4000-a000-000000011380'; v_w bigint; v_h bigint;
begin
  -- (a)
  if not public.hr_flag_on('inner_flame') or not public.hr_flag_on('trait_drops') then
    raise exception 'arm-inner-flame §4(a): inner_flame or trait_drops is not on'; end if;
  begin
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', v_u, 'role', 'authenticated')::text, true);
    insert into auth.users (id) values (v_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (v_u, 'arm-inner-flame §4 probe') on conflict (user_id) do nothing;
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', v->>'created', '') <> 'true' then raise exception 'arm-inner-flame §4-harness: hr_create_character refused: %', v; end if;
    -- (b) the luck into the roll
    insert into public.company_flame (user_id, height_mpts) values (v_u, 15000) on conflict (user_id) do update set height_mpts = excluded.height_mpts;
    insert into public.hunt_sessions (user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at)
      values (v_u, 0, (select hunt_id from public.hr_hunts order by hunt_id limit 1), now() - interval '1 hour', now() - interval '1 hour',
              now() - interval '1 hour', now()) returning id into v_s;
    v_luck := public.hr_flame_luck_pm(15000);
    if v_luck <= 0 or (select luck_pm from public.hunt_flame where session_id = v_s) is distinct from v_luck then
      raise exception 'arm-inner-flame §4(b): a lit hunt froze luck % (the fire''s is %)', (select luck_pm from public.hunt_flame where session_id = v_s), v_luck; end if;
    update public.company_flame set height_mpts = 0 where user_id = v_u;
    if (public.hr_trait_drops_of(v_u, 0)->>'luck_pm')::int is distinct from v_luck then
      raise exception 'arm-inner-flame §4(b): the Trait roll reads % while its hunt froze luck %', public.hr_trait_drops_of(v_u, 0), v_luck; end if;
    update public.company_flame set height_mpts = 15000 where user_id = v_u;
    -- (c) the section
    v := public.hr_flame_view(v_u, 0);
    if v is null or (v->>'height')::bigint <> 15000 or (v->>'luck_pm')::int <> v_luck or (v->>'room')::bigint <> public.hr_flame_room_mpts(1)
       or (v->'fuel'->>'bones')::int is distinct from (select band from public.hr_flame_fuel where item_id = 'bones')
       or (v->'hunts'->0->>'session')::uuid is distinct from v_s or (v->'hunts'->0->>'luck_pm')::int <> v_luck then
      raise exception 'arm-inner-flame §4(c): the section reads %', v; end if;
    if (public.hr_state_of(v_u, 0)->'flame'->>'height')::bigint is distinct from 15000 then
      raise exception 'arm-inner-flame §4(c): the envelope carries flame %', public.hr_state_of(v_u, 0)->'flame'; end if;
    -- (d) the stoke rule: refused while hunting, set in town
    v := public.hr_flame_stoke_set('{"keep": "off"}'::jsonb, 0, gen_random_uuid());
    if v->>'error' is distinct from 'hunt_open' then raise exception 'arm-inner-flame §4(d): a stoke rule while hunting answered %', v; end if;
    update public.hunt_sessions set ended_at = now(), end_reason = 'left' where id = v_s;
    v := public.hr_flame_stoke_set('{"keep": "off"}'::jsonb, 0, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' or v->'stoke'->>'keep' is distinct from 'off'
       or (select stoke->>'keep' from public.company_flame where user_id = v_u) is distinct from 'off'
       or v->'envelope'->'flame'->'stoke'->>'keep' is distinct from 'off' then
      raise exception 'arm-inner-flame §4(d): the stoke rule in town answered %', v; end if;
    -- (e) the burn
    insert into public.player_inventory (user_id, slot, item_id, qty) values (v_u, 0, 'bones', 3)
      on conflict (user_id, slot, item_id) do update set qty = excluded.qty;
    v_w := public.hr_flame_worth_mpts(3, (select band from public.hr_flame_fuel where item_id = 'bones'), public.hr_flame_top_of(v_u));
    v := public.hr_flame_burn('bones', 3, 0, v_key);
    v_h := (select height_mpts from public.company_flame where user_id = v_u);
    if coalesce(v->>'ok', '') <> 'true' or (v->>'burned')::int <> 3 or (v->>'kept')::int <> 0 or v_w <= 0 or v_h <> 15000 + v_w
       or (v->'envelope'->'flame'->>'height')::bigint is distinct from v_h
       or exists (select 1 from public.player_inventory where user_id = v_u and slot = 0 and item_id = 'bones' and qty > 0) then
      raise exception 'arm-inner-flame §4(e): three Bones burned % (fire %, want 15000 + %)', v, v_h, v_w; end if;
    if (select count(*) from public.player_ledger where user_id = v_u and intent = 'flame_burn:bones:3'
          and (meta->>'units')::int = 3 and (meta->>'height_after')::bigint = v_h) <> 1 then
      raise exception 'arm-inner-flame §4(e): the burn is not one ledger row naming its units and height'; end if;
    insert into public.player_inventory (user_id, slot, item_id, qty) values (v_u, 0, 'bones', 3)
      on conflict (user_id, slot, item_id) do update set qty = excluded.qty;
    v := public.hr_flame_burn('bones', 3, 0, v_key);
    if (select height_mpts from public.company_flame where user_id = v_u) <> v_h
       or (select qty from public.player_inventory where user_id = v_u and slot = 0 and item_id = 'bones') <> 3 then
      raise exception 'arm-inner-flame §4(e): a retried key burned again: %', v; end if;
    raise exception using errcode = 'HR138', message = 'arm-inner-flame §4 complete - rolling back';
  exception when sqlstate 'HR138' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);
  -- (f)
  if exists (select 1 from public.player_state where user_id = v_u) or exists (select 1 from public.company_flame where user_id = v_u)
     or exists (select 1 from public.hunt_flame where user_id = v_u) or exists (select 1 from public.hunt_sessions where user_id = v_u) then
    raise exception 'arm-inner-flame §4(f): a probe row leaked'; end if;
  if has_function_privilege('anon', 'public.hr_flame_burn(text,integer,integer,uuid)', 'execute')
     or has_function_privilege('anon', 'public.hr_flame_stoke_set(jsonb,integer,uuid)', 'execute')
     or not has_function_privilege('authenticated', 'public.hr_flame_burn(text,integer,integer,uuid)', 'execute')
     or not has_function_privilege('authenticated', 'public.hr_flame_stoke_set(jsonb,integer,uuid)', 'execute') then
    raise exception 'arm-inner-flame §4(f): a flame verb''s grants moved'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice 'arm-inner-flame: inner_flame on; the luck reaches the Trait roll frozen per hunt, the section, the stoke rule and the burn answer lit; all green';
end $chk$;
