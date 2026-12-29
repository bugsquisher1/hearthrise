-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3632-signature-active.sql — WHICH WORN SIGNATURE WORKS (claude/project-thread-c5og9r-sig, 2026-12-29; a player with five
--   on read three of them as active on the Character screen, and the one that worked was not among them).
--
-- STATUS: supabase/migration-notes/3632-signature-active.sql.json (STAGED until the Coordinator applies it).
-- ORDER: BEFORE the page that shows it. No begin/commit (CLAUDE.md §2). A page without it reads the row as before.
-- WHAT. One Signature works on a hero, the first put on (hr_worn_signature_of). The section `pieces` never said which, so no screen could. Now a
--   worn Signature's `worn` carries `active`: true on the one hr_worn_signature_of picks, false on the hero's others. No rule changes.
-- ONE LINE of hr_trait_pieces_view, pinned by md5; a second apply finds the mark and changes nothing.
-- EXPLOIT SURFACE: none added: a stable read of the account's own rows, granted to nobody. REVERSIBLE: the line as it was.
-- ════════════════════════════════════════════════════════════════════════

do $mig$
declare
  c_mark constant text := 'SIGNATURE-ACTIVE (3632-signature-active.sql)';
  c_was constant text := $o$      'worn', case when p.worn_slot is null then null else jsonb_build_object('slot', p.worn_slot, 'equip_slot', p.worn_equip_slot) end,$o$;
  c_now constant text := $n$      'worn', case when p.worn_slot is null then null else jsonb_build_object('slot', p.worn_slot, 'equip_slot', p.worn_equip_slot)
        /* SIGNATURE-ACTIVE (3632-signature-active.sql): the one of this hero's Signatures that works, hr_worn_signature_of's own pick */
        || case when p.signature is null then '{}'::jsonb else jsonb_build_object('active', public.hr_flag_on('signatures') and p.id is not distinct from (
             select q.id from public.trait_pieces q
               join public.player_equipment e on e.user_id = q.user_id and e.slot = q.worn_slot and e.equip_slot = q.worn_equip_slot and e.item_id = q.base
              where q.user_id = p.user_id and q.worn_slot = p.worn_slot and q.escrow is null and q.signature is not null
              order by q.worn_at, q.id limit 1)) end end,$n$;
  v_oid oid := to_regprocedure('public.hr_trait_pieces_view(uuid,integer)');
  v_src text; v_def text;
begin
  if v_oid is null or to_regprocedure('public.hr_worn_signature_of(uuid,integer)') is null then raise exception 'PRECONDITION: the pieces first (1071)'; end if;
  v_src := (select replace(prosrc, chr(13), '') from pg_proc where oid = v_oid);
  if position(c_mark in v_src) > 0 then return; end if;
  if md5(v_src) is distinct from '6002c205bc3b544d53a5e6a3ecb27028' then
    raise exception 'PIN: hr_trait_pieces_view is not the image this file splices (md5 %): another file moved it; re-derive', md5(v_src); end if;
  v_def := replace(pg_get_functiondef(v_oid), chr(13), '');
  if (length(v_def) - length(replace(v_def, c_was, ''))) / length(c_was) <> 1 then raise exception 'SPLICE: the `worn` line is not there once'; end if;
  execute replace(v_def, c_was, c_now);
end $mig$;

-- ── SELF-CHECK (CLAUDE.md §4): on every hero that wears one, the section marks one Signature and it is the fight's; no client role reads it ──
do $$
declare r record; v_on jsonb; v_n int := 0;
begin
  for r in select distinct p.user_id, p.worn_slot from public.trait_pieces p where p.signature is not null and p.worn_slot is not null limit 200 loop
    select jsonb_agg(x->'signature') into v_on from jsonb_array_elements(public.hr_trait_pieces_view(r.user_id, r.worn_slot)->'pieces') x
     where (x->'worn'->>'slot')::int = r.worn_slot and x->'worn'->'active' = 'true'::jsonb;
    if public.hr_flag_on('trait_pieces') and coalesce(v_on, '[]'::jsonb) is distinct from
       (case when public.hr_worn_signature_of(r.user_id, r.worn_slot) is null then '[]'::jsonb else jsonb_build_array(public.hr_worn_signature_of(r.user_id, r.worn_slot)) end) then
      raise exception 'VERIFY: the section marks %, the fight plays %', v_on, public.hr_worn_signature_of(r.user_id, r.worn_slot); end if;
    v_n := v_n + 1;
  end loop;
  if exists (select 1 from unnest(array['anon', 'authenticated', 'service_role']) g(r) where has_function_privilege(g.r, 'public.hr_trait_pieces_view(uuid,integer)', 'execute')) then
    raise exception 'VERIFY: a client role reaches the section'; end if;
  raise notice 'signature-active: % heroes read', v_n;
end $$;
