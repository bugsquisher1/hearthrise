-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1716-plain-over-rare.sql — A PLAIN ITEM REPLACES A WORN RARE OF THE SAME ITEM
--
-- STATUS: supabase/migration-notes/1716-plain-over-rare.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name. After 1074-setup-pieces.sql, 1079-one-town-work-cut.sql and 1490-hunt-equip-pieces.sql.
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-252 (a plain unit leaves the bag, a piece goes back to the account's free pieces).
-- NOT RESTATED: hr_apply is one patch deep and 166 KB; this is ONE line of its equip loop, and a restatement would collide with every lane that reads it.
--
-- WHY. The equip doors compared item NAMES. A worn Trait piece has its base's name, so plain Steel Boots over Rare Steel Boots read as "already worn": the
--   press answered ok and moved nothing (in a hunt: no_change), and a saved setup of the plain pair left the Rare on, then took the Rare into itself.
--   1072-piece-verbs.sql chose that on purpose, for setups that could only name a base. Since 1074 a setup names its piece by id, so a base named means the
--   plain unit. A Rare could only be freed for another hero by taking the slot off first.
-- WHAT. Three bodies, one line of rule each; no new verb, argument, table or grant.
--   hr_apply                the equip op's "already worn" holds only while a plain unit fills the slot. Over a piece of the same base the op runs as a swap to
--                           any other item: the requirement, one unit out of the bag under its row lock (insufficient_item with none), the piece freed, and its
--                           base never credited (1072's rule). The worn row keeps its name.
--   hr_hunt_equip           the same press in a hunt is a change. The landing (hr_hunt_carry_land) already frees the piece and credits nothing.
--   hr_hunt_preset_apply    a slot saved plain takes the bag's plain unit over a worn piece of that base. With no unit to spare the piece stays on: a setup
--                           never refuses, or strips a hero, over an item it is as good as wearing.
-- WHO ELSE NAMES A BASE. hr_company_wear_apply: its lines come from src/core/upgrade-pick.js, which takes a piece only when it is strictly better than the
--   worn base, so it never names the worn one (tests/piece-verbs-db.mjs PV-6).
-- EXPLOIT SURFACE. Nothing is minted: the units of a base a hero holds, bag plus slots, are the same before and after, and so are the account's pieces.
-- LOCKS: unchanged (the hero, the slot's row, the pieces, the bag row).
-- EDGE: none. CLIENT: either; src/shell/gear-gate.js huntSwapRefusal mirrors the hunt's rule.
-- REVERSIBLE: put the three lines back (§1 holds both texts).
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 THE SPLICES: each function pinned before and after, so another file's change is never overwritten blind ──
do $mig$
declare f record; r record; v_def text; v_md5 text;
begin
  for f in select * from (values
    ('public.hr_apply(uuid,integer,bigint,uuid,jsonb)', '45fa8d1ad37b678eb042484122bbf5de', '0dbd98d2b2e8441f760facf8df885cfa'),
    ('public.hr_hunt_equip(integer,jsonb,uuid)', '6ca4a55b3548de9594a685da9406ab8a', '982ad73c0bdf5e33270952071e4f9c03'),
    ('public.hr_hunt_preset_apply(integer,integer,uuid)', 'cc36f5c927c9532cafc12f1959c15a20', '4e6b8e47d25802c5f0b401f7da8dfef4')) q(sig, pre, post) loop
    select replace(pg_get_functiondef(p.oid), chr(13), ''), md5(replace(p.prosrc, chr(13), '')) into v_def, v_md5 from pg_proc p where p.oid = f.sig::regprocedure;
    continue when v_md5 = f.post;   -- a second apply changes nothing
    if v_md5 is distinct from f.pre then raise exception 'PLAIN-OVER-RARE: % is not the body this file edits (md5 %); re-derive', f.sig, v_md5; end if;
    for r in select * from (values
      ('public.hr_apply(uuid,integer,bigint,uuid,jsonb)',
       $o$            -- no-op; a worn piece whose base is named stays on (a setup that names its base keeps the piece)
            if v_cur is not null and v_cur = v_item then continue; end if;
$o$,
       $n$            -- no-op while a plain unit fills the slot. PLAIN-OVER-RARE (1716-plain-over-rare.sql): over a worn piece of that base it is a swap like any other
            if v_cur is not null and v_cur = v_item and (v_was.id is null or v_was.base is distinct from v_cur) then continue; end if;
$n$),
      ('public.hr_hunt_equip(integer,jsonb,uuid)',
       $o$    elsif (v_base->>v_k) is distinct from v_item then v_ops := v_ops || jsonb_build_object(v_k, v_item); end if;
$o$,
       $n$    -- PLAIN-OVER-RARE (1716-plain-over-rare.sql): and so is a plain unit over a worn piece of its own base (no line is on its way to this slot: refused above)
    elsif (v_base->>v_k) is distinct from v_item
          or exists (select 1 from public.trait_pieces t where t.user_id = v_uid and t.worn_slot = p_slot and t.worn_equip_slot = v_k and t.base = v_item) then
      v_ops := v_ops || jsonb_build_object(v_k, v_item); end if;
$n$),
      ('public.hr_hunt_preset_apply(integer,integer,uuid)',
       $o$  -- A missing item is refused BY NAME before anything moves (hr_apply re-proves it). A piece needs no bag stack.
$o$,
       $n$  -- PLAIN-OVER-RARE (1716-plain-over-rare.sql): a slot the setup saved plain, where a Trait piece of that same item is worn now: the bag's plain unit goes on,
  -- as any saved item does. With no unit to spare (the slots above take theirs first) the piece stays on: it is the item named, and no reason to refuse.
  select v_delta || coalesce(jsonb_object_agg(x.equip_slot, to_jsonb(x.item)), '{}'::jsonb) into v_delta
    from (select s.equip_slot, e.item_id as item, row_number() over (partition by e.item_id order by s.equip_slot) as n
            from public.hr_equip_slots s
            join public.player_equipment e on e.user_id = v_uid and e.slot = p_slot and e.equip_slot = s.equip_slot
            join public.trait_pieces tp on tp.user_id = v_uid and tp.worn_slot = p_slot and tp.worn_equip_slot = s.equip_slot and tp.base = e.item_id
           where jsonb_typeof(v_p.pieces->s.equip_slot) is distinct from 'string' and v_p.gear->>s.equip_slot = e.item_id) x
    join public.player_inventory pi on pi.user_id = v_uid and pi.slot = p_slot and pi.item_id = x.item
   where x.n + (select count(*) from jsonb_each(v_delta) d where d.value = to_jsonb(x.item)) <= pi.qty;
  -- A missing item is refused BY NAME before anything moves (hr_apply re-proves it). A piece needs no bag stack.
$n$)) q(sig, was, now) where q.sig = f.sig loop
      if (length(v_def) - length(replace(v_def, r.was, ''))) <> length(r.was) then
        raise exception 'PLAIN-OVER-RARE: % does not hold this line exactly once: %', f.sig, left(r.was, 80); end if;
      v_def := replace(v_def, r.was, r.now);
    end loop;
    execute v_def;
    select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = f.sig::regprocedure;
    if v_md5 is distinct from f.post then raise exception 'PLAIN-OVER-RARE: % came out as %, not the body reviewed', f.sig, v_md5; end if;
  end loop;
end $mig$;

-- ── §2 SELF-CHECK (CLAUDE.md §4), EXECUTED, every fixture rolled back ──
-- One hero wears a Rare of an item and holds one plain unit of it. (a) the equip op naming the item puts the plain unit on: the piece is free and still the
-- account's, the bag's unit is gone, nothing was credited; (b) named again it moves nothing; (c) with the piece on and no plain unit in the bag the op is refused
-- and the piece stays on; (d) a setup saved plain keeps the piece on with no unit in the bag; (e) with one, it takes the piece off.
do $chk$
declare
  v_u constant uuid := '000000c0-0000-4000-a000-000000170801'; c_item constant text := 'bronze_platebody';
  v jsonb; v_p uuid; v_n int;
begin
  begin
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    insert into auth.users (id) values (v_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (v_u, 'plain-over-rare probe') on conflict (user_id) do nothing;
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'plain-over-rare: hr_create_character refused: %', v - 'envelope'; end if;
    delete from public.player_inventory where user_id = v_u and slot = 0 and item_id = c_item;
    insert into public.player_equipment (user_id, slot, equip_slot, item_id) values (v_u, 0, 'body', c_item)
      on conflict (user_id, slot, equip_slot) do update set item_id = excluded.item_id;
    -- the setup under test, saved plain, and another one in use
    insert into public.player_hunt_presets (user_id, slot, preset, name, action_set, gear)
      select v_u, 0, 1, 'Plain', 0, jsonb_object_agg(e.equip_slot, e.item_id) from public.player_equipment e where e.user_id = v_u and e.slot = 0
      on conflict (user_id, slot, preset) do update set gear = excluded.gear, pieces = '{}'::jsonb;
    insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, kill_unit, at_ms, worn_slot, worn_equip_slot, worn_at)
      values (v_u, 0, c_item, 'body', 10, 'rare', '[{"id":"first_rank","rank":1}]'::jsonb, 'muster_barrows', 600, 3, gen_random_uuid(), 1, 1, 0, 'body', now()) returning id into v_p;
    -- (c)
    v := public.hr_apply(v_u, 0, (select version from public.player_state where user_id = v_u and slot = 0), gen_random_uuid(),
           jsonb_build_object('equip', jsonb_build_object('body', c_item), 'journal', jsonb_build_object('kind', 'equip', 'intent', 'probe')));
    if v->>'error' is distinct from 'insufficient_item' or (select worn_slot from public.trait_pieces where id = v_p) is distinct from 0 then
      raise exception 'plain-over-rare §2(c): no plain unit in the bag, and the op read %', left(v::text, 200); end if;
    -- (d)
    v := public.hr_hunt_preset_apply(0, 1, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' or v->'worn' ? 'body' or (select worn_slot from public.trait_pieces where id = v_p) is distinct from 0 then
      raise exception 'plain-over-rare §2(d): the setup with no plain unit read %', left(v::text, 200); end if;
    -- (e) the setup in use took the piece as its own (it is what is worn): saved plain again, with one plain unit in the bag
    update public.player_hunt_presets set pieces = '{}'::jsonb where user_id = v_u and slot = 0 and preset = 1;
    insert into public.player_inventory (user_id, slot, item_id, qty) values (v_u, 0, c_item, 1);
    v := public.hr_hunt_preset_apply(0, 1, gen_random_uuid());
    select coalesce(sum(qty), 0) into v_n from public.player_inventory where user_id = v_u and slot = 0 and item_id = c_item;
    if coalesce(v->>'ok', '') <> 'true' or v->'worn'->>'body' is distinct from c_item or (select worn_slot from public.trait_pieces where id = v_p) is not null or v_n <> 0 then
      raise exception 'plain-over-rare §2(e): the setup with a plain unit read %, the bag holds %', left(v::text, 200), v_n; end if;
    -- (a), (b)
    update public.trait_pieces set worn_slot = 0, worn_equip_slot = 'body', worn_at = now() where id = v_p;
    insert into public.player_inventory (user_id, slot, item_id, qty) values (v_u, 0, c_item, 1);
    for i in 1..2 loop
      v := public.hr_apply(v_u, 0, (select version from public.player_state where user_id = v_u and slot = 0), gen_random_uuid(),
             jsonb_build_object('equip', jsonb_build_object('body', c_item), 'journal', jsonb_build_object('kind', 'equip', 'intent', 'probe')));
      select coalesce(sum(qty), 0) into v_n from public.player_inventory where user_id = v_u and slot = 0 and item_id = c_item;
      if coalesce(v->>'ok', '') <> 'true' or v_n <> 0 or (select worn_slot from public.trait_pieces where id = v_p and user_id = v_u) is not null
         or (select item_id from public.player_equipment where user_id = v_u and slot = 0 and equip_slot = 'body') is distinct from c_item then
        raise exception 'plain-over-rare §2(%): the plain unit over the piece read %, the bag holds %', case i when 1 then 'a' else 'b' end, left(v::text, 200), v_n; end if;
    end loop;
    raise exception 'PLAIN-OVER-RARE-PROBE-ROLLBACK';
  exception when raise_exception then
    if sqlerrm <> 'PLAIN-OVER-RARE-PROBE-ROLLBACK' then raise; end if;
  end;
end $chk$;
