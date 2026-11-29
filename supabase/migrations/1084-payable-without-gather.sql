-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1084-payable-without-gather.sql — THE SQL MIRRORS OF THE ENGINE'S PAYABLE KINDS LOSE `gather`
--   (lane/bench-cut-assembled, backend-architect, 2026-11-29; 09-crafting.md 4.17, the bench cut; the edge lane's HANDOFFS
--   2026-11-29 item 4: "hr_state_of's inventory_complete and hr_settle_first_of's c_payable still list gather").
--
-- STATUS: supabase/migration-notes/1084-payable-without-gather.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 1032-approved-cuts.sql (hr_state_of's last whole image) and
--   1079-one-town-work-cut.sql (every gather pointer idled, its VERIFY(b)). hr_settle_first_of's last image is
--   2026-09-28-settle-before-mutate.sql (APPLIED history).
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
-- EDGE: none. supabase/functions/hr-accrue/accrual-contract.js PAYABLE_KINDS is ['combat', 'artisan'] since the cut.
--
-- ── WHY ──────────────────────────────────────────────────────────────────────────────────────────
-- Two SQL bodies mirror the engine's PAYABLE_KINDS (the kinds a settle can pay), and both still named `gather` after the cut took it
-- out of the engine: hr_state_of's `inventory_complete` (a gather pointer with an open window read INCOMPLETE) and hr_settle_first_of's
-- `c_payable` (a gather pointer with an unsettled window was refused `settle_first`). 1079 idles every gather pointer and refuses a new
-- one, so no hero can reach either branch: nothing a player sees moves. The mirrors now say what the engine does, so a future pointer
-- kind is judged against the engine's own list, not a stale one (tests/settle-before-mutate.mjs S2 drops its `gather` exemption).
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────────────────────────
-- §1 hr_state_of, ONE splice (1032's image): `inventory_complete` is TRUE for an idle, unknown or unpayable pointer, the engine's
--    PAYABLE_KINDS being ('combat', 'artisan'). Every other envelope key, its order and its value are untouched.
-- §2 hr_settle_first_of, ONE splice (2026-09-28's image): `c_payable` is array['combat', 'artisan']. The threshold, the party
--    branch and both refusals (`settle_first`, `party_hunt_running`) are untouched.
-- Each splice finds its anchor exactly once or refuses (the body moved: re-derive); a second apply finds the marker and does nothing.
-- 1032-approved-cuts.sql's hr_state_of pin (staged, amended in place) also accepts §1's image, so a retry of 1032 restates its own
-- body and this file, retried after it, splices again: the second apply of the staged tail is byte-identical.
-- ERROR TAXONOMY: none new. A gather pointer (none can exist after 1079) now reads complete and is never refused `settle_first`.
--
-- ── CONCURRENCY AND IDEMPOTENCY ──────────────────────────────────────────────────────────────────
-- Two `create or replace` of existing bodies inside the apply's one transaction: no lock order changes, no new write, no key.
-- `create or replace` keeps each function's owner, ACL, SECURITY DEFINER and search_path (re-asserted in §4).
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────────────────────────
-- None. No client verb, grant, policy, value key, price or journal kind. §2 makes settle_first refuse one kind less, and that kind has
-- no pointer and no payer (1079 refuses `set_activity` to a gather node; the engine pays no gather window).
--
-- ── COST AT 100x PLAYERS ─────────────────────────────────────────────────────────────────────────
-- Zero: one array element fewer in two constant comparisons. No row, index, ledger row or sweep.
--
-- REVERSIBILITY: replace(pg_get_functiondef(...), the PAYABLE-WITHOUT-GATHER lines, the 1032 / 2026-09-28 lines) and execute, for
--   each body; no player state is written by this file.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ──────────────────────────────────────────────────────────────────────────────
do $pre$
begin
  if to_regprocedure('public.hr_state_of(uuid,integer)') is null or to_regprocedure('public.hr_settle_first_of(uuid,integer)') is null then
    raise exception '1084-payable-without-gather: needs hr_state_of (1032-approved-cuts.sql) and hr_settle_first_of (2026-09-28-settle-before-mutate.sql)';
  end if;
  if exists (select 1 from public.player_state where active_kind = 'gather') then
    raise exception '1084-payable-without-gather: a hero still points at gather: apply 1079-one-town-work-cut.sql first';
  end if;
end $pre$;

-- ── §1 hr_state_of: inventory_complete reads the engine's kinds (ONE splice; a second apply finds the post image) ──────────
do $mig$
declare v_def text; v_old text; v_new text; v_n int;
begin
  v_def := replace(pg_get_functiondef('public.hr_state_of(uuid,integer)'::regprocedure), chr(13), '');
  if strpos(v_def, 'PAYABLE-WITHOUT-GATHER (1084') = 0 then
    v_old := $a$          or v_st.active_kind not in ('combat', 'gather', 'artisan')
$a$;
    v_new := $a$          -- PAYABLE-WITHOUT-GATHER (1084-payable-without-gather.sql): the engine's PAYABLE_KINDS (accrual-contract.js)
          or v_st.active_kind not in ('combat', 'artisan')
$a$;
    v_n := (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old);
    if v_n <> 1 then raise exception 'hr_state_of: PAYABLE-WITHOUT-GATHER anchor matched % times (need 1): the body moved, re-derive', v_n; end if;
    execute replace(v_def, v_old, v_new);
  end if;
end $mig$;

-- ── §2 hr_settle_first_of: c_payable is the engine's kinds (ONE splice; a second apply finds the post image) ───────────────
do $mig$
declare v_def text; v_old text; v_new text; v_n int;
begin
  v_def := replace(pg_get_functiondef('public.hr_settle_first_of(uuid,integer)'::regprocedure), chr(13), '');
  if strpos(v_def, 'PAYABLE-WITHOUT-GATHER (1084') = 0 then
    v_old := $a$  c_payable constant text[] := array['combat', 'gather', 'artisan'];
$a$;
    v_new := $a$  -- PAYABLE-WITHOUT-GATHER (1084-payable-without-gather.sql): gather left PAYABLE_KINDS with the bench cut.
  c_payable constant text[] := array['combat', 'artisan'];
$a$;
    v_n := (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old);
    if v_n <> 1 then raise exception 'hr_settle_first_of: PAYABLE-WITHOUT-GATHER anchor matched % times (need 1): the body moved, re-derive', v_n; end if;
    execute replace(v_def, v_old, v_new);
  end if;
end $mig$;

-- ── §4 SELF-CHECK (CLAUDE.md §4): properties asserted by executing SQL ───────────────────────────────────────────────────
do $chk$
declare v_src text; v_uid uuid := gen_random_uuid(); v_r text;
begin
  -- (a) both bodies carry the engine's kinds and nothing names gather as payable
  select replace(prosrc, chr(13), '') into v_src from pg_proc where oid = 'public.hr_state_of(uuid,integer)'::regprocedure;
  if strpos(v_src, $q$not in ('combat', 'artisan')$q$) = 0 or strpos(v_src, $q$('combat', 'gather', 'artisan')$q$) > 0 then
    raise exception '1084 VERIFY(a): hr_state_of''s inventory_complete still names gather as payable'; end if;
  select replace(prosrc, chr(13), '') into v_src from pg_proc where oid = 'public.hr_settle_first_of(uuid,integer)'::regprocedure;
  if strpos(v_src, $q$c_payable constant text[] := array['combat', 'artisan'];$q$) = 0 or strpos(v_src, $q$'gather'$q$) > 0 then
    raise exception '1084 VERIFY(a): hr_settle_first_of''s c_payable still names gather'; end if;
  -- (b) the shape and the doors held: SECURITY DEFINER, a pinned search_path, no client role runs either
  if exists (select 1 from pg_proc p where p.oid in ('public.hr_state_of(uuid,integer)'::regprocedure, 'public.hr_settle_first_of(uuid,integer)'::regprocedure)
              and (not p.prosecdef or p.prorettype <> 'jsonb'::regtype or p.proconfig is null)) then
    raise exception '1084 VERIFY(b): hr_state_of or hr_settle_first_of changed shape'; end if;
  foreach v_r in array array['anon', 'authenticated'] loop
    if has_function_privilege(v_r, 'public.hr_state_of(uuid,integer)', 'execute')
       or has_function_privilege(v_r, 'public.hr_settle_first_of(uuid,integer)', 'execute') then
      raise exception '1084 VERIFY(b): % runs hr_state_of or hr_settle_first_of', v_r; end if;
  end loop;
  -- (c) executed: a hero with no state row needs no settle (null), as before
  if public.hr_settle_first_of(v_uid, 0) is not null then
    raise exception '1084 VERIFY(c): hr_settle_first_of refuses a hero with no state row: %', public.hr_settle_first_of(v_uid, 0); end if;
  -- (d) no gather pointer survives for either body to judge (1079's idle holds)
  if exists (select 1 from public.player_state where active_kind = 'gather') then
    raise exception '1084 VERIFY(d): a hero points at gather'; end if;
  raise notice '1084-payable-without-gather: both mirrors read (combat, artisan); shape, doors and the no-row answer held';
end $chk$;
