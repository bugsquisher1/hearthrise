-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1987-javelin-start-shield.sql — A HERO WHO STARTS WITH THE JAVELIN WEARS THE PRACTICE SHIELD TOO
--
-- STATUS: supabase/migration-notes/1987-javelin-start-shield.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): it runs after every file on its base, so after 1985-javelin-kit-lines, whose
--   practice line for the Practice Shield names the javelin set in `sets`.
-- WHY: every new hero owns one of each practice item. The Javelin and Shield is one weapon type, and its shield is the tank's practice
--   shield, so the picked set wears its own lines and the ones it shares. Nothing else of hr_create_character__as moves.
-- REVERSIBILITY: the same two edits the other way round. No player row is read or written.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ───────────────────────────────────────────────────────
do $mig$
begin
  if to_regprocedure('public.hr_create_character__as(integer,text)') is null then
    raise exception 'PRECONDITION: hr_create_character__as is absent'; end if;
  if not exists (select 1 from public.hr_start_kit_lines where kit = 'practice' and item_id = 'practice_shield' and worn and 'javelin' = any(sets)) then
    raise exception 'PRECONDITION: the Practice Shield''s line does not name the javelin set (1985-javelin-kit-lines)'; end if;
end $mig$;

-- ── §1 THE CREATION, A SHARED PIECE WORN ───────────────────────────────────
do $mig$
declare
  -- (read from the LIVE body and edited in place: 1130, 1946 and others splice this function, so 1097's text is not what stands)
  c_find constant text[] := array[
    $a$where l.kit = 'practice' and l.set_id = v_set and l.worn;$a$,
    $a$where l.kit = 'practice' and not (l.set_id = v_set and l.worn);$a$];
  c_repl constant text[] := array[
    $b$where l.kit = 'practice' and l.worn and (l.set_id = v_set or v_set = any(coalesce(l.sets, '{}'::text[])));  -- JAVELIN-START (1987): a set also wears a piece another set's line shares with it$b$,
    $b$where l.kit = 'practice' and not (l.worn and (l.set_id = v_set or v_set = any(coalesce(l.sets, '{}'::text[]))));$b$];
  v_def text; v_n int;
begin
  v_def := replace(pg_get_functiondef('public.hr_create_character__as(integer,text)'::regprocedure), chr(13), '');
  for i in 1..2 loop
    if strpos(v_def, c_repl[i]) = 0 then
      v_n := (length(v_def) - length(replace(v_def, c_find[i], ''))) / length(c_find[i]);
      if v_n <> 1 then raise exception 'SPLICE: hr_create_character__as holds anchor % % times, want 1: another file moved it; re-read', i, v_n; end if;
      v_def := replace(v_def, c_find[i], c_repl[i]);
    end if;
  end loop;
  execute v_def;
end $mig$;

revoke all on function public.hr_create_character__as(integer, text) from public, anon, authenticated;

-- ── §4 SELF-CHECK (CLAUDE.md §4): properties asserted by EXECUTING, on three probe accounts, rolled back ─────────
do $check$
declare
  c_a   uuid := gen_random_uuid();
  c_b   uuid := gen_random_uuid();
  c_c   uuid := gen_random_uuid();
  v     jsonb;
  v_uid uuid;
  v_set text;
  v_n   int := 0;
  v_at  int;
  v_got jsonb;
  v_bad text;
begin
  begin
    insert into auth.users (id) values (c_a), (c_b), (c_c) on conflict (id) do nothing;
    insert into public.profiles (id) values (c_a), (c_b), (c_c) on conflict do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_a, 'javelin-start §4 probe'), (c_b, 'javelin-start §4 probe'), (c_c, 'javelin-start §4 probe') on conflict (user_id) do nothing;
    for v_set in select distinct set_id from public.hr_start_kit_lines where kit = 'practice' order by 1 loop
      v_uid := case when v_n < 4 then c_a when v_n < 8 then c_b else c_c end; v_at := v_n % 4;
      perform set_config('request.jwt.claim.sub', v_uid::text, true);
      v := public.hr_create_character__as(v_at, v_set);
      if coalesce(v->>'created', '') <> 'true' then raise exception 'VERIFY(a): the % hero answered %', v_set, v; end if;
      -- (a) it wears its set's lines, its own and the shared ones, and its body piece
      select jsonb_object_agg(e.equip_slot, e.item_id) into v_got from public.player_equipment e where e.user_id = v_uid and e.slot = v_at and e.equip_slot <> 'ammo';
      if v_got is distinct from ((select jsonb_object_agg(l.equip_slot, l.item_id) from public.hr_start_kit_lines l
                                   where l.kit = 'practice' and l.worn and v_set = any(array[l.set_id] || coalesce(l.sets, '{}'::text[])))
                                 || (select jsonb_build_object(b.equip_slot, b.item_id) from public.hr_start_body b where b.set_id = v_set)) then
        raise exception 'VERIFY(a): the % hero wears %', v_set, v_got; end if;
      if v_set = 'javelin' and (v_got->>'weapon' is distinct from 'practice_javelin' or v_got->>'shield' is distinct from 'practice_shield') then
        raise exception 'VERIFY(a): the javelin hero wears %', v_got; end if;
      -- (b) CONSERVATION: one of each practice item, worn or in the bag, never both and never neither
      select string_agg(l.item_id, ', ') into v_bad from public.hr_start_kit_lines l
       where l.kit = 'practice'
         and coalesce((select sum(i.qty) from public.player_inventory i where i.user_id = v_uid and i.slot = v_at and i.item_id = l.item_id), 0)
             + (select count(*) from public.player_equipment e where e.user_id = v_uid and e.slot = v_at and e.item_id = l.item_id) <> l.qty;
      if v_bad is not null then raise exception 'VERIFY(b): the % hero holds another count than one of: %', v_set, v_bad; end if;
      -- (c) a javelin spends no shot: no arrow and no bolt, in the bag or loaded
      if v_set = 'javelin' and (exists (select 1 from public.player_inventory i where i.user_id = v_uid and i.slot = v_at and i.item_id in ('bronze_arrows', 'bronze_bolts'))
          or exists (select 1 from public.player_equipment e where e.user_id = v_uid and e.slot = v_at and e.equip_slot = 'ammo')) then
        raise exception 'VERIFY(c): the javelin hero was paid a shot it cannot use'; end if;
      v_n := v_n + 1;
    end loop;
    if v_n <> (select count(*) from public.hr_start_body) then raise exception 'VERIFY(a): % sets were made', v_n; end if;
    raise exception using errcode = 'HR967', message = 'javelin-start §4 complete - rolling back';
  exception when sqlstate 'HR967' then
    null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id in (c_a, c_b, c_c)) or exists (select 1 from public.player_state where user_id in (c_a, c_b, c_c)) then
    raise exception 'VERIFY(d): §4 LEAKED a probe row'; end if;
  if has_function_privilege('anon', 'public.hr_create_character__as(integer,text)', 'execute')
     or has_function_privilege('authenticated', 'public.hr_create_character__as(integer,text)', 'execute') then
    raise exception 'VERIFY(d): a client can reach the creation body'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice 'javelin-start: every set wears its own practice lines and the ones it shares; one of each practice item a hero; zero leak.';
end $check$;
