-- supabase/current/hr_ledger_prune.sql: hr_ledger_prune AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_ledger_prune

CREATE OR REPLACE FUNCTION public.hr_ledger_prune(p_limit integer DEFAULT 20000)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_keep int; v_cut timestamptz; v_n int;
begin
  select retain_days into v_keep from public.hr_ledger_config;
  -- One second of slack so the prune never argues with the trigger's own
  -- boundary check about which side of `now()` a row is on.
  v_cut := now() - make_interval(days => coalesce(v_keep, 90)) - interval '1 second';

  -- THE WALLET JOURNAL IS EXEMPT (2026-10-19-account-wallet.sql, Security F2).
  -- The rollup keeps only gems_in, so a pruned kind='wallet' row would lose
  -- every gem DEBIT and the per-hero carry for good. Gem movements are rare
  -- (claims and purchases, never per tick), so the premium currency keeps its
  -- whole signed history: the wallet always equals the sum of its rows.
  with doomed as (
    select id, at from public.player_ledger
     where at < v_cut
       and kind <> 'wallet'
     order by at, id
     limit greatest(1, least(100000, coalesce(p_limit, 20000)))
     for update skip locked
  ),
  rolled as (
    insert into public.player_ledger_rollup as r
      (user_id, slot, month, kind, n, gold_in, gold_out, xp_in, xp_out, qty_in, qty_out, gems_in)
      select l.user_id, l.slot, date_trunc('month', l.at)::date, l.kind,
             sum(coalesce(l.folded, 1)),
             sum(greatest(coalesce(l.gold, 0), 0)),
             sum(greatest(-coalesce(l.gold, 0), 0)),
             -- xp is SIGNED and carries NO non-negative CHECK (the constraint
             -- named player_ledger_inflow_nonneg guards xp_in, a DIFFERENT
             -- column). Clamping it here would delete the first XP debit this
             -- game ever issues off a ranked surface. Security S-LR-1.
             sum(greatest(coalesce(l.xp, 0), 0)),
             sum(greatest(-coalesce(l.xp, 0), 0)),
             -- qty is SIGNED: negative when items leave the bag (a market list,
             -- a craft consuming reagents). Both directions are real movement and
             -- both are kept, mirroring the gold pair.
             sum(greatest(coalesce(l.qty, 0), 0)),
             sum(greatest(-coalesce(l.qty, 0), 0)),
             sum(greatest(coalesce(l.gems_in, 0), 0))
        from public.player_ledger l join doomed d on d.id = l.id and d.at = l.at
       group by 1,2,3,4
    on conflict (user_id, slot, month, kind) do update
      set n        = r.n        + excluded.n,
          gold_in  = r.gold_in  + excluded.gold_in,
          gold_out = r.gold_out + excluded.gold_out,
          xp_in    = r.xp_in    + excluded.xp_in,
          xp_out   = r.xp_out   + excluded.xp_out,
          qty_in   = r.qty_in   + excluded.qty_in,
          qty_out  = r.qty_out  + excluded.qty_out,
          gems_in  = r.gems_in  + excluded.gems_in
    returning 1
  )
  delete from public.player_ledger l
   using doomed d where l.id = d.id and l.at = d.at;
  get diagnostics v_n = row_count;
  return v_n;
end $function$;
