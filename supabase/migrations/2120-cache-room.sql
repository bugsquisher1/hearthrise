-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2120-cache-room.sql — A PLANNED PRESS OPENS ONLY AS MANY CACHES AS THE BAG SURELY HOLDS
--
-- STATUS: supabase/migration-notes/2120-cache-room.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 1438-ground-caches.sql, whose hr_cache_open_many this splices (md5 pinned before and after). Nothing after 1438 restates it.
-- ON THE PRE-EA SECURITY LIST (docs/design/redesign/13-security-list.md, S-320).
--
-- THE RULE. hr_cache_open_many opens the least of: the stack, the fees the purse holds, one press, what is left of the day, and now THE BAG'S ROOM,
--   read first as the Hearth Chest's press reads it (1668). A cache lands at most one new kind, so n caches surely fit when
--   least(n, the finds the bag lacks) - (n empties the cache's own stack: 1) <= the bag's free spaces: hr_apply's own room rule, asked beforehand.
--   Short of room for all, as many open as there are free spaces; with none the press answers bag_full and nothing moves. A find the bag already
--   holds takes no space, and a press that empties the cache's stack has that stack's space.
--   The day's inflow limits (hr_day_budget_check, inside hr_apply) are asked beforehand too, for the most these caches could hold.
-- THE CONTRACT. One refusal new to this verb: bag_full (src/data/refusal-words.js has its words: "Bag full"). It replaces bank_full, which the same press
--   could answer. daily_budget is unchanged. opened.n and opened.left say how many opened and how many stay, as they did.
-- UNCHANGED: the key's replay, the fee, the day count, the draw and its odds, the journal, hr_cache_open and hr_cache_pick.
-- CONCURRENCY. Every read is under the hero's lock hr_cache_enter takes, where the purse and the stack were already read. No new lock.
-- COST. Two short primary-key reads and one read of the day's inflow sum a press (at most 25 caches); nothing a hunt's save runs.
-- EDGE: none. CLIENT: either.
-- ROLLBACK: put the three pieces of §1 back (it holds both texts).
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 THE SPLICE: pinned before and after, so another file's change is never overwritten blind ──
do $mig$
declare
  c_fn constant regprocedure := 'public.hr_cache_open_many(integer,text,bigint,uuid)'::regprocedure;
  c_pre constant text := '75f4e57ffb7fb397b6c1d102feaa138d'; c_post constant text := '07f224a31c1c5f6d5b09bc833f0ea5a9';
  r record; v_def text; v_md5 text;
begin
  select replace(pg_get_functiondef('public.hr_cache_open_many(integer,text,bigint,uuid)'::regprocedure), chr(13), ''), md5(replace(p.prosrc, chr(13), '')) into v_def, v_md5 from pg_proc p where p.oid = 'public.hr_cache_open_many(integer,text,bigint,uuid)'::regprocedure;
  if v_md5 = c_post then return; end if;   -- a second apply changes nothing
  if v_md5 is distinct from c_pre then raise exception 'CACHE-ROOM: % is not the body this file edits (md5 %); re-derive', c_fn, v_md5; end if;
  for r in select * from (values
    ($o$v_pieces jsonb := '[]'::jsonb; v_a jsonb;
begin$o$,
     $n$v_pieces jsonb := '[]'::jsonb; v_a jsonb; v_room int; v_new int;
begin$n$),
    ($o$    if v_n < 1 then raise exception using errcode = 'HRC04', message = 'cache_open_many: the day is spent'; end if;
$o$,
     $n$    if v_n < 1 then raise exception using errcode = 'HRC04', message = 'cache_open_many: the day is spent'; end if;
    -- CACHE-ROOM (2120-cache-room.sql): THE BAG COMES FIRST (the chest's rule, 1668). A cache lands at most one new kind, so only as many open as the
    -- bag surely holds by hr_apply's own room rule: a find it already holds takes no space, and a press that empties the cache's stack has that space
    select greatest(0, s.bank_cap - (select count(*) from public.player_inventory i where i.user_id = v_uid and i.slot = p_slot))::int into v_room
      from public.player_state s where s.user_id = v_uid and s.slot = p_slot;
    select count(distinct c.item_id)::int into v_new from public.hr_cache_rows c where c.cache = p_item
      and not exists (select 1 from public.player_inventory i where i.user_id = v_uid and i.slot = p_slot and i.item_id = c.item_id);
    if least(v_n, v_new) - (case when v_n = v_have then 1 else 0 end) > v_room then v_n := v_room; end if;
    if v_n < 1 then raise exception using errcode = 'HRC05', message = 'cache_open_many: no room'; end if;
    -- and the day's inflow limits (hr_apply's), for the most these caches could hold
    v_a := public.hr_day_budget_check(v_uid, p_slot, v_n * (select greatest(0, g.coin - g.fee) from public.hr_cache_grounds g where g.item_id = p_item), 0,
                                      v_n * (select max(c.qty) from public.hr_cache_rows c where c.cache = p_item), 0);
    if v_a is not null then raise exception using errcode = 'HRC06', message = 'cache_open_many: the day''s inflow is spent'; end if;
$n$),
    ($o$    when sqlstate 'HRC04' then return public.hr_note_rejection($o$,
     $n$    when sqlstate 'HRC05' then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bag_full'));
    when sqlstate 'HRC06' then return public.hr_note_rejection(c_verb, p_slot, v_a || jsonb_build_object('ok', false, 'error', 'daily_budget'));
    when sqlstate 'HRC04' then return public.hr_note_rejection($n$)) q(was, now) loop
    if (length(v_def) - length(replace(v_def, r.was, ''))) <> length(r.was) then
      raise exception 'CACHE-ROOM: % does not hold this text exactly once: %', c_fn, left(r.was, 80); end if;
    v_def := replace(v_def, r.was, r.now);
  end loop;
  execute v_def;
  select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = 'public.hr_cache_open_many(integer,text,bigint,uuid)'::regprocedure;
  if v_md5 is distinct from c_post then raise exception 'CACHE-ROOM: % came out as %, not the body reviewed', c_fn, v_md5; end if;
end $mig$;

-- ── §2 SELF-CHECK (CLAUDE.md §4), EXECUTED, every fixture rolled back ──
-- One hero with a cache's stack planned. (a) a bag at its cap: bag_full, and the stack, the bag, the purse, the pieces and the day are as they were;
-- (b) two free spaces and five caches, none of whose finds the bag holds: two open and three stay; (c) one cache in a bag at its cap opens, in its own space.
-- The verb stays the signed-in player's alone.
do $chk$
declare
  v_u constant uuid := '000000c0-0000-4000-a000-000000212001';
  v jsonb; v_cache text; v_fee bigint; v_cap int; v_was text; v_now text; v_n int; r record;
begin
  if has_function_privilege('anon', 'public.hr_cache_open_many(integer,text,bigint,uuid)', 'execute')
     or not has_function_privilege('authenticated', 'public.hr_cache_open_many(integer,text,bigint,uuid)', 'execute') then
    raise exception 'cache-room: the verb''s grants moved'; end if;
  begin
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', v_u, 'role', 'authenticated')::text, true);
    insert into auth.users (id) values (v_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (v_u, 'cache-room probe') on conflict (user_id) do nothing;
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'cache-room: hr_create_character refused: %', v - 'envelope'; end if;
    update public.hr_flags set enabled = true where key = 'ground_caches' and not enabled;
    select g.item_id, g.fee into v_cache, v_fee from public.hr_cache_grounds g order by g.step, g.item_id limit 1;
    update public.account_wallet set gold = 40 * v_fee where user_id = v_u;
    select s.bank_cap into v_cap from public.player_state s where s.user_id = v_u and s.slot = 0;
    for r in select * from (values ('a', 0, 5, 0), ('b', 2, 5, 2), ('c', 0, 1, 1)) x(name, free, caches, want) loop
      delete from public.player_inventory where user_id = v_u and slot = 0;
      insert into public.player_inventory (user_id, slot, item_id, qty) values (v_u, 0, v_cache, r.caches);
      insert into public.player_inventory (user_id, slot, item_id, qty)
        select v_u, 0, i.item_id, 1 from public.hr_items i where i.item_id !~ '^cache_' and i.item_id !~ 'key'
           and not exists (select 1 from public.hr_cache_rows c where c.cache = v_cache and c.item_id = i.item_id) order by i.item_id limit v_cap - 1 - r.free;
      if (select count(*) from public.player_inventory where user_id = v_u and slot = 0) <> v_cap - r.free then raise exception 'cache-room §2(%): the scene''s bag is short', r.name; end if;
      if r.name = 'a' then
        v := public.hr_loot_rule_set(0, v_cache, 'open_gear', gen_random_uuid());
        if coalesce(v->>'ok', '') <> 'true' then raise exception 'cache-room: the plan was refused: %', left(v::text, 200); end if;
      end if;
      select jsonb_build_object('purse', public.hr_purse_of(v_u), 'bag', (select jsonb_object_agg(item_id, qty) from public.player_inventory where user_id = v_u),
        'pieces', (select count(*) from public.trait_pieces where user_id = v_u), 'day', (select sum(opened) from public.cache_days where user_id = v_u))::text into v_was;
      v := public.hr_cache_open_many(0, v_cache, v_fee, gen_random_uuid());
      select coalesce(sum(qty), 0) into v_n from public.player_inventory where user_id = v_u and slot = 0 and item_id = v_cache;
      if r.want = 0 then
        select jsonb_build_object('purse', public.hr_purse_of(v_u), 'bag', (select jsonb_object_agg(item_id, qty) from public.player_inventory where user_id = v_u),
          'pieces', (select count(*) from public.trait_pieces where user_id = v_u), 'day', (select sum(opened) from public.cache_days where user_id = v_u))::text into v_now;
        if v->>'error' is distinct from 'bag_full' or v_now is distinct from v_was then
          raise exception 'cache-room §2(%): a bag at its cap answered %', r.name, left(v::text, 200); end if;
      elsif coalesce(v->>'ok', '') <> 'true' or (v #>> '{opened,n}')::int is distinct from r.want or v_n <> r.caches - r.want then
        raise exception 'cache-room §2(%): want % opened, the press answered %, % stay', r.name, r.want, left((v->'opened')::text || coalesce(v->>'error', ''), 200), v_n;
      end if;
    end loop;
    raise exception 'CACHE-ROOM-PROBE-ROLLBACK';
  exception when raise_exception then
    if sqlerrm <> 'CACHE-ROOM-PROBE-ROLLBACK' then raise; end if;
  end;
end $chk$;
