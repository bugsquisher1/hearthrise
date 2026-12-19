-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1352-market-history-index.sql — AN ACCOUNT'S MARKET HISTORY IS READ FROM ITS MARKET ROWS ALONE
--   (lane/market-mine-fast, 2026-12-19).
--
-- STATUS: supabase/migration-notes/1352-market-history-index.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12). One index; no function, grant or row changes. Applied as ONE transaction by
--   the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- THE PROBLEM. hr_market_mine ("My listings" and History, read on every sign-in) averaged 90 ms and 57,856 buffers a call over 9,449
--   calls on production (2026-10-31 to 2026-12-19). Its history asks the ledger for 30 days of one account's `market_...` trade rows, and
--   no index knew which rows those are, so it read every row the account wrote in 30 days to find a handful.
-- §1 player_ledger_market_idx: the account's market rows, newest first. Its predicate is the history's own two clauses word for word, which
--   is what lets the planner use it. tests/market-v2.mjs MKT-HISTORY-INDEX holds the two together.
-- COST: a ledger write pays for it only when the row is a market one. The build locks the ledger's writes while it reads the table once (931 rows, under
--   1 MB, on 2026-12-19).
-- SURFACE, EDGE, CLIENT: none. REVERSIBLE: drop index public.player_ledger_market_idx.
-- ════════════════════════════════════════════════════════════════════════

create index if not exists player_ledger_market_idx on public.player_ledger (user_id, at desc)
  where kind = 'trade' and intent like 'market\_%';

-- ── §4 SELF-CHECK (CLAUDE.md §4) ──
do $chk$
declare v_def text; v_src text := pg_get_functiondef('public.hr_market_mine(uuid,integer)'::regprocedure);
begin
  select pg_get_indexdef(i.indexrelid) into v_def from pg_index i
   where i.indexrelid = to_regclass('public.player_ledger_market_idx') and i.indisvalid;
  if v_def is null or v_def !~ '\(user_id, at DESC\)' or position('market\_%' in v_def) = 0 then
    raise exception '1352 §4: player_ledger_market_idx is not the account''s market rows, newest first: %', v_def; end if;
  if position($q$kind = 'trade' and at >= now() - interval '30 days' and intent like 'market\_%'$q$ in v_src) = 0 then
    raise exception '1352 §4: hr_market_mine no longer asks in the index''s words'; end if;
  raise notice '1352: the market history reads its own index';
end $chk$;
