-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1160-retire-flame-skill.sql — THE OLD INNER FLAME SKILL LEAVES THE HEROES (lane/cloud-retire-flame-skill, 2026-12-05).
--
-- STATUS: supabase/migration-notes/1160-retire-flame-skill.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): it runs after every file on its base, so after 1158-arm-inner-flame.sql
--   (the company flame lit in the same release; its HOLD is a release's, not an order's), and BEFORE 1142-retire-flame-skill-items-catalogue
--   (hr_skills loses `inner_flame`, hr_activities the `fuel_*` runs), 1143 (the Hearth's named-fuel rows without xp and req_lv) and 1144
--   (the Hearth's stands host no run). EDGE: the edge carrying this lane (catalogue.js FUEL_RUNS empty: every artisan pointer is refused)
--   deploys BEFORE the apply, as every release's does.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- WHY (docs/design/redesign/02-architecture.md 2b, 09-crafting.md 4.13 row 3 and 4.17 "the bridge", 21-flame-temper-imbue-loot.md section 1):
-- the flame is the COMPANY's (src/data/inner-flame.js, the hr_flame_* SQL), fed by Remains on the stoke rule. The hero skill "Inner Flame"
-- and the Great Hearth's everyday fuel runs that trained it retire together. No back-compat (CLAUDE.md §1): a current hero loses its Inner
-- Flame Levels and XP, any fuel run it had going stops (idle), and nothing converts. No item is deleted: Bones and the other Remains stay
-- in bags and Storage and burn on the company flame; the family fuels (Lamp Jelly, Dry Husk, Pithwood) sell as Junk.
--
--   §1 THE SKILL ROWS: every player_skills row of `inner_flame` leaves, journalled (one `admin` player_ledger row an account, intent
--      retire_flame_skill, the XP removed by slot), the pattern of 1079-one-town-work-cut.sql §6.
--   §2 THE POINTERS: an artisan pointer (a fuel run: the last artisan rows) goes idle, then the errand stash and the last-activity note
--      that name one. Each changed hero's version moves.
--   §3 THE GATES: the Owl's offer (Inner Flame 50) and the Honeybee's (Cooking 25, a skill the bench cut retired) sell with no skill
--      asked, as src/data/shops.js and companion-unlocks.js now say (a gate on a skill no hero holds is a door nobody can open).
--   §4 hr_hearth_named loses xp and req_lv: the burn reads neither since 1153-retire-old-flame-regen.sql.
--   §5 SELF-CHECK.
-- NOT RESTATED: hr_lb_skills() keeps `inner_flame` (a fixed list 1079 and others pin): its board ranks nobody once no hero holds the
--   skill, as Stonemason's and Bounty Hunter's do (2027-02-12-leaderboard-heroes.sql), and the client's honor roll offers no such board
--   (src/data/honor-roll.js). Its list leaves with the artisan channel's retirement (owed below).
-- KEPT, inert, OWED to the artisan channel's own retirement (HANDOFFS 2026-12-05 lane/cloud-retire-flame-skill): hr_apply's town-window
-- path and its helpers (hr_hearth_fuel_of, hr_bench_makes, hr_hearth_errand, hr_resume_plan's artisan branch), the `bench_run` section,
-- the world tick's channel machinery and hr_flame_skill_curve with hr_skill_level's flame branch (unreachable: hr_skills holds no
-- `inner_flame` after 1142, so the Level curve answers first). None can run: no artisan catalogue row is left to price.
-- ════════════════════════════════════════════════════════════════════════

-- §0 PRECONDITIONS
do $pre$
declare v_src text;
begin
  if to_regclass('public.player_skills') is null or to_regclass('public.player_ledger') is null or to_regclass('public.player_state') is null
     or to_regclass('public.hr_unlock_offers') is null or to_regclass('public.hr_hearth_named') is null or to_regclass('public.hr_skills') is null then
    raise exception 'retire-flame-skill §0: a table this file writes is missing'; end if;
  -- the four combat skills stand (an empty or broken hr_skills can never read as "every skill left")
  if (select count(*) from public.hr_skills k where k.skill_id in ('melee', 'ranged', 'magic', 'defense')) <> 4 then
    raise exception 'retire-flame-skill §0: hr_skills lacks a combat skill'; end if;
  -- the burn reads no old-skill column: 1153-retire-old-flame-regen.sql restated hr_hearth_burn with no gate and no XP
  v_src := (select prosrc from pg_proc where oid = 'public.hr_hearth_burn(integer,text,uuid)'::regprocedure);
  if v_src is null or position('req_lv' in v_src) > 0 or position('flame_too_low' in v_src) > 0 or position('hr_flame_burst_mpts' in v_src) = 0 then
    raise exception 'retire-flame-skill §0: hr_hearth_burn still reads the old skill''s Level (1153-retire-old-flame-regen.sql first)'; end if;
  -- ...and no other body reads hr_hearth_named's two old columns
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
              where n.nspname = 'public' and position('hr_hearth_named' in p.prosrc) > 0 and position('req_lv' in p.prosrc) > 0
                and p.proname <> 'hr_hearth_burn') then
    raise exception 'retire-flame-skill §0: a function still reads hr_hearth_named.req_lv: %',
      (select string_agg(p.proname, ', ') from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public' and position('hr_hearth_named' in p.prosrc) > 0 and position('req_lv' in p.prosrc) > 0); end if;
end $pre$;

-- §1 THE SKILL ROWS, JOURNALLED (nothing converts). Keyed on the id, never on "hr_skills no longer has it": hr_skills still holds
-- `inner_flame` when this file runs (1142 removes it), so that test would remove nothing and journal nothing. A retry finds nothing.
do $mig$
declare r record; v_skills jsonb; v_slot int; v_accts int := 0;
begin
  for r in select distinct s.user_id from public.player_skills s where s.skill_id = 'inner_flame' loop
    with gone as (delete from public.player_skills s
                   where s.user_id = r.user_id and s.skill_id = 'inner_flame'
               returning s.slot, s.xp)
    select jsonb_object_agg(g.slot::text || ':inner_flame', g.xp), min(g.slot) into v_skills, v_slot from gone g;
    insert into public.player_ledger (user_id, slot, kind, intent, meta)
      values (r.user_id, v_slot, 'admin', 'retire_flame_skill', jsonb_build_object('skills', v_skills,
              'why', '09-crafting.md 4.13 row 3: the old Inner Flame skill and its fuel runs retire; the flame is the company''s, nothing converts'));
    v_accts := v_accts + 1;
  end loop;
  raise notice 'retire-flame-skill: % account(s) held Inner Flame rows, each journalled', v_accts;
end $mig$;

-- §2 THE POINTERS. A fuel run (the last artisan pointer) goes idle; then the errand stash and the last-activity note that name one.
update public.player_state
   set active_kind = 'idle', active_id = null, active_left = null, version = version + 1, updated_at = now()
 where active_kind = 'artisan';
update public.player_state
   set errand_kind = null, errand_id = null, errand_left = null, errand_count = null, errand_next = null, version = version + 1, updated_at = now()
 where errand_kind = 'artisan';
update public.player_state
   set last_activity_kind = null, last_activity_id = null, last_activity_left = null, last_activity_stopped_at = null,
       version = version + 1, updated_at = now()
 where last_activity_kind = 'artisan';

-- §3 THE GATES ON A SKILL NO HERO HOLDS: the two companion offers sell with none (src/data/shops.js, companion-unlocks.js)
update public.hr_unlock_offers set req_skill = null, req_skill_level = null
 where offer_id in ('companion.owl', 'companion.honeybee') and (req_skill is not null or req_skill_level is not null);

-- §4 THE OLD SKILL'S COLUMNS ON THE NAMED FUELS (no body reads them: §0)
alter table public.hr_hearth_named drop column if exists xp;
alter table public.hr_hearth_named drop column if exists req_lv;

-- §5 SELF-CHECK (CLAUDE.md §4): every property asserted by executing SQL; a failure raises and the apply rolls back whole.
do $chk$
declare v_n bigint;
begin
  -- (a) no hero holds the skill, and every account that did has its journal row
  if exists (select 1 from public.player_skills where skill_id = 'inner_flame') then
    raise exception 'retire-flame-skill §5(a): a player_skills row of inner_flame is left'; end if;
  -- (b) no pointer, errand or last-activity note names an artisan run
  select count(*) into v_n from public.player_state
   where active_kind = 'artisan' or errand_kind = 'artisan' or last_activity_kind = 'artisan';
  if v_n <> 0 then raise exception 'retire-flame-skill §5(b): % hero(es) still name an artisan run', v_n; end if;
  -- (c) the two offers ask no skill
  if exists (select 1 from public.hr_unlock_offers where offer_id in ('companion.owl', 'companion.honeybee')
              and (req_skill is not null or req_skill_level is not null)) then
    raise exception 'retire-flame-skill §5(c): a companion offer still asks a skill'; end if;
  -- (d) the named fuels carry no old-skill column, and a burn still finds its row
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'hr_hearth_named'
              and column_name in ('xp', 'req_lv')) then
    raise exception 'retire-flame-skill §5(d): hr_hearth_named still has xp or req_lv'; end if;
  raise notice 'retire-flame-skill: the old skill is gone from every hero, no run is pointed at, the two companions ask nothing';
end $chk$;
