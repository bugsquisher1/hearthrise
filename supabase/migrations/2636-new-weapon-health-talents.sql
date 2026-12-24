-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2636-new-weapon-health-talents.sql — THE NEW WEAPONS' HEALTH TALENTS COUNT IN TOWN
--
-- STATUS: supabase/migration-notes/2636-new-weapon-health-talents.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 2260-town-health-talents (the table) and 2625-javelin-roads-catalogue (the Roads). EDGE: none. CLIENT: none.
-- WHAT. Three rows of hr_talent_health, as src/data/roads.js says and the engine plays: the Chain Scythe's Strong Back (+10% maximum Health), and the
--   Grimoire's Hard Cover (+10%) and its Vow, Open Vein (-12%). Without them a hero with Strong Back read 820 Health in town and 898 in its hunt.
-- EXPLOIT SURFACE: none new. A display number and the engine's starting Health; no client call, grant, gold, item or XP.
-- REVERSIBLE: delete the three rows.
-- ════════════════════════════════════════════════════════════════════════
insert into public.hr_talent_health (kind, id, road, pick, bp) values
  ('talent', 'strong_back', 'full_barn', 'c1', 1000),
  ('talent', 'hard_cover', 'red_ledger', 'c2', 1000),
  ('vow', 'open_vein', 'red_ledger', null, -1200)
  on conflict (kind, id, road) do update set pick = excluded.pick, bp = excluded.bp;

do $check$
begin
  if exists (select 1 from public.hr_talent_health h where h.kind = 'talent' and not exists (
      select 1 from public.hr_talent_roads r where r.id = h.road and h.id = any (case h.pick when 'c1' then r.c1 else r.c2 end))) then
    raise exception '2636 §4: a Health Talent stands on no Road: 2625-javelin-roads-catalogue comes before this file'; end if;
  if (select count(*) from public.hr_talent_health) <> 8 then raise exception '2636 §4: % Talents move Health, not 8', (select count(*) from public.hr_talent_health); end if;
end $check$;
