-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1808-weapon-abilities-purse-plan-cache.sql — hr_purse_of AS plpgsql: planned once a backend, not once a call
--   (claude/project-thread-b3aj5x, 2026-12-23; tests/settle-budget.mjs SB-3, tools/gen-plan-cache.mjs's form and reason).
--
-- STATUS: supabase/migration-notes/1808-weapon-abilities-purse-plan-cache.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): it runs after every file on its base. It needs only
--   2026-12-15-account-gold.sql, which wrote the function.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- WHAT: hr_purse_of (the account's gold, one row by its key) is a STABLE LANGUAGE sql function with a SET clause, so the planner never
--   inlines it and PostgreSQL 17 (production) plans its body again on every call. A settle calls it once for each account whose heroes
--   bought supplies (hr_hunt_apply_instance's floor check). The weapon types' own bars buy in the watched settle SB-3 reads, where the
--   old bars did not. The body is kept word for word inside plpgsql: the first row of its one column, a scalar SQL function's contract.
-- CONCURRENCY AND IDEMPOTENCY: one CREATE OR REPLACE of a read; a call sees the old body or the new and both answer the same. §0 takes
--   the SQL pre-image (md5) or this file's own plpgsql, so a second apply is byte-identical.
-- EXPLOIT SURFACE: none. No grant, argument, table or answer moves; it still writes nothing (tests/account-gold.mjs G12).
-- COST (100x players): one plan fewer a buying settle and a purchase. REVERSIBLE: a later file restates the SQL body in §4.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITION: the body this file was written against, or already this file's ──
do $pre$
begin
  if to_regprocedure('public.hr_purse_of(uuid)') is null then raise exception 'purse-plan-cache §0: hr_purse_of is missing (2026-12-15-account-gold.sql first)'; end if;
  if not exists (select 1 from pg_proc p join pg_language l on l.oid = p.prolang where p.oid = 'public.hr_purse_of(uuid)'::regprocedure
                  and ((l.lanname = 'sql' and md5(replace(p.prosrc, E'\r', '')) = '59ec84bd13364d33a0cac3423ccf99b9')
                    or (l.lanname = 'plpgsql' and md5(replace(p.prosrc, E'\r', '')) = '73fd8f415f0278aade3f71c72b131c70'))) then
    raise exception 'purse-plan-cache §0: hr_purse_of is not the body this file was written against'; end if;
end $pre$;

-- ── §1 THE BODY (language only) ──
create or replace function public.hr_purse_of(p_user uuid)
returns bigint language plpgsql stable security definer set search_path = public as $fn$
#variable_conflict use_column
begin return (select hr_q.v from (
  select coalesce((select w.gold from public.account_wallet w where w.user_id = p_user), 0)::bigint
) as hr_q(v) limit 1); end $fn$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED: plpgsql, still a STABLE owner-only read, and the SQL pre-image's own answer for every account ──
create function pg_temp.hrpp_purse_of(p_user uuid)
returns bigint language sql stable security definer set search_path = public as $pre$
  select coalesce((select w.gold from public.account_wallet w where w.user_id = p_user), 0)::bigint
$pre$;

do $chk$
declare v_bad bigint; v_txt text;
begin
  if not exists (select 1 from pg_proc p join pg_language l on l.oid = p.prolang where p.oid = 'public.hr_purse_of(uuid)'::regprocedure
                  and l.lanname = 'plpgsql' and p.provolatile = 's' and p.prosecdef and p.proconfig = array['search_path=public']) then
    raise exception 'purse-plan-cache §4(a): hr_purse_of is not a STABLE SECURITY DEFINER plpgsql function on search_path public'; end if;
  select string_agg(g.r, ', ') into v_txt from (values ('public'), ('anon'), ('authenticated'), ('service_role')) as g(r)
   where has_function_privilege(g.r, 'public.hr_purse_of(uuid)', 'execute');
  if v_txt is not null then raise exception 'purse-plan-cache §4(a): hr_purse_of is callable by %', v_txt; end if;
  -- every account that has a purse, one that has none, and null
  select count(*) into v_bad from (select w.user_id as u from public.account_wallet w
                                   union all select '000000c0-0000-4000-a000-000000001808'::uuid union all select null) s
   where public.hr_purse_of(s.u) is distinct from pg_temp.hrpp_purse_of(s.u);
  if v_bad > 0 then raise exception 'purse-plan-cache §4(b): % account(s) read another purse than before', v_bad; end if;
  raise notice 'purse-plan-cache: hr_purse_of is plpgsql, owner-only, and reads every purse as before; all green';
end $chk$;

drop function pg_temp.hrpp_purse_of(uuid);
