-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2521-steam-demo.sql — WHAT THE FREE STEAM DEMO STOPS AT: LEVEL 20, AND NO TRADE WITH OTHER PLAYERS
--   (claude/project-thread-se15db, 2026-12-24; Tyler 2026-12-24: the demo ends at Level 20 and demo heroes carry over to the paid game).
--
-- STATUS: supabase/migration-notes/2521-steam-demo.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 2520-steam-sign-in.sql (steam_links.made_by_demo, game_at). One transaction by the apply tool; never begin/commit here.
--   Ends with its §4 self-check. EDGE: none. ON THE EA SECURITY LIST (S-371): it decides who may trade.
--
-- ── THE CONTRACT ───────────────────────────────────────────────────────────
--   A DEMO ACCOUNT (hr_demo_account) is one the demo made (steam_links.made_by_demo) that the full game has never signed in (game_at null).
--     Buying the game and signing in once with the same Steam account ends it for good: the same heroes, nothing copied. An account made by
--     email or by the full game is never one, even when it plays through the demo.
--   hr_demo_rule   one row: level_end, the demo's last Level (20). The client's copy is src/data/steam-demo.js (tests/steam-demo.mjs).
--   CLOSING THE DEMO is one switch, hr_flags 'steam_demo' at off, on any day (the Game Master's Switches page, listed in §1): nobody signs in from the demo (2520), and every hero of
--     a demo account starts nothing: {ok:false, error:'demo_closed'}. What is under way finishes. The heroes are kept, for the paid game.
--   AT level_end a hero starts no hunt, no training, no activity, no job and no party hunt: {ok:false, error:'demo_over',
--     level_end} (hr_demo_refusal). A hunt or job already under way finishes and pays as ever, so a hero may end a little past it. Town stays open: gear, talents, chat.
--     Enforced in hr_play_refusal, which every start of a hunt or an activity asks (hr_hunt_enter_for, hr_party_seat_ready, hr_carry_on_plan_of,
--     and hr_play_claim behind the trigger on player_state), and in the two verbs that start a town job.
--     A hunt under way changes ground only where it could start one (hr_hunt_change).
--   NO TRADE: a demo account is on neither side of a trade (stacks and pieces; an offer to a player is a listing): {ok:false, error:'demo_no_trade'},
--     nor of a given Rare: {ok:false, error:'demo_no_gift'}. A free account costs nothing, so its gold and goods stay its own. Enforced by one
--     trigger on the six tables every trade and gift is written to, raised through hr_reject (HR000), which each Market verb already answers as a
--     refusal after undoing itself. A Wanted order or listing of an account that may not trade is passed over, as a Game Master's is, so it never
--     stops somebody else's trade; a demo hero's Sell plan sells to the shop.
--   BEFORE A WIPE: hr_flags 'wipe_announced'. A character wipe keeps the accounts the demo made (2027-02-25-character-wipe.sql), so while it is on
--     none of them, bought since or not, trades or is given a Rare: {ok:false, error:'wipe_hold'} (hr_trade_held). OPENING THE DEMO TURNS IT ON,
--     and it can't be turned off while the demo is open or an account it made exists (hr_demo_flags, a trigger on hr_flags, whoever writes the
--     switch; the Game Master's page answers `switch_held`). The wipe refuses while it is off, and is what turns it off, when it is done: it says
--     so with the transaction's own setting hr.char_wipe. The hold the demo turns on has its own line in the Game Master's record.
--
-- ── CONCURRENCY / COST ─────────────────────────────────────────────────────
--   Reads only, two primary or unique key lookups a start or a trade. Nothing on the settle path, no row a tick. A hero levelling between the
--   check and its start starts one more hunt.
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
--   Refusals only: no value moves, no new client or engine verb, no grant. game_at is written by hr_steam_sign_in alone, after Steam vouched for
--   a kept copy of the full game. Until the steam_demo switch first opens no demo account exists and every new check is false.
--   NOT COVERED: gifts to a clan's stores (they can't be taken out as goods) and hunting in a party with players who own the game.
--
-- ── ROLLBACK ─────────────────────────────────────────────────────────
--   Drop the seven triggers; set hr_demo_rule.level_end to 1000. Both leave every account free of the limits.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND PINS ────────────────────────────────────────────────
do $mig$
declare v record; v_src text;
begin
  if to_regclass('public.hr_gm_switch_list') is null then raise exception 'PRECONDITION: 2074-gm-switches.sql has not run'; end if;
  if (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'steam_links' and column_name in ('made_by_demo', 'game_at')) <> 2 then
    raise exception 'PRECONDITION: 2520-steam-sign-in.sql has not run'; end if;
  for v in select * from (values
    ('public.hr_play_refusal(uuid,integer,bytea,uuid)', 'c79e089a73a87db4b66544c14713205e'),
    ('public.hr_trade_job_start(integer,text,integer,bigint,uuid)', '2ac977fd147fc4f2fcbe66be22fba222'),
    ('public.hr_trade_order_start(integer,text,bigint,bigint,uuid)', 'be3694fad6234c26c4a82d2d30448edb'),
    ('public.hr_hunt_change(integer,text,uuid)', '66cdc8aabc8734b794394cd80716c239'),
    ('public.hr_piece_give(integer,uuid,uuid,integer,uuid)', '7bc9b24e58c3e1cfa68727560ef8636f'),
    ('public.hr_gm_switch(text,boolean,text,uuid)', 'c4cca9210f56f874722f2431c0ee6eb6'),
    ('public.hr_market_wanted_take(uuid,text,bigint,bigint,boolean,bigint,integer)', 'a2964639501faa5bd4d8a9301e5ac469'),
    ('public.hr_market_want_place(uuid,integer,uuid,text,bigint,bigint)', '8ea296eaa01d5453cb8cddb2ce0ad7ec'),
    ('public.hr_market_want_piece_place(uuid,integer,uuid,text,text[],integer,text,bigint)', '747d31585b1f8e72a77fc99d3d259bae'),
    ('public.hr_market_piece_list(uuid,integer,uuid,uuid,bigint)', '9b9f1fd61238036050102effc1e041a6')) x(sig, md5) loop
    v_src := (select replace(p.prosrc, chr(13), '') from pg_proc p where p.oid = to_regprocedure(v.sig));
    if v_src is null or (md5(v_src) <> v.md5 and position('STEAM-DEMO (2521-steam-demo.sql)' in v_src) = 0) then
      raise exception 'PIN: % is not the image this file restates (md5 %): re-derive it', v.sig, md5(v_src); end if;
  end loop;
end $mig$;

-- ── §1 THE RULE, AND WHO IT IS FOR ───────────────────────────────────────────
create table if not exists public.hr_demo_rule (
  one       boolean primary key default true check (one),
  level_end int     not null check (level_end between 2 and 1000)
);
comment on table public.hr_demo_rule is '2521-steam-demo.sql: the free Steam demo''s last Level. One row, read by hr_demo_refusal.';
insert into public.hr_demo_rule (one, level_end) values (true, 20) on conflict (one) do nothing;
alter table public.hr_demo_rule enable row level security;
revoke all on public.hr_demo_rule from public, anon, authenticated, service_role, hr_engine;

-- THE GAME MASTER'S SWITCH: off at once, on any day. Not `ready` until the demo is approved to open: the page can't turn it on before then.
insert into public.hr_gm_switch_list (key, ready, ord) values ('steam_demo', false, 8) on conflict (key) do nothing;
-- A WIPE IS ANNOUNCED (header, BEFORE A WIPE): the Game Master's too, and safe to turn on any day.
insert into public.hr_flags (key, enabled) values ('wipe_announced', false) on conflict (key) do nothing;
insert into public.hr_gm_switch_list (key, ready, ord) values ('wipe_announced', true, 9) on conflict (key) do nothing;

create or replace function public.hr_demo_hold_stays()
returns boolean language sql stable security definer set search_path = public, pg_catalog as $fn$
  -- STEAM-DEMO (2521-steam-demo.sql): the demo is open, or an account it made still stands, and this is not the wipe's own last step.
  select coalesce(current_setting('hr.char_wipe', true), '') <> 'done'
     and (public.hr_flag_on('steam_demo') or exists (select 1 from public.steam_links l where l.made_by_demo))
$fn$;

create or replace function public.hr_demo_flags()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
begin
  -- STEAM-DEMO (2521-steam-demo.sql): the demo never stands open with the accounts it makes free to gather goods and carry them past a wipe.
  if new.key = 'steam_demo' and new.enabled then
    -- the row is written even when it is on already: a turn-off under way is waited for, then undone
    update public.hr_flags set updated_at = case when enabled then updated_at else clock_timestamp() end, enabled = true where key = 'wipe_announced';
    if not public.hr_flag_on('wipe_announced') then
      raise exception 'steam_demo can''t open: wipe_announced is not there to hold its accounts from trade' using errcode = 'check_violation'; end if;
  elsif new.key = 'wipe_announced' and not new.enabled and public.hr_demo_hold_stays() then
    raise exception 'wipe_announced stays on while the demo is open or an account it made exists: the character wipe turns it off' using errcode = 'check_violation';
  end if;
  return null;
end $fn$;
drop trigger if exists hr_demo_flags on public.hr_flags;
create trigger hr_demo_flags after insert or update of enabled on public.hr_flags
  for each row when (new.key in ('steam_demo', 'wipe_announced')) execute function public.hr_demo_flags();

-- THE GAME MASTER'S PAGE: a plain refusal for that, and a line in his record for the hold the demo turns on with it.
do $mig$
declare v_def text; v_put record;
begin
  v_def := pg_get_functiondef('public.hr_gm_switch(text,boolean,text,uuid)'::regprocedure);
  if position('STEAM-DEMO' in v_def) = 0 then
    for v_put in select * from (values
      ($a$    when s.enabled = p_on then 'switch_same'
$a$, $b$    when s.enabled = p_on then 'switch_same'
    when p_key = 'wipe_announced' and not p_on and public.hr_demo_hold_stays() then 'switch_held'   -- STEAM-DEMO (2521-steam-demo.sql)
$b$),
      ($a$  update public.hr_flags set enabled = p_on, updated_at = clock_timestamp() where key = p_key;
$a$, $b$  v_held := public.hr_flag_on('wipe_announced');
  update public.hr_flags set enabled = p_on, updated_at = clock_timestamp() where key = p_key;
  if not v_held and p_key <> 'wipe_announced' and public.hr_flag_on('wipe_announced') then
    insert into public.hr_gm_log (actor, verb, reason, outcome) values (v_uid, 'switch_on', 'wipe_announced: turned on with ' || p_key, 'ok'); end if;
$b$),
      ('v_err text; s record;', 'v_err text; s record; v_held boolean;')) x(c_from, c_to) loop
      if (length(v_def) - length(replace(v_def, v_put.c_from, ''))) <> length(v_put.c_from) then raise exception '2521: hr_gm_switch lost its anchor'; end if;
      v_def := replace(v_def, v_put.c_from, v_put.c_to);
    end loop;
    execute v_def;
  end if;
end $mig$;

create or replace function public.hr_demo_account(p_user uuid)
returns boolean language sql stable security definer set search_path = public, pg_catalog as $fn$
  -- STEAM-DEMO (2521-steam-demo.sql): made by the demo, and the full game has never signed it in.
  select exists (select 1 from public.steam_links l where l.user_id = p_user and l.made_by_demo and l.game_at is null)
$fn$;

create or replace function public.hr_demo_refusal(p_user uuid, p_slot integer)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
declare v_end int;
begin
  -- STEAM-DEMO (2521-steam-demo.sql): why this hero of a demo account may start nothing; NULL when it may, and for everybody else.
  if not public.hr_demo_account(p_user) then return null; end if;
  if not public.hr_flag_on('steam_demo') then return jsonb_build_object('ok', false, 'error', 'demo_closed'); end if;
  select r.level_end into v_end from public.hr_demo_rule r;
  if public.hr_level_of(p_user, p_slot) >= v_end then return jsonb_build_object('ok', false, 'error', 'demo_over', 'level_end', v_end); end if;
  return null;
end $fn$;

-- ── §2 NO NEW HUNT, TRAINING, ACTIVITY OR PARTY HUNT (the one refusal behind every start, whole, one line added) ──
create or replace function public.hr_play_refusal(p_uid uuid, p_slot integer, p_net bytea, p_party uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
as $fn$
-- PLAY-CAP-ACCOUNT (1183-play-cap-account.sql; Tyler 2026-12-07: the play cap is per ACCOUNT, never per network). NULL when the hero
-- (p_uid, p_slot) may START playing: fewer than the cap OTHER heroes of its account play. The hero itself is never counted; a caller
-- asks only for a hero that is not playing yet. p_party: a party Start's view of one seat (hr_party_seat_ready): Start enters the seats
-- in seat order, so this account's seats before this one that do not play yet count as playing. A count read here is exact only under
-- the account's play lock (hr_play_lock_for, hr_play_lock_seats: every start takes it).
-- p_net IS IGNORED (no network is counted). It stays in the signature because every applied image of a door passes one (a retry of
-- 1127-storage-first.sql lays such an image back); the doors 1183 writes pass null.
declare
  v_cap  int := public.hr_hunt_limit('max_concurrent');
  v_seat int;
  v_n    int;
begin
  -- FAIL CLOSED: no cap row admits nobody (the generated catalogue always carries it; §0 refuses its absence).
  if v_cap is null then return jsonb_build_object('ok', false, 'error', 'too_many_playing', 'max', null); end if;
  -- STEAM-DEMO (2521-steam-demo.sql): a demo account's hero at the demo's last Level, or any of its heroes once the demo is closed, starts nothing.
  if public.hr_demo_refusal(p_uid, p_slot) is not null then return public.hr_demo_refusal(p_uid, p_slot); end if;
  if p_party is not null then
    select m.seat into v_seat from public.hunt_party_members m
     where m.party_id = p_party and m.user_id = p_uid and m.slot = p_slot;
  end if;
  -- THE ACCOUNT.
  select count(*) into v_n from public.player_state ps
   where ps.user_id = p_uid and ps.slot <> p_slot
     and (public.hr_playing(ps.user_id, ps.slot)
          or (v_seat is not null and exists (select 1 from public.hunt_party_members m
                                              where m.party_id = p_party and m.user_id = ps.user_id and m.slot = ps.slot
                                                and m.seat < v_seat)));
  if v_n >= v_cap then
    return jsonb_build_object('ok', false, 'error', 'too_many_playing', 'max', v_cap, 'playing', v_n); end if;
  return null;
end $fn$;

-- ── §3 NO NEW TOWN JOB (both verbs whole, one check added after their gates) ──
create or replace function public.hr_trade_job_start(p_slot integer, p_recipe text, p_count integer, p_fee bigint, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
as $fn$
begin
  -- WORK-AMOUNTS (1645-work-amounts.sql): the start's text, with its WORK-BENCHES (1502-work-benches.sql) and WORK-TOOLS (1523-work-tools.sql) lines,
  -- is hr_trade_job_begin's; this verb is that start for a count of whole batches
  -- the gate, before the body. A key already answered keeps its answer when the caller is over the limit (a press whose reply was lost)
  if auth.uid() is not null and not public.hr_rpc_gate('hunt')
     and not exists (select 1 from public.player_intents i where i.user_id = auth.uid() and i.intent_id = p_idem) then
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  -- STEAM-DEMO (2521-steam-demo.sql): a demo account's hero at the demo's last Level starts no job; a key already answered keeps its answer
  if public.hr_demo_refusal(auth.uid(), p_slot) is not null
     and not exists (select 1 from public.trade_jobs t where t.user_id = auth.uid() and t.idem = p_idem) then
    return public.hr_demo_refusal(auth.uid(), p_slot); end if;
  return public.hr_trade_job_begin(p_slot, p_recipe, p_count, null, p_fee, p_idem);
end $fn$;

create or replace function public.hr_trade_order_start(p_slot integer, p_recipe text, p_amount bigint, p_gold bigint, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
as $fn$
begin
  -- WORK-AMOUNTS (1645-work-amounts.sql): START A JOB FOR AN AMOUNT OF GOODS. The contract is this file's header, §4.
  if auth.uid() is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_flag_on('work_benches') then return jsonb_build_object('ok', false, 'error', 'not_open'); end if;
  -- the gate, before the body. A key already answered keeps its answer when the caller is over the limit (a press whose reply was lost)
  if auth.uid() is not null and not public.hr_rpc_gate('hunt')
     and not exists (select 1 from public.player_intents i where i.user_id = auth.uid() and i.intent_id = p_idem) then
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  -- STEAM-DEMO (2521-steam-demo.sql): a demo account's hero at the demo's last Level starts no job; a key already answered keeps its answer
  if public.hr_demo_refusal(auth.uid(), p_slot) is not null
     and not exists (select 1 from public.trade_jobs t where t.user_id = auth.uid() and t.idem = p_idem) then
    return public.hr_demo_refusal(auth.uid(), p_slot); end if;
  return public.hr_trade_job_begin(p_slot, p_recipe, null, coalesce(p_amount, 0), p_gold, p_idem);
end $fn$;

-- ── §4 NO TRADE WITH OTHER PLAYERS ───────────────────────────────────────────
create or replace function public.hr_trade_held(p_user uuid)
returns text language sql stable security definer set search_path = public, pg_catalog as $fn$
  -- STEAM-DEMO (2521-steam-demo.sql): why this account may neither trade nor be given anything; NULL when it may. An account the demo made
  -- outlives a character wipe, so once one is announced it is held too, the full game bought or not.
  select case when l.game_at is null then 'demo_no_trade' when public.hr_flag_on('wipe_announced') then 'wipe_hold' end
    from public.steam_links l where l.user_id = p_user and l.made_by_demo
$fn$;

create or replace function public.hr_demo_no_trade()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_col text; v_why text;
begin
  -- STEAM-DEMO (2521-steam-demo.sql). tg_argv names every column that holds an account in the trade or the gift.
  foreach v_col in array tg_argv loop
    v_why := public.hr_trade_held((to_jsonb(new) ->> v_col)::uuid);
    if v_why is not null then perform public.hr_reject(v_why); end if;
  end loop;
  return new;
end $fn$;
do $mig$
declare v record;
begin
  for v in select * from (values ('market_listings', '''user_id'''), ('market_sales', '''buyer_user_id'', ''seller_user_id'''),
                                 ('market_piece_listings', '''user_id'''), ('market_piece_sales', '''buyer_user_id'', ''seller_user_id'''),
                                 ('market_wanted', '''user_id'''), ('trait_piece_gifts', '''from_user'', ''to_user''')) x(tab, cols) loop
    execute format('drop trigger if exists hr_demo_no_trade on public.%I', v.tab);
    execute format('create trigger hr_demo_no_trade before insert on public.%I for each row execute function public.hr_demo_no_trade(%s)', v.tab, v.cols);
  end loop;
end $mig$;

-- THE VERBS THAT MEET OTHER ACCOUNTS' ROWS (hr_market_wanted_take whole, the rest one line each on the pinned images, §0): a held account's order or listing is passed over; a given
-- Rare and a change of ground are answered in words.
create or replace function public.hr_market_wanted_take(p_seller uuid, p_item text, p_qty bigint, p_min_each bigint, p_above boolean, p_max_each bigint, p_max_fills integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
as $fn$
declare
  v_cfg  public.hr_market_config%rowtype;
  v_day0 timestamptz := public.hr_utc_day_start(now());
  v_w    record;
  v_left bigint := coalesce(p_qty, 0);
  v_n    int := 0;
  v_q    bigint;
  v_why  text;
  v_recv numeric;                    -- the seller's proceeds left today (unlocked estimate, less this press's plan)
  v_spend jsonb := '{}'::jsonb;      -- each buyer's spend left today (the same)
  v_s    numeric;
  v_net  numeric;
  v_plan jsonb := '[]'::jsonb;
  v_skip jsonb := '{}'::jsonb;
begin
  -- MARKET-WANTED (1457-market-wanted.sql)
  -- STEAM-DEMO (2521-steam-demo.sql): an account that may not trade sells to no order, and no order of one is filled
  if v_left <= 0 or p_seller is null or p_item is null or public.hr_trade_held(p_seller) is not null then return jsonb_build_object('plan', v_plan, 'skipped', v_skip); end if;
  select * into v_cfg from public.hr_market_config;
  v_recv := v_cfg.max_proceeds_per_day - (select coalesce(sum(l.gold), 0) from public.player_ledger l
             where l.user_id = p_seller and l.gold <> 0 and l.at >= v_day0 and l.kind = 'trade' and l.intent like 'market\_sold:%');
  if v_recv <= 0 then return jsonb_build_object('plan', v_plan, 'skipped', jsonb_build_object('daily_cap', 1)); end if;
  for v_w in
    select w.id, w.user_id, w.slot, w.max_each, w.qty_left from public.market_wanted w
     where w.kind = 'item' and w.item_id = p_item and w.user_id <> p_seller and w.expires_at > now()
       and (w.max_each > p_min_each or (not p_above and w.max_each = p_min_each)) and w.max_each <= p_max_each
     order by w.max_each desc, w.posted_at, w.id
       for update
  loop
    v_why := null;
    if not public.hr_market_eligible(v_w.user_id) then v_why := 'locked';
    elsif not public.hr_admitted(v_w.user_id) then v_why := 'closed';
    elsif public.hr_gm_walled(v_w.user_id) or public.hr_trade_held(v_w.user_id) is not null then v_why := 'walled';
    elsif not pg_try_advisory_xact_lock(hashtextextended('hr:depot:' || v_w.user_id::text, 0)) then v_why := 'busy';
    elsif not public.hr_storage_room_fits(v_w.user_id, p_item) then v_why := 'storage_full';
    else
      if not v_spend ? v_w.user_id::text then
        v_spend := v_spend || jsonb_build_object(v_w.user_id::text, v_cfg.max_spend_per_day - (select coalesce(sum(-l.gold), 0)
                     from public.player_ledger l where l.user_id = v_w.user_id and l.gold <> 0 and l.at >= v_day0
                      and l.kind = 'trade' and l.intent like 'market\_buy:%'));
      end if;
      v_s := (v_spend ->> v_w.user_id::text)::numeric;
      v_q := least(v_left, v_w.qty_left, greatest(0, floor(v_s / v_w.max_each))::bigint);
      -- the seller's net on q units is at most q x each x (1 - cut): this q cannot cross the proceeds left
      if v_cfg.house_tax_bp < 10000 then
        v_q := least(v_q, greatest(0, floor(v_recv * 10000 / (v_w.max_each::numeric * (10000 - v_cfg.house_tax_bp))))::bigint);
      end if;
      if v_q <= 0 then v_why := 'daily_cap'; end if;
    end if;
    if v_why is not null then
      v_skip := v_skip || jsonb_build_object(v_why, coalesce((v_skip ->> v_why)::int, 0) + 1);
      continue;
    end if;
    perform 1 from public.account_bank b where b.user_id = v_w.user_id and b.item_id = p_item for update;
    v_net := v_q::numeric * v_w.max_each - ceil(v_q::numeric * v_w.max_each * v_cfg.house_tax_bp / 10000);
    v_recv := v_recv - v_net;
    v_spend := v_spend || jsonb_build_object(v_w.user_id::text, v_s - v_q::numeric * v_w.max_each);
    v_plan := v_plan || jsonb_build_array(jsonb_build_object('id', v_w.id, 'user', v_w.user_id, 'slot', v_w.slot,
                                                             'each', v_w.max_each, 'qty', v_q, 'item', p_item));
    v_left := v_left - v_q;
    v_n := v_n + 1;
    exit when v_left <= 0 or v_n >= p_max_fills or v_recv <= 0;
  end loop;
  return jsonb_build_object('plan', v_plan, 'skipped', v_skip);
end $fn$;

do $mig$
declare v_def text; c_from constant text := 'continue when public.hr_gm_walled(v_l.user_id);';
  c_to constant text := 'continue when public.hr_gm_walled(v_l.user_id) or public.hr_trade_held(v_l.user_id) is not null;   -- STEAM-DEMO (2521-steam-demo.sql)';
begin
  v_def := pg_get_functiondef('public.hr_market_want_place(uuid,integer,uuid,text,bigint,bigint)'::regprocedure);
  if position('STEAM-DEMO' in v_def) = 0 then
    if (length(v_def) - length(replace(v_def, c_from, ''))) <> length(c_from) then raise exception '2521: hr_market_want_place lost its anchor'; end if;
    v_def := replace(v_def, c_from, c_to);
    execute v_def;
  end if;
end $mig$;

do $mig$
declare v_def text; c_from constant text := 'continue when public.hr_gm_walled(v_l.user_id);';
  c_to constant text := 'continue when public.hr_gm_walled(v_l.user_id) or public.hr_trade_held(v_l.user_id) is not null;   -- STEAM-DEMO (2521-steam-demo.sql)';
begin
  v_def := pg_get_functiondef('public.hr_market_want_piece_place(uuid,integer,uuid,text,text[],integer,text,bigint)'::regprocedure);
  if position('STEAM-DEMO' in v_def) = 0 then
    if (length(v_def) - length(replace(v_def, c_from, ''))) <> length(c_from) then raise exception '2521: hr_market_want_piece_place lost its anchor'; end if;
    v_def := replace(v_def, c_from, c_to);
    execute v_def;
  end if;
end $mig$;

do $mig$
declare v_def text; c_from constant text := 'or public.hr_gm_walled(v_w.user_id);';
  c_to constant text := 'or public.hr_gm_walled(v_w.user_id) or public.hr_trade_held(v_w.user_id) is not null;   -- STEAM-DEMO (2521-steam-demo.sql)';
begin
  v_def := pg_get_functiondef('public.hr_market_piece_list(uuid,integer,uuid,uuid,bigint)'::regprocedure);
  if position('STEAM-DEMO' in v_def) = 0 then
    if (length(v_def) - length(replace(v_def, c_from, ''))) <> length(c_from) then raise exception '2521: hr_market_piece_list lost its anchor'; end if;
    v_def := replace(v_def, c_from, c_to);
    execute v_def;
  end if;
end $mig$;

do $mig$
declare v_def text; c_from constant text := $a$jsonb_build_object('ok', false, 'error', 'not_friend')); end if;$a$;
  c_to constant text := $a$jsonb_build_object('ok', false, 'error', 'not_friend')); end if;
  -- STEAM-DEMO (2521-steam-demo.sql): an account that may not trade neither gives a Rare nor is given one
  if coalesce(public.hr_trade_held(v_uid), public.hr_trade_held(p_to_user)) is not null then
    return public.hr_note_rejection('piece_give', p_slot, jsonb_build_object('ok', false, 'error',
      case coalesce(public.hr_trade_held(v_uid), public.hr_trade_held(p_to_user)) when 'wipe_hold' then 'wipe_hold' else 'demo_no_gift' end)); end if;$a$;
begin
  v_def := pg_get_functiondef('public.hr_piece_give(integer,uuid,uuid,integer,uuid)'::regprocedure);
  if position('STEAM-DEMO' in v_def) = 0 then
    if (length(v_def) - length(replace(v_def, c_from, ''))) <> length(c_from) then raise exception '2521: hr_piece_give lost its anchor'; end if;
    v_def := replace(v_def, c_from, c_to);
    execute v_def;
  end if;
end $mig$;

do $mig$
declare v_def text; c_from constant text := '  v_r := public.hr_hunt_admit(v_uid, p_slot, p_hunt);';
  c_to constant text := $a$  -- STEAM-DEMO (2521-steam-demo.sql): a hero that may start no hunt changes to no other ground; the hunt under way goes on
  v_r := public.hr_demo_refusal(v_uid, p_slot);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  v_r := public.hr_hunt_admit(v_uid, p_slot, p_hunt);$a$;
begin
  v_def := pg_get_functiondef('public.hr_hunt_change(integer,text,uuid)'::regprocedure);
  if position('STEAM-DEMO' in v_def) = 0 then
    if (length(v_def) - length(replace(v_def, c_from, ''))) <> length(c_from) then raise exception '2521: hr_hunt_change lost its anchor'; end if;
    v_def := replace(v_def, c_from, c_to);
    execute v_def;
  end if;
end $mig$;

revoke all on function public.hr_trade_held(uuid) from public, anon, authenticated, service_role, hr_engine;
revoke all on function public.hr_demo_account(uuid) from public, anon, authenticated, service_role, hr_engine;
revoke all on function public.hr_demo_refusal(uuid, integer) from public, anon, authenticated, service_role, hr_engine;
revoke all on function public.hr_demo_no_trade() from public, anon, authenticated, service_role, hr_engine;
revoke all on function public.hr_demo_flags() from public, anon, authenticated, service_role, hr_engine;
revoke all on function public.hr_demo_hold_stays() from public, anon, authenticated, service_role, hr_engine;

-- ── §5 SELF-CHECK (CLAUDE.md §4), EXECUTED, the probe rolled back by a sentinel ──
-- (a) nothing here is callable by a client or the engine, and the six triggers of trade are on.
-- (b) at the last Level, or with the demo's switch off: an account the demo made is refused; under it, or once the full game signed it in, or made by email, it is not.
-- (c) a demo account is held from trade; one that bought the game only while a wipe is announced. (d) opening the demo announces it, and only
--     the wipe takes it off while the demo is open or an account it made stands.
do $chk$
declare v_role text; v_fn text; v_u uuid := gen_random_uuid(); v_end int;
begin
  foreach v_fn in array array['hr_demo_account(uuid)', 'hr_demo_refusal(uuid,integer)', 'hr_demo_no_trade()', 'hr_trade_held(uuid)', 'hr_demo_flags()', 'hr_demo_hold_stays()'] loop
    foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine'] loop
      if has_function_privilege(v_role, 'public.' || v_fn, 'execute') then raise exception '2521 §5(a): % can execute %', v_role, v_fn; end if;
    end loop;
  end loop;
  if (select count(*) from pg_trigger g where g.tgfoid = 'public.hr_demo_no_trade()'::regprocedure and not g.tgisinternal and g.tgenabled <> 'D') <> 6 then
    raise exception '2521 §5(a): the trade trigger is not on all six tables'; end if;
  perform public.hr_assert_grant_hygiene(true);
  select level_end into v_end from public.hr_demo_rule;
  begin
    -- the demo's end moved to where an unmade hero stands (Level 1 has no XP), so no hero has to be made up
    alter table public.hr_demo_rule drop constraint hr_demo_rule_level_end_check;
    update public.hr_demo_rule set level_end = 1;
    insert into auth.users (id) values (v_u);
    update public.hr_flags set enabled = false where key = 'steam_demo';
    perform set_config('hr.char_wipe', 'done', true);   -- as the wipe turns it off
    update public.hr_flags set enabled = false where key = 'wipe_announced';
    perform set_config('hr.char_wipe', '', true);
    update public.hr_flags set enabled = true where key = 'steam_demo';
    if not public.hr_flag_on('wipe_announced') then raise exception '2521 §5(d): the demo opened with its accounts free to trade'; end if;
    begin
      update public.hr_flags set enabled = false where key = 'wipe_announced';
      raise exception '2521 §5(d): the hold came off under an open demo';
    exception when check_violation then null;
    end;
    if public.hr_demo_refusal(v_u, 0) is not null or public.hr_play_refusal(v_u, 0, null) is not null then raise exception '2521 §5(b): an account the demo never made was stopped'; end if;
    insert into public.steam_links (steam_id, user_id, made_by_demo) values ('76561197960265730', v_u, true);
    if public.hr_play_refusal(v_u, 0, null)->>'error' is distinct from 'demo_over' then
      raise exception '2521 §5(b): the demo did not end at its last Level'; end if;
    update public.hr_demo_rule set level_end = 2;
    if public.hr_demo_refusal(v_u, 0) is not null then raise exception '2521 §5(b): the demo ended under its last Level'; end if;
    update public.hr_flags set enabled = false where key = 'steam_demo';
    if public.hr_play_refusal(v_u, 0, null)->>'error' is distinct from 'demo_closed' then raise exception '2521 §5(b): the closed demo still starts heroes'; end if;
    update public.steam_links set game_at = now() where user_id = v_u;
    if public.hr_demo_refusal(v_u, 0) is not null or public.hr_demo_account(v_u) then raise exception '2521 §5(b): buying the game did not lift the demo''s end'; end if;
    begin
      update public.hr_flags set enabled = false where key = 'wipe_announced';
      raise exception '2521 §5(d): the hold came off while an account the demo made stands';
    exception when check_violation then null;
    end;
    perform set_config('hr.char_wipe', 'done', true);
    update public.hr_flags set enabled = false where key = 'wipe_announced';
    perform set_config('hr.char_wipe', '', true);
    if public.hr_trade_held(v_u) is not null then raise exception '2521 §5(c): an account that bought the game is held from trade'; end if;
    update public.hr_flags set enabled = true where key = 'wipe_announced';
    if public.hr_trade_held(v_u) is distinct from 'wipe_hold' then raise exception '2521 §5(c): an announced wipe does not hold a kept account'; end if;
    update public.steam_links set game_at = null where user_id = v_u;
    if public.hr_trade_held(v_u) is distinct from 'demo_no_trade' then raise exception '2521 §5(c): a demo account may trade'; end if;
    raise exception using errcode = 'HRG99', message = '2521 §5: probe rolled back';
  exception when sqlstate 'HRG99' then null;
  end;
  if exists (select 1 from auth.users where id = v_u) or (select level_end from public.hr_demo_rule) <> v_end then raise exception '2521 §5: LEAKED a probe row'; end if;
end $chk$;
