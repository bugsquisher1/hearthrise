-- ════════════════════════════════════════════════════════════════════════
-- 3611-two-parties.sql: TWO PLAYERS' PARTIES IN ONE HUNT, UP TO EIGHT HEROES, BEHIND A SWITCH THAT IS OFF
--
-- STATUS: supabase/migration-notes/3611-two-parties.sql.json. ORDER: this file's number. Applied as ONE transaction by the apply tool; never begin/commit here.
-- Tyler, 2026-12-29: "exploring versions of the same grounds with 2 parties", then his pick "Build it on Bellstone Cut" (a private test copy).
-- WHAT: with the switch `two_parties` on for the party's leader, a party whose ground takes two (src/data/party.js PARTY.twoPartyGrounds) seats a SECOND player's
--   heroes beside the first's: at most hr_hunt_limit('party_max') a player, two players, eight seats. A friend joins by the invite that stands today, also while the
--   hunt runs, and nobody steps out. More than four enter no other ground (`party_too_big`). A third player finds the party as full as today.
-- SWITCH OFF (as this file leaves it): hr_party_cap_for answers max_size (4) for everyone, so every count is the one it was.
-- EXPLOIT SURFACE: who sits where, never what a hunt pays: the engine splits a kill between the parties (src/core/hunt/two-parties.js) and hr_hunt_apply_instance
--   still proves the member set against the open sessions; its size bound alone moves, 4 to 8. MONEY SURFACE: Security reads it before any live apply.
-- REVERSIBLE: the switch off; then the splices the other way round. GUARD: tests/two-parties-db.mjs.
-- ════════════════════════════════════════════════════════════════════════

insert into public.hr_feature_switches (switch_id, scope, note) values
  ('two_parties', 'off', '3611-two-parties.sql: a second player''s party beside the first on the grounds that take two. Off: a party is four, as before')
  on conflict (switch_id) do nothing;

alter table public.hunt_party_members drop constraint if exists hunt_party_members_seat_check;
alter table public.hunt_party_members add constraint hunt_party_members_seat_check check (seat >= 0 and seat <= 7);

-- ── §1 THE RULE ──
create or replace function public.hr_party_seats_max() returns integer language sql stable set search_path = public, pg_catalog as
$$ select coalesce(public.hr_hunt_limit('party_max'), 1)::int * 2 $$;
-- the grounds two parties may hunt together (src/data/party.js PARTY.twoPartyGrounds; the guard holds them equal)
create or replace function public.hr_two_parties_ground(p_hunt text) returns boolean language sql immutable set search_path = public, pg_catalog as
$$ select coalesce(p_hunt = any (array['bellstone_cut']::text[]), false) $$;
create or replace function public.hr_party_two_on(p_party uuid) returns boolean language sql stable set search_path = public, pg_catalog as
$$ select public.hr_two_parties_ground(p.hunt_id) and public.hr_feature_on('two_parties', p.leader_user) from public.hunt_parties p where p.id = p_party and p.closed_at is null $$;
-- the heroes this party holds once p_user is one of its players: eight for exactly two players on such a ground, else its own size
create or replace function public.hr_party_cap_for(p_party uuid, p_user uuid) returns integer language sql stable set search_path = public, pg_catalog as
$$ select case when public.hr_party_two_on(p.id)
                    and (select count(distinct a.u) from (select m.user_id as u from public.hunt_party_members m where m.party_id = p.id union select p_user) a) = 2
               then public.hr_party_seats_max() else p.max_size::int end
     from public.hunt_parties p where p.id = p_party $$;
create or replace function public.hr_party_full_for(p_party uuid, p_user uuid) returns boolean language sql stable set search_path = public, pg_catalog as
$$ select count(*) >= public.hr_party_cap_for(p_party, p_user) or count(*) filter (where m.user_id = p_user) >= public.hr_hunt_limit('party_max')
     from public.hunt_party_members m where m.party_id = p_party $$;
revoke all on function public.hr_party_seats_max(), public.hr_two_parties_ground(text), public.hr_party_two_on(uuid), public.hr_party_cap_for(uuid, uuid),
  public.hr_party_full_for(uuid, uuid) from public, anon, authenticated;

-- ── §2 THE SPLICES: each on the body it was written against, or on its own (a second apply) ──
do $splice$
declare r record; v text; v_fn text := ''; v_on boolean := false;
begin
  for r in select * from (values
    ('public.hr_party_seat_into(uuid,uuid,integer)', 0, '6f609fcd801ce8864d77d5eed8cb7706',
     $w$generate_series(0, v_max - 1) s$w$,
     $w$generate_series(0, public.hr_party_seats_max() - 1) s$w$),
    ('public.hr_party_join_share(uuid,uuid,integer,uuid)', 0, '6106660e51fa2b06869005b325969599',
     $w$least(greatest(1, p.max_size / (select$w$,
     $w$least(greatest(1, public.hr_party_cap_for(p.id, p_user) / (select$w$),
    ('public.hr_party_join_share(uuid,uuid,integer,uuid)', 1, '6106660e51fa2b06869005b325969599',
     $w$               p.max_size - (select count(*)::int$w$,
     $w$               public.hr_party_cap_for(p.id, p_user) - (select count(*)::int$w$),
    ('public.hr_party_invite_core(uuid,integer,uuid,integer,text,uuid)', 0, '620226a9ab6f41fc3c0a062c109a9f4a',
     $w$    -- A FULL PARTY makes room at the Join:$w$,
     $w$    -- TWO-PARTIES (3611-two-parties.sql): a second player's four fit beside the first's on a ground open to it
    v_p.max_size := public.hr_party_cap_for(v_pid, p_t_user);
    -- A FULL PARTY makes room at the Join:$w$),
    ('public.hr_party_invites_view(uuid,integer)', 0, 'e7d7aa69f27c745ce8503d909ae453d3',
     $w$'share', greatest(0, s.share),$w$,
     $w$'two', public.hr_party_cap_for(p.id, p_user) > public.hr_hunt_limit('party_max'),   -- TWO-PARTIES (3611-two-parties.sql)
                                                  'share', greatest(0, s.share),$w$),
    ('public.hr_party_invites_view(uuid,integer)', 1, 'e7d7aa69f27c745ce8503d909ae453d3',
     $w$p.max_size - (select count(*)::int$w$,
     $w$public.hr_party_cap_for(p.id, p_user) - (select count(*)::int$w$),
    ('public.hr_party_join_for(uuid,integer,uuid)', 0, '00963f2f943a50b2690c739ee11b19ac',
     $w$  if (select count(*) from public.hunt_party_members m where m.party_id = p_party) >= v_p.max_size then$w$,
     $w$  if public.hr_party_full_for(p_party, p_uid) then   -- TWO-PARTIES (3611-two-parties.sql)$w$),
    ('public.hr_party_seat_own(uuid,integer,integer)', 0, '31bba97a2699cc7e2638684ff9d41a62',
     $w$    elsif (select count(*) from public.hunt_party_members m where m.party_id = v_pid) >= v_p.max_size then$w$,
     $w$    elsif public.hr_party_full_for(v_pid, p_user) then   -- TWO-PARTIES (3611-two-parties.sql)$w$),
    ('public.hr_company_seat_pending(uuid,integer)', 0, '748e22d916eaaf878cf91d7fc9a4630d',
     $w$  select max_size into v_max from public.hunt_parties where id = v_target;
  if (select count(*) from public.hunt_party_members m where m.party_id = v_target) >= v_max then return 'full'; end if;$w$,
     $w$  if public.hr_party_full_for(v_target, p_uid) then return 'full'; end if;   -- TWO-PARTIES (3611-two-parties.sql)$w$),
    ('public.hr_hunt_party_join_with(integer,uuid,integer[],uuid)', 0, '1556dc80e4868c9e96a250484a1bbf9e',
     $w$  select * into v_p from public.hunt_parties where id = v_i.party_id;
$w$,
     $w$  select * into v_p from public.hunt_parties where id = v_i.party_id;
  if found then v_p.max_size := public.hr_party_cap_for(v_i.party_id, v_uid); end if;   -- TWO-PARTIES (3611-two-parties.sql)
$w$),
    ('public.hr_hunt_party_join_with(integer,uuid,integer[],uuid)', 1, '1556dc80e4868c9e96a250484a1bbf9e',
     $w$public.hr_party_invite_ttl() or not found or v_p.closed_at$w$,
     $w$public.hr_party_invite_ttl() or v_p.id is null or v_p.closed_at$w$),
    ('public.hr_hunt_party_kick(integer,integer,uuid)', 0, '20e84bb23a48b523be09f704a94cf031',
     $w$p_seat > 4$w$,
     $w$p_seat >= public.hr_party_seats_max()$w$),
    ('public.hr_party_lead_give(integer,integer,uuid)', 0, '900d5b62b468ef7bead0c2a5d4eea3f7',
     $w$p_seat > 4$w$,
     $w$p_seat >= public.hr_party_seats_max()$w$),
    ('public.hr_hunt_apply_instance(uuid,bigint,jsonb,jsonb,uuid,integer)', 0, '9e6c822200974a327aea1289861a5102',
     $w$jsonb_array_length(p_members) > coalesce(public.hr_hunt_limit('party_max'), 1)$w$,
     $w$jsonb_array_length(p_members) > public.hr_party_seats_max()$w$),
    ('public.hr_hunt_enter_check(uuid,integer,text,jsonb,integer,integer,boolean)', 0, 'a4197263ea09c79b176ca7b4c8570bf5',
     $w$      return jsonb_build_object('ok', false, 'error', 'party_hunt_mismatch', 'hunt', v_ph); end if;$w$,
     $w$      return jsonb_build_object('ok', false, 'error', 'party_hunt_mismatch', 'hunt', v_ph); end if;
    -- TWO-PARTIES (3611-two-parties.sql): more than four go only where two parties may
    if not public.hr_two_parties_ground(p_hunt) and (select count(*) from public.hunt_party_members m where m.party_id = v_party) > public.hr_hunt_limit('party_max') then
      return jsonb_build_object('ok', false, 'error', 'party_too_big', 'max', public.hr_hunt_limit('party_max')); end if;$w$),
    ('public.hr_hunt_party_view(uuid,integer)', 0, 'e00846e6e0b442c132cb024709d5aa29',
     $w$    'max', coalesce(v_p.max_size::int, 1),$w$,
     $w$    'max', coalesce(public.hr_party_cap_for(v_pid, p_user), 1),
    -- TWO-PARTIES (3611-two-parties.sql): the ground this party is for takes a second player's four
    'two', coalesce(public.hr_party_two_on(v_pid), false),$w$),
    ('public.hr_hunt_party_view(uuid,integer)', 1, 'e00846e6e0b442c132cb024709d5aa29',
     $w$jsonb_array_length(v_mem) < v_p.max_size$w$,
     $w$jsonb_array_length(v_mem) < public.hr_party_cap_for(v_pid, p_user)$w$)
  ) x(fn, n, was, a, b) order by fn, n loop
    if r.fn <> v_fn then
      v_fn := r.fn;
      v := replace((select p.prosrc from pg_proc p where p.oid = r.fn::regprocedure), chr(13), '');
      v_on := md5(v) = r.was;
      if not v_on and position('hr_party_seats_max' in v) = 0 and position('TWO-PARTIES (3611' in v) = 0 and position('hr_party_cap_for' in v) = 0 then
        raise exception 'two-parties §2: % is not the body this was written against: re-derive the splice', r.fn; end if;
    end if;
    continue when not v_on;
    v := replace(pg_get_functiondef(r.fn::regprocedure), chr(13), '');
    if length(v) - length(replace(v, r.a, '')) <> length(r.a) then raise exception 'two-parties §2: % does not hold its text once: %', r.fn, left(r.a, 80); end if;
    execute replace(v, r.a, r.b);
  end loop;
end $splice$;

-- ── §4 SELF-CHECK, executed and rolled back: off, a friend's Join fills a party of four as before; on, it seats four beside four; a third player is refused ──
do $chk$
declare
  a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); c uuid := gen_random_uuid(); u uuid; v_p uuid; v_g text;
begin
  begin
    foreach u in array array[a, b, c] loop
      insert into auth.users (id) values (u);
      insert into public.player_state (user_id, slot) select u, s from generate_series(0, 4) s;
    end loop;
    v_p := public.hr_party_open(a, 0);
    for s in 1..3 loop perform public.hr_party_seat_into(v_p, a, s); end loop;
    update public.hunt_parties set hunt_id = 'bellstone_cut' where id = v_p;
    if public.hr_party_cap_for(v_p, b) <> 4 or public.hr_party_join_share(v_p, a, 0, b) <> 2 then raise exception '§4: the switch is off and the party is not four'; end if;
    update public.hr_feature_switches set scope = 'accounts', accounts = array[a] where switch_id = 'two_parties';
    if public.hr_party_cap_for(v_p, a) <> 4 or not public.hr_party_full_for(v_p, a) then raise exception '§4: one player alone has more than four seats'; end if;
    if public.hr_party_cap_for(v_p, b) <> 8 or public.hr_party_join_share(v_p, a, 0, b) <> 4 or public.hr_party_full_for(v_p, b) then raise exception '§4: a second player does not fit'; end if;
    for s in 0..3 loop perform public.hr_party_seat_into(v_p, b, s); end loop;
    if (select count(*) from public.hunt_party_members where party_id = v_p) <> 8 or (select max(seat) from public.hunt_party_members where party_id = v_p) <> 7 then raise exception '§4: eight are not seated'; end if;
    if not public.hr_party_full_for(v_p, b) or not public.hr_party_full_for(v_p, c) or public.hr_party_join_share(v_p, a, 0, c) > 0 then raise exception '§4: a ninth hero fits'; end if;
    select g.hunt_id into v_g from public.hr_hunt_grounds g where not public.hr_two_parties_ground(g.hunt_id) and exists (select 1 from public.hr_hunt_travel t where t.hunt_id = g.hunt_id) order by 1 limit 1;
    update public.hunt_parties set hunt_id = v_g where id = v_p;
    if public.hr_hunt_enter_check(a, 0, v_g, '[]'::jsonb, 0, null)->>'error' is distinct from 'party_too_big' and coalesce((select enabled from public.hr_hunt_config where id), false) then
      raise exception '§4: eight entered %: %', v_g, public.hr_hunt_enter_check(a, 0, v_g, '[]'::jsonb, 0, null); end if;
    raise exception using errcode = 'HR592', message = 'rollback';
  exception when sqlstate 'HR592' then null;
  end;
  if exists (select 1 from auth.users where id = a) or (select scope from public.hr_feature_switches where switch_id = 'two_parties') is null then raise exception '§4: a probe leaked'; end if;
  perform public.hr_assert_grant_hygiene(true);
end $chk$;
