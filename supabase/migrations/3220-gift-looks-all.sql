-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3220-gift-looks-all.sql — THE FIRST PLAYERS OWN ALL THREE CHRISTMAS LOOKS, FOR GOOD (2026-12-26).
--
-- STATUS: supabase/migration-notes/3220-gift-looks-all.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 2970-gift-looks.sql (its three bodies are restated here, pinned) and 2971. EDGE: none. CLIENT: after this file; an older client
--   shows the looks as owned and offers no pick. One transaction by the apply tool; never begin/commit here.
--
-- WHY: Tyler to the players, 2026-12-26: "those of you who were here from day 1 will get all 3 christmas skins on your account for good".
--   His cutoff, the same day: every account made through December 26, US Central.
-- WHAT:
--   hr_gift_all_before()   NEW. The cutoff, and the ONE place it is written: 2026-12-27 06:00 UTC. Moving it is this one function again.
--   hr_gift_all(user)      NEW. Was this account made before it (auth.users.created_at, the auth server's own column)? No date read: false.
--   hr_outfit_owned        RESTATED (2970): such an account owns every gift look, on every hero; any other still owns its one pick alone.
--   hr_gift_looks_open     RESTATED (2970): such an account has nothing to pick.
--   hr_gift_look_pick      RESTATED (2970): such an account's press on an old page answers ok and writes nothing.
-- NO ROW IS WRITTEN: the day an account was made never changes, so owning them needs no grant, and a pick made before this file stays on record.
--   A look worn is a hero's own (player_outfits, one row a hero): with all three owned, each hero wears a different one.
-- EXPLOIT SURFACE: cosmetic only, nothing trades and no number moves. No new client verb, no value taken from the client.
-- COST: one more primary-key read (auth.users) a hr_outfit_owned call.
-- ROLLBACK: 2970's three bodies again, then drop hr_gift_all and hr_gift_all_before.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PINS ────────────────────────────────────────────
do $mig$
declare r record; v_src text; v_md5 text;
begin
  if to_regclass('public.account_gift_look') is null or to_regprocedure('public.hr_gift_look_pick(integer,text)') is null then
    raise exception 'PRECONDITION: apply 2970-gift-looks.sql first'; end if;
  for r in select * from (values
      ('public.hr_outfit_owned(uuid,integer)', 'b4cb969b397d810e8f9d4a2bbada0b14'),
      ('public.hr_gift_looks_open(uuid)', 'e3cbff1e39231dda8aaae4cab99d4839'),
      ('public.hr_gift_look_pick(integer,text)', '304eb4355fddf49e79594475c3649f7a')) x(sig, want) loop
    select prosrc, md5(replace(prosrc, chr(13), '')) into v_src, v_md5 from pg_proc where oid = r.sig::regprocedure;
    if v_md5 <> r.want and strpos(v_src, 'GIFT-ALL (3220-gift-looks-all.sql)') = 0 then
      raise exception 'PIN: % is neither 2970-gift-looks.sql''s image nor this file''s (md5 %): re-derive the restatement', r.sig, v_md5; end if;
  end loop;
end $mig$;

-- ── §1 THE CUTOFF, AND WHO IS BEFORE IT ──────────────────────────────────────
create or replace function public.hr_gift_all_before()
returns timestamptz language sql immutable set search_path = public, pg_catalog as $fn$
  select timestamptz '2026-12-27 06:00:00+00'   -- midnight ending December 26, US Central
$fn$;

create or replace function public.hr_gift_all(p_user uuid)
returns boolean language plpgsql stable set search_path = public, pg_catalog as $fn$
begin
  return coalesce((select (to_jsonb(u)->>'created_at')::timestamptz < public.hr_gift_all_before() from auth.users u where u.id = p_user), false);
end $fn$;

-- ── §2 WHO OWNS AN OUTFIT: 2970-gift-looks.sql's body + every gift look ──────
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
-- GIFT-LOOKS (2970-gift-looks.sql): a gift look is every hero's of the ACCOUNT that picked it, for good, and is had no other way, but for
-- GIFT-ALL (3220-gift-looks-all.sql): an account made before hr_gift_all_before() owns every gift look, with no pick to make.
#variable_conflict use_column
declare
  v_held text[];
  v_kept text[];
  v_gift text;
  v_all  boolean;
begin
  -- THE COMPANY'S CLAIMS, read once (the primary key's prefix): never taken back, so a swap keeps every look they own
  select coalesce(array_agg(c.piece_id), '{}') into v_held
    from public.hr_faction_company_claims c where c.user_id = p_user;
  -- THE ACCOUNT'S KEPT LOOKS, read once (the primary key's prefix): bought for Crowns, never taken back, every slot's
  select coalesce(array_agg(a.look), '{}') into v_kept
    from public.account_looks a where a.user_id = p_user;
  -- THE ACCOUNT'S ONE PICK (the primary key), or none
  select a.look into v_gift from public.account_gift_look a where a.user_id = p_user;
  -- ... or every one of them, by the day the account was made
  v_all := public.hr_gift_all(p_user);
  return (select coalesce(array_agg(o.outfit_id order by o.sort), '{}')
            from public.hr_outfits o
           where case when o.gift_before is not null
                      then v_all or o.outfit_id = coalesce(v_gift, '')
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
-- ── §3 WHAT AN ACCOUNT MAY STILL PICK: 2970's body, nothing for one that owns them all ──
create or replace function public.hr_gift_looks_open(p_user uuid)
returns text[] language plpgsql stable set search_path = public, pg_catalog as $fn$
declare v_made timestamptz;
begin
  -- picked already: the account's row is the end of it, before anything else is read
  if exists (select 1 from public.account_gift_look a where a.user_id = p_user)
     or not exists (select 1 from public.hr_outfits o where o.gift_before is not null) then return '{}'; end if;
  -- the day the account was made, the auth server's own; none read is offered nothing
  select (to_jsonb(u)->>'created_at')::timestamptz into v_made from auth.users u where u.id = p_user;
  -- GIFT-ALL (3220-gift-looks-all.sql): it owns them all already, so there is nothing to pick
  if v_made < public.hr_gift_all_before() then return '{}'; end if;
  return (select coalesce(array_agg(o.outfit_id order by o.sort), '{}') from public.hr_outfits o where v_made < o.gift_before);
end $fn$;
-- ── §4 THE PICK: 2970's body, answered ok for an account that owns them all ──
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
    -- GIFT-ALL (3220-gift-looks-all.sql): every look is this account's already; a page opened before this file still asks to pick
    if public.hr_gift_all(v_uid) then return public.hr_state_of(v_uid, p_slot); end if;
    select a.look into v_had from public.account_gift_look a where a.user_id = v_uid;
    if v_had is null then
      return public.hr_note_rejection(c_verb, p_slot, public.hr_state_of(v_uid, p_slot) || jsonb_build_object('ok', false, 'error', 'gift_closed')); end if;
    if v_had <> p_look then
      return public.hr_note_rejection(c_verb, p_slot, public.hr_state_of(v_uid, p_slot) || jsonb_build_object('ok', false, 'error', 'gift_taken')); end if;
  end if;
  -- rule 11 (CLAUDE.md §6): the hero as the pick left it
  return public.hr_state_of(v_uid, p_slot);
end $fn$;
-- ── §5 THE GRANTS, STATED ────────────────────────────────────────────────────
do $mig$
declare v_sig text; v_role text;
begin
  foreach v_sig in array array['public.hr_outfit_owned(uuid,integer)', 'public.hr_gift_looks_open(uuid)', 'public.hr_gift_all(uuid)', 'public.hr_gift_all_before()'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
  revoke all on function public.hr_gift_look_pick(integer, text) from public, anon, service_role;
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then
      execute format('revoke all on function public.hr_gift_look_pick(integer, text) from %I', v_role); end if;
  end loop;
  grant execute on function public.hr_gift_look_pick(integer, text) to authenticated;
end $mig$;

-- ── §6 SELF-CHECK (CLAUDE.md §4), EXECUTED, the probe rolled back by a sentinel ──
-- (a) THE SURFACE: the four readers are nobody's, the pick is the signed-in client's alone, the hygiene detector is quiet.
-- (b) BEFORE THE CUTOFF: an account made a second before it owns both probes on two heroes, is offered nothing, its press answers ok and writes
--     no row; one that had picked keeps its pick's row and owns the other too.
-- (c) AT THE CUTOFF: owns neither, is offered both, picks one and owns that one alone. With no date: owns none and is offered none.
--     (The replay's auth.users has no created_at: it plays the no-date case; tests/gift-looks-db.mjs plays the rest there.)
do $chk$
declare
  c_cut constant timestamptz := public.hr_gift_all_before();
  c_a constant uuid := '000000c0-0000-4000-a000-0000a3220001'; c_b constant uuid := '000000c0-0000-4000-a000-0000a3220002';
  c_both constant text[] := '{zz_gift_one,zz_gift_two}';
  v jsonb; v_sig text; v_role text;
begin
  -- (a)
  foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
    continue when not exists (select 1 from pg_roles where rolname = v_role);
    foreach v_sig in array array['public.hr_outfit_owned(uuid,integer)', 'public.hr_gift_looks_open(uuid)', 'public.hr_gift_all(uuid)', 'public.hr_gift_all_before()'] loop
      if has_function_privilege(v_role, v_sig, 'execute') then raise exception '3220 §6(a): % can execute %', v_role, v_sig; end if;
    end loop;
    if has_function_privilege(v_role, 'public.hr_gift_look_pick(integer,text)', 'execute') <> (v_role = 'authenticated') then
      raise exception '3220 §6(a): % and the pick', v_role; end if;
  end loop;
  perform public.hr_assert_grant_hygiene(true);

  begin
    insert into auth.users (id) values (c_a), (c_b);
    insert into public.hr_access_allowlist (user_id, note) values (c_a, '3220 probe'), (c_b, '3220 probe') on conflict (user_id) do nothing;
    foreach v_role in array array[c_a::text, c_b::text] loop
      perform set_config('request.jwt.claim.sub', v_role, true);
      perform set_config('request.jwt.claims', jsonb_build_object('sub', v_role, 'role', 'authenticated')::text, true);
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' then raise exception '3220 §6: hr_create_character(0) refused: %', v; end if;
    end loop;
    insert into public.hr_outfits (outfit_id, premium, regions, sort, gift_before) values
      ('zz_gift_one', false, '{}', 9998, c_cut + interval '10 days'), ('zz_gift_two', false, '{}', 9999, c_cut + interval '10 days');
    if exists (select 1 from information_schema.columns where table_schema = 'auth' and table_name = 'users' and column_name = 'created_at') then
      -- (c) B is signed in
      execute 'update auth.users set created_at = $2 where id = $1' using c_b, c_cut;
      if public.hr_outfit_owned(c_b, 0) && c_both or not public.hr_gift_looks_open(c_b) @> c_both then
        raise exception '3220 §6(c): an account made at the cutoff: owned %, open %', public.hr_outfit_owned(c_b, 0), public.hr_gift_looks_open(c_b); end if;
      v := public.hr_gift_look_pick(0, 'zz_gift_two');
      if coalesce(v->>'ok', '') <> 'true' or public.hr_outfit_owned(c_b, 0) @> '{zz_gift_one}' or not public.hr_outfit_owned(c_b, 0) @> '{zz_gift_two}' then
        raise exception '3220 §6(c): its pick: % %', v->>'error', public.hr_outfit_owned(c_b, 0); end if;
      -- (b) B as an early account that had picked, then A, which had not
      execute 'update auth.users set created_at = $2 where id in ($1, $3)' using c_b, c_cut - interval '1 second', c_a;
      if not public.hr_outfit_owned(c_b, 0) @> c_both or (select look from public.account_gift_look where user_id = c_b) is distinct from 'zz_gift_two' then
        raise exception '3220 §6(b): an early account that had picked: %', public.hr_outfit_owned(c_b, 0); end if;
      perform set_config('request.jwt.claim.sub', c_a::text, true);
      perform set_config('request.jwt.claims', jsonb_build_object('sub', c_a, 'role', 'authenticated')::text, true);
      v := public.hr_gift_look_pick(0, 'zz_gift_one');
      if coalesce(v->>'ok', '') <> 'true' or v->'outfit'->'gifts' is distinct from '[]'::jsonb or not public.hr_outfit_owned(c_a, 0) @> c_both
         or not public.hr_outfit_owned(c_a, 3) @> c_both or exists (select 1 from public.account_gift_look where user_id = c_a) then
        raise exception '3220 §6(b): an early account: % %', v->>'error', v->'outfit'; end if;
      execute 'update auth.users set created_at = null where id = $1' using c_a;
    end if;
    if public.hr_outfit_owned(c_a, 0) && c_both or public.hr_gift_looks_open(c_a) <> '{}' then raise exception '3220 §6(c): an account with no date has a gift look'; end if;
    raise exception using errcode = 'HRG99', message = '3220 §6: probe rolled back';
  exception when sqlstate 'HRG99' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);
  if exists (select 1 from auth.users where id in (c_a, c_b)) or exists (select 1 from public.hr_outfits where outfit_id like 'zz_gift_%') then
    raise exception '3220 §6: LEAKED a probe row'; end if;
  raise notice '3220-gift-looks-all: an account made before % owns every gift look, for good; all green', c_cut;
end $chk$;
