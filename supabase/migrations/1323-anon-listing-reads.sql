-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1323-anon-listing-reads.sql — A SIGNED-OUT VISITOR CAN NO LONGER LIST PLAYERS, CLANS OR CHAT LINES
--   (lane/privacy-deletion, backend-architect, 2026-12-17; audit 2026-12-17 findings-db 8).
--
-- STATUS: supabase/migration-notes/1323-anon-listing-reads.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12). Grants only; no body moves. Applied as ONE transaction by the apply
--   tool; never begin/commit here. Ends with its §2 self-check. EDGE: none. CLIENT: none (it reads no table directly).
--
-- ── THE PROBLEM ─────────────────────────────────────────────────────────────
-- With the public (anon) key and no sign-in, anyone could read display_names (every account id with its name), clans (founder and
--   treasury), the castle-era clan tables, and the public chat channels (each line's account id). The schema's default privileges
--   hand anon SELECT on every new table, and a `using (true)` read policy does the rest. A grant on COLUMNS counts the same: profiles
--   (2026-10-11-name-moderation.sql) hands anon select (id, display_name, ..., clan_id), which no table-level check sees, and its
--   policy reads every row.
--
-- ── WHY NOTHING NEEDS THE GRANT ─────────────────────────────────────────────
--   the client      reads no table directly (src: no /rest/v1/<table> path; every read is an RPC or the envelope)
--   the sign-in page calls three anon RPCs: beta_invite_check, hr_leaderboard (SECURITY DEFINER: reads as its owner) and the hook
--   realtime        every realtime.messages policy is `to authenticated` (1041-social-clans.sql hr_realtime_policies); no
--                   postgres_changes subscription exists, so no published table is read through a role grant
--   the leaderboard hr_leaderboard / hr_leaderboard__ungated are SECURITY DEFINER; a board is rendered by its owner
--   a signed-in player keeps every grant it had: this file revokes from anon only
-- THE RULE, KILLED AS A CLASS: anon holds SELECT, on the table or on any one column of it, on no public table that has a uuid column
--   (an account id, or a row id another player's row points at). The catalogue tables anon still reads (items, skills, curves,
--   flags) hold none. §2 asserts it over the whole catalog, so a table that lands later with an account column and the default
--   grant is red here on the next replay, and
--   tests/account-privacy.mjs AP-ANON holds the same line at the chain end, with a column grant planted first.
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 THE REVOKES: every public table with a uuid column, the table grant and then each column grant ──
do $mig$
declare r record; k record;
begin
  for r in select distinct c.relname
             from pg_class c
             join pg_namespace n on n.oid = c.relnamespace and n.nspname = 'public'
             join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
            where c.relkind in ('r', 'p', 'v', 'm') and a.atttypid in ('uuid'::regtype, 'uuid[]'::regtype)
              and has_any_column_privilege('anon', c.oid, 'select')
            order by 1 loop
    execute format('revoke select on public.%I from anon', r.relname);
    for k in select a.attname from pg_attribute a
              where a.attrelid = ('public.' || quote_ident(r.relname))::regclass and a.attnum > 0 and not a.attisdropped
                and has_column_privilege('anon', a.attrelid, a.attnum, 'select')
              order by a.attnum loop
      execute format('revoke select (%I) on public.%I from anon', k.attname, r.relname);
    end loop;
  end loop;
end $mig$;

-- ── §2 SELF-CHECK (CLAUDE.md §4) ────────────────────────────────────────────
do $chk$
declare v text;
begin
  select string_agg(distinct c.relname, ', ') into v
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace and n.nspname = 'public'
    join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
   where c.relkind in ('r', 'p', 'v', 'm') and a.atttypid in ('uuid'::regtype, 'uuid[]'::regtype)
     and has_any_column_privilege('anon', c.oid, 'select');
  if v is not null then raise exception 'VERIFY: anon can still read tables with an account column (a table or a column grant): %', v; end if;
  if has_any_column_privilege('anon', 'public.profiles', 'select') then raise exception 'VERIFY: anon still reads a column of profiles'; end if;
  -- What a signed-in player reads is untouched, and the sign-in page's three anon calls still stand.
  if not has_table_privilege('authenticated', 'public.display_names', 'select') or not has_table_privilege('authenticated', 'public.chat_messages', 'select')
     or not has_column_privilege('authenticated', 'public.profiles', 'display_name', 'select') then
    raise exception 'VERIFY: a signed-in grant moved'; end if;
  if not has_function_privilege('anon', 'public.hr_leaderboard(text,integer,integer)', 'execute')
     or not has_function_privilege('anon', 'public.beta_invite_check(text)', 'execute') then
    raise exception 'VERIFY: a sign-in page RPC lost its anon grant'; end if;
  if not (select p.prosecdef from pg_proc p where p.oid = 'public.hr_leaderboard(text,integer,integer)'::regprocedure) then
    raise exception 'VERIFY: hr_leaderboard runs as its caller, so anon would need the table grants'; end if;
  if not has_table_privilege('anon', 'public.hr_items', 'select') then raise exception 'VERIFY: a catalogue read moved'; end if;
  raise notice 'anon-listing-reads: anon reads no table with an account column; signed-in reads unchanged';
end $chk$;
