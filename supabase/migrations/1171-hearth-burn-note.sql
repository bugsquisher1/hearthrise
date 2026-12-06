-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1171-hearth-burn-note.sql — THE APPROVAL RECORD SAYS WHAT hr_hearth_burn DOES: it raises the company fire (luck), it pays
--   no XP (lane/sec-followups, backend architect, 2026-12-06; Security review 2026-12-06 SIG-FLAME R-4, finding F-7).
--
-- STATUS: supabase/migration-notes/1171-hearth-burn-note.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): it runs after every file on its base (1155 retired the XP and added the
--   burst; 1162 retired the skill). Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- ── WHY ──────────────────────────────────────────────────────────────────────
-- hr_client_rpc_baseline is the client RPC surface the grant hygiene and the Security review read (CLAUDE.md §6). Its row for hr_hearth_burn
--   still says the verb pays "the catalogue's Inner Flame XP" (2027-01-31-inner-flame.sql). Since 1155 the verb pays no XP and, while
--   `inner_flame` is lit, raises the company fire by its burst up to room + burst: a money surface (the luck a hunt freezes at its start). The
--   record a gate reads must not describe a retired credit.
--
-- ── WHAT ─────────────────────────────────────────────────────────────────────
-- One UPDATE of that row's `note` (Security's R-4 text, with the refusals the body holds). No body, grant or column moves.
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
-- A catalogue row the chain alone writes; a second apply writes the same text (byte-identical, tests/schema-drift.mjs).
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- None: text only. COST: none. EDGE: none.
-- REVERSIBLE: restore the 2027-01-31 note. WIPE: nothing.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ─────────────────────────────────────────────────────────
do $mig$
begin
  if not exists (select 1 from public.hr_client_rpc_baseline where proname = 'hr_hearth_burn' and grantee = 'authenticated') then
    raise exception 'PRECONDITION: hr_client_rpc_baseline has no authenticated row for hr_hearth_burn (2027-01-31-inner-flame.sql)'; end if;
  if position('1155 (b): THE COMPANY FLAME''S BURST' in (select prosrc from pg_proc where oid = 'public.hr_hearth_burn(integer,text,uuid)'::regprocedure)) = 0 then
    raise exception 'PRECONDITION: hr_hearth_burn is not 1155''s body (the burst, no XP): the note below would describe another verb'; end if;
end $mig$;

-- ── §1 THE NOTE ──────────────────────────────────────────────────────────────
update public.hr_client_rpc_baseline
   set note = 'restated 1171-hearth-burn-note.sql (Security 2026-12-06 R-4): MONEY (luck) - burn ONE named fuel from the caller''s own bag in the '
           || 'Great Hearth; while `inner_flame` is lit the company flame rises by its burst, never past room + burst (the luck a hunt freezes at its '
           || 'start); no XP (1155); refused while the hero hunts; per hero a UTC day, per town queue_s; one craft ledger row naming the burst and '
           || 'both heights; one system chat line; idempotent on the key; 10/min'
 where proname = 'hr_hearth_burn' and grantee = 'authenticated';

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED ───────────────────────────────────
-- (a) no row of the client surface describes the retired skill's XP; the burn's row names its money (luck) and its cap;
-- (b) the verb is still client-callable as the row says, and the surface's hygiene is quiet.
do $chk$
declare v_note text;
begin
  if exists (select 1 from public.hr_client_rpc_baseline where note ~* 'inner flame xp') then
    raise exception '1171 §4(a): a client-surface note still names Inner Flame XP: %',
      (select string_agg(proname, ', ') from public.hr_client_rpc_baseline where note ~* 'inner flame xp'); end if;
  select note into v_note from public.hr_client_rpc_baseline where proname = 'hr_hearth_burn' and grantee = 'authenticated';
  if v_note is null or position('MONEY (luck)' in v_note) = 0 or position('room + burst' in v_note) = 0 or position('no XP' in v_note) = 0 then
    raise exception '1171 §4(a): hr_hearth_burn''s note reads %', v_note; end if;
  if not has_function_privilege('authenticated', 'public.hr_hearth_burn(integer,text,uuid)', 'execute')
     or has_function_privilege('anon', 'public.hr_hearth_burn(integer,text,uuid)', 'execute') then
    raise exception '1171 §4(b): hr_hearth_burn''s grants are not the row''s (authenticated only)'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice '1171-hearth-burn-note: the client surface names the burn''s luck, no XP; all green';
end $chk$;
