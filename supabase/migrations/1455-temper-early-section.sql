-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1455-temper-early-section.sql — THE TEMPER SECTION SAYS RANK 1 OPENS AT LEVEL 15
--   (lane/temper-early, 2026-12-21; the middle-game plan Tyler OK'd).
--
-- STATUS: supabase/migration-notes/1455-temper-early-section.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 1454-temper-early-flame-temper-catalogue.generated.sql (hr_temper_rules.first_at, hr_temper_rank_cap reading it). Applied as
--   ONE transaction by the apply tool; never begin/commit here. EDGE: none. CLIENT: none (the Shop's Temper pane reads next_at as before).
-- WHAT. hr_temper_steps_view RESTATED WHOLE from 1071-tp-im-server.sql: a slot with no rank says next_at = first_at (15), not rank_every (40).
--   Ranks 2-5 say rank x rank_every as before. The gate itself is hr_temper_rank_cap (1454), which hr_temper_rank already calls.
--   hr_temper_rank's rank_locked answer still names (rank + 1) x rank_every; it is refused only to a hero under 15 pressing a slot the pane
--   shows locked, so its number is left as it stands.
-- SURFACE: none new (the section is internal, read by the envelope). REVERSIBLE: re-run 1071-tp-im-server.sql's hr_temper_steps_view.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ──
do $mig$
begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'hr_temper_rules' and column_name = 'first_at') then
    raise exception 'PRECONDITION: apply 1454-temper-early-flame-temper-catalogue.generated.sql first (hr_temper_rules.first_at)'; end if;
end $mig$;

-- ── §1 THE SECTION (RESTATED WHOLE) ──
create or replace function public.hr_temper_steps_view(p_user uuid, p_slot int)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
declare
  r public.hr_temper_rules%rowtype; v jsonb := '{}'::jsonb; s record; t public.hero_temper%rowtype; v_il int; v_tier int; v_cap int; v_q jsonb;
  v_kit text;
begin
  -- THE SECTION `temper_steps` (1063-flame-temper.sql; restated by 1071-tp-im-server.sql; 21 section 2.6): every slot's rank, seat and next
  -- price as the server prices it, the kit the band's (hr_temper_kits). null while the switch is off. TEMPER-EARLY (1455): rank 1's next_at is first_at.
  if not public.hr_flag_on('temper_steps') then return null; end if;
  select * into r from public.hr_temper_rules where id = 1;
  v_cap := public.hr_temper_rank_cap(public.hr_level_of(p_user, p_slot));
  for s in select equip_slot from public.hr_temper_slots order by equip_slot loop
    select * into t from public.hero_temper where user_id = p_user and slot = p_slot and equip_slot = s.equip_slot;
    v_il := public.hr_worn_level(p_user, p_slot, s.equip_slot);
    v_tier := case when v_il is null then null else v_il / r.tier_steps end;
    v_q := null;
    if v_il is not null and coalesce(t.rank, 0) > 0 and v_tier > t.seated_tier then
      v_q := jsonb_build_object('seat', public.hr_temper_seat_price(s.equip_slot, t.rank, v_il), 'tier', v_tier);
    elsif v_il is not null and coalesce(t.rank, 0) < v_cap then
      v_kit := public.hr_temper_kit_at(v_il);
      v_q := public.hr_temper_rank_quote(s.equip_slot, coalesce(t.rank, 0) + 1, v_il)
             || jsonb_build_object('rank', coalesce(t.rank, 0) + 1, 'kit', v_kit,
                                   'kits_owed', v_kit is null or not exists (select 1 from public.hr_items i where i.item_id = v_kit));
    end if;
    v := v || jsonb_build_object(s.equip_slot, jsonb_build_object('rank', coalesce(t.rank, 0), 'seated_tier', t.seated_tier, 'item_level', v_il,
           'seated', coalesce(t.rank, 0) > 0 and v_tier is not null and v_tier <= t.seated_tier, 'cap', v_cap,
           'next_at', case when coalesce(t.rank, 0) < r.ranks then (case when coalesce(t.rank, 0) = 0 then coalesce(r.first_at, r.rank_every)
                                                                         else (coalesce(t.rank, 0) + 1) * r.rank_every end) end, 'quote', v_q));
  end loop;
  return v;
end $fn$;

-- ── §2 THE GRANTS (create or replace keeps the ACL; re-asserted) ──
do $mig$
declare v_role text;
begin
  revoke execute on function public.hr_temper_steps_view(uuid, integer) from public, anon, authenticated, service_role;
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke execute on function public.hr_temper_steps_view(uuid, integer) from %I', v_role); end if;
  end loop;
end $mig$;

-- ── §3 SELF-CHECK ──
do $mig$
begin
  if strpos(pg_get_functiondef('public.hr_temper_steps_view(uuid,integer)'::regprocedure), 'TEMPER-EARLY') = 0 then
    raise exception '1455 self-check: hr_temper_steps_view is not this file''s'; end if;
  if public.hr_temper_rank_cap(14) <> 0 or public.hr_temper_rank_cap(15) <> 1 or public.hr_temper_rank_cap(79) <> 1 or public.hr_temper_rank_cap(80) <> 2 then
    raise exception '1455 self-check: hr_temper_rank_cap is not rank 1 at 15, rank 2 at 80'; end if;
end $mig$;
