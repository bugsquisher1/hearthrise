-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3092-new-weapon-signature-names.sql — THE CHAIN SCYTHE'S, THE JAVELIN'S AND THE GRIMOIRE'S SIGNATURES ARE NAMED AS THEMSELVES IN THE CLAN'S CHAT
--
-- STATUS: supabase/migration-notes/3092-new-weapon-signature-names.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name: after 2961 (the names) and 2870 (the drops).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-430.
--
-- WHAT: six rows in hr_signature_names, src/data/signatures.js's own names (tests/clan-boss-db.mjs CB-NAMES holds the two equal). Without them a won
--   one is announced as the plain weapon it is won on.
-- EXPLOIT SURFACE: none added. No function, table, policy or grant. Who wins what does not change.
-- LOCKS, EDGE, CLIENT: none. A second apply changes nothing.
-- REVERSIBLE: delete the rows.
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 THE NAMES ──
do $mig$
declare v_id text;
begin
  if to_regclass('public.hr_signature_names') is null then raise exception 'PRECONDITION: 2961 first (hr_signature_names)'; end if;
  select min(x) into v_id from unnest(array['hobbs_come_along', 'gatekeepers_answer', 'next_of_kin', 'sowers_regret', 'old_splinter', 'hags_long_list']) x
   where not exists (select 1 from public.hr_signature_drops d where d.signature_id = x);
  if v_id is not null then raise exception 'PRECONDITION: 2870 first (% drops)', v_id; end if;
end $mig$;
insert into public.hr_signature_names (signature_id, name) values
    ('hobbs_come_along', 'Hobb''s Come-Along'),
    ('gatekeepers_answer', 'The Gatekeeper''s Answer'),
    ('next_of_kin', 'Next of Kin'),
    ('sowers_regret', 'Sower''s Regret'),
    ('old_splinter', 'The Old Splinter'),
    ('hags_long_list', 'The Hag''s Long List')
  on conflict (signature_id) do update set name = excluded.name;

-- ── §2 SELF-CHECK (CLAUDE.md §4), EXECUTED ──
-- Each of the six is announced by its own name, not its base item's; every Signature that drops has a name; no client role reaches the table.
do $chk$
declare v_role text; v_n int; v_id text;
begin
  select count(*) into v_n from public.hr_signature_drops d
    join public.hr_signature_names g on g.signature_id = d.signature_id join public.hr_items i on i.item_id = d.base
    join (values ('hobbs_come_along', 'Hobb''s Come-Along'), ('gatekeepers_answer', 'The Gatekeeper''s Answer'), ('next_of_kin', 'Next of Kin'), ('sowers_regret', 'Sower''s Regret'), ('old_splinter', 'The Old Splinter'), ('hags_long_list', 'The Hag''s Long List')) w(id, name) on w.id = d.signature_id
   where g.name = w.name and g.name <> i.name;
  if v_n <> 6 then raise exception 'new-weapon-signature-names §2: % of six are announced by their own names', v_n; end if;
  select min(d.signature_id) into v_id from public.hr_signature_drops d where not exists (select 1 from public.hr_signature_names g where g.signature_id = d.signature_id);
  if v_id is not null then raise exception 'new-weapon-signature-names §2: % drops without a name', v_id; end if;
  foreach v_role in array array['anon', 'authenticated'] loop
    if has_table_privilege(v_role, 'public.hr_signature_names', 'select, insert, update, delete') then raise exception 'new-weapon-signature-names §2: % reaches the names', v_role; end if;
  end loop;
end $chk$;
