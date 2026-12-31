-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3900-clan-doors.sql — A CLAN IS SEEN: WHO IS ACTIVE, HOW MANY ARE OPEN, WHO JOINED
--
-- STATUS: supabase/migration-notes/3900-clan-doors.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name. Before 3901 and 3902, which use §1 and restate §2.
-- splices: public.hr_clan_browser(text,integer), public.hr_clan_roster()
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- WHY. Read on live 2026-12-31: 3 clans, all open, 5 members; 19 of the 24 accounts that hunted that week were in none, and no clan had a line of chat.
--   A clan's card said how many are in it, never whether anyone plays; nobody in no clan is told one is open; a new member arrives without a word.
-- WHAT. (1) hr_clan_card says `active` (members who hunted in 3 days) and `online` (never a member that hides). (2) The browser lists the clans with the
--   most active members first. (3) hr_clan_roster hands `hr_clan_roster_more`'s keys on: in no clan, `open_clans`, how many open clans with room have an
--   active member. Later files add their own keys there, so the roster itself is not edited again. (4) A member seated beside others is one line in the
--   clan's chat, and one word to each member online (hr_clan_nudge, kind `joined`).
-- EXPLOIT SURFACE: no client verb, grant or value. Two counts more on a public card; a hidden member counts in `active` as it does in `members`.
-- COST: the browser reads one index row a member of every clan. The roster is read as often as before.
-- EDGE: none. CLIENT: either order; an older page ignores the keys and the word.
-- REVERSIBLE: drop the trigger and §1/§2's functions, re-apply hr_clan_card and hr_clan_browser (1572) and hr_clan_roster (1572, then 3262).
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 WHO HUNTED LATELY ─────────────────────────────────────────────────────
create or replace function public.hr_clan_hunted(p_user uuid, p_days int)
returns boolean language sql stable security definer set search_path = public, pg_catalog as $fn$
  -- CLAN-DOORS (3900-clan-doors.sql): a hunt open now, or begun in the last p_days days. The Training Yard and town work are no hunt.
  select exists (select 1 from public.hunt_sessions h where h.user_id = p_user and h.ended_at is null and h.hunt_id not like 'training\_%')
      or exists (select 1 from public.hunt_sessions h where h.user_id = p_user and h.entered_at > now() - make_interval(days => p_days) and h.hunt_id not like 'training\_%')
$fn$;

create or replace function public.hr_clan_card(p_clan uuid)
returns jsonb language sql stable security definer set search_path = public, pg_catalog as $fn$
  -- CLAN-DOORS (3900-clan-doors.sql): `active` and `online`. CLAN-BASICS (1572-clan-basics.sql): member_cap is the rule's.
  select jsonb_build_object('id', c.id, 'name', c.name, 'tag', c.tag, 'join_policy', c.join_policy,
           'members', (select count(*)::int from public.clan_members m where m.clan_id = c.id),
           'member_cap', public.hr_clan_cap(),
           'active', (select count(*)::int from public.clan_members m where m.clan_id = c.id and public.hr_clan_hunted(m.user_id, 3)),
           'online', (select count(*)::int from public.clan_members m join public.social_presence sp on sp.user_id = m.user_id and sp.seen_at > now() - interval '75 seconds'
                       where m.clan_id = c.id and not coalesce((select ps.presence_quiet from public.player_state ps
                                                                 where ps.user_id = m.user_id and ps.slot = public.hr_social_slot(m.user_id)), false)),
           'leader', (select public.hr_social_name(m.user_id) from public.clan_members m where m.clan_id = c.id and m.role = 'leader' limit 1),
           'founded_ms', floor(extract(epoch from c.created_at) * 1000)::bigint)
    from public.clans c where c.id = p_clan
$fn$;

-- ── §2 WHAT ELSE THE ROSTER SAYS ─────────────────────────────────────────────
create or replace function public.hr_clan_roster_more(p_user uuid, p_clan uuid)
returns jsonb language sql stable security definer set search_path = public, pg_catalog as $fn$
  -- CLAN-DOORS (3900-clan-doors.sql): keys other files add to hr_clan_roster's answer. Never null.
  select case when p_clan is null then jsonb_build_object('open_clans', (
           select count(*)::int from public.clans c where c.join_policy = 'open'
              and (select count(*) from public.clan_members m where m.clan_id = c.id) < public.hr_clan_cap()
              and exists (select 1 from public.clan_members m where m.clan_id = c.id and public.hr_clan_hunted(m.user_id, 3))))
         else '{}'::jsonb end
$fn$;

do $mig$
declare v_def text; v_md5 text; v_fn text; v_pin text; v_was text; v_now text; r record;
begin
  for r in select * from (values
    ('public.hr_clan_roster()', 'c8e06c3d7f96ee5c5c4a818315cddeff', array[
      'return jsonb_build_object(''ok'', true, ''clan'', null,', 'return public.hr_clan_roster_more(v_uid, null) || jsonb_build_object(''ok'', true, ''clan'', null,',
      'return jsonb_build_object(''ok'', true, ''clan'', public.hr_clan_card(v_me.clan_id),', 'return public.hr_clan_roster_more(v_uid, v_me.clan_id) || jsonb_build_object(''ok'', true, ''clan'', public.hr_clan_card(v_me.clan_id),',
      '  -- CLAN-LEVEL (3262-clan-level-of-hero.sql)', '  -- CLAN-DOORS (3900-clan-doors.sql): hr_clan_roster_more''s keys beside its own.' || chr(10) || '  -- CLAN-LEVEL (3262-clan-level-of-hero.sql)']),
    ('public.hr_clan_browser(text,integer)', 'd786c256a71219c50b3201a71cda8cae', array[
      'row_number() over (order by (select count(*)', 'row_number() over (order by (select count(*) from public.clan_members a where a.clan_id = c.id and public.hr_clan_hunted(a.user_id, 3)) desc, (select count(*)',
      '  -- CLAN-BASICS (1572-clan-basics.sql)', '  -- CLAN-DOORS (3900-clan-doors.sql): the clans with the most active members first.' || chr(10) || '  -- CLAN-BASICS (1572-clan-basics.sql)'])) as x(fn, pin, edits) loop
    v_fn := r.fn; v_pin := r.pin;
    select replace(pg_get_functiondef(p.oid), chr(13), ''), md5(replace(p.prosrc, chr(13), '')) into v_def, v_md5 from pg_proc p where p.oid = to_regprocedure(v_fn);
    if v_def is null then raise exception 'CLAN-DOORS: % is missing', v_fn; end if;
    continue when position('(3900-clan-doors.sql)' in v_def) > 0;   -- in already: a second apply changes nothing
    if v_md5 is distinct from v_pin then raise exception 'CLAN-DOORS: % is not the body this file edits (md5 %); re-derive', v_fn, v_md5; end if;
    for i in 1 .. array_length(r.edits, 1) / 2 loop
      v_was := r.edits[2 * i - 1]; v_now := r.edits[2 * i];
      if (length(v_def) - length(replace(v_def, v_was, ''))) <> length(v_was) then raise exception 'CLAN-DOORS: % does not hold % once', v_fn, v_was; end if;
      v_def := replace(v_def, v_was, v_now);
    end loop;
    execute v_def;
  end loop;
end $mig$;

-- ── §3 A NEW MEMBER IS SAID ──────────────────────────────────────────────────
create or replace function public.hr_clan_joined_trg()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_c public.clans%rowtype; v_name text; v_u uuid;
begin
  -- CLAN-DOORS (3900-clan-doors.sql): one line in the clan's chat and one word to who is online. Never in the way of the seat itself.
  begin
    if not exists (select 1 from public.clan_members m where m.clan_id = new.clan_id and m.user_id <> new.user_id) then return null; end if;   -- its founder
    select * into v_c from public.clans where id = new.clan_id;
    v_name := public.hr_social_name(new.user_id);
    if v_c.id is null or v_name is null then return null; end if;
    perform public.hr_clan_notice(new.clan_id, v_name, 'joined the clan.');
    for v_u in select m.user_id from public.clan_members m where m.clan_id = new.clan_id and m.user_id <> new.user_id loop
      perform public.hr_clan_nudge(v_u, new.user_id, jsonb_build_object('kind', 'joined', 'clan', v_c.name, 'tag', v_c.tag, 'by', v_name));
    end loop;
  exception when others then raise warning 'hr_clan_joined_trg: % (%)', new.clan_id, sqlerrm;
  end;
  return null;
end $fn$;
drop trigger if exists hr_clan_joined on public.clan_members;
create trigger hr_clan_joined after insert on public.clan_members for each row execute function public.hr_clan_joined_trg();

do $grants$
declare v_sig text; v_role text;
begin
  foreach v_sig in array array['public.hr_clan_hunted(uuid,int)', 'public.hr_clan_card(uuid)', 'public.hr_clan_roster_more(uuid,uuid)', 'public.hr_clan_joined_trg()'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
end $grants$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe row rolled back ───────
--   k0 no client role runs an internal function; the roster and the browser still answer a player
--   k1 the card counts who hunted; the active clan is listed before a larger one nobody plays; a player in no clan is told how many are open
--   k2 the founder's seat says nothing, the second member's says one line and the seat stands
do $chk$
declare
  c_u constant uuid[] := array['000000c0-0000-4000-a000-000003900001', '000000c0-0000-4000-a000-000003900002', '000000c0-0000-4000-a000-000003900003', '000000c0-0000-4000-a000-000003900004']::uuid[];
  v_t text; v_i int; v_a uuid; v_b uuid; v jsonb; v_open int;
begin
  foreach v_t in array array['public.hr_clan_hunted(uuid,int)', 'public.hr_clan_card(uuid)', 'public.hr_clan_roster_more(uuid,uuid)', 'public.hr_clan_joined_trg()'] loop
    if has_function_privilege('authenticated', v_t, 'execute') or has_function_privilege('anon', v_t, 'execute') then raise exception 'clan-doors k0: a client runs %', v_t; end if;
  end loop;
  if not has_function_privilege('authenticated', 'public.hr_clan_roster()', 'execute') or not has_function_privilege('authenticated', 'public.hr_clan_browser(text,integer)', 'execute') then
    raise exception 'clan-doors k0: a player can no longer read clans'; end if;
  begin
    for v_i in 1 .. 4 loop
      insert into auth.users (id) values (c_u[v_i]) on conflict (id) do nothing;
      insert into public.hr_access_allowlist (user_id, note) values (c_u[v_i], '3900 §4 probe') on conflict (user_id) do nothing;
      perform set_config('request.jwt.claim.sub', c_u[v_i]::text, true), set_config('request.jwt.claims', jsonb_build_object('sub', c_u[v_i], 'role', 'authenticated')::text, true);
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'clan-doors harness: hr_create_character refused: %', v; end if;
    end loop;
    v_open := coalesce((public.hr_clan_roster_more(c_u[4], null)->>'open_clans')::int, -1);
    insert into public.clans (name, tag, created_by, join_policy) values ('Zq Doors Quiet', 'ZQQ', c_u[1], 'open') returning id into v_a;
    insert into public.clans (name, tag, created_by, join_policy) values ('Zq Doors Loud', 'ZQL', c_u[3], 'open') returning id into v_b;
    insert into public.clan_members (clan_id, user_id, role) values (v_a, c_u[1], 'leader'), (v_b, c_u[3], 'leader');
    if exists (select 1 from public.chat_messages c where c.channel in ('clan:' || v_a, 'clan:' || v_b)) then raise exception 'clan-doors k2: a founder was announced'; end if;
    insert into public.clan_members (clan_id, user_id, role) values (v_a, c_u[2], 'member');
    if (select count(*) from public.chat_messages c where c.channel = 'clan:' || v_a and c.from_id is null and c.body = 'joined the clan.') <> 1 then raise exception 'clan-doors k2: the second member was not said once'; end if;
    insert into public.hunt_sessions (user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at, ended_at, end_reason)
      values (c_u[3], 0, 'millrace_sewer', now() - interval '1 day', now() - interval '1 day', now() - interval '1 day', now() - interval '1 day', now() - interval '20 hours', 'left');
    perform set_config('request.jwt.claim.sub', c_u[4]::text, true);
    if (public.hr_clan_card(v_a)->>'active')::int <> 0 or (public.hr_clan_card(v_b)->>'active')::int <> 1 then raise exception 'clan-doors k1: active reads % and %', public.hr_clan_card(v_a), public.hr_clan_card(v_b); end if;
    v := public.hr_clan_browser('Zq Doors', 10);
    if v->'clans'->0->>'tag' is distinct from 'ZQL' or jsonb_array_length(v->'clans') <> 2 then raise exception 'clan-doors k1: the list opens on %', v->'clans'->0; end if;
    if (public.hr_clan_roster()->>'open_clans')::int is distinct from v_open + 1 then raise exception 'clan-doors k1: % open clans, was %', public.hr_clan_roster()->>'open_clans', v_open; end if;
    raise exception 'hr3900-selfcheck-ok';
  exception when others then
    if sqlerrm <> 'hr3900-selfcheck-ok' then raise; end if;
  end;
  perform set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true);
end $chk$;
