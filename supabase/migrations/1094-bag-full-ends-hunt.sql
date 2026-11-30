-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1094-bag-full-ends-hunt.sql — A FULL BAG ENDS THE HUNT: a hunt's loot never takes a hero's bag past its cap again.
--   (lane/b-bag-cap, backend-architect, 2026-11-29; audit pass 2 finding B-05: "122 of 100 spaces", 4,292 Bones, loot kept arriving.)
--
-- STATUS: supabase/migration-notes/1094-bag-full-ends-hunt.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): it runs after every file on its base, and after
--   1069-gear-phase-b-hunt-sessions-catalogue.generated.sql (END_ORDER's bag_full in hr_hunt_end_reasons and the end_reason CHECK); §0
--   refuses without it. Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
-- PRE-EA SECURITY LIST (CLAUDE.md §2): an inventory and drop surface (docs/design/redesign/13-security-list.md S-39).
--
-- ── ROOT CAUSE ──────────────────────────────────────────────────────────────
-- 2027-02-11-hunt-loot-past-bag-cap.sql (APPLIED) made hr_apply skip its stack fuse for any delta under hr.hunt_session, because the
-- engine was blind to the cap: it proposed a full bag's new kinds every window, the fuse refused them, and the sixth refusal forfeited the
-- hunt. The fix let the loot through instead, so a bag at its cap kept growing for as long as the hero hunted (B-05: 122 of 100 after ~15
-- hunted days without selling). The engine never learned the cap; the database stopped holding it. Both halves are fixed here.
--
-- ── THE RULE (the redesign's: docs/design/redesign/10-premium.md section 4, "hunt bag room (a full bag can end a hunt)") ──────────
-- A hunt's loot never takes a hero's bag past its cap (player_state.bank_cap, counted in kinds as hr_apply counts them). A drop of a kind
-- the bag holds always lands. A new kind lands while the bag has a free space, counting the hunt bag's supply lines that come home with it
-- (hr_hunt_close). The new kind that takes the last space, or finds none (it is left on the ground), ends that hero's hunt `bag_full` at its
-- next boundary: one engine, both doors, the same instant however the windows are cut (src/core/member.js THE BAG'S ROOM, action-rules.js,
-- combat-sim.js). An automatic end: the hero goes home whole and resumes its last activity. In a party only that hero ends (Leave together
-- sends the ticked others). The Hearthfind trophy stays outside the fuse, as hr_apply has always written it.
--
-- ── THE CONTRACT (one body restated, two anchored splices; no new verb, table, column, grant or policy) ───
-- hr_apply(p_user, p_slot, p_version, p_intent_id, p_delta) -> jsonb   ONE SPLICE (marker BAG-FULL-ENDS-HUNT): the stack fuse holds for
--   every delta again, a hunt's too: a delta that takes the bag past its cap with more kinds than it held is refused `bank_full`; an
--   over-cap bag may shrink or hold, never grow (2027-02-11-bag-over-cap.sql, unchanged). An honest settle never meets it: the engine
--   proposes no new kind past the cap.
-- hr_hunt_member_state(p_user, p_slot) -> jsonb   RESTATED WHOLE (2027-03-13-gm-tools.sql's body, one line added): `state.bank_cap`,
--   hr_state_of's own column by its own expression, so the engine reads the cap from the settle's one read (hunt-settle.js memberInput).
-- hr_hunt_settle_session(p_user, p_slot, p_session, p_delta) -> jsonb   ONE SPLICE (marker BAG-FULL-ENDS-HUNT) in its end proof: a
--   `bag_full` end is proven when the bag the window leaves stands at its cap or over, counted as the engine counts it: the bag's kinds
--   after this window's loot and its sale to cover a store charge (hr_hunt_apply_member wrote both before this call), every hunt-bag
--   line holding units before this window's uses, and every kind the hunt sold to cover (hunt_session_tally.covered: a stack sold out
--   after the drop that filled the bag freed a space the engine had counted). A session whose Inner Flame is lit
--   (hunt_flame, DARK) burns Remains off the delta the engine counted, so there the end is provable only as "the fire was lit". Like
--   `rule` and `outgrown`, the end can only stop value, never mint it.
-- REFUSAL CODES: none new (bank_full and end_not_proven exist).
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
-- Every read sits under the settle's own locks (hr_hunt_apply_instance: the instance, then every member in (user_id, slot) order; hr_apply
-- holds the character row). The engine reads the bag and the cap in the settle's one statement; a bag that moves between that read and
-- the commit bumps the character's version, so the commit answers version_conflict and the settle re-reads (hunt-settle.js RETRYABLE).
-- Intent keys are untouched: a replayed window answers replayed and moves nothing. A second apply finds both post images (§0), splices
-- nothing, restates hr_hunt_member_state byte-identical, and §4 rolls back its probes. The STAGED files before it that pin hr_apply or
-- hr_hunt_settle_session (1025, 1040, 1059, 1062, 1075, 1079) accept this file's images, and 1079 keeps this file's hr_apply on a retry
-- (as 1075 keeps 1079's), so the staged tail re-applies byte-identical and each of them retried alone moves nothing.
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- Narrower. The fuse refuses MORE (a hunt delta past the cap), so no loot path grows a bag past its cap. hr_hunt_member_state hands the
-- engine one more server column it already projects to the owner. The new end is proven from the server's own rows and only ends that
-- hero's own hunt early. No client reaches any of the three bodies (§4 asserts it).
--
-- ── COST (rows and bytes at 100x players) ────────────────────────────────────
-- No table, no row, no ledger row. The fuse's one count already ran. The member read adds one integer to a jsonb it builds. The proof runs
-- only on a window that ends bag_full: one count over the hero's bag (at most its cap of rows, a primary-key range) and its hunt bag.
--
-- EDGE: src/data/hunt-sessions.js and src/core/{member,action-rules,combat-sim,hunt-rewards}.js and hr-accrue/hunt-settle.js ride the
--   hr-accrue bundle, so pack-edge --hash moves. Edge first: the release's one deploy lands before this file applies. That order is
--   safe: the new engine against a database before this file reads no cap (hr_hunt_member_state carries none), proposes no bag_full
--   end and lands loot as the old hr_apply allows; from this file on it reads the cap. The other order is not: an engine without the
--   cap against this file proposes a full bag's loot past it, and those windows are refused bank_full (six forfeit the hunt).
-- CLIENT: the end card's label (src/hunt-view/summary-model.js END_WORDS, src/data/text/summary.js end_bag_full), beside the card's
--   existing Expand link for a full bag. The bag's foot keeps its used / cap line.
-- GUARDS: tests/hunt-sessions-settle.mjs BAG-CAP (the browser closed and the hunt viewed: the hunt ends bag_full, the bag never passes its
--   cap, nothing refused or forfeited; a forged hunt delta past the cap is refused) and MEMBER-STATE (the cap in the lean read), §4 below.
-- REVERSIBLE: re-apply hr_hunt_member_state from 2027-03-13-gm-tools.sql, and put back the two pre images (§0's pins) by removing the
--   spliced blocks. The end reason is the catalogue's (1069). No row or value moves.
-- WIPE: nothing new to wipe.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PINS ────────────────────────────────────────────
-- Each body is the image this file was written against (the replayed chain through 1090) or this file's own (a second apply): md5 of
-- prosrc with carriage returns removed.
do $mig$
declare v_r record; v_md5 text;
begin
  if not exists (select 1 from public.hr_hunt_end_reasons where reason = 'bag_full' and resumes) then
    raise exception 'PRECONDITION: apply 1069-gear-phase-b-hunt-sessions-catalogue.generated.sql first (END_ORDER''s bag_full)'; end if;
  if to_regclass('public.hunt_flame') is null or to_regclass('public.hunt_bag') is null then
    raise exception 'PRECONDITION: a table the proof reads is missing (hunt_flame, hunt_bag)'; end if;
  for v_r in select * from (values
    ('public.hr_apply(uuid,integer,bigint,uuid,jsonb)', '15912166fac631181fa84c2de79e98a5', '45fa8d1ad37b678eb042484122bbf5de'),
    ('public.hr_hunt_member_state(uuid,integer)', '8013ea3daeb4af94ce651786fbcdb663', '40423d8f1b6b0ffd4e09f132ea14a564'),
    ('public.hr_hunt_settle_session(uuid,integer,uuid,jsonb)', 'a2991dfe16b083693b702f7a910ede1e', 'a71d426808657646666b9fa14b682697')) t(fn, pre, post) loop
    select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure(v_r.fn);
    if v_md5 is null then raise exception 'PIN: % is missing', v_r.fn; end if;
    if v_md5 is distinct from v_r.pre and v_md5 is distinct from v_r.post then
      raise exception 'PIN: % is neither the image this file changes (%) nor its own (%): md5 % - another file moved it; re-pin', v_r.fn, v_r.pre, v_r.post, v_md5;
    end if;
  end loop;
end $mig$;

-- ── §1 THE FUSE (hr_apply, one splice; a second apply finds the post image) ──
do $mig$
declare v_def text; v_old text; v_new text; v_n int;
begin
  v_def := replace(pg_get_functiondef('public.hr_apply(uuid,integer,bigint,uuid,jsonb)'::regprocedure), chr(13), '');
  if strpos(v_def, 'BAG-FULL-ENDS-HUNT') = 0 then
    v_old := $a$      -- HUNT-LOOT-PAST-CAP (2027-02-11-hunt-loot-past-bag-cap.sql): no hunt stops or forfeits for a full bag
      -- (hr.hunt_session is hr_hunt_apply_member's own stamp); every other delta stops at the cap.
      if coalesce(current_setting('hr.hunt_session', true), '') = '' and v_stacks > v_st.bank_cap and v_stacks > v_stacks_before then$a$;
    v_new := $a$      -- BAG-FULL-ENDS-HUNT (1094-bag-full-ends-hunt.sql; audit pass 2 B-05): every delta stops at the cap, a hunt's loot too
      -- (2027-02-11-hunt-loot-past-bag-cap.sql's pass for hr.hunt_session is gone). The engine lands no new kind past the cap and ends the
      -- hunt bag_full (src/core/member.js), so an honest settle never meets this refusal.
      if v_stacks > v_st.bank_cap and v_stacks > v_stacks_before then$a$;
    v_n := (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old);
    if v_n <> 1 then raise exception 'hr_apply: BAG-FULL-ENDS-HUNT anchor matched % times (need 1): the body moved', v_n; end if;
    -- CREATE OR REPLACE keeps the function's grants.
    execute replace(v_def, v_old, v_new);
  end if;
end $mig$;

-- ── §2 THE CAP IN THE SETTLE'S READ (hr_hunt_member_state, restated whole: 2027-03-13-gm-tools.sql's body and one line) ──
CREATE OR REPLACE FUNCTION public.hr_hunt_member_state(p_user uuid, p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
-- 2027-02-02-settle-cost.sql: one hunt member's ENGINE INPUTS, in hr_state_of's shape and by its expressions (each
-- key below is the hr_state_of key of the same name, copied, not re-derived): what hunt-settle.js memberInput reads
-- through envelope.js engineInputsFromEnvelope, and nothing else. A key added to that reader is added HERE, and
-- tests/hunt-sessions-settle.mjs MEMBER-STATE (the engine input built from this and from hr_state_of, compared)
-- goes red until it is.
declare v_st  public.player_state%rowtype;
        v_vit jsonb;
begin
  select * into v_st from public.player_state where user_id = p_user and slot = coalesce(p_slot, 0);
  if not found then return jsonb_build_object('ok', false, 'error', 'no_character'); end if;
  -- hr_state_of's `state.hp` is the stored HP held under the DERIVED max (Level and armour): the same call.
  v_vit := public.hr_vitals_of(p_user, v_st.slot);
  return jsonb_build_object(
    'ok', true,
    'version', v_st.version,
    -- GM-TOOLS (2027-03-13-gm-tools.sql): the engine rolls no Hearthfind for a walled hero (envelope.js).
    'gm', public.hr_gm_section(p_user, v_st.slot),
    'buffs', coalesce((
      select jsonb_agg(jsonb_build_object(
               'type', e.v->>'type',
               'magnitude', (e.v->>'magnitude')::numeric,
               'until', e.v->>'until',
               'from', e.v->>'from',
               'scale', coalesce((e.v->>'scale')::numeric, 1),
               'remaining_ms', greatest(0, floor(
                 extract(epoch from ((e.v->>'until')::timestamptz - now())) * 1000))::bigint)
               order by (e.v->>'until')::timestamptz)
        from jsonb_array_elements(coalesce(v_st.buffs, '[]'::jsonb)) as e(v)
    ), '[]'::jsonb),
    'state', jsonb_build_object(
      -- BAG-FULL-ENDS-HUNT (1094-bag-full-ends-hunt.sql): the bag's cap in kinds, hr_state_of's own column, read by hunt-settle.js memberInput.
      'bank_cap', v_st.bank_cap,
      -- ACCOUNT GOLD (2026-12-15-account-gold.sql): ONE purse per account, every slot reads it.
      'gold', coalesce((select w.gold from public.account_wallet w where w.user_id = p_user), 0),
      'hp', least(v_st.hp, (v_vit->>'max_hp')::int),
      'level_xp', v_st.level_xp,
      'hearthfind_ready', true,
      'deaths_lifetime', coalesce((select pp.value from public.player_progress pp
                                    where pp.user_id = p_user and pp.slot = v_st.slot
                                      and pp.kind = 'stat' and pp.key = 'deaths'
                                      and pp.period_key = ''), 0),
      'deaths_today',    coalesce((select pp.value from public.player_progress pp
                                    where pp.user_id = p_user and pp.slot = v_st.slot
                                      and pp.kind = 'stat' and pp.key = 'deaths'
                                      and pp.period_key = public.hr_utc_day_key(now())), 0)),
    -- the raw XP and the carried remainder (envelope.js reads .xp and .frac); the Level is the engine's own derivation
    'skills', coalesce((
      select jsonb_object_agg(skill_id, jsonb_build_object('xp', xp, 'frac', xp_frac))
        from public.player_skills where user_id = p_user and slot = v_st.slot), '{}'::jsonb),
    'inventory', coalesce((
      select jsonb_object_agg(item_id, qty)
        from public.player_inventory where user_id = p_user and slot = v_st.slot), '{}'::jsonb),
    'equipment', coalesce((
      select jsonb_object_agg(equip_slot, item_id)
        from public.player_equipment where user_id = p_user and slot = v_st.slot), '{}'::jsonb));
end $function$;
revoke all on function public.hr_hunt_member_state(uuid, integer) from public, anon, authenticated, service_role;
do $grants$
declare v_role text;
begin
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then
      execute format('revoke all on function public.hr_hunt_member_state(uuid, integer) from %I', v_role); end if;
  end loop;
end $grants$;

-- ── §3 THE PROOF (hr_hunt_settle_session, one splice; a second apply finds the post image) ─
do $mig$
declare v_def text; v_old text; v_new text; v_n int;
begin
  v_def := replace(pg_get_functiondef('public.hr_hunt_settle_session(uuid,integer,uuid,jsonb)'::regprocedure), chr(13), '');
  if strpos(v_def, 'BAG-FULL-ENDS-HUNT') = 0 then
    v_old := $a$      -- RULE (lane action-engine): one of the hero's own stop rules held (src/core/hunt/conditions.js);$a$;
    v_new := $a$      -- BAG-FULL-ENDS-HUNT (1094-bag-full-ends-hunt.sql; audit pass 2 B-05): a drop took the bag's last space or found none
      -- (src/core/member.js THE BAG'S ROOM). Counted as the engine counts it: the bag's kinds after this window's loot and its sale to
      -- cover a store charge (hr_hunt_apply_member wrote both before this call), every hunt-bag line holding units before this window's
      -- uses (they come home with it), and every kind this hunt sold to cover (hunt_session_tally.covered: a stack sold out after the
      -- drop that filled the bag freed a space the engine had counted). A lit Inner Flame (hunt_flame) burns Remains off the delta the
      -- engine counted, so there it is provable only as "the fire was lit". It can only stop value, never mint it.
      when 'bag_full' then exists (select 1 from public.hunt_flame f where f.session_id = p_session)
                           or (select count(*) from (
                                 select i.item_id from public.player_inventory i where i.user_id = p_user and i.slot = p_slot
                                 union
                                 select b.item_id from public.hunt_bag b where b.session_id = p_session and b.qty_left > 0
                                 union
                                 select c.key from public.hunt_session_tally t
                                  cross join lateral jsonb_each(case when jsonb_typeof(t.covered) = 'object' then t.covered else '{}'::jsonb end) c
                                  where t.session_id = p_session) k)
                              >= (select ps.bank_cap from public.player_state ps where ps.user_id = p_user and ps.slot = p_slot)
$a$ || v_old;
    v_n := (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old);
    if v_n <> 1 then raise exception 'hr_hunt_settle_session: BAG-FULL-ENDS-HUNT anchor matched % times (need 1): the body moved', v_n; end if;
    execute replace(v_def, v_old, v_new);
  end if;
end $mig$;

-- ── §4 THE SELF-CHECK, BY EXECUTING IT (CLAUDE.md §4; every probe row rolled back) ─
-- One probe hero through the real verbs: (a) the settle's lean read hands the engine hr_state_of's own cap; (b) under the settle's stamp
-- (hr.hunt_session) a hunt's new kind at the cap is refused bank_full and more of a held kind lands; over the cap a held kind still lands
-- and a new kind is refused (2027-02-11-hunt-loot-past-bag-cap.sql's pass is gone); (c) a window ending bag_full one space under the cap is
-- refused end_not_proven and moves nothing; (d) with a hunt-bag line of a new kind still holding units (it comes home), the same window
-- ends the session bag_full, an automatic end, and the walk home leaves the bag exactly at its cap; (e) each splice once, every body §0's
-- post pin, no client reaches any of the three bodies.
-- Fails on the pre images: (a) has no cap, (b) lands the hunt's new kind, (c) and (d) answer bad_end (no bag_full row) or end_not_proven.
do $$
declare
  c_u  constant uuid := '000000d7-0000-4000-a000-0000ba9f1091';
  k    constant text := '000000d7-0000-4000-a000-0000';
  v jsonb; v_ver bigint; v_cap int; v_g text; v_s uuid; v_i uuid; v_at timestamptz; v_t bigint; v_new text[]; v_keep text; v_line text; v_role text;
begin
  begin
    execute $f$
      create function pg_temp.hr_bf_settle(p_inst uuid, p_swings bigint, p_reason text) returns jsonb
      language plpgsql set search_path = public, pg_catalog as $b$
      -- One instance window of p_swings swings, as the engine proposes it: its one member, no kill, no loot, ending p_reason.
      declare v_i public.hunt_instances%rowtype; v_s public.hunt_sessions%rowtype; v_t bigint; v_to timestamptz;
              v_eat timestamptz; v_mto timestamptz; v_ver bigint; v_s0 bigint; v_e jsonb;
      begin
        perform set_config('request.jwt.claim.sub', '', true);
        select * into v_i from public.hunt_instances where id = p_inst;
        select * into v_s from public.hunt_sessions where instance_id = p_inst and ended_at is null;
        v_t := public.hr_hunt_limit('swing_interval_ms');
        v_eat := v_s.settled_to + make_interval(secs => p_swings * v_t / 1000.0);
        v_mto := v_eat + interval '1 millisecond';
        v_to := v_i.settled_to + make_interval(secs => p_swings * v_t / 1000.0);
        v_s0 := public.hr_stamina_of(v_s.user_id, v_s.slot, v_s.settled_to);
        select version into v_ver from public.player_state where user_id = v_s.user_id and slot = v_s.slot;
        execute 'set local role hr_engine';
        v_e := public.hr_hunt_apply_instance(p_inst, v_i.world_swing,
          jsonb_build_object('to', v_to, 'world_swing', v_i.world_swing + p_swings, 'world', null),
          jsonb_build_array(jsonb_build_object('user', v_s.user_id, 'slot', v_s.slot, 'session', v_s.id,
            'version', v_ver, 'intent', gen_random_uuid(),
            'delta', jsonb_build_object('accrued_to', v_mto, 'level_xp', 0,
              'journal', jsonb_build_object('kind', 'combat', 'intent', 'accrue',
                'meta', jsonb_build_object('ms', p_swings * v_t, 'ticks', p_swings, 'kills', 0, 'mon', v_s.hunt_id, 'from', v_s.settled_to, 'to', v_mto))),
            'hunt', jsonb_build_object('swing_from', v_s.swing_index, 'swing_to', v_s.swing_index + p_swings, 'to', v_mto,
              'next_swing_at', v_mto, 'uses', '{}'::jsonb, 'paid_ms', p_swings * v_t, 'raw_xp', '{}'::jsonb,
              'hints', jsonb_build_object('slot_dry', '{}'::jsonb, 'rare_drop', '[]'::jsonb, 'death', '[]'::jsonb),
              'ended', jsonb_build_object('reason', p_reason, 'at', v_eat), 'buys', '{}'::jsonb, 'cover', '{}'::jsonb,
              'stamina', greatest(0, v_s0 - p_swings * v_t), 'death_xp', '[]'::jsonb, 'unit_id', null, 'tick_ms', v_t),
            'analyzer', null)), null, null);
        execute 'reset role';
        return v_e;
      end $b$ $f$;
    update public.hr_hunt_config set enabled = true where id;
    v_t := public.hr_hunt_limit('swing_interval_ms');
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    insert into auth.users (id) values (c_u) on conflict (id) do nothing;
    insert into public.profiles (id, display_name) values (c_u, 'Probe Bagfull') on conflict (id) do update set display_name = excluded.display_name;
    insert into public.hr_access_allowlist (user_id, note) values (c_u, 'bag-full-ends-hunt §4 probe') on conflict (user_id) do nothing;
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', v->>'created', '') <> 'true' then raise exception 'bag-full §4-harness: hr_create_character refused: %', v; end if;
    update public.player_state set active_kind = 'idle', active_id = null where user_id = c_u and slot = 0;
    insert into public.social_presence (user_id, slot, seen_at) values (c_u, 0, now()) on conflict (user_id) do update set seen_at = now();
    select bank_cap into v_cap from public.player_state where user_id = c_u and slot = 0;
    if not (v_cap > 2) then raise exception 'bag-full §4-harness: the bag''s cap is %', v_cap; end if;

    -- (a) THE CAP IN THE SETTLE'S READ: hr_state_of's own column.
    if (public.hr_hunt_member_state(c_u, 0)->'state'->'bank_cap') is distinct from to_jsonb(v_cap)
       or (public.hr_hunt_member_state(c_u, 0)->'state'->'bank_cap') is distinct from (public.hr_state_of(c_u, 0)->'state'->'bank_cap') then
      raise exception 'bag-full §4(a): the lean read says cap %, hr_state_of %, the row %', public.hr_hunt_member_state(c_u, 0)->'state'->'bank_cap',
        public.hr_state_of(c_u, 0)->'state'->'bank_cap', v_cap; end if;

    -- The hunt: the first plain ground (no room, yard, climb or call), entered with nothing packed, its clocks set 20 minutes back.
    select g.hunt_id into v_g from public.hr_hunt_grounds g left join public.hr_hunts h on h.hunt_id = g.hunt_id
     where not exists (select 1 from public.hr_training_grounds t where t.hunt_id = g.hunt_id)
       and not exists (select 1 from public.hr_tower_rules t where t.hunt_id = g.hunt_id)
       and not exists (select 1 from public.hr_boss_calls t where t.hunt_id = g.hunt_id)
       and not exists (select 1 from public.hr_boss_halls t where t.hunt_id = g.hunt_id)
     order by coalesce(h.band_min, 0), g.hunt_id limit 1;
    if v_g is null then raise exception 'VERIFY CANNOT RUN: no plain hunt ground'; end if;
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_hunt_enter(0, v_g, '[]'::jsonb, 0, null, (k || 'ba9f0001')::uuid);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'bag-full §4-harness: entering % answered %', v_g, v; end if;
    select id, instance_id into v_s, v_i from public.hunt_sessions where user_id = c_u and slot = 0 and ended_at is null;
    v_at := date_trunc('second', now() - interval '20 minutes');
    update public.hunt_sessions set entered_at = v_at - interval '1 minute', hunt_from = v_at, settled_to = v_at, next_swing_at = v_at where id = v_s;
    update public.hunt_instances set settled_to = v_at, next_swing_at = v_at where id = v_i;

    -- The bag at exactly its cap, two kinds kept out of it.
    select array_agg(item_id) into v_new from (select i.item_id from public.hr_items i
       where i.item_id like '%\_ore' or i.item_id like 'raw\_%' order by i.item_id limit 2) x;
    delete from public.player_inventory where user_id = c_u and slot = 0;
    insert into public.player_inventory (user_id, slot, item_id, qty)
      select c_u, 0, i.item_id, 5 from public.hr_items i where not (i.item_id = any (v_new)) order by i.item_id limit v_cap;
    if array_length(v_new, 1) <> 2 or (select count(*) from public.player_inventory where user_id = c_u and slot = 0) <> v_cap then
      raise exception 'bag-full §4-harness: the bag is not at its cap'; end if;
    select item_id into v_keep from public.player_inventory where user_id = c_u and slot = 0 order by item_id limit 1;

    -- (b) THE FUSE HOLDS FOR A HUNT (the settle's own stamp).
    perform set_config('hr.hunt_session', v_s::text, true);
    select version into v_ver from public.player_state where user_id = c_u and slot = 0;
    v := public.hr_apply(c_u, 0, v_ver, gen_random_uuid(), jsonb_build_object('items', jsonb_build_object(v_new[1], 1), 'journal', jsonb_build_object('kind', 'admin', 'intent', 'probe')));
    if v->>'error' is distinct from 'bank_full' then raise exception 'bag-full §4(b): a hunt''s new kind at the cap answered %', v; end if;
    v := public.hr_apply(c_u, 0, v_ver, gen_random_uuid(), jsonb_build_object('items', jsonb_build_object(v_keep, 1), 'journal', jsonb_build_object('kind', 'admin', 'intent', 'probe')));
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'bag-full §4(b): a hunt''s held kind at the cap answered %', v; end if;
    insert into public.player_inventory (user_id, slot, item_id, qty) values (c_u, 0, v_new[2], 1);
    select version into v_ver from public.player_state where user_id = c_u and slot = 0;
    v := public.hr_apply(c_u, 0, v_ver, gen_random_uuid(), jsonb_build_object('items', jsonb_build_object(v_keep, 1), 'journal', jsonb_build_object('kind', 'admin', 'intent', 'probe')));
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'bag-full §4(b): a hunt''s held kind over the cap answered %', v; end if;
    select version into v_ver from public.player_state where user_id = c_u and slot = 0;
    v := public.hr_apply(c_u, 0, v_ver, gen_random_uuid(), jsonb_build_object('items', jsonb_build_object(v_new[1], 1), 'journal', jsonb_build_object('kind', 'admin', 'intent', 'probe')));
    if v->>'error' is distinct from 'bank_full' then raise exception 'bag-full §4(b): a hunt''s new kind over the cap answered %', v; end if;
    perform set_config('hr.hunt_session', '', true);
    if (select count(*) from public.player_inventory where user_id = c_u and slot = 0 and item_id = v_new[1]) <> 0 then
      raise exception 'bag-full §4(b): a refused kind is in the bag'; end if;

    -- (c) ONE SPACE UNDER THE CAP: a bag_full end is not proven, nothing moves.
    delete from public.player_inventory where user_id = c_u and slot = 0 and item_id in (v_new[2], v_keep);
    if (select count(*) from public.player_inventory where user_id = c_u and slot = 0) <> v_cap - 1 then
      raise exception 'bag-full §4-harness: the bag is not one under its cap'; end if;
    v := pg_temp.hr_bf_settle(v_i, 30, 'bag_full');
    if v->>'error' is distinct from 'end_not_proven' or (select ended_at from public.hunt_sessions where id = v_s) is not null
       or (select settled_to from public.hunt_sessions where id = v_s) <> v_at then
      raise exception 'bag-full §4(c): a bag_full end one space under the cap answered %', v; end if;

    -- (d) A HUNT-BAG LINE OF A NEW KIND STILL HOLDING UNITS fills the last space: the end is proven, the walk home fills the bag exactly.
    select s.item_id into v_line from public.hr_hunt_supplies s
     where not exists (select 1 from public.player_inventory p where p.user_id = c_u and p.slot = 0 and p.item_id = s.item_id)
     order by s.item_id limit 1;
    insert into public.hunt_bag (session_id, user_id, slot, item_id, qty_loaded, qty_left, essential) values (v_s, c_u, 0, v_line, 3, 3, false);
    v := pg_temp.hr_bf_settle(v_i, 30, 'bag_full');
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'bag-full §4(d): the honest bag_full end answered %', v; end if;
    if (select end_reason from public.hunt_sessions where id = v_s) is distinct from 'bag_full'
       or (select ended_at from public.hunt_sessions where id = v_s) is distinct from v_at + make_interval(secs => 30 * v_t / 1000.0) then
      raise exception 'bag-full §4(d): the session ended % at %', (select end_reason from public.hunt_sessions where id = v_s),
        (select ended_at from public.hunt_sessions where id = v_s); end if;
    if (select count(*) from public.player_inventory where user_id = c_u and slot = 0) <> v_cap
       or not exists (select 1 from public.player_inventory where user_id = c_u and slot = 0 and item_id = v_line) then
      raise exception 'bag-full §4(d): the walk home left % kinds (cap %)', (select count(*) from public.player_inventory where user_id = c_u and slot = 0), v_cap; end if;
    if not exists (select 1 from public.hr_hunt_end_reasons where reason = 'bag_full' and resumes) then
      raise exception 'bag-full §4(d): bag_full is not an automatic end'; end if;
    raise exception using errcode = 'HRBFH', message = 'bag-full-ends-hunt §4 complete - rolling back';
  exception when sqlstate 'HRBFH' then
    null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('hr.hunt_session', '', true);
  if exists (select 1 from public.player_state where user_id = c_u) or to_regprocedure('pg_temp.hr_bf_settle(uuid,bigint,text)') is not null then
    raise exception 'VERIFY: §4 LEAKED a probe row or function'; end if;
  -- (e) EACH SPLICE ONCE, EVERY BODY §0's POST PIN (so a second apply passes §0 and moves no body), NO CLIENT REACHES ANY OF THEM.
  if (select (length(prosrc) - length(replace(prosrc, 'BAG-FULL-ENDS-HUNT', ''))) / length('BAG-FULL-ENDS-HUNT')
        from pg_proc where oid = 'public.hr_apply(uuid,integer,bigint,uuid,jsonb)'::regprocedure) <> 1
     or (select (length(prosrc) - length(replace(prosrc, 'BAG-FULL-ENDS-HUNT', ''))) / length('BAG-FULL-ENDS-HUNT')
        from pg_proc where oid = 'public.hr_hunt_settle_session(uuid,integer,uuid,jsonb)'::regprocedure) <> 1
     or position('HUNT-LOOT-PAST-CAP' in (select prosrc from pg_proc where oid = 'public.hr_apply(uuid,integer,bigint,uuid,jsonb)'::regprocedure)) > 0 then
    raise exception 'VERIFY(e): a body carries the BAG-FULL-ENDS-HUNT splice other than once, or hr_apply still lets a hunt past the cap'; end if;
  if (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = 'public.hr_apply(uuid,integer,bigint,uuid,jsonb)'::regprocedure) is distinct from '45fa8d1ad37b678eb042484122bbf5de'
     or (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = 'public.hr_hunt_member_state(uuid,integer)'::regprocedure) is distinct from '40423d8f1b6b0ffd4e09f132ea14a564'
     or (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = 'public.hr_hunt_settle_session(uuid,integer,uuid,jsonb)'::regprocedure) is distinct from 'a71d426808657646666b9fa14b682697' then
    raise exception 'VERIFY(e): the bodies landed as % / % / %, not §0''s post pins',
      (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = 'public.hr_apply(uuid,integer,bigint,uuid,jsonb)'::regprocedure),
      (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = 'public.hr_hunt_member_state(uuid,integer)'::regprocedure),
      (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = 'public.hr_hunt_settle_session(uuid,integer,uuid,jsonb)'::regprocedure); end if;
  foreach v_role in array array['public', 'anon', 'authenticated', 'service_role'] loop
    if has_function_privilege(v_role, 'public.hr_apply(uuid,integer,bigint,uuid,jsonb)', 'execute')
       or has_function_privilege(v_role, 'public.hr_hunt_member_state(uuid,integer)', 'execute')
       or has_function_privilege(v_role, 'public.hr_hunt_settle_session(uuid,integer,uuid,jsonb)', 'execute') then
      raise exception 'VERIFY(e): % can execute a body this file changed', v_role; end if;
  end loop;
  if not has_function_privilege('hr_engine', 'public.hr_apply(uuid,integer,bigint,uuid,jsonb)', 'execute')
     or has_function_privilege('hr_engine', 'public.hr_hunt_member_state(uuid,integer)', 'execute') then
    raise exception 'VERIFY(e): hr_engine''s grants moved'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice 'bag-full-ends-hunt: a hunt''s loot stops at the bag''s cap, the engine reads the cap, and a bag_full end is proven from the bag it leaves';
end $$;
