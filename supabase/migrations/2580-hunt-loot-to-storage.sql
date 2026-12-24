-- ════════════════════════════════════════════════════════════════════════
-- 2580-hunt-loot-to-storage.sql — A HUNT'S LOOT THAT DOESN'T FIT THE BAG GOES TO STORAGE; THE HUNT ENDS ONLY WHEN BOTH ARE FULL.
--   (full playthrough 2026-12-24, finding 1: overnight at Level 32 the healer's bag filled after 57 minutes, the healer walked home and the rest
--   hunted on until one died; a Level 60 night ended after 3 h 55 of 7 for the same reason)
--
-- STATUS: supabase/migration-notes/2580-hunt-loot-to-storage.sql.json. PRE-EA SECURITY LIST: 13-security-list.md S-345.
-- ORDER: after 2346 (hr_apply's body here is 2346's). One transaction by the apply tool; never begin/commit here. EDGE: none. CLIENT: after it.
--
-- WHAT. (1) the settle's read hands the engine the bag's room and Storage's together (hr_hunt_room_of), so it ends a hunt bag_full only when neither
--   has a space (src/core/member.js addItem, unchanged). A kind Storage already holds has its place there and takes no space, so the hunt ends at the
--   same instant however its windows are cut. (2) hr_apply lets a hunt window's loot past the bag's size, never past the bag and all of Storage
--   together. (3) hr_hunt_loot_home, the last step of a member's half: the kinds over the bag's size that this hunt picked up go to Storage, one
--   journal row, and the hunt's tally keeps them (`stored`). (4) a full bag starts a hunt while Storage has room.
-- NEVER DOUBLED: a stack leaves the bag and enters Storage in one transaction under the hero's own key and Storage's; a window sent again is answered
--   by hr_apply's key before any of this runs. NEVER LOST: with Storage full or its key busy the stack stays in the bag, over its size, and the next
--   settle moves it. Two heroes who counted the same last space both keep their loot: the second one's stays in its bag, and its next read says no room.
-- LOCKS: Storage's key is TRIED, never waited for: a settle already holds its heroes and purses (hr_hunt_supplies_home's rule).
-- EXPLOIT SURFACE: no client call and no client value. What moves is the server's own bag row, whole, of a kind the hunt's own tally says it picked up
--   at least that many of. A locked item and a supply the hunt carries stay.
-- COST: nothing on a hunt whose bag has room but Storage's count in the member's read; with a full bag, one journal row a settle that picked up something new.
-- LOCKED: a kind the player locked never leaves the bag, so its drops can hold a bag past its size with Storage empty; nothing is gained by it.
-- REVERSIBLE: restate the five bodies the pins name; the column can stay.
-- ════════════════════════════════════════════════════════════════════════

-- splices: public.hr_apply(uuid,integer,bigint,uuid,jsonb)
-- splices: public.hr_hunt_apply_member(uuid,uuid,integer,uuid,uuid,jsonb,jsonb,jsonb)
-- splices: public.hr_hunt_instance_read(uuid,integer)
-- splices: public.hr_hunt_enter_check(uuid,integer,text,jsonb,integer,integer,boolean)
-- splices: public.hr_hunt_view(uuid)

alter table public.hunt_session_tally add column if not exists stored jsonb not null default '{}'::jsonb check (jsonb_typeof(stored) = 'object');
comment on column public.hunt_session_tally.stored is 'HUNT-ROOM (2580): the loot this hunt sent to Storage, the bag having no space: { item: qty }.';

create or replace function public.hr_hunt_room_of(p_session uuid, p_user uuid, p_state jsonb)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare
  v_slot int; v_loot jsonb; v_free int; v_home jsonb; v_out int;
  v_bag jsonb := coalesce(p_state->'inventory', '{}'::jsonb); v_cap int := (p_state->'state'->>'bank_cap')::int;
begin
  -- HUNT-ROOM (2580-hunt-loot-to-storage.sql): THE ROOM A HUNT'S LOOT HAS, for the engine alone (src/core/member.js counts the inventory for its room and
  -- reads it for nothing else): `state.bank_cap` is the bag's size and Storage's free spaces. A kind Storage holds has a place there already, so it
  -- takes no space: one the bag doesn't hold stands in `inventory` as 1 with a space of its own, and one this hunt picked up that hr_hunt_loot_home
  -- may send home gives its space back. A kind the player locked, or a supply the hunt carries, stays in the bag and is counted there.
  -- A bag 80 kinds short of full (the supplies, at most 20, come home to it too) can't fill in one window (a ground drops at most 42) and is not read further.
  if v_cap is null or (select count(*) from jsonb_object_keys(v_bag)) + 80 <= v_cap then return p_state; end if;
  select h.slot, t.loot into v_slot, v_loot from public.hunt_sessions h left join public.hunt_session_tally t on t.session_id = h.id where h.id = p_session;
  v_free := greatest(0, public.hr_storage_room_cap(p_user) - public.hr_storage_room_used(p_user));
  select coalesce(jsonb_object_agg(k.item_id, 1) filter (where not v_bag ? k.item_id), '{}'::jsonb),
         count(*) filter (where not v_bag ? k.item_id or coalesce((v_loot->>k.item_id)::numeric, 0) >= (v_bag->>k.item_id)::numeric)
    into v_home, v_out
    from (select a.item_id from public.account_bank a where a.user_id = p_user
          union select l.item_id from public.market_listings l where l.user_id = p_user) k
   where not exists (select 1 from public.hunt_bag b where b.session_id = p_session and b.item_id = k.item_id and b.qty_left > 0)
     and not public.hr_item_locked(p_user, v_slot, k.item_id);
  if v_free + v_out = 0 then return p_state; end if;
  return p_state || jsonb_build_object('state', (p_state->'state') || jsonb_build_object('bank_cap', v_cap + v_free + v_out), 'inventory', v_home || v_bag);
end $fn$;
revoke all on function public.hr_hunt_room_of(uuid, uuid, jsonb) from public, anon, authenticated, service_role;

create or replace function public.hr_hunt_loot_home(p_user uuid, p_slot int, p_session uuid)
returns jsonb language plpgsql set search_path = public, pg_catalog as $fn$
declare v_over int; v_room int; v_r record; v_moved jsonb := '{}'::jsonb; v_n bigint := 0;
begin
  -- HUNT-ROOM (2580-hunt-loot-to-storage.sql): THE BAG'S OVERFLOW GOES HOME. The caller is a settle that holds the hero (hr_hunt_lock). The bag is
  -- counted as the engine counts it: its kinds, and the supplies the hunt still carries, which come home to it (src/core/member.js roomLeft).
  select (select count(*) from (select i.item_id from public.player_inventory i where i.user_id = p_user and i.slot = p_slot
                                union
                                select b.item_id from public.hunt_bag b where b.session_id = p_session and b.qty_left > 0) k) - s.bank_cap
    into v_over from public.player_state s where s.user_id = p_user and s.slot = p_slot;
  if coalesce(v_over, 0) <= 0 then return null; end if;
  if not pg_try_advisory_xact_lock(hashtextextended('hr:depot:' || p_user::text, 0)) then return null; end if;   -- busy: the next settle's
  v_room := public.hr_storage_room_cap(p_user) - public.hr_storage_room_used(p_user);
  -- Only what this hunt picked up. The kinds Storage has a place for go first, so its room lasts longest, and what the hunt may sell to pay for
  -- supplies goes last.
  for v_r in
    select i.item_id, i.qty,
           exists (select 1 from public.account_bank a where a.user_id = p_user and a.item_id = i.item_id)
             or exists (select 1 from public.market_listings l where l.user_id = p_user and l.item_id = i.item_id) as held
      from public.hunt_session_tally t
      join public.player_inventory i on i.user_id = p_user and i.slot = p_slot
     where t.session_id = p_session and i.qty > 0 and coalesce((t.loot->>i.item_id)::numeric, 0) >= i.qty
       and not exists (select 1 from public.hunt_bag b where b.session_id = p_session and b.item_id = i.item_id and b.qty_left > 0)
       and not public.hr_item_locked(p_user, p_slot, i.item_id)
     order by 3 desc, exists (select 1 from public.hr_hunt_cover_items c where c.item_id = i.item_id), i.item_id collate "C"
  loop
    exit when v_over <= 0;
    if not v_r.held then
      continue when v_room <= 0;
      v_room := v_room - 1;
    end if;
    delete from public.player_inventory where user_id = p_user and slot = p_slot and item_id = v_r.item_id;
    v_moved := v_moved || jsonb_build_object(v_r.item_id, v_r.qty);
    v_n := v_n + v_r.qty;
    v_over := v_over - 1;
  end loop;
  if v_n = 0 then return null; end if;
  perform public.hr_storage_put(p_user, v_moved);
  -- a move, not a gain: the day's item limit counted these when they landed in the bag, so qty_in stays empty
  insert into public.player_ledger (user_id, slot, kind, intent, qty, meta)
    values (p_user, p_slot, 'bank', 'hunt_to_storage', -v_n,
            jsonb_build_object('dir', 'deposit', 'depot', 'account', 'items', v_moved, 'session', p_session));
  update public.hunt_session_tally t set stored = public.hr_jsonb_add(t.stored, v_moved) where t.session_id = p_session;
  return v_moved;
end $fn$;
revoke all on function public.hr_hunt_loot_home(uuid, int, uuid) from public, anon, authenticated, service_role;

-- ── THE SPLICES: each function pinned before and after, so another file's change is never overwritten blind ──
do $mig$
declare
  v_sig constant text := 'public.hr_apply(uuid,integer,bigint,uuid,jsonb)';
  v_def text := replace(pg_get_functiondef(v_sig::regprocedure), chr(13), '');
  v_md5 text := (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = v_sig::regprocedure);
  e record;
begin
  if v_md5 = '7e92f2a3537dc7f313a58182b042006d' then return; end if;   -- a second apply changes nothing
  if v_md5 is distinct from 'bd9da6aa99f735445f88205a013b01e0' then raise exception 'HUNT-ROOM: % is not the body this file edits (md5 %); re-derive', v_sig, v_md5; end if;
  for e in select * from (values
    (1, $was$      -- hunt bag_full (src/core/member.js), so an honest settle never meets this refusal.
      if v_stacks > v_st.bank_cap and v_stacks > v_stacks_before then
$was$, $now$      -- hunt bag_full (src/core/member.js), so an honest settle never meets this refusal.
      -- HUNT-ROOM (2580-hunt-loot-to-storage.sql): a hunt's loot lands here first, up to the bag and all of Storage together, and what the bag has no
      -- space for goes to Storage at the end of the same settle (hr_hunt_loot_home). Every other delta stops at the cap.
      if v_stacks > v_st.bank_cap and v_stacks > v_stacks_before
         and (coalesce(current_setting('hr.hunt_session', true), '') = '' or v_stacks > v_st.bank_cap + public.hr_storage_room_cap(v_uid)) then
$now$),
    (2, $was$                  else public.hr_state_of(v_uid, v_slot) end;
    -- What the wallet ACTUALLY paid$was$, $now$                  else public.hr_state_of(v_uid, v_slot) end;
    -- HUNT-ROOM (2580-hunt-loot-to-storage.sql): this hunt window left the bag full or close to it (the hunt's own supplies, at most 20 kinds, come
    -- home to it too); hr_hunt_apply_member then asks what has to go to Storage
    if v_stacks + 20 > v_st.bank_cap and coalesce(current_setting('hr.hunt_session', true), '') <> '' then
      v_out := v_out || jsonb_build_object('bag_near', v_stacks); end if;
    -- What the wallet ACTUALLY paid$now$)) x(n, was, now) order by n loop
    if length(v_def) - length(replace(v_def, e.was, '')) <> length(e.was) then raise exception 'HUNT-ROOM: % does not hold edit % exactly once', v_sig, e.n; end if;
    v_def := replace(v_def, e.was, e.now);
  end loop;
  execute v_def;
  select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = v_sig::regprocedure;
  if v_md5 is distinct from '7e92f2a3537dc7f313a58182b042006d' then raise exception 'HUNT-ROOM: % came out as %, not the body reviewed', v_sig, v_md5; end if;
end $mig$;

do $mig$
declare
  v_sig constant text := 'public.hr_hunt_apply_member(uuid,uuid,integer,uuid,uuid,jsonb,jsonb,jsonb)';
  v_def text := replace(pg_get_functiondef(v_sig::regprocedure), chr(13), '');
  v_md5 text := (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = v_sig::regprocedure);
  e record;
begin
  if v_md5 = '2a2427cf5bc77633060f2cfaea86c4fe' then return; end if;   -- a second apply changes nothing
  if v_md5 is distinct from 'cdcc3e1bc33085b1e4a0ecbfafb7361c' then raise exception 'HUNT-ROOM: % is not the body this file edits (md5 %); re-derive', v_sig, v_md5; end if;
  for e in select * from (values
    (1, $was$  -- The debited (blessed) loss of the death travels back with the answer.
$was$, $now$  -- HUNT-ROOM (2580-hunt-loot-to-storage.sql): what this window left over the bag's size goes to Storage, last: after the sale to cover a charge,
  -- the pickup filter and the tally, which all read the bag. An ended hunt asks once more, its supplies having come home.
  if v_a ? 'bag_near' or v_h->>'ended' is not null then perform public.hr_hunt_loot_home(p_user, p_slot, p_session); end if;
  -- The debited (blessed) loss of the death travels back with the answer.
$now$)) x(n, was, now) order by n loop
    if length(v_def) - length(replace(v_def, e.was, '')) <> length(e.was) then raise exception 'HUNT-ROOM: % does not hold edit % exactly once', v_sig, e.n; end if;
    v_def := replace(v_def, e.was, e.now);
  end loop;
  execute v_def;
  select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = v_sig::regprocedure;
  if v_md5 is distinct from '2a2427cf5bc77633060f2cfaea86c4fe' then raise exception 'HUNT-ROOM: % came out as %, not the body reviewed', v_sig, v_md5; end if;
end $mig$;

do $mig$
declare
  v_sig constant text := 'public.hr_hunt_instance_read(uuid,integer)';
  v_def text := replace(pg_get_functiondef(v_sig::regprocedure), chr(13), '');
  v_md5 text := (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = v_sig::regprocedure);
  e record;
begin
  if v_md5 = '57a679af446aae98db62b5d0525f1aae' then return; end if;   -- a second apply changes nothing
  if v_md5 is distinct from 'fe2a0cc8c6278866f8e4971ced09fa73' then raise exception 'HUNT-ROOM: % is not the body this file edits (md5 %); re-derive', v_sig, v_md5; end if;
  for e in select * from (values
    (1, $was$                 'state', public.hr_hunt_member_state(h.user_id, h.slot))
$was$, $now$                 -- HUNT-ROOM (2580-hunt-loot-to-storage.sql): with Storage's room beside the bag's (hr_hunt_room_of)
                 'state', public.hr_hunt_room_of(h.id, h.user_id, public.hr_hunt_member_state(h.user_id, h.slot)))
$now$)) x(n, was, now) order by n loop
    if length(v_def) - length(replace(v_def, e.was, '')) <> length(e.was) then raise exception 'HUNT-ROOM: % does not hold edit % exactly once', v_sig, e.n; end if;
    v_def := replace(v_def, e.was, e.now);
  end loop;
  execute v_def;
  select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = v_sig::regprocedure;
  if v_md5 is distinct from '57a679af446aae98db62b5d0525f1aae' then raise exception 'HUNT-ROOM: % came out as %, not the body reviewed', v_sig, v_md5; end if;
end $mig$;

do $mig$
declare
  v_sig constant text := 'public.hr_hunt_enter_check(uuid,integer,text,jsonb,integer,integer,boolean)';
  v_def text := replace(pg_get_functiondef(v_sig::regprocedure), chr(13), '');
  v_md5 text := (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = v_sig::regprocedure);
  e record;
begin
  if v_md5 = 'a4197263ea09c79b176ca7b4c8570bf5' then return; end if;   -- a second apply changes nothing
  if v_md5 is distinct from 'e15ee0c67b6dcc04ed23040f5f194b67' then raise exception 'HUNT-ROOM: % is not the body this file edits (md5 %); re-derive', v_sig, v_md5; end if;
  for e in select * from (values
    (1, $was$  -- the pack carries off whole take no space: they leave the bag at this same start.
$was$, $now$  -- the pack carries off whole take no space: they leave the bag at this same start.
  -- HUNT-ROOM (2580-hunt-loot-to-storage.sql): refused only with Storage full too, where the loot would go.
$now$),
    (2, $was$>= v_st.bank_cap
     and not (v_ground and$was$, $now$>= v_st.bank_cap
     and public.hr_storage_room_used(p_uid) >= public.hr_storage_room_cap(p_uid)
     and not (v_ground and$now$)) x(n, was, now) order by n loop
    if length(v_def) - length(replace(v_def, e.was, '')) <> length(e.was) then raise exception 'HUNT-ROOM: % does not hold edit % exactly once', v_sig, e.n; end if;
    v_def := replace(v_def, e.was, e.now);
  end loop;
  execute v_def;
  select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = v_sig::regprocedure;
  if v_md5 is distinct from 'a4197263ea09c79b176ca7b4c8570bf5' then raise exception 'HUNT-ROOM: % came out as %, not the body reviewed', v_sig, v_md5; end if;
end $mig$;

do $mig$
declare
  v_sig constant text := 'public.hr_hunt_view(uuid)';
  v_def text := replace(pg_get_functiondef(v_sig::regprocedure), chr(13), '');
  v_md5 text := (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = v_sig::regprocedure);
  e record;
begin
  if v_md5 = '917cd01346207e9e07f489e9bf19d6f7' then return; end if;   -- a second apply changes nothing
  if v_md5 is distinct from 'd928faad5b2069752957f2b01d654148' then raise exception 'HUNT-ROOM: % is not the body this file edits (md5 %); re-derive', v_sig, v_md5; end if;
  for e in select * from (values
    (1, $was$                       || case when coalesce(t.xp_event, 0) > 0 then$was$, $now$                       -- HUNT-ROOM (2580-hunt-loot-to-storage.sql): the loot that went to Storage, the bag having no space (no key when none)
                       || case when t.stored = '{}'::jsonb then '{}'::jsonb else jsonb_build_object('stored', t.stored) end
                       || case when coalesce(t.xp_event, 0) > 0 then$now$)) x(n, was, now) order by n loop
    if length(v_def) - length(replace(v_def, e.was, '')) <> length(e.was) then raise exception 'HUNT-ROOM: % does not hold edit % exactly once', v_sig, e.n; end if;
    v_def := replace(v_def, e.was, e.now);
  end loop;
  execute v_def;
  select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = v_sig::regprocedure;
  if v_md5 is distinct from '917cd01346207e9e07f489e9bf19d6f7' then raise exception 'HUNT-ROOM: % came out as %, not the body reviewed', v_sig, v_md5; end if;
end $mig$;

-- ── §4 SELF-CHECK, executed and rolled back: a bag of one, Storage with one space ──
do $chk$
declare v_u uuid := gen_random_uuid(); v_s uuid; v_inst uuid := gen_random_uuid(); v jsonb; v_g text; v_i text[]; v_cap int; v_n int;
  v_was text := coalesce(current_setting('request.jwt.claim.sub', true), '');
begin
  begin
    v_i := array(select i.item_id from public.hr_items i where not exists (select 1 from public.hr_chest_keys k where k.item_id = i.item_id)
                    and not exists (select 1 from public.hr_hunt_cover_items c where c.item_id = i.item_id)
                    and not exists (select 1 from public.hr_hearthfind_items h where h.item_id = i.item_id) order by i.item_id collate "C" limit 3);
    select g.hunt_id into v_g from public.hr_hunt_grounds g order by g.hunt_id limit 1;
    insert into auth.users (id) values (v_u);
    insert into public.player_state (user_id, slot, bank_cap) values (v_u, 0, 1);
    insert into public.player_inventory (user_id, slot, item_id, qty) values (v_u, 0, v_i[1], 5);
    v_cap := public.hr_storage_room_cap(v_u);
    insert into public.account_bank (user_id, item_id, qty) select v_u, i.item_id, 1 from public.hr_items i where i.item_id <> all (v_i) order by i.item_id limit v_cap - 1;
    insert into public.hunt_instances (id, hunt_id, kind, settled_to, next_swing_at) values (v_inst, v_g, 'solo', now(), now());
    insert into public.hunt_sessions (user_id, slot, hunt_id, instance_id, entered_at, hunt_from, settled_to, next_swing_at)
      values (v_u, 0, v_g, v_inst, now(), now(), now(), now()) returning id into v_s;
    insert into public.hunt_session_tally (session_id, user_id, slot, loot) values (v_s, v_u, 0, jsonb_build_object(v_i[2], 3, v_i[3], 4))
      on conflict (session_id) do update set loot = excluded.loot;
    v := public.hr_hunt_room_of(v_s, v_u, public.hr_hunt_member_state(v_u, 0));
    if (v #>> '{state,bank_cap}')::int - (select count(*) from jsonb_object_keys(v->'inventory')) is distinct from 1 or (v #>> array['inventory', v_i[1]]) is distinct from '5' then
      raise exception 'CHECK: a full bag of 1 beside one space in Storage reads as % spaces and % kinds (want one space)', v #>> '{state,bank_cap}', (select count(*) from jsonb_object_keys(v->'inventory')); end if;
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    -- a hunt window lands both new kinds; the same delta off a hunt is refused
    v := public.hr_apply(v_u, 0, (select s.version from public.player_state s where s.user_id = v_u and s.slot = 0), gen_random_uuid(),
           jsonb_build_object('items', jsonb_build_object(v_i[2], 3, v_i[3], 4), 'journal', jsonb_build_object('kind', 'admin', 'intent', 'chk')));
    if v->>'error' is distinct from 'bank_full' then raise exception 'CHECK: off a hunt a delta past the bag answered % (want bank_full)', left(v::text, 300); end if;
    perform set_config('hr.hunt_session', v_s::text, true);
    v := public.hr_apply(v_u, 0, (select s.version from public.player_state s where s.user_id = v_u and s.slot = 0), gen_random_uuid(),
           jsonb_build_object('items', jsonb_build_object(v_i[2], 3, v_i[3], 4), 'journal', jsonb_build_object('kind', 'admin', 'intent', 'chk')));
    perform set_config('hr.hunt_session', '', true);
    if v->>'ok' is distinct from 'true' or (v->>'bag_near')::int is distinct from 3 then raise exception 'CHECK: a hunt window past the bag answered %', left(v::text, 300); end if;
    -- one of the two goes to Storage's last space, the other stays in the bag; asked again, nothing moves
    v := public.hr_hunt_loot_home(v_u, 0, v_s);
    if v is distinct from jsonb_build_object(v_i[2], 3) or public.hr_hunt_loot_home(v_u, 0, v_s) is not null
       or (select b.qty from public.account_bank b where b.user_id = v_u and b.item_id = v_i[2]) is distinct from 3
       or (select jsonb_object_agg(i.item_id, i.qty) from public.player_inventory i where i.user_id = v_u) is distinct from jsonb_build_object(v_i[1], 5, v_i[3], 4)
       or (select t.stored from public.hunt_session_tally t where t.session_id = v_s) is distinct from jsonb_build_object(v_i[2], 3)
       or (select count(*) from public.player_ledger l where l.user_id = v_u and l.intent = 'hunt_to_storage' and l.qty = -3 and l.qty_in is null) <> 1 then
      raise exception 'CHECK: the bag''s overflow went home as %, the bag holds %', v, (select jsonb_object_agg(i.item_id, i.qty) from public.player_inventory i where i.user_id = v_u); end if;
    -- the engine's read, Storage full: the kind already there has its place (bag 1, 1 for it), the other two fill the bag past its size; locked, it has none
    v := public.hr_hunt_room_of(v_s, v_u, public.hr_hunt_member_state(v_u, 0));
    select count(*) + 1 into v_n from (select b.item_id from public.account_bank b where b.user_id = v_u) k;
    if (v #>> '{state,bank_cap}')::int is distinct from v_n or v->'inventory' @> jsonb_build_object(v_i[1], 5, v_i[2], 1, v_i[3], 4) is not true then
      raise exception 'CHECK: with Storage full the engine is told % (want % spaces)', left(v::text, 300), v_n; end if;
    insert into public.player_item_rules (user_id, slot, item_id, locked) values (v_u, 0, v_i[2], true) on conflict (user_id, slot, item_id) do update set locked = true;
    v := public.hr_hunt_room_of(v_s, v_u, public.hr_hunt_member_state(v_u, 0));
    if (v #>> '{state,bank_cap}')::int is distinct from v_n - 1 or v->'inventory' ? v_i[2] then raise exception 'CHECK: a locked kind reads as having a place in Storage'; end if;
    raise exception 'ROLLBACK-OK';
  exception when others then
    if sqlerrm <> 'ROLLBACK-OK' then raise; end if;
  end;
  perform set_config('hr.hunt_session', '', true);
  perform set_config('request.jwt.claim.sub', v_was, true);
  perform public.hr_assert_grant_hygiene(true);
end $chk$;
