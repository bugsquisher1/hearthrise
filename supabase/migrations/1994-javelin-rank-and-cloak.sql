-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1994-javelin-rank-and-cloak.sql — A JAVELIN HERO LEADS ITS PARTY AND IS PAID A MOSSBACK CLOAK (claude/new-weapons, 2026-12-24).
--
-- STATUS: supabase/migration-notes/1994-javelin-rank-and-cloak.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 1051-company-start.sql (the order), 1562-world-boss.sql (the table) and the skirmisher role's own files (1980s).
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- WHY: Mossback's second mark pays each hero the cloak of its role (1562). The Javelin's role, skirmisher, had no row there, so a javelin hero at the
--   front of the line was paid nothing (tests/world-boss-db.mjs WB-DATA). And hr_role_rank, who leads a party, put the role last of all, where
--   src/data/hunt-roles.js ROLE_ORDER puts it second: a javelin at the front never led (tests/carry-on.mjs CO-LEAD).
-- WHAT: hr_world_boss_cloaks gains the skirmisher's three rows, the Ranged cut as src/data/world-boss.js WORLD_BOSS_CLOAK_CUTS says. No other row moves.
--   hr_role_rank(p_role text) RESTATED over 1051 (IMMUTABLE, internal): the one list gains skirmisher after tank. Nothing else in it moves.
-- NO PLAYER ROW MOVES. No grant or price moves. CONCURRENCY: one catalogue table, read by the claim's own statement; a second apply writes the
--   same rows. EXPLOIT SURFACE: none, a claim still pays one cloak. REVERSIBLE: delete the three rows, re-apply 1051 §2's function. EDGE: either.
-- ════════════════════════════════════════════════════════════════════════

do $mig$
begin
  if not exists (select 1 from public.hr_world_boss_cloaks where role = 'ranger') then
    raise exception 'PRECONDITION: apply 1562-world-boss.sql first'; end if;
end $mig$;

-- THE FRONT OF THE PARTY: src/data/hunt-roles.js ROLE_ORDER (tests/carry-on.mjs CO-LEAD holds the two equal). An unknown role goes last.
create or replace function public.hr_role_rank(p_role text)
returns int language sql immutable set search_path = public, pg_catalog as $fn$
  select coalesce(array_position(array['tank', 'skirmisher', 'melee_dps', 'ranger', 'mage', 'healer']::text[], p_role), 99)
$fn$;
revoke execute on function public.hr_role_rank(text) from public, anon, authenticated, service_role;

insert into public.hr_world_boss_cloaks (role, min_level, item_id)
  select 'skirmisher', l.min_level, 'mossback_cloak_ranged_' || l.rung
    from (values (1, 12), (2, 22), (3, 30)) l(rung, min_level)
  on conflict (role, min_level) do update set item_id = excluded.item_id;

/* §4: every role is paid at the same Levels, each cloak is an item, and the Javelin's are the Bow's */
do $mig$
declare v_bad text;
begin
  select string_agg(c.role || ' ' || c.min_level, ', ') into v_bad from public.hr_world_boss_cloaks c
   where not exists (select 1 from public.hr_items i where i.item_id = c.item_id);
  if v_bad is not null then raise exception '1994 §4: a cloak is no item: %', v_bad; end if;
  select string_agg(r.role || ' ' || r.min_level, ', ') into v_bad from public.hr_world_boss_cloaks r
   where r.role = 'ranger' and not exists (select 1 from public.hr_world_boss_cloaks s where s.role = 'skirmisher' and s.min_level = r.min_level and s.item_id = r.item_id);
  if v_bad is not null then raise exception '1994 §4: the Javelin is not paid the Bow''s cloak: %', v_bad; end if;
  if public.hr_role_rank('tank') <> 1 or public.hr_role_rank('skirmisher') <> 2 or public.hr_role_rank('healer') <> 6 or public.hr_role_rank('no_such_role') <> 99 then
    raise exception '1994 §4: the front of the party is not tank, then javelin'; end if;
  if has_function_privilege('anon', 'public.hr_role_rank(text)', 'execute') or has_function_privilege('authenticated', 'public.hr_role_rank(text)', 'execute') then
    raise exception '1994 §4: a client role can call hr_role_rank'; end if;
  if (select count(distinct n) from (select count(*) n from public.hr_world_boss_cloaks group by role) x) <> 1 then raise exception '1994 §4: a role has another count of cloaks'; end if;
end $mig$;
