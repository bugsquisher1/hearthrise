-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1089-shop-seed-gate.sql — THE SHOP SELLS A SEED ONLY TO A HERO WHO CAN PLANT IT: THE `shop` SECTION SAYS WHAT
--   EACH SEED STILL NEEDS, FROM THE SERVER'S OWN CATALOGUES (lane/a29-shop-market, backend-architect, 2026-11-29; the audit of
--   2026-11-29, tools/qa/audit-2026-11-29/RANKED.md R-14, breaker BR1).
--
-- STATUS: supabase/migration-notes/1089-shop-seed-gate.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after every file on set/v0.2.144. hr_shop_view's last image is
--   2026-11-25-shop-seeds.sql (APPLIED history); hr_trade_level_of is 1073-k1-job-slice.sql's, hr_farm_plot_level 2027-02-10's.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
-- EDGE: AFTER this file. supabase/functions/hr-accrue/shop-buy.js reads `needs` off the section it already reads; an edge that predates
--   it sells as today (no `needs` to read), and this file alone moves no purchase.
--
-- ── THE BUG (breaker BR1) ─────────────────────────────────────────────────────────────────────────
-- A Farming 1 hero bought a Carrot Seed ("Requires Farming 11 and plot tier 2" on its row) and the server sold it: 15 gp gone for a seed
--   hr_farm_plant refuses (level_too_low, plot_tier_locked). Every seed from Wheat to Moonbloom the same. The row's words were the
--   client's sum over src/data (CROPS, PLOT_TIERS); neither the button nor the server applied them.
--
-- ── THE RULE ──────────────────────────────────────────────────────────────────────────────────────
-- A seed offer is sold only while the hero meets BOTH planting gates hr_farm_plant applies: the crop's Farming Level (hr_crops.req_lv)
--   against the company's Farming (hr_trade_level_of(account, 'farming')) and the crop's plot tier (hr_crop_plot_tier.plot_tier) against
--   the account's (hr_farm_plot_level). The same catalogue rows, the same two readers, so a seed the Shop sells is one the field takes.
--
-- ── THE CONTRACT ──────────────────────────────────────────────────────────────────────────────────
-- §1 hr_shop_view(p_user, p_slot) RESTATED WHOLE from 2026-11-25-shop-seeds.sql, now plpgsql (tests/settle-budget.mjs SB-3: a SET-clause
--    SQL body is re-planned every call on PostgreSQL 17; it was the last section on SB-3's exception list). `offers` keeps its rows, order
--    and four keys; a SEED row a gate holds shut gains ONE key:
--      needs: { farming?: { need: int, have: int }, plot_tier?: { need: int, have: int } }   (only the gates not met; absent when none)
--    `bids` is unchanged. No character: null, as before.
-- §2 THE SECTION ROW, its note naming this file.
-- §4 SELF-CHECK, executed and rolled back.
-- THE DOOR: the edge verb shop_buy (supabase/functions/hr-accrue/shop-buy.js offerGate) reads the section in the state read it already
--   makes (spend.js gateAndRead) and refuses, before any apply:
--      offer_locked      409 { offer, needs }   the offer's row carries `needs` (any kind: the next gated kind needs no edge change)
--      offer_not_served  409 { offer }          a SEED offer the section does not list (fails closed; a tool or a piece keeps today's door)
--   each with the envelope the decision read. The client renders `needs` and holds Buy off (src/shell/windows/shop.js); it computes none.
--
-- ── CONCURRENCY / IDEMPOTENCY ─────────────────────────────────────────────────────────────────────
-- The gate is judged on the state read the purchase applies at (hr_apply refuses a stale version), and both levels it reads only RISE:
--   company_trade_xp is written `xp = xp + n` (1073), account_farm.plot_level only by hr_farm_upgrade_plot, upward. A race between the
--   read and the apply can only open a gate that was shut, never shut one that was read open, so no lock is needed for the gate to hold.
--   A refusal writes nothing and claims no intent key (it never reaches hr_apply): a retry after the hero levels is one purchase, never two.
--
-- ── EXPLOIT SURFACE DELTA ─────────────────────────────────────────────────────────────────────────
-- Narrower: a gold spend the server used to accept is refused. No new client verb, grant, delta key, table, price or journal kind. The
--   section gains two levels the envelope already carried (trade_jobs, farm_land). hr_shop_view stays owner-only (§4 (a)).
--
-- ── COST AT 100x PLAYERS ──────────────────────────────────────────────────────────────────────────
-- hr_shop_view runs once an envelope. It adds two primary-key probes (company_trade_xp, account_farm; the farm section makes the same two)
--   and one read of the crop catalogue (nine rows, a hash join). It drops the per-call re-plan of a SET-clause SQL body. No row is written.
--
-- REVERSIBILITY: re-run 2026-11-25-shop-seeds.sql §1 (the SQL body without `needs`) and its section row. The edge's offerGate then finds
--   no `needs` and sells every listed seed again. No player state is written by this file.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PIN ─────────────────────────────────────────────────────────────────
do $pre$
declare v_md5 text;
begin
  if to_regprocedure('public.hr_shop_view(uuid,integer)') is null or to_regprocedure('public.hr_trade_level_of(uuid,text)') is null
     or to_regprocedure('public.hr_farm_plot_level(uuid)') is null or to_regclass('public.hr_shop_supply_offers') is null
     or to_regclass('public.hr_crops') is null or to_regclass('public.hr_crop_plot_tier') is null or to_regclass('public.hr_state_sections') is null then
    raise exception '1089-shop-seed-gate PRECONDITION: hr_shop_view, the two planting readers (1073-k1-job-slice.sql, 2026-12-14-shared-farm.sql) or the crop catalogue is missing'; end if;
  -- THE PIN: 2026-11-25-shop-seeds.sql's image (the SQL body) or this file's own (a second apply)
  select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = 'public.hr_shop_view(uuid,integer)'::regprocedure;
  if v_md5 is distinct from '44219086f7b70305df4b4a688ead5378'
     and position('SHOP-SEED-GATE (1089-shop-seed-gate.sql)' in (select prosrc from pg_proc where oid = 'public.hr_shop_view(uuid,integer)'::regprocedure)) = 0 then
    raise exception '1089-shop-seed-gate PIN: hr_shop_view is neither 2026-11-25-shop-seeds.sql''s image nor this file''s own (md5 %): another file moved it; re-derive', v_md5; end if;
  -- ONE CROP A SEED, EACH WITH ITS TIER: the section keys a seed's needs by its item, and hr_farm_plant refuses an untiered crop
  if exists (select c.seed_item from public.hr_crops c where c.seed_item is not null group by c.seed_item having count(*) > 1)
     or exists (select 1 from public.hr_crops c where c.seed_item is not null
                 and not exists (select 1 from public.hr_crop_plot_tier t where t.crop_id = c.crop_id)) then
    raise exception '1089-shop-seed-gate PRECONDITION: a seed grows two crops, or a crop has no plot tier (the farm catalogues)'; end if;
end $pre$;

-- ── §1 THE `shop` SECTION: TOOLS, GEAR, SEEDS (EACH WITH WHAT IT STILL NEEDS) AND BIDS ──────────────────────────────────────────
create or replace function public.hr_shop_view(p_user uuid, p_slot int)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
declare
  v_farm  int;
  v_plot  int;
  v_needs jsonb;
begin
  -- hr_shop_view restated WHOLE by 1089-shop-seed-gate.sql from 2026-11-25-shop-seeds.sql's SQL image, as plpgsql (tests/settle-budget.mjs SB-3).
  if not exists (select 1 from public.player_state ps where ps.user_id = p_user and ps.slot = p_slot) then return null; end if;
  -- SHOP-SEED-GATE (1089-shop-seed-gate.sql): a seed is sold only to a hero hr_farm_plant would let plant it. The same two readers it
  -- judges by (the company's Farming, the account's plot tier), read once; a seed whose gates are all met carries no `needs`.
  v_farm := public.hr_trade_level_of(p_user, 'farming');
  v_plot := public.hr_farm_plot_level(p_user);
  select jsonb_object_agg(c.seed_item, jsonb_strip_nulls(jsonb_build_object(
           'farming',   case when c.req_lv > v_farm then jsonb_build_object('need', c.req_lv, 'have', v_farm) end,
           'plot_tier', case when t.plot_tier > v_plot then jsonb_build_object('need', t.plot_tier, 'have', v_plot) end)))
    into v_needs
    from public.hr_crops c join public.hr_crop_plot_tier t on t.crop_id = c.crop_id
   where c.seed_item is not null and (c.req_lv > v_farm or t.plot_tier > v_plot);
  return jsonb_build_object(
    -- the Shop keeps gear, tools and seeds; supplies come from the action bar (Tyler 2026-10-20; outfitter and seed counter, designer 2026-10-22)
    'offers', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('offer', o.offer_id, 'item', o.item_id, 'kind', o.kind, 'price', o.price,
                                                                               'needs', case when o.kind = 'seed' then v_needs -> o.item_id end))
                                         order by o.kind, o.price, o.item_id)
                          from public.hr_shop_supply_offers o where o.kind in ('tool', 'gear', 'seed')), '[]'::jsonb),
    'bids', coalesce((select jsonb_object_agg(pi.item_id, v.unit)
                        from public.player_inventory pi join public.hr_hunt_vendor_value v on v.item_id = pi.item_id
                       where pi.user_id = p_user and pi.slot = p_slot and pi.qty > 0), '{}'::jsonb));
end $fn$;
revoke execute on function public.hr_shop_view(uuid, int) from public, anon, authenticated, service_role;

-- ── §2 THE SECTION ROW ───────────────────────────────────────────────────────────────────────────
insert into public.hr_state_sections (key, fn, note) values
  ('shop', 'hr_shop_view', '1089-shop-seed-gate.sql: the tools, the outfitter''s gear and the seed counter at the catalogue price, each seed with the planting gates it still needs, and the vendor''s bid for every bag item; no supplies, no refill')
  on conflict (key) do update set fn = excluded.fn, note = excluded.note;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────────────────────────
do $chk$
declare
  v_uid constant uuid := '000000c0-0000-4000-a000-00005b0e1089';
  v jsonb;
  v_r text;
  v_seed text; v_crop text; v_lv int; v_tier int;
begin
  -- (a) the door held: SECURITY DEFINER, plpgsql, a pinned search_path, no client role runs it, the section names it
  if exists (select 1 from pg_proc p where p.oid = 'public.hr_shop_view(uuid,integer)'::regprocedure
              and (not p.prosecdef or p.prolang <> (select oid from pg_language where lanname = 'plpgsql') or p.proconfig is null
                   or p.prorettype <> 'jsonb'::regtype)) then
    raise exception '1089 VERIFY(a): hr_shop_view is not a SECURITY DEFINER plpgsql body with a pinned search_path'; end if;
  foreach v_r in array array['anon', 'authenticated', 'public'] loop
    if has_function_privilege(v_r, 'public.hr_shop_view(uuid,integer)', 'execute') then
      raise exception '1089 VERIFY(a): % runs hr_shop_view', v_r; end if;
  end loop;
  if not exists (select 1 from public.hr_state_sections where key = 'shop' and fn = 'hr_shop_view') then
    raise exception '1089 VERIFY(a): the shop section does not read hr_shop_view'; end if;

  -- the probe's crop: the cheapest seed whose crop needs more than a new company's Farming AND more than tier 1 land (the breaker's carrot)
  select c.seed_item, c.crop_id, c.req_lv, t.plot_tier into v_seed, v_crop, v_lv, v_tier
    from public.hr_crops c join public.hr_crop_plot_tier t on t.crop_id = c.crop_id
    join public.hr_shop_supply_offers o on o.item_id = c.seed_item and o.kind = 'seed'
   where c.req_lv > 1 and t.plot_tier > 1 order by o.price, c.crop_id limit 1;
  if v_seed is null then raise exception '1089 VERIFY-harness: no seed on sale is gated by both Farming and the plot tier'; end if;

  begin
    insert into auth.users (id) values (v_uid) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (v_uid, '1089-shop-seed-gate §4 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', v_uid::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception '1089 VERIFY-harness: no probe character: %', v; end if;
    perform set_config('request.jwt.claim.sub', '', true);

    -- (b) the offers are 2026-11-25's: every tool, gear and seed row at its catalogue price, nothing else, no refill
    v := public.hr_shop_view(v_uid, 0);
    if v ? 'refill' or jsonb_array_length(v->'offers') <> (select count(*) from public.hr_shop_supply_offers where kind in ('tool', 'gear', 'seed'))
       or exists (select 1 from jsonb_array_elements(v->'offers') e
                   where not exists (select 1 from public.hr_shop_supply_offers o
                                      where o.offer_id = e->>'offer' and o.item_id = e->>'item' and o.kind = e->>'kind' and o.price = (e->>'price')::bigint)) then
      raise exception '1089 VERIFY(b): the shop offers %', left((v->'offers')::text, 400); end if;
    -- (c) a new company on tier 1 land: every seed the field refuses carries exactly the gates it refuses on, with the server's numbers;
    --     a seed it takes, a tool and a piece of gear carry none
    if exists (select 1 from jsonb_array_elements(v->'offers') e
                left join public.hr_crops c on c.seed_item = e->>'item' and e->>'kind' = 'seed'
                left join public.hr_crop_plot_tier t on t.crop_id = c.crop_id
               where coalesce(e->'needs', 'null'::jsonb) is distinct from
                     case when c.crop_id is null or (c.req_lv <= 1 and t.plot_tier <= 1) then 'null'::jsonb
                          else jsonb_strip_nulls(jsonb_build_object(
                                 'farming', case when c.req_lv > 1 then jsonb_build_object('need', c.req_lv, 'have', 1) end,
                                 'plot_tier', case when t.plot_tier > 1 then jsonb_build_object('need', t.plot_tier, 'have', 1) end)) end) then
      raise exception '1089 VERIFY(c): a new company''s seed rows read %', left((v->'offers')::text, 600); end if;
    if not exists (select 1 from jsonb_array_elements(v->'offers') e where e->>'kind' = 'seed' and not (e ? 'needs')) then
      raise exception '1089 VERIFY(c): no seed is open to a new company (the first crop must be plantable)'; end if;
    -- (d) the company reaches the crop's Farming: only the plot tier is left; the land reaches its tier: nothing is left
    insert into public.company_trade_xp (user_id, trade_id, xp)
      values (v_uid, 'farming', (select min(x.xp) from public.hr_trade_xp x where x.level = v_lv))
      on conflict (user_id, trade_id) do update set xp = excluded.xp;
    if public.hr_trade_level_of(v_uid, 'farming') < v_lv then raise exception '1089 VERIFY-harness: the company did not reach Farming %', v_lv; end if;
    v := public.hr_shop_view(v_uid, 0);
    if (select e->'needs' from jsonb_array_elements(v->'offers') e where e->>'item' = v_seed)
       is distinct from jsonb_build_object('plot_tier', jsonb_build_object('need', v_tier, 'have', 1)) then
      raise exception '1089 VERIFY(d): % at Farming % on tier 1 land reads %', v_seed, v_lv,
        (select e from jsonb_array_elements(v->'offers') e where e->>'item' = v_seed); end if;
    insert into public.account_farm (user_id, plot_level) values (v_uid, v_tier)
      on conflict (user_id) do update set plot_level = excluded.plot_level;
    v := public.hr_shop_view(v_uid, 0);
    if (select e ? 'needs' from jsonb_array_elements(v->'offers') e where e->>'item' = v_seed) is distinct from false then
      raise exception '1089 VERIFY(d): % with both gates met still reads %', v_seed, (select e from jsonb_array_elements(v->'offers') e where e->>'item' = v_seed); end if;
    -- (e) no character, no section (as before)
    if public.hr_shop_view(v_uid, 5) is not null then raise exception '1089 VERIFY(e): a slot with no hero has a shop section'; end if;
    raise exception using errcode = 'HR889', message = '1089 §4 complete - rolling back';
  exception when sqlstate 'HR889' then
    null;
  end;
  if exists (select 1 from public.player_state where user_id = v_uid) or exists (select 1 from public.company_trade_xp where user_id = v_uid) then
    raise exception '1089 VERIFY(f): §4 LEAKED a probe row'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice '1089-shop-seed-gate: a seed row says the planting gates it still needs, the server''s own; the offers, the bids and the door unmoved; all green';
end $chk$;
