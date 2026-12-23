-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1682-contact-picks.sql — WHO MAY WHISPER TO A PLAYER AND WHO MAY INVITE THEM: the account's two picks (Settings, Chat & Social,
--   Privacy: "Whispers From" and "Invites From").
--
-- STATUS: supabase/migration-notes/1682-contact-picks.sql.json (STAGED until the Coordinator applies it).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-233.
-- ORDER: after 1045-ground-presence.sql (the `presence` section) and 1322-account-privacy.sql (hr_account_data_map); before
--   1683-whispers-closed.sql and 1684-invites-closed.sql, which ask hr_contact_ok. This file alone changes no whisper and no invite.
--
-- ── THE CONTRACT ────────────────────────────────────────────────────────────
--   account_contact (NEW)   one row an account: whispers and invites, each 'everyone', 'friends' or 'nobody'. No row is everyone. No client grant and
--                     no policy; written by hr_contact_set alone; goes with the account; in its owner's data download and in nobody else's.
--   hr_contact_set(p_slot int, p_whispers text, p_invites text) -> { ok, whispers, invites, changed, envelope }   CLIENT, for the ACCOUNT.
--                     null leaves a pick alone. p_slot names the hero on screen, one of the account's: the answer carries ITS envelope (hr_state_of,
--                     CLAUDE.md rule 11). Refusals: not_signed_in, bad_slot, bad_intent (a word outside the three, or both null), no_character,
--                     rate_limited (6 a minute). A change is journalled once (player_ledger, kind presence, intent contact_set:<whispers>:<invites>).
--   hr_contact_ok(p_from, p_to, p_kind) -> boolean   THE RULE, no client's. p_kind is 'whispers' or 'invites', anything else raises. An account may
--                     always contact itself. everyone: yes. friends: an accepted friend (friend_links), never a waiting request. nobody: no.
--                     Blocks are not asked here: every door reads them first, and they win.
--   hr_presence_view  the section `presence`: { quiet, whispers, invites }.
--
-- ── CONCURRENCY / IDEMPOTENCY ───────────────────────────────────────────────
--   The verb names absolute words. It makes the row if there is none, locks it, and writes and journals a change only: two tabs at once journal one
--   change each, in order, and the same press again is a no-op. A reader takes no lock: a whisper or an invite that passed the rule before the change
--   committed stands, as one sent a moment earlier would. A second apply of this file is byte-identical.
-- EXPLOIT SURFACE: +1 client verb on the caller's own row, +0 of value. The only words a client may store are the three.
-- COST: one row an account that ever picked. The envelope's section joins one more row by primary key, in the same statement.
-- EDGE: none (the engine reads no `presence`). CLIENT: either order; a client without the rows leaves both picks at everyone.
-- REVERSIBLE: re-run 1045's hr_presence_view; drop the verb, its baseline row, the rule, the map row and the table (1683 and 1684 first).
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 THE PIN: 1045's image, or this file's own (a second apply) ──
do $mig$
declare v_md5 text;
begin
  if to_regprocedure('public.hr_social_friends(uuid,uuid)') is null or to_regclass('public.hr_account_data_map') is null then
    raise exception 'PRECONDITION: apply the social layer (2026-10-25-social.sql) and 1322-account-privacy.sql first'; end if;
  v_md5 := (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = to_regprocedure('public.hr_presence_view(uuid,integer)'));
  if v_md5 is null or v_md5 not in ('4023763911776041c2753af2621bef31', '93e0e011551404839c34ed4d21c3973c') then
    raise exception 'PIN: hr_presence_view is not the body this file restates (md5 %): another file moved it; re-derive', v_md5; end if;
end $mig$;

-- ── §1 THE PICKS ──
create table if not exists public.account_contact (
  user_id    uuid        primary key references auth.users (id) on delete cascade,
  whispers   text        not null default 'everyone' check (whispers in ('everyone', 'friends', 'nobody')),
  invites    text        not null default 'everyone' check (invites in ('everyone', 'friends', 'nobody')),
  updated_at timestamptz not null default now()
);
comment on table public.account_contact is '1682-contact-picks.sql: who may whisper to an account and who may invite it. No row is everyone. Read by hr_contact_ok and its owner''s envelope, written by hr_contact_set. No client grant.';
alter table public.account_contact enable row level security;
revoke all on public.account_contact from public, anon, authenticated, service_role;

insert into public.hr_account_data_map (tbl, col, purge, export, also, redact, why) values
  ('account_contact', 'user_id', 'fk', 'own', '{}', '{}', 'Who may whisper to them and invite them. Goes with the account by its foreign key.')
  on conflict (tbl, col) do update set purge = excluded.purge, export = excluded.export, also = excluded.also, redact = excluded.redact, why = excluded.why;

-- ── §2 THE RULE ──
create or replace function public.hr_contact_ok(p_from uuid, p_to uuid, p_kind text)
returns boolean language plpgsql stable set search_path = public, pg_catalog as $fn$
declare v_pick text;
begin
  -- CONTACT-PICKS (1682-contact-picks.sql): may p_from whisper to p_to, or invite it? The one place that decides.
  if p_kind is null or p_kind not in ('whispers', 'invites') then raise exception 'hr_contact_ok: no such kind %', p_kind; end if;
  if p_from is null or p_to is null then return false; end if;
  if p_from = p_to then return true; end if;
  select case p_kind when 'whispers' then c.whispers else c.invites end into v_pick from public.account_contact c where c.user_id = p_to;
  return case coalesce(v_pick, 'everyone') when 'everyone' then true when 'friends' then public.hr_social_friends(p_from, p_to) else false end;
end $fn$;

-- ── §3 THE SETTING ──
create or replace function public.hr_contact_set(p_slot int, p_whispers text, p_invites text)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_words constant text[] := array['everyone', 'friends', 'nobody'];
  v_uid uuid := auth.uid(); v_was public.account_contact%rowtype; v_w text; v_i text; v_changed boolean;
begin
  -- CONTACT-PICKS (1682-contact-picks.sql): the account's two picks, set from the hero on screen; the answer is that hero's envelope (rule 11).
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  perform public.hr_access_check();
  if p_slot is null or p_slot < 0 or p_slot > 5 then return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  if (p_whispers is null and p_invites is null) or not coalesce(p_whispers = any (c_words), true) or not coalesce(p_invites = any (c_words), true) then
    return jsonb_build_object('ok', false, 'error', 'bad_intent'); end if;
  if not exists (select 1 from public.player_state ps where ps.user_id = v_uid and ps.slot = p_slot) then
    return jsonb_build_object('ok', false, 'error', 'no_character'); end if;
  if not public.hr_rate_ok(v_uid, 'contact:set', 6, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  -- the row, made if there is none and then locked: two tabs at once each journal the change they made
  insert into public.account_contact (user_id) values (v_uid) on conflict (user_id) do nothing;
  select * into v_was from public.account_contact c where c.user_id = v_uid for update;
  v_w := coalesce(p_whispers, v_was.whispers); v_i := coalesce(p_invites, v_was.invites);
  v_changed := (v_w, v_i) is distinct from (v_was.whispers, v_was.invites);
  if v_changed then
    update public.account_contact set whispers = v_w, invites = v_i, updated_at = now() where user_id = v_uid;
    insert into public.player_ledger (user_id, slot, kind, intent, meta) values (v_uid, p_slot, 'presence', 'contact_set:' || v_w || ':' || v_i,
      jsonb_build_object('op', 'contact', 'from', jsonb_build_object('whispers', v_was.whispers, 'invites', v_was.invites),
                                          'to', jsonb_build_object('whispers', v_w, 'invites', v_i)));
  end if;
  return jsonb_build_object('ok', true, 'whispers', v_w, 'invites', v_i, 'changed', v_changed, 'envelope', public.hr_state_of(v_uid, p_slot));
end $fn$;

-- ── §4 WHAT THE PLAYER'S OWN SCREEN READS BACK ──
create or replace function public.hr_presence_view(p_user uuid, p_slot int)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
begin
  -- GROUND-PRESENCE (1045-ground-presence.sql): quiet only when every hero of the account is. plpgsql, not sql: PostgreSQL 17 plans a
  -- SET-clause SQL body again on every call, and hr_state_of reads this section every envelope (tests/settle-budget.mjs SB-3).
  -- CONTACT-PICKS (1682-contact-picks.sql): and the account's two picks; no row is everyone. One statement, the pick's one row joined by its key.
  return (select jsonb_build_object('quiet', coalesce(bool_and(coalesce(ps.presence_quiet, false)), false),
                                    'whispers', coalesce(min(c.whispers), 'everyone'), 'invites', coalesce(min(c.invites), 'everyone'))
            from public.player_state ps left join public.account_contact c on c.user_id = ps.user_id where ps.user_id = p_user);
end $fn$;
update public.hr_state_sections set note = '1045-ground-presence.sql: quiet presence for the account (every hero quiet), MM-20; 1682-contact-picks.sql: who may whisper to it and invite it'
 where key = 'presence';

do $grants$
declare v_sig text; v_role text;
begin
  foreach v_sig in array array['public.hr_contact_ok(uuid,uuid,text)', 'public.hr_contact_set(integer,text,text)', 'public.hr_presence_view(uuid,integer)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
  grant execute on function public.hr_contact_set(integer, text, text) to authenticated;
end $grants$;
delete from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname = 'hr_contact_set';
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_contact_set', 'p_slot integer, p_whispers text, p_invites text', 'authenticated',
   'added 1682-contact-picks (S-233): who may whisper to the caller''s account and invite it, each everyone, friends or nobody; journalled on change; answers with the envelope of p_slot (rule 11); 6/min; moves no value');

-- ── §5 SELF-CHECK (CLAUDE.md §4), executed and rolled back ──
-- (a) the table, the rule and the section are no client's; the verb is a player's alone; the row goes with its account and its map row stands;
-- (b) no row is everyone; a pick is kept, read back in the envelope and journalled once; a null leaves the other; a forged word changes nothing;
-- (c) the rule: friends lets an accepted friend and nobody else, nobody lets no other account, one's own account always may.
do $chk$
declare
  v_a constant uuid := '000000c0-0000-4000-a000-000000168201'; v_b constant uuid := '000000c0-0000-4000-a000-000000168202';
  v_u uuid; v_sig text; v_role text; v_bad text; v jsonb; v_n int;
begin
  -- (a)
  foreach v_role in array array['anon', 'authenticated', 'service_role'] loop
    if has_table_privilege(v_role, 'public.account_contact', 'select, insert, update, delete') then raise exception 'contact-picks §5(a): % reaches the picks'' table', v_role; end if;
    foreach v_sig in array array['public.hr_contact_ok(uuid,uuid,text)', 'public.hr_presence_view(uuid,integer)'] loop
      if has_function_privilege(v_role, v_sig, 'execute') then raise exception 'contact-picks §5(a): % may call %', v_role, v_sig; end if;
    end loop;
  end loop;
  if not has_function_privilege('authenticated', 'public.hr_contact_set(integer,text,text)', 'execute')
     or has_function_privilege('anon', 'public.hr_contact_set(integer,text,text)', 'execute') then raise exception 'contact-picks §5(a): the verb is not a player''s alone'; end if;
  if not (select c.relrowsecurity from pg_class c where c.oid = 'public.account_contact'::regclass)
     or exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'account_contact') then raise exception 'contact-picks §5(a): row security'; end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.account_contact'::regclass and contype = 'f' and confrelid = 'auth.users'::regclass and confdeltype = 'c')
     or not exists (select 1 from public.hr_account_data_map where tbl = 'account_contact' and col = 'user_id' and purge = 'fk' and export = 'own') then
    raise exception 'contact-picks §5(a): the picks outlive their account, or are left out of its data'; end if;
  if (select fn from public.hr_state_sections where key = 'presence') is distinct from 'hr_presence_view' then raise exception 'contact-picks §5(a): the section'; end if;
  begin
    foreach v_u in array array[v_a, v_b] loop
      perform set_config('request.jwt.claim.sub', v_u::text, true);
      insert into auth.users (id) values (v_u) on conflict (id) do nothing;
      insert into public.profiles (id, display_name) values (v_u, 'Probe ' || right(v_u::text, 1)) on conflict (id) do update set display_name = excluded.display_name;
      insert into public.hr_access_allowlist (user_id, note) values (v_u, 'contact-picks probe') on conflict (user_id) do nothing;
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'contact-picks: hr_create_character refused: %', v; end if;
    end loop;
    -- (b), as B
    if public.hr_state_of(v_b, 0)->'presence' is distinct from '{"quiet": false, "whispers": "everyone", "invites": "everyone"}'::jsonb then
      raise exception 'contact-picks §5(b): with no row the envelope reads %', public.hr_state_of(v_b, 0)->'presence'; end if;
    if not public.hr_contact_ok(v_a, v_b, 'whispers') or not public.hr_contact_ok(v_a, v_b, 'invites') then raise exception 'contact-picks §5(b): no row is not everyone'; end if;
    delete from public.hr_rate_counters where user_id = v_b;
    v := public.hr_contact_set(0, 'friends', null);
    if v - 'envelope' is distinct from '{"ok": true, "whispers": "friends", "invites": "everyone", "changed": true}'::jsonb
       or v->'envelope'->'presence' is distinct from '{"quiet": false, "whispers": "friends", "invites": "everyone"}'::jsonb then
      raise exception 'contact-picks §5(b): the pick answered % with %', v - 'envelope', v->'envelope'->'presence'; end if;
    v := public.hr_contact_set(0, 'friends', 'everyone');
    select count(*) into v_n from public.player_ledger l where l.user_id = v_b and l.kind = 'presence' and l.intent like 'contact_set:%';
    if v->>'changed' is distinct from 'false' or v_n <> 1 then raise exception 'contact-picks §5(b): the same pick again answered changed %, with % journal rows', v->>'changed', v_n; end if;
    delete from public.hr_rate_counters where user_id = v_b;
    foreach v_bad in array array['Nobody', '', 'none', 'everyone '] loop
      if public.hr_contact_set(0, v_bad, 'nobody')->>'error' is distinct from 'bad_intent' or public.hr_contact_set(0, 'nobody', v_bad)->>'error' is distinct from 'bad_intent' then
        raise exception 'contact-picks §5(b): the word "%" was taken', v_bad; end if;
    end loop;
    if public.hr_contact_set(0, null, null)->>'error' is distinct from 'bad_intent' or public.hr_contact_set(null, 'nobody', null)->>'error' is distinct from 'bad_slot'
       or public.hr_contact_set(1, 'nobody', null)->>'error' is distinct from 'no_character' then raise exception 'contact-picks §5(b): an empty intent or another slot was taken'; end if;
    if (select (c.whispers, c.invites)::text from public.account_contact c where c.user_id = v_b) is distinct from '(friends,everyone)' then
      raise exception 'contact-picks §5(b): a refused press moved a pick'; end if;
    -- (c)
    insert into public.friend_requests (from_id, to_id) values (v_a, v_b);
    if public.hr_contact_ok(v_a, v_b, 'whispers') or not public.hr_contact_ok(v_a, v_b, 'invites') then raise exception 'contact-picks §5(c): friends, asked by someone whose request waits'; end if;
    delete from public.friend_requests where from_id = v_a;
    insert into public.friend_links (user_lo, user_hi) values (v_a, v_b);
    if not public.hr_contact_ok(v_a, v_b, 'whispers') then raise exception 'contact-picks §5(c): a friend is shut out'; end if;
    v := public.hr_contact_set(0, 'nobody', 'nobody');
    if v->>'ok' is distinct from 'true' or public.hr_contact_ok(v_a, v_b, 'whispers') or public.hr_contact_ok(v_a, v_b, 'invites') then
      raise exception 'contact-picks §5(c): nobody let a friend through (%)', v - 'envelope'; end if;
    if not public.hr_contact_ok(v_b, v_b, 'whispers') or not public.hr_contact_ok(v_b, v_b, 'invites') or not public.hr_contact_ok(v_b, v_a, 'whispers') then
      raise exception 'contact-picks §5(c): the picks shut their own account out, or shut another''s'; end if;
    raise exception using errcode = 'HR682', message = 'contact-picks self-check complete - rolling back';
  exception when sqlstate 'HR682' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id in (v_a, v_b)) or exists (select 1 from public.account_contact where user_id in (v_a, v_b)) then
    raise exception 'contact-picks: a probe account leaked'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice '1682-contact-picks: the picks are their owner''s, no row is everyone, and one rule reads them; all green';
end $chk$;
