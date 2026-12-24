-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2321-cache-steer-once.sql — A CACHE LEADS A HERO TO ONE UPGRADE ONCE, NOT IN EVERY CACHE UNTIL IT IS WORN
--   (claude/project-thread-e2i6wr, 2026-12-24; a player's report; 13-security-list.md S-140).
--
-- STATUS: supabase/migration-notes/2321-cache-steer-once.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name, after 1438. It restates three bodies of 1438-ground-caches.sql (hr_cache_draw, hr_cache_upgrade_for,
--   hr_cache_open) with the lines named below and nothing else. Applied as ONE transaction by the apply tool; never begin/commit here.
--
-- WHY: 1438 always offers a gear row that is an upgrade for a hero of the company. A hero with one slot behind had one such row, so every cache
--   offered it until it was worn: a healer the same belt in 6 caches, a ranger the same gloves in 11 of 11 (the live journal, 2026-12-24).
-- THE RULE: a row a cache has led to for a hero is remembered (cache_steered) and is no upgrade for that hero from then on. The next cache leads
--   to the next upgrade, or, with none left, draws as it does for a hero with none: any kind, and of the gear the opener's role wears the piece
--   it has not been shown, or was shown longest ago, so the others come up before one comes again. Each is shown as often as the next.
-- WHAT IT DOES NOT MOVE: the kinds, the rows, the quantities, the fee, the coin, the Trait odds. Gear stands in fewer offers and coin in more: at
--   most what a hero with nothing to upgrade already sees (S-140's own worst case).
-- THE DRAW NOW STANDS INSIDE hr_cache_open's subtransaction, since it writes: a refused payment takes the memory back with the offer.
-- LOCKS: the account's cache day row is held (hr_cache_day_left) before either caller draws, so two heroes of one account write one after the other.
-- COST: one small row a hero and an item, at most the caches' gear rows. EDGE: none.
-- REVERSIBLE: apply 1438's three bodies again; the table is then read by nothing.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ─────────────────────────────────────────────────────────
do $mig$
begin
  if to_regclass('public.cache_offers') is null or to_regprocedure('public.hr_cache_draw(uuid,integer,text)') is null
     or to_regprocedure('public.hr_cache_upgrade_for(uuid,integer,text,text[])') is null or to_regprocedure('public.hr_cache_open(integer,text,bigint,uuid)') is null then
    raise exception 'PRECONDITION: 1438-ground-caches.sql first'; end if;
end $mig$;

-- ── §1 WHAT A HERO HAS BEEN LED TO ───────────────────────────────────────────
create table if not exists public.cache_steered (
  user_id uuid not null,
  slot    int  not null,
  item_id text not null check (item_id ~ '^[a-z0-9_]{1,64}$'),
  led     boolean not null,                               -- as an upgrade; false: only as a piece of the opener's role
  at      timestamptz not null default clock_timestamp(),  -- last shown: several caches opened in one press are one transaction
  primary key (user_id, slot, item_id),
  foreign key (user_id, slot) references public.player_state (user_id, slot) on delete cascade
);
alter table public.cache_steered enable row level security;
revoke all on table public.cache_steered from public, anon, authenticated, service_role;
comment on table public.cache_steered is '2321-cache-steer-once.sql: the gear caches have shown one hero, when last, and whether as an upgrade (each leads once). Server only.';

-- WHAT AN ACCOUNT'S DELETION AND EXPORT DO WITH IT (1322-account-privacy.sql)
insert into public.hr_account_data_map (tbl, col, purge, export, also, redact, why) values
  ('cache_steered', 'user_id', 'fk', 'own', '{}', '{}', 'Which gear caches already showed one of their heroes. Goes with the hero by its foreign key.')
  on conflict (tbl, col) do update set purge = excluded.purge, export = excluded.export, also = excluded.also, redact = excluded.redact, why = excluded.why;

-- ── §2 THE DRAW, THE UPGRADE, THE PAID PRESS (1438's bodies) ─────────────────
create or replace function public.hr_cache_draw(p_user uuid, p_slot int, p_item text)
returns jsonb language plpgsql volatile set search_path = public, pg_catalog as $fn$
declare
  g public.hr_cache_grounds%rowtype; t public.hr_cache_terms%rowtype; v_key text; v_kinds text[]; v_at int := 0; v_one jsonb; v_out jsonb := '[]'::jsonb; v_trait jsonb;
  v_up jsonb; v_lv int; v_hero int;
begin
  -- GROUND-CACHES (1438-ground-caches.sql §2): one cache's offers, drawn here and nowhere else: gen_random_uuid() is the server's
  -- cryptographic source. Null for an item that is no cache, so a press fails closed.
  select * into g from public.hr_cache_grounds c where c.item_id = p_item;
  select * into t from public.hr_cache_terms where id;
  if g.item_id is null or t.id is null then return null; end if;
  -- a gear row that is an upgrade for a hero of the company, the opener's own first: then the gear offer always stands, and is it. ONCE a hero and an
  -- item (2321-cache-steer-once.sql): shown, it is written down and is no upgrade from then on, so the next cache leads to another or to the plain dice
  v_key := public.hr_hunt_weapon_of(p_user, p_slot);
  select jsonb_build_object('kind', 'gear', 'item', u.item_id, 'qty', u.qty), u.hero into v_up, v_hero
    from (select c.item_id, c.qty, public.hr_cache_upgrade_for(p_user, p_slot, c.item_id, c.keys) as hero
            from public.hr_cache_rows c where c.cache = p_item and c.kind = 'gear') u
   where u.hero is not null order by (u.hero = p_slot) desc, gen_random_uuid() limit 1;
  if v_up is not null then
    select array['gear'] || coalesce(array_agg(d.k), '{}') into v_kinds from (select x.k from (select distinct c.kind as k from public.hr_cache_rows c
                                            where c.cache = p_item and c.kind <> 'gear' union all select 'coin') x order by gen_random_uuid() limit t.offers - 1) d;
  else
    select array_agg(d.k) into v_kinds from (select x.k from (select distinct c.kind as k from public.hr_cache_rows c where c.cache = p_item union all select 'coin') x
                                              order by gen_random_uuid() limit t.offers) d;
  end if;
  if public.hr_flag_on('trait_pieces') and ('x' || substr(md5(gen_random_uuid()::text), 1, 8))::bit(32)::bigint % t.trait_one_in = 0 then
    select jsonb_build_object('kind', 'trait', 'trait', c.trait_id, 'rank', 1, 'slot', c.slot, 'base', c.base) into v_trait
      from public.hr_cache_traits c where c.cache = p_item order by gen_random_uuid() limit 1;
  end if;
  -- the Trait piece stands where the gear was drawn, else where the first offer that is not coin was
  if v_trait is not null then
    v_at := coalesce(array_position(v_kinds, 'gear'), (select min(x.i)::int from unnest(v_kinds) with ordinality x(k, i) where x.k <> 'coin'), 1); end if;
  v_lv := public.hr_level_of(p_user, p_slot);
  for i in 1 .. array_length(v_kinds, 1) loop
    if i = v_at then v_one := v_trait;
    elsif v_kinds[i] = 'coin' then v_one := jsonb_build_object('kind', 'coin', 'qty', g.coin);
    elsif v_kinds[i] = 'gear' and v_up is not null then v_one := v_up;
      insert into public.cache_steered (user_id, slot, item_id, led) values (p_user, v_hero, v_up->>'item', true)
        on conflict (user_id, slot, item_id) do update set led = true, at = excluded.at;
    else
      select jsonb_build_object('kind', c.kind, 'item', c.item_id, 'qty', c.qty) into strict v_one from public.hr_cache_rows c
       where c.cache = p_item and c.kind = v_kinds[i]
       order by (c.kind <> 'gear' or v_key = any (c.keys)) desc,
                -- 2321: of the gear the opener's role wears, what a cache has not shown the hero, then what it showed longest ago
                case when c.kind = 'gear' then (select cs.at from public.cache_steered cs where cs.user_id = p_user and cs.slot = p_slot and cs.item_id = c.item_id) end nulls first,
                (c.kind <> 'bench' or not exists (select 1 from public.hr_imbue_rules r where r.item_id = c.item_id and r.band > v_lv)) desc,
                gen_random_uuid() limit 1;
      if v_kinds[i] = 'gear' then
        insert into public.cache_steered (user_id, slot, item_id, led) values (p_user, p_slot, v_one->>'item', false)
          on conflict (user_id, slot, item_id) do update set at = excluded.at;
      end if;
    end if;
    v_out := v_out || jsonb_build_array(v_one);
  end loop;
  return v_out;
end $fn$;

-- 1438's rule and one more: never an item a cache has led this hero to already
create or replace function public.hr_cache_upgrade_for(p_user uuid, p_slot int, p_item text, p_keys text[])
returns int language sql stable set search_path = public, pg_catalog as $fn$
  select h.slot from public.player_state h
   where h.user_id = p_user and public.hr_hunt_weapon_of(p_user, h.slot) = any (p_keys)
     and public.hr_item_requirement_unmet(p_user, h.slot, p_item) is null
     and not exists (select 1 from public.cache_steered cs where cs.user_id = p_user and cs.slot = h.slot and cs.item_id = p_item and cs.led)
     and exists (select 1 from public.hr_item_slots s join public.hr_item_levels l on l.item_id = s.item_id
                  where s.item_id = p_item
                    and not exists (select 1 from public.trait_pieces tp where tp.user_id = p_user and tp.worn_slot = h.slot and tp.worn_equip_slot = s.equip_slot)
                    and coalesce((select wl.item_level from public.player_equipment pe join public.hr_item_levels wl on wl.item_id = pe.item_id
                                   where pe.user_id = p_user and pe.slot = h.slot and pe.equip_slot = s.equip_slot), -1) < l.item_level)
   order by (h.slot = p_slot) desc, h.slot limit 1
$fn$;

create or replace function public.hr_cache_open(p_slot int, p_item text, p_fee bigint, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_verb constant text := 'cache_open';
  v_uid uuid := auth.uid(); v_r jsonb; v_key text; v_fee bigint; v_offers jsonb; v_id uuid := gen_random_uuid(); v_a jsonb;
begin
  -- GROUND-CACHES (1438-ground-caches.sql §4): THE PAID PRESS. Contract and refusals: this file's header.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_flag_on('ground_caches') then return jsonb_build_object('ok', false, 'error', 'not_open'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_item is null or p_item !~ '^[a-z0-9_]{1,64}$' then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_intent')); end if;
  if p_fee is null or p_fee < 0 or p_fee > 1000000000000 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_quote')); end if;
  v_key := 'cache_open:' || p_item;
  v_r := public.hr_cache_replayed(c_verb, v_uid, p_slot, p_idem, v_key);
  if v_r is not null then return v_r; end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_r := public.hr_cache_enter(c_verb, v_uid, p_slot, p_idem, v_key);
  if v_r is not null then return v_r; end if;
  select g.fee into v_fee from public.hr_cache_grounds g where g.item_id = p_item;
  if v_fee is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_cache')); end if;
  if exists (select 1 from public.cache_offers o where o.user_id = v_uid and o.slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'offer_open', 'quote', public.hr_cache_quote_of(v_uid, p_slot))); end if;
  -- A LOCKED cache opens by hand (the player pressed Open on it): the lock keeps it from a sale, Dispatch and a plan (hr_cache_open_many), never from this
  if not exists (select 1 from public.player_inventory i where i.user_id = v_uid and i.slot = p_slot and i.item_id = p_item and i.qty > 0) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_cache')); end if;
  -- THE FEE IS THE SERVER'S: what the player saw is compared and never used
  if v_fee is distinct from p_fee then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'quote_changed', 'fee', v_fee, 'quote', public.hr_cache_quote_of(v_uid, p_slot))); end if;
  /* ALL OR NOTHING: the day's count, the draw (it writes what it led to: 2321-cache-steer-once.sql), the offer, then the cache and the fee through hr_apply. A refusal takes all of it back, the draw unnamed. */
  begin
    if public.hr_cache_day_left(v_uid) < 1 then raise exception using errcode = 'HRC04', message = 'cache_open: the day is spent'; end if;
    v_offers := public.hr_cache_draw(v_uid, p_slot, p_item);
    if v_offers is null then raise exception using errcode = 'HRC05', message = 'cache_open: no such cache'; end if;
    insert into public.cache_offers (user_id, slot, id, item_id, offers) values (v_uid, p_slot, v_id, p_item, v_offers);
    update public.cache_days set opened = opened + 1 where user_id = v_uid;
    v_a := public.hr_apply(v_uid, p_slot, (select s.version from public.player_state s where s.user_id = v_uid and s.slot = p_slot), p_idem, jsonb_build_object(
             'gold', -v_fee, 'items', jsonb_build_object(p_item, -1),
             'journal', jsonb_build_object('kind', 'shop', 'intent', v_key,
                                           'meta', jsonb_build_object('reason', c_verb, 'cache', p_item, 'offer', v_id, 'offers', v_offers, 'fee', v_fee))));
    if coalesce(v_a->>'ok', 'false') <> 'true' then raise exception using errcode = 'HRC01', message = 'cache_open: hr_apply refused'; end if;
    if coalesce(v_a->>'replayed', 'false') = 'true' then raise exception using errcode = 'HRC02', message = 'cache_open: replayed'; end if;
  exception
    when sqlstate 'HRC01' then return public.hr_note_rejection(c_verb, p_slot, v_a || jsonb_build_object('ok', false));
    when sqlstate 'HRC02' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true, 'cache', public.hr_cache_quote_of(v_uid, p_slot));
    when sqlstate 'HRC04' then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'cache_day_cap'));
    when sqlstate 'HRC05' then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_cache'));
  end;
  return v_a || jsonb_build_object('cache', public.hr_cache_quote_of(v_uid, p_slot));
end $fn$;

-- ── §3 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- (a) a hero with one slot behind is led to its row once, then never again as an upgrade; another hero's memory is its own.
-- (b) a press the purse cannot pay leaves no memory; a paid one leaves the piece it showed.
-- (c) nobody but the server reads the table; the paid press keeps its one grant; nothing leaked.
do $$
declare v_u uuid := gen_random_uuid(); v_c text; v_i text; v_k text[]; v_fee bigint; v jsonb; v_n int := 0;
begin
  begin
    insert into auth.users (id) values (v_u);
    insert into public.player_state (user_id, slot) values (v_u, 0);
    update public.hr_flags set enabled = true where key in ('ground_caches', 'trait_pieces');
    insert into public.account_wallet (user_id, gold) values (v_u, 0) on conflict (user_id) do update set gold = excluded.gold;
    select r.cache, r.item_id, r.keys, g.fee into v_c, v_i, v_k, v_fee from public.hr_cache_rows r join public.hr_cache_grounds g on g.item_id = r.cache
      where r.kind = 'gear' and g.fee > 0 and public.hr_cache_upgrade_for(v_u, 0, r.item_id, r.keys) = 0 order by g.step, r.item_id limit 1;
    if v_i is null then raise exception 'VERIFY(a): no gear row is an upgrade for a new hero'; end if;
    -- (b)
    insert into public.player_inventory (user_id, slot, item_id, qty) values (v_u, 0, v_c, 3);
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    v := public.hr_cache_open(0, v_c, v_fee, gen_random_uuid());
    if v->>'error' is distinct from 'insufficient_gold' or exists (select 1 from public.cache_steered where user_id = v_u) then raise exception 'VERIFY(b): an unpaid press left a memory: %', v; end if;
    update public.account_wallet set gold = 10000000 where user_id = v_u;
    v := public.hr_cache_open(0, v_c, v_fee, gen_random_uuid());
    if coalesce(v->>'ok', 'false') <> 'true' then raise exception 'VERIFY(b): the paid press answered %', v->>'error'; end if;
    if (select count(*) from public.cache_steered where user_id = v_u) <> (select count(*) from jsonb_array_elements(v->'cache'->'offer'->'offers') x where x->>'kind' = 'gear') then
      raise exception 'VERIFY(b): the paid press remembered other than what it showed'; end if;
    -- (a)
    delete from public.cache_steered where user_id = v_u;
    for i in 1 .. 60 loop v := public.hr_cache_draw(v_u, 0, v_c); end loop;
    select count(*) into v_n from public.hr_cache_rows r where r.cache = v_c and r.kind = 'gear' and public.hr_cache_upgrade_for(v_u, 0, r.item_id, r.keys) is not null;
    if v_n <> 0 or not exists (select 1 from public.cache_steered where user_id = v_u and slot = 0 and item_id = v_i) then
      raise exception 'VERIFY(a): after 60 caches % rows still lead', v_n; end if;
    insert into public.player_state (user_id, slot) values (v_u, 1);
    if public.hr_cache_upgrade_for(v_u, 1, v_i, v_k) is distinct from 1 then raise exception 'VERIFY(a): one hero''s memory is another''s'; end if;
    raise exception using errcode = 'P0001', message = 'VERIFIED';
  exception when sqlstate 'P0001' then if sqlerrm <> 'VERIFIED' then raise; end if;
  end;
  if exists (select 1 from auth.users where id = v_u) then raise exception 'VERIFY(c): a probe leaked'; end if;
  if has_table_privilege('authenticated', 'public.cache_steered', 'select') or has_table_privilege('anon', 'public.cache_steered', 'select')
     or not has_function_privilege('authenticated', 'public.hr_cache_open(integer,text,bigint,uuid)', 'execute')
     or has_function_privilege('authenticated', 'public.hr_cache_draw(uuid,integer,text)', 'execute')
     or has_function_privilege('authenticated', 'public.hr_cache_upgrade_for(uuid,integer,text,text[])', 'execute') then raise exception 'VERIFY(c): the grants are wrong'; end if;
  perform set_config('request.jwt.claim.sub', '', true);
end $$;
