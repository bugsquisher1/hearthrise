-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3263-friend-joins.sql — WHO STEPS OUT FOR A FRIEND, AND WHOSE NAME AN INVITATION SAYS
--
-- STATUS: supabase/migration-notes/3263-friend-joins.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): it runs after every file on its base.
-- splices: public.hr_party_invites_view(uuid,integer)
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- WHY. (83, the 50-party audit, 2026-12-27) A friend joining a full party stepped out its two newest seats whatever they play, so four with their tank in the last seat
--   hunted on with no tank. (85) An invitation named the hero that pressed Invite, where every other friend row names the account's first hero.
-- THE RULE. hr_party_room_seats: the seats that may step out are the ones they were (this account's, never the leader's, never the inviter's); the party's only tank goes
--   last, its only healer next to last, the rest newest first. hr_party_invites_view `from`: hr_social_name, unless that hero hides from the reader (hr_hero_shows_to),
--   then the inviting hero as before.
-- SECURITY: no verb, argument, grant or table; no value moves. How many step out, and who may, is unchanged.
-- EDGE: none. CLIENT: party-sections.js friendRoomOf says the same order; either may land first (the server decides at the Join).
-- REVERSIBLE: re-run hr_party_room_seats of 1238-party-join-with.sql; put `from` back (1651-party-people-names.sql).
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 WHO STEPS OUT ──
do $mig$
declare v_src text;
begin
  v_src := (select replace(prosrc, chr(13), '') from pg_proc where oid = to_regprocedure('public.hr_party_room_seats(uuid,uuid,integer)'));
  if v_src is null then raise exception 'FRIEND-JOINS: hr_party_room_seats is missing'; end if;
  if md5(v_src) is distinct from 'bf18f8263d79f5960c4b8263283aa095' and position('(3263-friend-joins.sql)' in v_src) = 0 then
    raise exception 'FRIEND-JOINS: hr_party_room_seats is not the body this file replaces (md5 %); re-derive', md5(v_src); end if;
end $mig$;

create or replace function public.hr_party_room_seats(p_party uuid, p_user uuid, p_slot integer)
returns table (user_id uuid, slot integer, seat integer) language sql stable set search_path = public, pg_catalog as $$
  -- PARTY-JOIN-WITH (1238-party-join-with.sql)
  -- FRIEND-JOINS (3263-friend-joins.sql): the party's only tank steps out last, its only healer next to last, the rest newest first.
  with seats as materialized (
    select m.user_id, m.slot, m.seat, public.hr_hunt_role_of(m.user_id, m.slot) as role,
           m.user_id = p_user and m.slot is distinct from p_slot and not (m.user_id = p.leader_user and m.slot = p.leader_slot) as may
      from public.hunt_party_members m join public.hunt_parties p on p.id = m.party_id
     where m.party_id = p_party)
  select s.user_id, s.slot, s.seat from seats s
   where s.may
   order by case when s.role in ('tank', 'healer') and not exists (select 1 from seats o where o.role = s.role and o.seat <> s.seat and (not o.may or o.seat < s.seat))
                 then case s.role when 'tank' then 2 else 1 end else 0 end, s.seat desc
$$;
revoke all on function public.hr_party_room_seats(uuid, uuid, integer) from public, anon, authenticated, service_role;

-- ── §2 WHOSE NAME AN INVITATION SAYS ──
do $mig$
declare v_def text; v_md5 text; v_was text;
begin
  select replace(pg_get_functiondef(p.oid), chr(13), ''), md5(replace(p.prosrc, chr(13), '')) into v_def, v_md5 from pg_proc p
   where p.oid = to_regprocedure('public.hr_party_invites_view(uuid,integer)');
  if v_def is null then raise exception 'FRIEND-JOINS: hr_party_invites_view is missing'; end if;
  if position('(3263-friend-joins.sql)' in v_def) > 0 then return; end if;   -- in already: a second apply changes nothing
  if v_md5 is distinct from '1424cdf10265d56711c5bc59150c90ff' then raise exception 'FRIEND-JOINS: hr_party_invites_view is not the body this file edits (md5 %); re-derive', v_md5; end if;
  v_was := '''from'', public.hr_character_name(i.from_user, i.from_slot),';
  if (length(v_def) - length(replace(v_def, v_was, ''))) <> length(v_was) then raise exception 'FRIEND-JOINS: hr_party_invites_view does not name the inviter once'; end if;
  v_def := replace(v_def, v_was, '''from'', case when public.hr_hero_shows_to(p_user, i.from_user, public.hr_social_slot(i.from_user)) then public.hr_social_name(i.from_user) else public.hr_character_name(i.from_user, i.from_slot) end,');
  v_was := '#variable_conflict use_column';
  if (length(v_def) - length(replace(v_def, v_was, ''))) <> length(v_was) then raise exception 'FRIEND-JOINS: hr_party_invites_view does not hold its first line once'; end if;
  execute replace(v_def, v_was, '-- FRIEND-JOINS (3263-friend-joins.sql): `from` is the inviting account''s first hero, the name every friend row says, unless it hides from the reader.' || chr(10) || v_was);
end $mig$;

-- ── §4 SELF-CHECK ── (played: tests/social-layer.mjs SL-FRIEND-JOINS)
do $check$
declare v_r text;
begin
  if pg_get_functiondef('public.hr_party_invites_view(uuid,integer)'::regprocedure) !~ 'then public\.hr_social_name\(i\.from_user\)' then raise exception 'FRIEND-JOINS §4: an invitation still names the hero that pressed'; end if;
  foreach v_r in array array['anon', 'authenticated', 'service_role'] loop
    if to_regrole(v_r) is not null and has_function_privilege(v_r, 'public.hr_party_room_seats(uuid,uuid,integer)', 'execute') then raise exception 'FRIEND-JOINS §4: % can call hr_party_room_seats', v_r; end if;
  end loop;
end $check$;
