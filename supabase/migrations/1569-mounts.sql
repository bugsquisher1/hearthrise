-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1569-mounts.sql — A TOWN MOUNT, SOLD BY THE SERVER: AN ACCOUNT BUYS ONE ONCE FOR EVERY HERO; EACH HERO RIDES ONE OR
--   NONE (owner, 2026-12-14: mounts are cheap, town only, only while moving, never on the battlefield; backlog Brief 5, 2026-12-22).
--
-- STATUS: supabase/migration-notes/1569-mounts.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 1568-mounts-catalogue.generated.sql (hr_mounts). One transaction by the apply tool; never begin/commit here.
--   EDGE: none. CLIENT: either order (a client that does not read `mounts` ignores it).
-- ON THE PRE-EA SECURITY LIST (S-178, docs/design/redesign/13-security-list.md): MONEY, an account gold sink sold to the client.
--
-- ── THE CONTRACT ────────────────────────────────────────────────────────────
--   THE SWITCH `mounts` (hr_feature_switches), seeded OFF: the section is null, both verbs answer mounts_closed and 1570's town look names
--       no mount. It is flipped only by a migration the Coordinator applies, once the owner has seen it.
--   account_mounts (user_id, mount, price, slot, bought_at)  NEW. One row a mount an ACCOUNT owns, for all its heroes. Written only by
--       hr_mount_buy; price and the buying slot are what the server charged and read.
--   hero_mount_pick (user_id, slot, mount, picked_at)  NEW. The mount a hero rides, no row is none. Its foreign key is the owned row, so the
--       database refuses a mount the account does not own. Written only by the two verbs.
--   THE SECTION `mounts` (hr_mounts_view(user, slot)): { owned: [ids, shelf order], riding: id | null, mounts: [{ mount, price }] }, or null
--       while the switch is off for the account. It never says anything of another account.
--   hr_mount_buy(p_slot, p_mount, p_price, p_idem) -> jsonb   MONEY, client. Buys p_mount for the account at p_price, which must be the
--       server's; the hero in p_slot rides it from then on. ok: the ENVELOPE || { charged: { mount, gold } }.
--   hr_mount_pick(p_slot, p_mount | null) -> jsonb   client, moves no value: the hero rides an owned mount, or none. The same again writes
--       nothing. ok: the envelope.
--   ERRORS (buy): not_signed_in, bad_slot, bad_idem, bad_mount, bad_quote, rate_limited, no_character, mounts_closed, mount_owned,
--     unknown_mount, quote_changed, insufficient_gold, intent_mismatch, intent_in_flight. (pick): not_signed_in, bad_slot, bad_mount,
--     rate_limited, no_character, mounts_closed, mount_not_owned.
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
--   Lock order hero -> the owned row -> purse. Two heroes of one account buying one mount at once meet on account_mounts' primary key: the
--   second waits, then finds it owned and is charged nothing. The key is read before the hero lock and again under it, and claimed in the
--   debit's transaction (1101-weapon-glow.sql's pattern); a purse too short takes the claim and the row back, so the key may be pressed again.
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
--   One verb moves gold OUT only, a server price, at most once a mount an account ever; one moves none. A mount gives no speed, no stat and no
--   reward, and cannot be traded. No client text is stored but a word held to ^[a-z0-9_]{1,32}$ and found in the catalogue.
--
-- ── COST ────────────────────────────────────────────────────────────────────
--   At most 4 rows an account and 1 a hero, ever. The section is one PK read while the switch is off; on, two PK reads and 4 catalogue rows.
--
-- ── ROLLBACK ────────────────────────────────────────────────────────────────
--   Set the switch off (nothing shows, nothing sells). Fully: drop the verbs with their baseline rows, the section row and hr_mounts_view;
--   account_mounts holds what players paid for, so keep it.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ─────────────────────────────────────────────────────────
do $mig$
begin
  if to_regclass('public.hr_mounts') is null then
    raise exception 'PRECONDITION: apply 1568-mounts-catalogue.generated.sql first (hr_mounts)'; end if;
  if to_regclass('public.hr_account_data_map') is null or to_regprocedure('public.hr_feature_on(text,uuid)') is null
     or to_regprocedure('public.hr_purse_move(uuid,bigint,bigint)') is null or to_regprocedure('public.hr_purse_of(uuid)') is null
     or to_regprocedure('public.hr_hunt_lock(uuid,integer)') is null or to_regprocedure('public.hr_intent_replay(uuid,integer,uuid,text)') is null
     or to_regprocedure('public.hr_rpc_gate(text)') is null or to_regprocedure('public.hr_note_rejection(text,integer,jsonb)') is null
     or to_regprocedure('public.hr_state_of(uuid,integer)') is null or to_regprocedure('public.hr_assert_grant_hygiene(boolean)') is null then
    raise exception 'PRECONDITION: a table or helper this file calls is absent'; end if;
end $mig$;

-- ── §1 THE SWITCH, WHAT AN ACCOUNT OWNS AND WHAT A HERO RIDES ────────────────
insert into public.hr_feature_switches (switch_id, scope, note) values
  ('mounts', 'off', '1569-mounts.sql: town mounts (hr_mount_buy, hr_mount_pick, the `mounts` section, the town look''s `mount`); off = nothing shows and nothing sells')
  on conflict (switch_id) do nothing;

create table if not exists public.account_mounts (
  user_id   uuid        not null references auth.users (id) on delete cascade,
  mount     text        not null check (mount ~ '^[a-z0-9_]{1,32}$'),
  price     bigint      not null check (price > 0),
  slot      int         not null check (slot between 0 and 5),
  bought_at timestamptz not null default now(),
  primary key (user_id, mount)
);
comment on table public.account_mounts is
  '1569-mounts.sql: the town mounts an ACCOUNT owns for all its heroes, one row a mount, with the gold the server charged, the hero that '
  'bought it and the server''s clock. Written ONLY by hr_mount_buy; read through the `mounts` section.';
alter table public.account_mounts enable row level security;
revoke all on public.account_mounts from public, anon, authenticated, service_role;

create table if not exists public.hero_mount_pick (
  user_id   uuid        not null,
  slot      int         not null,
  mount     text        not null,
  picked_at timestamptz not null default now(),
  primary key (user_id, slot),
  constraint hero_mount_pick_hero_fk foreign key (user_id, slot) references public.player_state (user_id, slot) on delete cascade,
  constraint hero_mount_pick_owned_fk foreign key (user_id, mount) references public.account_mounts (user_id, mount) on delete cascade
);
comment on table public.hero_mount_pick is
  '1569-mounts.sql: the mount a hero rides while it walks in a town, one row a hero; no row rides none. Its key is an owned row of '
  'account_mounts. Written only by hr_mount_buy and hr_mount_pick.';
alter table public.hero_mount_pick enable row level security;
revoke all on public.hero_mount_pick from public, anon, authenticated, service_role;

insert into public.hr_account_data_map (tbl, col, purge, export, also, redact, why) values
  ('account_mounts', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.'),
  ('hero_mount_pick', 'user_id', 'fk', 'own', '{}', '{}', 'A hero''s. Goes with the hero by its foreign key.')
  on conflict (tbl, col) do update set purge = excluded.purge, export = excluded.export, also = excluded.also, redact = excluded.redact, why = excluded.why;

-- ── §2 THE SECTION ───────────────────────────────────────────────────────────
create or replace function public.hr_mounts_view(p_user uuid, p_slot int)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
begin
  -- MOUNTS (1569-mounts.sql): what this account owns, what this hero rides, and the shelf with the server's prices. Null while closed.
  if not public.hr_feature_on('mounts', p_user) then return null; end if;
  return jsonb_build_object(
    'owned', (select coalesce(jsonb_agg(a.mount order by c.ordinal nulls last, a.mount), '[]'::jsonb)
                from public.account_mounts a left join public.hr_mounts c on c.mount = a.mount where a.user_id = p_user),
    'riding', (select p.mount from public.hero_mount_pick p where p.user_id = p_user and p.slot = p_slot),
    'mounts', (select coalesce(jsonb_agg(jsonb_build_object('mount', c.mount, 'price', c.price) order by c.ordinal), '[]'::jsonb) from public.hr_mounts c));
end $fn$;

-- ── §3 THE VERBS ─────────────────────────────────────────────────────────────
create or replace function public.hr_mount_buy(p_slot int, p_mount text, p_price bigint, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_verb  constant text := 'mount_buy';
  v_uid   uuid := auth.uid();
  v_verb  text;
  v_r     jsonb;
  v_price bigint;
  v_purse bigint;
begin
  -- MOUNT-BUY (1569-mounts.sql): one press, one mount for the account, at the server's price, from the account purse.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_mount is null or p_mount !~ '^[a-z0-9_]{1,32}$' then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_mount')); end if;
  if p_price is null or p_price < 1 or p_price > 9007199254740991 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_quote')); end if;
  -- THE KEY names the mount and the price, so a key can never buy another mount or a price the player was not shown.
  v_verb := 'mount:' || p_mount || ':' || p_price;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then
    if coalesce(v_r->>'ok', 'false') = 'true' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true); end if;
    return public.hr_note_rejection(c_verb, p_slot, v_r);
  end if;
  if not public.hr_rpc_gate('outfit') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if not public.hr_feature_on('mounts', v_uid) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'mounts_closed')); end if;
  perform public.hr_hunt_lock(v_uid, p_slot);
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  -- A SECOND PRESS OF ONE KEY that waited on that lock answers the first one's decision (2027-04-19-key-under-lock.sql).
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then
    if coalesce(v_r->>'ok', 'false') = 'true' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true); end if;
    return public.hr_note_rejection(c_verb, p_slot, v_r);
  end if;
  select c.price into v_price from public.hr_mounts c where c.mount = p_mount;
  if v_price is null then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_mount')); end if;
  if exists (select 1 from public.account_mounts a where a.user_id = v_uid and a.mount = p_mount) then
    return public.hr_note_rejection(c_verb, p_slot, public.hr_state_of(v_uid, p_slot)
             || jsonb_build_object('ok', false, 'error', 'mount_owned', 'detail', jsonb_build_object('mount', p_mount))); end if;
  if v_price <> p_price then
    return public.hr_note_rejection(c_verb, p_slot, public.hr_state_of(v_uid, p_slot)
             || jsonb_build_object('ok', false, 'error', 'quote_changed', 'detail', jsonb_build_object('price', v_price, 'sent', p_price))); end if;
  -- THE OWNED ROW, before the purse: another hero of the account buying the same mount waits here, then finds it owned.
  insert into public.account_mounts (user_id, mount, price, slot) values (v_uid, p_mount, v_price, p_slot) on conflict (user_id, mount) do nothing;
  if not found then
    return public.hr_note_rejection(c_verb, p_slot, public.hr_state_of(v_uid, p_slot)
             || jsonb_build_object('ok', false, 'error', 'mount_owned', 'detail', jsonb_build_object('mount', p_mount))); end if;
  insert into public.player_intents (user_id, intent_id, slot, intent, result)
  values (v_uid, p_idem, p_slot, v_verb, jsonb_build_object('ok', true))
  on conflict (user_id, intent_id) do nothing;
  if not found then
    delete from public.account_mounts where user_id = v_uid and mount = p_mount;
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'intent_in_flight')); end if;
  -- THE PURSE, LAST: its row lock held to commit, the debit lands only when the purse stays >= 0.
  v_purse := public.hr_purse_move(v_uid, -v_price, 0);
  if v_purse is null then
    delete from public.player_intents where user_id = v_uid and intent_id = p_idem;
    delete from public.account_mounts where user_id = v_uid and mount = p_mount;
    return public.hr_note_rejection(c_verb, p_slot, public.hr_state_of(v_uid, p_slot)
             || jsonb_build_object('ok', false, 'error', 'insufficient_gold', 'detail', jsonb_build_object('price', v_price, 'purse', public.hr_purse_of(v_uid))));
  end if;
  insert into public.hero_mount_pick (user_id, slot, mount) values (v_uid, p_slot, p_mount)
  on conflict (user_id, slot) do update set mount = excluded.mount, picked_at = now();
  -- THE JOURNAL: one row, the value that moved, the purse after it, filed as a shop purchase.
  insert into public.player_ledger (user_id, slot, kind, intent, gold, gold_in, xp_in, qty_in, purse, gold_kind, meta)
  values (v_uid, p_slot, 'shop', v_verb, -v_price, 0, 0, 0, v_purse, 'shop', jsonb_build_object('reason', 'mount', 'mount', p_mount));
  update public.player_state set version = version + 1, updated_at = now() where user_id = v_uid and slot = p_slot;
  return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('charged', jsonb_build_object('mount', p_mount, 'gold', v_price));
end $fn$;

create or replace function public.hr_mount_pick(p_slot int, p_mount text)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_verb constant text := 'mount_pick';
  v_uid  uuid := auth.uid();
  v_cur  text;
begin
  -- MOUNT-PICK (1569-mounts.sql): the hero rides one mount its account owns, or none. A set, not a delta: a replay needs no key.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_mount is not null and p_mount !~ '^[a-z0-9_]{1,32}$' then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_mount')); end if;
  if not public.hr_rpc_gate('outfit') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if not public.hr_feature_on('mounts', v_uid) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'mounts_closed')); end if;
  perform public.hr_hunt_lock(v_uid, p_slot);
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  if p_mount is not null and not exists (select 1 from public.account_mounts a where a.user_id = v_uid and a.mount = p_mount) then
    return public.hr_note_rejection(c_verb, p_slot, public.hr_state_of(v_uid, p_slot)
             || jsonb_build_object('ok', false, 'error', 'mount_not_owned', 'detail', jsonb_build_object('mount', p_mount))); end if;
  select p.mount into v_cur from public.hero_mount_pick p where p.user_id = v_uid and p.slot = p_slot;
  if v_cur is distinct from p_mount then
    if p_mount is null then
      delete from public.hero_mount_pick where user_id = v_uid and slot = p_slot;
    else
      insert into public.hero_mount_pick (user_id, slot, mount) values (v_uid, p_slot, p_mount)
      on conflict (user_id, slot) do update set mount = excluded.mount, picked_at = now();
    end if;
    update public.player_state set version = version + 1, updated_at = now() where user_id = v_uid and slot = p_slot;
  end if;
  return public.hr_state_of(v_uid, p_slot);
end $fn$;

-- ── §3b GRANTS: the client gets exactly the two verbs; the view is the owner's ──
do $mig$
declare v_sig text; v_role text;
begin
  foreach v_sig in array array['public.hr_mounts_view(uuid,integer)', 'public.hr_mount_buy(integer,text,bigint,uuid)', 'public.hr_mount_pick(integer,text)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
  grant execute on function public.hr_mount_buy(integer, text, bigint, uuid) to authenticated;
  grant execute on function public.hr_mount_pick(integer, text) to authenticated;
end $mig$;
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_mount_buy', 'p_slot integer, p_mount text, p_price bigint, p_idem uuid', 'authenticated',
   'added 1569-mounts.sql: MONEY (an account gold sink) - buys one town mount for the account at the server''s price; mounts_closed while the `mounts` switch is off; pre-EA Security list S-178'),
  ('hr_mount_pick', 'p_slot integer, p_mount text', 'authenticated',
   'added 1569-mounts.sql: moves no value - the hero rides one mount its account owns, or none; pre-EA Security list S-178')
  on conflict (proname, identity_args, grantee) do update set note = excluded.note;
insert into public.hr_state_sections (key, fn, note) values
  ('mounts', 'hr_mounts_view', '1569-mounts.sql: the town mounts this account owns, the one this hero rides and the shelf''s prices (owned, riding, mounts [{mount, price}]); null while the `mounts` switch is off')
  on conflict (key) do update set fn = excluded.fn, note = excluded.note;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, the probe rolled back by a sentinel ──
-- (a) THE SURFACE: the two verbs are the signed-in client's alone, the view the owner's, both tables shut, the section registered.
-- (b) CLOSED: with the switch off the section is null and both verbs answer mounts_closed, moving nothing.
-- (c) THE BUY, the switch on for the probe: a forged price and an unknown mount move nothing; the right press debits exactly the price, once,
--     journals it, and this hero rides it; the same key charges nothing; a second hero of the account buying it is mount_owned.
-- (d) THE PICK: the second hero rides the shared mount; an unowned one is mount_not_owned; none clears it; the same again bumps nothing.
-- (e) THE PURSE: one gold short is insufficient_gold with nothing kept, and the same key buys once the gold is there.
do $chk$
declare
  c_u  constant uuid := '000000c0-0000-4000-a000-0000a2156901';
  k    constant text := '000000c0-0000-4000-b000-00a21569';
  v    jsonb; v_a text; v_b text; v_pa bigint; v_pb bigint; v_txt text; v_role text; v_ver bigint;
begin
  -- (a)
  foreach v_txt in array array['public.hr_mount_buy(integer,text,bigint,uuid)', 'public.hr_mount_pick(integer,text)', 'public.hr_mounts_view(uuid,integer)'] loop
    if has_function_privilege('authenticated', v_txt, 'execute') is distinct from (v_txt not like '%view%') then
      raise exception '1569 §4(a): authenticated on % is wrong', v_txt; end if;
    foreach v_role in array array['anon', 'service_role', 'hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) and has_function_privilege(v_role, v_txt, 'execute') then
        raise exception '1569 §4(a): % can execute %', v_role, v_txt; end if;
    end loop;
    if not (select p.prosecdef from pg_proc p where p.oid = v_txt::regprocedure)
       or not exists (select 1 from pg_proc p, unnest(p.proconfig) c where p.oid = v_txt::regprocedure and c like 'search_path=%') then
      raise exception '1569 §4(a): % is not SECURITY DEFINER with a pinned search_path', v_txt; end if;
  end loop;
  foreach v_txt in array array['public.account_mounts', 'public.hero_mount_pick'] loop
    if not (select c.relrowsecurity from pg_class c where c.oid = v_txt::regclass)
       or exists (select 1 from pg_policies where schemaname = 'public' and tablename = split_part(v_txt, '.', 2)) then
      raise exception '1569 §4(a): % is not RLS on with no policy', v_txt; end if;
    foreach v_role in array array['anon', 'authenticated', 'service_role'] loop
      if has_table_privilege(v_role, v_txt, 'select,insert,update,delete') then raise exception '1569 §4(a): % holds a privilege on %', v_role, v_txt; end if;
    end loop;
  end loop;
  if not exists (select 1 from public.hr_state_sections where key = 'mounts' and fn = 'hr_mounts_view') then
    raise exception '1569 §4(a): the mounts section is not registered'; end if;
  perform public.hr_assert_grant_hygiene(true);
  select c.mount, c.price into v_a, v_pa from public.hr_mounts c order by c.ordinal limit 1;
  select c.mount, c.price into v_b, v_pb from public.hr_mounts c order by c.ordinal offset 1 limit 1;
  if v_a is null or v_b is null then raise exception '1569 §4: the catalogue holds fewer than two mounts to probe with'; end if;

  begin
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_u, 'role', 'authenticated')::text, true);
    insert into auth.users (id) values (c_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_u, '1569 mounts probe') on conflict (user_id) do nothing;
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception '1569 §4: hr_create_character(0) refused: %', v; end if;
    v := public.hr_create_character(1);
    if coalesce(v->>'ok', '') <> 'true' then raise exception '1569 §4: hr_create_character(1) refused: %', v; end if;
    update public.account_wallet set gold = 1000000 where user_id = c_u;

    -- (b) CLOSED
    update public.hr_feature_switches set scope = 'off', accounts = '{}' where switch_id = 'mounts';
    if public.hr_mounts_view(c_u, 0) is not null
       or public.hr_mount_buy(0, v_a, v_pa, (k || '0001')::uuid)->>'error' is distinct from 'mounts_closed'
       or public.hr_mount_pick(0, null)->>'error' is distinct from 'mounts_closed' or public.hr_purse_of(c_u) <> 1000000 then
      raise exception '1569 §4(b): the closed door shows or sells a mount'; end if;

    -- (c) THE BUY
    update public.hr_feature_switches set scope = 'accounts', accounts = array[c_u] where switch_id = 'mounts';
    v := public.hr_mounts_view(c_u, 0);
    if v->'owned' <> '[]'::jsonb or jsonb_typeof(v->'riding') <> 'null' or (v #>> '{mounts,0,mount}') is distinct from v_a or (v #>> '{mounts,0,price}')::bigint <> v_pa then
      raise exception '1569 §4(c): a new account reads %', v; end if;
    if public.hr_mount_buy(0, v_a, v_pa - 1, (k || '0002')::uuid)->>'error' is distinct from 'quote_changed'
       or public.hr_mount_buy(0, 'no_such_mount', v_pa, (k || '0003')::uuid)->>'error' is distinct from 'unknown_mount'
       or public.hr_purse_of(c_u) <> 1000000 or exists (select 1 from public.account_mounts where user_id = c_u) then
      raise exception '1569 §4(c): a forged price or an unknown mount was not refused whole'; end if;
    select version into v_ver from public.player_state where user_id = c_u and slot = 0;
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_mount_buy(0, v_a, v_pa, (k || '0004')::uuid);
    if v->>'ok' <> 'true' or (v #>> '{mounts,riding}') is distinct from v_a or (v #> '{mounts,owned}') <> jsonb_build_array(v_a)
       or (v #>> '{charged,gold}')::bigint <> v_pa or (v->>'version')::bigint <> v_ver + 1 then
      raise exception '1569 §4(c): the buy answered %', v - 'state'; end if;
    v := public.hr_mount_buy(0, v_a, v_pa, (k || '0004')::uuid);
    if v->>'ok' <> 'true' or v->>'replayed' <> 'true' then raise exception '1569 §4(c): the replayed key answered %', v - 'state'; end if;
    v := public.hr_mount_buy(1, v_a, v_pa, (k || '0005')::uuid);
    if v->>'error' is distinct from 'mount_owned' then raise exception '1569 §4(c): a second hero buying it answered %', v - 'state'; end if;
    if public.hr_purse_of(c_u) <> 1000000 - v_pa
       or (select count(*) from public.player_ledger l where l.user_id = c_u and l.intent = 'mount:' || v_a || ':' || v_pa and l.kind = 'shop'
             and l.gold = -v_pa and l.purse = 1000000 - v_pa and l.gold_kind = 'shop') <> 1 then
      raise exception '1569 §4(c): the purse or the journal is not the one purchase'; end if;

    -- (d) THE PICK
    delete from public.hr_rate_counters where user_id = c_u;
    if jsonb_typeof(public.hr_mounts_view(c_u, 1)->'riding') <> 'null' then raise exception '1569 §4(d): a second hero rides what the first one bought'; end if;
    v := public.hr_mount_pick(1, v_a);
    if v->>'ok' <> 'true' or (v #>> '{mounts,riding}') is distinct from v_a then raise exception '1569 §4(d): the shared mount answered %', v - 'state'; end if;
    v_ver := (v->>'version')::bigint;
    if (public.hr_mount_pick(1, v_a)->>'version')::bigint <> v_ver then raise exception '1569 §4(d): the same choice again moved the version'; end if;
    if public.hr_mount_pick(1, v_b)->>'error' is distinct from 'mount_not_owned' then raise exception '1569 §4(d): an unowned mount was ridden'; end if;
    v := public.hr_mount_pick(1, null);
    if v->>'ok' <> 'true' or jsonb_typeof(v #> '{mounts,riding}') <> 'null' or (public.hr_mounts_view(c_u, 0)->>'riding') is distinct from v_a then
      raise exception '1569 §4(d): none answered %', v - 'state'; end if;

    -- (e) THE PURSE
    update public.account_wallet set gold = v_pb - 1 where user_id = c_u;
    v := public.hr_mount_buy(0, v_b, v_pb, (k || '0006')::uuid);
    if v->>'error' is distinct from 'insufficient_gold' or public.hr_purse_of(c_u) <> v_pb - 1
       or exists (select 1 from public.account_mounts where user_id = c_u and mount = v_b)
       or exists (select 1 from public.player_intents where user_id = c_u and intent_id = (k || '0006')::uuid) then
      raise exception '1569 §4(e): one gold short answered % and kept something', v - 'state'; end if;
    update public.account_wallet set gold = v_pb where user_id = c_u;
    v := public.hr_mount_buy(0, v_b, v_pb, (k || '0006')::uuid);
    if v->>'ok' <> 'true' or public.hr_purse_of(c_u) <> 0 then raise exception '1569 §4(e): the same key with the gold answered %', v - 'state'; end if;
    raise exception using errcode = 'HRG99', message = '1569 §4: probe rolled back';
  exception when sqlstate 'HRG99' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);
  if exists (select 1 from auth.users where id = c_u) or exists (select 1 from public.account_mounts where user_id = c_u)
     or exists (select 1 from public.player_ledger where user_id = c_u)
     or exists (select 1 from public.hr_feature_switches where switch_id = 'mounts' and c_u = any (accounts)) then
    raise exception '1569 §4: LEAKED a probe row'; end if;
end $chk$;
