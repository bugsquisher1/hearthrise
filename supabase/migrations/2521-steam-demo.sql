-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2521-steam-demo.sql — WHAT THE FREE STEAM DEMO STOPS AT: LEVEL 20, AND NO TRADE WITH OTHER PLAYERS
--   (claude/project-thread-se15db, 2026-12-24; Tyler 2026-12-24: the demo ends at Level 20 and demo heroes carry over to the paid game).
--
-- STATUS: supabase/migration-notes/2521-steam-demo.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 2520-steam-sign-in.sql (steam_links.made_by_demo, game_at). One transaction by the apply tool; never begin/commit here.
--   Ends with its §4 self-check. EDGE: none. ON THE EA SECURITY LIST (S-351): it decides who may trade.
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
--   NO TRADE: a demo account can't list, buy or order on the Market (stacks and pieces; an offer to a player is a listing):
--     {ok:false, error:'demo_no_trade'}. A free account costs nothing, so its gold and goods stay its own. Enforced by one trigger on the five
--     tables every trade is written to, raised through hr_reject (HR000), which each Market verb already answers as a refusal after undoing itself.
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
--   Drop the five triggers; set hr_demo_rule.level_end to 1000. Both leave every account free of the limits.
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
    ('public.hr_trade_order_start(integer,text,bigint,bigint,uuid)', 'be3694fad6234c26c4a82d2d30448edb')) x(sig, md5) loop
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
create or replace function public.hr_demo_no_trade()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
begin
  -- STEAM-DEMO (2521-steam-demo.sql). tg_argv[0] names the column that holds the account trading.
  if public.hr_demo_account((to_jsonb(new) ->> tg_argv[0])::uuid) then perform public.hr_reject('demo_no_trade'); end if;
  return new;
end $fn$;
do $mig$
declare v record;
begin
  for v in select * from (values ('market_listings', 'user_id'), ('market_sales', 'buyer_user_id'), ('market_piece_listings', 'user_id'),
                                 ('market_piece_sales', 'buyer_user_id'), ('market_wanted', 'user_id')) x(tab, col) loop
    execute format('drop trigger if exists hr_demo_no_trade on public.%I', v.tab);
    execute format('create trigger hr_demo_no_trade before insert on public.%I for each row execute function public.hr_demo_no_trade(%L)', v.tab, v.col);
  end loop;
end $mig$;

revoke all on function public.hr_demo_account(uuid) from public, anon, authenticated, service_role, hr_engine;
revoke all on function public.hr_demo_refusal(uuid, integer) from public, anon, authenticated, service_role, hr_engine;
revoke all on function public.hr_demo_no_trade() from public, anon, authenticated, service_role, hr_engine;

-- ── §5 SELF-CHECK (CLAUDE.md §4), EXECUTED, the probe rolled back by a sentinel ──
-- (a) nothing here is callable by a client or the engine, and the five triggers are on.
-- (b) at the last Level, or with the demo's switch off: an account the demo made is refused; under it, or once the full game signed it in, or made by email, it is not.
do $chk$
declare v_role text; v_fn text; v_u uuid := gen_random_uuid(); v_end int;
begin
  foreach v_fn in array array['hr_demo_account(uuid)', 'hr_demo_refusal(uuid,integer)', 'hr_demo_no_trade()'] loop
    foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine'] loop
      if has_function_privilege(v_role, 'public.' || v_fn, 'execute') then raise exception '2521 §5(a): % can execute %', v_role, v_fn; end if;
    end loop;
  end loop;
  if (select count(*) from pg_trigger g where g.tgfoid = 'public.hr_demo_no_trade()'::regprocedure and not g.tgisinternal and g.tgenabled <> 'D') <> 5 then
    raise exception '2521 §5(a): the trade trigger is not on all five tables'; end if;
  perform public.hr_assert_grant_hygiene(true);
  select level_end into v_end from public.hr_demo_rule;
  begin
    -- the demo's end moved to where an unmade hero stands (Level 1 has no XP), so no hero has to be made up
    alter table public.hr_demo_rule drop constraint hr_demo_rule_level_end_check;
    update public.hr_demo_rule set level_end = 1;
    insert into auth.users (id) values (v_u);
    update public.hr_flags set enabled = true where key = 'steam_demo';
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
    raise exception using errcode = 'HRG99', message = '2521 §5: probe rolled back';
  exception when sqlstate 'HRG99' then null;
  end;
  if exists (select 1 from auth.users where id = v_u) or (select level_end from public.hr_demo_rule) <> v_end then raise exception '2521 §5: LEAKED a probe row'; end if;
end $chk$;
