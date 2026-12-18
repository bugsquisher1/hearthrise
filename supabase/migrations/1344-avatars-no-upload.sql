-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1344-avatars-no-upload.sql — NOBODY UPLOADS A PICTURE THE GAME NEVER SHOWS
--   (lane/prelaunch-server, backend-architect, 2026-12-18; EA Security list S-128).
--
-- STATUS: supabase/migration-notes/1344-avatars-no-upload.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12). Policies only. Applied as ONE transaction by the apply tool; never
--   begin/commit here. Ends with its §4 self-check.
--
-- THE PROBLEM. 2026-08-08-unique-names.sql section 6 made a PUBLIC bucket, avatars, that any signed-in account may fill with pictures (512 KB
--   each, no count). The client that used it is gone (nothing in src/ names it), so it is free, unmoderated image hosting on our address.
-- WHAT GOES: the two permissive policies "hr avatars owner insert" and "hr avatars owner update". Row-level security then refuses the write.
-- WHAT STAYS: the bucket, its public read, the owner's delete, the files in it, and the closed-mode policies beside them.
-- EDGE, CLIENT: none. GUARD: tests/prelaunch-server.mjs PS-AVATARS. REVERSIBLE: that file's section 6 makes them again.
-- A database without Storage (the replay) skips the file.
-- ════════════════════════════════════════════════════════════════════════

do $mig$
begin
  if to_regclass('storage.objects') is null then raise notice '1344: no storage.objects here; nothing to drop'; return; end if;
  execute 'drop policy if exists "hr avatars owner insert" on storage.objects';
  execute 'drop policy if exists "hr avatars owner update" on storage.objects';
end $mig$;

-- ── §4 SELF-CHECK (CLAUDE.md §4) ──
do $chk$
declare v text;
begin
  if to_regclass('storage.objects') is null then return; end if;
  select string_agg(policyname, ', ') into v from pg_policies
   where schemaname = 'storage' and tablename = 'objects' and permissive = 'PERMISSIVE' and cmd in ('INSERT', 'UPDATE', 'ALL');
  if v is not null then raise exception 'avatars-no-upload §4: a policy still lets a client write a file: %', v; end if;
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'hr avatars public read') then
    raise exception 'avatars-no-upload §4: the public read is gone'; end if;
  if not (select relrowsecurity from pg_class where oid = 'storage.objects'::regclass) then raise exception 'avatars-no-upload §4: row security is off'; end if;
  raise notice 'avatars-no-upload: no client write policy is left on storage.objects';
end $chk$;
