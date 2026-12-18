-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1288-store-day-budget.sql — THE STORE BUYS AT MOST ONE HOUR OF PAY IN TOWN GOODS FROM AN ACCOUNT A DAY
--   (lane/sec-market-1217, security-engineer, 2026-12-17; 13-security-list.md N-17; ruled in docs/design/redesign/12-targets.md 25.3).
--
-- STATUS: supabase/migration-notes/1288-store-day-budget.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12), after 2027-01-23-loot-dispatch.sql and 1089-shop-seed-gate.sql (§0 pins both bodies).
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §7 self-check. A second apply is byte-identical.
--
-- ── THE HOLE ────────────────────────────────────────────────────────────────
-- The store's floor price was ruled to exist only inside a daily budget (09 4.6 and 5.5): hr_trade_levers.store_budget_pm, 1000 = one hour of
-- wage an account a day. No sale read the number, so an account could sell every free hour of town work for gold the game makes (COMPUTED in
-- 25.3: a four mints 3.2 hours of wage a day that way). READ ON PRODUCTION (read only, 2026-10-19 to 12-15): nobody has. 43 account-days sold to
-- the store, 2 of them any town good, 2,528 gold at most in one, against a budget of 12,931 at Level 1.
--
-- ── THE RULE (12-targets 25.3) ──────────────────────────────────────────────
-- A TOWN GOOD is a good a town job makes: a face of hr_trade_recipes (generated from src/core/trades.js jobRecipes, crops included), however the
--   player came by it. An account sells the store at most hr_wage(its highest hero's Level) x store_budget_pm / 1000 gold of them a UTC day,
--   all its heroes together. Premium does not raise it. Outside it: every other thing the store buys, gear pieces (hr_piece_sell), and A HUNT'S
--   OWN LOOT AT DISPATCH, which is the hunted hour's pay.
-- NO ROAD MOVES TOWN GOODS INTO A HUNT'S LOOT. Dispatch calls a unit hunt loot only against hunt_session_tally.loot, the settle's own count of
--   what the hero's hunts landed, and books it there as it sells (§2), so the units sold outside the budget never pass the units hunts landed,
--   item by item. Supplies a hunt brings home unused are journalled kind 'hunt' (hunt_return), which that count leaves out; what the company
--   fire burnt or sold leaves the delta before it lands, so it is not in it either. "Don't pick up" takes its units after the count: such a
--   hero may sell as many town units in their place, the same gold its hunt's loot would have been. A hero keeps its last 20 hunts
--   (hr_hunt_limit sessions_kept), so loot older than those sells inside the budget.
--
-- ── THE CONTRACT ────────────────────────────────────────────────────────────
-- §1 hunt_session_tally.dispatched jsonb   { item: units Dispatch sold as this hunt's loot }. Written only by hr_hunt_loot_book.
-- §2 hr_hunt_loot_unsold(user, slot, item) -> units the hero's kept hunts landed, less sell-to-cover's (covered) and Dispatch's (dispatched)
--    hr_hunt_loot_book(user, slot, items)  takes them off, the oldest hunt first; raises when more is asked than was landed
-- §3 hr_store_budget_of(user) -> the day's budget in gold;  hr_store_budget_used(user) -> what today's sales have taken of it
-- §4 THE GATE: hr_ledger_store_budget, a BEFORE INSERT trigger on player_ledger for every sale to the store (intent vendor_sell%). It counts the
--    gold of the row's town goods, refuses past the budget, and stamps what it counted (meta.town_gold), so what was judged is what is charged.
--    On the row that journals the sale because every door's sale is one row there: vendor_sell and vendor_sell_many (the edge) and Dispatch, and
--    any door to come that files a store sale. hr_apply is not restated; its protected block turns the refusal into its answer.
-- §5 hr_loot_dispatch RESTATED WHOLE (2027-01-23): a Sell plan's town good sells its hunted units whole and its other units up to the gold left;
--    the answer's kept gains `store` (stacks the store did not take whole), and beside it `store_left`: the gold the store still pays for town goods
--    today, read after the sale, when it cut a stack or refused the sale (null otherwise). Nothing else moves.
-- §6 hr_shop_view RESTATED WHOLE (1089): the `shop` section gains `store` { limit, left, goods: [item] }, so a Sell button never promises more than
--    this file pays: while the bag holds a town good the store bids on (`goods`), and once the account sold any today (so a hero's sale tells its
--    other heroes' windows what is left; `goods` may be empty). Absent otherwise. offers and bids are unchanged.
--
-- ── ERROR TAXONOMY ──────────────────────────────────────────────────────────
--   store_budget { limit, used, left, add }     hr_apply's answer to a sale past the budget (the edge: 409 with the envelope). The WHOLE sale is
--                                               refused: it named exact lines, and the player confirmed their total
--   store_budget { limit, left, stacks }        hr_loot_dispatch, when nothing else moved (claims no key)
--   sell_refused: 'store_budget', store_left    hr_loot_dispatch beside what it stored: another hero's sale took the budget between its read and its sale
--
-- ── LOCK ORDER (unchanged) ──────────────────────────────────────────────────
--   the hero, the account's Storage key, the hero's bag rows, then inside hr_apply the rate bucket and the purse LAST. The gate reads the day
--   under the purse row (hr_purse_lock, already hr_apply's), in a statement after it, so two heroes of one account judge one after the other.
--   Dispatch books the loot after its sale, on the hero's own ENDED hunts under the hero's key: nothing else writes those rows.
--
-- ── EXPLOIT SURFACE (ON THE EA SECURITY LIST: N-17) ─────────────────────────
--   Narrower: the store pays less, never more. No verb, grant or client value added; the client still names an item and a count. A sale's lines are
--   the edge's and Dispatch's own records; gold a row does not explain by a line counts against the budget. Goods sold to other players first
--   spend THEIR budget at the store, which is the ruled way on ("another player").
--
-- ── COST AT 100x PLAYERS ────────────────────────────────────────────────────
--   A sale with no town good: one read of its own lines. With one: the account's Levels and its gold rows since midnight (player_ledger_gold_idx).
--   Dispatch: a town good planned Sell reads the hero's kept hunts (20 at most). The envelope: the bids' own read now says which are town goods, one
--   read of the account's gold rows since midnight (READ ON PRODUCTION 2026-12-17: 57 an account-day, 121 at most; the pieces section's sell_left
--   reads the same range), and the Levels only when there is a day to state. No new row; one jsonb on an ended hunt's tally a Dispatch that sells its loot.
--
-- REVERSIBLE: drop the trigger, then 2027-01-23's hr_loot_dispatch and 1089's hr_shop_view again. Nothing of a player's is reshaped.
-- EDGE: none (spend.js hands hr_apply's refusal on as it is). CLIENT: the same lane's; an older client reads the refusal as a limit.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PINS ──
do $pre$
declare r record; v_src text;
begin
  if to_regclass('public.hr_trade_recipes') is null or to_regclass('public.hr_trade_levers') is null or to_regclass('public.hr_hunt_vendor_value') is null
     or to_regclass('public.player_ledger') is null or to_regclass('public.hunt_sessions') is null or to_regclass('public.hunt_session_tally') is null
     or to_regprocedure('public.hr_wage(integer)') is null or to_regprocedure('public.hr_faction_top_level(uuid)') is null
     or to_regprocedure('public.hr_purse_lock(uuid)') is null or to_regprocedure('public.hr_reject(text,jsonb)') is null
     or to_regprocedure('public.hr_utc_day_start(timestamptz)') is null or to_regprocedure('public.hr_jsonb_add(jsonb,jsonb)') is null
     or to_regprocedure('public.hr_apply(uuid,integer,bigint,uuid,jsonb)') is null then
    raise exception '1288 PRECONDITION: the trade catalogue, the wage, the hunt tally, the purse or hr_apply is missing'; end if;
  if (select count(*) from public.hr_trade_levers where id) <> 1 or not exists (select 1 from public.hr_trade_recipes) then
    raise exception '1288 PRECONDITION: the trade levers or recipes are empty (every town good would be refused, or none bound)'; end if;
  -- each restated body is the image it was written from, or this file's own (a second apply)
  for r in select * from (values
    ('public.hr_loot_dispatch(integer,uuid)', 'c561bed6c279d809036366db6005183d', '2027-01-23-loot-dispatch.sql'),
    ('public.hr_shop_view(uuid,integer)', '8b03af857a1e88c48e01f19df23c9b89', '1089-shop-seed-gate.sql')) p(sig, pre, src) loop
    select replace(prosrc, chr(13), '') into v_src from pg_proc where oid = to_regprocedure(r.sig);
    if v_src is null or (md5(v_src) <> r.pre and position('STORE-DAY-BUDGET (1288-store-day-budget.sql)' in v_src) = 0) then
      raise exception '1288 PIN: % is neither %''s image nor this file''s own (md5 %): another file moved it; re-derive', r.sig, r.src, md5(v_src); end if;
  end loop;
end $pre$;

-- ── §1 WHAT DISPATCH SOLD OF A HUNT'S LOOT ──
alter table public.hunt_session_tally add column if not exists dispatched jsonb not null default '{}'::jsonb;
do $mig$
begin
  if not exists (select 1 from pg_constraint where conname = 'hunt_session_tally_dispatched_check') then
    alter table public.hunt_session_tally add constraint hunt_session_tally_dispatched_check check (jsonb_typeof(dispatched) = 'object'); end if;
end $mig$;
comment on column public.hunt_session_tally.dispatched is
  '1288-store-day-budget.sql: { item: units } of this hunt''s loot Dispatch has sold outside the store''s day budget. Written only by hr_hunt_loot_book, never past loot less covered.';

-- ── §2 WHAT A HERO'S HUNTS LANDED AND DISPATCH HAS NOT SOLD ──
create or replace function public.hr_hunt_loot_unsold(p_user uuid, p_slot int, p_item text)
returns bigint language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
begin
  return coalesce((
    select sum(greatest(0, floor(coalesce((t.loot ->> p_item)::numeric, 0)) - coalesce((t.covered ->> p_item)::numeric, 0)
                           - coalesce((t.dispatched ->> p_item)::numeric, 0)))
      from public.hunt_sessions s join public.hunt_session_tally t on t.session_id = s.id
     where s.user_id = p_user and s.slot = p_slot and s.ended_at is not null), 0)::bigint;
end $fn$;

create or replace function public.hr_hunt_loot_book(p_user uuid, p_slot int, p_items jsonb)
returns void language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_i record; v_t record; v_n bigint; v_take bigint;
begin
  for v_i in select e.key as item, (e.value #>> '{}')::bigint as n from jsonb_each(p_items) e order by e.key loop
    v_n := v_i.n;
    for v_t in
      select t.session_id, (greatest(0, floor(coalesce((t.loot ->> v_i.item)::numeric, 0)) - coalesce((t.covered ->> v_i.item)::numeric, 0)
                                        - coalesce((t.dispatched ->> v_i.item)::numeric, 0)))::bigint as free
        from public.hunt_sessions s join public.hunt_session_tally t on t.session_id = s.id
       where s.user_id = p_user and s.slot = p_slot and s.ended_at is not null and t.loot ? v_i.item
       order by s.entered_at, s.id for update of t
    loop
      exit when v_n <= 0;
      v_take := least(v_n, v_t.free);
      continue when v_take <= 0;
      update public.hunt_session_tally t set dispatched = public.hr_jsonb_add(t.dispatched, jsonb_build_object(v_i.item, v_take))
       where t.session_id = v_t.session_id;
      v_n := v_n - v_take;
    end loop;
    if v_n > 0 then raise exception 'hr_hunt_loot_book: % more % than the hero''s hunts landed', v_n, v_i.item; end if;
  end loop;
end $fn$;

-- ── §3 THE DAY'S BUDGET AND WHAT IS GONE OF IT ──
create or replace function public.hr_store_budget_of(p_user uuid)
returns bigint language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
begin
  return coalesce((select public.hr_wage(public.hr_faction_top_level(p_user)) * l.store_budget_pm / 1000 from public.hr_trade_levers l where l.id), 0);
end $fn$;

create or replace function public.hr_store_budget_used(p_user uuid)
returns bigint language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
begin
  -- the append-only journal, this UTC day, every hero of the account: the gold §4 counted on each store sale
  return coalesce((select sum((l.meta ->> 'town_gold')::bigint) from public.player_ledger l
                    where l.user_id = p_user and l.at >= public.hr_utc_day_start(now()) and l.gold <> 0 and l.intent like 'vendor\_sell%'), 0)::bigint;
end $fn$;

-- ── §4 THE GATE, ON THE ROW THAT JOURNALS THE SALE ──
create or replace function public.hr_ledger_store_budget()
returns trigger language plpgsql set search_path = public, pg_catalog as $fn$
declare v_lines jsonb; v_free numeric; v_add bigint; v_limit bigint; v_used bigint;
begin
  -- the sale's lines as their door wrote them: { item: [units, gold each] } (vendor_sell_many, Dispatch), or one item's (vendor_sell)
  v_lines := case when jsonb_typeof(new.meta -> 'lines') = 'object' then new.meta -> 'lines'
                  when jsonb_typeof(new.meta -> 'item') = 'string'
                    then jsonb_build_object(new.meta ->> 'item', jsonb_build_array(new.meta -> 'qty', new.meta -> 'unit_gold'))
                  else '{}'::jsonb end;
  -- what the budget leaves alone: a line no town job makes, and at Dispatch the units its own hunts landed (§5 says how many)
  select coalesce(sum(x.unit * case when x.town then least(x.qty, x.hunted) else x.qty end), 0) into v_free
    from (select (e.value ->> 0)::numeric as qty, (e.value ->> 1)::numeric as unit,
                 exists (select 1 from public.hr_trade_recipes r where r.face = e.key) as town,
                 case when new.meta ->> 'via' = 'loot_dispatch' and jsonb_typeof(new.meta -> 'hunted' -> e.key) = 'number'
                      then greatest(0, (new.meta -> 'hunted' ->> e.key)::numeric) else 0 end as hunted
            from jsonb_each(v_lines) e
           where jsonb_typeof(e.value) = 'array' and jsonb_typeof(e.value -> 0) = 'number' and jsonb_typeof(e.value -> 1) = 'number') x;
  v_add := greatest(0, new.gold - floor(v_free))::bigint;   -- gold no line explains counts
  if v_add = 0 then return new; end if;
  -- THE ACCOUNT'S LOCK, then the day read in a later statement: a sale of another hero that held the purse is in it
  perform public.hr_purse_lock(new.user_id);
  v_limit := public.hr_store_budget_of(new.user_id);
  v_used := public.hr_store_budget_used(new.user_id);
  if v_used + v_add > v_limit then
    perform public.hr_reject('store_budget', jsonb_build_object('limit', v_limit, 'used', v_used, 'left', greatest(0, v_limit - v_used), 'add', v_add)); end if;
  new.meta := new.meta || jsonb_build_object('town_gold', v_add);
  return new;
end $fn$;
create or replace trigger hr_ledger_store_budget before insert on public.player_ledger
  for each row when (new.intent like 'vendor\_sell%' and new.gold > 0 and new.folded is null)
  execute function public.hr_ledger_store_budget();

revoke execute on function public.hr_hunt_loot_unsold(uuid, int, text) from public, anon, authenticated, service_role;
revoke execute on function public.hr_hunt_loot_book(uuid, int, jsonb) from public, anon, authenticated, service_role;
revoke execute on function public.hr_store_budget_of(uuid) from public, anon, authenticated, service_role;
revoke execute on function public.hr_store_budget_used(uuid) from public, anon, authenticated, service_role;
revoke execute on function public.hr_ledger_store_budget() from public, anon, authenticated, service_role;

-- ── §5 DISPATCH LOOT ──
create or replace function public.hr_loot_dispatch(p_slot int, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
-- 2027-01-23-loot-dispatch.sql (Tyler 2026-10-25): run the hero's loot plans on its bag, in
-- town. Every planned stack whole: deposit -> the account's Storage while it has room (a kind
-- already there always fits; new kinds in item order), sell -> the vendor's bid through ONE
-- hr_apply. Locked stacks and start-kit items are never moved. The client names nothing.
-- STORE-DAY-BUDGET (1288-store-day-budget.sql): a town good sells its hunted units whole, its other units up to the gold the store's day has left.
declare
  c_verb       constant text   := 'loot_dispatch';
  c_max_kinds  constant int    := 200;        -- hr_apply's c_max_item_kinds: the sale's lines per press
  c_max_units  constant bigint := 1000000;    -- hr_apply's c_max_item_delta: one stack's units per press
  c_max_gold   constant bigint := 50000000;   -- hr_apply's c_max_gold_delta: the sale's gold per press
  v_uid     uuid := auth.uid();
  v_r       jsonb;
  v_s       public.hunt_sessions%rowtype;
  v_version bigint;
  v_row     record;
  v_q       bigint;
  v_stored  jsonb := '{}'::jsonb;  v_stored_n int := 0;  v_stored_u bigint := 0;
  v_unpl    jsonb := '{}'::jsonb;  v_unpl_n int := 0;
  v_sitems  jsonb := '{}'::jsonb;  v_lines jsonb := '{}'::jsonb;  v_sold jsonb := '{}'::jsonb;
  v_sold_n  int := 0;  v_sold_u bigint := 0;  v_gold bigint := 0;  v_canon text := '';
  v_locked  int := 0;  v_kit int := 0;  v_later int := 0;
  v_own     bigint;  v_hunted jsonb := '{}'::jsonb;        -- the units of a town good this hero's hunts landed
  v_left    bigint;  v_cut boolean;  v_short int := 0;     -- the gold the store still pays for town goods today (read when one asks); stacks it cut
  v_a       jsonb;
  v_refused text;
  v_sold_ok boolean := false;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  -- IDEMPOTENCY (unlocked pre-check): a decided key answers its stored result.
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, c_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  -- SETTLE-BEFORE-MUTATE (2026-09-28-settle-before-mutate.sql): an unpaid town window is priced
  -- at the bag that existed during it, so nothing leaves the bag while one is open.
  v_r := public.hr_settle_first_noted(c_verb, v_uid, p_slot);
  if v_r is not null then return v_r; end if;
  if not public.hr_rpc_gate('bank_move') then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'rate_limited')); end if;

  -- (1) THE HERO: its advisory key, its row, its open hunt (hr_hunt_lock) ...
  v_s := public.hr_hunt_lock(v_uid, p_slot);
  select version into v_version from public.player_state where user_id = v_uid and slot = p_slot;
  if v_version is null then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  -- ... the same key AGAIN, under the lock: a press racing this one on its key has committed by now.
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, c_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  -- A hero out hunting is not in town (Storage is at home, the vendor in town).
  if v_s.id is not null then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'hunting', 'hunt', v_s.hunt_id)); end if;
  -- (2) THE ACCOUNT'S STORAGE LOCK (hr_bank_move's key), before anything below can take the purse.
  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));

  -- (3) THE PLAN, read under the locks: every bag stack with a deposit or sell plan, item order.
  for v_row in
    select i.item_id, i.qty, r.loot_rule as plan, r.locked, vv.unit,
           exists (select 1 from public.hr_trade_recipes t where t.face = i.item_id) as town
      from public.player_inventory i
      join public.player_item_rules r on r.user_id = i.user_id and r.slot = i.slot and r.item_id = i.item_id
      left join public.hr_hunt_vendor_value vv on vv.item_id = i.item_id
     where i.user_id = v_uid and i.slot = p_slot and i.qty > 0 and r.loot_rule in ('deposit', 'sell')
     order by i.item_id
       for update of i
  loop
    if v_row.locked then v_locked := v_locked + 1; continue; end if;
    if public.hr_loot_plan_refusal(v_row.item_id, v_row.plan) is not null then v_kit := v_kit + 1; continue; end if;
    if v_row.plan = 'deposit' then
      -- BAG -> STORAGE, the whole stack, while the account has room (hr_bank_move's rule:
      -- the kinds in Storage + the kinds it has listed, under its own cap).
      if not public.hr_storage_room_fits(v_uid, v_row.item_id) then
        v_unpl := v_unpl || jsonb_build_object(v_row.item_id, v_row.qty);
        v_unpl_n := v_unpl_n + 1;
        continue;
      end if;
      delete from public.player_inventory where user_id = v_uid and slot = p_slot and item_id = v_row.item_id;
      insert into public.account_bank as b (user_id, item_id, qty, updated_at)
        values (v_uid, v_row.item_id, v_row.qty, now())
        on conflict (user_id, item_id) do update set qty = b.qty + excluded.qty, updated_at = now();
      v_stored := v_stored || jsonb_build_object(v_row.item_id, v_row.qty);
      v_stored_n := v_stored_n + 1;
      v_stored_u := v_stored_u + v_row.qty;
    else
      -- SELL: priced by the catalogue's bid alone; one press stays inside hr_apply's clamps
      -- (what does not fit stays in the bag for the next press, counted as `later`).
      v_q := least(v_row.qty, c_max_units);
      -- A TOWN GOOD: this hero's hunted units first, then the store's day for the rest (no lock: a sale that raced this read is hr_apply's to refuse)
      v_own := 0;  v_cut := false;
      if v_row.town then
        v_own := least(v_q, public.hr_hunt_loot_unsold(v_uid, p_slot, v_row.item_id));
        if v_left is null and v_q > v_own then v_left := greatest(0, public.hr_store_budget_of(v_uid) - public.hr_store_budget_used(v_uid)); end if;
        if v_q - v_own > v_left / v_row.unit then v_q := v_own + v_left / v_row.unit; v_cut := true; end if;
      end if;
      if v_q > 0 and (v_sold_n >= c_max_kinds or v_gold + v_q * v_row.unit > c_max_gold) then v_later := v_later + 1; continue; end if;
      if v_cut then v_short := v_short + 1; elsif v_q < v_row.qty then v_later := v_later + 1; end if;
      continue when v_q = 0;
      if v_q > v_own and v_row.town then v_left := v_left - (v_q - v_own) * v_row.unit; end if;
      if v_own > 0 then v_hunted := v_hunted || jsonb_build_object(v_row.item_id, v_own); end if;
      v_sitems := v_sitems || jsonb_build_object(v_row.item_id, -v_q);
      v_lines  := v_lines || jsonb_build_object(v_row.item_id, jsonb_build_array(v_q, v_row.unit));
      v_sold   := v_sold || jsonb_build_object(v_row.item_id, v_q);
      v_canon  := v_canon || v_row.item_id || '*' || v_q || ',';
      v_sold_n := v_sold_n + 1;
      v_sold_u := v_sold_u + v_q;
      v_gold   := v_gold + v_q * v_row.unit;
    end if;
  end loop;

  -- (4) THE SALE: ONE hr_apply, the vendor_sell_many journal (kind shop, gold_kind vendor_sale,
  -- gold_in stamped, its item_locked refusal and its day budget), the purse locked last.
  if v_sold_n > 0 then
    v_a := public.hr_apply(v_uid, p_slot, v_version, md5(p_idem::text || ':loot_dispatch_sell')::uuid,
             jsonb_build_object('gold', v_gold, 'items', v_sitems,
               'journal', jsonb_build_object('kind', 'shop',
                 'intent', 'vendor_sell_many:' || v_sold_n || ':' || left(md5(v_canon), 16),
                 'meta', jsonb_build_object('lines', v_lines, 'via', c_verb)
                         || case when v_hunted = '{}'::jsonb then '{}'::jsonb else jsonb_build_object('hunted', v_hunted) end)));
    v_sold_ok := coalesce(v_a->>'ok', '') = 'true';
    if not v_sold_ok then v_refused := coalesce(v_a->>'error', 'refused'); end if;
    -- a hunted unit is loot once
    if v_sold_ok and v_hunted <> '{}'::jsonb then perform public.hr_hunt_loot_book(v_uid, p_slot, v_hunted); end if;
  end if;

  -- NOTHING MOVED: a refusal (writes nothing, keeps the key free).
  if v_stored_n = 0 and not v_sold_ok then
    if v_refused is not null then
      return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', v_refused) || coalesce(v_a - 'ok' - 'error', '{}'::jsonb));
    end if;
    if v_unpl_n > 0 then
      return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'storage_full',
        'cap', public.hr_storage_room_cap(v_uid), 'used', public.hr_storage_room_used(v_uid), 'stacks', v_unpl_n));
    end if;
    if v_short > 0 then
      return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'store_budget',
        'limit', public.hr_store_budget_of(v_uid), 'left', v_left, 'stacks', v_short));
    end if;
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'nothing_to_dispatch',
      'locked', v_locked, 'kit', v_kit, 'later', v_later));
  end if;

  -- THE DEPOSIT'S JOURNAL: one aggregate row (rule 6 - never per stack). qty is the BAG-side
  -- signed total (negative); meta.items names every stack; the other side is the account's.
  if v_stored_n > 0 then
    insert into public.player_ledger (user_id, slot, kind, intent, qty, meta)
      values (v_uid, p_slot, 'bank', c_verb || ':deposit', -v_stored_u,
              jsonb_build_object('dir', 'deposit', 'depot', 'account', 'items', v_stored, 'stacks', v_stored_n));
  end if;
  -- ONE VERSION STEP per press: hr_apply's when it sold, else this one.
  if v_sold_ok then
    v_version := (v_a->>'version')::bigint;
  else
    v_version := v_version + 1;
    update public.player_state set version = v_version, updated_at = now() where user_id = v_uid and slot = p_slot;
  end if;

  v_r := jsonb_build_object('ok', true, 'version', v_version,
    'stored', jsonb_build_object('stacks', v_stored_n, 'units', v_stored_u, 'items', v_stored),
    'sold', case when v_sold_ok then jsonb_build_object('stacks', v_sold_n, 'units', v_sold_u, 'gold', v_gold, 'items', v_sold)
                 else jsonb_build_object('stacks', 0, 'units', 0, 'gold', 0, 'items', '{}'::jsonb) end,
    'unplaced', jsonb_build_object('stacks', v_unpl_n, 'items', v_unpl,
                  'why', case when v_unpl_n > 0 then 'storage_full' end,
                  'cap', public.hr_storage_room_cap(v_uid), 'used', public.hr_storage_room_used(v_uid)),
    'kept', jsonb_build_object('locked', v_locked, 'kit', v_kit, 'later', v_later, 'store', v_short),
    'store_left', case when v_short > 0 or v_refused = 'store_budget'
                       then greatest(0, public.hr_store_budget_of(v_uid) - public.hr_store_budget_used(v_uid)) end,
    'sell_refused', v_refused);
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, c_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  return v_r;
end $fn$;
revoke all on function public.hr_loot_dispatch(int, uuid) from public, anon, authenticated, service_role;
grant execute on function public.hr_loot_dispatch(int, uuid) to authenticated;

-- ── §6 THE `shop` SECTION SAYS WHAT THE STORE STILL BUYS ──
create or replace function public.hr_shop_view(p_user uuid, p_slot int)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
declare
  v_farm  int;
  v_plot  int;
  v_needs jsonb;
  v_bids  jsonb;
  v_goods jsonb;
  v_used  bigint;
  v_limit bigint;
begin
  -- hr_shop_view restated WHOLE by 1089-shop-seed-gate.sql from 2026-11-25-shop-seeds.sql's SQL image, as plpgsql (tests/settle-budget.mjs SB-3),
  -- and again by STORE-DAY-BUDGET (1288-store-day-budget.sql): `store`, the account's day for town goods.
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
  -- the vendor's bid for each bag item, and which of them the store's day budget binds
  select jsonb_object_agg(pi.item_id, v.unit),
         jsonb_agg(pi.item_id order by pi.item_id) filter (where exists (select 1 from public.hr_trade_recipes r where r.face = pi.item_id))
    into v_bids, v_goods
    from public.player_inventory pi join public.hr_hunt_vendor_value v on v.item_id = pi.item_id
   where pi.user_id = p_user and pi.slot = p_slot and pi.qty > 0;
  -- stated while this bag holds one, and once any hero of the account sold one today: every open window reads the newest
  v_used := public.hr_store_budget_used(p_user);
  if v_goods is not null or v_used > 0 then v_limit := public.hr_store_budget_of(p_user); end if;
  return jsonb_build_object(
    -- the Shop keeps gear, tools and seeds; supplies come from the action bar (Tyler 2026-10-20; outfitter and seed counter, designer 2026-10-22)
    'offers', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('offer', o.offer_id, 'item', o.item_id, 'kind', o.kind, 'price', o.price,
                                                                               'needs', case when o.kind = 'seed' then v_needs -> o.item_id end))
                                         order by o.kind, o.price, o.item_id)
                          from public.hr_shop_supply_offers o where o.kind in ('tool', 'gear', 'seed')), '[]'::jsonb),
    'bids', coalesce(v_bids, '{}'::jsonb))
    || case when v_limit is null then '{}'::jsonb else jsonb_build_object('store',
         jsonb_build_object('limit', v_limit, 'left', greatest(0, v_limit - v_used), 'goods', coalesce(v_goods, '[]'::jsonb))) end;
end $fn$;
revoke execute on function public.hr_shop_view(uuid, int) from public, anon, authenticated, service_role;

-- ── §7 SELF-CHECK (CLAUDE.md §4), EXECUTED on throwaway accounts, every probe rolled back ──
do $chk$
declare
  c_a constant uuid := '000000c0-0000-4000-a000-00005b0e1288';
  c_b constant uuid := '000000c0-0000-4000-a000-00005b0e1289';
  v jsonb; v_u uuid; v_r text; v_s int;
  v_good text; v_unit bigint; v_junk text; v_junit bigint;
  v_limit bigint; v_full bigint; v_purse bigint; v_sid uuid;
begin
  -- (a) the doors: no client role runs a helper, Dispatch is the signed-in player's alone, the gate stands on the journal
  foreach v_r in array array['anon', 'authenticated', 'service_role', 'public'] loop
    if exists (select 1 from unnest(array['public.hr_hunt_loot_unsold(uuid,integer,text)', 'public.hr_hunt_loot_book(uuid,integer,jsonb)',
                 'public.hr_store_budget_of(uuid)', 'public.hr_store_budget_used(uuid)', 'public.hr_ledger_store_budget()',
                 'public.hr_shop_view(uuid,integer)']) f where has_function_privilege(v_r, f, 'execute'))
       or has_function_privilege(v_r, 'public.hr_loot_dispatch(integer,uuid)', 'execute') is distinct from (v_r = 'authenticated') then
      raise exception '1288 VERIFY(a): % holds a door it must not, or the player lost Dispatch', v_r; end if;
  end loop;
  if not exists (select 1 from pg_trigger t where t.tgrelid = 'public.player_ledger'::regclass and t.tgname = 'hr_ledger_store_budget' and t.tgenabled = 'O') then
    raise exception '1288 VERIFY(a): the gate is not on the journal'; end if;

  select t.face, w.unit into v_good, v_unit from public.hr_trade_recipes t join public.hr_hunt_vendor_value w on w.item_id = t.face
   where public.hr_loot_plan_refusal(t.face, 'sell') is null order by w.unit, t.face limit 1;
  select w.item_id, w.unit into v_junk, v_junit from public.hr_hunt_vendor_value w join public.hr_items i on i.item_id = w.item_id
   where public.hr_loot_plan_refusal(w.item_id, 'sell') is null and not exists (select 1 from public.hr_trade_recipes t where t.face = w.item_id)
   order by w.unit, w.item_id limit 1;
  if v_good is null or v_junk is null then raise exception '1288 VERIFY-harness: no town good, or no other good, the store buys'; end if;

  begin
    foreach v_u in array array[c_a, c_b] loop
      insert into auth.users (id) values (v_u) on conflict (id) do nothing;
      insert into public.hr_access_allowlist (user_id, note) values (v_u, '1288-store-day-budget self-check') on conflict (user_id) do nothing;
      perform set_config('request.jwt.claim.sub', v_u::text, true);
      for v_s in 0 .. case when v_u = c_a then 1 else 0 end loop
        v := public.hr_create_character(v_s);
        if coalesce(v->>'ok', '') <> 'true' then raise exception '1288 VERIFY-harness: no probe hero %: %', v_s, v; end if;
      end loop;
    end loop;
    delete from public.player_inventory where user_id in (c_a, c_b);
    if public.hr_shop_view(c_a, 0) ? 'store' then
      raise exception '1288 VERIFY(b): with no town good held and none sold the section states %', public.hr_shop_view(c_a, 0)->'store'; end if;
    v_limit := public.hr_store_budget_of(c_a);
    v_full := v_limit / v_unit;                              -- the most units of the good the day buys
    insert into public.player_inventory (user_id, slot, item_id, qty) values
      (c_a, 0, v_good, v_full + 9), (c_a, 0, v_junk, 3), (c_a, 1, v_good, 5), (c_b, 0, v_good, 5);

    -- (b) the budget: an hour of the wage at the account's top Level by the lever, none of it spent; the section says so and names the good
    if v_limit <= 0 or v_limit <> public.hr_wage(1) * (select store_budget_pm from public.hr_trade_levers where id) / 1000 then
      raise exception '1288 VERIFY(b): a Level 1 account''s budget is %', v_limit; end if;
    v := public.hr_shop_view(c_a, 0);
    if v->'store' is distinct from jsonb_build_object('limit', v_limit, 'left', v_limit, 'goods', jsonb_build_array(v_good))
       or (v->'bids'->>v_junk)::bigint is distinct from v_junit then
      raise exception '1288 VERIFY(b): the section reads %, bids %', v->'store', v->'bids'; end if;

    -- (c) one unit past the budget is refused whole and moves nothing; the budget itself sells; then nothing more from either hero
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    v_purse := public.hr_purse_lock(c_a);
    v := public.hr_apply(c_a, 0, (select version from public.player_state where user_id = c_a and slot = 0), gen_random_uuid(),
      jsonb_build_object('gold', (v_full + 1) * v_unit, 'items', jsonb_build_object(v_good, -(v_full + 1)), 'journal', jsonb_build_object('kind', 'shop',
        'intent', 'vendor_sell:' || v_good || ':' || (v_full + 1), 'meta', jsonb_build_object('item', v_good, 'qty', v_full + 1, 'unit_gold', v_unit))));
    if v->>'error' is distinct from 'store_budget' or (v->>'left')::bigint is distinct from v_limit or public.hr_purse_lock(c_a) <> v_purse
       or (select qty from public.player_inventory where user_id = c_a and slot = 0 and item_id = v_good) is distinct from v_full + 9
       or exists (select 1 from public.player_ledger where user_id = c_a and intent like 'vendor\_sell%') then
      raise exception '1288 VERIFY(c): a sale past the budget answered %', v; end if;
    v := public.hr_apply(c_a, 0, (select version from public.player_state where user_id = c_a and slot = 0), gen_random_uuid(),
      jsonb_build_object('gold', v_full * v_unit, 'items', jsonb_build_object(v_good, -v_full), 'journal', jsonb_build_object('kind', 'shop',
        'intent', 'vendor_sell:' || v_good || ':' || v_full, 'meta', jsonb_build_object('item', v_good, 'qty', v_full, 'unit_gold', v_unit))));
    if coalesce(v->>'ok', '') <> 'true' or public.hr_store_budget_used(c_a) <> v_full * v_unit or public.hr_purse_lock(c_a) <> v_purse + v_full * v_unit then
      raise exception '1288 VERIFY(c): the budget itself answered % (used %)', left(v::text, 300), public.hr_store_budget_used(c_a); end if;
    for v_s in 0 .. 1 loop
      v := public.hr_apply(c_a, v_s, (select version from public.player_state where user_id = c_a and slot = v_s), gen_random_uuid(),
        jsonb_build_object('gold', v_unit, 'items', jsonb_build_object(v_good, -1), 'journal', jsonb_build_object('kind', 'shop',
          'intent', 'vendor_sell_many:1:probe', 'meta', jsonb_build_object('lines', jsonb_build_object(v_good, jsonb_build_array(1, v_unit))))));
      if v->>'error' is distinct from 'store_budget' or (v->>'left')::bigint is distinct from v_limit - v_full * v_unit then
        raise exception '1288 VERIFY(c): hero % sold past the spent budget: %', v_s, left(v::text, 300); end if;
    end loop;

    -- (d) a good no town job makes still sells, uncounted; another account's day is its own
    v := public.hr_apply(c_a, 0, (select version from public.player_state where user_id = c_a and slot = 0), gen_random_uuid(),
      jsonb_build_object('gold', 3 * v_junit, 'items', jsonb_build_object(v_junk, -3), 'journal', jsonb_build_object('kind', 'shop',
        'intent', 'vendor_sell_many:1:probe', 'meta', jsonb_build_object('lines', jsonb_build_object(v_junk, jsonb_build_array(3, v_junit))))));
    if coalesce(v->>'ok', '') <> 'true' or public.hr_store_budget_used(c_a) <> v_full * v_unit then
      raise exception '1288 VERIFY(d): a good no job makes answered % (used %)', left(v::text, 300), public.hr_store_budget_used(c_a); end if;
    perform set_config('request.jwt.claim.sub', c_b::text, true);
    v := public.hr_apply(c_b, 0, (select version from public.player_state where user_id = c_b and slot = 0), gen_random_uuid(),
      jsonb_build_object('gold', v_unit, 'items', jsonb_build_object(v_good, -1), 'journal', jsonb_build_object('kind', 'shop',
        'intent', 'vendor_sell:' || v_good || ':1', 'meta', jsonb_build_object('item', v_good, 'qty', 1, 'unit_gold', v_unit))));
    if coalesce(v->>'ok', '') <> 'true' or public.hr_store_budget_used(c_b) <> v_unit then
      raise exception '1288 VERIFY(d): another account''s sale answered % (used %)', left(v::text, 300), public.hr_store_budget_used(c_b); end if;
    --     its bag empty, the section still states the day it sold in
    delete from public.player_inventory where user_id = c_b;
    if public.hr_shop_view(c_b, 0)->'store' is distinct from jsonb_build_object('limit', v_limit, 'left', v_limit - v_unit, 'goods', '[]'::jsonb) then
      raise exception '1288 VERIFY(d): sold out, the section reads %', public.hr_shop_view(c_b, 0)->'store'; end if;

    -- (e) DISPATCH with the budget spent: the 3 units its hunt landed sell, the other 2 stay, and the hunt pays them once
    insert into public.hunt_sessions (user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at, ended_at, end_reason)
      values (c_a, 1, 'mill_cellar', now() - interval '2 hours', now() - interval '2 hours', now() - interval '1 hour', now() - interval '1 hour',
              now() - interval '1 hour', 'left') returning id into v_sid;
    insert into public.hunt_session_tally (session_id, user_id, slot, loot, covered) values
      (v_sid, c_a, 1, jsonb_build_object(v_good, 4), jsonb_build_object(v_good, 1));
    perform public.hr_item_rule_put(c_a, 1, v_good, false, 'sell', 0);
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    delete from public.hr_rate_counters where user_id = c_a;
    v_purse := public.hr_purse_lock(c_a);
    v := public.hr_loot_dispatch(1, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' or (v->'sold'->'items'->>v_good)::bigint is distinct from 3::bigint or (v->'kept'->>'store')::int is distinct from 1
       or (v->>'store_left')::bigint is distinct from v_limit - v_full * v_unit
       or public.hr_purse_lock(c_a) <> v_purse + 3 * v_unit or public.hr_store_budget_used(c_a) <> v_full * v_unit
       or public.hr_hunt_loot_unsold(c_a, 1, v_good) <> 0
       or (select dispatched from public.hunt_session_tally where session_id = v_sid) is distinct from jsonb_build_object(v_good, 3) then
      raise exception '1288 VERIFY(e): Dispatch with the budget spent answered % (used %, left to dispatch %)', v, public.hr_store_budget_used(c_a),
        public.hr_hunt_loot_unsold(c_a, 1, v_good); end if;
    v := public.hr_loot_dispatch(1, gen_random_uuid());
    if v->>'error' is distinct from 'store_budget' or (v->>'left')::bigint is distinct from v_limit - v_full * v_unit
       or (select qty from public.player_inventory where user_id = c_a and slot = 1 and item_id = v_good) is distinct from 2::bigint then
      raise exception '1288 VERIFY(e): the second Dispatch answered %', v; end if;

    raise exception using errcode = 'HRB88', message = '1288 self-check complete - rolling back';
  exception when sqlstate 'HRB88' then
    null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from public.player_state where user_id in (c_a, c_b)) or exists (select 1 from public.player_ledger where user_id in (c_a, c_b))
     or exists (select 1 from public.hunt_sessions where user_id in (c_a, c_b)) then
    raise exception '1288 VERIFY(f): the self-check LEAKED a probe row'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice '1288-store-day-budget: the store buys one hour of pay in town goods from an account a day; a hunt''s own loot at Dispatch and every other good stand outside it; all green';
end $chk$;
