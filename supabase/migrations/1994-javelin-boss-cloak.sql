-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1994-javelin-boss-cloak.sql — A JAVELIN HERO IS PAID A MOSSBACK CLOAK (claude/new-weapons, 2026-12-24).
--
-- STATUS: supabase/migration-notes/1994-javelin-boss-cloak.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 1562-world-boss.sql (the table) and the skirmisher role's own files (1980s).
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- WHY: Mossback's second mark pays each hero the cloak of its role (1562). The Javelin's role, skirmisher, had no row there, so a javelin hero at the
--   front of the line was paid nothing (tests/world-boss-db.mjs WB-DATA).
-- WHAT: hr_world_boss_cloaks gains the skirmisher's three rows, the Ranged cut as src/data/world-boss.js WORLD_BOSS_CLOAK_CUTS says. No other row moves.
-- NO PLAYER ROW MOVES. No function, grant or price moves. CONCURRENCY: one catalogue table, read by the claim's own statement; a second apply writes the
--   same rows. EXPLOIT SURFACE: none, a claim still pays one cloak. REVERSIBLE: delete the three rows. EDGE: either.
-- ════════════════════════════════════════════════════════════════════════

do $mig$
begin
  if not exists (select 1 from public.hr_world_boss_cloaks where role = 'ranger') then
    raise exception 'PRECONDITION: apply 1562-world-boss.sql first'; end if;
end $mig$;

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
  if (select count(distinct n) from (select count(*) n from public.hr_world_boss_cloaks group by role) x) <> 1 then raise exception '1994 §4: a role has another count of cloaks'; end if;
end $mig$;
