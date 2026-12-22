-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1565-talent-test.sql — TEST A TALENT BUILD BEFORE SPENDING POINTS: the engine's one read
--   (claude/project-thread-8uknw7, 2026-12-22; Security S-177).
--
-- STATUS: supabase/migration-notes/1565-talent-test.sql.json (STAGED until the Coordinator applies it). One transaction by the apply tool;
-- never begin/commit here. A second apply is byte-identical.
--
-- ── HOW IT PLAYS ─────────────────────────────────────────────────────────────
-- A player lays out talents without spending a point and presses Test. The server fights the same practice fights twice, once with the build
-- the hero holds and once with the draft, and answers damage, healing, damage taken and mana a minute for each, with the spread.
--
-- ── WHAT ────────────────────────────────────────────────────────────────────�
-- hr_talent_test_read(p_user, p_slot, p_nodes), the engine's alone (supabase/functions/hr-accrue/talent-test.js): spends the rate limit, checks
-- the switch and the draft, and answers the account's own company (up to four heroes, the asking one always in) in hr_hunt_instance_read's
-- member shape by that read's own functions, with the ground, stance and step it would open at. The fight is the edge's; nothing comes back.
--   { ok, hunt, risk, step, level, members: [{ user, slot, seat, session, state, perks, worn_traits, worn_signature, worn_imbues }] }
--   refusals: closed, rate_limited, feature_off, talents_closed, no_character, no_points, vow_level, vow_slots, and hr_talent_build_problem's
-- hr_feature_switches 'talent_test', off: every press answers feature_off until the Coordinator turns it on.
--
-- ── SECURITY ─────────────────────────────────────────────────────────────────
-- THE ONLY WRITES ARE THE RATE COUNTER AND A RATE-LIMITED PRESS'S SAMPLED REFUSAL ROW (two counter rows an account, 6 a minute and 60 an hour: one press is about a second of engine time). The session it
-- reads through is a row value built here with a fresh id, never inserted. No client role may call it: it takes a user id, and the edge passes
-- the verified one. Every hero it reads is p_user's. No hunt's seed secret is read or answered: the practice dice are the edge's own constant.
-- COST: one statement a press; no settle, envelope or tick reads it. REVERSIBLE: drop the function, delete the switch row.
-- ════════════════════════════════════════════════════════════════════════

do $mig$
begin
  if to_regprocedure('public.hr_talents_live_of(uuid,integer)') is null or to_regprocedure('public.hr_worn_imbues_of(uuid,integer)') is null then
    raise exception 'PRECONDITION: apply 1366-talents-in-hunt.sql and 1077-worn-imbues.sql first'; end if;
  if position('hr_talent_test_read(uuid,integer,jsonb)' in (select prosrc from pg_proc where oid = to_regprocedure('public.hr_assert_grant_hygiene(boolean)'))) = 0 then
    raise exception 'PRECONDITION: apply 1550-market-trait-filter.sql first (its grant detector names hr_talent_test_read)'; end if;
end $mig$;

insert into public.hr_feature_switches (switch_id, scope, note) values
  ('talent_test', 'off', '1565-talent-test.sql: testing a talent build before spending points (hr-accrue talent_test). Off: every press answers feature_off')
  on conflict (switch_id) do nothing;

create or replace function public.hr_talent_test_read(p_user uuid, p_slot integer, p_nodes jsonb)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare
  c_min constant int := 6; c_hour constant int := 60; c_heroes constant int := 4;
  v_why text; v_lv int; v_vows int; v_hunt text; v_risk text; v_step int; v_floor int; v_s public.hunt_sessions%rowtype; v_members jsonb := '[]'::jsonb;
  v_party uuid; v_m jsonb; r record;
begin
  -- TALENT-TEST (1565-talent-test.sql): the engine's one read for a build test; it writes the rate counter, and a rate-limited press's sampled row in hr_rejections.
  if p_user is null or p_slot is null or not public.hr_admitted(p_user) then return jsonb_build_object('ok', false, 'error', 'closed'); end if;
  if not public.hr_feature_on('talent_test', p_user) then return jsonb_build_object('ok', false, 'error', 'feature_off'); end if;
  if not public.hr_rate_ok(p_user, 'talent_test', c_min, interval '1 minute') then
    if public.hr_rate_sample_weight(public.hr_rate_over(p_user, 'talent_test') - c_min) > 0 then
      perform public.hr_record_rejection(p_user, p_slot, 'talent_test', 'rate_limited', jsonb_build_object('limit', c_min, 'per', '1 minute'),
        public.hr_rate_sample_weight(public.hr_rate_over(p_user, 'talent_test') - c_min));
    end if;
    return jsonb_build_object('ok', false, 'error', 'rate_limited');
  end if;
  if not public.hr_rate_ok(p_user, 'talent_test_hour', c_hour, interval '1 hour') then
    if public.hr_rate_sample_weight(public.hr_rate_over(p_user, 'talent_test_hour') - c_hour) > 0 then
      perform public.hr_record_rejection(p_user, p_slot, 'talent_test', 'rate_limited', jsonb_build_object('limit', c_hour, 'per', '1 hour'),
        public.hr_rate_sample_weight(public.hr_rate_over(p_user, 'talent_test_hour') - c_hour));
    end if;
    return jsonb_build_object('ok', false, 'error', 'rate_limited');
  end if;
  if not coalesce((select t.live from public.hr_talent_rules t where t.id), false) then return jsonb_build_object('ok', false, 'error', 'talents_closed'); end if;
  select public.hr_char_level(ps.level_xp) into v_lv from public.player_state ps where ps.user_id = p_user and ps.slot = p_slot;
  if not found then return jsonb_build_object('ok', false, 'error', 'no_character'); end if;

  -- THE DRAFT: on the map, and no more than this hero could hold today (hr_talent_spend_problem's own Level rules)
  v_why := public.hr_talent_build_problem(p_nodes);
  if v_why is null and p_nodes ? 'order' then v_why := 'bad_intent'; end if;
  if v_why is null and public.hr_talent_spent(p_nodes) > public.hr_talent_points(v_lv) then v_why := 'no_points'; end if;
  if v_why is null then
    select count(*) into v_vows from jsonb_object_keys(p_nodes) k join public.hr_talent_nodes x on x.id = k where x.kind = 'vow';
    if v_vows > 0 and v_vows > (select count(*) from public.hr_talent_rules t, unnest(t.vow_slots) s where t.id and s <= v_lv) then
      v_why := case when v_lv < (select t.vow_slots[1] from public.hr_talent_rules t where t.id) then 'vow_level' else 'vow_slots' end; end if;
  end if;
  if v_why is not null then return jsonb_build_object('ok', false, 'error', v_why); end if;

  -- THE GROUND: where the hero hunts or goes next, if it stands on the Danger scale; else the scale's ground it last held a step on; else the last
  -- one its Level opens
  select g.hunt_id, g.floor_step into v_hunt, v_floor from public.hr_danger_grounds g
    left join public.hunt_density d on d.user_id = p_user and d.slot = p_slot and d.hunt_id = g.hunt_id
    left join public.hr_hunts h on h.hunt_id = g.hunt_id
   order by (g.hunt_id = public.hr_hero_ground_of(p_user, p_slot)) desc nulls last, (d.danger_held is not null) desc, d.updated_at desc nulls last,
            (coalesce(h.band_min, 1) <= v_lv) desc, case when coalesce(h.band_min, 1) <= v_lv then h.band_min else -h.band_min end desc nulls last, g.hunt_id limit 1;
  select coalesce((select hp.risk from public.hero_plans hp where hp.user_id = p_user and hp.slot = p_slot), (select x.default_risk from public.hr_danger_rules x where x.id)) into v_risk;

  -- THE COMPANY: the asking hero, then the account's heroes in its party, then the rest, up to a four
  v_party := public.hr_hunt_party_of(p_user, p_slot);
  for r in select z.slot, d.danger_held, row_number() over (order by z.slot) - 1 as seat from (
             select ps.slot from public.player_state ps
              where ps.user_id = p_user
              order by (ps.slot = p_slot) desc, (v_party is not null and public.hr_hunt_party_of(p_user, ps.slot) is not distinct from v_party) desc, ps.slot limit c_heroes) z
             left join public.hunt_density d on d.user_id = p_user and d.slot = z.slot and d.hunt_id = v_hunt order by z.slot loop
    v_step := least(v_step, coalesce(r.danger_held, v_floor, 0));
    -- a session that is never stored: hr_hunt_member_read answers the hero's set, options and store for it as for a real one
    v_s := null;
    v_s.id := gen_random_uuid(); v_s.instance_id := gen_random_uuid(); v_s.user_id := p_user; v_s.slot := r.slot; v_s.hunt_id := v_hunt;
    v_s.version := 0; v_s.swing_index := 0; v_s.hunt_from := now(); v_s.settled_to := now(); v_s.next_swing_at := now(); v_s.entered_at := now();
    v_s.preset := coalesce((select h.preset from public.hunt_sessions h where h.user_id = p_user and h.slot = r.slot order by h.entered_at desc, h.id limit 1),
                           (select min(a.preset) from public.player_action_sets a where a.user_id = p_user and a.slot = r.slot), 0);
    v_m := public.hr_hunt_member_read(v_s);
    v_members := v_members || jsonb_build_array(jsonb_build_object(
      'user', p_user, 'slot', r.slot, 'seat', r.seat, 'session', v_m, 'perks', public.hr_perks_of(p_user, r.slot),
      -- the talents each hero holds now, not a hunt window's: the build the window shows beside the draft
      'state', public.hr_hunt_member_state(p_user, r.slot) || jsonb_build_object('talents', public.hr_talents_live_of(p_user, r.slot)),
      'worn_traits', public.hr_worn_traits_of(p_user, r.slot), 'worn_signature', public.hr_worn_signature_of(p_user, r.slot),
      'worn_imbues', public.hr_worn_imbues_of(p_user, r.slot)));
  end loop;
  return jsonb_build_object('ok', true, 'hunt', v_hunt, 'risk', v_risk, 'step', v_step, 'level', v_lv, 'members', v_members);
end $fn$;

-- THE GRANT: the engine's alone. ⚠ IF A CLIENT COULD CALL IT IT COULD NAME ANY PLAYER: it takes a user id and answers that account's heroes.
revoke all on function public.hr_talent_test_read(uuid, integer, jsonb) from public, anon, authenticated, service_role;
do $mig$
begin
  if exists (select 1 from pg_roles where rolname = 'hr_tick') then revoke all on function public.hr_talent_test_read(uuid, integer, jsonb) from hr_tick; end if;
  if exists (select 1 from pg_roles where rolname = 'hr_engine') then grant execute on function public.hr_talent_test_read(uuid, integer, jsonb) to hr_engine; end if;
end $mig$;

-- THE DETECTOR names this read in 1550-market-trait-filter.sql's link 30 already (tools/derive-grant-hygiene.mjs, both files staged together): two
-- staged files that each restate it cannot both be applied twice. The precondition above asks for that image.

-- ── §4 SELF-CHECK, EXECUTED, THE PROBE ROLLED BACK ───────────────────────────
-- (a) no client role executes the read; hygiene STRICT is green. (b) off, a press answers feature_off and spends nothing.
-- (c) on, a hero's empty draft answers its own company on a Danger ground, a draft past its points is no_points, junk is refused, and no table
--     but the rate counter moved. (d) the seventh press in a minute is rate_limited.
do $chk$
declare
  c_a constant uuid := '000000c1-0000-4000-a000-000015650001';
  v jsonb; v_was text; v_now text; v_move text; i int;
begin
  if has_function_privilege('anon', 'public.hr_talent_test_read(uuid,integer,jsonb)', 'execute')
     or has_function_privilege('authenticated', 'public.hr_talent_test_read(uuid,integer,jsonb)', 'execute') then
    raise exception 'VERIFY(a): a client role executes hr_talent_test_read'; end if;
  perform public.hr_assert_grant_hygiene(true);

  update public.hr_talent_rules set live = true where id;
  insert into auth.users (id) values (c_a) on conflict (id) do nothing;
  insert into public.hr_access_allowlist (user_id, note) values (c_a, '1565 §4 probe') on conflict (user_id) do nothing;
  perform set_config('request.jwt.claim.sub', c_a::text, true);
  v := public.hr_create_character(0);
  if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY-harness: hr_create_character refused: %', v - 'envelope'; end if;
  update public.hr_feature_switches set scope = 'off', accounts = '{}' where switch_id = 'talent_test';
  v := public.hr_talent_test_read(c_a, 0, '{}'::jsonb);
  if v->>'error' is distinct from 'feature_off' or exists (select 1 from public.hr_rate_counters where user_id = c_a and bucket like 'talent_test%') then
    raise exception 'VERIFY(b): off, a press answered %', v; end if;
  update public.hr_feature_switches set scope = 'accounts', accounts = array[c_a] where switch_id = 'talent_test';
  v_was := md5(public.hr_state_of(c_a, 0)::text) || (select count(*) from public.hunt_sessions) || ':' || (select count(*) from public.player_ledger);
  v := public.hr_talent_test_read(c_a, 0, '{}'::jsonb);
  if v->>'ok' is distinct from 'true' or jsonb_array_length(v->'members') <> 1 or v->'members'->0->>'user' <> c_a::text
     or not exists (select 1 from public.hr_danger_grounds g where g.hunt_id = v->>'hunt') or v->>'step' is null or v->'members'->0->'state'->>'ok' <> 'true' then
    raise exception 'VERIFY(c): a press answered %', left(v::text, 600); end if;
  select min(x.move) into v_move from public.hr_talent_nodes x join public.hr_talent_nodes p on p.id = x.after_ids[1] and p.kind = 'start' where x.id = x.move || '.r1';
  v := public.hr_talent_test_read(c_a, 0, jsonb_build_object(v_move || '.r1', true));
  if v->>'error' is distinct from 'no_points' then raise exception 'VERIFY(c): a draft past the points answered %', left(v::text, 300); end if;
  v := public.hr_talent_test_read(c_a, 0, '{"nowhere.r1": true}'::jsonb);
  if v->>'error' is distinct from 'unknown_node' then raise exception 'VERIFY(c): junk answered %', left(v::text, 300); end if;
  v_now := md5(public.hr_state_of(c_a, 0)::text) || (select count(*) from public.hunt_sessions) || ':' || (select count(*) from public.player_ledger);
  if v_now is distinct from v_was then raise exception 'VERIFY(c): a press moved the hero'; end if;
  for i in 1..4 loop v := public.hr_talent_test_read(c_a, 0, '{}'::jsonb); end loop;
  if v->>'error' is distinct from 'rate_limited' then raise exception 'VERIFY(d): the seventh press in a minute answered %', left(v::text, 300); end if;
  raise exception 'TALENT-TEST-PROBE-ROLLBACK';
exception when raise_exception then
  if sqlerrm <> 'TALENT-TEST-PROBE-ROLLBACK' then raise; end if;
end $chk$;
