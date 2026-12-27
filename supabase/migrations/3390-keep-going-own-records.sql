-- ════════════════════════════════════════════════════════════════════════
-- 3390-keep-going-own-records.sql: KEEP GOING READS THE PARTY'S OWN HUNTS, AS THE HUNTS LIST DOES
--
-- STAGED, NOT APPLIED. Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4. A second apply is byte-identical.
-- Tyler 2026-12-25: "why is greenfire recommended over hasks's if my exp at hasks was better?". The Hunts list now goes by the party's own best hunts
--   (src/shell/hunt-list.js provenGround, v0.3.51). Keep Going still walked the estimate alone, so the list named one ground and the server sent them to another.
-- WHAT: hr_road_safe NEW (below). hr_road_proven NEW, provenGround step for step: once the estimate's pick and another ground were both hunted, the best Level XP an hour decides,
--   gold where two are within hr_keep_going_rule.tie_pm; only a ground whose Levels hold every hero, only records of the kind that goes (party or alone).
--   hr_keep_going_ground RESTATED (1219's body, a pick that skips a ground closed since, and one step before its return). hr_road_pick and hr_road_next are untouched.
-- NEVER ONTO HARDER GROUND UNPROVEN (2026-12-27): neither the estimate nor the records move a party to a harder ground (a higher first Level) than one it has
--   already hunted without a death: hr_road_safe. The hunt must have run ten minutes, on the same Risk as the hunt that just ended or a higher one, with no
--   hero of its party dead and no fall back. It reads the hunts the server still keeps, a hero's newest 20. With no such hunt Keep Going stays on its ground.
-- WHOSE RECORDS: the hero whose own hunt ended, the first by slot, as the estimate's pick reads (1186). The rest of its party goes with it.
-- WHAT IT CAN DO TO A PARTY: move it up to a ground that hero has hunted before and whose Levels hold every hero, at the Risk its player set, or leave it where it is
--   when the estimate would have moved it. Never up onto ground nobody of it has come through alive. The ends that keep going are unchanged: a death never does.
-- EXPLOIT SURFACE: none new: no client verb, grant, price or lock moves and no client value is read. The records are hunt_bests, written by the settle alone.
-- COST: one hr_hunt_bests_view read (its primary key) and one read of the hero's kept hunts a Keep Going press; nothing a settle or a tick.
-- REVERSIBLE: 1219's hr_keep_going_ground again, then drop hr_road_proven and hr_road_safe. GUARD: tests/keep-going.mjs KG-PICK, KG-OWN.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITION: the body restated is 1219's, or this file's own (a second apply) ──
do $pre$
declare v text;
begin
  if to_regprocedure('public.hr_road_pick(integer[],jsonb)') is null or to_regprocedure('public.hr_hunt_bests_view(uuid,integer)') is null then
    raise exception 'PRECONDITION: apply 1219-one-hunt-road-pick.sql and 1643-hunt-depth-records.sql first'; end if;
  select replace(prosrc, chr(13), '') into v from pg_proc where oid = 'public.hr_keep_going_ground(uuid,integer,text)'::regprocedure;
  if md5(v) not in ('d84d4a3ee3b3a1cbcd2c260bbe93ab1a', '4d6f944c645a8e745618862b791db1e9') then
    raise exception 'PRECONDITION: hr_keep_going_ground is not the body this file restates (%): derive it again', md5(v); end if;
end $pre$;

-- ── §1 provenGround(levels, huntRows(), usual, estimateOf(usual), huntBestsOf, party) -> the ground's id, or null where its own hunts can't say ──
create or replace function public.hr_road_safe(p_uid uuid, p_slot int, p_hunt text)
returns int language sql stable set search_path = public, pg_catalog as $fn$
  with was as (   -- the Risk of the hunt that just ended there; none said is the lowest
    select coalesce((select t.rank from public.hr_danger_stances t where t.risk = coalesce(s.risk_end, s.risk_from)), 0) as rank
      from public.hunt_sessions s where s.user_id = p_uid and s.slot = p_slot and s.hunt_id = p_hunt and s.ended_at is not null
     order by s.entered_at desc limit 1)
  select greatest((select g.band_lo from public.hr_road_grounds g where g.hunt_id = p_hunt),
    (select max(g.band_lo) from public.hunt_sessions s join public.hr_road_grounds g on g.hunt_id = s.hunt_id
      where s.user_id = p_uid and s.slot = p_slot and s.ended_at - s.entered_at >= public.hr_hunt_best_min()
        and s.end_reason is distinct from 'fell_back'
        -- the lower of the Risks it began and ended on: a hunt turned down to Careful proves Careful
        and coalesce((select min(t.rank) from public.hr_danger_stances t where t.risk in (s.risk_from, s.risk_end)), 0) >= coalesce((select rank from was), 0)
        and not exists (select 1 from public.hunt_sessions o join public.hunt_session_tally t on t.session_id = o.id
                         where o.instance_id = s.instance_id and t.deaths > 0
                           and o.entered_at <= s.ended_at and coalesce(o.ended_at, now()) >= s.entered_at)));
$fn$;

create or replace function public.hr_road_proven(p_levels int[], p_usual text, p_est jsonb, p_bests jsonb, p_party boolean)
returns text language sql stable set search_path = public, pg_catalog as $fn$
  with lv as (select min(x) as lo, max(x) as top from unnest(p_levels) x),
  own as (   -- the hunted grounds that count: the usual pick, and every ground whose Levels hold them all
    select g.hunt_id, g.ord, g.hunt_id = p_usual as usual, g.band_lo <= lv.lo and lv.top <= g.band_hi as holds,
           public.hr_keep_going_int(b.m->'xp_h') as xp_h, public.hr_keep_going_int(b.m->'balance_h') as gold
      from public.hr_road_grounds g cross join lv
      cross join lateral (select p_bests -> g.hunt_id -> case when p_party then 'party' else 'solo' end as m) b
     where lv.lo is not null and exists (select 1 from public.hr_hunts h where h.hunt_id = g.hunt_id) and public.hr_keep_going_int(b.m->'xp_h') > 0 and public.hr_keep_going_int(b.m->'balance_h') is not null
       and (g.hunt_id = p_usual or (g.band_lo <= lv.lo and lv.top <= g.band_hi))),
  pool as (  -- the usual pick is worth at least the server's estimate there now, so a record from ten Levels ago never sinks it
    select o.*, greatest(case when o.holds then o.xp_h else 0 end,
                         case when o.usual and public.hr_keep_going_int(p_est->'open') >= 0 and public.hr_keep_going_int(p_est->'xp') >= 0
                                   and public.hr_keep_going_int(p_est->'gold') >= 0 then public.hr_keep_going_int(p_est->'xp') else 0 end) as xp
      from own o)
  select p.hunt_id from pool p cross join public.hr_keep_going_rule r
   where r.id and (select bool_or(usual) and count(*) > 1 from pool)
     and p.xp * 1000 >= (select max(xp) from pool) * (1000 - r.tie_pm)
   order by p.gold desc, p.xp desc, p.usual desc, p.ord limit 1;
$fn$;

-- ── §2 HR_KEEP_GOING_GROUND RESTATED: 1219's body and the OWN-RECORDS step ──
create or replace function public.hr_keep_going_ground(p_uid uuid, p_slot int, p_hunt text)
returns text language plpgsql stable set search_path = public, pg_catalog as $fn$
declare
  r       public.hr_keep_going_rule%rowtype;
  v_lb    jsonb; v_level int; v_into bigint; v_need bigint;
  v_pv    jsonb; v_me int; v_seats jsonb; v_party boolean := false;
  v_gr    jsonb; v_pays jsonb; v_e jsonb; v_pick jsonb; v_soon int; v_levels int[];
  v_proven text; v_was public.hr_road_grounds%rowtype; v_safe int := public.hr_road_safe(p_uid, p_slot, p_hunt);
begin
  select * into r from public.hr_keep_going_rule where id;
  select public.hr_level_block(ps.level_xp) into v_lb from public.player_state ps where ps.user_id = p_uid and ps.slot = p_slot;
  -- levelOf (character-sections.js): whole xp, a Level over 0, whole into, a need over 0
  if public.hr_keep_going_int(v_lb->'xp') is null or public.hr_keep_going_int(v_lb->'xp') < 0
     or coalesce(public.hr_keep_going_int(v_lb->'level'), 0) <= 0
     or public.hr_keep_going_int(v_lb->'into') is null or public.hr_keep_going_int(v_lb->'into') < 0
     or coalesce(public.hr_keep_going_int(v_lb->'need'), 0) <= 0 then return null; end if;
  v_level := public.hr_keep_going_int(v_lb->'level'); v_into := public.hr_keep_going_int(v_lb->'into'); v_need := public.hr_keep_going_int(v_lb->'need');
  -- partyMembershipOf (party-sections.js): an id, members (the first 8, a seat 0..7 each, by seat), and its own seat among them
  v_pv := public.hr_hunt_party_view(p_uid, p_slot);
  if jsonb_typeof(v_pv) = 'object' and jsonb_typeof(v_pv->'id') = 'string'
     and v_pv->>'id' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' and jsonb_typeof(v_pv->'members') = 'array' then
    v_me := case when public.hr_keep_going_int(v_pv->'self_seat') between 0 and 7 then public.hr_keep_going_int(v_pv->'self_seat') end;
    select jsonb_agg(jsonb_build_object('seat', public.hr_keep_going_int(m->'seat'),
                                        'level', case when public.hr_keep_going_int(m->'level') >= 0 then public.hr_keep_going_int(m->'level') end)
                     order by public.hr_keep_going_int(m->'seat'))
      into v_seats from jsonb_array_elements(v_pv->'members') with ordinality x(m, n)
     where n <= 8 and jsonb_typeof(m) = 'object' and public.hr_keep_going_int(m->'seat') between 0 and 7;
    if v_me is not null and exists (select 1 from jsonb_array_elements(coalesce(v_seats, '[]'::jsonb)) s where (s->>'seat')::int = v_me) then
      v_party := true;
    end if;
  end if;
  -- paysOf (gold-estimate-sections.js): every ground's whole pay, or null before the section
  v_gr := public.hr_gold_estimate_view(p_uid, p_slot)->'grounds';
  if jsonb_typeof(v_gr) = 'object' then
    select coalesce(jsonb_object_agg(g.key, public.hr_keep_going_int(g.value->'pay')), '{}'::jsonb) into v_pays
      from jsonb_each(v_gr) g where jsonb_typeof(g.value) = 'object' and public.hr_keep_going_int(g.value->'pay') is not null
       and exists (select 1 from public.hr_hunts h where h.hunt_id = g.key);   -- OWN-RECORDS: a ground closed since is no pick
  end if;
  -- adviceLevels(level, party): the seats' Levels with its own, or its own alone
  v_levels := case when v_party then (select array_agg(case when (s->>'seat')::int = v_me then v_level else (s->>'level')::int end order by (s->>'seat')::int)
                                         from jsonb_array_elements(v_seats) s)
                   else array[v_level] end;
  v_pick := public.hr_road_pick(v_levels, v_pays);
  v_soon := v_level;
  if coalesce(v_pick->>'said' = 'true', false) then
    -- adviceLevel(lv, estimateOf(cs, advised)): a whole open, xp and gold; within NEAR_LEVEL_S of the next Level at that Level XP an hour
    v_e := v_gr -> (v_pick->>'hunt');
    if jsonb_typeof(v_e) = 'object' and public.hr_keep_going_int(v_e->'open') >= 0 and public.hr_keep_going_int(v_e->'xp') >= 0
       and public.hr_keep_going_int(v_e->'gold') >= 0 and public.hr_keep_going_int(v_e->'xp') > 0 and v_need - v_into > 0
       and (v_need - v_into) * 3600 <= public.hr_keep_going_int(v_e->'xp') * r.near_level_s then
      v_soon := v_level + 1;
    end if;
  end if;
  if v_soon <> v_level then
    v_levels := case when v_party then (select array_agg(case when (s->>'seat')::int = v_me then v_soon else (s->>'level')::int end order by (s->>'seat')::int)
                                           from jsonb_array_elements(v_seats) s)
                     else array[v_soon] end;
    v_pick := public.hr_road_pick(v_levels, v_pays);
  end if;
  -- OWN-RECORDS (3390-keep-going-own-records.sql): where the hero's own hunts name the ground that paid most (adviceOf's `proven`), that one is the next, or
  -- none when it is this ground or an easier one. A ground closed to them (an exit at or under their top Level) is left by the road's pick, as before.
  if coalesce(v_pick->>'said' = 'true', false) then
    v_proven := public.hr_road_proven(v_levels, v_pick->>'hunt', v_gr -> (v_pick->>'hunt'), public.hr_hunt_bests_view(p_uid, p_slot)->'grounds',
                                      v_party and jsonb_array_length(v_seats) > 1);
    select * into v_was from public.hr_road_grounds where hunt_id = p_hunt;
    if v_proven is not null and found and not coalesce(v_was.ends_at <= (select max(x) from unnest(v_levels) x), false) then
      return (select g.hunt_id from public.hr_road_grounds g where g.hunt_id = v_proven and g.band_lo > v_was.band_lo and g.band_lo <= v_safe);
    end if;
  end if;
  v_proven := public.hr_road_next(p_hunt, v_pick, v_levels, v_pays);
  return (select g.hunt_id from public.hr_road_grounds g where g.hunt_id = v_proven and g.band_lo <= v_safe);   -- no harder ground than one hunted without a death
end $fn$;

-- ── §3 GRANTS: owner-only ──
do $grants$
declare v_sig text; v_role text;
begin
  foreach v_sig in array array['public.hr_road_safe(uuid,integer,text)', 'public.hr_road_proven(integer[],text,jsonb,jsonb,boolean)', 'public.hr_keep_going_ground(uuid,integer,text)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
end $grants$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED: the grants, and Tyler's own numbers ──
do $chk$
declare
  v_sig text; v_r text;
  c_b constant jsonb := '{"coppercap_warrens":{"party":{"xp_h":257139,"balance_h":9969}},"greenfire_smelter":{"party":{"xp_h":285634,"balance_h":16200}},"hasks_ford":{"party":{"xp_h":338349,"balance_h":19607}}}';
  c_e constant jsonb := '{"open":200,"xp":260000,"gold":14000}';
begin
  foreach v_sig in array array['public.hr_road_safe(uuid,integer,text)', 'public.hr_road_proven(integer[],text,jsonb,jsonb,boolean)', 'public.hr_keep_going_ground(uuid,integer,text)'] loop
    foreach v_r in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_r) and has_function_privilege(v_r, v_sig, 'execute') then
        raise exception 'keep-going-own-records §4: % can run %', v_r, v_sig; end if;
    end loop;
  end loop;
  if public.hr_road_proven(array[45, 46, 44, 44], 'greenfire_smelter', c_e, c_b, true) is distinct from 'hasks_ford' then
    raise exception 'keep-going-own-records §4: his party is sent to %', public.hr_road_proven(array[45, 46, 44, 44], 'greenfire_smelter', c_e, c_b, true); end if;
  if public.hr_road_proven(array[45, 46, 44, 39], 'greenfire_smelter', c_e, c_b - 'coppercap_warrens', true) is not null
     or public.hr_road_proven(array[45, 46, 44, 44], 'greenfire_smelter', c_e, c_b, false) is not null
     or public.hr_road_proven(array[45, 46, 44, 44], 'greenfire_smelter', c_e, c_b - 'greenfire_smelter', true) is not null
     or public.hr_road_proven(array[45, 46, 44, 44], 'greenfire_smelter', c_e, null, true) is not null then
    raise exception 'keep-going-own-records §4: with nothing to compare, its hunts still name a ground'; end if;
  perform public.hr_assert_grant_hygiene(true);
end $chk$;
