-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1651-party-people-names.sql — WHOSE HERO SITS IN A SEAT, AND WHO A JOIN WOULD BRING (the approved Party window, owner 2026-12-22).
--
-- STATUS: supabase/migration-notes/1651-party-people-names.sql.json (STAGED until the Coordinator applies it).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-216.
-- ORDER: after 1588-carry-on-with-friends.sql (hr_party_join_bar's image) and 1238-party-join-with.sql (hr_hunt_party_join_with, hr_party_room_seats).
--
-- ── THE CONTRACT ────────────────────────────────────────────────────────────
--   party_people[]   + player: the name another player goes by (hr_social_name), null on the reader's own seats. The seat's outfit is already in
--                    party.members[].outfit (2026-11-04-party-outfits.sql), so it is not sent twice.
--   party_invites[]  + share: how many heroes a Join would seat for this account now, 0 when none; can: its hero slots free to come now, ascending;
--                    bar: null, 'party_full' or 'party_hunting' (a Join needs a seat that only a party in town gives up).
--                    WHO comes is the Join's p_bring, which the browser orders (party-sections.js bringOrder), so no order is said here.
--   hr_party_join_share   the share rule, moved out of hr_hunt_party_join_with word for word: the Join and the invitation read ONE rule.
--
-- SECURITY: no verb, argument, grant or table; no value moves. A party mate's account name is the name of its first hero: the seat already carries that
--   account's id, and any signed-in player opens the same name from the id (hr_inspect). `share` counts seats, never who holds them.
-- COST: this is the envelope. A party of one account reads nothing more, and a hero with no invitation reads nothing more. Another account's seat is
--   one name read; an invitation is one read of the account's heroes and one share.
-- EDGE: none (the engine reads neither section). CLIENT: none has to land first or after.
-- REVERSIBLE: re-run 1104-weapon-glow-seen.sql (hr_social_party_view), 2027-02-10-settle-plan-cache.generated.sql (hr_party_invites_view) and
--   1238-party-join-with.sql (hr_hunt_party_join_with); drop hr_party_join_share.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 THE PINS: each body the image this file was written over, or this file's own (a second apply) ──
do $mig$
declare r record; v_src text;
begin
  for r in select * from (values
    ('public.hr_social_party_view(uuid,integer)', '44457bad5daab7f301983056eb4c1464', 'PARTY-PEOPLE (1651-party-people-names.sql)'),
    ('public.hr_party_invites_view(uuid,integer)', 'b92c5e44f6c6e47c28f05f3a13e12dc5', 'PARTY-PEOPLE (1651-party-people-names.sql)'),
    ('public.hr_hunt_party_join_with(integer,uuid,integer[],uuid)', 'a7f9795c0b98b906ec4f45df831a81d6', 'hr_party_join_share(')) p(sig, pre, own) loop
    v_src := (select replace(prosrc, chr(13), '') from pg_proc where oid = to_regprocedure(r.sig));
    if v_src is null then raise exception 'PIN: % is missing', r.sig; end if;
    if md5(v_src) is distinct from r.pre and position(r.own in v_src) = 0 then
      raise exception 'PIN: % is neither the image this file was written over (%) nor its own: md5 % - another file moved it; re-derive', r.sig, r.pre, md5(v_src); end if;
  end loop;
end $mig$;

-- ── §1 THE SHARE, ONE RULE ──
create or replace function public.hr_party_join_share(p_party uuid, p_from_user uuid, p_from_slot integer, p_user uuid)
returns integer language sql stable set search_path = public, pg_catalog as $fn$
  -- PARTY-PEOPLE (1651-party-people-names.sql), 1238-party-join-with.sql's rule: the four splits by account (two friends two each, three 2-1-1,
  -- four one each), less the seats this account holds, never past the seats that are free or that the inviter's own heroes may give up.
  select least(greatest(1, p.max_size / (select count(distinct a.u)::int from (select m.user_id as u from public.hunt_party_members m
                                                                                where m.party_id = p.id union select p_user) a))
                 - (select count(*)::int from public.hunt_party_members m where m.party_id = p.id and m.user_id = p_user),
               p.max_size - (select count(*)::int from public.hunt_party_members m where m.party_id = p.id)
                 + (select count(*)::int from public.hr_party_room_seats(p.id, p_from_user, p_from_slot)))
    from public.hunt_parties p where p.id = p_party
$fn$;
revoke all on function public.hr_party_join_share(uuid, uuid, integer, uuid) from public, anon, authenticated, service_role;
do $mig$
declare
  v_def text := replace(pg_get_functiondef('public.hr_hunt_party_join_with(integer,uuid,integer[],uuid)'::regprocedure), chr(13), '');
  v_from int; v_to int;
begin
  if strpos(v_def, 'hr_party_join_share(') > 0 then return; end if;
  -- the two statements that worked the share out, from the first to the end of the second
  v_from := strpos(v_def, '  v_share := greatest(1, v_p.max_size / (select count(distinct u)::int');
  v_to := strpos(v_def, '  if v_share < 1 then');
  if v_from = 0 or v_to <= v_from or v_to - v_from > 900 then raise exception 'PIN: hr_hunt_party_join_with no longer holds the share this file moves; re-derive'; end if;
  execute left(v_def, v_from - 1) || '  v_share := public.hr_party_join_share(v_i.party_id, v_i.from_user, v_i.from_slot, v_uid);' || chr(10) || substr(v_def, v_to);
end $mig$;

-- ── §2 THE SEATS ──
CREATE OR REPLACE FUNCTION public.hr_social_party_view(p_user uuid, p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_catalog'
AS $function$
-- PLAN-CACHE (2027-02-10-settle-plan-cache.generated.sql): the SQL body below, verbatim, planned once per backend.
#variable_conflict use_column
begin
  return (select hr_q.v from (

  -- SOCIAL-PASS: each seat by its own hero's name. HERO-COLORS: and its own four colors, null when none were chosen.
  -- PARTY-PEOPLE (1651-party-people-names.sql): `player`, the name another account goes by (hr_social_name's rule, said here so a settle
  -- plans no SQL function a seat), on its seats; null on the reader's own (no read).
  -- WEAPON-GLOW-SEEN (1104-weapon-glow-seen.sql): and the glow tier it shows, null when none.
  select coalesce((select jsonb_agg(jsonb_build_object('seat', m.seat, 'user', m.user_id, 'slot', m.slot,
                                                       'name', left(public.hr_character_name(m.user_id, m.slot), 24),
                                                       'player', case when m.user_id <> p_user then left(public.hr_character_name(m.user_id,
                                                         coalesce((select min(ps.slot) from public.player_state ps where ps.user_id = m.user_id), 0)), 24) end,
                                                       'colors', (select nullif(po.base_colors, '{}'::jsonb) from public.player_outfits po
                                                                   where po.user_id = m.user_id and po.slot = m.slot),
                                                       'glow', (select g.tier from public.hero_weapon_glow_pick g
                                                                 where g.user_id = m.user_id and g.slot = m.slot)) order by m.seat)
                     from public.hunt_party_members m
                    where m.party_id = public.hr_hunt_party_of(p_user, p_slot)), '[]'::jsonb)
  ) as hr_q(v) limit 1);
end
$function$;

-- ── §3 THE INVITATIONS ──
CREATE OR REPLACE FUNCTION public.hr_party_invites_view(p_user uuid, p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
-- PLAN-CACHE (2027-02-10-settle-plan-cache.generated.sql): the SQL body below, verbatim, planned once per backend.
-- PARTY-PEOPLE (1651-party-people-names.sql): `share`, the seats a Join gives this account now (hr_party_join_share, the Join's own rule); `can`,
-- its heroes free to take one now (hr_party_join_bar); `bar`, why nobody could. The browser says who comes, so it names them.
#variable_conflict use_column
begin
  return (select hr_q.v from (

  select coalesce((select jsonb_agg(x.j order by x.created_at desc, x.id) from (
    select i.id, i.created_at, jsonb_build_object('id', i.id, 'party', i.party_id, 'hunt', p.hunt_id,
                                                  'from', public.hr_character_name(i.from_user, i.from_slot),
                                                  'share', greatest(0, s.share), 'can', to_jsonb(s.can),
                                                  'bar', case when s.share < 1 then 'party_full'
                                                              when least(s.share, cardinality(s.can)) > s.free
                                                                   and exists (select 1 from public.hunt_sessions h where h.instance_id = p.id and h.ended_at is null)
                                                                then 'party_hunting' end) as j
      from public.hunt_party_invites i join public.hunt_parties p on p.id = i.party_id and p.closed_at is null
      -- the account's free heroes, read once: which party asks changes nothing but a seat already held in it
      cross join (select coalesce(array_agg(a.slot::int order by a.slot), '{}'::int[]) as slots from public.player_state a
                   where a.user_id = p_user and public.hr_party_join_bar(p_user, a.slot, null) is null
                     and exists (select 1 from public.hunt_party_invites w where w.to_user = p_user and w.to_slot = p_slot)) own
      cross join lateral (select public.hr_party_join_share(p.id, i.from_user, i.from_slot, p_user) as share,
                                 p.max_size - (select count(*)::int from public.hunt_party_members m where m.party_id = p.id) as free,
                                 array(select c from unnest(own.slots) c where not exists (select 1 from public.hunt_party_members m
                                         where m.party_id = p.id and m.user_id = p_user and m.slot = c) order by c) as can) s
     where i.to_user = p_user and i.to_slot = p_slot and i.created_at > now() - public.hr_party_invite_ttl()
     order by i.created_at desc, i.id limit 16) x), '[]'::jsonb)
   where exists (select 1 from public.player_state ps where ps.user_id = p_user and ps.slot = p_slot)
  ) as hr_q(v) limit 1);
end
$function$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), executed and rolled back ──
-- (a) another account's seat says its player, the reader's own says null; (b) an invitation's share and heroes are what the Join then seats;
-- (c) a hero at a hunt is not free; a hunting party with no free seat says party_hunting; (d) neither view is a client's to call.
do $chk$
declare
  v_a constant uuid := '000000c0-0000-4000-a000-000000165101'; v_b constant uuid := '000000c0-0000-4000-a000-000000165102';
  v jsonb; v_u uuid; v_party uuid; v_inv uuid; v_txt text;
begin
  foreach v_txt in array array['public.hr_social_party_view(uuid,integer)', 'public.hr_party_invites_view(uuid,integer)', 'public.hr_party_join_share(uuid,uuid,integer,uuid)'] loop
    if has_function_privilege('authenticated', v_txt, 'execute') or has_function_privilege('anon', v_txt, 'execute') then raise exception 'party-people §4(d): a client can call %', v_txt; end if;
  end loop;
  begin
    foreach v_u in array array[v_a, v_b] loop
      perform set_config('request.jwt.claim.sub', v_u::text, true);
      insert into auth.users (id) values (v_u) on conflict (id) do nothing;
      insert into public.profiles (id, display_name) values (v_u, 'Probe ' || right(v_u::text, 1)) on conflict (id) do update set display_name = excluded.display_name;
      insert into public.hr_access_allowlist (user_id, note) values (v_u, 'party-people probe') on conflict (user_id) do nothing;
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'party-people: hr_create_character refused: %', v; end if;
      insert into public.player_state (user_id, slot) values (v_u, 1), (v_u, 2), (v_u, 3);
    end loop;
    insert into public.hunt_parties (hunt_id, leader_user, leader_slot, max_size) values ('people_probe', v_a, 0, 4) returning id into v_party;
    insert into public.hunt_party_members (party_id, user_id, slot, seat) select v_party, v_a, s, s from generate_series(0, 3) s;
    if public.hr_party_invites_view(v_b, 0) <> '[]'::jsonb then raise exception 'party-people §4(b): an invitation from nobody'; end if;
    insert into public.hunt_party_invites (party_id, from_user, from_slot, to_user, to_slot) values (v_party, v_a, 0, v_b, 0) returning id into v_inv;
    -- (c)
    v := public.hr_party_invites_view(v_b, 0)->0;
    if v->'share' <> '2'::jsonb or v->'can' <> '[0, 1, 2, 3]'::jsonb or v->'bar' <> 'null'::jsonb then raise exception 'party-people §4(b): the invitation reads %', v; end if;
    -- (b)
    v := public.hr_hunt_party_join_with(0, v_inv, array[2, 1, 3], gen_random_uuid());
    if v->>'ok' is distinct from 'true' or jsonb_array_length(v->'joined') <> 2 then raise exception 'party-people §4(b): the Join seated %', v - 'envelopes'; end if;
    if (select array_agg(m.slot order by m.slot) from public.hunt_party_members m where m.party_id = v_party and m.user_id = v_b) is distinct from array[0, 2] then
      raise exception 'party-people §4(b): the Join seated other heroes'; end if;
    -- (a)
    v := public.hr_social_party_view(v_b, 0);
    if exists (select 1 from jsonb_array_elements(v) s where (s->>'user' = v_b::text) <> (s->'player' = 'null'::jsonb)
                  or (s->>'user' = v_a::text and s->>'player' is distinct from public.hr_social_name(v_a))) then
      raise exception 'party-people §4(a): the seats read %', v; end if;
    raise exception using errcode = 'HR651', message = 'party-people self-check complete - rolling back';
  exception when sqlstate 'HR651' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id in (v_a, v_b)) then raise exception 'party-people: a probe account leaked'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice '1651-party-people-names: a seat says whose it is, and an invitation says what the Join does; all green';
end $chk$;
