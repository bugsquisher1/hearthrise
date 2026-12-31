-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3903-clan-requests.sql — SUPPLY REQUESTS: A MEMBER ASKS THE CLAN FOR GOODS, CLAN MATES SEND THEM
--
-- STATUS: supabase/migration-notes/3903-clan-requests.sql.json (STAGED until the Coordinator applies it). BEHIND THE SWITCH clan_requests, OFF.
-- ORDER: the sequence in this file's name. After 3900 (hr_clan_roster_more) and 3902, which restates it.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- WHAT. A member has one open request: a good and how many, for 48 hours. A clan mate presses Give and the goods go from its Storage to the asker's, up to
--   what is still wanted. The clan's chat says the request, and each giver once. Goods are what the Market lists that is not gear, a cache or an Imbuement.
-- ── CONTRACT ─────────────────────────────────────────────────────────────
--   hr_clan_goods()                                   what can be asked for, with its worth: read when the picker opens    → { ok, goods: [[item, worth]] }
--   hr_clan_ask(p_item text, p_qty int)               posts the caller's request                                          → { ok, supply }
--   hr_clan_ask_cancel()                              takes it back; what was given stays given                           → { ok, supply }
--   hr_clan_give(p_slot int, p_request uuid, p_qty int, p_idem uuid)   the caller's goods to the asker; journalled twice  → the envelope (rule 11), paid
--   hr_clan_roster's `supply`                         the page (hr_clan_supply_view)
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────
-- A give locks both accounts' Storage, the lower id first, then the request's row; the debit is the possession check. The key binds the request and the
-- count. A give past what is still wanted, or past a day's worth, gives what fits and says how many.
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────
-- ITEMS between two accounts of one clan, for nothing, capped by book value a day on both sides from rows that outlive the request and the clan. No gold, gear,
-- cache, Imbuement or untradeable thing. The client sends an item's id, a count, a request's id, a slot and a key. A row in 13-security-list.md.
-- COST: no cron, no envelope section, no poll: the page rides the roster's own read.
-- EDGE: none. REVERSIBLE: re-apply hr_clan_roster_more (3902), drop the functions and the three tables.
-- ════════════════════════════════════════════════════════════════════════
do $mig$
begin
  if to_regprocedure('public.hr_clan_map_view(uuid,uuid)') is null then raise exception 'CLAN-REQUESTS: 3902 comes first'; end if;
  if to_regclass('public.hr_market_items') is null or to_regprocedure('public.hr_storage_room_fits(uuid,text)') is null then raise exception 'CLAN-REQUESTS: the Market''s list or the Storage room is missing'; end if;
end $mig$;

-- ── §1 THE RULE AND THE TABLES ───────────────────────────────────────────────
create table if not exists public.hr_clan_request_rule (
  id        boolean primary key default true check (id),
  switch_id text   not null,
  hours     int    not null check (hours > 0),
  day_value bigint not null check (day_value > 0),
  book_max  bigint not null check (book_max > 0),
  qty_max   int    not null check (qty_max > 0),
  asks_day  int    not null check (asks_day > 0),
  young_days int   not null check (young_days >= 0),
  never     text[] not null
);
insert into public.hr_clan_request_rule (id, switch_id, hours, day_value, book_max, qty_max, asks_day, young_days, never) values (true, 'clan_requests', 48, 30000, 1250, 2000, 4, 3,
  '{hall_key,rooks_whistle,seam_jasper,alpha_fang,verdigris_cake,road_carnelian,bear_claw,mosslight_clump,crown_shard,rat_kings_knot,den_knot,queens_comb}')
  on conflict (id) do update set switch_id = excluded.switch_id, hours = excluded.hours, day_value = excluded.day_value, book_max = excluded.book_max, qty_max = excluded.qty_max, asks_day = excluded.asks_day, young_days = excluded.young_days, never = excluded.never;
create table if not exists public.hr_clan_requests (
  id        uuid primary key default gen_random_uuid(),
  clan_id   uuid references public.clans (id) on delete set null,
  user_id   uuid not null references auth.users (id) on delete cascade,
  name      text,
  item_id   text not null,
  qty       int  not null check (qty > 0),
  given     int  not null default 0,
  made_at   timestamptz not null default now(),
  ends_at   timestamptz not null,
  closed_at timestamptz,
  check (given between 0 and qty), check (ends_at > made_at)
);
create unique index if not exists hr_clan_requests_open on public.hr_clan_requests (user_id) where closed_at is null;
create index if not exists hr_clan_requests_clan on public.hr_clan_requests (clan_id, made_at) where closed_at is null;
create index if not exists hr_clan_requests_made on public.hr_clan_requests (user_id, made_at desc);
create table if not exists public.hr_clan_request_gives (
  id         bigint generated always as identity primary key,
  request_id uuid references public.hr_clan_requests (id) on delete set null,   -- what moved is kept after the request goes
  giver_id   uuid references auth.users (id) on delete set null,
  giver_name text,
  asker_id   uuid not null references auth.users (id) on delete cascade,
  item_id    text not null,
  qty        int    not null check (qty > 0),
  worth      bigint not null check (worth >= 0),
  same_network boolean not null default false,   -- as market_sales has it: read by the owner, refused by nothing
  at         timestamptz not null default now()
);
create index if not exists hr_clan_request_gives_request on public.hr_clan_request_gives (request_id, id);
create index if not exists hr_clan_request_gives_giver on public.hr_clan_request_gives (giver_id, at desc);
create index if not exists hr_clan_request_gives_asker on public.hr_clan_request_gives (asker_id, at desc);
do $mig$
declare v_t text; v_r text;
begin
  foreach v_t in array array['hr_clan_request_rule', 'hr_clan_requests', 'hr_clan_request_gives'] loop
    execute format('alter table public.%I enable row level security', v_t);
    execute format('revoke all on public.%I from public, anon, authenticated, service_role', v_t);
    foreach v_r in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_r) then execute format('revoke all on public.%I from %I', v_t, v_r); end if;
    end loop;
    execute format('comment on table public.%I is %L', v_t, '3903-clan-requests.sql: Supply Requests (src/data/clan-requests.js). Server-only.');
  end loop;
end $mig$;
insert into public.hr_feature_switches (switch_id, scope, note) values
  ('clan_requests', 'off', '3903-clan-requests.sql: who Supply Requests (src/data/clan-requests.js) are open to. Off until the owner has played them.')
  on conflict (switch_id) do nothing;
insert into public.hr_account_data_map (tbl, col, purge, export, also, redact, why) values
  ('hr_clan_requests', 'id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('hr_clan_requests', 'clan_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('hr_clan_requests', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.'),
  ('hr_clan_request_gives', 'request_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('hr_clan_request_gives', 'giver_id', 'clear', 'own', '{giver_name}', '{}', 'What they sent. The receiver''s row stays without the id or the name.'),
  ('hr_clan_request_gives', 'asker_id', 'fk', 'own', '{}', '{giver_name}', 'What they were sent. Goes with the account by its foreign key.')
  on conflict (tbl, col) do update set purge = excluded.purge, export = excluded.export, also = excluded.also, redact = excluded.redact, why = excluded.why;

-- ── §2 THE HELPERS (internal) ────────────────────────────────────────────────
/* what can be asked for: the Market's own list, less gear, caches and Imbuements, up to the dearest the rule allows */
create or replace function public.hr_clan_supply_goods()
returns table (item_id text, worth bigint) language sql stable security definer set search_path = public, pg_catalog as $fn$
  select m.item_id, greatest(m.book, coalesce((select max(o.price) from public.hr_shop_supply_offers o where o.item_id = m.item_id), 0))::bigint from public.hr_market_items m join public.hr_items i on i.item_id = m.item_id cross join public.hr_clan_request_rule r
   where r.id and m.listable and m.book <= r.book_max and (i.kind is null or i.kind = 'ammo') and m.item_id not like 'imbue\_%' and m.item_id <> all (r.never)
$fn$;
/* when an account may send: `young_days` after its first hero was made */
create or replace function public.hr_clan_supply_opens(p_user uuid)
returns timestamptz language sql stable security definer set search_path = public, pg_catalog as $fn$
  select coalesce(min(s.created_at), now()) + make_interval(days => (select r.young_days from public.hr_clan_request_rule r where r.id)) from public.player_state s where s.user_id = p_user
$fn$;
/* an account's worth sent, or received, since the day began */
create or replace function public.hr_clan_supply_day(p_user uuid, p_sent boolean)
returns bigint language sql stable security definer set search_path = public, pg_catalog as $fn$
  select coalesce(sum(g.worth), 0)::bigint from public.hr_clan_request_gives g
   where g.at >= public.hr_utc_day_start(now()) and case when p_sent then g.giver_id = p_user else g.asker_id = p_user end
$fn$;
create or replace function public.hr_clan_supply_view(p_user uuid, p_clan uuid)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
declare r public.hr_clan_request_rule%rowtype;
begin
  -- CLAN-REQUESTS (3903-clan-requests.sql): null while the switch is off for the reader or it is in no clan. `have` is the reader's own Storage.
  select * into r from public.hr_clan_request_rule q where q.id;
  if p_clan is null or not public.hr_feature_on(r.switch_id, p_user) then return null; end if;
  return jsonb_build_object('now_ms', floor(extract(epoch from now()) * 1000)::bigint, 'day_value', r.day_value, 'hours', r.hours,
    'sent', public.hr_clan_supply_day(p_user, true), 'got', public.hr_clan_supply_day(p_user, false),
    'opens_ms', case when public.hr_clan_supply_opens(p_user) > now() then floor(extract(epoch from public.hr_clan_supply_opens(p_user)) * 1000)::bigint end,
    'asks_left', greatest(0, r.asks_day - (select count(*) from public.hr_clan_requests q where q.user_id = p_user and q.made_at >= public.hr_utc_day_start(now())))::int,
    'list', coalesce((select jsonb_agg(jsonb_build_object('id', q.id, 'name', q.name, 'me', q.user_id = p_user, 'item', q.item_id, 'qty', q.qty, 'given', q.given,
        'worth', g0.worth, 'ends_ms', floor(extract(epoch from q.ends_at) * 1000)::bigint, 'have', coalesce((select b.qty from public.account_bank b where b.user_id = p_user and b.item_id = q.item_id), 0),
        'room', greatest(0, r.day_value - public.hr_clan_supply_day(q.user_id, false)),
        'gives', coalesce((select jsonb_agg(jsonb_build_object('name', g.giver_name, 'qty', g.n) order by g.n desc, g.giver_name) from (
            select x.giver_name, sum(x.qty)::int as n from public.hr_clan_request_gives x where x.request_id = q.id group by x.giver_id, x.giver_name) g), '[]'::jsonb))
        order by (q.user_id = p_user) desc, q.made_at)
      from public.hr_clan_requests q join public.hr_clan_supply_goods() g0 on g0.item_id = q.item_id
     where q.clan_id = p_clan and q.closed_at is null and q.ends_at > now() and public.hr_admitted(q.user_id)
       and exists (select 1 from public.clan_members m where m.clan_id = p_clan and m.user_id = q.user_id)), '[]'::jsonb));
end $fn$;
create or replace function public.hr_clan_roster_more(p_user uuid, p_clan uuid)
returns jsonb language sql stable security definer set search_path = public, pg_catalog as $fn$
  -- CLAN-DOORS (3900-clan-doors.sql): keys other files add to hr_clan_roster's answer. Never null. CLAN-MAP (3902-clan-map.sql): `map`.
  -- CLAN-REQUESTS (3903-clan-requests.sql): `supply`.
  select case when p_clan is null then jsonb_build_object('open_clans', (
           select count(*)::int from public.clans c where c.join_policy = 'open'
              and (select count(*) from public.clan_members m where m.clan_id = c.id) < public.hr_clan_cap()
              and exists (select 1 from public.clan_members m where m.clan_id = c.id and public.hr_clan_hunted(m.user_id, 3))))
         else '{}'::jsonb end
      || jsonb_strip_nulls(jsonb_build_object('map', public.hr_clan_map_view(p_user, p_clan), 'supply', public.hr_clan_supply_view(p_user, p_clan)))
$fn$;
/* what every press checks first: signed in, the switch, the clan; or a refusal */
create or replace function public.hr_clan_supply_begin(out v_no jsonb, out v_clan uuid)
returns record language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
declare v_uid uuid := auth.uid();
begin
  -- CLAN-REQUESTS (3903-clan-requests.sql); the presses ask the gates themselves
  if v_uid is null then v_no := jsonb_build_object('ok', false, 'error', 'not_signed_in'); return; end if;
  if not public.hr_feature_on((select q.switch_id from public.hr_clan_request_rule q where q.id), v_uid) then v_no := jsonb_build_object('ok', false, 'error', 'clan_requests_closed'); return; end if;
  select m.clan_id into v_clan from public.clan_members m where m.user_id = v_uid;
  if v_clan is null then v_no := jsonb_build_object('ok', false, 'error', 'not_member'); return; end if;
  if public.hr_gm_walled(v_uid) then v_no := jsonb_build_object('ok', false, 'error', 'gm_walled'); return; end if;
  if not public.hr_market_eligible(v_uid) then v_no := jsonb_build_object('ok', false, 'error', 'clan_request_level'); end if;
end $fn$;

-- ── §3 THE PRESSES ───────────────────────────────────────────────────────────
create or replace function public.hr_clan_goods()
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare b record;
begin
  perform public.hr_access_check();
  if auth.uid() is not null and not public.hr_rate_ok(auth.uid(), 'clan:goods', 10, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  -- CLAN-REQUESTS (3903-clan-requests.sql): a list, the same for everyone
  b := public.hr_clan_supply_begin();
  if b.v_no is not null then return b.v_no; end if;
  return jsonb_build_object('ok', true, 'goods', (select jsonb_agg(jsonb_build_array(g.item_id, g.worth) order by g.item_id) from public.hr_clan_supply_goods() g));
end $fn$;
create or replace function public.hr_clan_ask(p_item text, p_qty int)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare b record; v_uid uuid := auth.uid(); r public.hr_clan_request_rule%rowtype; v_worth bigint; v_name text;
begin
  perform public.hr_access_check();
  if v_uid is not null and not public.hr_rate_ok(v_uid, 'clan:supply', 30, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  -- CLAN-REQUESTS (3903-clan-requests.sql)
  b := public.hr_clan_supply_begin();
  if b.v_no is not null then return b.v_no; end if;
  select * into r from public.hr_clan_request_rule q where q.id;
  select g.worth into v_worth from public.hr_clan_supply_goods() g where g.item_id = p_item;
  if v_worth is null then return jsonb_build_object('ok', false, 'error', 'clan_request_item'); end if;
  if p_qty is null or p_qty < 1 or p_qty > r.qty_max or p_qty * v_worth > r.day_value then return jsonb_build_object('ok', false, 'error', 'clan_request_large'); end if;
  perform pg_advisory_xact_lock(hashtextextended('hr:clan_request:' || v_uid::text, 0));
  update public.hr_clan_requests q set closed_at = q.ends_at where q.user_id = v_uid and q.closed_at is null and q.ends_at <= now();
  /* asked in a clan since left: closed here, or it would hold the one place */
  update public.hr_clan_requests q set closed_at = now() where q.user_id = v_uid and q.closed_at is null and q.clan_id is distinct from b.v_clan;
  if exists (select 1 from public.hr_clan_requests q where q.user_id = v_uid and q.closed_at is null) then return jsonb_build_object('ok', false, 'error', 'clan_request_open'); end if;
  if (select count(*) from public.hr_clan_requests q where q.user_id = v_uid and q.made_at >= public.hr_utc_day_start(now())) >= r.asks_day then return jsonb_build_object('ok', false, 'error', 'clan_request_wait'); end if;
  if not public.hr_storage_room_fits(v_uid, p_item) then return jsonb_build_object('ok', false, 'error', 'storage_full'); end if;
  delete from public.hr_clan_requests q where q.user_id = v_uid and q.closed_at < now() - interval '30 days';   -- the journal keeps what moved
  v_name := public.hr_social_name(v_uid);
  insert into public.hr_clan_requests (clan_id, user_id, name, item_id, qty, ends_at) values (b.v_clan, v_uid, v_name, p_item, p_qty, now() + make_interval(hours => r.hours));
  perform public.hr_clan_notice(b.v_clan, v_name, 'requests ' || (select i.name from public.hr_items i where i.item_id = p_item) || ' ×' || p_qty || '.');
  perform public.hr_clan_map_tell(b.v_clan, v_uid, 'supply', v_name);
  return jsonb_build_object('ok', true, 'supply', public.hr_clan_supply_view(v_uid, b.v_clan));
end $fn$;
create or replace function public.hr_clan_ask_cancel()
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare b record;
begin
  perform public.hr_access_check();
  if auth.uid() is not null and not public.hr_rate_ok(auth.uid(), 'clan:supply', 30, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  -- CLAN-REQUESTS (3903-clan-requests.sql)
  b := public.hr_clan_supply_begin();
  if b.v_no is not null then return b.v_no; end if;
  update public.hr_clan_requests q set closed_at = now() where q.user_id = auth.uid() and q.closed_at is null;
  return jsonb_build_object('ok', true, 'supply', public.hr_clan_supply_view(auth.uid(), b.v_clan));
end $fn$;
create or replace function public.hr_clan_give(p_slot int, p_request uuid, p_qty int, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare c_verb constant text := 'clan_give'; v_uid uuid := auth.uid(); v_key text; b record; r public.hr_clan_request_rule%rowtype; q public.hr_clan_requests%rowtype;
  v_r jsonb; v_worth bigint; v_n bigint; v_name text; v_first boolean; v_out jsonb; v_other uuid; v_bad text;
begin
  -- CLAN-REQUESTS (3903-clan-requests.sql): the caller's goods to a clan mate's Storage, as many as are wanted and both days allow
  if v_uid is not null and not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 or not exists (select 1 from public.player_state s where s.user_id = v_uid and s.slot = p_slot) then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_request is null or p_qty is null or p_qty < 1 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_qty')); end if;
  v_key := c_verb || ':' || p_request::text || ':' || p_qty::text;
  select x.user_id into v_other from public.hr_clan_requests x where x.id = p_request;
  /* the caller's Storage is waited for, the asker's only tried: the job sweep holds many accounts' at once, and waiting for a second one could deadlock with it */
  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));
  if v_other is not null and v_other <> v_uid and not pg_try_advisory_xact_lock(hashtextextended('hr:depot:' || v_other::text, 0)) then return jsonb_build_object('ok', false, 'error', 'intent_in_flight'); end if;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_key);
  if v_r is not null then
    return case when coalesce(v_r->>'ok', 'false') = 'true' then public.hr_state_of(v_uid, p_slot) || v_r || jsonb_build_object('replayed', true) else public.hr_note_rejection(c_verb, p_slot, v_r) end; end if;
  b := public.hr_clan_supply_begin();
  if b.v_no is not null then return public.hr_note_rejection(c_verb, p_slot, b.v_no); end if;
  select * into r from public.hr_clan_request_rule x where x.id;
  select * into q from public.hr_clan_requests x where x.id = p_request and x.clan_id = b.v_clan and x.closed_at is null and x.ends_at > now() for update;
  select g.worth into v_worth from public.hr_clan_supply_goods() g where g.item_id = q.item_id;
  v_bad := case
    when q.id is null or v_worth is null or not public.hr_admitted(q.user_id) or not exists (select 1 from public.clan_members m where m.clan_id = b.v_clan and m.user_id = q.user_id) then 'clan_request_gone'
    when q.user_id = v_uid then 'clan_request_own'
    when public.hr_clan_supply_opens(v_uid) > now() then 'clan_give_new'
    when exists (select 1 from public.player_item_rules x where x.user_id = v_uid and x.item_id = q.item_id and x.locked) then 'item_locked'
    when public.hr_gm_walled(q.user_id) then 'gm_walled'
    when r.day_value - public.hr_clan_supply_day(v_uid, true) < v_worth then 'clan_give_cap'
    when r.day_value - public.hr_clan_supply_day(q.user_id, false) < v_worth then 'clan_got_cap'
    when not public.hr_storage_room_fits(q.user_id, q.item_id) then 'clan_give_room' end;
  if v_bad is not null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', v_bad)); end if;
  v_n := least(p_qty, q.qty - q.given, (r.day_value - public.hr_clan_supply_day(v_uid, true)) / v_worth, (r.day_value - public.hr_clan_supply_day(q.user_id, false)) / v_worth);
  update public.account_bank x set qty = x.qty - v_n, updated_at = now() where x.user_id = v_uid and x.item_id = q.item_id and x.qty > v_n;
  if not found then
    delete from public.account_bank x where x.user_id = v_uid and x.item_id = q.item_id and x.qty = v_n;
    if not found then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'clan_give_short')); end if;
  end if;
  insert into public.account_bank as x (user_id, item_id, qty) values (q.user_id, q.item_id, v_n) on conflict (user_id, item_id) do update set qty = x.qty + excluded.qty, updated_at = now();
  v_name := public.hr_social_name(v_uid);
  v_first := not exists (select 1 from public.hr_clan_request_gives x where x.request_id = q.id and x.giver_id = v_uid);
  insert into public.hr_clan_request_gives (request_id, giver_id, giver_name, asker_id, item_id, qty, worth, same_network) values (q.id, v_uid, v_name, q.user_id, q.item_id, v_n, v_n * v_worth, public.hr_market_same_network(v_uid, q.user_id));
  update public.hr_clan_requests x set given = x.given + v_n, closed_at = case when x.given + v_n >= x.qty then now() end where x.id = q.id;
  insert into public.player_ledger (user_id, slot, kind, intent, item_id, qty, gold, gold_in, xp_in, qty_in, gems_in, meta) values
    (v_uid, p_slot, 'trade', c_verb, q.item_id, -v_n, 0, 0, 0, 0, 0, jsonb_build_object('reason', c_verb, 'from', 'storage', 'request', q.id)),
    (q.user_id, public.hr_social_slot(q.user_id), 'trade', 'clan_given', q.item_id, v_n, 0, 0, 0, 0, 0, jsonb_build_object('reason', 'clan_given', 'to', 'storage', 'request', q.id, 'transfer', true));
  if v_first then perform public.hr_clan_notice(b.v_clan, v_name, 'sent ' || (select i.name from public.hr_items i where i.item_id = q.item_id) || ' ×' || v_n || ' to ' || q.name || '.'); end if;
  perform public.hr_clan_nudge(q.user_id, v_uid, (select jsonb_build_object('kind', case when q.given + v_n >= q.qty then 'filled' else 'given' end, 'clan', c.name, 'tag', c.tag, 'clan_id', c.id, 'by', v_name) from public.clans c where c.id = b.v_clan));
  v_out := jsonb_build_object('ok', true, 'paid', jsonb_build_object('item', q.item_id, 'qty', v_n));   -- what went, by the browser's one press reader
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at) values (v_uid, p_idem, p_slot, v_key, v_out, now()) on conflict (user_id, intent_id) do nothing;
  return public.hr_state_of(v_uid, p_slot) || v_out;
end $fn$;

do $grants$
declare v_sig text; v_role text;
begin
  for v_sig in select p.oid::regprocedure::text from pg_proc p where p.pronamespace = 'public'::regnamespace and (p.proname like 'hr\_clan\_supply%' or p.proname in ('hr_clan_goods', 'hr_clan_ask', 'hr_clan_ask_cancel', 'hr_clan_give', 'hr_clan_roster_more')) loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
end $grants$;
grant execute on function public.hr_clan_goods(), public.hr_clan_ask(text, int), public.hr_clan_ask_cancel(), public.hr_clan_give(int, uuid, int, uuid) to authenticated;
delete from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname in ('hr_clan_goods', 'hr_clan_ask', 'hr_clan_ask_cancel', 'hr_clan_give');
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_clan_goods', '', 'authenticated', 'added 3903-clan-requests.sql: what a member can ask the clan for; a catalogue read, 10/min'),
  ('hr_clan_ask', 'p_item text, p_qty integer', 'authenticated', 'added 3903-clan-requests.sql: posts the caller''s one request, behind clan_requests; no value moves; 30/min'),
  ('hr_clan_ask_cancel', '', 'authenticated', 'added 3903-clan-requests.sql: takes the caller''s request back; no value moves; 30/min'),
  ('hr_clan_give', 'p_slot integer, p_request uuid, p_qty integer, p_idem uuid', 'authenticated', 'added 3903-clan-requests.sql: goods from the caller''s Storage to the asking clan mate''s, capped by worth a day on both sides; journalled');

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe row rolled back ───────
-- (a) no client role reaches a table or a helper; the switch ships off and off means nothing; no gear, cache, Imbuement or untradeable thing is a good
-- (b) one request an account; a forged item, count or worth is refused; the clan is told once
-- (c) a give moves exactly what is wanted, once a key, journalled on both sides; not one's own, not from outside the clan, not what is not held
-- (d) the day's worth holds on both sides, and still holds after the clan is gone
do $chk$
declare
  c_u constant uuid[] := array['000000c0-0000-4000-a000-000003903001', '000000c0-0000-4000-a000-000003903002', '000000c0-0000-4000-a000-000003903003']::uuid[];
  r public.hr_clan_request_rule%rowtype; v jsonb; v_s text; v_t text; v_i int; v_clan uuid; v_item text; v_worth bigint; v_req uuid; v_key uuid := gen_random_uuid(); v_max int;
begin
  perform public.hr_assert_grant_hygiene(true);
  foreach v_s in array array['anon', 'authenticated', 'service_role'] loop
    for v_t in select c.oid::regclass::text from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and c.relname like 'hr\_clan\_request%' loop
      if has_table_privilege(v_s, v_t::regclass, 'select,insert,update,delete') then raise exception 'clan-requests §4(a): % reaches %', v_s, v_t; end if;
    end loop;
    for v_t in select p.oid::regprocedure::text from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname like 'hr\_clan\_supply%' loop
      if has_function_privilege(v_s, v_t::regprocedure, 'execute') then raise exception 'clan-requests §4(a): % and %', v_s, v_t; end if;
    end loop;
  end loop;
  if exists (select 1 from public.hr_clan_supply_goods() g join public.hr_items i on i.item_id = g.item_id where not i.tradeable or i.kind in ('weapon', 'armor', 'offhand', 'jewelry', 'cache', 'key', 'training', 'trophy') or g.item_id like 'imbue\_%' or g.worth < 1)
     or (select count(*) from public.hr_clan_supply_goods()) < 100 then raise exception 'clan-requests §4(a): the goods are wrong'; end if;
  select * into r from public.hr_clan_request_rule where id;
  begin
    for v_i in 1 .. 3 loop
      insert into auth.users (id) values (c_u[v_i]) on conflict (id) do nothing;
      insert into public.hr_access_allowlist (user_id, note) values (c_u[v_i], 'clan-requests §4 probe') on conflict (user_id) do nothing;
      perform set_config('request.jwt.claim.sub', c_u[v_i]::text, true), set_config('request.jwt.claims', jsonb_build_object('sub', c_u[v_i], 'role', 'authenticated')::text, true);
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'clan-requests §4 harness: hr_create_character refused: %', v; end if;
      update public.player_state set level_xp = public.hr_char_xp_for_level(25), created_at = now() - interval '30 days' where user_id = c_u[v_i];
      if v_i = 1 then insert into public.clans (name, tag, created_by) values ('Zq Supply Hall', 'ZQS', c_u[1]) returning id into v_clan; end if;
      if v_i < 3 then insert into public.clan_members (clan_id, user_id, role) values (v_clan, c_u[v_i], case v_i when 1 then 'leader' else 'member' end); end if;
    end loop;
    select g.item_id, g.worth into v_item, v_worth from public.hr_clan_supply_goods() g where g.worth between 100 and 300 order by g.item_id limit 1;
    v_max := (r.day_value / v_worth)::int;
    insert into public.account_bank (user_id, item_id, qty) values (c_u[2], v_item, 5000), (c_u[3], v_item, 5000);
    -- as c_u[1]
    perform set_config('request.jwt.claim.sub', c_u[1]::text, true), set_config('request.jwt.claims', jsonb_build_object('sub', c_u[1], 'role', 'authenticated')::text, true);
    update public.hr_feature_switches set scope = 'off', accounts = '{}' where switch_id = r.switch_id;
    if public.hr_clan_supply_view(c_u[1], v_clan) is not null or public.hr_clan_ask(v_item, 5)->>'error' is distinct from 'clan_requests_closed' then raise exception 'clan-requests §4(a): something is open with the switch off'; end if;
    update public.hr_feature_switches set scope = 'everyone' where switch_id = r.switch_id;
    -- (b)
    if public.hr_clan_ask('steel_sword', 1)->>'error' is distinct from 'clan_request_item' or public.hr_clan_ask(v_item, v_max + 1)->>'error' is distinct from 'clan_request_large' or public.hr_clan_ask(v_item, -5)->>'error' is distinct from 'clan_request_large' then
      raise exception 'clan-requests §4(b): a forged request stands'; end if;
    v := public.hr_clan_ask(v_item, 40);
    if v->>'ok' is distinct from 'true' or jsonb_array_length(v->'supply'->'list') <> 1 or public.hr_clan_ask(v_item, 1)->>'error' is distinct from 'clan_request_open' then raise exception 'clan-requests §4(b): the request answered %', v; end if;
    select q.id into v_req from public.hr_clan_requests q where q.user_id = c_u[1] and q.closed_at is null;
    if (select count(*) from public.chat_messages c where c.channel = 'clan:' || v_clan and c.body like 'requests % ×40.') <> 1 then raise exception 'clan-requests §4(b): the clan was not told once'; end if;
    -- (c)
    if public.hr_clan_give(0, v_req, 5, gen_random_uuid())->>'error' is distinct from 'clan_request_own' then raise exception 'clan-requests §4(c): one''s own request is filled'; end if;
    perform set_config('request.jwt.claim.sub', c_u[3]::text, true), set_config('request.jwt.claims', jsonb_build_object('sub', c_u[3], 'role', 'authenticated')::text, true);
    if public.hr_clan_give(0, v_req, 5, gen_random_uuid())->>'error' is distinct from 'not_member' then raise exception 'clan-requests §4(c): a stranger gives'; end if;
    perform set_config('request.jwt.claim.sub', c_u[2]::text, true), set_config('request.jwt.claims', jsonb_build_object('sub', c_u[2], 'role', 'authenticated')::text, true);
    v := public.hr_clan_give(0, v_req, 15, v_key);
    if (v->'paid'->>'qty')::int is distinct from 15 or public.hr_clan_give(0, v_req, 15, v_key)->>'replayed' is distinct from 'true' or public.hr_clan_give(0, v_req, 16, v_key)->>'error' is distinct from 'intent_mismatch' then raise exception 'clan-requests §4(c): the give answered %', v - 'state'; end if;
    v := public.hr_clan_give(0, v_req, 900, gen_random_uuid());
    if (v->'paid'->>'qty')::int is distinct from 25 or (select b.qty from public.account_bank b where b.user_id = c_u[1] and b.item_id = v_item) is distinct from 40 or (select b.qty from public.account_bank b where b.user_id = c_u[2] and b.item_id = v_item) is distinct from 4960
       or (select sum(l.qty) from public.player_ledger l where l.user_id = c_u[1] and l.intent = 'clan_given') is distinct from 40 or (select sum(l.qty) from public.player_ledger l where l.user_id = c_u[2] and l.intent = 'clan_give') is distinct from -40
       or public.hr_clan_give(0, v_req, 1, gen_random_uuid())->>'error' is distinct from 'clan_request_gone' then raise exception 'clan-requests §4(c): the goods do not add up: %', v->'paid'; end if;
    -- (d)
    perform set_config('request.jwt.claim.sub', c_u[1]::text, true), set_config('request.jwt.claims', jsonb_build_object('sub', c_u[1], 'role', 'authenticated')::text, true);
    v := public.hr_clan_ask(v_item, v_max);
    select q.id into v_req from public.hr_clan_requests q where q.user_id = c_u[1] and q.closed_at is null;
    perform set_config('request.jwt.claim.sub', c_u[2]::text, true), set_config('request.jwt.claims', jsonb_build_object('sub', c_u[2], 'role', 'authenticated')::text, true);
    v := public.hr_clan_give(0, v_req, v_max, gen_random_uuid());
    if (v->'paid'->>'qty')::int is distinct from v_max - 40 or public.hr_clan_give(0, v_req, 1, gen_random_uuid())->>'error' is distinct from 'clan_give_cap' then raise exception 'clan-requests §4(d): past the day''s worth %', v->'paid'; end if;
    delete from public.clans where id = v_clan;
    if public.hr_clan_supply_day(c_u[2], true) <> v_max * v_worth or public.hr_clan_supply_day(c_u[1], false) <> v_max * v_worth then raise exception 'clan-requests §4(d): the day is forgotten with the clan'; end if;
    raise exception 'clan-requests §4 rollback';
  exception when others then
    if sqlerrm <> 'clan-requests §4 rollback' then raise; end if;
  end;
end $chk$;
