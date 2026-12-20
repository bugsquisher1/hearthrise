-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1410-changed-trait-no-give.sql — A RARE WHOSE TRAIT WAS CHANGED IS NO LONGER THE ONE THE HUNT FOUND (v0.3.35, 2026-12-20;
--   the Security review of S-135, finding F1).
--
-- STATUS: supabase/migration-notes/1410-changed-trait-no-give.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name. Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its self-check.
--
-- WHY. Only the piece the hunt found may be given to the friend who was there (1267-piece-give.sql, Security S-114 C-1). That give compares
-- base and item Level with the seat written at the drop. A carry onto another copy of the piece's own base (1379-carry-ranks.sql) raises the
-- Trait's rank and leaves both alone, and a reroll (1368-trait-reroll.sql) changes the Trait and leaves both alone: either piece could still
-- be given, a paid upgrade crossing accounts with no Market cut.
--
-- THE RULE, for every verb there is or will be: a piece whose traits change loses its seats, so a give answers not_shared.
--   hr_piece_seats_drop() trigger function, NEW, internal (no client grant).
--   trigger hr_piece_seats_drop AFTER UPDATE OF traits ON public.trait_pieces, only when the Traits differ, NEW.
-- A carry that raises nothing still answers piece_changed, as before. A piece already given is not touched.
--
-- LOCK ORDER: the seats after the piece and before the purse, as the Market's buy takes them.
-- COST: nothing on the settle path (a land inserts); one indexed delete on a carry that raises a rank or a reroll taken.
-- EDGE: none. CLIENT: none. REVERSIBLE: drop trigger hr_piece_seats_drop on public.trait_pieces; drop function public.hr_piece_seats_drop().
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ─────────────────────────────────────────────────────────
do $mig$
begin
  if to_regclass('public.trait_pieces') is null or to_regclass('public.trait_piece_seats') is null then
    raise exception 'PRECONDITION: apply 1267-piece-give.sql first'; end if;
end $mig$;

-- ── §1 THE RULE ──────────────────────────────────────────────────────────────
create or replace function public.hr_piece_seats_drop()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
begin
  -- CHANGED-TRAIT-NO-GIVE (1410-changed-trait-no-give.sql): the Traits are not the ones that dropped, so nobody is owed this piece any more.
  delete from public.trait_piece_seats where piece_id = new.id;
  return null;
end $fn$;
revoke all on function public.hr_piece_seats_drop() from public, anon, authenticated, service_role;
do $mig$
begin
  if not exists (select 1 from pg_trigger where tgrelid = 'public.trait_pieces'::regclass and tgname = 'hr_piece_seats_drop') then
    create trigger hr_piece_seats_drop after update of traits on public.trait_pieces
      for each row when (old.traits is distinct from new.traits) execute function public.hr_piece_seats_drop();
  end if;
end $mig$;

-- ── §2 SELF-CHECK (executed; every probe row rolled back) ───────────────────
-- (a) the same Traits written again keep the seat, other Traits drop it; (b) the trigger is on, in no client's hands, and nothing leaked.
do $$
declare
  v_u constant uuid := '000000c0-0000-4000-a000-000001410001';
  v_o constant uuid := '000000c0-0000-4000-a000-000001410002';
  v_p uuid; v_t text; v_base text; v_il int; v_hunt text;
begin
  begin
    insert into auth.users (id) values (v_u), (v_o) on conflict (id) do nothing;
    select t.trait_id, t.source into v_t, v_hunt from public.hr_piece_traits t where t.slot = 'weapon' order by t.trait_id limit 1;
    select s.item_id, l.item_level into v_base, v_il from public.hr_item_slots s join public.hr_item_levels l on l.item_id = s.item_id
     where s.equip_slot = 'weapon' order by l.item_level, s.item_id limit 1;
    if v_t is null or v_base is null then raise exception 'VERIFY(a): no weapon Trait or no weapon'; end if;
    insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, kill_unit, at_ms)
      values (v_u, 0, v_base, 'weapon', v_il, 'rare', jsonb_build_array(jsonb_build_object('id', v_t, 'rank', 1)), v_hunt, 0, 1, gen_random_uuid(), 1, 1) returning id into v_p;
    insert into public.trait_piece_seats (piece_id, user_id, to_user, to_slot, until_at, base, item_level)
      values (v_p, v_u, v_o, 0, now() + interval '1 hour', v_base, v_il);
    update public.trait_pieces set traits = traits where id = v_p;
    if not exists (select 1 from public.trait_piece_seats where piece_id = v_p) then raise exception 'VERIFY(a): an unchanged piece lost its seat'; end if;
    update public.trait_pieces set traits = jsonb_build_array(jsonb_build_object('id', v_t, 'rank', 3)) where id = v_p;
    if exists (select 1 from public.trait_piece_seats where piece_id = v_p) then raise exception 'VERIFY(a): a changed piece kept its seat'; end if;
    raise exception using errcode = 'HRS10', message = 'changed-trait-no-give §2 complete - rolling back';
  exception when sqlstate 'HRS10' then
    null;
  end;
  -- (b)
  if not exists (select 1 from pg_trigger t where t.tgrelid = 'public.trait_pieces'::regclass and t.tgname = 'hr_piece_seats_drop'
                   and t.tgfoid = 'public.hr_piece_seats_drop()'::regprocedure and not t.tgisinternal and t.tgenabled = 'O') then
    raise exception 'VERIFY(b): the trigger is not on'; end if;
  if exists (select 1 from unnest(array['anon', 'authenticated', 'service_role']) g(r)
              where has_function_privilege(g.r, 'public.hr_piece_seats_drop()', 'execute')) then
    raise exception 'VERIFY(b): a client role may run hr_piece_seats_drop'; end if;
  if exists (select 1 from public.trait_pieces where user_id = v_u) or exists (select 1 from auth.users where id in (v_u, v_o)) then
    raise exception 'VERIFY(b): a probe row leaked'; end if;
  raise notice 'changed-trait-no-give: a piece whose Trait changed keeps no seat; all green';
end $$;
