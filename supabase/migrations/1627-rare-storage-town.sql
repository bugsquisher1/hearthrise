-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1627-rare-storage-town.sql — STORAGE IS IN TOWN FOR A RARE TOO (owner, 2026-12-22: "do we want things stored during
--   a hunt? maybe not huh").
--
-- STATUS: supabase/migration-notes/1627-rare-storage-town.sql.json (STAGED until the Coordinator applies it).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-208.
-- ORDER: after 1512-rare-storage.sql and 1540-storage-chests-apart.sql, whose verbs it splices (pinned below).
--
-- THE GAP. A stack has never crossed to or from Storage while its hero is in a hunt (hr_bank_move, hr_bank_move_many: hunt_open). A Rare could.
-- THE RULE. One rule for all of Storage: the hero that presses is in town.
--   hr_piece_store           refuses hunt_open { hunt } while hero p_slot has an open session, in and out.
--   hr_storage_chest_put     refuses it for Rares as it did for stacks.
-- Another hero of the account that is in town may still press, as with stacks. A Rare in Storage can still be put on during a hunt
--   (hr_hunt_equip) and listed: those are uses, and take it out as 1512 says.
-- COST: none (both verbs already read the open session under the hero's lock). EDGE: none.
-- REVERSIBLE: re-apply hr_piece_store from 1512 and hr_storage_chest_put from 1540.
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 THE SPLICES: each body the image this file was written over, or this file's own (a second apply leaves it alone) ──
do $mig$
declare r record; v_src text; v_def text; v_new text;
begin
  for r in select * from (values
    ('public.hr_piece_store(integer,uuid[],boolean)', 'a9c76206c39c065f975fa4e755f4835a',
     $a$ v_moved int; v_why text;$a$, $b$ v_moved int; v_why text; v_s public.hunt_sessions%rowtype;$b$,
     $a$  perform public.hr_hunt_lock(v_uid, p_slot);
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;$a$,
     $b$  v_s := public.hr_hunt_lock(v_uid, p_slot);
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  -- RARE-STORAGE-TOWN (1627-rare-storage-town.sql): Storage is in town, for a Rare as for a stack (hr_bank_move_many's rule)
  if v_s.id is not null then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'hunt_open', 'hunt', v_s.hunt_id)); end if;$b$),
    ('public.hr_storage_chest_put(integer,text,text[],uuid[])', '733a0c7ef046b486616d1dfb8cb40d93',
     $a$  -- a hero out hunting is not at home, where the stacks are (hr_bank_move_many's rule); a Rare is in no hero's bag (1512)$a$,
     $b$  -- RARE-STORAGE-TOWN (1627-rare-storage-town.sql): a hero out hunting is not at home, where Storage is (hr_bank_move_many's rule)$b$,
     $a$if cardinality(v_items) > 0 and v_s.id is not null then$a$, $b$if v_s.id is not null then$b$)) p(sig, pre, was1, now1, was2, now2) loop
    v_src := (select replace(prosrc, chr(13), '') from pg_proc where oid = to_regprocedure(r.sig));
    if v_src is null then raise exception 'PIN: % is missing', r.sig; end if;
    continue when position('RARE-STORAGE-TOWN (1627-rare-storage-town.sql)' in v_src) > 0;
    if md5(v_src) is distinct from r.pre then
      raise exception 'PIN: % is neither the image this file was written over (%) nor its own: md5 % - another file moved it; re-derive', r.sig, r.pre, md5(v_src); end if;
    v_def := replace(pg_get_functiondef(r.sig::regprocedure), chr(13), '');
    v_new := replace(replace(v_def, r.was1, r.now1), r.was2, r.now2);
    if length(v_new) - length(v_def) <> length(r.now1) - length(r.was1) + length(r.now2) - length(r.was2)
       or position(r.now1 in v_new) = 0 or position(r.now2 in v_new) = 0 then raise exception 'SPLICE: % does not hold its anchors once', r.sig; end if;
    execute v_new;
  end loop;
end $mig$;

-- ── §2 SELF-CHECK (CLAUDE.md §4), executed and rolled back ──
-- (a) in town a Rare goes in; (b) with a hunt open both verbs refuse it, in and out, and it stands where it stood; (c) the hunt ended, it comes out;
-- (d) the grants are what they were.
do $chk$
declare
  v_u constant uuid := '000000c0-0000-4000-a000-000000016271'; v jsonb; v_a uuid; v_b uuid; v_s uuid; v_ver bigint;
  ins constant text := 'insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, kill_unit, at_ms) '
    || 'select $1, 0, (select min(b.item_id) from public.hr_item_slots b where b.equip_slot = ''body''), ''body'', 60, ''rare'', jsonb_build_array(jsonb_build_object(''id'', t.trait_id, ''rank'', 1)), '
    || 't.source, 0, 1, gen_random_uuid(), 1, 1000 from public.hr_piece_traits t where t.slot = ''body'' order by t.trait_id limit 1 returning id';
begin
  begin
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    insert into auth.users (id) values (v_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (v_u, 'rare-storage-town probe') on conflict (user_id) do nothing;
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'rare-storage-town: hr_create_character refused: %', v; end if;
    update public.hr_flags set enabled = true where key = 'trait_pieces';
    execute ins into v_a using v_u;
    execute ins into v_b using v_u;
    -- (a)
    v := public.hr_piece_store(0, array[v_a], true);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'rare-storage-town §2(a): in town the deposit answered %', v->>'error'; end if;
    -- (b)
    insert into public.hunt_sessions (user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at)
      select v_u, 0, p.hunt_id, now(), now(), now(), now() from public.trait_pieces p where p.id = v_a returning id into v_s;
    select version into v_ver from public.player_state where user_id = v_u and slot = 0;
    if public.hr_piece_store(0, array[v_b], true)->>'error' is distinct from 'hunt_open' or public.hr_piece_store(0, array[v_a], false)->>'error' is distinct from 'hunt_open'
       or public.hr_storage_chest_put(0, 'starter_chest', null, array[v_b])->>'error' is distinct from 'hunt_open' then raise exception 'rare-storage-town §2(b): a Rare crossed during a hunt'; end if;
    if not (select p.stored from public.trait_pieces p where p.id = v_a) or (select p.stored from public.trait_pieces p where p.id = v_b)
       or (select version from public.player_state where user_id = v_u and slot = 0) <> v_ver then raise exception 'rare-storage-town §2(b): a refused press moved something'; end if;
    -- (c)
    delete from public.hunt_sessions where id = v_s;
    v := public.hr_piece_store(0, array[v_a], false);
    if coalesce(v->>'ok', '') <> 'true' or (select p.stored from public.trait_pieces p where p.id = v_a) then raise exception 'rare-storage-town §2(c): after the hunt it answered %', v->>'error'; end if;
    raise exception using errcode = 'HR627', message = 'rare-storage-town self-check complete - rolling back';
  exception when sqlstate 'HR627' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id = v_u) then raise exception 'rare-storage-town: the probe account leaked'; end if;
  -- (d)
  if has_function_privilege('anon', 'public.hr_piece_store(integer,uuid[],boolean)', 'execute') or not has_function_privilege('authenticated', 'public.hr_piece_store(integer,uuid[],boolean)', 'execute')
     or has_function_privilege('anon', 'public.hr_storage_chest_put(integer,text,text[],uuid[])', 'execute') then raise exception 'rare-storage-town §2(d): a grant moved'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice 'rare-storage-town: a Rare goes into Storage and out of it in town only, by both verbs; all green';
end $chk$;
