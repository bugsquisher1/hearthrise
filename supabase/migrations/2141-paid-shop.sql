-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2141-paid-shop.sql — THE PAID SHOP, CLOSED: WHO OWNS WHAT, THE PURCHASE LOG, AND THE ONE DOOR A PAYMENT COMES IN BY.
--
-- STATUS: supabase/migration-notes/2141-paid-shop.sql.json (STAGED). ORDER: after 2140-paid-shop-catalogue.generated.sql. One transaction
--   by the apply tool, no begin/commit. EDGE: shop-checkout and shop-webhook (new, not deployed). CLIENT: none has to land first.
-- REAL MONEY: on the pre-EA Security list (docs/design/redesign/13-security-list.md).
--
-- ── EVERYTHING HERE IS OFF ───────────────────────────────────────────────────
--   hr_feature_switches 'paid_shop' lands `off`: nobody can start a purchase. hr_flags 'paid_door' lands false: nobody is asked to buy the
--   game. hr_shop_rule.mode lands `test`, and a test purchase can only start while the switch names single accounts, so pretend money
--   can never buy anything on an open shop. With no webhook secret in the Vault every payment message is refused.
--
-- ── THE CONTRACT ────────────────────────────────────────────────────────────
--   hr_shop_checkout(product, price seen, agree, idem)   client. Writes ONE open order at the SERVER's price and answers it. Grants nothing.
--   hr_shop_event(body, signature)                       anon, for the shop-webhook function. THE ONLY WAY AN ORDER BECOMES PAID. It checks
--       the provider's signature itself (HMAC-SHA256 over "<t>.<raw body>", 5 minutes of tolerance, the secret in the Vault), then the
--       order id, the amount, the currency, the absence of a discount, and that a test message only ever pays a test order. One message
--       id counts once. A refund or a lost dispute takes back everything the order gave; an open dispute suspends it, a won one restores it.
--   hr_shop_state()                                      client read. Prices for this account, what it owns, its purchase log.
--   hr_shop_premium_start(slot, idem)                    client. Starts 30 banked days. Answers the envelope.
--   hr_shop_show(slot, what, on, idem)                   client. A hero wears the founder title, or stands on the Founders' Stone.
--   hr_shop_stone()                                      client read. The names their owners put on the Founders' Stone.
--   Owner only, for the day the shop opens: hr_shop_set_mode(mode), hr_shop_open_door() (lets every account that exists in free, then asks
--   new ones to buy), hr_shop_attention() (payments a person has to look at: paid twice, sold out, an upgrade whose base was refunded).
--
-- ── WHAT AN ACCOUNT OWNS IS COMPUTED, NEVER ADDED ─────────────────────────────
--   hr_shop_recompute(user) reads the account's PAID orders of the current mode and rewrites account_shop whole. A pack counts from
--   nothing or from the exact tier its upgrade was priced on, so refunding the base of a cheap upgrade leaves no pack behind.
--
-- ── CONCURRENCY ────────────────────────────────────────────────────────────
--   Every writer takes 'hr:shop:<account>' first, then (a capped pack only) 'hr:shop:cap'. The message id is inserted before its order is
--   read, so two copies of one message serialize on that key. The hero lock (Premium start, title) is taken before the account's.
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
--   One RPC anon can reach, which does nothing without a valid signature. A client names a product id, a price that is only compared, a
--   slot and an idempotency key. No client value reaches a grant. No body of a payment message is stored (it holds the buyer's address).
--
-- ── ROLLBACK ────────────────────────────────────────────────────────────────
--   Restate the eight bodies from their pre-images (the md5s in §0), drop the RPCs and their baseline rows, delete the switch and the flag.
--   KEEP shop_orders and shop_journal: they are payment records.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PINS ─────────────────────────────────────────────
do $mig$
declare r record; v_md5 text;
begin
  if to_regclass('public.hr_shop_products') is null or to_regclass('public.hr_shop_tier_looks') is null then
    raise exception 'PRECONDITION: apply 2140-paid-shop-catalogue.generated.sql first'; end if;
  if to_regclass('public.hr_account_data_map') is null or to_regclass('public.hr_feature_switches') is null
     or to_regclass('public.hr_flags') is null or to_regclass('public.hr_gm_accounts') is null
     or to_regprocedure('public.hr_account_purge_admits(jsonb,jsonb,text[],text[])') is null
     or to_regprocedure('public.hr_town_look_touch(uuid,integer)') is null or to_regprocedure('public.hr_hunt_lock(uuid,integer)') is null then
    raise exception 'PRECONDITION: a table or helper this file uses is absent'; end if;
  -- Each restated body is its known pre-image or this file's own; anything else was moved by another lane and would be lost.
  for r in select * from (values
    ('public.hr_admitted(uuid)', 'dc45d302dd4a8a6fdc8efa6baa933929'),
    ('public.hr_access_check()', '1d0bc14692c0bb5f16e583554d8b26a9'),
    ('public.hr_premium_until(uuid,integer)', '4b353ab5a31c79d1aac3afb10ac11a13'),
    ('public.hr_premium_view(uuid,integer)', '4c05b2f18fac2a06b2fb9873f294fd17'),
    ('public.hr_title_of(uuid,integer)', '0b93279b0ac042df02f4c0199277a30f'),
    ('public.hr_titles_view(uuid,integer)', '73ab6e22019d0a5a9838d02568367370'),
    ('public.hr_title_wear(integer,text,uuid)', '88704ecf20129786044dc5bfaba90a05'),
    ('public.hr_outfit_owned(uuid,integer)', 'ba159ebb662c705f375b29a56408551f')
  ) p(sig, pre) loop
    select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure(r.sig);
    if v_md5 is null or (v_md5 <> r.pre and not exists (select 1 from pg_proc where oid = to_regprocedure(r.sig) and position('2141-paid-shop.sql' in prosrc) > 0)) then
      raise exception 'PRECONDITION: % is not the body this file restates (md5 %): re-derive it', r.sig, v_md5; end if;
  end loop;
end $mig$;

-- ── §1 THE TABLES ─────────────────────────────────────────────────────────────
create table if not exists public.hr_shop_rule (
  only_row     boolean     primary key default true check (only_row),
  mode         text        not null default 'test' check (mode in ('test', 'live')),
  packs_end_at timestamptz,
  terms        text        not null default 'draft-1' check (terms ~ '^[a-z0-9.-]{1,32}$')
);
insert into public.hr_shop_rule (only_row) values (true) on conflict (only_row) do nothing;

create table if not exists public.shop_orders (
  id           uuid        primary key default gen_random_uuid(),
  user_id      uuid        not null,
  idem         uuid        not null,
  product      text        not null check (product ~ '^[a-z0-9_]{1,40}$'),
  kind         text        not null check (kind in ('tier', 'look', 'premium')),
  from_tier    int         not null default 0 check (from_tier >= 0),
  to_tier      int         check (to_tier > from_tier),
  look         text,
  days         int         not null check (days >= 0),
  cents        int         not null check (cents between 1 and 50000),
  mode         text        not null check (mode in ('test', 'live')),
  terms        text        not null,
  -- open: waiting for a payment. replaced: the player chose something else. unusable: paid, but it could not be given; refund it.
  status       text        not null default 'open' check (status in ('open', 'replaced', 'paid', 'disputed', 'refunded', 'unusable')),
  attention    text        check (attention ~ '^[a-z_]{1,40}$'),
  payment_ref  text        check (length(payment_ref) <= 255),
  dispute_ref  text        check (length(dispute_ref) <= 255),
  dispute_done boolean     not null default false,
  refund_cents int         not null default 0 check (refund_cents >= 0),
  opened_at    timestamptz not null default now(),
  expires_at   timestamptz not null,
  paid_at      timestamptz,
  ended_at     timestamptz,
  constraint shop_orders_key unique (user_id, idem),
  constraint shop_orders_shape check ((kind = 'tier') = (to_tier is not null) and (kind = 'look') = (look is not null))
);
create unique index if not exists shop_orders_payment on public.shop_orders (payment_ref) where payment_ref is not null;
create unique index if not exists shop_orders_one_open on public.shop_orders (user_id) where status = 'open';
create index if not exists shop_orders_user on public.shop_orders (user_id, opened_at);
create index if not exists shop_orders_attention on public.shop_orders (attention) where attention is not null;
comment on table public.shop_orders is
  '2141-paid-shop.sql: one row a purchase started. It becomes paid only through hr_shop_event (a verified payment message). No foreign key '
  'to the account: a payment record outlives it, under the stand-in.';

create table if not exists public.shop_journal (
  id       bigint      generated always as identity primary key,
  user_id  uuid        not null,
  order_id uuid,
  kind     text        not null check (kind in ('paid', 'unusable', 'refunded', 'partial_refund', 'disputed', 'dispute_won', 'dispute_lost', 'second_payment', 'mismatch', 'premium_started')),
  product  text,
  cents    int,
  days     int,
  event_id text,
  at       timestamptz not null default now()
);
create index if not exists shop_journal_user on public.shop_journal (user_id, id);
comment on table public.shop_journal is '2141-paid-shop.sql: every movement of real money and of what it bought, APPEND-ONLY, no retention window.';

create table if not exists public.shop_events (
  id       text        primary key check (length(id) between 1 and 255),
  type     text        not null check (length(type) <= 80),
  outcome  text        not null check (outcome ~ '^[a-z_]{1,40}$'),
  order_id uuid,
  at       timestamptz not null default now()
);
comment on table public.shop_events is '2141-paid-shop.sql: the payment messages already counted, by the provider''s id, so a repeat changes nothing. Never the message itself.';

create table if not exists public.account_shop (
  user_id       uuid        primary key references auth.users (id) on delete cascade,
  tier          int         not null default 0 check (tier >= 0),
  looks         text[]      not null default '{}',
  days_granted  int         not null default 0 check (days_granted >= 0),
  days_started  int         not null default 0 check (days_started between 0 and days_granted),
  premium_until timestamptz,
  title_slots   int[]       not null default '{}' check (title_slots <@ array[0,1,2,3,4,5]),
  stone_slot    int         check (stone_slot between 0 and 5),
  version       bigint      not null default 1,
  updated_at    timestamptz not null default now()
);
comment on table public.account_shop is
  '2141-paid-shop.sql: what an account''s paid orders add up to (hr_shop_recompute, its only writer besides the Premium start and the founder choices).';

create table if not exists public.hr_shop_entry (
  user_id uuid        primary key references auth.users (id) on delete cascade,
  reason  text        not null check (reason in ('paid', 'tester')),
  at      timestamptz not null default now()
);
comment on table public.hr_shop_entry is
  '2141-paid-shop.sql: the accounts that may enter while hr_flags paid_door is on: they own the game, or were here before it was sold. An '
  'account reads its own row (hr_access_check runs as the player).';

create or replace function public.hr_shop_journal_frozen()
returns trigger language plpgsql set search_path = public, pg_catalog as $fn$
begin
  -- PAID-SHOP (2141-paid-shop.sql): a payment record is corrected by a new row. A purged owner's row stays under the stand-in (1322).
  if tg_op = 'UPDATE' then
    if public.hr_account_purge_admits(to_jsonb(old), to_jsonb(new), array['user_id'], '{}'::text[]) then return new; end if;
  end if;
  raise exception 'shop_journal is append-only (attempted %)', tg_op using errcode = 'check_violation';
end $fn$;
drop trigger if exists hr_shop_journal_frozen on public.shop_journal;
create trigger hr_shop_journal_frozen before update or delete on public.shop_journal for each row execute function public.hr_shop_journal_frozen();
drop trigger if exists hr_shop_journal_no_truncate on public.shop_journal;
create trigger hr_shop_journal_no_truncate before truncate on public.shop_journal for each statement execute function public.hr_shop_journal_frozen();

create or replace function public.hr_shop_orders_kept()
returns trigger language plpgsql set search_path = public, pg_catalog as $fn$
begin
  -- PAID-SHOP (2141-paid-shop.sql): an order is never deleted, and what was agreed (product, price, tiers, mode, terms) never changes.
  if tg_op = 'UPDATE' and (to_jsonb(new) - array['user_id', 'status', 'attention', 'payment_ref', 'dispute_ref', 'dispute_done', 'refund_cents', 'expires_at', 'paid_at', 'ended_at'])
                        = (to_jsonb(old) - array['user_id', 'status', 'attention', 'payment_ref', 'dispute_ref', 'dispute_done', 'refund_cents', 'expires_at', 'paid_at', 'ended_at'])
     and (new.user_id = old.user_id or public.hr_account_purge_admits(to_jsonb(old), to_jsonb(new), array['user_id'], '{}'::text[])) then return new; end if;
  raise exception 'shop_orders keeps what was agreed (attempted %)', tg_op using errcode = 'check_violation';
end $fn$;
drop trigger if exists hr_shop_orders_kept on public.shop_orders;
create trigger hr_shop_orders_kept before update or delete on public.shop_orders for each row execute function public.hr_shop_orders_kept();
drop trigger if exists hr_shop_orders_no_truncate on public.shop_orders;
create trigger hr_shop_orders_no_truncate before truncate on public.shop_orders for each statement execute function public.hr_shop_orders_kept();

do $mig$
declare v_t text;
begin
  foreach v_t in array array['hr_shop_rule', 'shop_orders', 'shop_journal', 'shop_events', 'account_shop', 'hr_shop_entry'] loop
    execute format('alter table public.%I enable row level security', v_t);
    execute format('revoke all on public.%I from public, anon, authenticated, service_role', v_t);
  end loop;
end $mig$;
-- hr_access_check and hr_admitted run with the player's own rights: they may read whether THEY are let in, as hr_access_allowlist.
grant select (user_id) on public.hr_shop_entry to authenticated;
drop policy if exists hr_shop_entry_own on public.hr_shop_entry;
create policy hr_shop_entry_own on public.hr_shop_entry for select to authenticated using (user_id = (select auth.uid()));

insert into public.hr_account_data_map (tbl, col, purge, export, also, redact, why) values
  ('shop_orders', 'user_id', 'stand_in', 'own', '{}', '{idem}', 'KEPT, ANONYMIZED: a payment record (tax, refunds, disputes). Kept under the stand-in.'),
  ('shop_orders', 'id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('shop_orders', 'idem', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('shop_journal', 'user_id', 'stand_in', 'own', '{}', '{}', 'KEPT, ANONYMIZED: a payment record (tax, refunds, disputes). Kept under the stand-in.'),
  ('shop_journal', 'order_id', 'none', 'no', '{}', '{}', 'An order''s id. Names no account.'),
  ('shop_events', 'order_id', 'none', 'no', '{}', '{}', 'An order''s id. Names no account.'),
  ('account_shop', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.'),
  ('hr_shop_entry', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.')
  on conflict (tbl, col) do update set purge = excluded.purge, export = excluded.export, also = excluded.also, redact = excluded.redact, why = excluded.why;

-- THE TWO SWITCHES, BOTH OFF. A second apply never moves them.
insert into public.hr_feature_switches (switch_id, scope, note) values
  ('paid_shop', 'off', '2141-paid-shop.sql: the paid shop. While hr_shop_rule.mode is test, only `accounts` can start a (pretend) purchase')
  on conflict (switch_id) do nothing;
insert into public.hr_flags (key, enabled) values ('paid_door', false) on conflict (key) do nothing;

-- ── §2 WHAT AN ACCOUNT OWNS ───────────────────────────────────────────────────
create or replace function public.hr_shop_title(p_user uuid, p_slot int)
returns text language sql stable security definer set search_path = public, pg_catalog as $fn$
  select p.title from public.account_shop a join public.hr_shop_products p on p.tier = a.tier
   where a.user_id = p_user and p_slot = any (a.title_slots)
$fn$;

create or replace function public.hr_shop_recompute(p_user uuid)
returns int language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  v_mode text; o record; v_tier int := 0; v_days int := 0; v_looks text[] := '{}'; v_was public.account_shop%rowtype; v_short int := 0; v_s int;
begin
  -- PAID-SHOP (2141-paid-shop.sql): the caller holds hr:shop:<account>. Everything the paid orders give, from zero, every time.
  select r.mode into v_mode from public.hr_shop_rule r;
  for o in select * from public.shop_orders s where s.user_id = p_user and s.status = 'paid' and s.mode = v_mode order by s.paid_at, s.opened_at, s.id loop
    if o.kind = 'premium' then v_days := v_days + o.days;
    elsif o.kind = 'look' then v_looks := v_looks || o.look;
    elsif o.from_tier = v_tier then
      v_tier := o.to_tier; v_days := v_days + o.days;
      if o.attention = 'base_missing' then update public.shop_orders set attention = null where id = o.id; end if;
    elsif o.attention is null then
      update public.shop_orders set attention = 'base_missing' where id = o.id;
    end if;
  end loop;
  -- A deleted account keeps its records under a stand-in, and owns nothing.
  if not exists (select 1 from auth.users u where u.id = p_user) then return 0; end if;
  insert into public.account_shop (user_id) values (p_user) on conflict (user_id) do nothing;
  select * into v_was from public.account_shop where user_id = p_user for update;
  -- Days taken back come from the ones not started yet first, then off the end of the running time, never past now.
  v_short := greatest(0, v_was.days_started - v_days);
  update public.account_shop set tier = v_tier, looks = v_looks, days_granted = v_days, days_started = v_was.days_started - v_short,
         premium_until = case when v_short > 0 and premium_until > now() then greatest(now(), premium_until - make_interval(days => v_short)) else premium_until end,
         title_slots = case when v_tier < 2 then '{}' else title_slots end, stone_slot = case when v_tier < 2 then null else stone_slot end,
         version = version + 1, updated_at = now()
   where user_id = p_user;
  if v_tier >= 1 then insert into public.hr_shop_entry (user_id, reason) values (p_user, 'paid') on conflict (user_id) do nothing;
  else delete from public.hr_shop_entry where user_id = p_user and reason = 'paid'; end if;
  for v_s in 0..5 loop perform public.hr_town_look_touch(p_user, v_s); end loop;
  return v_tier;
end $fn$;

-- What this account may buy now, at its own price: the ONE list the page and the checkout read. `why` is null when it can be bought.
create or replace function public.hr_shop_offers(p_user uuid)
returns table (id text, kind text, tier int, look text, days int, cents int, full_cents int, from_tier int, left_of_cap int, why text, ordinal int)
language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
#variable_conflict use_column
declare v_tier int; v_looks text[]; v_from public.hr_shop_products%rowtype; v_end timestamptz;
begin
  select a.tier, a.looks into v_tier, v_looks from public.account_shop a where a.user_id = p_user;
  v_tier := coalesce(v_tier, 0); v_looks := coalesce(v_looks, '{}');
  select * into v_from from public.hr_shop_products p where p.tier = v_tier;
  select r.packs_end_at into v_end from public.hr_shop_rule r;
  return query
  select q.id, q.kind, q.tier, q.look, q.days, q.cents, q.full_cents, q.from_tier, q.left_of_cap,
         case when q.owned then 'owned'
              when q.kind = 'tier' and q.cents < 50 then 'not_on_sale'
              when q.limited and v_end is not null and v_end <= now() then 'ended'
              when q.left_of_cap <= 0 then 'sold_out' end, q.ordinal
    from (select p.id, p.kind, p.tier, p.look, p.limited, p.ordinal, p.cents as full_cents,
                 case when p.kind = 'tier' then p.cents - coalesce(v_from.cents, 0) else p.cents end as cents,
                 case when p.kind = 'tier' then greatest(0, p.days - coalesce(v_from.days, 0)) else p.days end as days,
                 case when p.kind = 'tier' then v_tier else 0 end as from_tier,
                 case p.kind when 'tier' then p.tier <= v_tier
                             when 'look' then p.look = any (v_looks) or exists (select 1 from public.hr_shop_tier_looks l where l.look = p.look and l.tier <= v_tier)
                                              or exists (select 1 from public.account_looks k where k.user_id = p_user and k.look = p.look)
                             else false end as owned,
                 -- a place is taken by a payment, or held for the hour another account's checkout is open
                 case when p.cap is not null then p.cap - (select count(*)::int from public.shop_orders s where s.to_tier = p.tier and s.user_id <> p_user
                      and s.mode = (select r.mode from public.hr_shop_rule r)
                      and (s.status in ('paid', 'disputed') or (s.status = 'open' and s.expires_at > now()))) end as left_of_cap
            from public.hr_shop_products p) q
   order by q.ordinal;
end $fn$;

create or replace function public.hr_shop_open_to(p_user uuid)
returns boolean language sql stable security definer set search_path = public, pg_catalog as $fn$
  -- PAID-SHOP (2141-paid-shop.sql): pretend money only while the switch names single accounts.
  select public.hr_feature_on('paid_shop', p_user)
     and ((select r.mode from public.hr_shop_rule r) = 'live' or (select f.scope from public.hr_feature_switches f where f.switch_id = 'paid_shop') = 'accounts')
$fn$;

create or replace function public.hr_shop_view(p_user uuid)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
declare v_a public.account_shop%rowtype; v_r public.hr_shop_rule%rowtype; v_open boolean := public.hr_shop_open_to(p_user);
begin
  select * into v_a from public.account_shop where user_id = p_user;
  select * into v_r from public.hr_shop_rule;
  return jsonb_build_object(
    'open', v_open, 'mode', v_r.mode, 'terms', v_r.terms, 'packs_end_at', v_r.packs_end_at,
    'must_buy', public.hr_flag_on('paid_door') and not public.hr_admitted(p_user),
    'tester', exists (select 1 from public.hr_shop_entry e where e.user_id = p_user and e.reason = 'tester'),
    'version', coalesce(v_a.version, 0), 'tier', coalesce(v_a.tier, 0),
    'looks', coalesce((select jsonb_agg(distinct x.l) from (select unnest(v_a.looks) union select t.look from public.hr_shop_tier_looks t where t.tier <= coalesce(v_a.tier, 0)) x(l)), '[]'::jsonb),
    'title_slots', to_jsonb(coalesce(v_a.title_slots, '{}')), 'stone_slot', v_a.stone_slot,
    'premium', jsonb_build_object('days', coalesce(v_a.days_granted - v_a.days_started, 0),
                                  'until', case when v_a.premium_until > now() then v_a.premium_until end, 'free_now', public.hr_flag_on('beta_premium')),
    'products', case when v_open then (select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', o.id, 'cents', o.cents, 'full', o.full_cents, 'days', o.days, 'left', o.left_of_cap, 'why', o.why)) order by o.ordinal)
                                        from public.hr_shop_offers(p_user) o) else '[]'::jsonb end,
    'log', coalesce((select jsonb_agg(jsonb_build_object('product', s.product, 'cents', s.cents, 'from', s.from_tier, 'status', s.status, 'at', s.paid_at, 'ended', s.ended_at) order by s.paid_at desc)
                       from (select * from public.shop_orders where user_id = p_user and paid_at is not null order by paid_at desc limit 100) s), '[]'::jsonb));
end $fn$;

-- ── §3 THE CLIENT'S VERBS ─────────────────────────────────────────────────────
create or replace function public.hr_shop_state()
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  perform public.hr_access_check();
  if not public.hr_rate_ok(v_uid, 'shop_state', 60, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  return jsonb_build_object('ok', true, 'shop', public.hr_shop_view(v_uid));
end $fn$;

create or replace function public.hr_shop_checkout(p_product text, p_price_seen int, p_agree boolean, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_verb constant text := 'shop_checkout';
  v_uid uuid := auth.uid(); v_p public.hr_shop_products%rowtype; v_o record; v_order public.shop_orders%rowtype; v_rule public.hr_shop_rule%rowtype;
begin
  -- PAID-SHOP (2141-paid-shop.sql): starts a purchase at the server's price. It grants NOTHING; only hr_shop_event does.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, 0, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_product is null or p_product !~ '^[a-z0-9_]{1,40}$' then return public.hr_note_rejection(c_verb, 0, jsonb_build_object('ok', false, 'error', 'bad_item')); end if;
  if p_agree is distinct from true then return public.hr_note_rejection(c_verb, 0, jsonb_build_object('ok', false, 'error', 'terms_needed')); end if;
  perform public.hr_access_check();
  if not public.hr_rate_ok(v_uid, 'shop_checkout', 12, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if not public.hr_shop_open_to(v_uid) then return public.hr_note_rejection(c_verb, 0, jsonb_build_object('ok', false, 'error', 'shop_closed')); end if;
  select * into v_p from public.hr_shop_products p where p.id = p_product;
  if not found then return public.hr_note_rejection(c_verb, 0, jsonb_build_object('ok', false, 'error', 'bad_item')); end if;
  select * into v_rule from public.hr_shop_rule;
  perform pg_advisory_xact_lock(hashtextextended('hr:shop:' || v_uid::text, 0));
  if v_p.cap is not null then perform pg_advisory_xact_lock(hashtextextended('hr:shop:cap', 0)); end if;
  if exists (select 1 from public.shop_orders s where s.user_id = v_uid and s.status = 'disputed') then
    return public.hr_note_rejection(c_verb, 0, jsonb_build_object('ok', false, 'error', 'dispute_open', 'shop', public.hr_shop_view(v_uid))); end if;
  select * into v_o from public.hr_shop_offers(v_uid) f where f.id = p_product;
  if v_o.why is not null then
    return public.hr_note_rejection(c_verb, 0, jsonb_build_object('ok', false, 'error', v_o.why, 'shop', public.hr_shop_view(v_uid))); end if;
  if v_o.cents is distinct from p_price_seen then
    return public.hr_note_rejection(c_verb, 0, jsonb_build_object('ok', false, 'error', 'quote_changed', 'detail', jsonb_build_object('price', v_o.cents, 'sent', p_price_seen), 'shop', public.hr_shop_view(v_uid))); end if;
  -- ONE OPEN ORDER. The same thing at the same price is the same order (a second press, another tab): never two payment pages for it.
  select * into v_order from public.shop_orders s where s.user_id = v_uid and s.status = 'open';
  if found and (v_order.product <> p_product or v_order.cents <> v_o.cents or v_order.mode <> v_rule.mode or v_order.from_tier <> v_o.from_tier
                or v_order.days <> v_o.days or v_order.terms <> v_rule.terms or v_order.expires_at <= now() + interval '5 minutes') then
    update public.shop_orders set status = 'replaced', ended_at = now() where id = v_order.id;
    v_order := null;
  end if;
  if v_order.id is null then
    if exists (select 1 from public.shop_orders s where s.user_id = v_uid and s.idem = p_idem) then
      return public.hr_note_rejection(c_verb, 0, jsonb_build_object('ok', false, 'error', 'intent_mismatch')); end if;
    if (select count(*) from public.shop_orders s where s.user_id = v_uid and s.opened_at > now() - interval '1 day') >= 40 then
      return public.hr_note_rejection(c_verb, 0, jsonb_build_object('ok', false, 'error', 'too_many_orders')); end if;
    insert into public.shop_orders (user_id, idem, product, kind, from_tier, to_tier, look, days, cents, mode, terms, expires_at)
    values (v_uid, p_idem, p_product, v_o.kind, v_o.from_tier, v_o.tier, v_o.look, v_o.days, v_o.cents, v_rule.mode, v_rule.terms, now() + interval '1 hour')
    returning * into v_order;
  end if;
  return jsonb_build_object('ok', true, 'order', jsonb_build_object('id', v_order.id, 'product', v_order.product, 'cents', v_order.cents, 'mode', v_order.mode,
    'upgrade', v_order.from_tier > 0, 'expires_at', extract(epoch from v_order.expires_at)::bigint));
end $fn$;

create or replace function public.hr_shop_premium_start(p_slot int, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare c_verb constant text := 'shop_premium_start'; c_block constant int := 30;
  v_uid uuid := auth.uid(); v_r jsonb; v_left int; v_n int;
begin
  -- PAID-SHOP (2141-paid-shop.sql): a press starts 30 banked days, or all of them when fewer than 60 are left.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if not public.hr_rpc_gate('outfit') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  perform public.hr_hunt_lock(v_uid, p_slot);
  perform pg_advisory_xact_lock(hashtextextended('hr:shop:' || v_uid::text, 0));
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, c_verb);
  if v_r is not null then
    if coalesce(v_r->>'ok', 'false') = 'true' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true, 'shop', public.hr_shop_view(v_uid)); end if;
    return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  if public.hr_flag_on('beta_premium') then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'premium_free_now')); end if;
  select a.days_granted - a.days_started into v_left from public.account_shop a where a.user_id = v_uid for update;
  if coalesce(v_left, 0) < 1 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_premium_days')); end if;
  v_n := case when v_left < 2 * c_block then v_left else c_block end;
  insert into public.player_intents (user_id, intent_id, slot, intent, result) values (v_uid, p_idem, p_slot, c_verb, jsonb_build_object('ok', true));
  update public.account_shop set days_started = days_started + v_n, premium_until = greatest(now(), coalesce(premium_until, now())) + make_interval(days => v_n),
         version = version + 1, updated_at = now() where user_id = v_uid;
  update public.player_state set version = version + 1, updated_at = now() where user_id = v_uid and slot = p_slot;
  insert into public.shop_journal (user_id, kind, days) values (v_uid, 'premium_started', v_n);
  return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('shop', public.hr_shop_view(v_uid));
end $fn$;

create or replace function public.hr_shop_show(p_slot int, p_what text, p_on boolean, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare c_verb constant text := 'shop_show'; v_uid uuid := auth.uid(); v_r jsonb; v_verb text; v_tier int;
begin
  -- PAID-SHOP (2141-paid-shop.sql): the founder title on this hero, or this hero's name on the Founders' Stone. Both can be taken off again.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_what is null or p_what not in ('title', 'stone') or p_on is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_item')); end if;
  if not public.hr_rpc_gate('outfit') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_verb := c_verb || ':' || p_what || ':' || p_on::text;
  perform public.hr_hunt_lock(v_uid, p_slot);
  perform pg_advisory_xact_lock(hashtextextended('hr:shop:' || v_uid::text, 0));
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then
    if coalesce(v_r->>'ok', 'false') = 'true' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true, 'shop', public.hr_shop_view(v_uid)); end if;
    return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  select a.tier into v_tier from public.account_shop a where a.user_id = v_uid for update;
  if coalesce(v_tier, 0) < 2 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'not_a_founder')); end if;
  insert into public.player_intents (user_id, intent_id, slot, intent, result) values (v_uid, p_idem, p_slot, v_verb, jsonb_build_object('ok', true));
  update public.player_state set version = version + 1, updated_at = now() where user_id = v_uid and slot = p_slot;
  if p_what = 'title' then
    -- One title a hero: the founder's takes the place of the earned one, and hr_title_wear does the reverse.
    if p_on then update public.player_titles h set worn = false where h.user_id = v_uid and h.slot = p_slot and h.worn; end if;
    update public.account_shop set title_slots = case when p_on then array_append(array_remove(title_slots, p_slot), p_slot) else array_remove(title_slots, p_slot) end,
           version = version + 1, updated_at = now() where user_id = v_uid;
    perform public.hr_town_look_touch(v_uid, p_slot);
  else
    update public.account_shop set stone_slot = case when p_on then p_slot when stone_slot = p_slot then null else stone_slot end, version = version + 1, updated_at = now() where user_id = v_uid;
  end if;
  return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('shop', public.hr_shop_view(v_uid));
end $fn$;

create or replace function public.hr_shop_stone()
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  perform public.hr_access_check();
  if not public.hr_rate_ok(v_uid, 'shop_stone', 20, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  -- Only names their owners put here, highest pack first. A banned or leaving account stands on no stone.
  return jsonb_build_object('ok', true, 'names', coalesce((
    select jsonb_agg(jsonb_build_object('name', x.name, 'tier', x.tier) order by x.tier desc, x.name)
      from (select n.name, a.tier from public.account_shop a join public.character_names n on n.user_id = a.user_id and n.slot = a.stone_slot
             where a.tier >= 2 and not exists (select 1 from public.hr_bans b where b.user_id = a.user_id)
               and not exists (select 1 from public.hr_account_deletions d where d.user_id = a.user_id)
             order by a.tier desc, n.name limit 1000) x), '[]'::jsonb));
end $fn$;

-- ── §4 THE ONE DOOR A PAYMENT COMES IN BY ─────────────────────────────────────
-- HMAC-SHA256 (RFC 2104) over the core sha256(), so it needs no extension and runs the same on the replay. §7 holds it to RFC 4231.
create or replace function public.hr_shop_hmac(p_key bytea, p_msg bytea)
returns bytea language plpgsql immutable set search_path = public, pg_catalog as $fn$
declare v_k bytea := case when octet_length(p_key) > 64 then sha256(p_key) else p_key end; v_i bytea; v_o bytea; n int;
begin
  v_k := v_k || decode(repeat('00', 64 - octet_length(v_k)), 'hex');
  v_i := v_k; v_o := v_k;
  for n in 0..63 loop v_i := set_byte(v_i, n, get_byte(v_k, n) # 54); v_o := set_byte(v_o, n, get_byte(v_k, n) # 92); end loop;
  return sha256(v_o || sha256(v_i || p_msg));
end $fn$;

-- true: signed by the holder of this mode's secret within 5 minutes. false: it was not. null: no secret is stored, so nothing can be.
create or replace function public.hr_shop_signed(p_body text, p_sig text, p_live boolean)
returns boolean language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
declare v_key text; v_t text; v_want bytea; v_m text[]; v_n int := 0;
begin
  if to_regclass('vault.decrypted_secrets') is null then return null; end if;
  execute 'select s.decrypted_secret from vault.decrypted_secrets s where s.name = $1 and length(s.decrypted_secret) >= 24 limit 1'
    into v_key using case when p_live then 'shop_webhook_secret_live' else 'shop_webhook_secret_test' end;
  if v_key is null then return null; end if;
  v_t := substring(p_sig from '(?:^|,)t=([0-9]{1,12})(?:,|$)');
  if v_t is null or abs(extract(epoch from clock_timestamp()) - v_t::numeric) > 300 then return false; end if;
  v_want := public.hr_shop_hmac(convert_to(v_key, 'UTF8'), convert_to(v_t || '.' || p_body, 'UTF8'));
  -- The header may carry several signatures while a secret is rolled over. Digests are compared, so time says nothing of the bytes.
  for v_m in select regexp_matches(p_sig, '(?:^|,)v1=([0-9a-f]{64})(?=,|$)', 'g') loop
    v_n := v_n + 1; exit when v_n > 5;
    if sha256(decode(v_m[1], 'hex')) = sha256(v_want) then return true; end if;
  end loop;
  return false;
end $fn$;

create or replace function public.hr_shop_event(p_body text, p_sig text)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  v_e jsonb; v_obj jsonb; v_id text; v_type text; v_live boolean; v_ok boolean; v_ref text; v_out text := 'ignored';
  v_o public.shop_orders%rowtype; v_user uuid; v_oid uuid; v_tier int; v_cap int; v_kind text; v_n int;
begin
  -- PAID-SHOP (2141-paid-shop.sql): NOTHING BELOW RUNS FOR A MESSAGE THE PAYMENT COMPANY DID NOT SIGN.
  if p_body is null or p_sig is null or octet_length(p_body) > 262144 or length(p_sig) > 1000 then return jsonb_build_object('ok', false, 'error', 'bad_message'); end if;
  begin
    v_e := p_body::jsonb;
    v_live := (v_e->>'livemode')::boolean;
  exception when others then return jsonb_build_object('ok', false, 'error', 'bad_message');
  end;
  if v_live is null then return jsonb_build_object('ok', false, 'error', 'bad_message'); end if;
  v_ok := public.hr_shop_signed(p_body, p_sig, v_live);
  if v_ok is null then return jsonb_build_object('ok', false, 'error', 'not_configured'); end if;
  if not v_ok then
    -- A real message never spends the limit: only a bad one is counted, after it was refused.
    perform public.hr_rpc_gate('hr_server_now');
    return jsonb_build_object('ok', false, 'error', 'bad_signature');
  end if;
  v_id := v_e->>'id'; v_type := v_e->>'type'; v_obj := v_e #> '{data,object}';
  if v_id is null or length(v_id) not between 1 and 255 or v_type is null or length(v_type) > 80 or jsonb_typeof(v_obj) is distinct from 'object' then
    return jsonb_build_object('ok', false, 'error', 'bad_message'); end if;

  insert into public.shop_events (id, type, outcome) values (v_id, v_type, 'started') on conflict (id) do nothing;
  if not found then return jsonb_build_object('ok', true, 'outcome', 'repeat'); end if;

  -- THE ORDER: by its own id on a checkout, by the payment on a refund or a dispute.
  if v_type in ('checkout.session.completed', 'checkout.session.async_payment_succeeded') then
    if v_obj->>'client_reference_id' ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then v_oid := (v_obj->>'client_reference_id')::uuid; end if;
    v_ref := coalesce(v_obj->>'payment_intent', v_obj->>'id');
  elsif v_type in ('charge.refunded', 'charge.dispute.created', 'charge.dispute.closed') then
    v_ref := v_obj->>'payment_intent';
    select s.id into v_oid from public.shop_orders s where s.payment_ref = v_ref;
    if v_oid is null then
      -- A refund that overtook its payment: forget the message, so the payment company sends it again.
      delete from public.shop_events where id = v_id;
      return jsonb_build_object('ok', false, 'error', 'unknown_payment');
    end if;
  end if;
  select s.user_id into v_user from public.shop_orders s where s.id = v_oid;
  if v_user is null then
    update public.shop_events set outcome = 'ignored' where id = v_id;
    return jsonb_build_object('ok', true, 'outcome', 'ignored');
  end if;
  perform pg_advisory_xact_lock(hashtextextended('hr:shop:' || v_user::text, 0));
  select * into v_o from public.shop_orders s where s.id = v_oid for update;
  if v_o.user_id <> v_user or (v_o.mode = 'live') <> v_live then
    update public.shop_events set outcome = 'wrong_mode', order_id = v_oid where id = v_id;
    return jsonb_build_object('ok', true, 'outcome', 'wrong_mode');
  end if;

  if v_type like 'checkout.session.%' then
    if v_obj->>'payment_status' is distinct from 'paid' then v_out := 'waiting';
    elsif v_o.payment_ref = v_ref then v_out := 'repeat';
    elsif v_o.payment_ref is not null then
      v_out := 'second_payment'; v_kind := 'second_payment';
      update public.shop_orders set attention = 'second_payment' where id = v_oid;
    elsif lower(coalesce(v_obj->>'currency', '')) <> 'usd' or coalesce(v_obj->>'amount_subtotal', '') <> v_o.cents::text
       or coalesce(v_obj->>'amount_total', '') !~ '^[0-9]{1,9}$' or (v_obj->>'amount_total')::int < v_o.cents
       or coalesce(v_obj #>> '{total_details,amount_discount}', '0') <> '0' then
      v_out := 'mismatch'; v_kind := 'mismatch';
      update public.shop_orders set attention = 'mismatch', payment_ref = v_ref where id = v_oid;
    else
      -- PAID. Now, under the lock, can it still be given? Never the same thing twice, never past the cap.
      select coalesce(a.tier, 0) into v_tier from public.account_shop a where a.user_id = v_user;
      v_out := 'paid';
      if v_o.kind = 'tier' then
        select p.cap into v_cap from public.hr_shop_products p where p.tier = v_o.to_tier;
        if coalesce(v_tier, 0) <> v_o.from_tier then v_out := 'owned';
        elsif v_cap is not null then
          perform pg_advisory_xact_lock(hashtextextended('hr:shop:cap', 0));
          select count(*) into v_n from public.shop_orders s where s.to_tier = v_o.to_tier and s.mode = v_o.mode and s.status in ('paid', 'disputed');
          if v_n >= v_cap then v_out := 'sold_out'; end if;
        end if;
      elsif v_o.kind = 'look' and exists (select 1 from public.hr_shop_offers(v_user) f where f.id = v_o.product and f.why = 'owned') then v_out := 'owned';
      end if;
      update public.shop_orders set status = case when v_out = 'paid' then 'paid' else 'unusable' end, attention = case when v_out <> 'paid' then v_out end,
             payment_ref = v_ref, paid_at = clock_timestamp(), ended_at = case when v_out <> 'paid' then now() end where id = v_oid;
      v_kind := case when v_out = 'paid' then 'paid' else 'unusable' end;
    end if;
  elsif v_type = 'charge.refunded' then
    v_n := least(coalesce(substring(v_obj->>'amount_refunded' from '^[0-9]{1,9}$'), '0')::int, 2000000000);
    if v_obj->>'refunded' = 'true' then
      v_out := case when v_o.status = 'refunded' then 'repeat' else 'refunded' end;
      v_kind := case when v_o.status = 'refunded' then null else 'refunded' end;
      update public.shop_orders set status = 'refunded', attention = null, refund_cents = v_n, ended_at = coalesce(ended_at, now()) where id = v_oid;
    else
      -- Part of the money went back: a person decided that, so the purchase stands.
      v_out := 'partial_refund'; v_kind := 'partial_refund';
      update public.shop_orders set refund_cents = greatest(refund_cents, v_n) where id = v_oid;
    end if;
  elsif v_type = 'charge.dispute.created' then
    -- An inquiry (warning_*) has moved no money. A dispute already closed is not opened again by a late message.
    if v_o.status = 'paid' and coalesce(v_obj->>'status', '') not like 'warning%' and not (v_o.dispute_done and v_o.dispute_ref is not distinct from v_obj->>'id') then
      v_out := 'disputed'; v_kind := 'disputed';
      update public.shop_orders set status = 'disputed', dispute_ref = left(v_obj->>'id', 255), dispute_done = false where id = v_oid;
    end if;
  elsif v_type = 'charge.dispute.closed' then
    if v_obj->>'status' = 'lost' and v_o.status <> 'refunded' then
      v_out := 'dispute_lost'; v_kind := 'dispute_lost';
      update public.shop_orders set status = 'refunded', attention = null, dispute_ref = left(v_obj->>'id', 255), dispute_done = true, ended_at = now() where id = v_oid;
    elsif v_obj->>'status' = 'won' then
      v_out := 'dispute_won'; v_kind := 'dispute_won';
      update public.shop_orders set status = case when status = 'disputed' then 'paid' else status end, dispute_ref = left(v_obj->>'id', 255), dispute_done = true where id = v_oid;
    end if;
  end if;

  if v_kind is not null then
    insert into public.shop_journal (user_id, order_id, kind, product, cents, days, event_id)
    values (v_user, v_oid, v_kind, v_o.product, case when v_type = 'charge.refunded' then v_n else v_o.cents end, v_o.days, v_id);
    perform public.hr_shop_recompute(v_user);
  end if;
  update public.shop_events set outcome = v_out, order_id = v_oid where id = v_id;
  return jsonb_build_object('ok', true, 'outcome', v_out);
end $fn$;

-- ── §5 THE OWNER'S TOOLS (no role but the owner) ──────────────────────────────
create or replace function public.hr_shop_set_mode(p_mode text)
returns int language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_u uuid; v_n int := 0;
begin
  -- Going live drops everything pretend money bought: what an account owns is computed from the current mode's orders alone.
  if p_mode is null or p_mode not in ('test', 'live') then raise exception 'hr_shop_set_mode: test or live'; end if;
  update public.hr_shop_rule set mode = p_mode;
  for v_u in select distinct s.user_id from public.shop_orders s where s.paid_at is not null order by 1 loop
    perform pg_advisory_xact_lock(hashtextextended('hr:shop:' || v_u::text, 0));
    perform public.hr_shop_recompute(v_u); v_n := v_n + 1;
  end loop;
  return v_n;
end $fn$;

create or replace function public.hr_shop_open_door()
returns int language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_n int;
begin
  -- EVERY ACCOUNT THAT EXISTS NOW IS LET IN FREE, in the same transaction that starts asking new ones to buy the game.
  if (select r.mode from public.hr_shop_rule r) <> 'live' or not exists (select 1 from public.hr_feature_switches f where f.switch_id = 'paid_shop' and f.scope = 'everyone') then
    raise exception 'hr_shop_open_door: open the shop to everyone in live mode first, or new players could not buy the game'; end if;
  if public.hr_flag_on('paid_door') then return 0; end if;
  lock table auth.users in share row exclusive mode;
  insert into public.hr_shop_entry (user_id, reason) select u.id, 'tester' from auth.users u on conflict (user_id) do nothing;
  get diagnostics v_n = row_count;
  update public.hr_flags set enabled = true where key = 'paid_door';
  return v_n;
end $fn$;

create or replace function public.hr_shop_attention()
returns table (order_id uuid, product text, cents int, attention text, payment_ref text, paid_at timestamptz)
language sql stable security definer set search_path = public, pg_catalog as $fn$
  select s.id, s.product, s.cents, s.attention, s.payment_ref, s.paid_at from public.shop_orders s where s.attention is not null order by s.opened_at
$fn$;

-- ── §6 THE RESTATED BODIES: EACH ITS PRE-IMAGE PLUS THE ONE LINE THAT NAMES THIS FILE ───
CREATE OR REPLACE FUNCTION public.hr_admitted(p_user uuid)
 RETURNS boolean
 LANGUAGE sql
 SET search_path TO 'public', 'pg_catalog'
AS $function$
  -- GM-TOOLS (2027-03-13-gm-tools.sql): a banned account is admitted nowhere: REST, the engine, realtime, another player's look-up.
  -- ACCOUNT-PRIVACY (1322-account-privacy.sql): nor is an account set to be deleted, open game or closed.
  select p_user is not null
     and not exists (select 1 from public.hr_bans b where b.user_id = p_user)
     and not exists (select 1 from public.hr_account_deletions d where d.user_id = p_user)
     -- PAID-SHOP (2141-paid-shop.sql): while the door asks for the game, an account that neither owns it nor was here before it was sold
     -- waits outside. The door is off until the owner opens it; a missing flag is off.
     and (not coalesce((select f.enabled from public.hr_flags f where f.key = 'paid_door'), false)
          or exists (select 1 from public.hr_shop_entry e where e.user_id = p_user)
          or exists (select 1 from public.hr_gm_accounts g where g.user_id = p_user)
          or exists (select 1 from public.hr_access_allowlist a where a.user_id = p_user))
     and (coalesce((select not f.enabled from public.hr_flags f where f.key = 'closed_mode'), false)
          or exists (select 1 from public.hr_access_allowlist a where a.user_id = p_user));
$function$;

CREATE OR REPLACE FUNCTION public.hr_access_check()
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_rpc text;
  v_purge timestamptz;
begin
  -- Two statements, not `is null OR hr_admitted(…)`: SQL does not promise to
  -- short-circuit, and anon / service_role hold no EXECUTE on hr_admitted.
  if v_uid is null then return; end if;
  if public.hr_admitted(v_uid) then
    -- GM-TOOLS (2027-03-13-gm-tools.sql): THE WALL'S DOOR. Default deny: a walled account reaches only the RPCs on the list. A table
    -- request, a name nobody has decided on, or no path at all is refused.
    if exists (select 1 from public.hr_gm_accounts g where g.user_id = v_uid) then
      v_rpc := substring(coalesce(current_setting('request.path', true), '') from '/rpc/([a-z0-9_]+)$');
      if v_rpc is null or not exists (select 1 from public.hr_gm_wall_allow a where a.rpc = v_rpc) then
        raise sqlstate 'PGRST' using
          message = '{"code":"hr_gm_walled","message":"A Game Master account can''t do that.","details":null,"hint":null}',
          detail  = '{"status":403,"headers":{}}';
      end if;
    end if;
    return;
  end if;
  -- ACCOUNT-PRIVACY (1322-account-privacy.sql): a refused account is read no further than this. A leaving account reaches its Cancel,
  -- the request (which answers its dates) and its own data, and nothing else; any other refused account (banned, closed) may ask to
  -- leave and may download its data: erasure and access are rights a ban does not take. PostgREST routes on this path, so naming
  -- it runs exactly that function; an unread path reads as none of them.
  v_rpc := substring(coalesce(current_setting('request.path', true), '') from '/rpc/([a-z0-9_]+)$');
  select d.purge_at into v_purge from public.hr_account_deletions d where d.user_id = v_uid;
  if v_purge is not null then
    if v_rpc in ('hr_account_keep', 'hr_account_delete_request', 'hr_account_export') then return; end if;
    raise sqlstate 'PGRST' using
      message = jsonb_build_object('code', 'hr_account_leaving', 'message', 'This account is set to be deleted.',
                                   'details', to_char(v_purge at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'), 'hint', null)::text,
      detail  = '{"status":403,"headers":{}}';
  end if;
  if v_rpc in ('hr_account_delete_request', 'hr_account_export') then return; end if;
  if exists (select 1 from public.hr_bans b where b.user_id = v_uid) then
    raise sqlstate 'PGRST' using
      message = '{"code":"hr_banned","message":"This account has been banned from Hearthrise.","details":null,"hint":null}',
      detail  = '{"status":403,"headers":{}}';
  end if;
  -- PAID-SHOP (2141-paid-shop.sql): the game is open and this account is not banned, so what is missing is the game itself. It reaches the
  -- shop's page and its checkout, and nothing else.
  if coalesce((select f.enabled from public.hr_flags f where f.key = 'paid_door'), false)
     and not exists (select 1 from public.hr_shop_entry e where e.user_id = v_uid)
     and coalesce((select not f.enabled from public.hr_flags f where f.key = 'closed_mode'), false) then
    if v_rpc in ('hr_shop_state', 'hr_shop_checkout') then return; end if;
    raise sqlstate 'PGRST' using
      message = '{"code":"hr_unpaid","message":"This account does not own Hearthrise yet.","details":null,"hint":null}',
      detail  = '{"status":403,"headers":{}}';
  end if;
  raise sqlstate 'PGRST' using
    message = '{"code":"hr_closed","message":"Hearthrise is closed while we rebuild it.","details":null,"hint":null}',
    detail  = '{"status":403,"headers":{}}';
end $function$;

CREATE OR REPLACE FUNCTION public.hr_premium_until(p_user uuid, p_slot integer)
 RETURNS timestamp with time zone
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_catalog'
AS $function$
-- PLAN-CACHE (2027-02-11-settle-plan-cache-2.generated.sql): the SQL body below, verbatim, planned once per backend.
#variable_conflict use_column
begin
  return (select hr_q.v from (

  -- BETA-PREMIUM (2026-12-17-beta-premium.sql): THE ONLY READER of the beta switch and of
  -- player_state.premium_until. While hr_flags `beta_premium` is on, every character is premium
  -- with no end (+infinity); otherwise its own premium_until (null = free). No row = no character = null.
  select case when public.hr_flag_on('beta_premium') then 'infinity'::timestamptz
              -- PAID-SHOP (2141-paid-shop.sql): the account's bought days, every hero of it. greatest() skips a null.
              else greatest(ps.premium_until, (select s.premium_until from public.account_shop s where s.user_id = p_user)) end
    from public.player_state ps where ps.user_id = p_user and ps.slot = p_slot
  ) as hr_q(v) limit 1);
end
$function$;

CREATE OR REPLACE FUNCTION public.hr_premium_view(p_user uuid, p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_catalog'
AS $function$
-- PLAN-CACHE (2027-02-11-settle-plan-cache-2.generated.sql): the SQL body below, verbatim, planned once per backend.
#variable_conflict use_column
begin
  return (select hr_q.v from (

  -- BETA-PREMIUM (2026-12-17-beta-premium.sql): active and perks through hr_premium_active.
  select jsonb_build_object(
    -- PAID-SHOP (2141-paid-shop.sql): the later of the hero's own date and the account's.
    'until', greatest(ps.premium_until, (select s.premium_until from public.account_shop s where s.user_id = p_user)),
    'active', a.prem,
    'stamina_max_ms', public.hr_stamina_cap(p_user, p_slot, now()),
    'perks', jsonb_build_object('analyzer', a.prem, 'outfits', a.prem, 'login', a.prem))
    from public.player_state ps
    cross join lateral (select public.hr_premium_active(p_user, p_slot, now()) as prem) a
   where ps.user_id = p_user and ps.slot = p_slot
  ) as hr_q(v) limit 1);
end
$function$;

CREATE OR REPLACE FUNCTION public.hr_title_of(p_user uuid, p_slot integer)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
  -- PAID-SHOP (2141-paid-shop.sql): a founder title worn stands in for the earned one.
  select coalesce(public.hr_shop_title(p_user, p_slot), (
  select c.words from public.player_titles h join public.hr_titles c on c.title_id = h.title_id
   where h.user_id = p_user and h.slot = p_slot and h.worn))
$function$;

CREATE OR REPLACE FUNCTION public.hr_titles_view(p_user uuid, p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
begin
  -- SLAYER-TITLES (1678-slayer-titles.sql): a Slayer title is sent once it is held, with the kills it took; `slayer` says the catalogue has them.
  return (select jsonb_build_object(
            'worn', (select h.title_id from public.player_titles h join public.hr_titles c on c.title_id = h.title_id
                      where h.user_id = p_user and h.slot = p_slot and h.worn),
            -- PAID-SHOP (2141-paid-shop.sql): the founder title this hero wears, or null.
            'founder', public.hr_shop_title(p_user, p_slot),
            'slayer', exists (select 1 from public.hr_titles s where s.slayer),
            'rows', coalesce(jsonb_agg(jsonb_build_object('id', t.title_id, 'words', t.words, 'price', t.price, 'kills', t.kills,
                      'have', case when t.slayer then t.kills else public.hr_title_kills(p_user, p_slot, t.monsters) end,
                      'held', h.title_id is not null, 'worn', coalesce(h.worn, false)) order by t.ord), '[]'::jsonb))
            from public.hr_titles t
            left join public.player_titles h on h.user_id = p_user and h.slot = p_slot and h.title_id = t.title_id
           where not t.slayer or h.title_id is not null);
end $function$;

CREATE OR REPLACE FUNCTION public.hr_title_wear(p_slot integer, p_title text, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  c_verb constant text := 'title_wear';
  v_uid uuid := auth.uid(); v_r jsonb; v_verb text;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_title is not null and p_title !~ '^[a-z0-9_]{1,32}$' then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_title')); end if;
  v_verb := c_verb || ':' || coalesce(p_title, '-');
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  if not public.hr_rpc_gate('outfit') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  perform public.hr_hunt_lock(v_uid, p_slot);
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  if p_title is not null then
    if not exists (select 1 from public.hr_titles t where t.title_id = p_title) then
      return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_title')); end if;
    if not exists (select 1 from public.player_titles h where h.user_id = v_uid and h.slot = p_slot and h.title_id = p_title) then
      return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'title_not_owned', 'title', p_title)); end if;
  end if;
  -- Off first: the one-worn index holds between the two statements.
  update public.player_titles h set worn = false where h.user_id = v_uid and h.slot = p_slot and h.worn and h.title_id is distinct from p_title;
  -- PAID-SHOP (2141-paid-shop.sql): one title a hero, so an earned one (or none) takes the founder's off.
  update public.account_shop s set title_slots = array_remove(s.title_slots, p_slot), version = s.version + 1, updated_at = now()
   where s.user_id = v_uid and p_slot = any (s.title_slots);
  if p_title is not null then
    update public.player_titles h set worn = true where h.user_id = v_uid and h.slot = p_slot and h.title_id = p_title and not h.worn;
  end if;
  perform public.hr_town_look_touch(v_uid, p_slot);
  v_r := jsonb_build_object('ok', true, 'worn', p_title, 'titles', public.hr_titles_view(v_uid, p_slot));
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, v_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  return v_r;
end $function$;

CREATE OR REPLACE FUNCTION public.hr_outfit_owned(p_user uuid, p_slot integer)
 RETURNS text[]
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_catalog'
AS $function$
-- SWEEPS-COAT (2027-04-30-sweeps-coat.sql): a bundle outfit is the hero's only once it used the bundle. plpgsql, planned once a backend
-- (2027-02-10-settle-plan-cache.generated.sql's reason).
-- FACTION-OUTFIT-PATH (2027-05-19-faction-outfit-path.sql): a faction look is the hero's while it holds every piece the look names.
-- FACTION-COMPANY (1068-faction-company.sql): the pieces are the COMPANY's, so one claim dresses every hero of the account.
-- CROWNS-BOOK (1263-crowns-book.sql): a look the ACCOUNT bought for Crowns (account_looks) is every one of its heroes', for good.
#variable_conflict use_column
declare
  v_held text[];
  v_kept text[];
begin
  -- THE COMPANY'S CLAIMS, read once (the primary key's prefix): never taken back, so a swap keeps every look they own
  select coalesce(array_agg(c.piece_id), '{}') into v_held
    from public.hr_faction_company_claims c where c.user_id = p_user;
  -- THE ACCOUNT'S KEPT LOOKS, read once (the primary key's prefix): bought for Crowns, never taken back, every slot's
  select coalesce(array_agg(a.look), '{}') into v_kept
    from public.account_looks a where a.user_id = p_user;
  -- PAID-SHOP (2141-paid-shop.sql): and what real money bought, a look of its own or a Founder Pack's.
  v_kept := v_kept || coalesce((select s.looks || array(select t.look from public.hr_shop_tier_looks t where t.tier <= s.tier)
                                  from public.account_shop s where s.user_id = p_user), '{}');
  return (select coalesce(array_agg(o.outfit_id order by o.sort), '{}')
            from public.hr_outfits o
           where o.outfit_id = any (v_kept)
              or case when o.bundle is not null
                      then exists (select 1 from public.player_cosmetics c
                                    where c.user_id = p_user and c.slot = p_slot and c.kind = 'outfit' and c.code = o.outfit_id)
                      when o.pieces is not null
                      then o.pieces <@ v_held
                      else not o.premium or public.hr_premium_active(p_user, p_slot, now()) end);
end
$function$;

-- ── THE GRANTS ────────────────────────────────────────────────────────────────
do $mig$
declare v_sig text; v_role text;
begin
  foreach v_sig in array array['hr_shop_title(uuid,integer)', 'hr_shop_recompute(uuid)', 'hr_shop_offers(uuid)', 'hr_shop_open_to(uuid)', 'hr_shop_view(uuid)',
      'hr_shop_state()', 'hr_shop_checkout(text,integer,boolean,uuid)', 'hr_shop_premium_start(integer,uuid)', 'hr_shop_show(integer,text,boolean,uuid)', 'hr_shop_stone()',
      'hr_shop_hmac(bytea,bytea)', 'hr_shop_signed(text,text,boolean)', 'hr_shop_event(text,text)', 'hr_shop_set_mode(text)', 'hr_shop_open_door()', 'hr_shop_attention()',
      'hr_shop_journal_frozen()', 'hr_shop_orders_kept()'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function public.%s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
end $mig$;
grant execute on function public.hr_shop_state(), public.hr_shop_checkout(text,integer,boolean,uuid), public.hr_shop_premium_start(integer,uuid),
  public.hr_shop_show(integer,text,boolean,uuid), public.hr_shop_stone() to authenticated;
grant execute on function public.hr_shop_event(text,text) to anon;
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_shop_state', '', 'authenticated', 'added 2141-paid-shop.sql: the caller''s own shop page (prices, what it owns, its purchase log); reads only'),
  ('hr_shop_checkout', 'p_product text, p_price_seen integer, p_agree boolean, p_idem uuid', 'authenticated', 'added 2141-paid-shop.sql: REAL MONEY - writes one open order at the server''s price; grants nothing'),
  ('hr_shop_premium_start', 'p_slot integer, p_idem uuid', 'authenticated', 'added 2141-paid-shop.sql: REAL MONEY - starts 30 days the account already bought; answers the envelope'),
  ('hr_shop_show', 'p_slot integer, p_what text, p_on boolean, p_idem uuid', 'authenticated', 'added 2141-paid-shop.sql: a founder''s own title or Founders'' Stone line on or off; answers the envelope'),
  ('hr_shop_stone', '', 'authenticated', 'added 2141-paid-shop.sql: the names founders chose to show; reads only'),
  ('hr_shop_event', 'p_body text, p_sig text', 'anon', 'added 2141-paid-shop.sql: REAL MONEY - the payment company''s signed message, relayed by shop-webhook; does nothing without a valid signature')
  on conflict (proname, identity_args, grantee) do update set note = excluded.note;

-- ── §7 SELF-CHECK (CLAUDE.md §4), EXECUTED, the probe rolled back by a sentinel ──
-- (a) nothing is open; (b) the surface is exactly the grants above; (c) the signature is RFC 4231's; (d) with no valid signature nothing
-- moves; (e) an order paid, refunded and an account's looks follow the orders; (f) the door lets nobody be locked out while it is off.
do $chk$
declare
  c_u constant uuid := '000000c0-0000-4000-a000-0000a2142141';
  v jsonb; v_role text; v_t text; v_sig text; v_id uuid;
begin
  -- (a)
  if not exists (select 1 from public.hr_feature_switches where switch_id = 'paid_shop') or not exists (select 1 from public.hr_flags where key = 'paid_door') then
    raise exception '2141 §7(a): a switch row is absent'; end if;
  -- (b)
  foreach v_role in array array['anon', 'authenticated', 'service_role'] loop
    foreach v_t in array array['hr_shop_rule', 'shop_orders', 'shop_journal', 'shop_events', 'account_shop', 'hr_shop_entry'] loop
      if has_table_privilege(v_role, 'public.' || v_t, 'select,insert,update,delete,truncate') then raise exception '2141 §7(b): % holds a privilege on %', v_role, v_t; end if;
    end loop;
    foreach v_sig in array array['hr_shop_recompute(uuid)', 'hr_shop_set_mode(text)', 'hr_shop_open_door()', 'hr_shop_attention()', 'hr_shop_signed(text,text,boolean)', 'hr_shop_view(uuid)'] loop
      if has_function_privilege(v_role, ('public.' || v_sig)::regprocedure, 'execute') then raise exception '2141 §7(b): % reaches %', v_role, v_sig; end if;
    end loop;
  end loop;
  if has_function_privilege('authenticated', 'public.hr_shop_event(text,text)'::regprocedure, 'execute') or has_function_privilege('anon', 'public.hr_shop_checkout(text,integer,boolean,uuid)'::regprocedure, 'execute') then
    raise exception '2141 §7(b): a verb is granted to the wrong role'; end if;
  perform public.hr_assert_grant_hygiene(true);
  if exists (select 1 from public.hr_account_unmapped()) then raise exception '2141 §7(b): a uuid column is not in hr_account_data_map'; end if;
  -- (c) RFC 4231, cases 2 and 6 (a short key, and one longer than the block)
  if encode(public.hr_shop_hmac('Jefe', 'what do ya want for nothing?'), 'hex') <> '5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843'
     or encode(public.hr_shop_hmac(decode(repeat('aa', 131), 'hex'), 'Test Using Larger Than Block-Size Key - Hash Key First'), 'hex') <> '60e431591ee0b67f0d8a26aacbf5b77f8e0bc6213728c5140546040f0ee37f54' then
    raise exception '2141 §7(c): hr_shop_hmac is not HMAC-SHA256'; end if;
  begin
    insert into auth.users (id) values (c_u) on conflict (id) do nothing;
    -- (d)
    v := public.hr_shop_event('{"id":"evt_probe","type":"checkout.session.completed","livemode":true,"data":{"object":{}}}', 't=1,v1=' || repeat('0', 64));
    if coalesce(v->>'ok', '') <> 'false' or exists (select 1 from public.shop_events where id = 'evt_probe') then raise exception '2141 §7(d): an unsigned message answered %', v; end if;
    -- (e)
    update public.hr_shop_rule set mode = 'live';
    insert into public.shop_orders (user_id, idem, product, kind, from_tier, to_tier, days, cents, mode, terms, status, paid_at, expires_at)
      values (c_u, gen_random_uuid(), 'pack_torch', 'tier', 0, 3, 60, 2999, 'live', 'draft-1', 'paid', now(), now()) returning id into v_id;
    perform public.hr_shop_recompute(c_u);
    if (select tier from public.account_shop where user_id = c_u) <> 3 or (select days_granted from public.account_shop where user_id = c_u) <> 60 or not exists (select 1 from public.hr_shop_entry where user_id = c_u) then
      raise exception '2141 §7(e): a paid pack is not held (%)', (select to_jsonb(a) from public.account_shop a where a.user_id = c_u); end if;
    begin
      update public.shop_orders set cents = 1 where id = v_id;
      raise exception '2141 §7(e): an order''s price could be changed';
    exception when check_violation then null; end;
    update public.shop_orders set status = 'refunded' where id = v_id;
    perform public.hr_shop_recompute(c_u);
    if (select tier from public.account_shop where user_id = c_u) <> 0 or exists (select 1 from public.hr_shop_entry where user_id = c_u) then raise exception '2141 §7(e): a refunded pack is still held'; end if;
    -- (f)
    update public.hr_flags set enabled = false where key = 'closed_mode';
    update public.hr_flags set enabled = false where key = 'paid_door';
    if not public.hr_admitted(c_u) then raise exception '2141 §7(f): an account is locked out while the door is off'; end if;
    raise exception using errcode = 'HRG99', message = 'probe rolled back';
  exception when sqlstate 'HRG99' then null; end;
end $chk$;
