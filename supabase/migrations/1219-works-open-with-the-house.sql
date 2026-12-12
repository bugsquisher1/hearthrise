-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1219-works-open-with-the-house.sql — THE HALL'S WORKS OPEN WITH THE HOUSE: the works (12-targets 9.5) no longer wait for
--   every deed and room rung, which ask Pyre Field and Krell's Hold parts (Level 70 to 110); they open once the account holds the House deed
--   (thread "Fix late-game gold piling up", game designer, 2026-12-12; 12-targets 9.5b).
--
-- STATUS: supabase/migration-notes/1219-works-open-with-the-house.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): it runs after every file on its base, after 1099-hall-work-buy.sql (whose
--   hr_hall_missing it restates: PINNED in §0) and its callers 1102-hall-works-plan.sql, 1103-works-rule-switch.sql and 1174-block-card-again.sql
--   (each calls hr_hall_missing by name, so none is restated).
--   Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
-- EDGE: none. CLIENT: none needed (the House shows the works while `hall_works.open`; the refusal word hall_incomplete now reads "Buy the
--   House first", src/data/refusal-words.js, which ships with it).
-- ON THE PRE-EA SECURITY LIST (S-43, widened): a money gate moves earlier. No verb, price, cap, reserve, lock or ledger row changes.
--
-- ── THE DESIGN (12-targets 9.5b) ────────────────────────────────────────────────────────────────────────────────────────────────
--   The works are the light company's gold sink (9.5): an endless ladder, 40 h x 1.25^n of the top hero's wage, visible in town, no power.
--   9.5 opened them on a whole hall, read as "every deed and rung on sale". On this set the rungs on sale (the Garden and the Cellar) and the
--   Castle deed ask Ford Weed, Moonbloom, Barrow Nails, Gatekeeper's Chains and Yew, so a hall is whole only at Krell's Hold (Level 85 and up).
--   The reference company reaches it about day 30 and a company that plays 2 to 6 hours a day not by day 60. The chaos run's long worlds
--   (2026-12-12) ended day 60 with 17M gold an account and nothing to buy after day 6. The ledger (sinks/ledger.mjs) priced the hall in gold
--   only, so it never saw the gate. Ruled: the works open with the House deed, the first deed a hall has, bought for gold alone in the first
--   hour or two. The deeds and rungs stay what they are, a material chase beside the works, and the works card (1102) comes when the purse
--   first holds 3 days of pay, which is when gold starts to pile up.
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
-- §2 hr_hall_missing(user) RESTATED, same signature, owner-only: what still stands before the works, 1 while the account holds no House
--    deed (hr_account_property_tier under 1), 0 once it does. Every caller reads it as "> 0 is closed" (the quote's why hall_incomplete and
--    `missing`, the verb's refusal, the plan sweep, both cards), so the gate moves in one place.
-- ERRORS: no new words.
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────────────────────────────────────────────────────
--   None new. The works are bought only from the account's own purse at the server's quote under 1099's locks and caps (5 a day, the plan's
--   reserve); the gate reads the server's own deed row. Opening earlier means more gold can leave a purse, never arrive. Nothing crosses to
--   another player.
--
-- ── COST ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
--   Cheaper than before: one indexed read (the account's property tier) where 1099 joined every sellable offer.
--
-- ── ROLLBACK ────────────────────────────────────────────────────────────────────────────────────────────────────────────────
--   Restate hr_hall_missing from 1099-hall-work-buy.sql §2 (its image is §0's pin). Works bought stay bought.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PIN ────────────────────────────────────────────────────────────────────────────────────────────
do $mig$
declare v_md5 text; v_src text;
begin
  if to_regprocedure('public.hr_hall_missing(uuid)') is null or to_regprocedure('public.hr_account_property_tier(uuid)') is null
     or to_regprocedure('public.hr_hall_work_quote(uuid)') is null or to_regprocedure('public.hr_hall_work_buy(integer,integer,bigint,uuid)') is null
     or to_regprocedure('public.hr_time_offer_of(uuid)') is null or to_regclass('public.account_hall_works') is null then
    raise exception 'PRECONDITION: apply 1099-hall-work-buy.sql, 1102-hall-works-plan.sql and 1174-block-card-again.sql first'; end if;
  select md5(replace(prosrc, chr(13), '')), prosrc into v_md5, v_src from pg_proc where oid = 'public.hr_hall_missing(uuid)'::regprocedure;
  if v_md5 <> '05ba828f49da99de73f803756a10cdf0' and strpos(v_src, 'WORKS-OPEN (1219-works-open-with-the-house.sql') = 0 then
    raise exception 'PIN: hr_hall_missing is neither 1099''s image nor this file''s (md5 %): another file moved it; re-derive', v_md5; end if;
end $mig$;

-- ── §2 THE GATE ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
create or replace function public.hr_hall_missing(p_user uuid)
returns int language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
begin
  -- WORKS-OPEN (1219-works-open-with-the-house.sql; 12-targets 9.5b): what stands before the hall's works. 1 while the account holds no
  -- House deed (property tier 1), 0 once it does. The deeds and rungs above it are their own chase and no longer close the works.
  return case when public.hr_account_property_tier(p_user) >= 1 then 0 else 1 end;
end $fn$;
revoke all on function public.hr_hall_missing(uuid) from public, anon, authenticated, service_role;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, the probe rolled back by a sentinel ──
-- (a) owner-only, as 1099 made it.
-- (b) a new account (the Cottage) reads 1: the quote is closed (hall_incomplete) and a buy refuses hall_incomplete, nothing moved.
-- (c) the House deed and nothing else: 0, the quote is open and available, and the buy takes exactly the quote (one work, one ledger row).
do $chk$
declare
  c_u  constant uuid := '000000c0-0000-4000-a000-0000a1219001';
  k    constant text := '000000c0-0000-4000-b000-00a12190';
  v    jsonb; v_q jsonb; v_price bigint; v_role text; v_house text;
begin
  foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) and has_function_privilege(v_role, 'public.hr_hall_missing(uuid)', 'execute') then
      raise exception '1219 §4(a): % can execute hr_hall_missing', v_role; end if;
  end loop;
  select o.unlock_id into v_house from public.hr_unlock_offers o join public.hr_unlocks u on u.unlock_id = o.unlock_id
   where u.namespace = 'property' and o.value = 1 limit 1;
  if v_house is null or (select count(*) from public.hr_hall_works) < 1 then
    raise exception '1219 §4: the catalogue holds no House deed or no work to probe with'; end if;

  begin
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_u, 'role', 'authenticated')::text, true);
    insert into auth.users (id) values (c_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_u, '1219 works-open probe') on conflict (user_id) do nothing;
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception '1219 §4: hr_create_character(0) refused: %', v; end if;
    update public.account_wallet set gold = 5000000000 where user_id = c_u;

    -- (b) THE COTTAGE
    v_q := public.hr_hall_work_quote(c_u);
    if public.hr_hall_missing(c_u) <> 1 or (v_q->>'open')::boolean or (v_q->>'why') is distinct from 'hall_incomplete' then
      raise exception '1219 §4(b): a new account reads missing % and quote %', public.hr_hall_missing(c_u), v_q; end if;
    v_price := (v_q #>> '{next,price}')::bigint;
    v := public.hr_hall_work_buy(0, 0, v_price, (k || '0001')::uuid);
    if v->>'error' is distinct from 'hall_incomplete' or exists (select 1 from public.account_hall_works where user_id = c_u)
       or public.hr_purse_of(c_u) <> 5000000000 then
      raise exception '1219 §4(b): a buy with no House answered % and moved something', v - 'state'; end if;

    -- (c) THE HOUSE, nothing else
    insert into public.player_progress (user_id, slot, kind, key, value, period_key)
    select c_u, 0, u.progress_kind, o.unlock_id, o.value, ''
      from public.hr_unlock_offers o join public.hr_unlocks u on u.unlock_id = o.unlock_id where o.unlock_id = v_house
    on conflict (user_id, slot, kind, key, period_key) do update set value = greatest(player_progress.value, excluded.value);
    v_q := public.hr_hall_work_quote(c_u);
    v_price := (v_q #>> '{next,price}')::bigint;
    if public.hr_hall_missing(c_u) <> 0 or not (v_q->>'open')::boolean or not (v_q->>'available')::boolean
       or v_price is distinct from public.hr_hall_work_price(0, public.hr_faction_top_level(c_u)) then
      raise exception '1219 §4(c): the House alone reads missing % and quote %', public.hr_hall_missing(c_u), v_q; end if;
    v := public.hr_hall_work_buy(0, 0, v_price, (k || '0002')::uuid);
    if v->>'ok' <> 'true' or public.hr_purse_of(c_u) <> 5000000000 - v_price
       or (select count(*) from public.account_hall_works where user_id = c_u and ordinal = 0 and price = v_price) <> 1
       or (select count(*) from public.player_ledger l where l.user_id = c_u and l.intent = 'hall_work:0:' || v_price and l.gold = -v_price) <> 1 then
      raise exception '1219 §4(c): the buy with the House answered %', v - 'state'; end if;

    raise exception using errcode = 'HRW19', message = '1219 §4: probe rolled back';
  exception when sqlstate 'HRW19' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);
  if exists (select 1 from auth.users where id = c_u) or exists (select 1 from public.player_state where user_id = c_u)
     or exists (select 1 from public.account_hall_works where user_id = c_u) or exists (select 1 from public.player_ledger where user_id = c_u) then
    raise exception '1219 §4: LEAKED a probe row'; end if;
end $chk$;
