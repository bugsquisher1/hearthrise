-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2993-bellowsmouth-name.sql — THE BELLOWSMOUTH WAND IS NAMED AS ITSELF IN THE CLAN'S CHAT
--
-- STATUS: supabase/migration-notes/2993-bellowsmouth-name.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name: after 2961 (the names) and 2868 (the drop).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-378.
--
-- WHAT: one row in hr_signature_names, src/data/signatures.js's own name (tests/clan-boss-db.mjs CB-NAMES holds the two equal). Without it a won wand is
--   announced as a Willow Wand.
-- EXPLOIT SURFACE: none added. No function, table, policy or grant. Who wins what does not change.
-- LOCKS, EDGE, CLIENT: none. A second apply changes nothing.
-- REVERSIBLE: delete the row.
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 THE NAME ──
do $mig$
begin
  if to_regclass('public.hr_signature_names') is null then raise exception 'PRECONDITION: 2961 first (hr_signature_names)'; end if;
  if not exists (select 1 from public.hr_signature_drops where signature_id = 'bellowsmouth_wand') then raise exception 'PRECONDITION: 2868 first (the Bellowsmouth Wand drops)'; end if;
end $mig$;
insert into public.hr_signature_names (signature_id, name) values ('bellowsmouth_wand', 'Bellowsmouth Wand')
  on conflict (signature_id) do update set name = excluded.name;

-- ── §2 SELF-CHECK (CLAUDE.md §4), EXECUTED ──
-- The line of a won Bellowsmouth Wand reads its own name, not its base item's; every Signature that drops has a name; no client role reaches the table.
do $chk$
declare v_role text; v_name text; v_id text;
begin
  select coalesce(g.name, i.name) into v_name from public.hr_signature_drops d
    left join public.hr_signature_names g on g.signature_id = d.signature_id left join public.hr_items i on i.item_id = d.base
   where d.signature_id = 'bellowsmouth_wand';
  if v_name is distinct from 'Bellowsmouth Wand' then raise exception 'bellowsmouth-name §2: a won wand is announced as %', v_name; end if;
  select min(d.signature_id) into v_id from public.hr_signature_drops d where not exists (select 1 from public.hr_signature_names g where g.signature_id = d.signature_id);
  if v_id is not null then raise exception 'bellowsmouth-name §2: % drops without a name', v_id; end if;
  foreach v_role in array array['anon', 'authenticated'] loop
    if has_table_privilege(v_role, 'public.hr_signature_names', 'select, insert, update, delete') then raise exception 'bellowsmouth-name §2: % reaches the names', v_role; end if;
  end loop;
end $chk$;
