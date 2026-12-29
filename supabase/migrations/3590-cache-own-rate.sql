-- ════════════════════════════════════════════════════════════════════════
-- 3590-cache-own-rate.sql: CACHES OPENED ONE BY ONE COUNT ON THEIR OWN RATE, NOT THE HUNT'S
--
-- STAGED, NOT APPLIED. After 2321-cache-steer-once.sql and 2345-caches-to-storage.sql. Applied as ONE transaction by the apply tool; never begin/commit here.
-- A player on live, 2026-12-28: Open All stopped three times on "Too many changes at once", and the first screen came back. Each cache is two presses
--   (hr_cache_open, hr_cache_pick) and both spent `hunt`, 30 a minute for every hunt, bag and Action Bar press: about 15 caches a minute at most.
-- WHAT: both verbs count on `cache_hand`, 240 a minute an account: two caches a second, above what a player can read and press, and the pick and the next open may be sent together. The closed game's check
--   (hr_access_check), which hr_rpc_gate made first, is said here. A refusal is still journalled, sampled as hr_rpc_gate samples. hr_cache_open_many keeps `hunt`, hr_cache_open_best its own.
-- EXPLOIT SURFACE: more presses a minute and nothing else: the day still allows hr_cache_terms.day_max caches, each pays its fee, and no price, odds, grant,
--   signature or lock moves. COST: the same two calls a cache, at most eight times as many a minute, over at the day's limit.
-- REVERSIBLE: the same splice the other way round. GUARD: tests/ground-caches-db.mjs GC-10.
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 THE SPLICE: each on the body it was written against, or on its own (a second apply) ──
do $splice$
declare
  r record; v text; v_now text;
  c_was constant text := $q$if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;$q$;
  c_new constant text := $q$-- CACHE-OWN-RATE (3590-cache-own-rate.sql): one by one is two presses a cache, never the hunt's thirty
  perform public.hr_access_check();
  if not public.hr_rate_ok(v_uid, 'cache_hand', 240, interval '1 minute') then
    if public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'cache_hand') - 240) > 0 then
      perform public.hr_record_rejection(v_uid, p_slot, c_verb, 'rate_limited', jsonb_build_object('limit', 240, 'per', '1 minute'),
        public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'cache_hand') - 240)); end if;
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;$q$;
begin
  for r in select * from (values ('public.hr_cache_open(integer,text,bigint,uuid)', 'bb1ca799345321bddff249c807cc4bb2'),
                                 ('public.hr_cache_pick(integer,uuid,integer,uuid)', 'd15616c11dfd8b184b3b1419ba6e1304')) x(fn, was) loop
    v := replace(pg_get_functiondef(r.fn::regprocedure), chr(13), '');
    if position(c_new in v) > 0 then continue; end if;
    if md5(replace((select p.prosrc from pg_proc p where p.oid = r.fn::regprocedure), chr(13), '')) <> r.was then
      raise exception 'cache-own-rate §1: % is not the body this was written against: re-derive the splice', r.fn; end if;
    v_now := replace(v, c_was, c_new);
    if length(v_now) - length(v) <> length(c_new) - length(c_was) then raise exception 'cache-own-rate §1: the gate is not in % exactly once', r.fn; end if;
    execute v_now;
  end loop;
end $splice$;

-- ── §4 SELF-CHECK, executed and rolled back: 20 caches opened and kept in one minute, the hunt's count untouched, and the 241st press refused with nothing moved ──
do $chk$
declare
  v_u uuid := gen_random_uuid(); v jsonb; v_c text; v_fee bigint; v_g bigint;
  v_was text := coalesce(current_setting('request.jwt.claim.sub', true), '');
begin
  begin
    update public.hr_flags set enabled = true where key in ('ground_caches', 'trait_pieces');
    insert into auth.users (id) values (v_u);
    insert into public.hr_access_allowlist (user_id, note) values (v_u, 'cache-own-rate §4 probe') on conflict (user_id) do nothing;
    insert into public.player_state (user_id, slot) values (v_u, 0);
    insert into public.account_wallet (user_id, gold) values (v_u, 100000000) on conflict (user_id) do update set gold = excluded.gold;
    select g.item_id, g.fee into v_c, v_fee from public.hr_cache_grounds g order by g.step, g.item_id limit 1;
    insert into public.player_inventory (user_id, slot, item_id, qty) values (v_u, 0, v_c, 30);
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    for i in 1..20 loop
      v := public.hr_cache_open(0, v_c, v_fee, gen_random_uuid());
      if v->>'ok' is distinct from 'true' then raise exception '§4: cache % answered %', i, left(v::text, 300); end if;
      v := public.hr_cache_pick(0, (v #>> '{cache,offer,id}')::uuid, 0, gen_random_uuid());
      if v->>'ok' is distinct from 'true' then raise exception '§4: keeping from cache % answered %', i, left(v::text, 300); end if;
    end loop;
    if exists (select 1 from public.hr_rate_counters where user_id = v_u and bucket = 'rpc:hunt')
       or (select n from public.hr_rate_counters where user_id = v_u and bucket = 'cache_hand') is distinct from 40 then raise exception '§4: the presses were counted elsewhere'; end if;
    update public.hr_rate_counters set n = 240 where user_id = v_u and bucket = 'cache_hand';
    v_g := public.hr_purse_of(v_u);
    v := public.hr_cache_open(0, v_c, v_fee, gen_random_uuid());
    if v->>'error' is distinct from 'rate_limited' or public.hr_purse_of(v_u) <> v_g or (select qty from public.player_inventory where user_id = v_u and item_id = v_c) <> 10 then
      raise exception '§4: past the limit it answered %', left(v::text, 300); end if;
    raise exception using errcode = 'HR578', message = 'rollback';
  exception when sqlstate 'HR578' then null;
  end;
  perform set_config('request.jwt.claim.sub', v_was, true);
  if exists (select 1 from auth.users where id = v_u) then raise exception '§4: a probe leaked'; end if;
  perform public.hr_assert_grant_hygiene(true);
end $chk$;
