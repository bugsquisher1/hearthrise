-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3376-spirit-blades-signature-names.sql: SPIRIT BLADES' TWO SIGNATURES HAVE THEIR NAMES IN THE CLAN'S CHAT
--
-- STATUS: supabase/migration-notes/3376-spirit-blades-signature-names.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name, after 3365 (the two drops) and 2961 (hr_signature_names).
-- hr_signature_names: two rows, src/data/signatures.js's own names (tests/clan-boss-db.mjs CB-NAMES holds the two equal). Without them the line a
--   clan reads for a won Signature names its plain base item.
-- EXPLOIT SURFACE: none, public names no client role can read or write. REVERSIBILITY: delete the two rows.
-- ════════════════════════════════════════════════════════════════════════
do $mig$
begin
  if to_regclass('public.hr_signature_names') is null then raise exception 'PRECONDITION: 2961 first (hr_signature_names)'; end if;
end $mig$;
insert into public.hr_signature_names (signature_id, name) values
  ('lantern_moths', 'Lantern Moths'),
  ('the_fourth_blade', 'The Fourth Blade')
on conflict (signature_id) do update set name = excluded.name;

do $chk$
declare v_n int; v_id text;
begin
  select count(*), min(d.signature_id) into v_n, v_id from public.hr_signature_drops d
    left join public.hr_signature_names g on g.signature_id = d.signature_id where g.name is null;
  if v_n > 0 then raise exception 'spirit-blades-signature-names: % Signature(s) that drop have no name, % first', v_n, v_id; end if;
  if has_table_privilege('authenticated', 'public.hr_signature_names', 'select') or has_table_privilege('anon', 'public.hr_signature_names', 'insert') then
    raise exception 'spirit-blades-signature-names: a client role reaches the names'; end if;
end $chk$;
