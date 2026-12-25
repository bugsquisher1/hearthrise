-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2125-small-rules.sql — THREE SMALL RULES: AN INVITATION'S SEAT, A HUNT'S GROUND, A CLAN'S NEXT LEADER
--
-- STATUS: supabase/migration-notes/2125-small-rules.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name. Nothing after 1191 and 1572 restates these three bodies, so it applies on v0.3.43 as it stands and on the release after it.
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-325.
-- ── WHAT CHANGES, one splice each, md5 pinned before and after ─────────────
--   hr_hunt_party_kick   a removed member's open invitations go with its seat; another member's stay. Before the party-of-one check, so a leader left with
--                        nothing but those waits for nobody.
--   hr_hunt_change       a hunt with no ground is refused `no_ground`, as hr_hunt_enter refuses it. The travel table lists every hunt, the ground table the open ones.
--   clan_leave           the next leader is hr_account_clan_heir's pick, the rule a deleted account's clan already follows (1322): rank and time as before, a
--                        member that can't sign in after every member that can. A clan is never left without a leader.
-- LOCKS: unchanged (the kick holds the party's row; the leave its own membership). No new verb, table, grant or refusal word.
-- EDGE: none. CLIENT: none (`no_ground` and `no_invite` have their words).
-- REVERSIBLE: put the old lines back (§1 holds both texts).
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 THE SPLICES ──
do $mig$
declare f record; r record; v_def text; v_md5 text;
begin
  for f in select * from (values
    ('public.hr_hunt_party_kick(integer,integer,uuid)', '3b7703f23694ce398d84c4d408dc9564', '20e84bb23a48b523be09f704a94cf031'),
    ('public.hr_hunt_change(integer,text,uuid)', 'dbac91a768853d21d5b5f98ba0e51bba', '66cdc8aabc8734b794394cd80716c239'),
    ('public.clan_leave()', '2a6d676731cdb16e227a7cb277f6bac7', '766240fe0f83591560b973c9cbf52726')) q(sig, pre, post) loop
    select replace(pg_get_functiondef(p.oid), chr(13), ''), md5(replace(p.prosrc, chr(13), '')) into v_def, v_md5 from pg_proc p where p.oid = f.sig::regprocedure;
    continue when v_md5 = f.post;   -- a second apply changes nothing
    if v_md5 is distinct from f.pre then raise exception 'SMALL-RULES: % is not the body this file edits (md5 %); re-derive', f.sig, v_md5; end if;
    for r in select * from (values
      ('public.hr_hunt_party_kick(integer,integer,uuid)',
       $o$  delete from public.hunt_party_members where party_id = v_pid and user_id = v_t.user_id and slot = v_t.slot;
$o$,
       $n$  delete from public.hunt_party_members where party_id = v_pid and user_id = v_t.user_id and slot = v_t.slot;
  -- SMALL-RULES (2125-small-rules.sql): the invitations this seat made go with it
  delete from public.hunt_party_invites where party_id = v_pid and from_user = v_t.user_id and from_slot = v_t.slot;
$n$),
      ('public.hr_hunt_change(integer,text,uuid)',
       $o$jsonb_build_object('ok', false, 'error', 'unknown_hunt')); end if;
$o$,
       $n$jsonb_build_object('ok', false, 'error', 'unknown_hunt')); end if;
  -- SMALL-RULES (2125-small-rules.sql): a hunt is changed to on a ground alone, as hr_hunt_enter enters it
  if not exists (select 1 from public.hr_hunt_grounds g where g.hunt_id = p_hunt) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_ground')); end if;
$n$),
      ('public.clan_leave()',
       $o$    select m.user_id into v_heir from public.clan_members m
     where m.clan_id = v_me.clan_id
     order by (m.role = 'officer') desc, m.joined_at asc, m.user_id asc limit 1;
$o$,
       $n$    -- SMALL-RULES (2125-small-rules.sql): one rule for the next leader, a deleted account's clan's too (1322-account-privacy.sql)
    v_heir := public.hr_account_clan_heir(v_me.clan_id);
$n$)) q(sig, was, now) where q.sig = f.sig loop
      if (length(v_def) - length(replace(v_def, r.was, ''))) <> length(r.was) then
        raise exception 'SMALL-RULES: % does not hold this line exactly once: %', f.sig, left(r.was, 80); end if;
      v_def := replace(v_def, r.was, r.now);
    end loop;
    execute v_def;
    select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = f.sig::regprocedure;
    if v_md5 is distinct from f.post then raise exception 'SMALL-RULES: % came out as %, not the body reviewed', f.sig, v_md5; end if;
  end loop;
end $mig$;

-- ── §2 SELF-CHECK (CLAUDE.md §4), EXECUTED, every fixture rolled back ──
-- (a) a leader and a member each ask one player; the member is removed: its invitation answers no_invite, the leader's stands. (b) a listed hunt with no
-- ground is refused no_ground, one with a ground goes on to the next question. (c) the leader of a clan of a banned officer, an officer and a member
-- leaves: the officer who can sign in leads; with the banned one alone left, it leads.
do $chk$
declare
  v_u constant uuid[] := array['000000c0-0000-4000-a000-000000212501', '000000c0-0000-4000-a000-000000212502', '000000c0-0000-4000-a000-000000212503',
                               '000000c0-0000-4000-a000-000000212504']::uuid[];
  v jsonb; v_pid uuid; v_mine uuid; v_theirs uuid; v_clan uuid; v_none text; v_some text; i int;
begin
  begin
    for i in 1..4 loop
      insert into auth.users (id) values (v_u[i]) on conflict (id) do nothing;
      insert into public.hr_access_allowlist (user_id, note) values (v_u[i], 'small-rules probe') on conflict (user_id) do nothing;
      perform set_config('request.jwt.claim.sub', v_u[i]::text, true);
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'small-rules: hr_create_character refused: %', v - 'envelope'; end if;
    end loop;
    -- (a)
    v_pid := public.hr_party_open(v_u[1], 0);
    insert into public.hunt_party_members (party_id, user_id, slot, seat) values (v_pid, v_u[2], 0, 1);
    insert into public.hunt_party_invites (party_id, from_user, from_slot, to_user, to_slot) values (v_pid, v_u[1], 0, v_u[3], 0) returning id into v_mine;
    insert into public.hunt_party_invites (party_id, from_user, from_slot, to_user, to_slot) values (v_pid, v_u[2], 0, v_u[4], 0) returning id into v_theirs;
    perform set_config('request.jwt.claim.sub', v_u[1]::text, true);
    v := public.hr_hunt_party_kick(0, 1, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'small-rules §2(a): the kick read %', left(v::text, 200); end if;
    perform set_config('request.jwt.claim.sub', v_u[4]::text, true);
    v := public.hr_hunt_party_accept(0, v_theirs, gen_random_uuid());
    if v->>'error' is distinct from 'no_invite' then raise exception 'small-rules §2(a): the removed member''s invitation read %', left(v::text, 200); end if;
    if not exists (select 1 from public.hunt_party_invites where id = v_mine) then raise exception 'small-rules §2(a): the leader''s invitation went too'; end if;
    -- (b)
    select t.hunt_id into v_none from public.hr_hunt_travel t where not exists (select 1 from public.hr_hunt_grounds g where g.hunt_id = t.hunt_id) order by 1 limit 1;
    select g.hunt_id into v_some from public.hr_hunt_grounds g join public.hr_hunt_travel t on t.hunt_id = g.hunt_id order by 1 limit 1;
    if v_none is not null then
      v := public.hr_hunt_change(0, v_none, gen_random_uuid());
      if coalesce(v->>'error', '') not in ('no_ground', 'hunts_paused') then raise exception 'small-rules §2(b): a change to a hunt with no ground read %', left(v::text, 200); end if;
    end if;
    v := public.hr_hunt_change(0, v_some, gen_random_uuid());
    if coalesce(v->>'error', '') not in ('no_hunt', 'hunts_paused') then raise exception 'small-rules §2(b): a change to a ground, asked in town, read %', left(v::text, 200); end if;
    -- (c)
    insert into public.clans (name, tag, created_by, join_policy) values ('Zq Small Rules', 'ZQSR', v_u[1], 'invite') returning id into v_clan;
    insert into public.clan_members (clan_id, user_id, role, joined_at) values (v_clan, v_u[1], 'leader', now() - interval '9 days'), (v_clan, v_u[2], 'officer', now() - interval '8 days'),
      (v_clan, v_u[3], 'officer', now() - interval '7 days'), (v_clan, v_u[4], 'member', now() - interval '8 days');
    insert into public.hr_bans (user_id) values (v_u[2]);
    perform set_config('request.jwt.claim.sub', v_u[1]::text, true);
    v := public.clan_leave();
    if v->>'new_leader' is distinct from v_u[3]::text then raise exception 'small-rules §2(c): the leader left and the clan read %', left(v::text, 200); end if;
    delete from public.clan_members where clan_id = v_clan and user_id = v_u[4];
    perform set_config('request.jwt.claim.sub', v_u[3]::text, true);
    v := public.clan_leave();
    if v->>'new_leader' is distinct from v_u[2]::text then raise exception 'small-rules §2(c): with one member left the clan read %', left(v::text, 200); end if;
    raise exception 'SMALL-RULES-PROBE-ROLLBACK';
  exception when raise_exception then
    if sqlerrm <> 'SMALL-RULES-PROBE-ROLLBACK' then raise; end if;
  end;
end $chk$;
