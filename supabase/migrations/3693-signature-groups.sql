-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3693-signature-groups.sql — ONE SIGNATURE A GROUP OF SLOTS, AND NO SECOND ONE GOES ON (Tyler, 2026-12-30)
--
-- STATUS: supabase/migration-notes/3693-signature-groups.sql.json (STAGED until the Coordinator applies it).
-- It was 3633 until Salvage (3690) went live first: it stands after that file and edits Salvage's hr_trait_pieces_view. The bodies keep the name
-- 3633-signature-groups.sql in their comments, so the hashes Security read stay the same.
-- ORDER: AFTER the engine that reads a list (signature-rules.js wornSignatureOf) and BEFORE the page that says it. No begin/commit (CLAUDE.md §2).
--   An older engine reads a hero with two groups filled as wearing none, so the way back is this file first, then the engine.
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-480.
-- WHAT. A hero had one working Signature, the first put on. Now each group of equipment slots has one: weapon and off-hand; cape, belt, rings, necklace
--   and earrings; helmet, body, gloves, pants and boots (src/data/signatures.js SIGNATURE_RULES.groups).
--   hr_signature_group            a slot's group; null for a slot no Signature fits.
--   hr_worn_signature_pieces      the Signature pieces a hero wears and which of them work: the first put on in each group.
--   hr_worn_signature_of          what the fight reads: the id, or a list of them (jsonb; its three readers name it in a jsonb_build_object, unchanged).
--   hr_signature_clash            the worn Signature that already fills the group of one going on, or null.
--   hr_apply, hr_hunt_equip       refuse it: `signature_group`, with the slot asked for and the piece in the way. Judged on the worn set after the whole
--                                 press, so one press may take the first off and put the other on.
--   hr_trait_pieces_view          `active` is the same rule's (3632 marked one a hero).
-- A HERO WHO ALREADY WEARS TWO OF A GROUP keeps both on: nothing here moves a piece. A LOADOUT saved so goes on as it was saved (its extra plays nothing),
--   so no saved Loadout is refused; every other door refuses. A landing (hr_hunt_carry_land) was judged at its press, against what was on its way too.
-- EXPLOIT SURFACE: the fight hands a hero up to three effects it wears, each once, from the server's own rows; both checks run under the hero's lock. A refusal
--   rolls the press back. No grant.
-- REVERSIBLE: hr_worn_signature_of as 1071 has it, the three splices out.
-- ════════════════════════════════════════════════════════════════════════

create or replace function public.hr_signature_group(p_equip_slot text) returns text language plpgsql immutable set search_path to 'public', 'pg_catalog' as $f$
begin
  -- (plpgsql, as the next one is: a save reads both many times, and a language sql body is planned again on each: tests/settle-budget.mjs SB-3)
  return case when p_equip_slot in ('weapon', 'shield') then 'weapons'
              when p_equip_slot in ('cape', 'belt', 'ring1', 'ring2', 'necklace', 'earrings') then 'accessories'
              when p_equip_slot in ('helmet', 'body', 'gloves', 'pants', 'boots') then 'armor' end;
end $f$;

create or replace function public.hr_worn_signature_pieces(p_user uuid, p_slot int)
returns table (id uuid, equip_slot text, signature text, worn_at timestamptz, works boolean)
language plpgsql stable security definer set search_path to 'public', 'pg_catalog' as $f$
#variable_conflict use_column
begin
  -- held as its piece is: the base in its equip slot, no escrow (1071)
  return query select p.id, p.worn_equip_slot, p.signature, p.worn_at,
         row_number() over (partition by public.hr_signature_group(p.worn_equip_slot) order by p.worn_at, p.id) = 1
    from public.trait_pieces p
    join public.player_equipment e on e.user_id = p.user_id and e.slot = p.worn_slot and e.equip_slot = p.worn_equip_slot and e.item_id = p.base
   where p.user_id = p_user and p.worn_slot = p_slot and p.escrow is null and p.signature is not null;
end $f$;

do $mig$
begin
  if to_regprocedure('public.hr_worn_signature_of(uuid,integer)') is null then raise exception 'PRECONDITION: the pieces first (1071)'; end if;
  -- (the answer's type changes, so the function is made again; every reader calls it by name inside a plpgsql body)
  if (select p.prorettype from pg_proc p where p.oid = 'public.hr_worn_signature_of(uuid,integer)'::regprocedure) <> 'jsonb'::regtype then
    drop function public.hr_worn_signature_of(uuid, integer); end if;
end $mig$;
create or replace function public.hr_worn_signature_of(p_user uuid, p_slot int) returns jsonb
language plpgsql stable security definer set search_path to 'public', 'pg_catalog' as $f$
declare v jsonb;
begin
  -- SIGNATURE-GROUPS (3633-signature-groups.sql): the Signatures that work on hero (p_user, p_slot) in the order they went on: the id when it is one,
  -- a list when there are more. null while dark or none.
  if not public.hr_flag_on('signatures') then return null; end if;
  select jsonb_agg(w.signature order by w.worn_at, w.id) into v from public.hr_worn_signature_pieces(p_user, p_slot) w where w.works;
  return case when jsonb_array_length(v) = 1 then v->0 else v end;
end $f$;

create or replace function public.hr_signature_clash(p_on jsonb, p_put jsonb) returns jsonb
language sql stable security definer set search_path to 'public', 'pg_catalog' as $f$
  -- p_on: { equip slot: piece id } as worn once the press is done; p_put: those of them this press puts on. The first Signature going on whose group
  -- another one fills, and that one: { equip_slot, group, by: { piece, signature, equip_slot } }. null: none.
  select jsonb_build_object('equip_slot', n.key, 'group', public.hr_signature_group(n.key),
                            'by', jsonb_build_object('piece', o.id, 'signature', o.signature, 'equip_slot', w.key))
    from jsonb_each_text(p_put) n
    join public.trait_pieces x on x.id = n.value::uuid and x.signature is not null
    join jsonb_each_text(p_on) w on w.key <> n.key and public.hr_signature_group(w.key) = public.hr_signature_group(n.key)
    join public.trait_pieces o on o.id = w.value::uuid and o.signature is not null
   where public.hr_flag_on('signatures')
   order by (p_put ? w.key), o.worn_at, n.key, w.key limit 1 $f$;

do $mig$
declare g text; f text;
begin
  foreach f in array array['public.hr_signature_group(text)', 'public.hr_worn_signature_pieces(uuid,integer)', 'public.hr_worn_signature_of(uuid,integer)', 'public.hr_signature_clash(jsonb,jsonb)'] loop
    execute format('revoke all on function %s from public', f);
    foreach g in array array['anon', 'authenticated', 'service_role'] loop execute format('revoke all on function %s from %I', f, g); end loop;
  end loop;
end $mig$;

-- ── THE SPLICES: each function pinned before and after, so another file's change is never overwritten blind ──
do $mig$
declare f record; v_def text; v_md5 text;
begin
  for f in select * from (values
    ('public.hr_apply(uuid,integer,bigint,uuid,jsonb)', '7e92f2a3537dc7f313a58182b042006d', 'c0d97e522403f258e8790102c8430dac',
$o$        perform public.hr_reject('two_handed', jsonb_build_object('equip_slot', 'shield'));
      end if;
$o$,
$n$        perform public.hr_reject('two_handed', jsonb_build_object('equip_slot', 'shield'));
      end if;
      -- SIGNATURE-GROUPS (3633-signature-groups.sql): a Signature this press put on (its worn_at is this transaction's) and another one of its
      -- group still worn. A saved Loadout (hr_hunt_preset_apply) goes on as it was saved.
      if coalesce(p_delta->'journal'->>'intent', '') not like 'hunt_preset_apply:%' then
        declare v_on jsonb; v_put jsonb; v_clash jsonb;
        begin
          select jsonb_object_agg(w.equip_slot, w.id), jsonb_object_agg(w.equip_slot, w.id) filter (where w.worn_at = now() and p_delta->'equip' ? w.equip_slot)
            into v_on, v_put from public.hr_worn_signature_pieces(v_uid, v_slot) w;
          v_clash := case when v_put is not null then public.hr_signature_clash(v_on, v_put) end;
          if v_clash is not null then perform public.hr_reject('signature_group', v_clash); end if;
        end;
      end if;
$n$),
    ('public.hr_hunt_equip(integer,jsonb,uuid)', 'a6b41e260b0053b286cc4d5e3f0f9479', '8cbc6534a4542c8ef655ae9078481b18',
$o$  -- (4) MAX HEALTH AND MANA NEVER FALL$o$,
$n$  -- SIGNATURE-GROUPS (3633-signature-groups.sql): the pieces worn, those on their way, then this press's: no second Signature in a group.
  if v_pcs <> '{}'::jsonb then
    v_v := public.hr_signature_clash(
      ((select coalesce(jsonb_object_agg(w.equip_slot, w.id), '{}'::jsonb) from public.hr_worn_signature_pieces(v_uid, p_slot) w
         where not exists (select 1 from public.hunt_equip_pending p where p.session_id = v_s.id and p.equip_slot = w.equip_slot))
       || (select coalesce(jsonb_object_agg(p.equip_slot, p.piece_id), '{}'::jsonb) from public.hunt_equip_pending p where p.session_id = v_s.id and p.piece_id is not null)
       - array(select jsonb_object_keys(v_ops))) || v_pcs, v_pcs);
    if v_v is not null then
      return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'signature_group') || v_v); end if;
  end if;
  -- (4) MAX HEALTH AND MANA NEVER FALL$n$),
    ('public.hr_trait_pieces_view(uuid,integer)', '8a868a4b9e4ab4077ae14cc273657355', '6f81fecb94031e670dacfc63da994ef0',
$o$        /* SIGNATURE-ACTIVE (3632-signature-active.sql): the one of this hero's Signatures that works, hr_worn_signature_of's own pick */
        || case when p.signature is null then '{}'::jsonb else jsonb_build_object('active', public.hr_flag_on('signatures') and p.id is not distinct from (
             select q.id from public.trait_pieces q
               join public.player_equipment e on e.user_id = q.user_id and e.slot = q.worn_slot and e.equip_slot = q.worn_equip_slot and e.item_id = q.base
              where q.user_id = p.user_id and q.worn_slot = p.worn_slot and q.escrow is null and q.signature is not null
              order by q.worn_at, q.id limit 1)) end end,$o$,
$n$        /* SIGNATURE-ACTIVE (3632-signature-active.sql), SIGNATURE-GROUPS (3633-signature-groups.sql): does this worn Signature work, the fight's own rule */
        || case when p.signature is null then '{}'::jsonb else jsonb_build_object('active', public.hr_flag_on('signatures')
             and exists (select 1 from public.hr_worn_signature_pieces(p.user_id, p.worn_slot) w where w.id = p.id and w.works)) end end,$n$)
  ) q(sig, pre, post, was, now) loop
    select replace(pg_get_functiondef(p.oid), chr(13), ''), md5(replace(p.prosrc, chr(13), '')) into v_def, v_md5 from pg_proc p where p.oid = f.sig::regprocedure;
    continue when v_md5 = f.post;   -- a second apply changes nothing
    if v_md5 is distinct from f.pre then raise exception 'SIGNATURE-GROUPS: % is not the body this file edits (md5 %); re-derive', f.sig, v_md5; end if;
    if length(v_def) - length(replace(v_def, f.was, '')) <> length(f.was) then raise exception 'SIGNATURE-GROUPS: % does not hold the text once', f.sig; end if;
    execute replace(v_def, f.was, f.now);
    select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = f.sig::regprocedure;
    if v_md5 is distinct from f.post then raise exception 'SIGNATURE-GROUPS: % came out as %, not the body reviewed', f.sig, v_md5; end if;
  end loop;
end $mig$;

-- ── SELF-CHECK (CLAUDE.md §4), EXECUTED, every fixture rolled back ──
-- One hero wears a Signature on the body and one on the off-hand. (a) both work, in the order they went on; (b) one for the feet is refused and names the
-- body's, and nothing moved; (c) the body's off and the feet's on in one press goes through; (d) a Loadout saved with two of the armor goes on, the first works,
-- the other is marked as not working; (e) no client role reaches the helpers.
do $chk$
declare
  v_u constant uuid := '000000c0-0000-4000-a000-000000363301'; v jsonb; v_a uuid; v_b uuid; v_c uuid;
begin
  begin
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    insert into auth.users (id) values (v_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (v_u, 'signature-groups probe') on conflict (user_id) do nothing;
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'signature-groups: hr_create_character refused: %', v - 'envelope'; end if;
    update public.hr_flags set enabled = true where key in ('trait_pieces', 'signatures');
    delete from public.player_equipment where user_id = v_u and slot = 0;
    insert into public.player_equipment (user_id, slot, equip_slot, item_id) values (v_u, 0, 'body', 'bronze_platebody'), (v_u, 0, 'shield', 'bronze_shield');
    insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, signature, hunt_id, step, depth, instance_id, kill_unit, at_ms, worn_slot, worn_equip_slot, worn_at)
      values (v_u, 0, 'bronze_platebody', 'body', 10, 'signature', '[]'::jsonb, 'gatekeepers_plate', 'muster_barrows', 1, 1, gen_random_uuid(), 1, 1, 0, 'body', now() - interval '2 hours') returning id into v_a;
    insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, signature, hunt_id, step, depth, instance_id, kill_unit, at_ms, worn_slot, worn_equip_slot, worn_at)
      values (v_u, 0, 'bronze_shield', 'shield', 10, 'signature', '[]'::jsonb, 'bannermans_pavise', 'muster_barrows', 1, 1, gen_random_uuid(), 1, 1, 0, 'shield', now() - interval '3 hours') returning id into v_b;
    insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, signature, hunt_id, step, depth, instance_id, kill_unit, at_ms)
      values (v_u, 0, 'bronze_boots', 'boots', 10, 'signature', '[]'::jsonb, 'slake_waders', 'muster_barrows', 1, 1, gen_random_uuid(), 1, 1) returning id into v_c;
    if public.hr_worn_signature_of(v_u, 0) is distinct from '["bannermans_pavise", "gatekeepers_plate"]'::jsonb then
      raise exception 'signature-groups (a): the fight reads %', public.hr_worn_signature_of(v_u, 0); end if;
    v := public.hr_apply(v_u, 0, (select version from public.player_state where user_id = v_u and slot = 0), gen_random_uuid(),
           jsonb_build_object('equip', jsonb_build_object('boots', jsonb_build_object('piece', v_c)), 'journal', jsonb_build_object('kind', 'equip', 'intent', 'probe')));
    if v->>'error' is distinct from 'signature_group' or v::text not like '%' || v_a || '%' or (select worn_slot from public.trait_pieces where id = v_c) is not null then
      raise exception 'signature-groups (b): the feet''s read %', left(v::text, 300); end if;
    insert into public.player_hunt_presets (user_id, slot, preset, name, action_set, gear, pieces)
      values (v_u, 0, 1, 'Two', 0, '{"body":"bronze_platebody","shield":"bronze_shield","boots":"bronze_boots"}', jsonb_build_object('body', v_a, 'shield', v_b, 'boots', v_c))
      on conflict (user_id, slot, preset) do update set gear = excluded.gear, pieces = excluded.pieces;
    v := public.hr_hunt_preset_apply(0, 1, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' or public.hr_worn_signature_of(v_u, 0) is distinct from '["bannermans_pavise", "gatekeepers_plate"]'::jsonb
       or (select x->'worn'->'active' from jsonb_array_elements(public.hr_trait_pieces_view(v_u, 0)->'pieces') x where x->>'id' = v_c::text) is distinct from 'false'::jsonb then
      raise exception 'signature-groups (d): the Loadout read %, the fight %', left(v::text, 300), public.hr_worn_signature_of(v_u, 0); end if;
    update public.trait_pieces set worn_slot = null, worn_equip_slot = null, worn_at = null where id = v_c;
    delete from public.player_equipment where user_id = v_u and slot = 0 and equip_slot = 'boots';
    v := public.hr_apply(v_u, 0, (select version from public.player_state where user_id = v_u and slot = 0), gen_random_uuid(),
           jsonb_build_object('equip', jsonb_build_object('body', null, 'boots', jsonb_build_object('piece', v_c)), 'journal', jsonb_build_object('kind', 'equip', 'intent', 'probe')));
    if coalesce(v->>'ok', '') <> 'true' or public.hr_worn_signature_of(v_u, 0) is distinct from '["bannermans_pavise", "slake_waders"]'::jsonb then
      raise exception 'signature-groups (c): the swap read %, the fight %', left(v::text, 300), public.hr_worn_signature_of(v_u, 0); end if;
    raise exception 'SIGNATURE-GROUPS-PROBE-ROLLBACK';
  exception when raise_exception then
    if sqlerrm <> 'SIGNATURE-GROUPS-PROBE-ROLLBACK' then raise; end if;
  end;
  if exists (select 1 from unnest(array['anon', 'authenticated', 'service_role']) g(r), unnest(array['public.hr_worn_signature_pieces(uuid,integer)', 'public.hr_worn_signature_of(uuid,integer)',
       'public.hr_signature_clash(jsonb,jsonb)', 'public.hr_signature_group(text)']) f(s) where has_function_privilege(g.r, f.s, 'execute')) then
    raise exception 'signature-groups (e): a client role reaches a helper'; end if;
end $chk$;
