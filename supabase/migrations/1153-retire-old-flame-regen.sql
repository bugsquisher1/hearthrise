-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1153-retire-old-flame-regen.sql — THE OLD INNER FLAME SKILL'S POWER RETIRES: no regen from it, no named fuel trains it
--   (lane/cloud-company-flame, systems engineer, 2026-12-05; 02-architecture.md 2b "It gives no regeneration. Health and mana return come
--   from Level, gear and supplies. The flame has one job"; 21-flame-temper-imbue-loot.md section 1.2 "Named fuel", 1.4 "hr_hearth_burn
--   (built, restated)", 1.8 step 5; 09-crafting.md 4.13 row 3).
--
-- STATUS: supabase/migration-notes/1153-retire-old-flame-regen.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after every file on its base (the APPLIED 1069 hunt-sessions catalogue wrote
--   hr_hunt_limits' two flame_regen_* rows; tools/gen-hunt-sessions.mjs RETIRING_LIMITS still emits them so --check matches that applied
--   file; this file deletes them once their one reader is gone) and before 1158-arm-inner-flame.sql (the switch).
-- EDGE: src/core/vitals.js REGEN_BASE_PM (the engine's twin of §1). Either order is safe for money and drops (no settle bound reads regen);
--   deploy the edge first so the fight and hr_vitals_of agree from the first settle.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- ── WHAT ─────────────────────────────────────────────────────────────────────
-- §1 hr_vitals_of RESTATED (2027-02-10-settle-plan-cache.generated.sql's plan-cached image less its `f` CTE): regen_pm is 1019 for every
--    hero, the base rate (src/core/vitals.js REGEN_BASE_PM: the old skill's Level 1 rate, which every band was measured on; at 1000
--    level-curve C7 and lineup-v4 V4-1 left their bands, lane/sig-flame); the old Inner Flame skill's row is no longer read. hr_regen_permille (its one caller was this body) is DROPPED, and
--    with it hr_hunt_limits' flame_regen_max_permille and flame_regen_k (read by nothing else).
-- §2 hr_hearth_burn RESTATED (2027-04-19-key-under-lock.sql's image, its key-under-lock read kept) with three changes, each marked 1153:
--    (a) no Inner Flame XP is credited (hr_apply moves the fuel alone) and no Inner Flame Level is asked (flame_too_low is gone: a named
--        fuel burns for any hero who holds it); hr_hearth_named.xp and req_lv stay in the catalogue, unread, until the old skill's own
--        retirement regenerates it (HANDOFFS 2026-12-05 lane/cloud-company-flame);
--    (b) while inner_flame is lit, the account's company flame stands hr_flame_burst_mpts(Flame Level) higher, over its room by at most
--        that much (21 section 1.2), journalled in the burn's own ledger row (meta burst_mpts, height_before, height_after); dark, the
--        flame row is never touched;
--    (c) a success answers `envelope` (hr_state_of after the burn's own writes; rule 11), so the client takes the hero from the answer.
--    The square's colour, the queue, the day's limit, the chat line, the town place and every refusal but flame_too_low are unchanged.
--
-- WHAT A CURRENT HERO LOSES (no migration, CLAUDE.md §1): the regen its Inner Flame Level gave (up to x2 the base, a Level 15 flame
--   about +23%); its Inner Flame XP stays on its skill row, earns nothing from a named fuel and lifts nothing.
--
-- ── CONCURRENCY AND IDEMPOTENCY ───────────────────────────────────────────────
-- hr_hearth_burn's locks, in order: the hero (hr_hunt_lock), the company flame row FOR UPDATE (lit only; hr_flame_burn takes the same two
--   in the same order), hr_apply's own, the town's hearth key last (as before). A key replays its decision before and under the hero lock
--   (key-under-lock); past it hr_apply answers a decided key `replayed` and the burst is not added again. A hearth_busy raise inside the
--   burn's block rolls back the fuel, the burst and the flame row together. Every statement here is create or replace, drop if exists or
--   a delete of two named rows: a second apply writes the same end state.
--
-- ── EXPLOIT SURFACE DELTA (pre-EA Security list: 13-security-list.md S-74) ─────
-- Removed: an XP credit (inner_flame) on a tradeable item's burn. Added (lit): a named fuel, a tradeable rare drop, raises drop luck by
--   a bounded burst (at most burstPm of the room above the room, never compounding past room + burst), server catalogue only, journalled;
--   gold can buy a burst through the market, as 02 2b rules. Regen: a value the server never bounded; it now reads no skill at all.
--
-- ── COST (100x players) ──────────────────────────────────────────────────────
-- hr_vitals_of loses a player_skills read and a function call per call (it runs in every hunt instance read and the kit's mana sums). A lit
--   named burn adds one company_flame row lock and update (named fuels are super-rare, at most 20 a hero a day).
--
-- REVERSIBLE: restate both functions from their earlier images and recreate hr_regen_permille (2027-02-10-settle-plan-cache.generated.sql)
--   with its two hr_hunt_limits rows. No begin/commit (CLAUDE.md §2).
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ─────────────────────────────────────────────────────────
do $pre$
begin
  if to_regprocedure('public.hr_vitals_of(uuid,integer)') is null or to_regprocedure('public.hr_hearth_burn(integer,text,uuid)') is null
     or to_regprocedure('public.hr_flame_burst_mpts(integer)') is null or to_regprocedure('public.hr_flame_room_mpts(integer)') is null
     or to_regclass('public.company_flame') is null or to_regclass('public.hr_hearth_named') is null
     or not exists (select 1 from public.hr_flags where key = 'inner_flame') then
    raise exception 'retire-old-flame-regen §0: a function, table or switch this file reads is missing (1063-flame-temper*.sql, 1069 flame catalogue first)'; end if;
  -- the old rate has one caller, hr_vitals_of (or none on a second apply): a body that still CALLS it would lose it with the drop below
  -- (a call is the name and its parenthesis; hr_hunt_section_view (1124) names it in a comment only)
  if exists (select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prosrc like '%hr_regen_permille(%'
               and p.proname not in ('hr_vitals_of', 'hr_regen_permille')) then
    raise exception 'retire-old-flame-regen §0: a body other than hr_vitals_of calls hr_regen_permille: %',
      (select string_agg(p.proname, ', ') from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prosrc like '%hr_regen_permille(%'
         and p.proname not in ('hr_vitals_of', 'hr_regen_permille')); end if;
end $pre$;

-- ── §1 THE REGEN READS NO SKILL ──────────────────────────────────────────────
create or replace function public.hr_vitals_of(p_user uuid, p_slot integer)
 returns jsonb
 language plpgsql
 stable
 security definer
 parallel unsafe
 cost 100
 set search_path = public, pg_catalog
as $plc$
-- PLAN-CACHE (2027-02-10-settle-plan-cache.generated.sql's shape, planned once per backend). RETIRE-OLD-FLAME-REGEN (1153): regen_pm is the
-- base rate, 1019, for every hero (src/core/vitals.js REGEN_BASE_PM); no skill row is read.
#variable_conflict use_column
begin
  return (select hr_q.v from (

  with lv as (select public.hr_level_of(p_user, p_slot) as level),
       w as (select count(*) filter (where i.armour_weight = 'heavy')::int as heavy,
                    count(*) filter (where i.armour_weight = 'light')::int as light
               from public.player_equipment e join public.hr_items i on i.item_id = e.item_id
              where e.user_id = p_user and e.slot = p_slot)
  select jsonb_build_object('level', lv.level, 'max_hp', public.hr_max_hp(lv.level, w.heavy),
                            'max_mana', public.hr_max_mana(lv.level, w.light), 'regen_pm', 1019)
    from lv, w
  ) as hr_q(v) limit 1);
end
$plc$;

drop function if exists public.hr_regen_permille(integer);
delete from public.hr_hunt_limits where key in ('flame_regen_max_permille', 'flame_regen_k');

-- ── §2 A NAMED FUEL: NO OLD SKILL, THE COMPANY FLAME'S BURST, THE ENVELOPE ────
create or replace function public.hr_hearth_burn(p_slot int, p_item text, p_idem uuid)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare
  c_per_min constant int := 10;
  v_uid   uuid := auth.uid();
  v_verb  text;
  v_r     jsonb;
  v_ver   bigint;
  v_hunt  text;
  v_fuel  public.hr_hearth_named%rowtype;
  v_rule  public.hr_hearth_rule%rowtype;
  v_have  bigint; v_n int;
  v_map   text;
  v_start timestamptz; v_end timestamptz;
  v_a     jsonb; v_quiet boolean; v_msg uuid; v_place jsonb; v_me jsonb;
  v_fl    public.company_flame%rowtype; v_burst bigint; v_h1 bigint; v_meta jsonb;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  perform public.hr_access_check();
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection('hearth_burn', p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection('hearth_burn', p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_item is null or p_item !~ '^[a-z0-9_]{1,64}$' then
    return public.hr_note_rejection('hearth_burn', p_slot, jsonb_build_object('ok', false, 'error', 'not_a_fuel')); end if;
  v_verb := 'hearth_burn:' || p_item;
  -- A RETRY of a decided key answers that decision (a burn already made answers ok and burns nothing again)
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection('hearth_burn', p_slot, v_r); end if;
  if not public.hr_rate_ok(v_uid, 'hearth_burn', c_per_min, interval '1 minute') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  -- THE HERO: its lock, its row, its open hunt (the Hearth is in town)
  perform public.hr_hunt_lock(v_uid, p_slot);
  -- A SECOND PRESS OF ONE KEY that waited on that lock answers the first one's decision (2027-04-19-key-under-lock.sql): the read above
  -- ran before the first press committed, and past this point hr_apply answers a decided key ok and replayed, charging nothing.
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection('hearth_burn', p_slot, v_r); end if;
  select version into v_ver from public.player_state where user_id = v_uid and slot = p_slot;
  if v_ver is null then return public.hr_note_rejection('hearth_burn', p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  select h.hunt_id into v_hunt from public.hunt_sessions h where h.user_id = v_uid and h.slot = p_slot and h.ended_at is null;
  if v_hunt is not null then
    return public.hr_note_rejection('hearth_burn', p_slot, jsonb_build_object('ok', false, 'error', 'hunting', 'hunt', v_hunt)); end if;
  -- THE CATALOGUE: a named fuel, and the rule
  select * into v_fuel from public.hr_hearth_named where item_id = p_item;
  if not found then return public.hr_note_rejection('hearth_burn', p_slot, jsonb_build_object('ok', false, 'error', 'not_a_fuel')); end if;
  select * into v_rule from public.hr_hearth_rule where id;
  v_map := (select m.map_id from public.hr_town_maps m where m.main);
  if not found or v_rule.id is null or v_map is null then
    return public.hr_note_rejection('hearth_burn', p_slot, jsonb_build_object('ok', false, 'error', 'catalogue_missing')); end if;
  -- THE HERO HOLDS ONE, IN ITS BAG (the item menu is the bag's)
  select qty into v_have from public.player_inventory where user_id = v_uid and slot = p_slot and item_id = p_item;
  if coalesce(v_have, 0) < 1 then return public.hr_note_rejection('hearth_burn', p_slot, jsonb_build_object('ok', false, 'error', 'no_item')); end if;
  -- 1153 (a): NO INNER FLAME LEVEL IS ASKED: the old skill retired (02 2b); a named fuel burns for any hero who holds it.
  -- THE HERO'S DAY (the server's UTC day)
  select count(*) into v_n from public.hearth_flames f
   where f.user_id = v_uid and f.slot = p_slot and f.created_at >= public.hr_utc_day_start(now());
  if v_n >= v_rule.per_day then
    return public.hr_note_rejection('hearth_burn', p_slot, jsonb_build_object('ok', false, 'error', 'hearth_limit', 'per_day', v_rule.per_day)); end if;
  -- THE TOWN'S HEARTH, READ BEFORE THE BURN so the usual refusal moves nothing: one burn at a time per town; a colour queues behind the last one, up to queue_s ahead
  v_start := greatest(now(), coalesce((select max(f.ends_at) from public.hearth_flames f where f.map_id = v_map), now()));
  if v_start > now() + make_interval(secs => v_rule.queue_s) then
    return public.hr_note_rejection('hearth_burn', p_slot, jsonb_build_object('ok', false, 'error', 'hearth_busy',
      'wait_s', ceil(extract(epoch from (v_start - now())) - v_rule.queue_s)::int)); end if;
  v_meta := jsonb_build_object('reason', 'hearth_named', 'flame', v_fuel.flame, 'secs', v_fuel.secs, 'from', v_start, 'map', v_map);
  -- 1153 (b): THE COMPANY FLAME'S BURST, lit only: the row is taken after the hero and before hr_apply, the order hr_flame_burn takes them
  if public.hr_flag_on('inner_flame') then
    insert into public.company_flame (user_id) values (v_uid) on conflict (user_id) do nothing;
    select * into v_fl from public.company_flame where user_id = v_uid for update;
    v_burst := public.hr_flame_burst_mpts(v_fl.flame_level);
    v_h1 := greatest(v_fl.height_mpts, least(v_fl.height_mpts + v_burst, public.hr_flame_room_mpts(v_fl.flame_level) + v_burst));
    v_meta := v_meta || jsonb_build_object('burst_mpts', v_h1 - v_fl.height_mpts, 'height_before', v_fl.height_mpts, 'height_after', v_h1);
  end if;
  begin
    -- THE BURN: the item, journalled, exactly once on this key (1153 (a): no XP moves)
    v_a := public.hr_apply(v_uid, p_slot, v_ver, p_idem, jsonb_build_object(
             'items', jsonb_build_object(p_item, -1),
             'journal', jsonb_build_object('kind', 'craft', 'intent', v_verb, 'meta', v_meta)));
    if coalesce(v_a->>'ok', 'false') <> 'true' then
      return public.hr_note_rejection('hearth_burn', p_slot, v_a || jsonb_build_object('ok', false)); end if;
    -- A KEY THIS CALL DID NOT DECIDE moves nothing more (never reached while the read above holds under the lock).
    if coalesce(v_a->>'replayed', 'false') = 'true' then return jsonb_build_object('ok', true, 'replayed', true); end if;
    -- 1153 (b): the burst lands with the burn, inside this block, so a hearth_busy below rolls both back
    if v_fl.user_id is not null and v_h1 <> v_fl.height_mpts then
      update public.company_flame set height_mpts = v_h1, updated_at = now() where user_id = v_uid;
    end if;
    -- THE HEARTH'S KEY, LAST, as hr_town_show takes it: held over hr_apply it deadlocked a burn against the same account's powder (tests/town-shows-race.mjs R4).
    -- A queue that filled while this waited raises and rolls the burn back whole: the item and the burst stay where they were.
    perform pg_advisory_xact_lock(hashtextextended('hr:hearth:' || v_map, 0));
    v_start := greatest(now(), coalesce((select max(f.ends_at) from public.hearth_flames f where f.map_id = v_map), now()));
    if v_start > now() + make_interval(secs => v_rule.queue_s) then raise exception using errcode = 'HR942', message = 'hearth_busy'; end if;
    v_end := v_start + make_interval(secs => v_fuel.secs);
    -- THE SQUARE: a system line naming the burner (never a quiet hero), then the colour
    select coalesce(ps.presence_quiet, false) into v_quiet from public.player_state ps where ps.user_id = v_uid and ps.slot = p_slot;
    if not v_quiet then
      v_msg := gen_random_uuid();
      -- from_name is stamped by hr_chat_name_authority (the character's name); the placeholder never shows
      insert into public.chat_messages (id, channel, from_id, from_name, from_slot, body)
      values (v_msg, 'system', v_uid, 'Adventurer', p_slot, 'fed the Great Hearth a [[item:' || p_item || ']].');
    end if;
    insert into public.hearth_flames (map_id, item_id, flame, user_id, slot, starts_at, ends_at, message_id)
    values (v_map, p_item, v_fuel.flame, v_uid, p_slot, v_start, v_end, v_msg);
    -- A NAMED FUEL NEVER WAITS: bought flames move out of its way, each still burning for every second paid for
    perform public.hr_town_show_push(v_map, v_start, v_end);
  exception when sqlstate 'HR942' then
    return public.hr_note_rejection('hearth_burn', p_slot, jsonb_build_object('ok', false, 'error', 'hearth_busy',
      'wait_s', greatest(1, ceil(extract(epoch from (v_start - now())) - v_rule.queue_s))::int));
  end;
  -- THE HERO WALKS TO THE FIRE: a free fuel stand (display presence; no output waits on it)
  if public.hr_flag_on('town_presence') then
    insert into public.town_seen as ts (user_id, slot, seen_at) values (v_uid, p_slot, now())
      on conflict (user_id, slot) do update set seen_at = excluded.seen_at;
    v_place := public.hr_town_place(v_uid, p_slot, v_map, 'hearth', 'visit');
    if v_place->>'ok' = 'true' then v_me := v_place->'me'; end if;
  end if;
  -- 1153 (c): the hero as the burn left it (rule 11); burst_mpts is null while the flame is dark
  return jsonb_build_object('ok', true, 'version', v_a->'version', 'item', p_item,
    'flame', jsonb_build_object('flame', v_fuel.flame, 'from_ms', floor(extract(epoch from v_start) * 1000)::bigint,
                                'until_ms', floor(extract(epoch from v_end) * 1000)::bigint),
    'burst_mpts', case when v_fl.user_id is not null then v_h1 - v_fl.height_mpts end,
    'me', v_me, 'envelope', public.hr_state_of(v_uid, p_slot));
end $fn$;
-- THE GRANTS, EXACT (create or replace keeps an ACL; stated anyway, so this file alone says who may call it)
revoke execute on function public.hr_hearth_burn(int, text, uuid) from public, anon, service_role;
grant  execute on function public.hr_hearth_burn(int, text, uuid) to authenticated;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- (a) THE REGEN: a hero holding deep old Inner Flame XP reads regen_pm 1019 (the base); hr_regen_permille is gone, no body names it, no limit row.
-- (b) DARK: a named fuel above the hero's old Inner Flame Level burns (no flame_too_low), credits no XP, touches no flame row, and answers
--     the envelope.
-- (c) LIT (the switch flipped inside the probe): the burst lands (burstPm of the room at Flame Level 1), journalled in the burn's row; at
--     the room it stands over it by the burst, and no further on the next burn.
-- (d) the grants: hr_hearth_burn to authenticated only; grant hygiene quiet. (e) no probe row leaked.
do $chk$
declare
  c_u constant uuid := '000000c0-0000-4000-a000-000000001137';
  v jsonb; v_g text; v_req int; v_xp bigint; v_room bigint; v_b bigint; v_h bigint; v_l int;
begin
  -- (a, the catalogue half)
  if to_regprocedure('public.hr_regen_permille(integer)') is not null then raise exception 'retire-old-flame-regen §4(a): hr_regen_permille survives'; end if;
  if exists (select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prosrc like '%hr_regen_permille(%') then
    raise exception 'retire-old-flame-regen §4(a): a body still calls hr_regen_permille'; end if;
  if exists (select 1 from public.hr_hunt_limits where key like 'flame\_regen\_%') then
    raise exception 'retire-old-flame-regen §4(a): a flame_regen limit row survives'; end if;
  -- the old skill's id is read nowhere in either body (the burn names it only as the company flame's switch)
  if position('inner_flame' in (select prosrc from pg_proc where oid = 'public.hr_vitals_of(uuid,integer)'::regprocedure)) > 0
     or position('inner_flame' in replace((select prosrc from pg_proc where oid = 'public.hr_hearth_burn(integer,text,uuid)'::regprocedure),
                                          'hr_flag_on(''inner_flame'')', '')) > 0 then
    raise exception 'retire-old-flame-regen §4(a): a body still reads the old Inner Flame skill'; end if;
  -- A RETRY AFTER 1160-retire-flame-skill.sql (the old skill's row, XP and hr_hearth_named.xp / req_lv gone whole): the probes below
  -- stage the old skill's XP and its asked Level, which that state no longer holds, so the catalogue half above is the whole check.
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'hr_hearth_named' and column_name = 'req_lv') then
    raise notice 'retire-old-flame-regen: a retry after 1160-retire-flame-skill.sql; the catalogue half holds, the old skill''s probes have nothing left to read';
    return;
  end if;
  -- the named fuel with the highest old Inner Flame Level, so a Level 1 hero is under it
  select n.item_id, n.req_lv into v_g, v_req from public.hr_hearth_named n order by n.req_lv desc, n.item_id limit 1;
  if v_g is null then raise exception 'retire-old-flame-regen §4-harness: hr_hearth_named is empty'; end if;
  begin
    insert into auth.users (id) values (c_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_u, 'retire-old-flame-regen §4 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_u, 'role', 'authenticated')::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', v->>'created', '') <> 'true' then raise exception 'retire-old-flame-regen §4-harness: hr_create_character refused: %', v; end if;
    update public.player_state set active_kind = 'idle', active_id = null, presence_quiet = true where user_id = c_u and slot = 0;
    -- (a) deep old XP, the base regen
    insert into public.player_skills (user_id, slot, skill_id, xp) values (c_u, 0, 'inner_flame', 10000000)
      on conflict (user_id, slot, skill_id) do update set xp = excluded.xp;
    if (public.hr_vitals_of(c_u, 0)->>'regen_pm')::int is distinct from 1019 then
      raise exception 'retire-old-flame-regen §4(a): a hero with deep old Inner Flame XP regenerates at %', public.hr_vitals_of(c_u, 0)->>'regen_pm'; end if;
    update public.player_skills set xp = 0 where user_id = c_u and slot = 0 and skill_id = 'inner_flame';
    v_xp := 0;
    insert into public.player_inventory (user_id, slot, item_id, qty) values (c_u, 0, v_g, 4)
      on conflict (user_id, slot, item_id) do update set qty = 4;
    update public.hr_hearth_rule set queue_s = 3600, per_day = 100 where id;
    -- (b) dark
    update public.hr_flags set enabled = false where key = 'inner_flame';
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_hearth_burn(0, v_g, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' or jsonb_typeof(v->'envelope') <> 'object' or v ? 'xp' or v->'burst_mpts' <> 'null'::jsonb then
      raise exception 'retire-old-flame-regen §4(b): a dark burn of % (old Level % asked) answered %', v_g, v_req, v; end if;
    if coalesce((select xp from public.player_skills where user_id = c_u and slot = 0 and skill_id = 'inner_flame'), 0) <> v_xp
       or exists (select 1 from public.company_flame where user_id = c_u)
       or (select qty from public.player_inventory where user_id = c_u and slot = 0 and item_id = v_g) <> 3 then
      raise exception 'retire-old-flame-regen §4(b): a dark burn moved XP or the flame, or not the one fuel'; end if;
    -- (c) lit
    update public.hr_flags set enabled = true where key = 'inner_flame';
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_hearth_burn(0, v_g, gen_random_uuid());
    v_b := public.hr_flame_burst_mpts(1); v_room := public.hr_flame_room_mpts(1);
    select height_mpts, flame_level into v_h, v_l from public.company_flame where user_id = c_u;
    if coalesce(v->>'ok', '') <> 'true' or v_l <> 1 or v_h <> v_b or (v->>'burst_mpts')::bigint <> v_b or jsonb_typeof(v->'envelope') <> 'object'
       or (v->'envelope'->'flame'->>'height')::bigint is distinct from v_b then
      raise exception 'retire-old-flame-regen §4(c): a lit burn answered % (height %, burst %)', v, v_h, v_b; end if;
    if (select count(*) from public.player_ledger l where l.user_id = c_u and l.intent = 'hearth_burn:' || v_g
          and (l.meta->>'burst_mpts')::bigint = v_b and (l.meta->>'height_after')::bigint = v_b) <> 1 then
      raise exception 'retire-old-flame-regen §4(c): the burst is not in the burn''s own ledger row'; end if;
    update public.company_flame set height_mpts = v_room where user_id = c_u;
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_hearth_burn(0, v_g, gen_random_uuid());
    if (select height_mpts from public.company_flame where user_id = c_u) <> v_room + v_b then
      raise exception 'retire-old-flame-regen §4(c): a burn at the room stood the fire at %, want %', (select height_mpts from public.company_flame where user_id = c_u), v_room + v_b; end if;
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_hearth_burn(0, v_g, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' or (v->>'burst_mpts')::bigint <> 0 or (select height_mpts from public.company_flame where user_id = c_u) <> v_room + v_b then
      raise exception 'retire-old-flame-regen §4(c): a burn over the room stood the fire past room + burst: %', v; end if;
    if coalesce((select xp from public.player_skills where user_id = c_u and slot = 0 and skill_id = 'inner_flame'), 0) <> v_xp then
      raise exception 'retire-old-flame-regen §4(c): a lit burn credited old Inner Flame XP'; end if;
    raise exception using errcode = 'HR137', message = 'retire-old-flame-regen §4 complete - rolling back';
  exception when sqlstate 'HR137' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);
  -- (d)
  if has_function_privilege('anon', 'public.hr_hearth_burn(integer,text,uuid)', 'execute')
     or not has_function_privilege('authenticated', 'public.hr_hearth_burn(integer,text,uuid)', 'execute') then
    raise exception 'retire-old-flame-regen §4(d): hr_hearth_burn''s grants moved'; end if;
  perform public.hr_assert_grant_hygiene(true);
  -- (e)
  if exists (select 1 from public.player_state where user_id = c_u) or exists (select 1 from public.company_flame where user_id = c_u)
     or exists (select 1 from public.hearth_flames where user_id = c_u) then
    raise exception 'retire-old-flame-regen §4(e): a probe row leaked'; end if;
  raise notice 'retire-old-flame-regen: regen reads no skill, a named fuel trains nothing and bursts the lit flame; all green';
end $chk$;
