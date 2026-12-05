-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1136-recruit-any-count.sql — THE RECRUIT PRESS FILLS ANY COMPANY UNDER FOUR, NOT ONLY A ONE-HERO ONE
--   (lane/recruit-any-count, systems-engineer, 2026-12-05; Tyler 2026-11-21 "allow all 4 characters from the start" and RD-Q6 a, 2026-11-22).
--
-- STATUS: supabase/migration-notes/1136-recruit-any-count.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): it runs after every file on its base. RESTATES hr_recruit_offer and
--   hr_recruit_company whole (1053-recruits.sql's bodies, PINNED in §0). Applied as ONE transaction by the apply tool; never begin/commit
--   here. Ends with its §4 self-check. ON THE EA SECURITY LIST beside 1053 (A GRANT: Level XP and the hero kit, once an account).
--
-- ── WHY ────────────────────────────────────────────────────────────────────
-- Every account runs four heroes. 1053 offered the press only to an account of EXACTLY ONE hero, and the characters screen shows an empty
--   slot only to an account of NONE (src/app/slot-offer.js rowsShown). An account of two or three heroes (made before the redesign, or by
--   hand in its owned slots, which 1053 itself allows) had neither door: it could never reach the four the game is built on.
--
-- ── THE CONTRACT (what changes from 1053; everything else is 1053's, word for word) ─────────────────
-- §1 hr_recruit_offer(p_uid): offered to an account of ONE TO recruit_count heroes (a company short of the first hero and its recruit_count
--    recruits), with no 'recruits' mark and at least as many empty owned slots as the company is short. Then:
--      first   THE LEAD: the company's highest Level, the lowest slot on a tie (one hero: that hero, as before)
--      ready   the lead's Level is at least at_level; level: greatest(1, least(max_level, the lead's Level - levels_under))
--      slots   the empty owned slots, lowest first, as many as the company is short (recruit_count + 1 - heroes): never past four,
--              so an account holding a fifth slot (a hero there before 1036) keeps it empty and still loads
--      sets    the jobs whose role NO hero of the company already plays first (every hero's worn weapon), then by rank
--    A full company (four or more) reads one statement, as before: the count and the rules' recruit_count in one read.
-- §2 hr_recruit_company: makes the offer's slots, however many (1 to recruit_count); a typed name past them is refused bad_names (+ count,
--    the offer's) before anything is made; the receipt, the ledger rows ('first' = the lead) and the answer's envelope (the lead's
--    hr_state_of) as 1053. Refusals, the lock, the budget, the replay and the all-or-nothing unwind are 1053's.
-- EXPLOIT SURFACE DELTA: the grant reaches accounts of two or three heroes, once (the same mark). Bounded as before and tighter per press:
--   the press only fills the company up to four (recruit_count + 1), never makes more than recruit_count, at most max_level, and an account
--   that made heroes by hand gets FEWER recruits, never more. Hand-made heroes are Level 1 (hr_create_hero), so making them first never
--   raises the recruits' Level (that is the lead's, capped). No gold, item, count or Level is read from the client.
-- COST AT 100x: unchanged for a full company (one statement per envelope); an offered account reads its own <= 3 heroes' Levels and weapons.
-- REVERSIBILITY: restate both bodies from 1053-recruits.sql (md5 in §0). No table, column, grant or row moves.
-- EDGE: none. BROWSER: src/app/slot-offer.js (the characters line names the press for any company it fills; an empty slot shows beside
--   heroes only when the server says no press fills them), src/session/roster-read.js (a roster row carries the server's offer),
--   src/session/recruit-intents.js (the answer's envelope goes to the lead only; every other open hero re-reads, its offer gone).
-- GUARDS: tests/recruits.mjs RC-ANY (one, two and three heroes each filled to four; four never offered; a fifth slot stays empty), the
--   mutants re-anchored here, and the §4 self-check below.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PINS ──────────────────────────────────────────────
do $mig$
declare v_src text;
begin
  if to_regclass('public.hr_recruit_rules') is null or to_regclass('public.hr_recruit_jobs') is null
     or to_regclass('public.account_kits') is null or to_regclass('public.hr_hunt_weapon_roles') is null
     or to_regprocedure('public.hr_recruit_offer(uuid)') is null or to_regprocedure('public.hr_recruit_company(text[],uuid)') is null
     or to_regprocedure('public.hr_level_of(uuid,integer)') is null or to_regprocedure('public.hr_hunt_weapon_of(uuid,integer)') is null
     or to_regprocedure('public.hr_hero_slots_of(uuid)') is null then
    raise exception 'PRECONDITION: 1053-recruits.sql (the press) or a door it reads is absent'; end if;
  select replace(prosrc, chr(13), '') into v_src from pg_proc where oid = to_regprocedure('public.hr_recruit_offer(uuid)');
  if md5(v_src) <> '246cfd11bd6938684cebe3d993da4c40' and strpos(v_src, 'RECRUIT-ANY-COUNT (1136') = 0 then
    raise exception 'PIN: hr_recruit_offer is not 1053-recruits.sql''s (246cfd11) or this file''s. Re-cut this file.'; end if;
  select replace(prosrc, chr(13), '') into v_src from pg_proc where oid = to_regprocedure('public.hr_recruit_company(text[],uuid)');
  if md5(v_src) <> 'df77e491518b435a47cf2e525384baa7' and strpos(v_src, 'RECRUIT-ANY-COUNT (1136') = 0 then
    raise exception 'PIN: hr_recruit_company is not 1053-recruits.sql''s (df77e491) or this file''s. Re-cut this file.'; end if;
end $mig$;

-- ── §1 THE OFFER: ANY COMPANY SHORT OF FOUR ─────────────────────────────────
-- plpgsql, never LANGUAGE sql with a SET clause: the section runs with every envelope (tests/settle-budget.mjs SB-3, 1053's note).
create or replace function public.hr_recruit_offer(p_uid uuid)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
-- RECRUIT-ANY-COUNT (1136-recruit-any-count.sql): a company of one to recruit_count heroes is offered the heroes it is short of four.
declare
  r       public.hr_recruit_rules%rowtype;
  v_n     int;
  v_rc    int;
  v_need  int;
  v_held  int[];
  v_first int;
  v_lv    int;
  v_roles text[];
  v_free  int[];
  v_sets  text[];
begin
  if p_uid is null then return null; end if;
  -- the common case first: a full company is never offered recruits (one read: its heroes and the press's count)
  select count(*), coalesce(array_agg(ps.slot order by ps.slot), '{}'::int[]), (select x.recruit_count from public.hr_recruit_rules x)
    into v_n, v_held, v_rc from public.player_state ps where ps.user_id = p_uid;
  if v_n < 1 or v_rc is null or v_n > v_rc then return null; end if;
  v_need := v_rc + 1 - v_n;
  if exists (select 1 from public.account_kits k where k.user_id = p_uid and k.grant_key = 'recruits') then return null; end if;
  select * into r from public.hr_recruit_rules;
  if not found then return null; end if;
  select coalesce(array_agg(s.v::int order by s.v::int), '{}'::int[]) into v_free
    from jsonb_array_elements_text(public.hr_hero_slots_of(p_uid)) as s(v)
   where not (s.v::int = any (v_held));
  if cardinality(v_free) < v_need then return null; end if;
  -- THE LEAD: the company's highest Level, the lowest slot on a tie
  select h.slot, h.lv into v_first, v_lv
    from (select u.slot, public.hr_level_of(p_uid, u.slot) as lv from unnest(v_held) as u(slot)) h
   order by h.lv desc, h.slot limit 1;
  -- the roles the company already plays: every hero's worn weapon (hr_hunt_weapon_of, a shield arm read as its own)
  select array_agg(distinct ro.role) into v_roles
    from unnest(v_held) as u(slot)
    join public.hr_hunt_weapon_roles w on w.weapon_type = public.hr_hunt_weapon_of(p_uid, u.slot)
    cross join lateral unnest(w.roles) as ro(role);
  -- each job's role: the first role of the weapon its practice set wears, a weapon with a shield arm (the sword) read as that arm when the
  -- set wears a shield (hr_hunt_weapon_of's own rule, for a set instead of a hero); the jobs no hero of the company plays first
  select array_agg(j.set_id order by coalesce(x.role = any (coalesce(v_roles, '{}'::text[])), false), j.rank)
    into v_sets
    from public.hr_recruit_jobs j
    left join lateral (
      select ro.roles[1] as role
        from public.hr_start_kit_lines l
        join public.hr_hunt_weapons w on w.item_id = l.item_id
        join public.hr_hunt_weapon_roles wr on wr.weapon_type = w.weapon_type
        join public.hr_hunt_weapon_roles ro on ro.weapon_type = case
               when wr.with_shield is not null and exists (
                 select 1 from public.hr_start_kit_lines s join public.hr_hunt_shields hs on hs.item_id = s.item_id
                  where s.kit = 'practice' and s.set_id = j.set_id and s.worn and s.equip_slot = 'shield')
               then wr.with_shield else w.weapon_type end
       where l.kit = 'practice' and l.set_id = j.set_id and l.worn and l.equip_slot = 'weapon'
       limit 1) x on true;
  return jsonb_build_object(
    'ready', v_lv >= r.at_level,
    'at', r.at_level,
    'level', greatest(1, least(r.max_level, v_lv - r.levels_under)),
    'first', v_first,
    'slots', to_jsonb(v_free[1:v_need]),
    'sets', to_jsonb(v_sets[1:v_need]));
end $fn$;
revoke all on function public.hr_recruit_offer(uuid) from public, anon, authenticated, service_role;
update public.hr_state_sections
   set note = '1053-recruits.sql, 1136-recruit-any-count.sql: the recruit press as the server will make it (ready, the Level they arrive at, the jobs and slots), or null: a company of four or more, or the press already made'
 where key = 'recruits';

-- ── §2 THE PRESS: AS MANY AS THE OFFER NAMES ────────────────────────────────
create or replace function public.hr_recruit_company(p_names text[] default null, p_idem uuid default null)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
-- RECRUIT-ANY-COUNT (1136-recruit-any-count.sql): the press makes the offer's slots, one to recruit_count of them.
declare
  c_verb   constant text := 'recruit_company';
  v_uid    uuid := auth.uid();
  r        public.hr_recruit_rules%rowtype;
  v_r      jsonb;
  v_ok     jsonb;
  v_offer  jsonb;
  v_first  int;
  v_level  int;
  v_xp     bigint;
  v_base   jsonb;
  v_slot   int;
  v_set    text;
  v_name   text;
  v_canon  text;
  v_names  text[] := '{}';
  v_canons text[] := '{}';
  v_heroes jsonb := '[]'::jsonb;
  v_i      int;
  v_n      int;
  v_make   int;
  v_msg    text;
  v_det    text;
begin
  perform public.hr_access_check();
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, null, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  select * into r from public.hr_recruit_rules;
  if not found then return jsonb_build_object('ok', false, 'error', 'recruits_taken'); end if;

  -- THE NAMES, before any budget or lock: a malformed request never costs the honest player's allowance.
  if p_names is not null and (coalesce(array_ndims(p_names), 1) <> 1 or cardinality(p_names) > r.recruit_count) then
    return public.hr_note_rejection(c_verb, null, jsonb_build_object('ok', false, 'error', 'bad_names', 'count', r.recruit_count)); end if;
  for v_i in 1 .. r.recruit_count loop
    v_name := nullif(btrim(coalesce(p_names[v_i], '')), '');
    if v_name is null then
      v_names := array_append(v_names, null::text); v_canons := array_append(v_canons, null::text); continue;
    end if;
    v_ok := public.hr_validate_display_name(v_name);
    if coalesce(v_ok->>'ok', '') <> 'true' then
      return public.hr_note_rejection(c_verb, null, jsonb_build_object('ok', false, 'error', 'bad_name', 'index', v_i - 1, 'reason', v_ok->>'reason')); end if;
    if (v_ok->>'canonical') = any (array_remove(v_canons, null)) then
      return public.hr_note_rejection(c_verb, null, jsonb_build_object('ok', false, 'error', 'name_taken', 'index', v_i - 1)); end if;
    v_names := array_append(v_names, v_ok->>'name'); v_canons := array_append(v_canons, v_ok->>'canonical');
  end loop;

  -- A REPLAYED KEY answers its first receipt (no envelope) and makes nothing.
  v_r := public.hr_intent_replay(v_uid, null, p_idem, c_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, null, v_r); end if;

  -- THE BUDGET: a press is once an account; this bounds a client that loops on its refusals.
  if not public.hr_rate_ok(v_uid, 'recruit_company', 6, interval '1 hour') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;

  -- THE ACCOUNT LOCK, then the offer read again under it: what this press makes is what the locked rows say.
  perform pg_advisory_xact_lock(hashtextextended('hr_recruit_company:' || v_uid::text, 0));
  select count(*), min(ps.slot) into v_n, v_first from public.player_state ps where ps.user_id = v_uid;
  if v_n = 0 then return public.hr_note_rejection(c_verb, null, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  v_offer := public.hr_recruit_offer(v_uid);
  if v_offer is null then
    return public.hr_note_rejection(c_verb, v_first, jsonb_build_object('ok', false, 'error', 'recruits_taken')); end if;
  v_first := (v_offer->>'first')::int;
  if not (v_offer->>'ready')::boolean then
    return public.hr_note_rejection(c_verb, v_first, jsonb_build_object('ok', false, 'error', 'recruits_not_ready',
      'at', (v_offer->>'at')::int, 'level', public.hr_level_of(v_uid, v_first))); end if;
  -- AS MANY AS THE OFFER NAMES: a typed name past them would be dropped unsaid, so it refuses the press before anything is made
  v_make := jsonb_array_length(v_offer->'slots');
  if exists (select 1 from generate_series(v_make + 1, r.recruit_count) g(i) where v_names[g.i] is not null) then
    return public.hr_note_rejection(c_verb, v_first, jsonb_build_object('ok', false, 'error', 'bad_names', 'count', v_make)); end if;
  v_level := (v_offer->>'level')::int;
  v_xp := public.hr_char_xp_for_level(v_level);
  select o.base_colors into v_base from public.player_outfits o where o.user_id = v_uid and o.slot = v_first;

  -- ALL OR NOTHING: a refusal anywhere below unwinds every hero, name and the mark.
  begin
    insert into public.account_kits (user_id, grant_key, slot, set_id) values (v_uid, 'recruits', v_first, null)
    on conflict (user_id, grant_key) do nothing;
    get diagnostics v_n = row_count;
    if v_n <> 1 then raise exception using errcode = 'HRR01', message = 'recruits_taken'; end if;

    for v_i in 0 .. v_make - 1 loop
      v_slot := (v_offer->'slots'->>v_i)::int;
      v_set := v_offer->'sets'->>v_i;
      -- THE HERO: the slot gate, the (user, slot) lock, the creation budget, its job's practice set worn, the hero kit once a slot.
      v_r := public.hr_create_character__as(v_slot, v_set);
      if coalesce(v_r->>'ok', '') <> 'true' or coalesce(v_r->>'created', '') <> 'true' then
        raise exception using errcode = 'HRR01', message = case when v_r->>'ok' = 'true' then 'recruits_taken' else coalesce(v_r->>'error', 'refused') end;
      end if;
      -- ITS NAME: the player's, or the first free one of the catalogue in this account's order (single given names first).
      v_name := v_names[v_i + 1]; v_canon := v_canons[v_i + 1];
      if v_name is null then
        select x.nm, x.cn into v_name, v_canon
          from (select g.name as nm, public.hr_canon_display_name(g.name) as cn, 0 as two
                  from public.hr_recruit_names g where g.part = 'given'
                union all
                select g.name || ' ' || f.name, public.hr_canon_display_name(g.name || ' ' || f.name), 1
                  from public.hr_recruit_names g cross join public.hr_recruit_names f
                 where g.part = 'given' and f.part = 'family') x
         where not (x.cn = any (array_remove(v_canons, null)))
           and not exists (select 1 from public.character_names cn where cn.canonical = x.cn)
           and not exists (select 1 from public.profiles pr where pr.id <> v_uid and pr.display_name is not null
                             and public.hr_canon_display_name(pr.display_name) = x.cn)
         order by x.two, md5(v_uid::text || x.cn)
         limit 1;
        if v_name is null then raise exception using errcode = 'HRR01', message = 'name_needed', detail = v_i::text; end if;
        v_canons[v_i + 1] := v_canon;
      elsif exists (select 1 from public.character_names cn where cn.canonical = v_canon)
         or exists (select 1 from public.profiles pr where pr.id <> v_uid and pr.display_name is not null
                      and public.hr_canon_display_name(pr.display_name) = v_canon) then
        raise exception using errcode = 'HRR01', message = 'name_taken', detail = v_i::text;
      end if;
      insert into public.character_names (user_id, slot, name, canonical, updated_at) values (v_uid, v_slot, v_name, v_canon, now());
      -- ITS LOOK: the lead's base colours (a company dressed alike; each changes its own later)
      insert into public.player_outfits (user_id, slot, outfit_id, colors, base_colors, updated_at)
        values (v_uid, v_slot, null, '{}'::jsonb, coalesce(v_base, '{}'::jsonb), now())
      on conflict (user_id, slot) do update set base_colors = excluded.base_colors, updated_at = now();
      -- THE GRANT: its Level, and the health that Level has in town.
      update public.player_state set level_xp = v_xp, version = version + 1 where user_id = v_uid and slot = v_slot;
      update public.player_state set hp = (public.hr_vitals_of(v_uid, v_slot)->>'max_hp')::int where user_id = v_uid and slot = v_slot;
      insert into public.player_ledger (user_id, slot, kind, intent, meta)
        values (v_uid, v_slot, 'admin', 'recruit', jsonb_build_object('level', v_level, 'from_xp', 0, 'to_xp', v_xp, 'set', v_set,
                'first', v_first, 'named', v_names[v_i + 1] is not null, 'key', p_idem));
      v_heroes := v_heroes || jsonb_build_array(jsonb_build_object('slot', v_slot, 'name', v_name, 'set', v_set));
    end loop;
  exception
    when sqlstate 'HRR01' then
      get stacked diagnostics v_msg = message_text, v_det = pg_exception_detail;
      v_r := jsonb_build_object('ok', false, 'error', v_msg);
      if v_det ~ '^[0-9]$' then v_r := v_r || jsonb_build_object('index', v_det::int); end if;
      return public.hr_note_rejection(c_verb, v_first, v_r);
    when unique_violation then
      -- a name another player claimed between the read and the write
      return public.hr_note_rejection(c_verb, v_first, jsonb_build_object('ok', false, 'error', 'name_taken'));
  end;

  v_r := jsonb_build_object('ok', true, 'level', v_level, 'heroes', v_heroes);
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, v_first, c_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  -- RULE 11: the answer carries the lead's envelope (its `recruits` section is now null); the recruits are read by the roster.
  return v_r || jsonb_build_object('envelope', public.hr_state_of(v_uid, v_first));
end $fn$;
revoke all on function public.hr_recruit_company(text[], uuid) from public, anon;
grant execute on function public.hr_recruit_company(text[], uuid) to authenticated;

-- ── §4 SELF-CHECK (CLAUDE.md §4): properties asserted by EXECUTING ─────────
-- Every probe is its own account and rolled back. Nothing here reads or counts a real player's row.
do $check$
declare
  c_one   uuid := gen_random_uuid();   -- one Club hero at Level 5: three recruits (1053's case, unchanged)
  c_two   uuid := gen_random_uuid();   -- a Club hero at Level 5 and a shield hero made by hand: two recruits
  c_three uuid := gen_random_uuid();   -- three heroes, the lead at Level 7 in slot 1: one recruit, at the lead's Level
  c_four  uuid := gen_random_uuid();   -- four heroes made by hand: never offered
  c_five  uuid := gen_random_uuid();   -- heroes in slots 0 and 4 (a fifth slot held from before 1036): two recruits, slot 3 stays empty
  r       public.hr_recruit_rules%rowtype;
  v       jsonb;
  v_role  text;
  v_n     int;
  c_dyes  constant jsonb := '{"head":2,"body":3,"legs":0,"feet":1}'::jsonb;
begin
  select * into r from public.hr_recruit_rules;
  if r.recruit_count <> 3 then raise exception 'VERIFY: this check is written for a company of four (recruit_count 3), the rules say %', r.recruit_count; end if;
  begin
    insert into auth.users (id) values (c_one), (c_two), (c_three), (c_four), (c_five) on conflict (id) do nothing;
    insert into public.profiles (id) values (c_one), (c_two), (c_three), (c_four), (c_five) on conflict do nothing;
    insert into public.hr_access_allowlist (user_id, note)
      values (c_one, 'recruit-any §4 probe'), (c_two, 'recruit-any §4 probe'), (c_three, 'recruit-any §4 probe'),
             (c_four, 'recruit-any §4 probe'), (c_five, 'recruit-any §4 probe') on conflict (user_id) do nothing;

    -- (a) ONE HERO: three recruits in slots 1-3, the jobs a Club hero lacks; the press fills the company to four.
    perform set_config('request.jwt.claim.sub', c_one::text, true);
    v := public.hr_create_hero(0, 'Anyprobe Ana', c_dyes, gen_random_uuid(), 'club');
    update public.player_state set level_xp = public.hr_char_xp_for_level(r.at_level) where user_id = c_one;
    v := public.hr_recruit_offer(c_one);
    if v is null or not (v->>'ready')::boolean or v->'slots' <> '[1,2,3]'::jsonb or v->'sets' <> '["tank","healer","ranger"]'::jsonb then
      raise exception 'VERIFY(a): a one-hero account is offered %', v; end if;
    v := public.hr_recruit_company(null, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' or (select count(*) from public.player_state where user_id = c_one) <> 4 then
      raise exception 'VERIFY(a): the one-hero press answered %', v; end if;

    -- (b) TWO HEROES: offered the two it lacks, in the jobs neither plays; one press, four heroes, two ledger rows, then never again.
    perform set_config('request.jwt.claim.sub', c_two::text, true);
    v := public.hr_create_hero(0, 'Anyprobe Bea', c_dyes, gen_random_uuid(), 'club');
    v := public.hr_create_hero(2, 'Anyprobe Cal', c_dyes, gen_random_uuid(), 'tank');
    update public.player_state set level_xp = public.hr_char_xp_for_level(r.at_level) where user_id = c_two and slot = 0;
    v := public.hr_recruit_offer(c_two);
    if v is null or not (v->>'ready')::boolean or (v->>'first')::int <> 0 or v->'slots' <> '[1,3]'::jsonb
       or v->'sets' <> '["healer","ranger"]'::jsonb or (v->>'level')::int <> least(r.max_level, r.at_level - r.levels_under) then
      raise exception 'VERIFY(b): a two-hero account is offered %', v; end if;
    if public.hr_state_of(c_two, 2)->'recruits' is distinct from v then
      raise exception 'VERIFY(b): the hand-made hero''s section reads %, the offer %', public.hr_state_of(c_two, 2)->'recruits', v; end if;
    v := public.hr_recruit_company(array['Anyprobe Dot', null], gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' or jsonb_array_length(v->'heroes') <> 2 or v->'envelope'->'recruits' <> 'null'::jsonb
       or (select count(*) from public.player_state where user_id = c_two) <> 4
       or (select name from public.character_names where user_id = c_two and slot = 1) <> 'Anyprobe Dot'
       or (select count(*) from public.player_ledger where user_id = c_two and kind = 'admin' and intent = 'recruit') <> 2 then
      raise exception 'VERIFY(b): the two-hero press answered %', v; end if;
    if public.hr_recruit_offer(c_two) is not null
       or public.hr_recruit_company(null, gen_random_uuid())->>'error' is distinct from 'recruits_taken' then
      raise exception 'VERIFY(b): a filled company is still offered the press'; end if;

    -- (c) THREE HEROES: the lead is the highest Level (slot 1, Level 7), one recruit at its Level; a name past the one is refused first.
    perform set_config('request.jwt.claim.sub', c_three::text, true);
    v := public.hr_create_hero(0, 'Anyprobe Eli', c_dyes, gen_random_uuid(), 'club');
    v := public.hr_create_hero(1, 'Anyprobe Fae', c_dyes, gen_random_uuid(), 'healer');
    v := public.hr_create_hero(3, 'Anyprobe Gus', c_dyes, gen_random_uuid(), 'ranger');
    update public.player_state set level_xp = public.hr_char_xp_for_level(r.at_level) where user_id = c_three;
    update public.player_state set level_xp = public.hr_char_xp_for_level(7) where user_id = c_three and slot = 1;
    v := public.hr_recruit_offer(c_three);
    if v is null or (v->>'first')::int <> 1 or v->'slots' <> '[2]'::jsonb or v->'sets' <> '["tank"]'::jsonb
       or (v->>'level')::int <> least(r.max_level, 7 - r.levels_under) then
      raise exception 'VERIFY(c): a three-hero account is offered %', v; end if;
    v := public.hr_recruit_company(array[null, 'Anyprobe Hal'], gen_random_uuid());
    if v->>'error' is distinct from 'bad_names' or (v->>'count')::int <> 1 or (select count(*) from public.player_state where user_id = c_three) <> 3
       or exists (select 1 from public.account_kits where user_id = c_three and grant_key = 'recruits') then
      raise exception 'VERIFY(c): a name past the one recruit answered %', v; end if;
    v := public.hr_recruit_company(null, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' or (select count(*) from public.player_state where user_id = c_three) <> 4
       or public.hr_level_of(c_three, 2) <> least(r.max_level, 7 - r.levels_under)
       or (select item_id from public.player_equipment where user_id = c_three and slot = 2 and equip_slot = 'shield') is distinct from 'practice_shield'
       or not exists (select 1 from public.account_kits where user_id = c_three and grant_key = 'recruits' and slot = 1) then
      raise exception 'VERIFY(c): the three-hero press answered %', v; end if;

    -- (d) FOUR HEROES: never offered, the press refused, nothing made.
    perform set_config('request.jwt.claim.sub', c_four::text, true);
    for v_n in 0 .. 3 loop v := public.hr_create_character(v_n); end loop;
    update public.player_state set level_xp = public.hr_char_xp_for_level(r.at_level) where user_id = c_four;
    v := public.hr_recruit_company(null, gen_random_uuid());
    if public.hr_recruit_offer(c_four) is not null or v->>'error' is distinct from 'recruits_taken'
       or (select count(*) from public.player_state where user_id = c_four) <> 4 then
      raise exception 'VERIFY(d): a four-hero account answered % and offered %', v, public.hr_recruit_offer(c_four); end if;

    -- (e) A FIFTH SLOT (a hero in slot 4 from before 1036): the press fills the company to four, never past it; slot 3 stays empty.
    perform set_config('request.jwt.claim.sub', c_five::text, true);
    insert into public.hr_hero_slots (slot_id, name, starter) values (4, 'recruit-any §4 probe', true);
    v := public.hr_create_character(0);
    v := public.hr_create_character(4);
    delete from public.hr_hero_slots where slot_id = 4;
    update public.player_state set level_xp = public.hr_char_xp_for_level(r.at_level) where user_id = c_five;
    v := public.hr_recruit_offer(c_five);
    if v is null or v->'slots' <> '[1,2]'::jsonb then raise exception 'VERIFY(e): a five-slot account of two is offered %', v; end if;
    v := public.hr_recruit_company(null, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' or (select string_agg(slot::text, ',' order by slot) from public.player_state where user_id = c_five) <> '0,1,2,4'
       or public.hr_recruit_offer(c_five) is not null then
      raise exception 'VERIFY(e): the five-slot press answered %', v; end if;

    raise exception using errcode = 'HRR99', message = 'recruit-any §4 complete - rolling back';
  exception when sqlstate 'HRR99' then
    null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);

  -- (f) ZERO LEAK; the press is still the one client door, the helper the server's.
  if exists (select 1 from public.player_state where user_id in (c_one, c_two, c_three, c_four, c_five))
     or exists (select 1 from public.account_kits where user_id in (c_one, c_two, c_three, c_four, c_five))
     or exists (select 1 from public.player_ledger where user_id in (c_one, c_two, c_three, c_four, c_five))
     or exists (select 1 from public.hr_hero_slots where slot_id = 4)
     or exists (select 1 from auth.users where id in (c_one, c_two, c_three, c_four, c_five)) then
    raise exception 'VERIFY(f): §4 LEAKED a probe row'; end if;
  foreach v_role in array array['anon', 'authenticated'] loop
    if has_function_privilege(v_role, 'public.hr_recruit_offer(uuid)', 'execute') then
      raise exception 'VERIFY(f): % can reach hr_recruit_offer', v_role; end if;
  end loop;
  if has_function_privilege('anon', 'public.hr_recruit_company(text[],uuid)', 'execute')
     or not has_function_privilege('authenticated', 'public.hr_recruit_company(text[],uuid)', 'execute') then
    raise exception 'VERIFY(f): the press is not the one client door'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice 'recruit-any-count: a company of one, two or three heroes is offered the heroes it is short of four, in the jobs none plays, at the lead''s Level; four is never offered; a fifth slot stays empty; zero leak.';
end $check$;
