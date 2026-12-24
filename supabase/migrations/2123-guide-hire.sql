-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2123-guide-hire.sql — A PARTY'S GUIDE SERVES THE HUNT HE WAS HIRED FOR, AND THE HEROES HE WAS PRICED FOR
--
-- STATUS: supabase/migration-notes/2123-guide-hire.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 1369-party-guide.sql, whose hr_guide_freeze and hr_guide_hire this splices (md5 pinned before and after). Nothing after 1369 restates either.
-- ON THE PRE-EA SECURITY LIST (docs/design/redesign/13-security-list.md, S-323).
--
-- THE RULES (1369's, made exact)
--   HOW LONG. A guide sets out with the first hero of the party's hunt. He goes with each hero who starts within the grace (60 minutes), and with one who
--     joins the hunt he is out on within 12 HOURS of setting out, a Premium hunting day. Later than that a hero joins without him; the hunts he is on already
--     keep him to their end. The clock is his setting out, never the press: a party that hires tonight and hunts tomorrow has him.
--   FOR WHOM. A share is priced at the party's highest hero Level when it is bought. It serves every hero seated at that press, whatever Level they reach
--     later, and any other hero at or under that Level. A hero of a higher Level who joins afterwards takes along the shares bought since, each
--     priced with them seated. A hero with no share goes without the guide.
-- WHAT IS STORED. party_guides.priced: one entry a share of the hire, { level, seats: { seat: when that seat was taken, in microseconds } }. No account and no
--   name in it. A hire made before this file has none, and serves everyone as it did when it was bought.
-- UNCHANGED: the fee, the quote, every refusal, the grace, the grounds, what a share gives, the frozen row a settle reads, both paths of a hunt.
-- CONCURRENCY. The entry is written with the share, under the party's row and the guide's (1369's order). The seats are read in the statement that asks
--   their Levels, so nobody is written down whom the price did not count.
-- COST. A hire: one read of at most 5 seats. A party's hunt start with a guide: one read of at most 4 entries. A settle: nothing.
-- EDGE: none. CLIENT: the same release (the Party window's words).
-- ROLLBACK: put the pieces of §2 back (it holds both texts); the column may stay.
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 WHAT EACH SHARE WAS PRICED FOR ────────────────────────────────────────
alter table public.party_guides add column if not exists priced jsonb not null default '[]'::jsonb;
do $mig$
begin
  if not exists (select 1 from pg_constraint where conrelid = 'public.party_guides'::regclass and conname = 'party_guides_priced_check') then
    alter table public.party_guides add constraint party_guides_priced_check check (jsonb_typeof(priced) = 'array'); end if;
end $mig$;

-- ── §2 THE SPLICES: each function pinned before and after, so another file's change is never overwritten blind ──
do $mig$
declare f record; r record; v_def text; v_md5 text;
begin
  for f in select * from (values
    ('public.hr_guide_hire(integer,text,bigint,uuid)', 'c6902c33e81c11d8894ac47d7698e718', '8f73ee385eca5e4e613bef2973e96204'),
    ('public.hr_guide_freeze()', 'f327866a8bf3ce8b828921f34cfa67ea', 'b0e6df3345d43950d69b7dfadd2b3012')) q(sig, pre, post) loop
    select replace(pg_get_functiondef(f.sig::regprocedure), chr(13), ''), md5(replace(p.prosrc, chr(13), '')) into v_def, v_md5 from pg_proc p where p.oid = f.sig::regprocedure;
    continue when v_md5 = f.post;   -- a second apply changes nothing
    if v_md5 is distinct from f.pre then raise exception 'GUIDE-HIRE: % is not the body this file edits (md5 %); re-derive', f.sig, v_md5; end if;
    for r in select * from (values
      ('public.hr_guide_hire(integer,text,bigint,uuid)', $o$  v_a jsonb; v_m record;
begin$o$, $n$  v_a jsonb; v_m record; v_priced jsonb;
begin$n$),
      ('public.hr_guide_hire(integer,text,bigint,uuid)', $o$  begin
    if v_q->>'state' = 'waiting' then
      update public.party_guides g set shares = g.shares + 1 where g.party_id = v_pid;
    else
      insert into public.party_guides as g (party_id, guide, shares, hired_at, started_at) values (v_pid, p_guide, 1, now(), null)
        on conflict (party_id) do update set guide = excluded.guide, shares = 1, hired_at = excluded.hired_at, started_at = null;
$o$, $n$  -- GUIDE-HIRE (2123-guide-hire.sql): the Level this share is priced at and the seats that price counted (hr_guide_freeze reads them)
  select jsonb_build_object('level', (v_q->>'level')::int, 'seats', coalesce(jsonb_object_agg(m.seat::text, ((extract(epoch from m.joined_at) * 1000000)::bigint)::text)
           filter (where public.hr_level_of(m.user_id, m.slot) <= (v_q->>'level')::int), '{}'::jsonb))
    into v_priced from public.hunt_party_members m where m.party_id = v_pid;
  begin
    if v_q->>'state' = 'waiting' then
      update public.party_guides g set shares = g.shares + 1, priced = g.priced || v_priced where g.party_id = v_pid;
    else
      insert into public.party_guides as g (party_id, guide, shares, hired_at, started_at, priced) values (v_pid, p_guide, 1, now(), null, jsonb_build_array(v_priced))
        on conflict (party_id) do update set guide = excluded.guide, shares = 1, hired_at = excluded.hired_at, started_at = null, priced = excluded.priced;
$n$),
      ('public.hr_guide_freeze()', $o$declare v_g text; v_n int;
begin$o$, $n$declare
  v_g text; v_n int;
  c_serves constant interval := interval '12 hours';   -- GUIDE-HIRE (2123-guide-hire.sql): the longest hunting day, from his setting out
begin$n$),
      ('public.hr_guide_freeze()', $o$    select g.guide, g.shares into v_g, v_n from public.hunt_sessions s join public.hunt_guides g on g.session_id = s.id
     where s.instance_id = new.instance_id and s.ended_at is null and s.id <> new.id order by s.entered_at, s.id limit 1;
  end if;
  if v_g is null then return null; end if;
$o$, $n$    select p.guide, p.shares into v_g, v_n from public.party_guides p
     where p.party_id = new.instance_id and new.entered_at <= p.started_at + c_serves
       and exists (select 1 from public.hunt_sessions s join public.hunt_guides g on g.session_id = s.id
                    where s.instance_id = new.instance_id and s.ended_at is null and s.id <> new.id);
  end if;
  if v_g is null then return null; end if;
  -- the shares priced for this hero: bought with them seated, or at their Level or a higher one (a share with no entry was bought before 2123: everyone's)
  select v_n - count(*)::int into v_n from public.party_guides p, jsonb_array_elements(p.priced) x(e)
   where p.party_id = new.instance_id and public.hr_level_of(new.user_id, new.slot) > (x.e->>'level')::int
     and not exists (select 1 from public.hunt_party_members m where m.party_id = p.party_id and m.user_id = new.user_id and m.slot = new.slot
                       and x.e->'seats'->>(m.seat::text) = ((extract(epoch from m.joined_at) * 1000000)::bigint)::text);
  if v_n < 1 then return null; end if;
$n$)) q(sig, was, now) where q.sig = f.sig loop
      if (length(v_def) - length(replace(v_def, r.was, ''))) <> length(r.was) then
        raise exception 'GUIDE-HIRE: % does not hold this text exactly once: %', f.sig, left(r.was, 80); end if;
      v_def := replace(v_def, r.was, r.now);
    end loop;
    execute v_def;
    select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = f.sig::regprocedure;
    if v_md5 is distinct from f.post then raise exception 'GUIDE-HIRE: % came out as %, not the body reviewed', f.sig, v_md5; end if;
  end loop;
end $mig$;

-- ── §3 SELF-CHECK (CLAUDE.md §4), EXECUTED, every fixture rolled back ──
-- Two heroes A and B of Level 1 are seated; A buys share 1. B gives up the seat, comes back at a higher Level and is seated again; A buys share 2, at B's Level.
-- (a) A hunts with both shares, also after gaining Levels; B with the one bought with B seated. (b) with B still out, A walks back in 9.5 hours after the guide
-- set out and has both; 13 hours after, A goes without him. (c) a hire of before this file (no entry) serves both heroes whole.
do $chk$
declare
  v_u constant uuid := '000000c0-0000-4000-a000-000000212301'; v_o constant uuid := '000000c0-0000-4000-a000-000000212302'; v_pid constant uuid := '000000c0-0000-4000-a000-000000212303';
  v jsonb; v_hunt text; v_s uuid; v_b uuid; v_from timestamptz := date_trunc('second', now()); v_n int; r record;
begin
  begin
    select g.hunt_id into v_hunt from public.hr_piece_grounds g where g.max_rank >= 1 order by g.hunt_id limit 1;
    insert into auth.users (id) values (v_u), (v_o);
    insert into public.player_state (user_id, slot) values (v_u, 0), (v_o, 0);
    update public.hr_flags set enabled = true where key = 'party_guide' and not enabled;
    insert into public.account_wallet (user_id, gold) values (v_u, 5000000) on conflict (user_id) do update set gold = excluded.gold;
    insert into public.hunt_parties (id, hunt_id, leader_user, leader_slot, max_size) values (v_pid, v_hunt, v_u, 0, 5);
    insert into public.hunt_party_members (party_id, user_id, slot, seat, joined_at) values (v_pid, v_u, 0, 0, v_from - interval '3 minutes'), (v_pid, v_o, 0, 1, v_from - interval '2 minutes');
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', v_u, 'role', 'authenticated')::text, true);
    v := public.hr_guide_hire(0, 'drillmaster', (public.hr_guide_quote(0)->>'fee')::bigint, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'guide-hire: the first share was refused: %', v - 'envelope'; end if;
    delete from public.hunt_party_members where party_id = v_pid and user_id = v_o;
    update public.player_state set level_xp = 5000000 where user_id = v_o and slot = 0;
    insert into public.hunt_party_members (party_id, user_id, slot, seat, joined_at) values (v_pid, v_o, 0, 1, v_from - interval '1 minute');
    v := public.hr_guide_hire(0, 'drillmaster', (public.hr_guide_quote(0)->>'fee')::bigint, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' or public.hr_level_of(v_o, 0) <= public.hr_level_of(v_u, 0) then raise exception 'guide-hire: the second share was refused: %', v - 'envelope'; end if;
    update public.player_state set level_xp = 5000 where user_id = v_u and slot = 0;   -- A gains Levels with the seat kept
    insert into public.hunt_instances (id, hunt_id, kind, settled_to, next_swing_at) values (v_pid, v_hunt, 'party', v_from, v_from);
    -- (a)
    insert into public.hunt_sessions (user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at, instance_id) values (v_u, 0, v_hunt, v_from, v_from, v_from, v_from, v_pid) returning id into v_s;
    insert into public.hunt_sessions (user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at, instance_id) values (v_o, 0, v_hunt, v_from, v_from, v_from, v_from, v_pid) returning id into v_b;
    if (select shares from public.hunt_guides where session_id = v_s) is distinct from 2 or (select shares from public.hunt_guides where session_id = v_b) is distinct from 1 then
      raise exception 'guide-hire §3(a): the shares are % and %, want 2 and 1', (select shares from public.hunt_guides where session_id = v_s), (select shares from public.hunt_guides where session_id = v_b); end if;
    -- (b)
    for r in select * from (values (interval '9 hours 30 minutes', 2), (interval '13 hours', null)) x(since, want) loop
      delete from public.hunt_sessions where id = v_s;
      update public.party_guides set started_at = v_from - r.since where party_id = v_pid;
      insert into public.hunt_sessions (user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at, instance_id) values (v_u, 0, v_hunt, v_from, v_from, v_from, v_from, v_pid) returning id into v_s;
      select g.shares into v_n from public.hunt_guides g where g.session_id = v_s;
      if v_n is distinct from r.want then raise exception 'guide-hire §3(b): % after he set out a hero had % shares, want %', r.since, v_n, r.want; end if;
    end loop;
    -- (c)
    delete from public.hunt_sessions where id in (v_s, v_b);
    update public.party_guides set started_at = null, priced = default where party_id = v_pid;
    insert into public.hunt_sessions (user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at, instance_id) values (v_o, 0, v_hunt, v_from, v_from, v_from, v_from, v_pid) returning id into v_b;
    if (select shares from public.hunt_guides where session_id = v_b) is distinct from 2 then raise exception 'guide-hire §3(c): an earlier hire serves % shares', (select shares from public.hunt_guides where session_id = v_b); end if;
    raise exception 'GUIDE-HIRE-PROBE-ROLLBACK';
  exception when raise_exception then
    if sqlerrm <> 'GUIDE-HIRE-PROBE-ROLLBACK' then raise; end if;
  end;
  if has_table_privilege('authenticated', 'public.party_guides', 'select') or has_table_privilege('anon', 'public.party_guides', 'select') then raise exception 'guide-hire: a client reads party_guides'; end if;
end $chk$;
