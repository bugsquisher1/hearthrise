-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1388-own-party-stays.sql — A PLAYER'S OWN PARTY IS STILL A PARTY WHEN THEY COME BACK (lane/solo-party-nudge, 2026-12-20).
--
-- STATUS: supabase/migration-notes/1388-own-party-stays.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): it runs after every file on its base. Restates hr_hunt_party_sweep WHOLE
--   from 2027-05-11-party-alone.sql (pinned below). Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its
--   §4 self-check.
--
-- THE BUG (reported 2026-12-20). A player's four heroes sat in one party and hunted two grounds together. Their stamina ran out with the
--   page closed, and minutes later the sweep closed the party: a seat in town, unseen for ten minutes, is let go (PARTY_SPEC 1.8). When the
--   player came back, Carry on sent four heroes out in four hunts of one. Every party closed since the beta opened was closed this way, and
--   every one of them was a single account's own heroes.
-- THE RULE. The ten minutes free a seat SOMEBODY ELSE waits on. Nobody waits on a seat in a party of one account's heroes, so:
--   (a) that party keeps its seats while its player is away, for 30 days (a bound, so an account that never returns holds no open party
--       for the sweep to read every minute for ever);
--   (b) two or more heroes of one account that lapse out of a FRIEND's party leave it together and stay a party of their own, as the
--       Leave press does since 1238-party-join-with.sql (party-intents.js leaveParty). The friend's seats hear them go, as before.
--   A party left with one seat and nothing to wait for still closes (hr_party_alone, untouched). A hunter is still never dropped.
-- EXPLOIT SURFACE. No verb, argument, grant, table or column. No value moves: party rows and seat rows only, and a party pays nothing by
--   standing. CONCURRENCY: the party's row is locked (skip locked) and every seat re-proved under it, as before; the new party's rows are
--   this transaction's own. COST: one indexed probe a seat in town. EDGE: none. CLIENT: none needed (Carry on and Hunts read the party).
-- REVERSIBLE: restate hr_hunt_party_sweep from 2027-05-11-party-alone.sql (md5 a17dd215826ed31a747c9e1c489129e4).
-- GUARDS: tests/party-flow.mjs PF-OWN-AWAY (the browser closed overnight, then Carry on; a friend's party) and its mutants; §4 below.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITION: the body this file restates is 2027-05-11's, or this file's own (a second apply) ──
do $mig$
declare v_md5 text; v_src text;
begin
  select md5(replace(prosrc, chr(13), '')), prosrc into v_md5, v_src from pg_proc where oid = to_regprocedure('public.hr_hunt_party_sweep(integer)');
  if v_md5 is distinct from 'a17dd215826ed31a747c9e1c489129e4' and position('OWN-PARTY-STAYS (1388' in coalesce(v_src, '')) = 0 then
    raise exception 'PIN: hr_hunt_party_sweep prosrc md5 is %, expected 2027-05-11-party-alone.sql''s a17dd215 or this file''s. Re-cut this file.', v_md5; end if;
  if to_regprocedure('public.hr_party_is_own(uuid,uuid)') is null then raise exception 'PRECONDITION: hr_party_is_own is missing'; end if;
end $mig$;

-- ── §1 THE SWEEP ─────────────────────────────────────────────────────────────
create or replace function public.hr_hunt_party_sweep(p_limit integer default 200)
returns integer language plpgsql security definer set search_path = public, pg_catalog as $$
-- OWN-PARTY-STAYS (1388-own-party-stays.sql): a party of one account's heroes keeps its seats while the player is away (c_own_keep); the
-- heroes of one account that lapse out of a friend's party stay together in one of their own.
declare
  c_own_keep constant interval := interval '30 days';
  v_m record; v_n int := 0; v_o record; v_l record; v_own boolean; v_slots int[]; v_slot int; v_new uuid;
begin
  for v_m in
    select m.party_id, m.user_id, min(m.joined_at) as joined
      from public.hunt_party_members m join public.hunt_parties p on p.id = m.party_id and p.closed_at is null
     where not exists (select 1 from public.hunt_sessions h where h.user_id = m.user_id and h.slot = m.slot and h.ended_at is null)
       and public.hr_party_last_seen(m.user_id, m.joined_at)
           <= now() - case when public.hr_party_is_own(m.party_id, m.user_id) then c_own_keep else public.hr_party_seat_keep() end
     group by m.party_id, m.user_id
     order by 3, 1, 2
     limit greatest(0, least(coalesce(p_limit, 200), 1000))
  loop
    perform 1 from public.hunt_parties where id = v_m.party_id and closed_at is null for update skip locked;
    continue when not found;
    -- Re-proved under the lock: still seated, still out of every hunt, still unseen (a friend's seats swept a moment ago leave an own party).
    v_own := public.hr_party_is_own(v_m.party_id, v_m.user_id);
    select array_agg(m.slot::int order by m.seat) into v_slots from public.hunt_party_members m
     where m.party_id = v_m.party_id and m.user_id = v_m.user_id
       and not exists (select 1 from public.hunt_sessions h where h.user_id = m.user_id and h.slot = m.slot and h.ended_at is null)
       and public.hr_party_last_seen(m.user_id, m.joined_at) <= now() - case when v_own then c_own_keep else public.hr_party_seat_keep() end;
    continue when v_slots is null;
    foreach v_slot in array v_slots loop
      -- PARTY-TRUTH (2027-02-18-party-truth.sql): the seats left hear why one went (a hero that goes with it has nothing to hear).
      for v_o in select o.user_id, o.slot from public.hunt_party_members o
                  where o.party_id = v_m.party_id and not (o.user_id = v_m.user_id and o.slot = any (v_slots)) order by o.seat loop
        perform public.hr_party_notice(v_o.user_id, v_o.slot, 'dropped', v_m.user_id, v_slot);
      end loop;
      -- PARTY-ALONE (2027-05-11-party-alone.sql): a lost seat that leaves one seat (or none) and nothing to wait for closes the
      -- party with it, every seat in one statement (each hears it once); else it goes alone, as before.
      if not public.hr_party_close_if_alone(v_m.party_id, true, v_m.user_id, v_slot) then
        perform public.hr_party_drop(v_m.party_id, v_m.user_id, v_slot);
      end if;
      v_n := v_n + 1;
    end loop;
    if not v_own and cardinality(v_slots) > 1 then
      v_new := public.hr_party_open(v_m.user_id, v_slots[1]);
      foreach v_slot in array v_slots[2:] loop perform public.hr_party_seat_into(v_new, v_m.user_id, v_slot); end loop;
    end if;
  end loop;
  -- PARTY-ALONE: every party alone now closes: one whose hunt has since ended, whose invite was declined or ran out its hour,
  -- whose listing came down. Skip-locked; hr_party_close_if_alone re-proves it under the lock.
  for v_l in
    select p.id from public.hunt_parties p
     where p.closed_at is null and public.hr_party_alone(p.id)
     order by p.created_at, p.id
     limit greatest(0, least(coalesce(p_limit, 200), 1000))
  loop
    if public.hr_party_close_if_alone(v_l.id, false) then v_n := v_n + 1; end if;
  end loop;
  return v_n;
end $$;
revoke execute on function public.hr_hunt_party_sweep(int) from public, anon, authenticated, service_role;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe row rolled back ──────
-- One account's two heroes, in town and unseen for a day, keep their party; unseen past the bound, it closes. Two of one account and two of
-- another, all unseen: every hero still sits beside its own mate and nobody else's.
do $chk$
declare
  c_a constant uuid := '000000d7-0000-4000-a000-0000001388a1';
  c_b constant uuid := '000000d7-0000-4000-a000-0000001388b2';
  v_p uuid; v_s int; v_u uuid;
begin
  if has_function_privilege('authenticated', 'public.hr_hunt_party_sweep(integer)', 'execute') then
    raise exception '1388 §4: a client role can run the sweep'; end if;
  begin
    foreach v_u in array array[c_a, c_b] loop
      insert into auth.users (id) values (v_u) on conflict do nothing;
      for v_s in 0..1 loop insert into public.player_state (user_id, slot) values (v_u, v_s) on conflict do nothing; end loop;
      insert into public.social_presence (user_id, slot, seen_at) values (v_u, 0, now() - interval '1 day')
        on conflict (user_id) do update set seen_at = excluded.seen_at;
    end loop;
    v_p := public.hr_party_open(c_a, 0);
    perform public.hr_party_seat_into(v_p, c_a, 1);
    update public.hunt_party_members set joined_at = now() - interval '2 days' where party_id = v_p;
    perform public.hr_hunt_party_sweep(1000);
    if public.hr_hunt_party_of(c_a, 0) is distinct from v_p or public.hr_hunt_party_of(c_a, 1) is distinct from v_p then
      raise exception '1388 §4: a day away broke up an own party'; end if;
    update public.hunt_party_members set joined_at = now() - interval '40 days' where party_id = v_p;
    update public.social_presence set seen_at = now() - interval '31 days' where user_id = c_a;
    perform public.hr_hunt_party_sweep(1000);
    if public.hr_hunt_party_of(c_a, 0) is not null or (select closed_at from public.hunt_parties where id = v_p) is null then
      raise exception '1388 §4: an own party outlived its 30 days'; end if;
    update public.social_presence set seen_at = now() - interval '1 day' where user_id = c_a;
    v_p := public.hr_party_open(c_a, 0);
    perform public.hr_party_seat_into(v_p, c_a, 1);
    perform public.hr_party_seat_into(v_p, c_b, 0);
    perform public.hr_party_seat_into(v_p, c_b, 1);
    update public.hunt_party_members set joined_at = now() - interval '2 days' where party_id = v_p;
    perform public.hr_hunt_party_sweep(1000);
    if public.hr_hunt_party_of(c_a, 0) is null or public.hr_hunt_party_of(c_a, 0) is distinct from public.hr_hunt_party_of(c_a, 1)
       or public.hr_hunt_party_of(c_b, 0) is null or public.hr_hunt_party_of(c_b, 0) is distinct from public.hr_hunt_party_of(c_b, 1)
       or public.hr_hunt_party_of(c_a, 0) = public.hr_hunt_party_of(c_b, 0) then
      raise exception '1388 §4: two friends'' pairs did not each stay together: %, %, %, %', public.hr_hunt_party_of(c_a, 0),
        public.hr_hunt_party_of(c_a, 1), public.hr_hunt_party_of(c_b, 0), public.hr_hunt_party_of(c_b, 1); end if;
    raise exception '1388 §4: ok' using errcode = 'P0001';
  exception when sqlstate 'P0001' then
    if sqlerrm <> '1388 §4: ok' then raise; end if;
  end;
  raise notice '1388: an own party stays a party while its player is away; two that lapse out of a friend''s stay together';
end $chk$;
