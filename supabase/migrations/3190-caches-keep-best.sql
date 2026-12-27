-- ════════════════════════════════════════════════════════════════════════
-- 3190-caches-keep-best.sql — A PILE OF CACHES OPENED IN ONE PRESS, THE REWARD WORTH THE MOST KEPT FROM EACH
--   (claude/project-thread-c5090u, 2026-12-26; Tyler, on a button that opens all caches and takes the most valuable item from each: "Yes, add it").
--
-- STATUS: supabase/migration-notes/3190-caches-keep-best.sql.json. PRE-EA SECURITY LIST: 13-security-list.md S-433.
-- ORDER: after 2345-caches-to-storage.sql (hr_room_split, hr_storage_land and the verbs beside this one). It restates no function. One transaction by the
--   apply tool; never begin/commit here. EDGE: none. CLIENT: after it.
--
-- WHY. 14 of 15 active accounts hold 8 to 230 sealed caches, and Open All asks for a choice on every one.
-- THE RULE. hr_cache_open_best(slot, item, fee, most, idem) opens up to press_max caches of one stack, never more than `most`, each drawn and paid as hr_cache_open does. From each it
--   keeps the reward the Shop pays the most for: gold counts as itself, anything else as hr_hunt_vendor_value (the bids the shop section shows) times how many.
--   IT STOPS, that cache's rewards left open in cache_offers for the player to choose (hr_cache_pick), when the cache shows:
--     rare      a Trait piece, always
--     upgrade   a piece better than what a hero of the account wears there, now or at a later Level (hr_cache_asks), ONCE a hero and a piece (cache_steered.asked)
--     room      the reward it would keep fits neither the bag nor Storage
-- THE CONTRACT. authenticated, MONEY (burns the fees). Ok: hr_apply's envelope || { cache: the quote, opened: { item, n, fee, items, coin, left, stop, stored } };
--   n counts the one left open. REFUSALS: hr_cache_open's own, item_locked (a locked stack is opened by hand), daily_budget.
-- JOURNAL: one row a press through hr_apply, intent cache_open_best:<item>; meta holds every offer drawn and what was kept, and offer/offers for the one left
--   open, as cache_open's row does. Storage's part is hr_storage_land's own row.
-- LOCKS: hero, the day's row, Storage, purse, held to the end (2345's order).
-- EXPLOIT SURFACE: the client names a slot, an item, the fee it saw, the most to open (what the player confirmed) and a key. No odds, fee, row or quantity moves: each reward is one hr_cache_pick could
--   have taken. The draw is journalled and never re-rolled: a refused payment takes all of it back, unnamed.
-- RATE: its own bucket, 30 a minute, so a run of choices never spends the hunt's.
-- COST: off the settle path. At most press_max draws, one hr_apply.
-- REVERSIBLE: revoke the verb; the column is then read by nothing.
-- ════════════════════════════════════════════════════════════════════════

do $mig$
begin
  if to_regclass('public.cache_steered') is null or to_regclass('public.hr_hunt_vendor_value') is null or to_regprocedure('public.hr_cache_draw(uuid,integer,text)') is null
     or to_regprocedure('public.hr_cache_enter(text,uuid,integer,uuid,text)') is null or to_regprocedure('public.hr_room_split(uuid,integer,jsonb,integer)') is null
     or to_regprocedure('public.hr_storage_land(uuid,integer,jsonb,text,text,jsonb)') is null or to_regprocedure('public.hr_purse_lock(uuid)') is null then
    raise exception 'PRECONDITION: 2321-cache-steer-once.sql and 2345-caches-to-storage.sql first'; end if;
end $mig$;

alter table public.cache_steered add column if not exists asked boolean not null default false;
comment on column public.cache_steered.asked is '3190-caches-keep-best.sql: opening a pile stopped on this piece for this hero once; it does not stop on it again.';

-- WHY A CACHE'S REWARDS WAIT FOR THE PLAYER: 'rare', 'upgrade' or null. Writes down the upgrade it stopped for, so the caller's subtransaction holds it.
create or replace function public.hr_cache_asks(p_user uuid, p_slot int, p_cache text, p_offers jsonb)
returns text language plpgsql volatile set search_path = public, pg_catalog as $fn$
declare v_item text; v_keys text[]; v_left bigint; h record;
begin
  -- CACHES-KEEP-BEST (3190-caches-keep-best.sql). Wider than hr_cache_upgrade_for (what a cache leads to): a piece over a worn Rare of a lower item
  -- Level is a choice too, and so is one the hero's Level can't wear yet: the window calls it a Future upgrade. A hero whose own bag holds one as good, or a copy lying with another hero or in Storage, is already answered.
  if exists (select 1 from jsonb_array_elements(p_offers) o where o->>'kind' = 'trait') then return 'rare'; end if;
  select c.item_id, c.keys into v_item, v_keys from jsonb_array_elements(p_offers) o join public.hr_cache_rows c on c.cache = p_cache and c.kind = 'gear' and c.item_id = o->>'item'
   where o->>'kind' = 'gear' limit 1;
  if v_item is null then return null; end if;
  v_left := coalesce((select sum(i.qty) from public.player_inventory i where i.user_id = p_user and i.item_id = v_item), 0)
          + coalesce((select sum(b.qty) from public.account_bank b where b.user_id = p_user and b.item_id = v_item), 0);
  for h in
    select u.slot, u.holds, u.answered, coalesce((select cs.asked from public.cache_steered cs where cs.user_id = p_user and cs.slot = u.slot and cs.item_id = v_item), false) as asked
      from (select ps.slot,
                   exists (select 1 from public.player_inventory i where i.user_id = p_user and i.slot = ps.slot and i.item_id = v_item) as holds,
                   exists (select 1 from public.player_inventory i join public.hr_item_slots s on s.item_id = i.item_id join public.hr_item_levels l on l.item_id = i.item_id
                            where i.user_id = p_user and i.slot = ps.slot and s.equip_slot in (select x.equip_slot from public.hr_item_slots x where x.item_id = v_item)
                              and l.item_level >= (select y.item_level from public.hr_item_levels y where y.item_id = v_item)
                              and (i.item_id = v_item or (exists (select 1 from public.hr_cache_rows r where r.item_id = i.item_id and r.kind = 'gear' and w.key = any (r.keys))
                                                          and public.hr_item_requirement_unmet(p_user, ps.slot, i.item_id) is null))) as answered
              from public.player_state ps cross join lateral (select public.hr_hunt_weapon_of(p_user, ps.slot) as key) w
             where ps.user_id = p_user and w.key = any (v_keys)
               and exists (select 1 from public.hr_item_slots s join public.hr_item_levels l on l.item_id = s.item_id
                            where s.item_id = v_item
                              and coalesce((select tp.item_level from public.trait_pieces tp where tp.user_id = p_user and tp.worn_slot = ps.slot and tp.worn_equip_slot = s.equip_slot limit 1),
                                           (select wl.item_level from public.player_equipment pe join public.hr_item_levels wl on wl.item_id = pe.item_id
                                             where pe.user_id = p_user and pe.slot = ps.slot and pe.equip_slot = s.equip_slot), -1) < l.item_level)) u
     order by u.answered desc, (u.slot = p_slot) desc, u.slot
  loop
    if h.answered then
      if h.holds then v_left := v_left - 1; end if;
    elsif v_left > 0 then v_left := v_left - 1;
    elsif not h.asked then
      -- another hero's row is never waited for with Storage and the purse held (2345's rule): one mid-save is asked about again another time
      if h.slot is distinct from p_slot then perform 1 from public.player_state ps where ps.user_id = p_user and ps.slot = h.slot for key share skip locked; end if;
      if h.slot is not distinct from p_slot or found then
        insert into public.cache_steered (user_id, slot, item_id, led, asked) values (p_user, h.slot, v_item, false, true)
          on conflict (user_id, slot, item_id) do update set asked = true;
      end if;
      return 'upgrade';
    end if;
  end loop;
  return null;
end $fn$;
revoke all on function public.hr_cache_asks(uuid, int, text, jsonb) from public, anon, authenticated, service_role;

create or replace function public.hr_cache_open_best(p_slot int, p_item text, p_fee bigint, p_most int, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_verb constant text := 'cache_open_best'; c_limit constant int := 30;
  v_uid uuid := auth.uid(); v_r jsonb; v_key text; v_fee bigint; v_have bigint; v_max int; v_n int := 0; v_id uuid := gen_random_uuid(); v_a jsonb;
  v_offers jsonb; v_one jsonb; v_stop text; v_all jsonb := '[]'::jsonb; v_items jsonb := '{}'::jsonb; v_try jsonb; v_put jsonb; v_coin bigint := 0;
begin
  -- CACHES-KEEP-BEST (3190-caches-keep-best.sql): THE PAID PRESS FOR A PILE. Contract and refusals: this file's header.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  perform public.hr_access_check();
  if not public.hr_flag_on('ground_caches') then return jsonb_build_object('ok', false, 'error', 'not_open'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_item is null or p_item !~ '^[a-z0-9_]{1,64}$' then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_intent')); end if;
  if p_most is null or p_most < 1 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_intent')); end if;
  if p_fee is null or p_fee < 0 or p_fee > 1000000000000 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_quote')); end if;
  v_key := 'cache_open_best:' || p_item;
  v_r := public.hr_cache_replayed(c_verb, v_uid, p_slot, p_idem, v_key);
  if v_r is not null then return v_r; end if;
  if not public.hr_rate_ok(v_uid, c_verb, c_limit, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_r := public.hr_cache_enter(c_verb, v_uid, p_slot, p_idem, v_key);
  if v_r is not null then return v_r; end if;
  select g.fee into v_fee from public.hr_cache_grounds g where g.item_id = p_item;
  if v_fee is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_cache')); end if;
  if exists (select 1 from public.cache_offers o where o.user_id = v_uid and o.slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'offer_open', 'quote', public.hr_cache_quote_of(v_uid, p_slot))); end if;
  if exists (select 1 from public.player_item_rules r where r.user_id = v_uid and r.slot = p_slot and r.item_id = p_item and r.locked) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'item_locked')); end if;
  select i.qty into v_have from public.player_inventory i where i.user_id = v_uid and i.slot = p_slot and i.item_id = p_item;
  if coalesce(v_have, 0) < 1 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_cache')); end if;
  if v_fee is distinct from p_fee then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'quote_changed', 'fee', v_fee, 'quote', public.hr_cache_quote_of(v_uid, p_slot))); end if;
  begin
    v_max := least(v_have, p_most, (select t.press_max from public.hr_cache_terms t where t.id), public.hr_cache_day_left(v_uid))::int;
    if v_max < 1 then raise exception using errcode = 'HRC04', message = 'cache_open_best: the day is spent'; end if;
    -- the locks in the account's own order (hero, day, Storage, purse), and EVERY FEE PAID FROM WHAT THE PURSE HOLDS NOW, never from what a cache might pay
    perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));
    v_max := least(v_max, public.hr_purse_lock(v_uid) / v_fee)::int;
    if v_max < 1 then raise exception using errcode = 'HRC07', message = 'cache_open_best: no fee'; end if;
    -- the day's inflow limits (hr_apply's), for the most these caches could hold (2120's rule)
    v_a := public.hr_day_budget_check(v_uid, p_slot, v_max * (select greatest(0, g.coin - g.fee) from public.hr_cache_grounds g where g.item_id = p_item), 0,
                                      v_max * (select max(c.qty) from public.hr_cache_rows c where c.cache = p_item), 0);
    if v_a is not null then raise exception using errcode = 'HRC06', message = 'cache_open_best: the day''s inflow is spent'; end if;
    while v_n < v_max and v_stop is null loop
      v_offers := public.hr_cache_draw(v_uid, p_slot, p_item);
      v_n := v_n + 1;
      v_stop := public.hr_cache_asks(v_uid, p_slot, p_item, v_offers);
      v_one := null;
      if v_stop is null then
        select x.o into v_one from jsonb_array_elements(v_offers) with ordinality x(o, i) left join public.hr_hunt_vendor_value v on v.item_id = x.o->>'item'
         order by coalesce((x.o->>'qty')::bigint, 0) * (case when x.o->>'kind' = 'coin' then 1 else coalesce(v.unit, 0) end) desc, (x.o->>'kind' = 'coin') desc, x.i limit 1;
        if v_one->>'kind' = 'coin' then v_coin := v_coin + (v_one->>'qty')::bigint;
        else
          v_try := v_items || jsonb_build_object(v_one->>'item', coalesce((v_items->>(v_one->>'item'))::bigint, 0) + (v_one->>'qty')::bigint);
          -- the stack's own space is free only once its last cache is opened
          if public.hr_room_split(v_uid, p_slot, v_try, case when v_n = v_have then 1 else 0 end) is null then v_stop := 'room'; v_one := null; else v_items := v_try; end if;
        end if;
      end if;
      v_all := v_all || jsonb_build_array(jsonb_build_object('offers', v_offers, 'took', v_one));
    end loop;
    if v_stop is not null then insert into public.cache_offers (user_id, slot, id, item_id, offers) values (v_uid, p_slot, v_id, p_item, v_offers); end if;
    update public.cache_days set opened = opened + v_n where user_id = v_uid;
    v_put := public.hr_room_split(v_uid, p_slot, v_items, case when v_n = v_have then 1 else 0 end);
    if v_put is null then raise exception using errcode = 'HRC05', message = 'cache_open_best: the room counted above is gone'; end if;
    v_a := public.hr_storage_land(v_uid, p_slot, v_put->'storage', 'shop', v_key, jsonb_build_object('reason', c_verb, 'cache', p_item, 'opening', v_id));
    if v_a is not null then raise exception using errcode = 'HRC01', message = 'cache_open_best: hr_storage_land refused'; end if;
    v_a := public.hr_apply(v_uid, p_slot, (select s.version from public.player_state s where s.user_id = v_uid and s.slot = p_slot), p_idem, jsonb_build_object(
             'gold', v_coin - v_n * v_fee, 'items', (v_put->'bag') || jsonb_build_object(p_item, -v_n),
             'journal', jsonb_build_object('kind', 'shop', 'intent', v_key,
                                           'meta', jsonb_build_object('reason', c_verb, 'cache', p_item, 'n', v_n, 'fee', v_fee, 'coin', v_coin, 'opening', v_id, 'opened', v_all)
                                                   || case when v_stop is null then '{}'::jsonb else jsonb_build_object('stop', v_stop, 'offer', v_id, 'offers', v_offers) end)));
    if coalesce(v_a->>'ok', 'false') <> 'true' then raise exception using errcode = 'HRC01', message = 'cache_open_best: hr_apply refused'; end if;
    if coalesce(v_a->>'replayed', 'false') = 'true' then raise exception using errcode = 'HRC02', message = 'cache_open_best: replayed'; end if;
  exception
    when sqlstate 'HRC01' then return public.hr_note_rejection(c_verb, p_slot, v_a || jsonb_build_object('ok', false));
    when sqlstate 'HRC02' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true, 'cache', public.hr_cache_quote_of(v_uid, p_slot));
    when sqlstate 'HRC04' then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'cache_day_cap'));
    when sqlstate 'HRC05' then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bag_and_storage_full'));
    when sqlstate 'HRC06' then return public.hr_note_rejection(c_verb, p_slot, v_a || jsonb_build_object('ok', false, 'error', 'daily_budget'));
    when sqlstate 'HRC07' then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'insufficient_gold'));
  end;
  return v_a || jsonb_build_object('cache', public.hr_cache_quote_of(v_uid, p_slot),
    'opened', jsonb_build_object('item', p_item, 'n', v_n, 'fee', v_n * v_fee, 'items', v_items, 'coin', v_coin, 'left', v_have - v_n, 'stop', v_stop)
      || case when v_put->'storage' <> '{}'::jsonb then jsonb_build_object('stored', v_put->'storage') else '{}'::jsonb end);
end $fn$;
revoke all on function public.hr_cache_open_best(int, text, bigint, int, uuid) from public, anon, authenticated, service_role;
grant execute on function public.hr_cache_open_best(int, text, bigint, int, uuid) to authenticated;
do $mig$
declare v_role text;
begin
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then
      execute format('revoke all on function public.hr_cache_open_best(int, text, bigint, int, uuid) from %I', v_role);
      execute format('revoke all on function public.hr_cache_asks(uuid, int, text, jsonb) from %I', v_role);
    end if;
  end loop;
  if to_regclass('public.hr_gm_wall_allow') is not null then
    insert into public.hr_gm_wall_allow (rpc, why) values ('hr_cache_open_best', 'its own caches') on conflict (rpc) do update set why = excluded.why;
  end if;
end $mig$;
delete from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname = 'hr_cache_open_best';
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_cache_open_best', 'p_slot integer, p_item text, p_fee bigint, p_most integer, p_idem uuid', 'authenticated',
   'added 3190-caches-keep-best.sql: MONEY - opens a pile of caches, keeps the reward worth the most at the Shop from each, and stops on a Rare, an upgrade or no room with the offer open');

-- ── §4 SELF-CHECK, executed and rolled back ──
-- (a) presses until the pile is gone: every reward kept is the dearest of its three, no Rare is ever kept unasked and one always stops the pile, each stop leaves its offer, and the purse, the
--     bag and the count move by what the answer says. (b) an upgrade stops once and never again. (c) a locked stack, another fee and an empty purse move nothing.
do $chk$
declare
  v_u uuid := gen_random_uuid(); v jsonb; v_c text; v_fee bigint; v_g bigint; v_q bigint; v_m jsonb; v_o jsonb; v_s text; v_i text; v_n int := 0;
  v_was text := coalesce(current_setting('request.jwt.claim.sub', true), '');
begin
  begin
    update public.hr_flags set enabled = true where key in ('ground_caches', 'trait_pieces');
    insert into auth.users (id) values (v_u);
    insert into public.player_state (user_id, slot) values (v_u, 0);
    insert into public.account_wallet (user_id, gold) values (v_u, 100000000) on conflict (user_id) do update set gold = excluded.gold;
    select r.cache, r.item_id, g.fee into v_c, v_i, v_fee from public.hr_cache_rows r join public.hr_cache_grounds g on g.item_id = r.cache
     where r.kind = 'gear' and public.hr_cache_upgrade_for(v_u, 0, r.item_id, r.keys) = 0 and exists (select 1 from public.hr_cache_traits t where t.cache = r.cache) order by g.step, r.item_id limit 1;
    if v_i is null then raise exception 'CHECK: no gear row is an upgrade for a new hero'; end if;
    -- (b)
    v_o := jsonb_build_array(jsonb_build_object('kind', 'gear', 'item', v_i, 'qty', 1), jsonb_build_object('kind', 'coin', 'qty', 5));
    if public.hr_cache_asks(v_u, 0, v_c, v_o) is distinct from 'upgrade' or public.hr_cache_asks(v_u, 0, v_c, v_o) is not null then raise exception 'CHECK(b): % did not stop once', v_i; end if;
    -- (a)
    insert into public.player_inventory (user_id, slot, item_id, qty) values (v_u, 0, v_c, 60);
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    while exists (select 1 from public.player_inventory where user_id = v_u and item_id = v_c) loop
      v_n := v_n + 1; if v_n > 60 then raise exception 'CHECK(a): 60 presses did not end the pile'; end if;
      delete from public.hr_rate_counters where user_id = v_u;
      v_g := public.hr_purse_of(v_u);
      select qty into v_q from public.player_inventory where user_id = v_u and item_id = v_c;
      v := public.hr_cache_open_best(0, v_c, v_fee, 1000, gen_random_uuid());
      if coalesce(v->>'ok', 'false') <> 'true' then raise exception 'CHECK(a): a press answered %', left(v::text, 300); end if;
      v_s := v #>> '{opened,stop}';
      if public.hr_purse_of(v_u) <> v_g + (v #>> '{opened,coin}')::bigint - (v #>> '{opened,n}')::int * v_fee or (v #>> '{opened,left}')::bigint <> v_q - (v #>> '{opened,n}')::int then
        raise exception 'CHECK(a): the purse or the pile moved otherwise: %', v->'opened'; end if;
      if (v_s is null) <> (v #>> '{cache,offer}' is null) then raise exception 'CHECK(a): stop % and the open offer disagree', v_s; end if;
      select l.meta into v_m from public.player_ledger l where l.user_id = v_u and l.intent = 'cache_open_best:' || v_c and l.meta ? 'opened' order by l.id desc limit 1;
      for v_o in select x from jsonb_array_elements(v_m->'opened') x loop
        if v_o->'took' <> 'null'::jsonb and ((v_o->'took'->>'kind') = 'trait' or exists (select 1 from jsonb_array_elements(v_o->'offers') y where y->>'kind' = 'trait')
           or (select max((y->>'qty')::bigint * case when y->>'kind' = 'coin' then 1 else (select z.unit from public.hr_hunt_vendor_value z where z.item_id = y->>'item') end) from jsonb_array_elements(v_o->'offers') y)
              <> (v_o->'took'->>'qty')::bigint * case when v_o->'took'->>'kind' = 'coin' then 1 else (select z.unit from public.hr_hunt_vendor_value z where z.item_id = v_o->'took'->>'item') end) then
          raise exception 'CHECK(a): kept % of %', v_o->'took', v_o->'offers'; end if;
      end loop;
      if v_s is not null then delete from public.cache_offers where user_id = v_u; end if;
    end loop;
    -- a Rare always stops it: with one in every second cache, a pile of 60 is sure to hold one (at one in fifteen, about 1 pile in 60 held none)
    update public.hr_cache_terms set trait_one_in = 2 where id;
    insert into public.player_inventory (user_id, slot, item_id, qty) values (v_u, 0, v_c, 60);
    v_s := null;
    while v_s is distinct from 'rare' and exists (select 1 from public.player_inventory where user_id = v_u and item_id = v_c) loop
      delete from public.hr_rate_counters where user_id = v_u;
      delete from public.cache_offers where user_id = v_u;
      v := public.hr_cache_open_best(0, v_c, v_fee, 1000, gen_random_uuid());
      if coalesce(v->>'ok', 'false') <> 'true' then raise exception 'CHECK(a): a press answered %', left(v::text, 300); end if;
      v_s := v #>> '{opened,stop}';
    end loop;
    if v_s is distinct from 'rare' or not exists (select 1 from public.cache_offers where user_id = v_u) then raise exception 'CHECK(a): a Rare did not stop the pile: %', v->'opened'; end if;
    delete from public.cache_offers where user_id = v_u;
    delete from public.player_inventory where user_id = v_u and item_id = v_c;
    -- (c)
    insert into public.player_inventory (user_id, slot, item_id, qty) values (v_u, 0, v_c, 3);
    delete from public.hr_rate_counters where user_id = v_u;
    v_g := public.hr_purse_of(v_u);
    if public.hr_cache_open_best(0, v_c, v_fee + 1, 1000, gen_random_uuid())->>'error' is distinct from 'quote_changed' then raise exception 'CHECK(c): another fee was taken'; end if;
    insert into public.player_item_rules (user_id, slot, item_id, locked) values (v_u, 0, v_c, true) on conflict (user_id, slot, item_id) do update set locked = true;
    if public.hr_cache_open_best(0, v_c, v_fee, 1000, gen_random_uuid())->>'error' is distinct from 'item_locked' then raise exception 'CHECK(c): a locked pile was opened'; end if;
    delete from public.player_item_rules where user_id = v_u;
    if public.hr_purse_of(v_u) <> v_g then raise exception 'CHECK(c): a refusal moved gold'; end if;
    update public.account_wallet set gold = v_fee - 1 where user_id = v_u;
    if public.hr_cache_open_best(0, v_c, v_fee, 1000, gen_random_uuid())->>'error' is distinct from 'insufficient_gold' or (select qty from public.player_inventory where user_id = v_u and item_id = v_c) <> 3 then
      raise exception 'CHECK(c): an empty purse opened a cache'; end if;
    raise exception 'ROLLBACK-OK';
  exception when raise_exception then
    if sqlerrm <> 'ROLLBACK-OK' then raise; end if;
  end;
  perform set_config('request.jwt.claim.sub', v_was, true);
  if exists (select 1 from auth.users where id = v_u) then raise exception 'CHECK: a probe leaked'; end if;
  if has_function_privilege('anon', 'public.hr_cache_open_best(integer,text,bigint,integer,uuid)', 'execute') or not has_function_privilege('authenticated', 'public.hr_cache_open_best(integer,text,bigint,integer,uuid)', 'execute')
     or has_function_privilege('authenticated', 'public.hr_cache_asks(uuid,integer,text,jsonb)', 'execute') then raise exception 'CHECK: a grant is wrong'; end if;
  perform public.hr_assert_grant_hygiene(true);
end $chk$;
