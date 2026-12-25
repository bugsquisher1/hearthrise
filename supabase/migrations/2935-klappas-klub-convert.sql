-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2935-klappas-klub-convert.sql — EVERY PLAIN KLAPPA'S KLUB BECOMES THE SIGNATURE (claude/project-thread-j8kh6k, 2026-12-24;
--   Tyler the same day; 13-security-list.md S-375).
--
-- STATUS: supabase/migration-notes/2935-klappas-klub-convert.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 2830, after the hr-accrue deploy that stops dropping the plain one and after 2934, whose kill bounds no longer allow it, so
--   none is left behind. ONCE is enough. Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- WHAT. The Klub was a plain weapon of the Thicket until this release and is a Signature from it, so a player who has one keeps it as that:
--   each in a bag or in Storage becomes one Signature piece where it lies, and one in a hero's hand stays in that hand. A hero plays the first
--   Signature it put on, so a Signature worn before this one still plays (worn_at is now). Counted live on 2026-12-24: none existed anywhere.
-- NOT TOUCHED: one listed on the Market, whose listing is an agreed sale. It comes back plain if it does not sell; running this file again takes it.
-- JOURNAL: one player_ledger row a stack, kind admin, intent klub_signature, qty the count taken.
-- IDEMPOTENT: it converts what is plain now, so a second run finds nothing. EXPLOIT SURFACE: none: no function is left behind, no client path.
-- REVERSIBLE: the ledger rows name each hero, place and count.
-- ════════════════════════════════════════════════════════════════════════

do $mig$
begin
  if not exists (select 1 from public.hr_signature_drops d where d.signature_id = 'klappas_club' and d.base = 'klappas_club' and d.hunt_id = 'meadowbrook_thicket') then
    raise exception 'PRECONDITION: the Klub''s Signature row first (2831-klappas-klub-signature-drops-catalogue.generated.sql)'; end if;
end $mig$;

-- ── §1 THE MOVE (a session function: gone with the session) ──────────────────
create or replace function pg_temp.klub_to_signature()
returns int language plpgsql set search_path = public, pg_catalog as $fn$
declare c_id constant text := 'klappas_club'; r record; v_il int; v_n int := 0; v_ms bigint := floor(extract(epoch from now()) * 1000)::bigint;
begin
  select d.item_level into v_il from public.hr_signature_drops d where d.signature_id = c_id;
  for r in select i.user_id, i.slot, i.qty, 'bag' as place, false as stored from public.player_inventory i where i.item_id = c_id
           union all select b.user_id, 0, b.qty, 'storage', true from public.account_bank b where b.item_id = c_id
           -- a worn Klub that already is the Signature has its piece on that slot
           union all select e.user_id, e.slot, 1, 'worn', false from public.player_equipment e where e.item_id = c_id and e.equip_slot = 'weapon'
                       and not exists (select 1 from public.trait_pieces p where p.user_id = e.user_id and p.worn_slot = e.slot and p.worn_equip_slot = 'weapon')
           order by 1, 2, 4 loop
    insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, signature, hunt_id, step, depth, instance_id, kill_unit, at_ms, stored,
                                     worn_slot, worn_equip_slot, worn_at)
      select r.user_id, r.slot, c_id, 'weapon', v_il, 'signature', '[]'::jsonb, c_id, 'meadowbrook_thicket', 0, 1, gen_random_uuid(), k, v_ms, r.stored,
             case when r.place = 'worn' then r.slot end, case when r.place = 'worn' then 'weapon' end, case when r.place = 'worn' then now() end
        from generate_series(1, r.qty) k;
    if r.place = 'bag' then delete from public.player_inventory where user_id = r.user_id and slot = r.slot and item_id = c_id;
    elsif r.place = 'storage' then delete from public.account_bank where user_id = r.user_id and item_id = c_id; end if;
    insert into public.player_ledger (user_id, slot, kind, intent, item_id, qty, meta)
      values (r.user_id, r.slot, 'admin', 'klub_signature', c_id, case when r.place = 'worn' then 0 else -r.qty end, jsonb_build_object('reason', 'klub_signature', 'place', r.place, 'count', r.qty));
    -- the hero's next answer is a newer one, so its screen takes the change
    update public.player_state set version = version + 1 where user_id = r.user_id and (r.place = 'storage' or slot = r.slot);
    v_n := v_n + r.qty::int;
  end loop;
  return v_n;
end $fn$;

do $mig$
declare v_n int;
begin
  v_n := pg_temp.klub_to_signature();
  raise notice 'klappas-klub-convert: % plain Klub(s) became the Signature; % still listed on the Market', v_n,
    (select coalesce(sum(m.qty), 0) from public.market_listings m where m.item_id = 'klappas_club');
end $mig$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- (a) none plain is left. (b) two in a bag, one in Storage and one in hand become four Signatures, each where it was, once; a second run takes none.
do $$
declare v_u constant uuid := '000000c0-0000-4000-a000-000007142834'; v_n int;
begin
  if exists (select 1 from public.player_inventory where item_id = 'klappas_club') or exists (select 1 from public.account_bank where item_id = 'klappas_club') then
    raise exception 'VERIFY(a): a plain Klub is left'; end if;
  begin
    insert into auth.users (id) values (v_u);
    insert into public.player_state (user_id, slot) values (v_u, 0), (v_u, 1);
    insert into public.player_inventory (user_id, slot, item_id, qty) values (v_u, 1, 'klappas_club', 2);
    insert into public.account_bank (user_id, item_id, qty) values (v_u, 'klappas_club', 1);
    insert into public.player_equipment (user_id, slot, equip_slot, item_id) values (v_u, 0, 'weapon', 'klappas_club');
    v_n := pg_temp.klub_to_signature();
    if v_n <> 4 or (select count(*) from public.trait_pieces p where p.user_id = v_u and p.signature = 'klappas_club' and p.base = 'klappas_club' and p.rarity = 'signature') <> 4
       or (select count(*) from public.trait_pieces p where p.user_id = v_u and p.stored) <> 1
       or (select count(*) from public.trait_pieces p where p.user_id = v_u and p.worn_slot = 0 and p.worn_equip_slot = 'weapon') <> 1 then
      raise exception 'VERIFY(b): % came out', v_n; end if;
    if public.hr_worn_signature_of(v_u, 0) is distinct from 'klappas_club' then raise exception 'VERIFY(b): the Klub in hand does not play (%)', public.hr_worn_signature_of(v_u, 0); end if;
    if exists (select 1 from public.player_inventory where user_id = v_u and item_id = 'klappas_club') or exists (select 1 from public.account_bank where user_id = v_u and item_id = 'klappas_club')
       or not exists (select 1 from public.player_equipment where user_id = v_u and slot = 0 and equip_slot = 'weapon' and item_id = 'klappas_club') then
      raise exception 'VERIFY(b): a plain one stayed, or the hand is empty'; end if;
    if (select count(*) from public.player_ledger l where l.user_id = v_u and l.intent = 'klub_signature') <> 3 then raise exception 'VERIFY(b): the ledger does not say it'; end if;
    if pg_temp.klub_to_signature() <> 0 then raise exception 'VERIFY(b): a second run made more'; end if;
    raise exception using errcode = 'HRP08', message = 'probe done';
  exception when sqlstate 'HRP08' then null;
  end;
  if exists (select 1 from auth.users where id = v_u) then raise exception 'VERIFY(b): a probe row leaked'; end if;
  raise notice 'klappas-klub-convert: the bag, Storage, hand and second run all green';
end $$;
