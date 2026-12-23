-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1662-bench-gift.sql — WHO IS ALREADY PAST LEVEL 20 IS GIVEN THE STURDY WORKSTATION (owner, 2026-12-23: "Yes", to "I'd give
--   that workstation free to anyone already past Level 20 in that trade, so nobody loses something they earned").
--
-- STATUS: supabase/migration-notes/1662-bench-gift.sql.json (STAGED until the Coordinator applies it).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-223.
-- ORDER: after 1502-work-benches.sql (the tiers) and BEFORE the switch hr_flags work_benches is lit: applied to a lit one it refuses.
--
-- THE GAP. Lit, a job above trade Level 20 in Cooking, Smithing, Woodcrafting or Runecutting needs tier 2 of its workstation, 150,000 gp. An account
--   that runs those jobs today would lose them until it paid.
-- THE RULE. In the statement that lights work_benches for the FIRST time, every account whose trade Level has reached tier 2's Level is given tier 2
--   of that trade. The Level is the one held at that moment. hr_flags.opened_at then holds the moment for good, and it is what makes the gift
--   happen once: a Level reached later, the switch going off and on, or this file run again gives nothing.
--   hr_flags.opened_at      NEW: when work_benches was first lit; null for a switch that has not been, and for every other switch.
--   hr_bench_gift()         NEW, a trigger's body, on hr_flags for the row work_benches alone. No client can call it or write hr_flags.
-- Each gift is one player_ledger row at 0 gp (intent work_bench_gift:<trade>), on the account's first hero. A tier already held is left alone.
-- ONLY TIER 2. The price of tiers 3 to 5 stands for everyone, at any Level.
-- COST: one pass over company_trade_xp, once. EDGE: none. CLIENT: none, the jobs read shows the tier.
-- REVERSIBLE: drop the trigger and the function before the switch is lit; the column may stay.
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 THE MOMENT, and the refusal of a switch lit without it ──
alter table public.hr_flags add column if not exists opened_at timestamptz;
comment on column public.hr_flags.opened_at is
  '1662-bench-gift.sql. When work_benches was first lit, which is when its one gift was given; null until then, and for every other switch.';
do $pre$
begin
  if exists (select 1 from public.hr_flags where key = 'work_benches' and enabled and opened_at is null) then
    raise exception 'BENCH-GIFT: work_benches is already lit, so the Levels held before it are gone; nothing was changed'; end if;
  if not exists (select 1 from public.hr_flags where key = 'work_benches') then raise exception 'BENCH-GIFT: the switch work_benches is missing (1502)'; end if;
end $pre$;

-- ── §2 THE GIFT ──
create or replace function public.hr_bench_gift()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
begin
  -- BENCH-GIFT (1662-bench-gift.sql): the first lighting only. The row's own lock makes two lightings at once one gift.
  if not new.enabled or old.opened_at is not null then new.opened_at := old.opened_at; return new; end if;
  new.opened_at := now();
  with given as (
    insert into public.account_work_benches (user_id, trade, tier)
    select c.user_id, b.trade, b.tier
      from public.hr_bench_tiers b
      join public.company_trade_xp c on c.trade_id = b.trade
     where b.tier = 2 and public.hr_trade_level(c.xp) >= b.opens
    on conflict (user_id, trade) do nothing
    returning user_id, trade, tier)
  insert into public.player_ledger (user_id, slot, kind, intent, gold, gold_in, xp_in, qty_in, purse, gold_kind, meta)
  select g.user_id, h.slot, 'shop', 'work_bench_gift:' || g.trade, 0, 0, 0, 0, public.hr_purse_of(g.user_id), 'town_work',
         jsonb_build_object('reason', 'work_bench_gift', 'trade', g.trade, 'tier', g.tier, 'level', public.hr_trade_level_of(g.user_id, g.trade))
    from given g
    join lateral (select min(p.slot) as slot from public.player_state p where p.user_id = g.user_id) h on h.slot is not null;
  return new;
end $fn$;
revoke execute on function public.hr_bench_gift() from public, anon, authenticated, service_role;

drop trigger if exists hr_bench_gift on public.hr_flags;
create trigger hr_bench_gift before update on public.hr_flags for each row when (new.key = 'work_benches') execute function public.hr_bench_gift();

-- ── §3 SELF-CHECK (CLAUDE.md §4), EXECUTED, THE PROBE ROLLED BACK ────────────
-- (a) no client role can run it, and grant hygiene is quiet. (b) Level 21 Cooking is given tier 2 and one journal row, its purse unmoved; Level 20
-- Cooking and Level 60 Mining are given nothing. (c) A Level reached after, with the switch off and on again, is given nothing.
do $chk$
declare
  c_u constant uuid := '000000c1-0000-4000-a000-000016620001';
  c_v constant uuid := '000000c1-0000-4000-a000-000016620002';
  v jsonb; u uuid; v_g bigint; v_at timestamptz;
begin
  if has_function_privilege('anon', 'public.hr_bench_gift()', 'execute') or has_function_privilege('authenticated', 'public.hr_bench_gift()', 'execute')
     or has_table_privilege('authenticated', 'public.hr_flags', 'update') or has_table_privilege('anon', 'public.hr_flags', 'update') then
    raise exception 'VERIFY(a): a client role can reach the gift'; end if;
  perform public.hr_assert_grant_hygiene(true);
  foreach u in array array[c_u, c_v] loop
    insert into auth.users (id) values (u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (u, '1662 §3 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', u::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY-harness: hr_create_character refused: %', v - 'envelope'; end if;
  end loop;
  insert into public.company_trade_xp (user_id, trade_id, xp)
  select x.u, x.t, (select l.xp from public.hr_trade_xp l where l.level = x.lv) from (values (c_u, 'cooking', 21), (c_u, 'mining', 60), (c_v, 'cooking', 20)) x(u, t, lv)
    on conflict (user_id, trade_id) do update set xp = excluded.xp;
  v_g := public.hr_purse_of(c_u);
  alter table public.hr_flags disable trigger hr_bench_gift;
  update public.hr_flags set enabled = false, opened_at = null where key = 'work_benches';
  alter table public.hr_flags enable trigger hr_bench_gift;
  update public.hr_flags set enabled = true where key = 'work_benches';
  if (select array_agg(b.user_id::text || b.trade || b.tier) from public.account_work_benches b where b.user_id in (c_u, c_v)) is distinct from array[c_u::text || 'cooking2']
     or public.hr_purse_of(c_u) is distinct from v_g
     or (select count(*) from public.player_ledger where user_id in (c_u, c_v) and intent like 'work\_bench\_gift:%' and gold = 0) <> 1 then
    raise exception 'VERIFY(b): the gift reads %', (select jsonb_agg(to_jsonb(b)) from public.account_work_benches b where b.user_id in (c_u, c_v)); end if;
  select opened_at into v_at from public.hr_flags where key = 'work_benches';
  update public.company_trade_xp set xp = (select l.xp from public.hr_trade_xp l where l.level = 30) where user_id = c_v and trade_id = 'cooking';
  update public.hr_flags set enabled = false where key = 'work_benches';
  update public.hr_flags set enabled = true, opened_at = null where key = 'work_benches';
  if exists (select 1 from public.account_work_benches where user_id = c_v) or (select opened_at from public.hr_flags where key = 'work_benches') is distinct from v_at then
    raise exception 'VERIFY(c): a Level reached after the first lighting was given a tier'; end if;
  raise exception 'BENCH-GIFT-PROBE-ROLLBACK';
exception when raise_exception then
  if sqlerrm <> 'BENCH-GIFT-PROBE-ROLLBACK' then raise; end if;
end $chk$;
