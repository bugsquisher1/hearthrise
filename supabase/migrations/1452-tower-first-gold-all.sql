-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1452-tower-first-gold-all.sql — THE TOWER PAYS A HERO'S FIRST CLEAR OF EVERY LANDING TO FLOOR 100
--   (lane/tower-pays, 2026-12-21; the middle-game plan Tyler OK'd: a Level 16 party holds about Floor 41, and nothing paid from Floor 30
--   to the next key).
--
-- STATUS: supabase/migration-notes/1452-tower-first-gold-all.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 1375-tower-first-gold.sql. Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its self-check.
-- EDGE: none. CLIENT: src/data/tower.js TOWER_FIRST_GOLD (the window's "Floor N: G gp" line reads the next row).
-- WHAT. hr_tower_first_gold's rows become src/data/tower.js TOWER_FIRST_GOLD: landing F pays F / 40 hours of the wage at F's Level, two figures
--   (10: 3,400 · 20: 7,000 · 30: 11,000 · 40: 15,000 · 50: 20,000 · 60: 25,000 · 70: 30,000 · 80: 35,000 · 90: 42,000 · 100: 48,000).
--   The pay itself is 1375's trigger, unchanged: a landing pays once a hero, only when the record first passes it; a landing a hero cleared
--   before this file pays nothing (a raised row is never paid again to a hero past it).
-- SURFACE: none new. REVERSIBLE: re-run 1375's §1 insert and delete the rows over 30.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ──
do $mig$
begin
  if to_regclass('public.hr_tower_first_gold') is null or to_regprocedure('public.hr_tower_first_pay()') is null then
    raise exception 'PRECONDITION: apply 1375-tower-first-gold.sql first'; end if;
end $mig$;

-- ── §1 THE ROWS ──
insert into public.hr_tower_first_gold (landing, gold) values
  (10, 3400), (20, 7000), (30, 11000), (40, 15000), (50, 20000),
  (60, 25000), (70, 30000), (80, 35000), (90, 42000), (100, 48000)
  on conflict (landing) do update set gold = excluded.gold;
delete from public.hr_tower_first_gold where landing not in (10, 20, 30, 40, 50, 60, 70, 80, 90, 100);

-- ── §2 SELF-CHECK ──
do $mig$
begin
  if (select string_agg(landing || '=' || gold, ',' order by landing) from public.hr_tower_first_gold)
     is distinct from '10=3400,20=7000,30=11000,40=15000,50=20000,60=25000,70=30000,80=35000,90=42000,100=48000' then
    raise exception '1452 self-check: hr_tower_first_gold is not the data''s rows'; end if;
end $mig$;
