-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1243-first-rare-pity.sql — A NEW HERO'S FIRST RARE COMES ABOUT 9 HUNTED HOURS IN (lane/v0311-rare-rate, 2026-12-13).
--
-- STATUS: supabase/migration-notes/1243-first-rare-pity.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): it runs after every file on its base. (Made by tools/new-migration.mjs and
--   numbered 1243 on the brief: 1239-1242 are other lanes'.)
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §3 self-check.
--
-- THE CALL (the designer, 2026-12-13): v0.3.10 said "Rares from Level 1", but measured on the real engine (tools/balance-sim/life.mjs
--   --rares, a newcomer four on Steady, 120 seeds) Levels 1-10 found one Rare in 80 hero-hours and a hero's first Rare came about 18 h in:
--   pity starts at none, and its first rolls run at 0.341 x the chance (src/data/party.js PERSONAL_LOOT.pityBasePm). A hero that has never
--   found a Rare now starts owed 0.35 of a find (PERSONAL_LOOT.firstRareOwedPm 350, src/core/personal-loot.js freshPity), so its first
--   Rare comes about 9 hunted hours in. The first find resets the row to 0 (hr_trait_pieces_land, unchanged), after which every roll is as
--   before: the long-run rate (src/data/drop-hours.js rare everyHours 15) does not move. tests/first-rare.mjs holds both on the real engine.
-- THE CONTRACT:
--   hr_first_rare_pity() trigger function, NEW, internal (no client grant): after a player_state row is INSERTED (a hero made:
--     hr_create_character, the account bootstrap; an upsert that updates an existing hero fires no insert trigger), one hero_pity row
--     (that hero, 'rare', misses 350000000 PITY_UNIT parts), ON CONFLICT DO NOTHING: a row already there is never touched.
--   trigger hr_first_rare_pity AFTER INSERT ON public.player_state FOR EACH ROW, NEW.
--   No body of the read (hr_trait_drops_of) or the land (hr_trait_pieces_land) moves: the read hands the edge the row as it is, and the
--   land's pity bound reads v_before from the same row, so the seeded start is the hero's "last pity" and grows from it by at most the
--   ground's pity step a kill, as any pity does. The edge (hunt-settle.js traitDropsOf) is unchanged.
-- EXPLOIT SURFACE DELTA (the re-roll farm, checked): the start belongs to the HERO (hero_pity is keyed (user_id, slot), cascades with
--   player_state) and is granted only when a hero row is made. No client verb deletes a hero (the only player_state deletes in the chain
--   are self-check teardowns), so a hero is never made again in its slot; a new slot costs 300,000 / 750,000 / 1,500,000 gold and stops at
--   four (2027-03-25-hero-slots-one.sql), so an account holds at most four starts ever, each worth about 9 hours less wait for ONE Rare of
--   the low grounds a new hero hunts (item Level of the Thicket to the Glade). Deleting the account deletes its pieces with it (trait_pieces
--   cascades on auth.users) and no verb moves a piece to another account, so nothing carries out of a remade account. Pre-EA Security
--   row S-110.
-- EXISTING HEROES: none is seeded (no write to any player row here): a hero made before this file has its pity as it was.
-- COST: one indexed insert when a hero is made; nothing on the settle path.
-- REVERSIBLE: drop trigger hr_first_rare_pity on public.player_state; drop function public.hr_first_rare_pity(). Rows already seeded are
--   ordinary pity rows and stay.
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 THE SEED ──────────────────────────────────────────────────────────────
create or replace function public.hr_first_rare_pity()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
begin
  -- FIRST-RARE-PITY (1243-first-rare-pity.sql): a hero just made starts owed 0.35 of a Rare (src/data/party.js PERSONAL_LOOT.firstRareOwedPm
  -- 350 x PITY_UNIT 1e9 / 1000; src/core/personal-loot.js freshPity, tests/first-rare.mjs FR-3). Never over a row already there.
  insert into public.hero_pity (user_id, slot, rarity, misses) values (new.user_id, new.slot, 'rare', 350000000)
    on conflict (user_id, slot, rarity) do nothing;
  return null;
end $fn$;
revoke all on function public.hr_first_rare_pity() from public, anon, authenticated, service_role;

-- ── §2 THE TRIGGER ───────────────────────────────────────────────────────────
drop trigger if exists hr_first_rare_pity on public.player_state;
create trigger hr_first_rare_pity after insert on public.player_state
  for each row execute function public.hr_first_rare_pity();

-- ── §3 SELF-CHECK (executed; every probe row rolled back) ───────────────────
-- (a) a hero made through hr_create_character reads its Rare pity at the seed and no Very Rare row; (b) the read hands the roller that
--     seed while trait_drops is lit; (c) the seed never overwrites a row already there (its body's ON CONFLICT DO NOTHING) and fires on
--     insert only; (d) the trigger is a row trigger AFTER INSERT on player_state, in no client's hands, and no probe row leaked.
do $$
declare
  v_u constant uuid := '000000c0-0000-4000-a000-000001243001';
  v jsonb; v_m bigint; v_on boolean;
begin
  begin
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    insert into auth.users (id) values (v_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (v_u, 'first-rare-pity §3 probe') on conflict (user_id) do nothing;
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY(a): hr_create_character refused: %', v; end if;
    select misses into v_m from public.hero_pity where user_id = v_u and slot = 0 and rarity = 'rare';
    if v_m is distinct from 350000000 then raise exception 'VERIFY(a): a new hero''s Rare pity is %, want 350000000', v_m; end if;
    if exists (select 1 from public.hero_pity where user_id = v_u and slot = 0 and rarity = 'very_rare') then
      raise exception 'VERIFY(a): a new hero was seeded a Very Rare pity'; end if;
    -- (b) the roll's input, lit
    select enabled into v_on from public.hr_flags where key = 'trait_drops';
    update public.hr_flags set enabled = true where key = 'trait_drops';
    if (public.hr_trait_drops_of(v_u, 0)->'pity'->>'rare')::bigint is distinct from 350000000 then
      raise exception 'VERIFY(b): the roll reads %', public.hr_trait_drops_of(v_u, 0); end if;
    update public.hr_flags set enabled = coalesce(v_on, false) where key = 'trait_drops';
    raise exception using errcode = 'HRF43', message = 'first-rare-pity §3 complete - rolling back';
  exception when sqlstate 'HRF43' then
    null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  -- (c) never over a row already there
  if position('on conflict (user_id, slot, rarity) do nothing' in (select prosrc from pg_proc where oid = 'public.hr_first_rare_pity()'::regprocedure)) = 0 then
    raise exception 'VERIFY(c): hr_first_rare_pity may overwrite a hero''s pity'; end if;
  -- (d) the trigger, the grants, nothing leaked
  if not exists (select 1 from pg_trigger t where t.tgrelid = 'public.player_state'::regclass and t.tgname = 'hr_first_rare_pity'
                   and t.tgfoid = 'public.hr_first_rare_pity()'::regprocedure and not t.tgisinternal and t.tgenabled = 'O'
                   and (t.tgtype & 1) = 1 and (t.tgtype & 4) = 4 and (t.tgtype & 2) = 0) then
    raise exception 'VERIFY(d): hr_first_rare_pity is not a row trigger after insert on player_state'; end if;
  if exists (select 1 from unnest(array['anon', 'authenticated', 'service_role']) g(r)
              where has_function_privilege(g.r, 'public.hr_first_rare_pity()', 'execute')) then
    raise exception 'VERIFY(d): a client role may run hr_first_rare_pity'; end if;
  if exists (select 1 from public.hero_pity where user_id = v_u) or exists (select 1 from public.player_state where user_id = v_u)
     or exists (select 1 from auth.users where id = v_u) then
    raise exception 'VERIFY(d): a probe row leaked'; end if;
end $$;
