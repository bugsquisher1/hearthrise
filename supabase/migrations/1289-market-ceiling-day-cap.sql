-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1289-market-ceiling-day-cap.sql — NO STACK LISTS AT A PRICE NOBODY MAY PAY IN A DAY
--   (lane/sec-market-1217, security-engineer, 2026-12-17; 13-security-list.md S-124; the stacks' half of S-118 C-1).
--
-- STATUS: supabase/migration-notes/1289-market-ceiling-day-cap.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12), after 1032-approved-cuts.sql (the view's last body) and 1271-market-pieces.sql.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check. A second apply is byte-identical.
--
-- ── THE HOLE (MEASURED on the replayed chain, 2026-12-17) ────────────────────
-- A stack's highest price is 100 x its book value. An account may spend 2,000,000 gold a day on the market, and one unit cannot be split, so
-- a unit asked over 2,000,000 can never be bought by anybody. 273 of the 1,035 listable goods had a ceiling over that (a Wolfram Platebody
-- 12,660,000). The list took such an ask, burned its 1% fee (126,600 gold at the top), and the Sell tab named that ceiling as the highest
-- price. 1271 fixed the same thing for single pieces (S-118 C-1) and left the stacks.
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────
-- public.hr_market_items   RESTATED from 1032 §4 (owner-only, security_invoker; same columns, order and types). One column moves: ceiling_each
--   also takes the day's caps, least(max_spend_per_day, max_proceeds_per_day, max_gross) of hr_market_config, as hr_market_piece_band does.
--   Every reader follows with no restatement: hr_market_place (the list and the offers: price_above_cap { ceiling }), hr_market_item_summary
--   (the Sell tab's highest price), hr_market_browse, hr_market_item, and hr_market_buy (which reads only listable).
-- An open listing already over the cap keeps its price (the row is immutable) and comes home at its expiry; nothing of a player's is touched.
-- CONCURRENCY: a view; nothing locks, nothing is written. COST: three more columns of the one config row the view already joins.
-- EXPLOIT SURFACE (ON THE EA SECURITY LIST: S-124): the ceiling only falls. No grant, no verb, no price a client sends is trusted more.
-- EDGE: none. CLIENT: none (the Sell tab prints the server's ceiling).
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 THE VIEW'S PIN: its ceiling is 1032's or this file's, never a third ──
do $pre$
declare v_def text;
begin
  if to_regclass('public.hr_market_items') is null or to_regclass('public.hr_market_config') is null or to_regclass('public.hr_market_ceilings') is null then
    raise exception 'PRECONDITION: apply the market chain through 1271-market-pieces.sql first'; end if;
  v_def := regexp_replace(pg_get_viewdef('public.hr_market_items'::regclass, true), '[[:space:]]+', ' ', 'g');
  if position('LEAST(1000000000::bigint, GREATEST(c.ceiling_min, i.value * c.ceiling_mult, COALESCE(mc.ceiling, 0::bigint))) AS ceiling_each' in v_def) = 0
     and position('LEAST(1000000000::bigint, c.max_spend_per_day, c.max_proceeds_per_day, c.max_gross, GREATEST(c.ceiling_min, i.value * c.ceiling_mult, COALESCE(mc.ceiling, 0::bigint))) AS ceiling_each' in v_def) = 0 then
    raise exception 'PIN: hr_market_items is neither 1032''s image nor this file''s: another file moved its ceiling; re-pin'; end if;
end $pre$;

-- ── §1 THE CEILING HOLDS TO THE DAY'S CAPS ──
create or replace view public.hr_market_items with (security_invoker = true) as
  select i.item_id,
         (i.tradeable and i.value > 0 and v.item_id is not null
          and not exists (select 1 from public.hr_start_inventory k where k.item_id = i.item_id)
          and not exists (select 1 from public.hr_start_equipment e where e.item_id = i.item_id)
          and not exists (select 1 from public.hr_premium_login_reward p where p.item_id = i.item_id)) as listable,
         case when not i.tradeable then 'untradeable'
              when i.value <= 0 then 'no_value'
              when v.item_id is null then 'no_shop_price'
              when exists (select 1 from public.hr_start_inventory k where k.item_id = i.item_id)
                or exists (select 1 from public.hr_start_equipment e where e.item_id = i.item_id) then 'start_kit'
              when exists (select 1 from public.hr_premium_login_reward p where p.item_id = i.item_id) then 'premium'
         end as why,
         v.unit as floor_each,
         least(1000000000::bigint, c.max_spend_per_day, c.max_proceeds_per_day, c.max_gross,
               greatest(c.ceiling_min, i.value * c.ceiling_mult, coalesce(mc.ceiling, 0::bigint)))::bigint as ceiling_each,
         i.value as book
    from public.hr_items i
    left join public.hr_hunt_vendor_value v on v.item_id = i.item_id
    left join public.hr_market_ceilings mc on mc.item_id = i.item_id
    cross join public.hr_market_config c;

-- ── §2 GRANTS: owner-only, as 2027-03-14-jewelry-hallmark.sql left it ──
do $grants$
declare v_role text;
begin
  execute 'revoke all on public.hr_market_items from public, anon, authenticated, service_role';
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on public.hr_market_items from %I', v_role); end if;
  end loop;
end $grants$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED; the probe is rolled back by its sentinel (HRM84) ──
-- (a) the same six columns, still the owner's alone, still security_invoker
-- (b) no ceiling over the day's caps; every ceiling the old rule's number held to them, nothing else moved; some good reaches the cap (the
--     rule bites); every listable good can still be listed (its floor is not over its ceiling)
-- (c) THE LIST'S OWN BODY, on an account that does not exist: one gold over the cap is price_above_cap naming the cap; the cap itself is
--     past the price check (the next refusal is another's)
do $chk$
declare
  v_cols text; v_role text; v_cap bigint; v_bad bigint; v_item text; v_uid uuid := gen_random_uuid(); v_r jsonb; v_left bigint;
begin
  select string_agg(a.attname || ' ' || format_type(a.atttypid, a.atttypmod), ', ' order by a.attnum) into v_cols
    from pg_attribute a where a.attrelid = 'public.hr_market_items'::regclass and a.attnum > 0 and not a.attisdropped;
  if v_cols is distinct from 'item_id text, listable boolean, why text, floor_each bigint, ceiling_each bigint, book bigint' then
    raise exception 'market-ceiling-day-cap §4(a): the view reads %', v_cols; end if;
  if not coalesce((select 'security_invoker=true' = any (c.reloptions) from pg_class c where c.oid = 'public.hr_market_items'::regclass), false) then
    raise exception 'market-ceiling-day-cap §4(a): the view is not security_invoker'; end if;
  foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) and has_table_privilege(v_role, 'public.hr_market_items', 'select, insert, update, delete') then
      raise exception 'market-ceiling-day-cap §4(a): % reaches hr_market_items', v_role; end if;
  end loop;

  select least(c.max_spend_per_day, c.max_proceeds_per_day, c.max_gross) into v_cap from public.hr_market_config c;
  if v_cap is null or v_cap <= 0 then raise exception 'market-ceiling-day-cap §4(b): the config has no caps'; end if;
  select count(*) into v_bad from public.hr_market_items m
    cross join public.hr_market_config c
    left join public.hr_market_ceilings mc on mc.item_id = m.item_id
   where m.ceiling_each is distinct from
         least(v_cap, 1000000000::bigint, greatest(c.ceiling_min, m.book * c.ceiling_mult, coalesce(mc.ceiling, 0::bigint)));
  if v_bad <> 0 then raise exception 'market-ceiling-day-cap §4(b): % ceilings are not the rule held to the caps', v_bad; end if;
  select count(*) into v_bad from public.hr_market_items m where m.listable and m.floor_each > m.ceiling_each;
  if v_bad <> 0 then raise exception 'market-ceiling-day-cap §4(b): % listable goods have a floor over their ceiling', v_bad; end if;
  select m.item_id into v_item from public.hr_market_items m where m.listable and m.ceiling_each = v_cap order by m.book desc, m.item_id limit 1;

  if v_item is not null then
    begin
      v_r := public.hr_market_place(v_uid, 0, null, gen_random_uuid(), 'storage', v_item, 1, v_cap + 1, null);
      if v_r->>'error' is distinct from 'price_above_cap' or (v_r->'detail'->>'ceiling')::bigint is distinct from v_cap then
        raise exception 'market-ceiling-day-cap §4(c): % asked at % answered %', v_item, v_cap + 1, v_r; end if;
      v_r := public.hr_market_place(v_uid, 0, null, gen_random_uuid(), 'storage', v_item, 1, v_cap, null);
      if v_r->>'error' is null or v_r->>'error' in ('price_above_cap', 'price_below_shop', 'bad_price', 'listing_too_large', 'not_tradeable') then
        raise exception 'market-ceiling-day-cap §4(c): % asked at the cap answered %', v_item, v_r; end if;
      raise exception using errcode = 'HRM84', message = 'market-ceiling-day-cap probe done';
    exception when sqlstate 'HRM84' then null;
    end;
  end if;
  select count(*) into v_left from public.hr_rate_counters r where r.user_id = v_uid;
  if v_left <> 0 then raise exception 'market-ceiling-day-cap §4(c): the probe left % rate rows', v_left; end if;
end $chk$;
