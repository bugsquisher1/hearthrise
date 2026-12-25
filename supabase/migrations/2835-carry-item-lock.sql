-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2835-carry-item-lock.sql — CARRY OVER NEVER USES UP A LOCKED ITEM (claude/project-thread-j8kh6k, 2026-12-25;
--   Security's read of 2833, S-375: the same gap, live since 1144).
--
-- STATUS: supabase/migration-notes/2835-carry-item-lock.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in its name; it needs nothing of 2830-2833. EDGE: none, either side of the deploy. No begin/commit (CLAUDE.md §2).
-- WHAT. hr_carry_target, the one rule the read and the press both state, refuses an item the hero has locked: item_locked { item }. So the
--   Carry Over page lists it with the pieces that can't take the Traits, "Item locked", and hr_carry_over moves nothing. One line spliced into
--   the body 1379 left, pinned by md5; a second apply finds the mark and changes nothing.
-- NOT CHANGED: the parts a carry takes (a stack of materials), its price, its order of locks and its grants.
-- EXPLOIT SURFACE: none added; one more refusal. REVERSIBLE: re-run 1379's hr_carry_target.
-- ════════════════════════════════════════════════════════════════════════

do $mig$
begin
  if to_regprocedure('public.hr_item_locked(uuid,integer,text)') is null then raise exception 'PRECONDITION: the bag''s locks first (2026-10-25-bag-rules.sql)'; end if;
end $mig$;

do $mig$
declare
  c_mark constant text := 'CARRY-LOCK (2835-carry-item-lock.sql)';
  v_edits constant jsonb := jsonb_build_array(
    jsonb_build_object('f', 'hr_carry_target(uuid,integer,public.trait_pieces,text)', 'md5', 'a10470bca55385c548996202ac01c4c5', 'e', jsonb_build_array(
      jsonb_build_array($o$  -- A CARRIED TRAIT GROWS (1379-carry-ranks.sql)$o$,
$n$  -- CARRY-LOCK (2835-carry-item-lock.sql): an item the hero has locked is never used up
  if public.hr_item_locked(p_user, p_slot, p_base) then return jsonb_build_object('ok', false, 'error', 'item_locked', 'item', p_base, 'item_id', p_base, 'il', v_il); end if;
  -- A CARRIED TRAIT GROWS (1379-carry-ranks.sql)$n$))));
  v_f jsonb; v_e jsonb; v_oid oid; v_src text; v_def text; v_n int;
begin
  for v_f in select e.value from jsonb_array_elements(v_edits) e loop
    v_oid := to_regprocedure('public.' || (v_f->>'f'));
    if v_oid is null then raise exception 'PIN: % is missing', v_f->>'f'; end if;
    v_src := (select replace(prosrc, chr(13), '') from pg_proc where oid = v_oid);
    continue when position(c_mark in v_src) > 0;
    if md5(v_src) is distinct from v_f->>'md5' then raise exception 'PIN: % is not the image this file splices (md5 %): another file moved it; re-derive', v_f->>'f', md5(v_src); end if;
    v_def := replace(pg_get_functiondef(v_oid), chr(13), '');
    for v_e in select e.value from jsonb_array_elements(v_f->'e') e loop
      v_n := (length(v_def) - length(replace(v_def, v_e->>0, ''))) / length(v_e->>0);
      if v_n <> 1 then raise exception 'SPLICE: % holds the line % times: %', v_f->>'f', v_n, left(v_e->>0, 120); end if;
      v_def := replace(v_def, v_e->>0, v_e->>1);
    end loop;
    execute v_def;
  end loop;
end $mig$;

-- ── SELF-CHECK (CLAUDE.md §4), EXECUTED, the probe rolled back ───────────────
do $$
declare v_u constant uuid := '000000c0-0000-4000-a000-000007142836'; v_p public.trait_pieces%rowtype; v_b text; v_t text; v jsonb; v_free jsonb;
begin
  begin
    insert into auth.users (id) values (v_u);
    select t.trait_id into v_t from public.hr_piece_traits t where t.slot = 'weapon' order by 1 limit 1;
    v_p := null; v_p.user_id := v_u; v_p.slot := 'weapon'; v_p.item_level := 0; v_p.rarity := 'rare'; v_p.traits := jsonb_build_array(jsonb_build_object('id', v_t, 'rank', 1));
    select s.item_id into v_b from public.hr_item_slots s where s.equip_slot = 'weapon' and public.hr_carry_target(v_u, 0, v_p, s.item_id)->>'error' = 'no_base' order by 1 limit 1;
    if v_b is null then raise exception 'VERIFY: no weapon a Trait can go onto'; end if;
    v_free := public.hr_carry_target(v_u, 0, v_p, v_b);
    insert into public.hr_access_allowlist (user_id, note) values (v_u, 'carry-item-lock probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY: hr_create_character refused: %', v; end if;
    insert into public.player_item_rules (user_id, slot, item_id, locked) values (v_u, 0, v_b, true) on conflict (user_id, slot, item_id) do update set locked = true;
    v := public.hr_carry_target(v_u, 0, v_p, v_b);
    if v->>'error' is distinct from 'item_locked' or v->>'item' is distinct from v_b then raise exception 'VERIFY: a locked item answers %', v; end if;
    if public.hr_carry_target(v_u, 1, v_p, v_b) is distinct from v_free then raise exception 'VERIFY: another hero''s lock shut it'; end if;
    raise exception using errcode = 'HRP08', message = 'probe done';
  exception when sqlstate 'HRP08' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id = v_u) then raise exception 'VERIFY: the probe leaked'; end if;
  if exists (select 1 from unnest(array['anon', 'authenticated', 'service_role']) g(r) where has_function_privilege(g.r, 'public.hr_carry_target(uuid,integer,public.trait_pieces,text)', 'execute')) then
    raise exception 'VERIFY: a client role reaches the rule'; end if;
  raise notice 'carry-item-lock: a locked item is refused, and only by the hero that locked it';
end $$;
