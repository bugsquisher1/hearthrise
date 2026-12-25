-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2970-gift-looks.sql — A GIFT LOOK IS EVERY HERO'S OF AN ACCOUNT MADE BEFORE ITS DAY, FOR GOOD (Christmas outfits, 2026-12-25).
--
-- STATUS: supabase/migration-notes/2970-gift-looks.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 1263-crowns-book.sql (the hr_outfit_owned body it restates, pinned) and BEFORE 2971-gift-outfits-catalogue.generated.sql, whose rows it
--   gates: under the older body a gift row would be every account's, new ones too. One transaction by the apply tool; never begin/commit here.
--   EDGE: none. CLIENT: after both files (an older client does not know the ids and lists nothing).
--
-- WHY: owner 2026-12-25, "give everyone a Free Christmas skin". No claim: nothing to press, nothing to miss, and no new client verb.
-- WHAT: hr_outfits.gift_before (null on every other row), and hr_outfit_owned + one arm: a row with it is owned when the ACCOUNT was made before
--   that instant (auth.users.created_at, the auth server's own column, never a client value). The account's age never changes, so the look stays owned
--   after the day passes; an account made on or after it never owns one. No date read: not owned.
-- NO PLAYER ROW MOVES. EXPLOIT SURFACE: cosmetic only. No verb, grant, table or section; hr_outfit_owned stays owner-only. A second account made in
--   time owns the looks too, as every account does; they never trade and move no number.
-- COST: one auth.users primary-key read a call, only while a gift row exists. ROLLBACK: re-apply 1263's hr_outfit_owned after deleting the gift rows.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PIN ─────────────────────────────────────────────
do $mig$
declare v_src text; v_md5 text;
begin
  if to_regclass('public.account_looks') is null or to_regclass('public.hr_faction_company_claims') is null then
    raise exception 'PRECONDITION: apply 1068-faction-company.sql and 1263-crowns-book.sql first'; end if;
  select prosrc, md5(replace(prosrc, chr(13), '')) into v_src, v_md5 from pg_proc where oid = 'public.hr_outfit_owned(uuid,integer)'::regprocedure;
  if v_md5 <> 'ba159ebb662c705f375b29a56408551f' and strpos(v_src, 'GIFT-LOOKS (2970-gift-looks.sql)') = 0 then
    raise exception 'PIN: hr_outfit_owned is neither 1263-crowns-book.sql''s image nor this file''s (md5 %): re-derive the restatement', v_md5; end if;
end $mig$;

-- ── §1 THE DAY A GIFT ENDS ───────────────────────────────────────────────────
alter table public.hr_outfits add column if not exists gift_before timestamptz;
alter table public.hr_outfits drop constraint if exists hr_outfits_gift_shape;
alter table public.hr_outfits add constraint hr_outfits_gift_shape check (gift_before is null or (not premium and bundle is null and pieces is null));
comment on column public.hr_outfits.gift_before is
  'tools/gen-outfits.mjs (src/data/outfits.js gift): owned, for good, by every hero of an account made before this instant and by no other; null = no gift.';

-- ── §2 WHO OWNS AN OUTFIT: 1263-crowns-book.sql's body + the gift arm ────────
create or replace function public.hr_outfit_owned(p_user uuid, p_slot integer)
 returns text[]
 language plpgsql
 stable
 set search_path = public, pg_catalog
as $plc$
-- SWEEPS-COAT (2027-04-30-sweeps-coat.sql): a bundle outfit is the hero's only once it used the bundle. plpgsql, planned once a backend
-- (2027-02-10-settle-plan-cache.generated.sql's reason).
-- FACTION-OUTFIT-PATH (2027-05-19-faction-outfit-path.sql): a faction look is the hero's while it holds every piece the look names.
-- FACTION-COMPANY (1068-faction-company.sql): the pieces are the COMPANY's, so one claim dresses every hero of the account.
-- CROWNS-BOOK (1263-crowns-book.sql): a look the ACCOUNT bought for Crowns (account_looks) is every one of its heroes', for good.
-- GIFT-LOOKS (2970-gift-looks.sql): a gift look is every hero's of an account made before its day, for good, and no other account's.
#variable_conflict use_column
declare
  v_held text[];
  v_kept text[];
  v_made timestamptz;
begin
  -- THE COMPANY'S CLAIMS, read once (the primary key's prefix): never taken back, so a swap keeps every look they own
  select coalesce(array_agg(c.piece_id), '{}') into v_held
    from public.hr_faction_company_claims c where c.user_id = p_user;
  -- THE ACCOUNT'S KEPT LOOKS, read once (the primary key's prefix): bought for Crowns, never taken back, every slot's
  select coalesce(array_agg(a.look), '{}') into v_kept
    from public.account_looks a where a.user_id = p_user;
  -- THE DAY THE ACCOUNT WAS MADE, the auth server's own; none read owns no gift
  if exists (select 1 from public.hr_outfits g where g.gift_before is not null) then
    select (to_jsonb(u)->>'created_at')::timestamptz into v_made from auth.users u where u.id = p_user;
  end if;
  return (select coalesce(array_agg(o.outfit_id order by o.sort), '{}')
            from public.hr_outfits o
           where o.outfit_id = any (v_kept)
              or case when o.gift_before is not null
                      then coalesce(v_made < o.gift_before, false)
                      when o.bundle is not null
                      then exists (select 1 from public.player_cosmetics c
                                    where c.user_id = p_user and c.slot = p_slot and c.kind = 'outfit' and c.code = o.outfit_id)
                      when o.pieces is not null
                      then o.pieces <@ v_held
                      else not o.premium or public.hr_premium_active(p_user, p_slot, now()) end);
end
$plc$;
do $mig$
declare v_role text;
begin
  revoke all on function public.hr_outfit_owned(uuid, integer) from public, anon, authenticated, service_role;
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function public.hr_outfit_owned(uuid, integer) from %I', v_role); end if;
  end loop;
end $mig$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, the probe rolled back by a sentinel ──
-- (a) THE SURFACE: no client and no engine role runs the reader; the hygiene detector quiet.
-- (b) A PROBE GIFT LOOK: an account made before its day owns it on two slots, and still does once the day has passed; one made at the very instant,
--     one made after it and an account with no date own nothing; every other look is owned as before. (A database whose auth.users has no created_at,
--     the replay's, plays only the no-date case; tests/gift-looks-db.mjs plays the rest there.)
-- (c) A gift row that is also Premium, a bundle's or a faction's is refused by the table.
do $chk$
declare
  c_day constant timestamptz := '2020-06-01 00:00:00+00';
  c_a constant uuid := '000000c0-0000-4000-a000-0000a2297001'; c_b constant uuid := '000000c0-0000-4000-a000-0000a2297002';
  c_c constant uuid := '000000c0-0000-4000-a000-0000a2297003';
  v_role text; v_before text[]; v_dated boolean;
begin
  foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) and has_function_privilege(v_role, 'public.hr_outfit_owned(uuid,integer)', 'execute') then
      raise exception '2970 §4(a): % can execute hr_outfit_owned', v_role; end if;
  end loop;
  perform public.hr_assert_grant_hygiene(true);
  v_dated := exists (select 1 from information_schema.columns where table_schema = 'auth' and table_name = 'users' and column_name = 'created_at');
  begin
    insert into auth.users (id) values (c_a), (c_b), (c_c);
    v_before := public.hr_outfit_owned(c_a, 0);
    insert into public.hr_outfits (outfit_id, premium, regions, sort, gift_before) values ('zz_gift_probe', false, '{}', 9999, c_day);
    if v_dated then
      execute 'update auth.users set created_at = $2 where id = $1' using c_a, c_day - interval '1 second';
      execute 'update auth.users set created_at = $2 where id = $1' using c_b, c_day;
      execute 'update auth.users set created_at = null where id = $1' using c_c;
      if public.hr_outfit_owned(c_a, 0) is distinct from v_before || 'zz_gift_probe'::text or not 'zz_gift_probe' = any (public.hr_outfit_owned(c_a, 3)) then
        raise exception '2970 §4(b): an account made in time does not own the gift on every slot: %', public.hr_outfit_owned(c_a, 0); end if;
      if 'zz_gift_probe' = any (public.hr_outfit_owned(c_b, 0)) then raise exception '2970 §4(b): an account made as the day ended owns the gift'; end if;
    end if;
    if 'zz_gift_probe' = any (public.hr_outfit_owned(c_c, 0)) or 'zz_gift_probe' = any (public.hr_outfit_owned(gen_random_uuid(), 0)) then
      raise exception '2970 §4(b): an account with no date owns the gift'; end if;
    begin
      update public.hr_outfits set premium = true where outfit_id = 'zz_gift_probe';
      raise exception '2970 §4(c): a gift look took Premium';
    exception when check_violation then null; end;
    raise exception using errcode = 'HRG99', message = '2970 §4: probe rolled back';
  exception when sqlstate 'HRG99' then null;
  end;
  if exists (select 1 from auth.users where id in (c_a, c_b, c_c)) or exists (select 1 from public.hr_outfits where outfit_id = 'zz_gift_probe') then
    raise exception '2970 §4: LEAKED a probe row'; end if;
  raise notice '2970-gift-looks: a gift look is every hero''s of an account made in time; all green';
end $chk$;
