-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1465-talent-reset-free.sql — EVERY TALENT RESET IS FREE UNTIL LEVEL 40
--   (lane/talent-reset-free, backend-architect, 2026-12-21; Tyler 2026-12-21: "You can stay on the recommended path and it will
--   automatically add points while you're hunting, or you can choose your own. This is always available to be reset. Free until level 40").
--
-- STATUS: supabase/migration-notes/1465-talent-reset-free.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 1464-talent-reset-free-level-costs.generated.sql (the column this reads, hr_level_costs.reset_free_until, and the twin
--   hr_talent_reset_price that answers 0 under it). One transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--   EDGE: none (the engine prices no reset). CLIENT: any order (src/session/talent-sections.js reads the new label; an older client reads
--   it as no label and still shows the price 0 as Free).
--
-- ── WHAT ─────────────────────────────────────────────────────────────────────
-- hr_talent_reset_quote (1063-level-costs.sql's body, RESTATED WHOLE) answers a hero under reset_free_until free = 'level', price 0, every
-- time, checked FIRST: so a reset there never uses up Premium's free one of the day, and never reads the day's cap. hr_talent_reset itself
-- is unchanged (1064, 1130): it charges the quote under the hero's lock and journals a 0 as `talent_reset:free`, which the day's paid count
-- (`talent_reset:paid:%`) never reads, so n stays where it was. From Level 40 on, the rule is exactly as before: a hero's first reset ever
-- free, with Premium the first of the server day free, else reset_hours x wage(L) x growth ^ n, n the resets PAID that UTC day.
-- THE LIFETIME COUNT (player_talent_resets.resets) counts every reset, free ones too, as it always did: a hero that reset under the Level
-- has had its first, and pays its first reset at Level 40 (the rule's own words: "free until level 40").
--
-- ── CONTRACT ─────────────────────────────────────────────────────────────────
-- hr_talent_reset_quote(p_user uuid, p_slot integer) -> jsonb   internal (owner only; read by hr_talents_view's `reset` and the verb)
--   { available, why, level, free: 'level' | 'first' | 'premium' | null, price, paid_today, per_day, resets }   (same keys, one new label)
-- No new verb, table, grant, error code or policy.
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
-- Unchanged: the verb reads the quote under hr_hunt_lock after the key's replay (before and under the lock), so a press is priced once and a
-- retry answers its first decision. A hero crossing Level 40 between the quote shown and the press is refused quote_changed (a 0 sent, a
-- price due), never charged a number it did not see.
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- Narrower in gold: a sink not taken under Level 40; no gold, item or XP is ever paid out. A free reset only moves the hero's own points
-- back (1064). The Level is the server's (hr_level_of), never a client number. Rows: an unbounded count of free resets a day under 40,
-- each one ledger row (0 gold), one hero_talent_log row and one intent row, gated by hr_rpc_gate('hunt') as every Talents press is.
-- ON THE PRE-EA SECURITY LIST (docs/design/redesign/13-security-list.md S-141).
--
-- ── COST (rows and bytes at 100x players) ────────────────────────────────────
-- The quote adds one integer compare; no statement, read or write a call. A free reset writes what a free first reset wrote (three small
-- rows). At 100x (8,000 heroes), even ten resets a hero a day under 40 is 240,000 rows a day, about 50 MB, pruned with the ledger's 90 days.
--
-- ── REVERSIBILITY ────────────────────────────────────────────────────────────
-- Restate hr_talent_reset_quote from 1063-level-costs.sql (§0's pre image); the column stays harmless with no reader.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND PIN ─────────────────────────────────────────────────
do $mig$
declare v_md5 text;
begin
  if not exists (select 1 from pg_attribute where attrelid = 'public.hr_level_costs'::regclass and attname = 'reset_free_until' and not attisdropped) then
    raise exception 'PRECONDITION: apply 1464-talent-reset-free-level-costs.generated.sql first (hr_level_costs.reset_free_until)'; end if;
  if to_regprocedure('public.hr_talent_reset(integer,bigint,uuid)') is null or to_regprocedure('public.hr_talent_reset_price(integer,integer)') is null
     or to_regclass('public.player_talent_resets') is null then
    raise exception 'PRECONDITION: the reset verb and its twin first (1063-level-costs.sql, 1064-roads-sample.sql)'; end if;
  select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure('public.hr_talent_reset_quote(uuid,integer)');
  if v_md5 is null or v_md5 not in ('253aff7a13d4c0287843713322ab9d35', 'c5732b8fab2617d1e2ec238b344929ad') then
    raise exception 'PIN: hr_talent_reset_quote is neither the image this file was written against nor its own (md5 %): another file moved it; re-derive', v_md5; end if;
end $mig$;

-- ── §1 THE QUOTE ─────────────────────────────────────────────────────────────
create or replace function public.hr_talent_reset_quote(p_user uuid, p_slot integer)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
declare c public.hr_level_costs%rowtype; v_lv int; v_ever bigint; v_paid int; v_prem_used boolean; v_free text; v_price bigint; v_why text;
begin
  -- LEVEL-COSTS (1063-level-costs.sql): the next Talent reset as the server prices it (src/core/wage.js resetPrice). Free: a hero's
  -- first ever, then with Premium its first of the server day (not counted); else reset_hours x wage(L) x growth ^ (paid today).
  -- TALENT-RESET-FREE (1465-talent-reset-free.sql; Tyler 2026-12-21, "Free until level 40"): under reset_free_until EVERY reset is free
  -- ('level'), any number of times. It is read FIRST, so it never uses up Premium's free one of the day and never meets the day's cap; the
  -- verb journals it talent_reset:free, so it never adds to the paid count either.
  if not exists (select 1 from public.player_state ps where ps.user_id = p_user and ps.slot = p_slot) then return null; end if;
  select * into c from public.hr_level_costs where id;
  if not found then return null; end if;
  v_lv := greatest(1, coalesce(public.hr_level_of(p_user, p_slot), 1));
  v_ever := coalesce((select r.resets from public.player_talent_resets r where r.user_id = p_user and r.slot = p_slot), 0);
  v_paid := (select count(*) from public.player_ledger l
              where l.user_id = p_user and l.slot = p_slot and l.kind = 'shop' and l.intent like 'talent\_reset:paid:%'
                and l.at >= public.hr_utc_day_start(now()))::int;
  v_prem_used := exists (select 1 from public.player_ledger l
                          where l.user_id = p_user and l.slot = p_slot and l.kind = 'shop' and l.intent = 'talent_reset:free'
                            and l.meta->>'free' = 'premium' and l.at >= public.hr_utc_day_start(now()));
  v_free := case when v_lv < c.reset_free_until then 'level'
                 when v_ever = 0 then 'first'
                 when public.hr_premium_active(p_user, p_slot, now()) and not v_prem_used then 'premium' end;
  if v_free is not null then v_price := 0;
  else
    v_price := public.hr_talent_reset_price(v_lv, v_paid);
    if v_price is null then v_why := 'reset_limit'; end if;
  end if;
  return jsonb_build_object('available', v_why is null, 'why', v_why, 'level', v_lv, 'free', v_free, 'price', v_price,
                            'paid_today', v_paid, 'per_day', c.reset_per_day, 'resets', v_ever);
end $fn$;

-- ── §2 THE GRANTS (as 1063 left them: no client role reads the quote) ─────────
do $mig$
declare v_role text;
begin
  revoke execute on function public.hr_talent_reset_quote(uuid, integer) from public, anon, authenticated, service_role;
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function public.hr_talent_reset_quote(uuid, integer) from %I', v_role); end if;
  end loop;
end $mig$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, THE PROBE ROLLED BACK ─────────────
-- (a) GRANTS: no client role reads the quote; the signed-in client still runs the verb and anon does not; grant hygiene is quiet.
-- (b) UNDER 40, AGAIN AND AGAIN: a Level 39 hero's quote is free 'level' at 0; three resets on three keys each answer free 'level' and
--     charge nothing; n stays 0 (no talent_reset:paid row, paid_today 0); the three are journalled free = 'level'; the lifetime count is 3;
--     a press that names a price is quote_changed and writes nothing.
-- (c) PREMIUM IS NOT USED UP UNDER 40: with Premium on, the Level 39 reset is still 'level', and at Level 40 the day's Premium free is there.
-- (d) AT 40, AS BEFORE: with Premium off, the hero that reset under 40 (its first spent) pays hr_talent_reset_price(40, 0), the wage
--     price, exactly once (one talent_reset:paid:<price> row); the next quote is the price at one paid.
-- (e) PREMIUM AT 40, AS BEFORE: the day's first is free 'premium', not counted (the next still at one paid).
-- (f) FIRST EVER AT 40, AS BEFORE: a Level 40 hero that never reset is free 'first'; its next is the price at none paid.
-- (g) BACK UNDER 40 (a death took a Level): free 'level' again, and the day's paid count does not move.
do $chk$
declare
  c_u constant uuid := '000000c1-0000-4000-a000-000014650001';
  k   constant text := '000000c1-0000-4000-b000-00001465';
  v jsonb; q jsonb; v_p0 bigint; v_p1 bigint; v_w bigint;
begin
  -- (a)
  if has_function_privilege('anon', 'public.hr_talent_reset_quote(uuid,integer)', 'execute')
     or has_function_privilege('authenticated', 'public.hr_talent_reset_quote(uuid,integer)', 'execute')
     or has_function_privilege('anon', 'public.hr_talent_reset(integer,bigint,uuid)', 'execute')
     or not has_function_privilege('authenticated', 'public.hr_talent_reset(integer,bigint,uuid)', 'execute') then
    raise exception 'VERIFY(a): the quote or the verb has the wrong client grants'; end if;
  perform public.hr_assert_grant_hygiene(true);

  if (select reset_free_until from public.hr_level_costs where id) is distinct from 40 then
    raise exception 'VERIFY-harness: this probe is written for the free line at Level 40, hr_level_costs reads %', (select reset_free_until from public.hr_level_costs where id); end if;
  v_p0 := public.hr_talent_reset_price(40, 0);
  v_p1 := public.hr_talent_reset_price(40, 1);
  if v_p0 is null or v_p0 <= 0 or v_p0 <> div(500::numeric * public.hr_wage(40) + 999, 1000)::bigint or v_p1 <= v_p0
     or public.hr_talent_reset_price(39, 0) <> 0 or public.hr_talent_reset_price(39, 16) <> 0 then
    raise exception 'VERIFY-harness: the twin reads % and % at Level 40, % and % at 39', v_p0, v_p1, public.hr_talent_reset_price(39, 0), public.hr_talent_reset_price(39, 16); end if;

  update public.hr_talent_rules set live = true where id;
  update public.hr_flags set enabled = false where key = 'beta_premium';
  insert into auth.users (id) values (c_u) on conflict (id) do nothing;
  insert into public.hr_access_allowlist (user_id, note) values (c_u, '1465 §4 probe') on conflict (user_id) do nothing;
  perform set_config('request.jwt.claim.sub', c_u::text, true);
  v := public.hr_create_character(0);
  if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY-harness: hr_create_character(0) refused: %', v - 'envelope'; end if;
  v := public.hr_create_character(1);
  if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY-harness: hr_create_character(1) refused: %', v - 'envelope'; end if;
  -- the standing rule off (a Level written with it on would spend at once); no Premium on either hero
  update public.player_state set talent_auto = null, premium_until = null where user_id = c_u;
  update public.player_state set level_xp = public.hr_char_xp_for_level(39) where user_id = c_u and slot = 0;
  update public.player_state set level_xp = public.hr_char_xp_for_level(40) where user_id = c_u and slot = 1;
  insert into public.account_wallet as w (user_id, gold) values (c_u, 1000)
    on conflict (user_id) do update set gold = excluded.gold, version = w.version + 1, updated_at = now();

  -- (b)
  q := public.hr_talent_reset_quote(c_u, 0);
  if (q->>'level')::int <> 39 or q->>'free' is distinct from 'level' or (q->>'price')::bigint <> 0 or not (q->>'available')::boolean then
    raise exception 'VERIFY(b): a Level 39 hero''s quote is %', q; end if;
  delete from public.hr_rate_counters where user_id = c_u;
  v := public.hr_talent_reset(0, 5, (k || '0001')::uuid);
  if v->>'error' is distinct from 'quote_changed' or exists (select 1 from public.player_ledger where user_id = c_u and intent like 'talent\_reset%') then
    raise exception 'VERIFY(b): a priced press under 40 answered %', v - 'envelope'; end if;
  for i in 2..4 loop
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_talent_reset(0, 0, (k || lpad(i::text, 4, '0'))::uuid);
    if coalesce(v->>'ok', '') <> 'true' or v->>'free' is distinct from 'level' or (v->>'gold')::bigint <> 0
       or (v->'talent_reset'->>'paid_today')::int <> 0 or v->'talent_reset'->>'free' is distinct from 'level' then
      raise exception 'VERIFY(b): free reset % under 40 answered %', i - 1, v - 'envelope'; end if;
  end loop;
  if (select gold from public.account_wallet where user_id = c_u) <> 1000
     or exists (select 1 from public.player_ledger where user_id = c_u and intent like 'talent\_reset:paid:%')
     or (select count(*) from public.player_ledger where user_id = c_u and slot = 0 and kind = 'shop' and intent = 'talent_reset:free'
           and gold = 0 and meta->>'free' = 'level') <> 3
     or (select resets from public.player_talent_resets where user_id = c_u and slot = 0) <> 3 then
    raise exception 'VERIFY(b): three free resets under 40 left purse %, paid rows %, free rows %, count %',
      (select gold from public.account_wallet where user_id = c_u),
      (select count(*) from public.player_ledger where user_id = c_u and intent like 'talent\_reset:paid:%'),
      (select count(*) from public.player_ledger where user_id = c_u and intent = 'talent_reset:free'),
      (select resets from public.player_talent_resets where user_id = c_u and slot = 0); end if;

  -- (c)
  update public.hr_flags set enabled = true where key = 'beta_premium';
  if not public.hr_premium_active(c_u, 0, now()) then raise exception 'VERIFY-harness: the Premium switch does not make the hero Premium'; end if;
  delete from public.hr_rate_counters where user_id = c_u;
  v := public.hr_talent_reset(0, 0, (k || '0005')::uuid);
  if coalesce(v->>'ok', '') <> 'true' or v->>'free' is distinct from 'level' then
    raise exception 'VERIFY(c): a Premium reset under 40 answered %', v - 'envelope'; end if;
  update public.player_state set level_xp = public.hr_char_xp_for_level(40) where user_id = c_u and slot = 0;
  q := public.hr_talent_reset_quote(c_u, 0);
  if q->>'free' is distinct from 'premium' or (q->>'price')::bigint <> 0 then
    raise exception 'VERIFY(c): at Level 40 after a reset under it, Premium''s free one of the day is gone: %', q; end if;

  -- (d)
  update public.hr_flags set enabled = false where key = 'beta_premium';
  q := public.hr_talent_reset_quote(c_u, 0);
  if (q->>'level')::int <> 40 or q->>'free' is not null or (q->>'price')::bigint <> v_p0 or (q->>'paid_today')::int <> 0 then
    raise exception 'VERIFY(d): a Level 40 hero that reset under 40 is quoted % (the wage price at none paid is %)', q, v_p0; end if;
  update public.account_wallet set gold = v_p0 + 7 where user_id = c_u;
  delete from public.hr_rate_counters where user_id = c_u;
  v := public.hr_talent_reset(0, v_p0, (k || '0006')::uuid);
  if coalesce(v->>'ok', '') <> 'true' or (select gold from public.account_wallet where user_id = c_u) <> 7
     or (select count(*) from public.player_ledger where user_id = c_u and slot = 0 and kind = 'shop' and intent = 'talent_reset:paid:' || v_p0 and gold = -v_p0) <> 1
     or (v->'talent_reset'->>'price')::bigint <> v_p1 or (v->'talent_reset'->>'paid_today')::int <> 1 then
    raise exception 'VERIFY(d): the first paid reset at 40 answered % and left %', v - 'envelope', (select gold from public.account_wallet where user_id = c_u); end if;

  -- (e)
  update public.hr_flags set enabled = true where key = 'beta_premium';
  delete from public.hr_rate_counters where user_id = c_u;
  v := public.hr_talent_reset(0, 0, (k || '0007')::uuid);
  if coalesce(v->>'ok', '') <> 'true' or v->>'free' is distinct from 'premium' or (select gold from public.account_wallet where user_id = c_u) <> 7
     or (v->'talent_reset'->>'paid_today')::int <> 1 or (v->'talent_reset'->>'price')::bigint <> v_p1 or v->'talent_reset'->>'free' is not null then
    raise exception 'VERIFY(e): Premium''s free reset at 40 answered %', v - 'envelope'; end if;

  -- (f)
  update public.hr_flags set enabled = false where key = 'beta_premium';
  q := public.hr_talent_reset_quote(c_u, 1);
  if (q->>'level')::int <> 40 or q->>'free' is distinct from 'first' or (q->>'price')::bigint <> 0 then
    raise exception 'VERIFY(f): a Level 40 hero that never reset is quoted %', q; end if;
  delete from public.hr_rate_counters where user_id = c_u;
  v := public.hr_talent_reset(1, 0, (k || '0008')::uuid);
  if coalesce(v->>'ok', '') <> 'true' or v->>'free' is distinct from 'first'
     or (v->'talent_reset'->>'price')::bigint <> v_p0 or (v->'talent_reset'->>'paid_today')::int <> 0 then
    raise exception 'VERIFY(f): the first reset ever at 40 answered %', v - 'envelope'; end if;

  -- (g)
  update public.player_state set level_xp = public.hr_char_xp_for_level(39) where user_id = c_u and slot = 0;
  delete from public.hr_rate_counters where user_id = c_u;
  v := public.hr_talent_reset(0, 0, (k || '0009')::uuid);
  if coalesce(v->>'ok', '') <> 'true' or v->>'free' is distinct from 'level' or (v->'talent_reset'->>'paid_today')::int <> 1
     or (select gold from public.account_wallet where user_id = c_u) <> 7 then
    raise exception 'VERIFY(g): a reset back under 40 answered %', v - 'envelope'; end if;

  raise exception 'TALENT-RESET-FREE-PROBE-ROLLBACK';
exception when raise_exception then
  if sqlerrm <> 'TALENT-RESET-FREE-PROBE-ROLLBACK' then raise; end if;
end $chk$;
