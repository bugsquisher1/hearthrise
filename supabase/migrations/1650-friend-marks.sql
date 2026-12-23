-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1650-friend-marks.sql — FAVORITES, NOTES, A FRIEND'S CLAN AND A FRIEND'S HEROES (the approved Friends window, owner 2026-12-22).
--
-- STATUS: supabase/migration-notes/1650-friend-marks.sql.json (STAGED until the Coordinator applies it).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-215.
-- ORDER: after 1586-friend-main-hero.sql (hr_social_state's image, hr_social_quiet) and 1322-account-privacy.sql (hr_account_data_map).
--
-- ── THE CONTRACT ────────────────────────────────────────────────────────────
--   friend_marks (NEW)   one row an account and friend: a favorite and a note of 90 characters. The writer's alone: no client grant, no other
--                        account's read carries it, and a friendship that ends (removed, blocked, an account deleted) takes both sides' rows.
--   hr_friend_mark(p_target, p_favorite, p_note) -> { ok, id, favorite, note }   CLIENT. null leaves a value alone, an empty note clears it.
--                        not_friends · too_long · bad_intent · rate_limited (30 a minute). Absolute values: a repeat says the same.
--   hr_friend_heroes(p_target) -> { ok, id, clan, heroes: [{ slot, name, level, role, outfit, colors }] }   CLIENT, asked when a row is picked.
--                        A friend: each hero that does not hide, first hero first; none when the player hides. Someone who asked to be a
--                        friend: the one hero their request names. Anyone else: not_friends. 30 a minute.
--   hr_social_state      friends[] + favorite, note, clan { name, tag } or null; incoming[] + level, role. Nothing else moves (seen_min is 1534's).
--
-- ── WHAT HIDING KEEPS ───────────────────────────────────────────────────────
--   A player that hides (hr_social_quiet) shows a friend no heroes and no clan, as it shows no `online`, `doing` or `seen_min`. A hero that hides by
--   itself is left out. A friend can guess at hiding from an empty list, as 1534 already says of the time.
-- SECURITY: no value moves. The note is the writer's own text and reaches no other player, so it meets no word filter. It is in the
--   writer's data download and never in the friend's (hr_account_data_map).
-- COST: hr_social_state is polled every 30 s, so a friend's row gains three reads by unique key (the marks, the clan seat, the clan) and no hero is read there. The heroes are one press.
-- EDGE: none. CLIENT: none has to land first or after.
-- REVERSIBLE: re-run 1534's hr_social_state with 1586's hiding line; drop the two verbs, their baseline rows, the trigger, the helpers and the table.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 THE PIN: the image this file was written over, or this file's own (a second apply) ──
do $mig$
declare v_src text;
begin
  if to_regprocedure('public.hr_social_quiet(uuid)') is null or to_regclass('public.hr_account_data_map') is null then
    raise exception 'PRECONDITION: apply 1586-friend-main-hero.sql and 1322-account-privacy.sql first'; end if;
  v_src := (select replace(prosrc, chr(13), '') from pg_proc where oid = to_regprocedure('public.hr_social_state(integer)'));
  if v_src is null then raise exception 'PIN: hr_social_state is missing'; end if;
  if md5(v_src) is distinct from '6837bca948d1da925e9602f365a2bb5f' and position('FRIEND-MARKS (1650-friend-marks.sql)' in v_src) = 0 then
    raise exception 'PIN: hr_social_state is neither the image this file was written over nor its own: md5 % - another file moved it; re-derive', md5(v_src); end if;
end $mig$;

-- ── §1 THE MARKS ──
create table if not exists public.friend_marks (
  user_id    uuid        not null references auth.users (id) on delete cascade,
  friend_id  uuid        not null references auth.users (id) on delete cascade,
  favorite   boolean     not null default false,
  note       text        check (length(note) between 1 and 90),
  updated_at timestamptz not null default now(),
  primary key (user_id, friend_id),
  check (user_id <> friend_id)
);
create index if not exists friend_marks_friend on public.friend_marks (friend_id);
comment on table public.friend_marks is '1650-friend-marks.sql: an account''s own favorite and note on a friend. Read and written for its writer alone (hr_friend_mark, hr_social_state). No client grant.';
alter table public.friend_marks enable row level security;
revoke all on public.friend_marks from public, anon, authenticated, service_role;

insert into public.hr_account_data_map (tbl, col, purge, export, also, redact, why) values
  ('friend_marks', 'user_id', 'fk', 'own', '{}', '{}', 'Their favorites and notes on friends. Go with the account by its foreign key.'),
  ('friend_marks', 'friend_id', 'fk', 'no', '{}', '{}', 'Another player''s private note on them. Goes with either account.')
  on conflict (tbl, col) do update set purge = excluded.purge, export = excluded.export, also = excluded.also, redact = excluded.redact, why = excluded.why;

-- a friendship that ends takes both sides' marks: every path that ends one deletes its friend_links row
create or replace function public.hr_friend_marks_clear()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
begin
  delete from public.friend_marks where (user_id = old.user_lo and friend_id = old.user_hi) or (user_id = old.user_hi and friend_id = old.user_lo);
  return null;
end $fn$;
create or replace trigger hr_friend_marks_clear after delete on public.friend_links for each row execute function public.hr_friend_marks_clear();

-- ── §2 WHAT ANOTHER PLAYER'S SCREEN DRAWS ──
create or replace function public.hr_social_look(p_user uuid, p_slot integer)
returns jsonb language sql stable set search_path = public, pg_catalog as $fn$
  -- FRIEND-MARKS (1650-friend-marks.sql): the outfit a hero wears (null: its role's own), its role and its four colors, as the town draws them.
  select jsonb_build_object(
    'outfit', (select po.outfit_id from public.player_outfits po where po.user_id = p_user and po.slot = p_slot
                and po.outfit_id = any (public.hr_outfit_owned(p_user, p_slot))),
    'role', public.hr_role_view(p_user, p_slot)->>'id',
    'colors', (select nullif(po.base_colors, '{}'::jsonb) from public.player_outfits po where po.user_id = p_user and po.slot = p_slot))
$fn$;
create or replace function public.hr_social_clan(p_user uuid)
returns jsonb language sql stable set search_path = public, pg_catalog as $fn$
  -- FRIEND-MARKS (1650-friend-marks.sql): the clan an account is in, null for none. The caller asks hr_social_quiet first.
  select jsonb_build_object('name', c.name, 'tag', c.tag) from public.clan_members m join public.clans c on c.id = m.clan_id where m.user_id = p_user limit 1
$fn$;

-- ── §3 THE LIST, restated whole ──
create or replace function public.hr_social_state(p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
as $fn$
declare
  c_floor constant interval := interval '20 seconds';
  c_online constant interval := interval '75 seconds';
  v_uid uuid := auth.uid();
begin
  -- FRIEND-MARKS (1650-friend-marks.sql): a friend's row carries the caller's own favorite and note, and the friend's clan unless it hides;
  -- a request carries the Level and role of the hero it names.
  -- MAIN-HERO (1586-friend-main-hero.sql): who hides is hr_social_quiet's.
  -- LAST-ONLINE (1534-friend-last-online.sql): a friend that is not online and does not hide says `seen_min`, how long ago it was, whole minutes
  -- under an hour, whole hours under a day, whole days after. One that hides says what it said before: not online, and nothing else.
  -- SOCIAL-PASS: the 2026-10-25 body.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  perform public.hr_access_check();
  if p_slot is null or p_slot < 0 or p_slot > 5 then return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  if not public.hr_rate_ok(v_uid, 'social:read', 20, interval '1 minute') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    insert into public.social_presence as sp (user_id, slot, seen_at) values (v_uid, p_slot, now())
    on conflict (user_id) do update set slot = excluded.slot, seen_at = excluded.seen_at
      where sp.seen_at < now() - c_floor or sp.slot <> excluded.slot;
  end if;
  return jsonb_build_object('ok', true, 'me', v_uid,
    'friends', coalesce((
      select jsonb_agg(public.hr_social_person(f.other)
               || jsonb_build_object('favorite', coalesce(k.favorite, false), 'note', k.note,
                                     'clan', case when c.id is not null and not q.quiet then jsonb_build_object('name', c.name, 'tag', c.tag) end)
               || case when q.quiet then jsonb_build_object('online', false, 'doing', null)
                       else jsonb_build_object('online', coalesce(sp.seen_at > now() - c_online, false),
                                               'doing', public.hr_social_doing(f.other))
                            || case when sp.seen_at <= now() - c_online then jsonb_build_object('seen_min', (
                                 select case when a.m < 60 then a.m when a.m < 1440 then a.m / 60 * 60 else a.m / 1440 * 1440 end
                                   from (select floor(extract(epoch from (now() - sp.seen_at)) / 60)::int as m) a)) else '{}'::jsonb end end
             order by public.hr_social_name(f.other), f.other)
        from (select case when l.user_lo = v_uid then l.user_hi else l.user_lo end as other
                from public.friend_links l where l.user_lo = v_uid or l.user_hi = v_uid) f
        left join public.social_presence sp on sp.user_id = f.other
        left join public.friend_marks k on k.user_id = v_uid and k.friend_id = f.other
        left join public.clan_members cm on cm.user_id = f.other
        left join public.clans c on c.id = cm.clan_id
        cross join lateral (select public.hr_social_quiet(f.other) as quiet) q), '[]'::jsonb),
    'incoming', coalesce((select jsonb_agg(public.hr_social_person(r.from_id)
                                           || jsonb_build_object('level', public.hr_level_of(r.from_id, public.hr_social_slot(r.from_id)),
                                                                 'role', public.hr_role_view(r.from_id, public.hr_social_slot(r.from_id))->>'id') order by r.created_at)
                            from public.friend_requests r where r.to_id = v_uid), '[]'::jsonb),
    'outgoing', coalesce((select jsonb_agg(public.hr_social_person(r.to_id) order by r.created_at)
                            from public.friend_requests r where r.from_id = v_uid), '[]'::jsonb),
    'blocks', coalesce((select jsonb_agg(public.hr_social_person(b.blocked_id) order by b.created_at)
                          from public.chat_blocks b where b.blocker_id = v_uid), '[]'::jsonb));
end $fn$;

-- ── §4 THE TWO VERBS ──
create or replace function public.hr_friend_mark(p_target text, p_favorite boolean, p_note text)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_max constant int := 90;
  v_uid uuid := auth.uid(); v_t uuid; v_note text; v_k public.friend_marks%rowtype;
begin
  -- FRIEND-MARKS (1650-friend-marks.sql)
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  perform public.hr_access_check();
  if p_favorite is null and p_note is null then return jsonb_build_object('ok', false, 'error', 'bad_intent'); end if;
  if not public.hr_rate_ok(v_uid, 'friend:mark', 30, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  -- one line: a line break or a control character is a space
  v_note := btrim(regexp_replace(left(coalesce(p_note, ''), 1000), '[[:cntrl:][:space:]]+', ' ', 'g'));
  if length(p_note) > 1000 or length(v_note) > c_max then return jsonb_build_object('ok', false, 'error', 'too_long', 'max', c_max); end if;
  v_t := public.hr_social_resolve(p_target);
  -- the friendship, held to the end of this call: a removal at the same moment waits, then takes this row too
  perform 1 from public.friend_links l where l.user_lo = least(v_uid, v_t) and l.user_hi = greatest(v_uid, v_t) for key share;
  if v_t is null or not found then return jsonb_build_object('ok', false, 'error', 'not_friends'); end if;
  insert into public.friend_marks as k (user_id, friend_id, favorite, note) values (v_uid, v_t, coalesce(p_favorite, false), nullif(v_note, ''))
    on conflict (user_id, friend_id) do update
      set favorite = coalesce(p_favorite, k.favorite), note = case when p_note is null then k.note else excluded.note end, updated_at = now()
    returning * into v_k;
  if not v_k.favorite and v_k.note is null then delete from public.friend_marks where user_id = v_uid and friend_id = v_t; end if;
  return jsonb_build_object('ok', true, 'id', v_t, 'favorite', v_k.favorite, 'note', v_k.note);
end $fn$;

create or replace function public.hr_friend_heroes(p_target text)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_uid uuid := auth.uid(); v_t uuid; v_friend boolean; v_quiet boolean; v_first int;
begin
  -- FRIEND-MARKS (1650-friend-marks.sql): only the fields listed in the file header, and only of a friend or of someone whose request stands.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  perform public.hr_access_check();
  if not public.hr_rate_ok(v_uid, 'friend:heroes', 30, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_t := public.hr_social_resolve(p_target);
  v_friend := v_t is not null and public.hr_social_friends(v_uid, v_t);
  if v_t is null or not (v_friend or exists (select 1 from public.friend_requests r where r.from_id = v_t and r.to_id = v_uid)) then
    return jsonb_build_object('ok', false, 'error', 'not_friends'); end if;
  v_quiet := public.hr_social_quiet(v_t);
  v_first := public.hr_social_slot(v_t);
  return jsonb_build_object('ok', true, 'id', v_t, 'clan', case when not v_quiet then public.hr_social_clan(v_t) end,
    'heroes', coalesce((select jsonb_agg(jsonb_build_object('slot', ps.slot, 'name', left(public.hr_character_name(v_t, ps.slot), 24),
                                                            'level', public.hr_level_of(v_t, ps.slot)) || public.hr_social_look(v_t, ps.slot) order by ps.slot)
                          from public.player_state ps
                         where ps.user_id = v_t
                           and case when v_friend then not v_quiet and not coalesce(ps.presence_quiet, false) else ps.slot = v_first end), '[]'::jsonb));
end $fn$;

do $grants$
declare v_sig text; v_role text;
begin
  foreach v_sig in array array['public.hr_friend_marks_clear()', 'public.hr_social_look(uuid,integer)', 'public.hr_social_clan(uuid)',
                               'public.hr_friend_mark(text,boolean,text)', 'public.hr_friend_heroes(text)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
  grant execute on function public.hr_friend_mark(text, boolean, text) to authenticated;
  grant execute on function public.hr_friend_heroes(text) to authenticated;
end $grants$;
delete from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname in ('hr_friend_mark', 'hr_friend_heroes');
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_friend_mark', 'p_target text, p_favorite boolean, p_note text', 'authenticated', 'added 1650-friend-marks: the caller''s own favorite and note on an accepted friend; seen by nobody else; 30/min'),
  ('hr_friend_heroes', 'p_target text', 'authenticated', 'added 1650-friend-marks: a friend''s heroes that do not hide, or the hero a waiting request names; read only; 30/min');

-- ── §5 SELF-CHECK (CLAUDE.md §4), executed and rolled back ──
-- (a) a stranger marks and reads nobody; (b) a mark is the writer's alone, null leaves it, '' clears it, 91 characters are refused; (c) a request shows one
-- hero, a friend each that does not hide, a player that hides none and no clan; (d) the friendship's end takes both sides' marks.
do $chk$
declare
  v_a constant uuid := '000000c0-0000-4000-a000-000000165001'; v_b constant uuid := '000000c0-0000-4000-a000-000000165002'; v jsonb; v_u uuid; v_clan uuid;
begin
  if has_table_privilege('authenticated', 'public.friend_marks', 'select') then raise exception 'friend-marks §5: a client role reads the marks'; end if;
  begin
    foreach v_u in array array[v_a, v_b] loop
      perform set_config('request.jwt.claim.sub', v_u::text, true);
      insert into auth.users (id) values (v_u) on conflict (id) do nothing;
      insert into public.profiles (id, display_name) values (v_u, 'Probe ' || right(v_u::text, 1)) on conflict (id) do update set display_name = excluded.display_name;
      insert into public.hr_access_allowlist (user_id, note) values (v_u, 'friend-marks probe') on conflict (user_id) do nothing;
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'friend-marks: hr_create_character refused: %', v; end if;
    end loop;
    insert into public.player_state (user_id, slot) values (v_b, 1), (v_b, 2);
    update public.player_state set presence_quiet = (slot = 2) where user_id = v_b;
    insert into public.clans (name, created_by, tag) values ('Probe Clan 1650', v_b, 'PRB') returning id into v_clan;
    insert into public.clan_members (clan_id, user_id, role) values (v_clan, v_b, 'leader');
    perform set_config('request.jwt.claim.sub', v_a::text, true);
    -- (a)
    if public.hr_friend_mark(v_b::text, true, null)->>'error' is distinct from 'not_friends' or public.hr_friend_heroes(v_b::text)->>'error' is distinct from 'not_friends' then
      raise exception 'friend-marks §5(a): a stranger was answered'; end if;
    -- (c) the request
    insert into public.friend_requests (from_id, to_id) values (v_b, v_a);
    v := public.hr_friend_heroes(v_b::text);
    if jsonb_array_length(v->'heroes') <> 1 or (v #>> '{heroes,0,slot}') <> '0' then raise exception 'friend-marks §5(c): a request shows %', v; end if;
    v := public.hr_social_state(0)->'incoming'->0;
    if (v->>'level')::int < 1 or v->>'role' is null then raise exception 'friend-marks §5(c): a request reads %', v; end if;
    delete from public.friend_requests where to_id = v_a;
    insert into public.friend_links (user_lo, user_hi) values (v_a, v_b);
    -- (b)
    v := public.hr_friend_mark(v_b::text, true, E'  Tank for\nBellstone  ');
    if v is distinct from jsonb_build_object('ok', true, 'id', v_b, 'favorite', true, 'note', 'Tank for Bellstone') then raise exception 'friend-marks §5(b): the mark answered %', v; end if;
    v := public.hr_friend_mark(v_b::text, false, null);
    if v->>'note' is distinct from 'Tank for Bellstone' or v->>'favorite' <> 'false' then raise exception 'friend-marks §5(b): a null note moved it: %', v; end if;
    if public.hr_friend_mark(v_b::text, null, repeat('x', 91))->>'error' is distinct from 'too_long' then raise exception 'friend-marks §5(b): 91 characters were kept'; end if;
    v := public.hr_social_state(0)->'friends'->0;
    if v->>'note' is distinct from 'Tank for Bellstone' or v->'clan' is distinct from '{"name": "Probe Clan 1650", "tag": "PRB"}'::jsonb then raise exception 'friend-marks §5(b): the row reads %', v; end if;
    perform set_config('request.jwt.claim.sub', v_b::text, true);
    if public.hr_social_state(0)::text like '%Bellstone%' then raise exception 'friend-marks §5(b): the friend reads the note on them'; end if;
    v := public.hr_friend_mark(v_a::text, true, null);
    perform set_config('request.jwt.claim.sub', v_a::text, true);
    v := public.hr_friend_mark(v_b::text, null, '');
    if v->'note' <> 'null'::jsonb or exists (select 1 from public.friend_marks where user_id = v_a) then raise exception 'friend-marks §5(b): an emptied mark stays: %', v; end if;
    -- (c) the friend
    v := public.hr_friend_heroes(v_b::text);
    if (select string_agg(h->>'slot', ',') from jsonb_array_elements(v->'heroes') h) is distinct from '0,1' or v->'clan'->>'tag' is distinct from 'PRB' then
      raise exception 'friend-marks §5(c): a friend shows %', v; end if;
    update public.player_state set presence_quiet = true where user_id = v_b;
    v := public.hr_friend_heroes(v_b::text);
    if v->'heroes' <> '[]'::jsonb or v->'clan' <> 'null'::jsonb then raise exception 'friend-marks §5(c): a player that hides shows %', v; end if;
    v := public.hr_social_state(0)->'friends'->0;
    if v->'clan' <> 'null'::jsonb or v ? 'seen_min' or v->>'online' <> 'false' then raise exception 'friend-marks §5(c): the row of a player that hides reads %', v; end if;
    -- (d)
    v := public.hr_friend_mark(v_b::text, true, 'gone soon');
    v := public.hr_friend_remove(v_b::text);
    if exists (select 1 from public.friend_marks where v_a in (user_id, friend_id)) then raise exception 'friend-marks §5(d): a mark outlived the friendship'; end if;
    raise exception using errcode = 'HR650', message = 'friend-marks self-check complete - rolling back';
  exception when sqlstate 'HR650' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id in (v_a, v_b)) then raise exception 'friend-marks: a probe account leaked'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice '1650-friend-marks: marks are their writer''s alone, and hiding holds; all green';
end $chk$;
