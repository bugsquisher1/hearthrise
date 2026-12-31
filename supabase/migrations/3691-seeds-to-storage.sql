-- ════════════════════════════════════════════════════════════════════════
-- 3691-seeds-to-storage.sql — SEEDS GO TO STORAGE, WHERE EVERY HERO PLANTS FROM.
--   (a player, 2026-12-30: seeds bought with one hero could not be planted with another; Tyler answered that it would be fixed)
--
-- STATUS: supabase/migration-notes/3691-seeds-to-storage.sql.json. PRE-EA SECURITY LIST: 13-security-list.md S-473.
-- ORDER: its name, after 3642-work-quests.sql and 3690-salvage.sql. One transaction by the apply tool; never begin/commit here. EDGE: none. CLIENT: either.
--
-- WHY. The field is the account's (2026-12-14-shared-farm.sql) and a plant takes its seed from the hero's own bag, then Storage. A seed bought at the
--   Shop, given at the start or paid by the Farm quest went to ONE hero's bag, so the other heroes had no seed, and Tend the Field bought more.
-- WHAT. (1) hr_room_split, the one rule for where goods land (the Shop, a buy-back, a replant's and a tend's bought seed, caches, chests), puts a seed in
--   Storage while Storage has a place for it, else in the bag as before. (2) A new account's first seeds start in Storage. (3) hr_quest_claim pays seeds
--   there. (4) ONCE: the unlocked seeds already in bags go to their account's Storage, as 1971-bag-supplies-to-storage.sql did for food and drink.
-- LOCKS: hr_room_split takes Storage's key where it always could, after the hero and before the purse; a tend and a replant hold it already. (4) takes an
--   account's heroes in slot order, then its Storage key, held to the commit. EXPLOIT SURFACE: where an item lands, inside one account. No new verb,
--   argument, price or grant; hr_is_seed is granted to no role. The day's item limit counts Storage's part as it did (hr_storage_land).
-- REVERSIBLE: restate the three bodies the pins name. A seed is one Withdraw away, and its bank_deposit row says which hero held it.
-- ════════════════════════════════════════════════════════════════════════

-- splices: public.hr_room_split(uuid,integer,jsonb,integer)
-- splices: public.hr_create_character__as(integer,text)
-- splices: public.hr_quest_claim(integer,text)

create or replace function public.hr_is_seed(p_item text)
returns boolean language sql stable set search_path = public, pg_catalog as $fn$
  -- SEED-HOME (3691-seeds-to-storage.sql): an item a crop is planted from
  select exists (select 1 from public.hr_crops c where c.seed_item = p_item)
$fn$;
revoke all on function public.hr_is_seed(text) from public, anon, authenticated, service_role;

-- ── THE SPLICES: each function pinned before and after, so another file's change is never overwritten blind ──
do $mig$
declare v_def text; v_md5 text; f record; e record;
begin
  for f in select * from (values
    ('public.hr_room_split(uuid,integer,jsonb,integer)', 'hr_room_split', '4876bd5830a83197b07982d17800ba1c', '188c7b0c458e3cf126750ad2258d8890'),
    ('public.hr_create_character__as(integer,text)', 'hr_create_character__as', '90ad52a9017f3e316eb47c18233c812a', 'b7479e039d77e1c2d71f587f5ee9c004'),
    ('public.hr_quest_claim(integer,text)', 'hr_quest_claim', '66a57ad57024c6499c84bf96d182c0c8', 'ec54db290854470b66479aa08da366ac')) x(sig, fn, was, want) loop
    v_md5 := (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = f.sig::regprocedure);
    continue when v_md5 = f.want;   -- a second apply changes nothing
    if v_md5 is distinct from f.was then raise exception 'SEED-HOME: % is not the body this file edits (md5 %); re-derive', f.sig, v_md5; end if;
    v_def := replace(pg_get_functiondef(f.sig::regprocedure), chr(13), '');
    for e in select * from (values
    (1, 'hr_room_split', $was$declare v_new text[]; v_cap int; v_stacks int; v_free int; v_over text[]; v_used int;
begin
$was$, $now$declare v_new text[]; v_cap int; v_stacks int; v_free int; v_over text[]; v_used int; v_seeds text[]; v_home jsonb := '{}'::jsonb; v_kinds int := 0;
begin
  -- SEED-HOME (3691-seeds-to-storage.sql): a seed is the account's, as the field is. It goes to Storage while Storage has a place for it, and only
  -- then to the bag; the rest of p_items is split as before, in the room that leaves.
  v_seeds := array(select t.key from jsonb_each_text(coalesce(p_items, '{}'::jsonb)) t where t.value::bigint > 0 and public.hr_is_seed(t.key));
  if cardinality(v_seeds) > 0 then
    perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || p_user::text, 0));   -- Storage's key, in its one place
    v_new := array(select s.item from unnest(v_seeds) s(item)
                    where not exists (select 1 from public.account_bank b where b.user_id = p_user and b.item_id = s.item)
                      and not exists (select 1 from public.market_listings l where l.user_id = p_user and l.item_id = s.item) order by s.item collate "C");
    v_free := greatest(0, public.hr_storage_room_cap(p_user) - public.hr_storage_room_used(p_user));
    v_kinds := least(v_free, cardinality(v_new));
    v_home := (select coalesce(jsonb_object_agg(s.item, p_items->s.item), '{}'::jsonb) from unnest(v_seeds) s(item) where not s.item = any (v_new[v_free + 1 : ]));
    p_items := p_items - array(select jsonb_object_keys(v_home));
  end if;
$now$),
    (2, 'hr_room_split', $was$jsonb_build_object('bag', coalesce(p_items, '{}'::jsonb), 'storage', '{}'::jsonb); end if;$was$, $now$jsonb_build_object('bag', coalesce(p_items, '{}'::jsonb), 'storage', v_home); end if;$now$),
    (3, 'hr_room_split', $was$jsonb_build_object('bag', p_items, 'storage', '{}'::jsonb); end if;$was$, $now$jsonb_build_object('bag', p_items, 'storage', v_home); end if;$now$),
    (4, 'hr_room_split', $was$  v_used := public.hr_storage_room_used(p_user);$was$, $now$  v_used := public.hr_storage_room_used(p_user) + v_kinds;$now$),
    (5, 'hr_room_split', $was$'storage', (select jsonb_object_agg(x.item, p_items->x.item) from unnest(v_over) x(item)));$was$, $now$'storage', v_home || (select jsonb_object_agg(x.item, p_items->x.item) from unnest(v_over) x(item)));$now$),
    (6, 'hr_create_character__as', $was$      select v_uid, v_slot, l.item_id, l.qty from public.hr_start_kit_lines l where l.kit = 'account';
$was$, $now$      select v_uid, v_slot, l.item_id, l.qty from public.hr_start_kit_lines l where l.kit = 'account' and not public.hr_is_seed(l.item_id);
    -- SEED-HOME (3691-seeds-to-storage.sql): the account's first seeds start in Storage, where every hero plants from
    insert into public.account_bank as b (user_id, item_id, qty, updated_at)
      select v_uid, l.item_id, l.qty, now() from public.hr_start_kit_lines l where l.kit = 'account' and public.hr_is_seed(l.item_id)
      on conflict (user_id, item_id) do update set qty = b.qty + excluded.qty, updated_at = now();
$now$),
    (7, 'hr_quest_claim', $was$      v_bag := not v_g.slot = any (v_away)
$was$, $now$      -- SEED-HOME (3691-seeds-to-storage.sql): so do seeds, which every hero plants from there, while Storage has a place for them
      v_bag := not v_g.slot = any (v_away)
        and not (public.hr_is_seed(v_g.item_id) and public.hr_storage_room_fits(v_uid, v_g.item_id))
$now$)) y(n, fn, was, now) where y.fn = f.fn order by y.n loop
      if length(v_def) - length(replace(v_def, e.was, '')) <> length(e.was) then raise exception 'SEED-HOME: % does not hold edit % exactly once', f.sig, e.n; end if;
      v_def := replace(v_def, e.was, e.now);
    end loop;
    execute v_def;
    v_md5 := (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = f.sig::regprocedure);
    if v_md5 is distinct from f.want then raise exception 'SEED-HOME: % came out as %, not the body reviewed', f.sig, v_md5; end if;
  end loop;
end $mig$;

-- ── ONCE: THE SEEDS ALREADY IN BAGS (1971's own steps). A locked stack stays, and a new kind Storage has no room for ──
do $move$
declare v_u record; v_r record; v_moved int := 0; v_left int := 0; v_was numeric; v_is numeric;
begin
  if coalesce(obj_description('public.hr_is_seed(text)'::regprocedure, 'pg_proc'), '') like '%the move ran%' then
    raise notice '3691: already ran, nothing moved'; return; end if;
  for v_u in select distinct i.user_id from public.player_inventory i where i.qty > 0 and public.hr_is_seed(i.item_id) order by i.user_id loop
    for v_r in select ps.slot from public.player_state ps where ps.user_id = v_u.user_id order by ps.slot loop
      perform public.hr_hunt_lock(v_u.user_id, v_r.slot);
    end loop;
    perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_u.user_id::text, 0));
    v_was := (select coalesce(sum(x.qty), 0) from (select i.qty from public.player_inventory i where i.user_id = v_u.user_id
                                                   union all select a.qty from public.account_bank a where a.user_id = v_u.user_id) x);
    for v_r in select i.slot, i.item_id, i.qty from public.player_inventory i
                where i.user_id = v_u.user_id and i.qty > 0 and public.hr_is_seed(i.item_id)
                  and not public.hr_item_locked(i.user_id, i.slot, i.item_id) order by i.slot, i.item_id loop
      if public.hr_bank_move_stack(v_u.user_id, v_r.slot, v_r.item_id, v_r.qty, 'deposit', 0) is null then v_moved := v_moved + 1;
      else v_left := v_left + 1; end if;
    end loop;
    v_is := (select coalesce(sum(x.qty), 0) from (select i.qty from public.player_inventory i where i.user_id = v_u.user_id
                                                  union all select a.qty from public.account_bank a where a.user_id = v_u.user_id) x);
    if v_is is distinct from v_was then raise exception '3691: an account held % items and holds % after the move', v_was, v_is; end if;
  end loop;
  comment on function public.hr_is_seed(text) is '3691-seeds-to-storage.sql: an item a crop is planted from. The seeds already in bags went to Storage once: the move ran.';
  raise notice '3691: % stacks of seeds moved to Storage, % left in bags for want of room', v_moved, v_left;
end $move$;

-- ── §4 SELF-CHECK, executed and rolled back: a new account's seeds, a Shop purchase another hero plants, Storage full, and both full ──
do $chk$
declare v_u uuid := gen_random_uuid(); v jsonb; v_kit bigint; v_n int; v_cap int;
  v_was text := coalesce(current_setting('request.jwt.claim.sub', true), '');
begin
  begin
    insert into auth.users (id) values (v_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (v_u, '3691 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    v := public.hr_create_character(0);
    if v->>'ok' is distinct from 'true' then raise exception 'CHECK: hr_create_character answered %', left(v::text, 300); end if;
    v_kit := (select sum(l.qty) from public.hr_start_kit_lines l where l.kit = 'account' and l.item_id = 'turnip_seed');
    if (select b.qty from public.account_bank b where b.user_id = v_u and b.item_id = 'turnip_seed') is distinct from v_kit
       or exists (select 1 from public.player_inventory i where i.user_id = v_u and public.hr_is_seed(i.item_id)) then
      raise exception 'CHECK: a new account''s seeds are not in Storage'; end if;
    -- a purchase lands beside them, once, and the bag has none
    v := public.hr_apply(v_u, 0, (select s.version from public.player_state s where s.user_id = v_u and s.slot = 0), gen_random_uuid(),
           jsonb_build_object('gold', 0, 'items', jsonb_build_object('turnip_seed', 5), 'journal', jsonb_build_object('kind', 'shop', 'intent', 'shop_buy:chk:5')));
    if v->>'ok' is distinct from 'true' or v->'stored' is distinct from jsonb_build_object('turnip_seed', 5)
       or (select b.qty from public.account_bank b where b.user_id = v_u and b.item_id = 'turnip_seed') is distinct from v_kit + 5
       or exists (select 1 from public.player_inventory i where i.user_id = v_u and i.item_id = 'turnip_seed') then
      raise exception 'CHECK: a purchase answered %', left(v::text, 300); end if;
    -- a second hero plants one of them
    insert into public.player_state (user_id, slot) values (v_u, 1) on conflict do nothing;
    v := public.hr_farm_plant(1, 0, 'turnip', gen_random_uuid());
    if v->>'ok' is distinct from 'true' or (select b.qty from public.account_bank b where b.user_id = v_u and b.item_id = 'turnip_seed') is distinct from v_kit + 4 then
      raise exception 'CHECK: another hero''s plant answered %', left(v::text, 300); end if;
    -- Storage full: a kind it holds still lands there, a new kind goes to the bag, and with the bag full too neither
    v_cap := public.hr_storage_room_cap(v_u);
    insert into public.account_bank (user_id, item_id, qty) select v_u, i.item_id, 1 from public.hr_items i
      where not public.hr_is_seed(i.item_id) and not exists (select 1 from public.hr_chest_keys k where k.item_id = i.item_id)
      order by i.item_id limit greatest(0, v_cap - public.hr_storage_room_used(v_u));
    v := public.hr_room_split(v_u, 0, '{"turnip_seed": 2, "carrot_seed": 3}'::jsonb, 0);
    if v is distinct from '{"bag": {"carrot_seed": 3}, "storage": {"turnip_seed": 2}}'::jsonb then raise exception 'CHECK: with Storage full the split is %', v; end if;
    v_n := (select count(*) from public.player_inventory i where i.user_id = v_u and i.slot = 0);
    update public.player_state set bank_cap = v_n where user_id = v_u and slot = 0;
    if public.hr_room_split(v_u, 0, '{"carrot_seed": 3}'::jsonb, 0) is not null then raise exception 'CHECK: a new kind of seed landed with the bag and Storage full'; end if;
    raise exception 'ROLLBACK-OK';
  exception when others then
    if sqlerrm <> 'ROLLBACK-OK' then raise; end if;
  end;
  perform set_config('request.jwt.claim.sub', v_was, true);
  perform public.hr_assert_grant_hygiene(true);
end $chk$;
