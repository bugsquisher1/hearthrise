-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2970-gift-looks.sql — ONE CHRISTMAS LOOK AN ACCOUNT, ITS OWN PICK, FOR GOOD (2026-12-25).
--
-- STATUS: supabase/migration-notes/2970-gift-looks.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 1263-crowns-book.sql (the hr_outfit_owned body it restates, pinned), 1322-account-privacy.sql (the account map) and BEFORE
--   2971-gift-outfits-catalogue.generated.sql, whose rows it gates: under the older body a gift row would be every account's. One transaction by
--   the apply tool; never begin/commit here. EDGE: none. CLIENT: after both files (an older client lists nothing and sends no pick).
--
-- WHY: owner 2026-12-25, "Let's have every account choose 1 skin not give them all 3", "exclusive to only them and permanent on their account".
-- WHAT:
--   hr_outfits.gift_before        null on every other row; a gift look is offered to an account made before that instant (auth.users.created_at,
--                                 the auth server's own column, never a client value). A gift row is never Premium's, a bundle's or a faction's.
--   account_gift_look             NEW. The account's one pick: its PRIMARY KEY IS THE ACCOUNT, so a second one cannot exist. Never updated or
--                                 deleted by any verb; goes only with the account. No client reads or writes it.
--   hr_gift_looks_open(user)      the looks this account may still pick: none once it picked, none for an account made too late or with no date.
--   hr_gift_look_pick(slot, look) THE ONE NEW CLIENT VERB. Free. Answers with the hero's envelope (rule 11).
--   hr_outfit_owned               RESTATED: a gift look is owned by the account that picked it and BY NOTHING ELSE (not Crowns, not Premium).
--   hr_outfit_view                RESTATED: + `gifts`, the looks still to pick (the `outfit` section), [] when there is nothing to pick.
--
-- TWO TABS, A DOUBLE PRESS: the insert is `on conflict do nothing` on the primary key, so the second press waits for the first one's commit and
--   writes nothing. The same look again answers ok (it is the account's), another look is refused gift_taken. No key to forge or replay.
-- EXPLOIT SURFACE: cosmetic only, nothing trades and no number moves. The account is auth.uid(); the look is checked against the server's rows.
--   A second account made in time gets its own pick, as every account does. A pick does not end with its day: a late sign-in still picks.
-- COST: one primary-key read a hr_outfit_owned call; a hero's envelope reads the pick, and auth.users once only while a pick is open.
-- ROLLBACK: delete the gift rows, re-apply 1263's hr_outfit_owned and 2026-11-02's hr_outfit_view, revoke the verb. Keep account_gift_look.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PINS ────────────────────────────────────────────
do $mig$
declare v_src text; v_md5 text;
begin
  if to_regclass('public.account_looks') is null or to_regclass('public.hr_faction_company_claims') is null or to_regclass('public.hr_account_data_map') is null then
    raise exception 'PRECONDITION: apply 1068-faction-company.sql, 1263-crowns-book.sql and 1322-account-privacy.sql first'; end if;
  select prosrc, md5(replace(prosrc, chr(13), '')) into v_src, v_md5 from pg_proc where oid = 'public.hr_outfit_owned(uuid,integer)'::regprocedure;
  if v_md5 <> 'ba159ebb662c705f375b29a56408551f' and strpos(v_src, 'GIFT-LOOKS (2970-gift-looks.sql)') = 0 then
    raise exception 'PIN: hr_outfit_owned is neither 1263-crowns-book.sql''s image nor this file''s (md5 %): re-derive the restatement', v_md5; end if;
  select prosrc, md5(replace(prosrc, chr(13), '')) into v_src, v_md5 from pg_proc where oid = 'public.hr_outfit_view(uuid,integer)'::regprocedure;
  if v_md5 <> 'c92ef4b515358e21ddecea39927c35d1' and strpos(v_src, 'GIFT-LOOKS (2970-gift-looks.sql)') = 0 then
    raise exception 'PIN: hr_outfit_view is neither 2026-11-02-hero-creation.sql''s image nor this file''s (md5 %): re-derive the restatement', v_md5; end if;
end $mig$;

-- ── §1 THE DAY A GIFT IS FOR, AND THE ACCOUNT'S ONE PICK ─────────────────────
alter table public.hr_outfits add column if not exists gift_before timestamptz;
alter table public.hr_outfits drop constraint if exists hr_outfits_gift_shape;
alter table public.hr_outfits add constraint hr_outfits_gift_shape check (gift_before is null or (not premium and bundle is null and pieces is null));
comment on column public.hr_outfits.gift_before is
  'tools/gen-outfits.mjs (src/data/outfits.js gift): an account made before this instant may pick this look as its one gift (hr_gift_look_pick), and owns it no other way; null = no gift.';

create table if not exists public.account_gift_look (
  user_id   uuid primary key references auth.users (id) on delete cascade,
  look      text not null check (look ~ '^[a-z0-9_]{1,32}$'),
  slot      smallint not null check (slot between 0 and 5),
  picked_at timestamptz not null default now()
);
comment on table public.account_gift_look is
  '2970-gift-looks.sql: the one Christmas look an account picked, every hero''s, for good. One row an account (the primary key). Written only by hr_gift_look_pick; never updated.';
alter table public.account_gift_look enable row level security;
revoke all on public.account_gift_look from public, anon, authenticated, service_role;
insert into public.hr_account_data_map (tbl, col, purge, export, also, redact, why) values
  ('account_gift_look', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.')
  on conflict (tbl, col) do update set purge = excluded.purge, export = excluded.export, also = excluded.also, redact = excluded.redact, why = excluded.why;

-- ── §2 WHAT AN ACCOUNT MAY STILL PICK ────────────────────────────────────────
create or replace function public.hr_gift_looks_open(p_user uuid)
returns text[] language plpgsql stable set search_path = public, pg_catalog as $fn$
declare v_made timestamptz;
begin
  -- picked already: the account's row is the end of it, before anything else is read
  if exists (select 1 from public.account_gift_look a where a.user_id = p_user)
     or not exists (select 1 from public.hr_outfits o where o.gift_before is not null) then return '{}'; end if;
  -- the day the account was made, the auth server's own; none read is offered nothing
  select (to_jsonb(u)->>'created_at')::timestamptz into v_made from auth.users u where u.id = p_user;
  return (select coalesce(array_agg(o.outfit_id order by o.sort), '{}') from public.hr_outfits o where v_made < o.gift_before);
end $fn$;

-- ── §3 WHO OWNS AN OUTFIT: 1263-crowns-book.sql's body + the pick ────────────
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
-- GIFT-LOOKS (2970-gift-looks.sql): a gift look is every hero's of the ACCOUNT that picked it, for good, and is had no other way.
#variable_conflict use_column
declare
  v_held text[];
  v_kept text[];
  v_gift text;
begin
  -- THE COMPANY'S CLAIMS, read once (the primary key's prefix): never taken back, so a swap keeps every look they own
  select coalesce(array_agg(c.piece_id), '{}') into v_held
    from public.hr_faction_company_claims c where c.user_id = p_user;
  -- THE ACCOUNT'S KEPT LOOKS, read once (the primary key's prefix): bought for Crowns, never taken back, every slot's
  select coalesce(array_agg(a.look), '{}') into v_kept
    from public.account_looks a where a.user_id = p_user;
  -- THE ACCOUNT'S ONE PICK (the primary key), or none
  select a.look into v_gift from public.account_gift_look a where a.user_id = p_user;
  return (select coalesce(array_agg(o.outfit_id order by o.sort), '{}')
            from public.hr_outfits o
           where case when o.gift_before is not null
                      then o.outfit_id = coalesce(v_gift, '')
                      when o.outfit_id = any (v_kept)
                      then true
                      when o.bundle is not null
                      then exists (select 1 from public.player_cosmetics c
                                    where c.user_id = p_user and c.slot = p_slot and c.kind = 'outfit' and c.code = o.outfit_id)
                      when o.pieces is not null
                      then o.pieces <@ v_held
                      else not o.premium or public.hr_premium_active(p_user, p_slot, now()) end);
end
$plc$;

-- ── §4 THE `outfit` SECTION: 2026-11-02-hero-creation.sql's body + `gifts` ───
create or replace function public.hr_outfit_view(p_user uuid, p_slot int)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $$
declare v_owned text[] := public.hr_outfit_owned(p_user, p_slot); v_po public.player_outfits%rowtype;
begin
  select * into v_po from public.player_outfits where user_id = p_user and slot = p_slot;
  if v_po.outfit_id is not null and not (v_po.outfit_id = any (v_owned)) then v_po.outfit_id := null; end if;
  return jsonb_build_object(
    'worn', v_po.outfit_id,
    'colors', case when v_po.outfit_id is null then '{}'::jsonb else coalesce(v_po.colors, '{}'::jsonb) end,
    'owned', to_jsonb(v_owned),
    -- the standard hero's colours (2026-11-02-hero-creation.sql), {} until chosen
    'base', coalesce(v_po.base_colors, '{}'::jsonb),
    -- GIFT-LOOKS (2970-gift-looks.sql): the looks this account may still pick one of, [] once it did
    'gifts', to_jsonb(public.hr_gift_looks_open(p_user)));
end $$;

-- ── §5 THE PICK ──────────────────────────────────────────────────────────────
create or replace function public.hr_gift_look_pick(p_slot int, p_look text)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_verb constant text := 'gift_look_pick';
  v_uid  uuid := auth.uid();
  v_had  text;
begin
  -- GIFT-LOOK-PICK (2970-gift-looks.sql): one press, one of the gift looks, the account's for good.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_look is null or p_look !~ '^[a-z0-9_]{1,32}$' then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_outfit')); end if;
  if not public.hr_rpc_gate('outfit') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  if not exists (select 1 from public.hr_outfits o where o.outfit_id = p_look and o.gift_before is not null) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_outfit')); end if;
  -- THE ONE WRITE: only a look still open to this account, and only its first row (a second tab waits here for the first one's commit)
  insert into public.account_gift_look (user_id, look, slot)
  select v_uid, p_look, p_slot where p_look = any (public.hr_gift_looks_open(v_uid))
  on conflict (user_id) do nothing;
  if not found then
    select a.look into v_had from public.account_gift_look a where a.user_id = v_uid;
    if v_had is null then
      return public.hr_note_rejection(c_verb, p_slot, public.hr_state_of(v_uid, p_slot) || jsonb_build_object('ok', false, 'error', 'gift_closed')); end if;
    if v_had <> p_look then
      return public.hr_note_rejection(c_verb, p_slot, public.hr_state_of(v_uid, p_slot) || jsonb_build_object('ok', false, 'error', 'gift_taken')); end if;
  end if;
  -- rule 11 (CLAUDE.md §6): the hero as the pick left it
  return public.hr_state_of(v_uid, p_slot);
end $fn$;

-- ── §6 THE GRANTS, STATED ────────────────────────────────────────────────────
do $mig$
declare v_sig text; v_role text;
begin
  foreach v_sig in array array['public.hr_outfit_owned(uuid,integer)', 'public.hr_outfit_view(uuid,integer)', 'public.hr_gift_looks_open(uuid)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
  revoke all on function public.hr_gift_look_pick(integer, text) from public, anon, service_role;
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then
      execute format('revoke all on function public.hr_gift_look_pick(integer, text) from %I', v_role);
      execute format('revoke all on public.account_gift_look from %I', v_role); end if;
  end loop;
  grant execute on function public.hr_gift_look_pick(integer, text) to authenticated;
end $mig$;
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_gift_look_pick', 'p_slot integer, p_look text', 'authenticated',
   'added 2970-gift-looks.sql: the account picks its ONE Christmas look, free and for good (primary key = the account); refuses gift_taken, gift_closed (account made too late), unknown_outfit; cosmetic, credits nothing')
  on conflict (proname, identity_args, grantee) do update set note = excluded.note;

-- ── §7 SELF-CHECK (CLAUDE.md §4), EXECUTED, the probe rolled back by a sentinel ──
-- (a) THE SURFACE: the pick is the signed-in client's alone, SECURITY DEFINER with a pinned search_path; the readers and the table are nobody's;
--     the hygiene detector and the account map are quiet.
-- (b) THE PICK (the gift rows are probes): an account made in time is offered both, owns neither, picks one, owns that one on two slots and is
--     offered nothing; the same press again answers ok and moves nothing; the other look is gift_taken; a look that is no gift is unknown_outfit.
--     Its day passes and it still owns it. (A database whose auth.users has no created_at, the replay's, plays the no-date case only;
--     tests/gift-looks-db.mjs plays the rest there.)
-- (c) TOO LATE: an account made at the very instant and one with no date are offered nothing and refused gift_closed, and no row is written.
-- (d) NEVER SOLD: a gift row that is also Premium's is refused by the table (one bought for Crowns is not owned: tests/gift-looks-db.mjs GL-ONLY).
do $chk$
declare
  c_day constant timestamptz := '2020-06-01 00:00:00+00';
  c_a constant uuid := '000000c0-0000-4000-a000-0000a2297001'; c_b constant uuid := '000000c0-0000-4000-a000-0000a2297002';
  c_verb constant text := 'public.hr_gift_look_pick(integer,text)';
  v jsonb; v_sig text; v_role text; v_before text[]; v_dated boolean;
begin
  -- (a)
  foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
    continue when not exists (select 1 from pg_roles where rolname = v_role);
    foreach v_sig in array array['public.hr_outfit_owned(uuid,integer)', 'public.hr_outfit_view(uuid,integer)', 'public.hr_gift_looks_open(uuid)'] loop
      if has_function_privilege(v_role, v_sig, 'execute') then raise exception '2970 §7(a): % can execute %', v_role, v_sig; end if;
    end loop;
    if has_table_privilege(v_role, 'public.account_gift_look', 'select, insert, update, delete, truncate') then
      raise exception '2970 §7(a): % can touch account_gift_look', v_role; end if;
    if has_function_privilege(v_role, c_verb, 'execute') <> (v_role = 'authenticated') then raise exception '2970 §7(a): % and %', v_role, c_verb; end if;
  end loop;
  if not (select p.prosecdef and exists (select 1 from unnest(p.proconfig) c where c like 'search_path=%') from pg_proc p where p.oid = c_verb::regprocedure) then
    raise exception '2970 §7(a): % is not SECURITY DEFINER with a pinned search_path', c_verb; end if;
  perform public.hr_assert_grant_hygiene(true);
  if exists (select 1 from public.hr_account_unmapped() u where u.tbl = 'account_gift_look') then raise exception '2970 §7(a): account_gift_look is off the account map'; end if;

  v_dated := exists (select 1 from information_schema.columns where table_schema = 'auth' and table_name = 'users' and column_name = 'created_at');
  begin
    insert into auth.users (id) values (c_a), (c_b);
    insert into public.hr_access_allowlist (user_id, note) values (c_a, '2970 probe'), (c_b, '2970 probe') on conflict (user_id) do nothing;
    foreach v_role in array array[c_a::text, c_b::text] loop
      perform set_config('request.jwt.claim.sub', v_role, true);
      perform set_config('request.jwt.claims', jsonb_build_object('sub', v_role, 'role', 'authenticated')::text, true);
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' then raise exception '2970 §7: hr_create_character(0) refused: %', v; end if;
    end loop;
    v_before := public.hr_outfit_owned(c_a, 0);
    insert into public.hr_outfits (outfit_id, premium, regions, sort, gift_before) values
      ('zz_gift_one', false, '{}', 9998, c_day), ('zz_gift_two', false, '{}', 9999, c_day);
    -- (c) B is signed in: no date, then the very instant
    if v_dated then execute 'update auth.users set created_at = null where id = $1' using c_b; end if;
    v := public.hr_gift_look_pick(0, 'zz_gift_one');
    if v->>'error' is distinct from 'gift_closed' or v->'outfit'->'gifts' is distinct from '[]'::jsonb then raise exception '2970 §7(c): an account with no date: %', v->>'error'; end if;
    if v_dated then
      execute 'update auth.users set created_at = $2 where id = $1' using c_b, c_day;
      v := public.hr_gift_look_pick(0, 'zz_gift_one');
      if v->>'error' is distinct from 'gift_closed' then raise exception '2970 §7(c): an account made as the day ended: %', v->>'error'; end if;
    end if;
    if exists (select 1 from public.account_gift_look where user_id = c_b) then raise exception '2970 §7(c): a refused pick was written'; end if;
    -- (b)
    if v_dated then
      execute 'update auth.users set created_at = $2 where id = $1' using c_a, c_day - interval '1 second';
      perform set_config('request.jwt.claim.sub', c_a::text, true);
      perform set_config('request.jwt.claims', jsonb_build_object('sub', c_a, 'role', 'authenticated')::text, true);
      if not public.hr_gift_looks_open(c_a) @> '{zz_gift_one,zz_gift_two}' or public.hr_outfit_owned(c_a, 0) is distinct from v_before then
        raise exception '2970 §7(b): before the pick: open %, owned %', public.hr_gift_looks_open(c_a), public.hr_outfit_owned(c_a, 0); end if;
      v := public.hr_gift_look_pick(0, 'knight');
      if v->>'error' is distinct from 'unknown_outfit' then raise exception '2970 §7(b): a look that is no gift: %', v->>'error'; end if;
      foreach v_sig in array array['the pick', 'the same press again'] loop
        v := public.hr_gift_look_pick(0, 'zz_gift_two');
        if coalesce(v->>'ok', '') <> 'true' or not coalesce(v->'outfit'->'owned' ? 'zz_gift_two', false) or v->'outfit'->'gifts' is distinct from '[]'::jsonb then
          raise exception '2970 §7(b): %: % %', v_sig, v->>'error', v->'outfit'; end if;
      end loop;
      v := public.hr_gift_look_pick(0, 'zz_gift_one');
      if v->>'error' is distinct from 'gift_taken' then raise exception '2970 §7(b): a second look: %', v->>'error'; end if;
      update public.hr_outfits set gift_before = c_day - interval '5 years' where outfit_id like 'zz_gift_%';
      if public.hr_outfit_owned(c_a, 0) is distinct from v_before || 'zz_gift_two'::text or not 'zz_gift_two' = any (public.hr_outfit_owned(c_a, 3)) then
        raise exception '2970 §7(b): the pick is not the account''s one look, for good: %', public.hr_outfit_owned(c_a, 0); end if;
    end if;
    -- (d)
    begin
      update public.hr_outfits set premium = true where outfit_id = 'zz_gift_one';
      raise exception '2970 §7(d): a gift look took Premium';
    exception when check_violation then null; end;
    raise exception using errcode = 'HRG99', message = '2970 §7: probe rolled back';
  exception when sqlstate 'HRG99' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);
  if exists (select 1 from auth.users where id in (c_a, c_b)) or exists (select 1 from public.hr_outfits where outfit_id like 'zz_gift_%')
     or exists (select 1 from public.account_gift_look where user_id in (c_a, c_b)) then
    raise exception '2970 §7: LEAKED a probe row'; end if;
  raise notice '2970-gift-looks: one gift look an account, its own pick, for good; all green';
end $chk$;
